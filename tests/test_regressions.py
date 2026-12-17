import io
import os
import tempfile
import unittest

# Configure storage before importing the application, which initializes the DB.
tmp = tempfile.TemporaryDirectory()
from config import Config
Config.SQLALCHEMY_DATABASE_URI = 'sqlite:///' + os.path.join(tmp.name, 'test.db')
Config.UPLOAD_FOLDER = os.path.join(tmp.name, 'uploads')
from app import app, db, scheduler, socketio
from models import SharedFile
scheduler.shutdown()


class FileRegressionTests(unittest.TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        with app.app_context():
            db.drop_all()
            db.create_all()
        self.owner = app.test_client()
        self.recipient = app.test_client()
        self.other = app.test_client()
        for client, name in ((self.owner, 'owner'), (self.recipient, 'recipient'), (self.other, 'other')):
            response = client.post('/api/auth/register', json={'username': name, 'password': 'test'})
            self.assertEqual(response.status_code, 200)
        self.recipient_id = self.recipient.get('/api/auth/me').json['user']['id']

    def upload(self, **kwargs):
        data = {'file': (io.BytesIO(b'hello world'), 'hello.txt'), **kwargs}
        return self.owner.post('/api/files/upload', data=data, content_type='multipart/form-data')

    def test_invalid_settings(self):
        for settings in ({'max_downloads': 'x'}, {'expire_minutes': '-1'},
                         {'share_type': 'direct'}, {'share_type': 'unknown'}):
            self.assertEqual(self.upload(**settings).status_code, 400)

    def test_download_limit_and_head(self):
        file_id = self.upload(max_downloads='1').json['file']['id']
        url = '/download/' + file_id
        self.assertEqual(self.owner.head(url).status_code, 200)
        response = self.owner.get(url)
        self.assertEqual(response.data, b'hello world')
        self.assertEqual(self.owner.get(url).status_code, 410)

    def test_direct_access_and_socket_validation(self):
        file_id = self.upload(share_type='direct', recipient_id=str(self.recipient_id)).json['file']['id']
        self.assertEqual(self.other.get('/api/files/' + file_id + '/info').status_code, 404)
        self.assertEqual(self.other.get('/download/' + file_id).status_code, 404)
        self.assertEqual(self.recipient.get('/download/' + file_id).data, b'hello world')
        recipient_socket = socketio.test_client(app, flask_test_client=self.recipient)
        other_socket = socketio.test_client(app, flask_test_client=self.other)
        recipient_socket.get_received()
        other_socket.emit('send_file_to_user', {'file_id': file_id, 'recipient_id': self.recipient_id})
        self.assertFalse(any(e['name'] == 'incoming_file' for e in recipient_socket.get_received()))
        owner_socket = socketio.test_client(app, flask_test_client=self.owner)
        owner_socket.emit('send_file_to_user', {'file_id': file_id, 'recipient_id': self.recipient_id,
                                                 'file_name': 'forged', 'file_size': 999})
        events = recipient_socket.get_received()
        incoming = next(e for e in events if e['name'] == 'incoming_file')
        self.assertEqual(incoming['args'][0]['file_name'], 'hello.txt')
        self.assertEqual(incoming['args'][0]['file_size'], 11)
        for sock in (owner_socket, other_socket, recipient_socket):
            sock.disconnect()


if __name__ == '__main__':
    unittest.main()
