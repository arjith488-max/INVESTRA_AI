from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..config import settings
from ..database import engine, get_db
from ..models.user import User
from ..security.auth import require_roles
from ..audit.ledger import log_audit_event
from ..backup.manager import BackupManager, resolve_sqlite_db_path

router = APIRouter(prefix="/backup", tags=["Database Backup & Recovery"])


def _get_manager() -> BackupManager:
    return BackupManager(
        db_path=resolve_sqlite_db_path(settings.DATABASE_URL),
        uploads_dir=settings.STORAGE_DIR,
        backups_dir=settings.BACKUP_DIR,
        engine=engine,
        retention_count=settings.BACKUP_RETENTION_COUNT,
    )


@router.get("/list")
def list_backups(
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"])),
):
    mgr = _get_manager()
    return {
        "backups_dir": mgr.backups_dir,
        "retention_count": mgr.retention_count,
        "backups": mgr.list_backups(),
    }


@router.post("/create")
def create_backup(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "investigator"])),
):
    mgr = _get_manager()
    try:
        info = mgr.create_backup()
        log_audit_event(
            db,
            actor_email=current_user.email,
            action="BACKUP_CREATED",
            resource_type="backup",
            resource_id=info["filename"],
            metadata_json={"size_bytes": info["size_bytes"], "upload_count": info["upload_count"]},
        )
        return info
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Backup failed: {exc}")


@router.post("/{filename}/validate")
def validate_backup(
    filename: str,
    current_user: User = Depends(require_roles(["admin", "investigator", "reviewer"])),
):
    mgr = _get_manager()
    res = mgr.validate_backup(filename)
    if not res.get("valid"):
        raise HTTPException(status_code=400, detail=res.get("error") or "Backup validation failed.")
    return res


@router.post("/{filename}/restore")
def restore_backup(
    filename: str,
    confirm: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"])),
):
    if not confirm:
        raise HTTPException(status_code=400, detail="Explicit confirmation (?confirm=true) is required for restore.")
    mgr = _get_manager()
    try:
        res = mgr.restore_backup(filename, confirm=True)
        log_audit_event(
            db,
            actor_email=current_user.email,
            action="BACKUP_RESTORED",
            resource_type="backup",
            resource_id=filename,
            metadata_json={"safety_backup": res.get("safety_backup"), "upload_count": res.get("upload_count")},
        )
        return res
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Restore failed: {exc}")


@router.delete("/{filename}")
def delete_backup(
    filename: str,
    confirm: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"])),
):
    if not confirm:
        raise HTTPException(status_code=400, detail="Explicit confirmation (?confirm=true) is required to delete a backup.")
    mgr = _get_manager()
    try:
        res = mgr.delete_backup(filename, confirm=True)
        log_audit_event(
            db,
            actor_email=current_user.email,
            action="BACKUP_DELETED",
            resource_type="backup",
            resource_id=filename,
        )
        return res
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
