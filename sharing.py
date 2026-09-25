# sharing.py
from flask import Blueprint, jsonify
from flask_login import login_required, current_user
from models import db, User, utcnow

sharing_bp = Blueprint('sharing', __name__)


@sharing_bp.route('/api/users/online')
@login_required
def online_users():
    users = User.query.filter(
        User.is_online == True,
        User.incognito_mode == False,
        User.id != current_user.id
    ).all()

    result = [{
        'id': u.id,
        'display_name': u.get_display_name(),
        'accept_files': u.accept_files
    } for u in users]

    return jsonify({'users': result})


@sharing_bp.route('/api/users/all')
@login_required
def all_users():
    users = User.query.filter(
        User.id != current_user.id,
        User.incognito_mode == False
    ).all()

    now = utcnow()
    result = []
    for u in users:
        status = 'offline'
        last_seen = u.get_last_seen()
        if u.is_online:
            status = 'online'
        elif last_seen and (now - last_seen).total_seconds() < 60:
            status = 'recent'

        result.append({
            'id': u.id,
            'display_name': u.get_display_name(),
            'status': status,
            'accept_files': u.accept_files
        })

    return jsonify({'users': result})
