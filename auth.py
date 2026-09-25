from flask import Blueprint, request, jsonify
from flask_login import login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'error': 'username_password_required'}), 400

    if len(username) > 24:
        return jsonify({'error': 'username_too_long'}), 400

    if len(password) < 4:
        return jsonify({'error': 'password_too_short'}), 400

    if User.query.filter_by(username=username).first():
        return jsonify({'error': 'username_taken'}), 409

    user = User(
        username=username,
        password_hash=generate_password_hash(password),
        display_name=username
    )
    db.session.add(user)
    db.session.commit()

    login_user(user, remember=True)
    return jsonify({
        'success': True,
        'user': {
            'id': user.id,
            'username': user.username,
            'display_name': user.get_display_name(),
            'theme': user.theme,
            'accent_color': user.accent_color,
            'language': user.language,
            'speed_unit': user.speed_unit,
            'browser_notifications': user.browser_notifications,
            'incognito_mode': user.incognito_mode,
            'accept_files': user.accept_files,
            'default_expire_minutes': user.default_expire_minutes,
            'default_max_downloads': user.default_max_downloads
        }
    })


@auth_bp.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '')

    user = User.query.filter_by(username=username).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({'error': 'invalid_credentials'}), 401

    login_user(user, remember=True)
    return jsonify({
        'success': True,
        'user': {
            'id': user.id,
            'username': user.username,
            'display_name': user.get_display_name(),
            'theme': user.theme,
            'accent_color': user.accent_color,
            'language': user.language,
            'speed_unit': user.speed_unit,
            'browser_notifications': user.browser_notifications,
            'incognito_mode': user.incognito_mode,
            'accept_files': user.accept_files,
            'default_expire_minutes': user.default_expire_minutes,
            'default_max_downloads': user.default_max_downloads
        }
    })


@auth_bp.route('/api/auth/logout', methods=['POST'])
@login_required
def logout():
    logout_user()
    return jsonify({'success': True})


@auth_bp.route('/api/auth/me')
def me():
    if current_user.is_authenticated:
        return jsonify({
            'authenticated': True,
            'user': {
                'id': current_user.id,
                'username': current_user.username,
                'display_name': current_user.get_display_name(),
                'theme': current_user.theme,
                'accent_color': current_user.accent_color,
                'language': current_user.language,
                'speed_unit': current_user.speed_unit,
                'browser_notifications': current_user.browser_notifications,
                'incognito_mode': current_user.incognito_mode,
                'accept_files': current_user.accept_files,
                'default_expire_minutes': current_user.default_expire_minutes,
                'default_max_downloads': current_user.default_max_downloads
            }
        })
    return jsonify({'authenticated': False})
