# scheduler.py
from apscheduler.schedulers.background import BackgroundScheduler
import os


def cleanup_expired_files(app):
    with app.app_context():
        from models import db, SharedFile, utcnow, ensure_aware

        now = utcnow()
        candidates = SharedFile.query.filter(
            SharedFile.is_deleted == False,
            SharedFile.expire_at != None
        ).all()

        for f in candidates:
            expire = ensure_aware(f.expire_at)
            if expire and expire < now:
                f.is_deleted = True
                if os.path.exists(f.encrypted_path):
                    try:
                        os.remove(f.encrypted_path)
                    except OSError:
                        pass

        # Max downloads exceeded
        over_limit = SharedFile.query.filter(
            SharedFile.is_deleted == False,
            SharedFile.max_downloads > 0,
            SharedFile.download_count >= SharedFile.max_downloads
        ).all()

        for f in over_limit:
            f.is_deleted = True
            if os.path.exists(f.encrypted_path):
                try:
                    os.remove(f.encrypted_path)
                except OSError:
                    pass

        db.session.commit()


def init_scheduler(app):
    scheduler = BackgroundScheduler()
    scheduler.add_job(
        func=cleanup_expired_files,
        trigger='interval',
        seconds=60,
        args=[app],
        id='cleanup_expired',
        replace_existing=True
    )
    scheduler.start()
    cleanup_expired_files(app)
    return scheduler
