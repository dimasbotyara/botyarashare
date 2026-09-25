from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from models import db

settings_bp = Blueprint('settings', __name__)


@settings_bp.route('/api/settings/profile', methods=['PUT'])
@login_required
def update_profile():
    data = request.get_json()
    display_name = data.get('display_name')
    if display_name is not None:
        display_name = display_name.strip()
        if len(display_name) > 24:
            return jsonify({'error': 'display_name_too_long'}), 400
        if len(display_name) == 0:
            display_name = current_user.username
        current_user.display_name = display_name
    db.session.commit()
    return jsonify({'success': True, 'display_name': current_user.display_name})


@settings_bp.route('/api/settings/password', methods=['PUT'])
@login_required
def change_password():
    data = request.get_json()
    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')

    if not check_password_hash(current_user.password_hash, current_password):
        return jsonify({'error': 'wrong_current_password'}), 400

    if len(new_password) < 4:
        return jsonify({'error': 'password_too_short'}), 400

    current_user.password_hash = generate_password_hash(new_password)
    db.session.commit()
    return jsonify({'success': True})


@settings_bp.route('/api/settings/appearance', methods=['PUT'])
@login_required
def update_appearance():
    data = request.get_json()
    if 'theme' in data:
        current_user.theme = data['theme']
    if 'accent_color' in data:
        current_user.accent_color = data['accent_color']
    if 'language' in data:
        current_user.language = data['language']
    db.session.commit()
    return jsonify({'success': True})


@settings_bp.route('/api/settings/general', methods=['PUT'])
@login_required
def update_general():
    data = request.get_json()
    if 'speed_unit' in data:
        current_user.speed_unit = data['speed_unit']
    if 'browser_notifications' in data:
        current_user.browser_notifications = bool(data['browser_notifications'])
    if 'incognito_mode' in data:
        current_user.incognito_mode = bool(data['incognito_mode'])
    if 'accept_files' in data:
        current_user.accept_files = bool(data['accept_files'])
    if 'default_expire_minutes' in data:
        current_user.default_expire_minutes = int(data['default_expire_minutes'])
    if 'default_max_downloads' in data:
        current_user.default_max_downloads = int(data['default_max_downloads'])
    db.session.commit()
    return jsonify({'success': True})
