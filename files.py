from flask import Blueprint, request, jsonify, Response
from flask_login import login_required, current_user
from models import db, SharedFile, User, utcnow
from crypto import FileCrypto
from config import Config
import os
import secrets
from sqlalchemy import or_

files_bp = Blueprint('files', __name__)
crypto = FileCrypto()


@files_bp.route('/api/files/upload', methods=['POST'])
@login_required
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'no_file'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'no_filename'}), 400

    share_type = request.form.get('share_type', 'link')
    recipient_id = request.form.get('recipient_id')
    try:
        max_downloads = int(request.form.get('max_downloads', 0))
        expire_minutes = int(request.form.get('expire_minutes', 1440))
        recipient_id = int(recipient_id) if recipient_id else None
    except (ValueError, TypeError):
        return jsonify({'error': 'invalid_settings'}), 400
    if (share_type not in ('link', 'direct') or not 0 <= max_downloads <= 1000
            or not 0 <= expire_minutes <= 10080 or len(file.filename) > 512):
        return jsonify({'error': 'invalid_settings'}), 400
    if share_type == 'direct':
        recipient = db.session.get(User, recipient_id) if recipient_id else None
        if not recipient or not recipient.accept_files or recipient.id == current_user.id:
            return jsonify({'error': 'user_not_accepting'}), 400
    else:
        recipient_id = None

    file_id = secrets.token_urlsafe(12)[:16]

    # Save temp file
    temp_path = os.path.join(Config.UPLOAD_FOLDER, f'temp_{file_id}')
    encrypted_path = os.path.join(Config.UPLOAD_FOLDER, f'{file_id}.enc')

    os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)

    # Stream save with size tracking
    total_size = 0
    try:
        with open(temp_path, 'wb') as f:
            while True:
                chunk = file.stream.read(1024 * 1024)
                if not chunk:
                    break
                f.write(chunk)
                total_size += len(chunk)
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        return jsonify({'error': str(e)}), 500

    # Encrypt
    try:
        crypto.encrypt_file(temp_path, encrypted_path)
    except Exception:
        if os.path.exists(encrypted_path):
            os.remove(encrypted_path)
        raise
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

    from datetime import datetime, timezone, timedelta
    expire_at = None
    if expire_minutes > 0:
        expire_at = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)

    shared_file = SharedFile(
        id=file_id,
        original_name=file.filename,
        encrypted_path=encrypted_path,
        file_size=total_size,
        owner_id=current_user.id,
        share_type=share_type,
        recipient_id=recipient_id,
        max_downloads=max_downloads,
        expire_at=expire_at
    )
    db.session.add(shared_file)
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        if os.path.exists(encrypted_path):
            os.remove(encrypted_path)
        raise

    return jsonify({
        'success': True,
        'file': {
            'id': file_id,
            'name': file.filename,
            'size': total_size,
            'share_type': share_type,
            'max_downloads': max_downloads,
            'expire_at': expire_at.isoformat() if expire_at else None,
            'recipient_id': shared_file.recipient_id
        }
    })


@files_bp.route('/api/files/my')
@login_required
def my_files():
    files = SharedFile.query.filter_by(
        owner_id=current_user.id, is_deleted=False
    ).order_by(SharedFile.created_at.desc()).all()

    result = []
    for f in files:
        item = {
            'id': f.id,
            'name': f.original_name,
            'size': f.file_size,
            'share_type': f.share_type,
            'download_count': f.download_count,
            'max_downloads': f.max_downloads,
            'expire_at': f.expire_at.isoformat() if f.expire_at else None,
            'created_at': f.created_at.isoformat(),
            'is_expired': f.is_expired(),
            'recipient_id': f.recipient_id,
            'recipient_received': f.recipient_received
        }
        if f.recipient:
            item['recipient_name'] = f.recipient.get_display_name()
        result.append(item)

    return jsonify({'files': result})


@files_bp.route('/api/files/<file_id>/delete', methods=['DELETE'])
@login_required
def delete_file(file_id):
    f = db.session.get(SharedFile, file_id)  # ← изменено
    if not f or f.owner_id != current_user.id:
        return jsonify({'error': 'not_found'}), 404

    f.is_deleted = True
    if os.path.exists(f.encrypted_path):
        os.remove(f.encrypted_path)
    db.session.commit()
    return jsonify({'success': True})


def can_access(f):
    return (f.share_type != 'direct' or
            (current_user.is_authenticated and current_user.id in (f.owner_id, f.recipient_id)))


@files_bp.route('/api/files/<file_id>/info')
def file_info(file_id):
    f = db.session.get(SharedFile, file_id)  # ← изменено
    if not f or f.is_deleted:
        return jsonify({'error': 'not_found'}), 404
    if not can_access(f):
        return jsonify({'error': 'not_found'}), 404
    if f.is_expired():
        return jsonify({'error': 'expired'}), 410

    return jsonify({
        'id': f.id,
        'name': f.original_name,
        'size': f.file_size,
        'owner': f.owner.get_display_name() if f.owner else 'Unknown'
    })


@files_bp.route('/download/<file_id>')
def download_file(file_id):
    f = db.session.get(SharedFile, file_id)  # ← изменено
    if not f or f.is_deleted:
        return jsonify({'error': 'not_found'}), 404
    if not can_access(f):
        return jsonify({'error': 'not_found'}), 404
    if f.is_expired():
        return jsonify({'error': 'expired'}), 410

    if not os.path.isfile(f.encrypted_path):
        return jsonify({'error': 'not_found'}), 404

    # HEAD requests must not consume a download. Reserve a slot atomically so
    # concurrent requests cannot exceed the configured download limit.
    if request.method != 'HEAD':
        values = {SharedFile.download_count: SharedFile.download_count + 1}
        if current_user.is_authenticated and f.recipient_id == current_user.id:
            values[SharedFile.recipient_received] = True
        updated = SharedFile.query.filter(
            SharedFile.id == file_id, SharedFile.is_deleted.is_(False),
            or_(SharedFile.expire_at.is_(None), SharedFile.expire_at > utcnow()),
            or_(SharedFile.max_downloads == 0,
                SharedFile.download_count < SharedFile.max_downloads)
        ).update(values, synchronize_session=False)
        db.session.commit()
        if not updated:
            return jsonify({'error': 'expired'}), 410

    # Capture scalar values before the request context/session is torn down.
    encrypted_path, original_name, file_size = f.encrypted_path, f.original_name, f.file_size

    def generate():
        yield from crypto.decrypt_file_stream(encrypted_path)

    from urllib.parse import quote
    encoded_name = quote(original_name, safe='')

    return Response(
        generate(),
        mimetype='application/octet-stream',
        headers={
            'Content-Disposition': f"attachment; filename*=UTF-8''{encoded_name}",
            'Content-Length': str(file_size)
        }
    )
