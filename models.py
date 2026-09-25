# models.py
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin
from datetime import datetime, timezone

db = SQLAlchemy()


def utcnow():
    """Current UTC time with timezone info"""
    return datetime.now(timezone.utc)


def ensure_aware(dt):
    """Make datetime timezone-aware (assume UTC if naive)"""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(24), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    display_name = db.Column(db.String(24), nullable=True)
    theme = db.Column(db.String(32), default='catppuccin-mocha')
    accent_color = db.Column(db.String(32), default='green')
    language = db.Column(db.String(5), default='auto')
    speed_unit = db.Column(db.String(10), default='mbytes')
    browser_notifications = db.Column(db.Boolean, default=True)
    incognito_mode = db.Column(db.Boolean, default=False)
    accept_files = db.Column(db.Boolean, default=True)
    default_expire_minutes = db.Column(db.Integer, default=1440)
    default_max_downloads = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=utcnow)
    last_seen = db.Column(db.DateTime, default=utcnow)
    is_online = db.Column(db.Boolean, default=False)

    files = db.relationship('SharedFile', backref='owner', lazy=True,
                            foreign_keys='SharedFile.owner_id')

    def get_display_name(self):
        return self.display_name or self.username

    def get_last_seen(self):
        return ensure_aware(self.last_seen)


class SharedFile(db.Model):
    __tablename__ = 'shared_files'
    id = db.Column(db.String(16), primary_key=True)
    original_name = db.Column(db.String(512), nullable=False)
    encrypted_path = db.Column(db.String(1024), nullable=False)
    file_size = db.Column(db.BigInteger, nullable=False)
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    share_type = db.Column(db.String(16), nullable=False)
    recipient_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    recipient_received = db.Column(db.Boolean, default=False)
    max_downloads = db.Column(db.Integer, default=0)
    download_count = db.Column(db.Integer, default=0)
    expire_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow)
    is_deleted = db.Column(db.Boolean, default=False)

    recipient = db.relationship('User', foreign_keys=[recipient_id], backref='received_files')

    def get_expire_at(self):
        return ensure_aware(self.expire_at)

    def is_expired(self):
        if self.is_deleted:
            return True
        expire = self.get_expire_at()
        if expire and utcnow() > expire:
            return True
        if self.max_downloads > 0 and self.download_count >= self.max_downloads:
            return True
        return False


class UploadProgress(db.Model):
    __tablename__ = 'upload_progress'
    id = db.Column(db.String(32), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    filename = db.Column(db.String(512))
    total_bytes = db.Column(db.BigInteger, default=0)
    uploaded_bytes = db.Column(db.BigInteger, default=0)
    status = db.Column(db.String(16), default='pending')
