# app.py
from flask import Flask, render_template, request
from flask_login import LoginManager, current_user
from flask_socketio import SocketIO, emit, join_room
from config import Config
from models import db, User, SharedFile, utcnow
from auth import auth_bp
from files import files_bp
from sharing import sharing_bp
from settings_bp import settings_bp
from scheduler import init_scheduler
import os
import socket as pysocket

app = Flask(__name__)
app.config.from_object(Config)
app.config['REMEMBER_COOKIE_DURATION'] = 60 * 60 * 24 * 30  # 30 days
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'

db.init_app(app)

login_manager = LoginManager()
login_manager.init_app(app)
login_manager.session_protection = 'basic'  # не 'strong' — чтобы не выкидывало

socketio = SocketIO(app, cors_allowed_origins="*",
                    max_http_buffer_size=10 * 1024 * 1024 * 1024,
                    async_mode='gevent',
                    ping_interval=10,
                    ping_timeout=20)

app.register_blueprint(auth_bp)
app.register_blueprint(files_bp)
app.register_blueprint(sharing_bp)
app.register_blueprint(settings_bp)

# {user_id: set(sid)} — tracks all connected sockets per user
connected_users = {}
# {sid: user_id} — reverse lookup
sid_to_user = {}


@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/d/<file_id>')
def download_page(file_id):
    return render_template('download.html', file_id=file_id)


@socketio.on('connect')
def handle_connect():
    if current_user.is_authenticated:
        user_id = current_user.id
        sid = request.sid

        if user_id not in connected_users:
            connected_users[user_id] = set()
        connected_users[user_id].add(sid)
        sid_to_user[sid] = user_id

        join_room(f'user_{user_id}')

        current_user.is_online = True
        current_user.last_seen = utcnow()
        db.session.commit()

        if not current_user.incognito_mode:
            emit('user_online', {
                'user_id': user_id,
                'display_name': current_user.get_display_name()
            }, broadcast=True, include_self=False)


@socketio.on('disconnect')
def handle_disconnect():
    sid = request.sid
    user_id = sid_to_user.pop(sid, None)

    if user_id is None:
        return

    if user_id in connected_users:
        connected_users[user_id].discard(sid)
        if not connected_users[user_id]:
            # Last connection for this user — truly offline
            del connected_users[user_id]

            user = db.session.get(User, user_id)
            if user:
                user.is_online = False
                user.last_seen = utcnow()
                db.session.commit()

                if not user.incognito_mode:
                    emit('user_offline', {
                        'user_id': user_id
                    }, broadcast=True)


@socketio.on('heartbeat')
def handle_heartbeat():
    if current_user.is_authenticated:
        current_user.last_seen = utcnow()
        current_user.is_online = True
        db.session.commit()


@socketio.on('send_file_to_user')
def handle_send_file(data):
    if not current_user.is_authenticated:
        return

    if not isinstance(data, dict):
        return
    recipient_id = data.get('recipient_id')
    file_id = data.get('file_id')

    f = db.session.get(SharedFile, file_id)
    if (not f or f.owner_id != current_user.id or f.share_type != 'direct'
            or f.recipient_id != recipient_id or f.is_expired()):
        emit('send_error', {'error': 'not_found'})
        return
    recipient = db.session.get(User, recipient_id)
    if not recipient or not recipient.accept_files:
        emit('send_error', {'error': 'user_not_accepting'})
        return

    emit('incoming_file', {
        'file_id': file_id,
        'file_name': f.original_name,
        'file_size': f.file_size,
        'sender_id': current_user.id,
        'sender_name': current_user.get_display_name()
    }, room=f'user_{recipient_id}')


@socketio.on('file_received_ack')
def handle_file_received(data):
    if not current_user.is_authenticated:
        return

    file_id = data.get('file_id')
    f = db.session.get(SharedFile, file_id)
    if f and f.recipient_id == current_user.id:
        f.recipient_received = True
        db.session.commit()

        emit('file_received_update', {
            'file_id': file_id
        }, room=f'user_{f.owner_id}')


def get_local_ip():
    try:
        s = pysocket.socket(pysocket.AF_INET, pysocket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def reset_online_statuses():
    """Reset all users to offline on server start"""
    users = User.query.filter_by(is_online=True).all()
    for u in users:
        u.is_online = False
        u.last_seen = utcnow()
    db.session.commit()


with app.app_context():
    os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
    db.create_all()
    reset_online_statuses()
    scheduler = init_scheduler(app)


if __name__ == '__main__':
    PORT = 5000
    local_ip = get_local_ip()
    print("\n" + "=" * 50)
    print("  botyarashare is running! 🚀")
    print("=" * 50)
    print(f"  Local:    http://127.0.0.1:{PORT}")
    print(f"  Network:  http://{local_ip}:{PORT}")
    print("=" * 50 + "\n")
    socketio.run(app, host='0.0.0.0', port=PORT, debug=False,
                 allow_unsafe_werkzeug=True)
