# config.py
import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

class Config:
    # Постоянный ключ — сохраняется в файл, не меняется при рестарте!
    SECRET_KEY_FILE = os.path.join(BASE_DIR, '.secret_key')
    SQLALCHEMY_DATABASE_URI = f'sqlite:///{os.path.join(BASE_DIR, "database.db")}'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    UPLOAD_FOLDER = os.path.join(BASE_DIR, 'uploads')
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024 * 1024  # 10GB
    ENCRYPTION_KEY_FILE = os.path.join(BASE_DIR, '.encryption_key')

    @staticmethod
    def get_secret_key():
        if os.path.exists(Config.SECRET_KEY_FILE):
            with open(Config.SECRET_KEY_FILE, 'r') as f:
                return f.read().strip()
        else:
            import secrets
            key = secrets.token_hex(32)
            with open(Config.SECRET_KEY_FILE, 'w') as f:
                f.write(key)
            return key

    @staticmethod
    def get_encryption_key():
        if os.path.exists(Config.ENCRYPTION_KEY_FILE):
            with open(Config.ENCRYPTION_KEY_FILE, 'rb') as f:
                return f.read()
        else:
            from cryptography.fernet import Fernet
            key = Fernet.generate_key()
            with open(Config.ENCRYPTION_KEY_FILE, 'wb') as f:
                f.write(key)
            return key

# Устанавливаем постоянный ключ
Config.SECRET_KEY = Config.get_secret_key()
