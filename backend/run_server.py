import argparse
import json
import multiprocessing
import os
import sys
import uvicorn

# Ensure backend directory is on sys.path when frozen by PyInstaller
if getattr(sys, "frozen", False):
    base_dir = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
    if base_dir not in sys.path:
        sys.path.insert(0, base_dir)


def main():
    multiprocessing.freeze_support()
    parser = argparse.ArgumentParser(description="INVESTRA AI Backend Server")
    parser.add_argument("--restore", type=str, default=None, help="Backup ZIP filename to restore while backend is stopped")
    args, _ = parser.parse_known_args()

    if args.restore:
        from app.backup.manager import BackupManager, resolve_sqlite_db_path
        from app.config import settings

        mgr = BackupManager(
            db_path=resolve_sqlite_db_path(settings.DATABASE_URL),
            uploads_dir=settings.STORAGE_DIR,
            backups_dir=settings.BACKUP_DIR,
            engine=None,
            retention_count=settings.BACKUP_RETENTION_COUNT,
        )
        result = mgr.restore_backup(args.restore, confirm=True)
        print(json.dumps(result))
        return

    from app.main import app

    host = os.environ.get("INVESTRA_HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", os.environ.get("INVESTRA_PORT", "8000")))
    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
