import datetime
import hashlib
import json
import logging
import os
import posixpath
import shutil
import sqlite3
import tempfile
import threading
import uuid
import zipfile
from typing import Any, Dict, List, Optional

logger = logging.getLogger("investra.backup")

REQUIRED_TABLES = {
    "users",
    "investigations",
    "evidence",
    "audit_events",
}

EXCLUDED_FILENAMES = {
    ".env",
    "keystore.properties",
    "desktop-config.json",
}

EXCLUDED_EXTENSIONS = {
    ".keystore",
    ".jks",
    ".pem",
    ".key",
}


def resolve_sqlite_db_path(database_url: str) -> str:
    """Resolve a SQLAlchemy sqlite:/// URL to an absolute filesystem path."""
    if not database_url.startswith("sqlite:///"):
        raise ValueError("BackupManager only supports SQLite database URLs.")
    raw = database_url[len("sqlite:///"):]
    return os.path.abspath(raw)


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


def _is_safe_zip_member(member_name: str) -> bool:
    if not member_name or "\x00" in member_name:
        return False
    normalized = member_name.replace("\\", "/")
    if normalized.startswith("/") or (len(normalized) >= 2 and normalized[1] == ":"):
        return False
    parts = [p for p in normalized.split("/") if p]
    if any(p in ("..", ".") for p in parts):
        return False
    clean = posixpath.normpath(normalized)
    if clean.startswith("../") or clean == "..":
        return False
    return True


def _is_excluded_secret_file(filename: str) -> bool:
    lower = filename.lower()
    if lower in EXCLUDED_FILENAMES or lower.startswith(".env."):
        return True
    _, ext = os.path.splitext(lower)
    return ext in EXCLUDED_EXTENSIONS


class BackupManager:
    """
    SQLite-safe online backup, integrity validation, retention, and atomic restore manager.
    Protects against concurrent backup/restore, ZIP path traversal, and credential leakage.
    """

    _global_lock = threading.Lock()
    _restore_in_progress = False

    def __init__(
        self,
        db_path: str,
        uploads_dir: str,
        backups_dir: str,
        engine: Any = None,
        retention_count: int = 10,
        app_version: str = "1.0.0",
    ):
        self.db_path = os.path.abspath(db_path)
        self.uploads_dir = os.path.abspath(uploads_dir)
        self.backups_dir = os.path.abspath(backups_dir)
        self.engine = engine
        self.retention_count = max(1, int(retention_count))
        self.app_version = app_version
        os.makedirs(self.uploads_dir, exist_ok=True)
        os.makedirs(self.backups_dir, exist_ok=True)

    def _safe_backup_path(self, filename: str) -> str:
        clean = os.path.basename(filename or "")
        if not clean or clean != filename or not clean.lower().endswith(".zip"):
            raise ValueError("Invalid backup filename.")
        candidate = os.path.abspath(os.path.join(self.backups_dir, clean))
        if not candidate.startswith(self.backups_dir + os.sep):
            raise ValueError("Path traversal detected in backup filename.")
        return candidate

    def _collect_upload_files(self) -> List[Dict[str, Any]]:
        files: List[Dict[str, Any]] = []
        if not os.path.isdir(self.uploads_dir):
            return files
        for root, _dirs, filenames in os.walk(self.uploads_dir):
            for fname in sorted(filenames):
                if _is_excluded_secret_file(fname):
                    continue
                abs_path = os.path.join(root, fname)
                if not os.path.isfile(abs_path):
                    continue
                rel_path = os.path.relpath(abs_path, self.uploads_dir).replace("\\", "/")
                files.append({
                    "rel_path": rel_path,
                    "abs_path": abs_path,
                    "size_bytes": os.path.getsize(abs_path),
                    "sha256": _sha256_file(abs_path),
                })
        return files

    def create_backup(self, prefix: str = "INVESTRA_AI_Backup") -> Dict[str, Any]:
        if not self._global_lock.acquire(blocking=False):
            raise RuntimeError("Another backup or restore operation is currently in progress.")
        try:
            return self._create_backup_unlocked(prefix=prefix)
        finally:
            self._global_lock.release()

    def _create_backup_unlocked(self, prefix: str = "INVESTRA_AI_Backup") -> Dict[str, Any]:
        try:
            if not os.path.isfile(self.db_path):
                raise FileNotFoundError(f"Source database not found: {self.db_path}")

            now = datetime.datetime.utcnow()
            stamp = now.strftime("%Y-%m-%d_%H-%M-%S")
            archive_name = f"{prefix}_{stamp}.zip"
            archive_path = os.path.join(self.backups_dir, archive_name)
            counter = 1
            while os.path.exists(archive_path):
                archive_name = f"{prefix}_{stamp}_{counter:02d}.zip"
                archive_path = os.path.join(self.backups_dir, archive_name)
                counter += 1

            tmp_archive = archive_path + ".tmp"
            with tempfile.TemporaryDirectory(prefix="investra_bkp_") as stage_dir:
                db_snapshot_path = os.path.join(stage_dir, "investra.db")

                # SQLite Online Backup API (WAL-safe, non-blocking)
                src_conn = sqlite3.connect(self.db_path, timeout=10.0)
                dst_conn = sqlite3.connect(db_snapshot_path)
                try:
                    src_conn.backup(dst_conn)
                finally:
                    dst_conn.close()
                    src_conn.close()

                # Verify snapshot integrity and schema
                snap_conn = sqlite3.connect(db_snapshot_path)
                try:
                    integrity = snap_conn.execute("PRAGMA integrity_check").fetchone()
                    if not integrity or str(integrity[0]).lower() != "ok":
                        raise ValueError(f"Database snapshot integrity check failed: {integrity}")
                    tables = sorted(
                        r[0]
                        for r in snap_conn.execute(
                            "SELECT name FROM sqlite_master WHERE type='table'"
                        ).fetchall()
                    )
                finally:
                    snap_conn.close()

                db_sha256 = _sha256_file(db_snapshot_path)
                db_size = os.path.getsize(db_snapshot_path)
                upload_entries = self._collect_upload_files()

                manifest = {
                    "format_version": "1.0",
                    "app_version": self.app_version,
                    "created_at_utc": now.isoformat() + "Z",
                    "db_archive_path": "data/investra.db",
                    "db_size_bytes": db_size,
                    "db_sha256": db_sha256,
                    "schema_tables": tables,
                    "upload_count": len(upload_entries),
                    "uploads": [
                        {
                            "path": u["rel_path"],
                            "archive_path": f"uploads/{u['rel_path']}",
                            "size_bytes": u["size_bytes"],
                            "sha256": u["sha256"],
                        }
                        for u in upload_entries
                    ],
                }

                manifest_path = os.path.join(stage_dir, "manifest.json")
                with open(manifest_path, "w", encoding="utf-8") as mf:
                    json.dump(manifest, mf, indent=2)

                with zipfile.ZipFile(tmp_archive, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                    zf.write(manifest_path, "manifest.json")
                    zf.write(db_snapshot_path, "data/investra.db")
                    for u in upload_entries:
                        zf.write(u["abs_path"], f"uploads/{u['rel_path']}")

            os.replace(tmp_archive, archive_path)

            # Mandatory post-creation validation
            validation = self.validate_backup(archive_name, verify_against_live_uploads=True)
            if not validation["valid"]:
                try:
                    os.remove(archive_path)
                except OSError:
                    pass
                raise ValueError(f"Backup validation failed: {validation.get('error')}")

            if prefix == "INVESTRA_AI_Backup":
                self._enforce_retention()

            return {
                "filename": archive_name,
                "path": archive_path,
                "size_bytes": os.path.getsize(archive_path),
                "created_at_utc": manifest["created_at_utc"],
                "db_size_bytes": db_size,
                "db_sha256": db_sha256,
                "upload_count": len(upload_entries),
                "validation": validation,
            }
        except Exception as exc:
            logger.error("Backup creation failed: %s", exc)
            raise

    def validate_backup(
        self, filename: str, verify_against_live_uploads: bool = False
    ) -> Dict[str, Any]:
        try:
            archive_path = self._safe_backup_path(filename)
        except ValueError as exc:
            return {"filename": filename, "valid": False, "error": str(exc)}

        if not os.path.isfile(archive_path):
            return {"filename": filename, "valid": False, "error": "Backup archive not found."}

        try:
            with zipfile.ZipFile(archive_path, "r") as zf:
                bad_file = zf.testzip()
                if bad_file is not None:
                    return {"filename": filename, "valid": False, "error": f"Corrupted ZIP entry: {bad_file}"}

                members = zf.namelist()
                for member in members:
                    if not _is_safe_zip_member(member):
                        return {"filename": filename, "valid": False, "error": f"Unsafe ZIP path detected: {member}"}

                if "manifest.json" not in members or "data/investra.db" not in members:
                    return {"filename": filename, "valid": False, "error": "Missing manifest.json or data/investra.db."}

                manifest = json.loads(zf.read("manifest.json").decode("utf-8"))

                with tempfile.TemporaryDirectory(prefix="investra_val_") as val_dir:
                    extracted_db = os.path.join(val_dir, "investra.db")
                    with zf.open("data/investra.db") as src, open(extracted_db, "wb") as dst:
                        shutil.copyfileobj(src, dst)

                    if _sha256_file(extracted_db) != manifest.get("db_sha256"):
                        return {"filename": filename, "valid": False, "error": "Database SHA-256 mismatch against manifest."}

                    conn = sqlite3.connect(extracted_db)
                    try:
                        integrity = conn.execute("PRAGMA integrity_check").fetchone()
                        if not integrity or str(integrity[0]).lower() != "ok":
                            return {"filename": filename, "valid": False, "error": f"SQLite integrity_check failed: {integrity}"}
                        tables = {
                            r[0]
                            for r in conn.execute(
                                "SELECT name FROM sqlite_master WHERE type='table'"
                            ).fetchall()
                        }
                        missing_tables = REQUIRED_TABLES - tables
                        if missing_tables:
                            return {
                                "filename": filename,
                                "valid": False,
                                "error": f"Missing required tables: {', '.join(sorted(missing_tables))}",
                            }
                    finally:
                        conn.close()

                    # Verify every upload listed in manifest
                    manifest_uploads = manifest.get("uploads", [])
                    for entry in manifest_uploads:
                        arc_path = entry.get("archive_path", "")
                        if not _is_safe_zip_member(arc_path) or arc_path not in members:
                            return {"filename": filename, "valid": False, "error": f"Missing upload in archive: {arc_path}"}
                        h = hashlib.sha256()
                        total = 0
                        with zf.open(arc_path) as uf:
                            while chunk := uf.read(65536):
                                h.update(chunk)
                                total += len(chunk)
                        if total != entry.get("size_bytes") or h.hexdigest() != entry.get("sha256"):
                            return {"filename": filename, "valid": False, "error": f"Checksum mismatch for upload: {arc_path}"}

                    if verify_against_live_uploads:
                        live_paths = {u["rel_path"] for u in self._collect_upload_files()}
                        backed_paths = {u["path"] for u in manifest_uploads}
                        if not live_paths.issubset(backed_paths):
                            return {"filename": filename, "valid": False, "error": "Backup upload inventory incomplete."}

                return {
                    "filename": filename,
                    "valid": True,
                    "created_at_utc": manifest.get("created_at_utc"),
                    "app_version": manifest.get("app_version"),
                    "db_size_bytes": manifest.get("db_size_bytes"),
                    "upload_count": len(manifest.get("uploads", [])),
                    "schema_tables_count": len(manifest.get("schema_tables", [])),
                }
        except Exception as exc:
            return {"filename": filename, "valid": False, "error": str(exc)}

    def list_backups(self) -> List[Dict[str, Any]]:
        results: List[Dict[str, Any]] = []
        if not os.path.isdir(self.backups_dir):
            return results
        entries = [
            f for f in os.listdir(self.backups_dir)
            if f.lower().endswith(".zip") and os.path.isfile(os.path.join(self.backups_dir, f))
        ]
        entries.sort(key=lambda name: os.path.getmtime(os.path.join(self.backups_dir, name)), reverse=True)
        for fname in entries:
            full_path = os.path.join(self.backups_dir, fname)
            val = self.validate_backup(fname)
            results.append({
                "filename": fname,
                "size_bytes": os.path.getsize(full_path),
                "created_at_utc": val.get("created_at_utc") or datetime.datetime.utcfromtimestamp(
                    os.path.getmtime(full_path)
                ).isoformat() + "Z",
                "valid": val.get("valid", False),
                "upload_count": val.get("upload_count", 0),
                "db_size_bytes": val.get("db_size_bytes", 0),
                "error": val.get("error"),
            })
        return results

    def _enforce_retention(self) -> None:
        all_backups = [
            b for b in self.list_backups()
            if b["filename"].startswith("INVESTRA_AI_Backup_") and b["valid"]
        ]
        if len(all_backups) <= self.retention_count or len(all_backups) <= 1:
            return
        for stale in all_backups[self.retention_count:]:
            # Never delete the last remaining valid backup
            try:
                os.remove(os.path.join(self.backups_dir, stale["filename"]))
            except OSError:
                pass

    def delete_backup(self, filename: str, confirm: bool = False) -> Dict[str, Any]:
        if not confirm:
            raise ValueError("Explicit confirmation (confirm=True) is required to delete a backup.")
        if BackupManager._restore_in_progress:
            raise RuntimeError("Cannot delete a backup while a restore operation is active.")
        if not self._global_lock.acquire(blocking=False):
            raise RuntimeError("Another backup or restore operation is currently in progress.")
        try:
            archive_path = self._safe_backup_path(filename)
            if not os.path.isfile(archive_path):
                raise FileNotFoundError(f"Backup not found: {filename}")

            valid_backups = [b for b in self.list_backups() if b["valid"]]
            if len(valid_backups) <= 1 and any(b["filename"] == filename for b in valid_backups):
                raise ValueError("Refusing to delete the only valid backup remaining.")

            os.remove(archive_path)
            return {"deleted": True, "filename": filename}
        finally:
            self._global_lock.release()

    def restore_backup(self, filename: str, confirm: bool = False) -> Dict[str, Any]:
        if not confirm:
            raise ValueError("Explicit confirmation (confirm=True) is required before restoring a backup.")
        if not self._global_lock.acquire(blocking=False):
            raise RuntimeError("Another backup or restore operation is currently in progress.")
        BackupManager._restore_in_progress = True
        try:
            archive_path = self._safe_backup_path(filename)
            validation = self.validate_backup(filename)
            if not validation["valid"]:
                raise ValueError(f"Backup validation failed; aborting restore: {validation.get('error')}")

            # Create safety backup of current live DB + uploads before modifying anything
            safety_info = None
            if os.path.isfile(self.db_path):
                safety_info = self._create_backup_unlocked(prefix="SAFETY_PreRestore")

            with tempfile.TemporaryDirectory(prefix="investra_restore_") as stage_dir:
                stage_db = os.path.join(stage_dir, "investra.db")
                stage_uploads = os.path.join(stage_dir, "uploads")
                os.makedirs(stage_uploads, exist_ok=True)

                with zipfile.ZipFile(archive_path, "r") as zf:
                    manifest = json.loads(zf.read("manifest.json").decode("utf-8"))
                    with zf.open("data/investra.db") as src, open(stage_db, "wb") as dst:
                        shutil.copyfileobj(src, dst)

                    for entry in manifest.get("uploads", []):
                        arc_path = entry["archive_path"]
                        rel_path = entry["path"]
                        if not _is_safe_zip_member(arc_path) or not _is_safe_zip_member(rel_path):
                            raise ValueError(f"Unsafe path in backup archive: {arc_path}")
                        dest_file = os.path.abspath(os.path.join(stage_uploads, rel_path))
                        if not dest_file.startswith(stage_uploads + os.sep):
                            raise ValueError(f"Staging path traversal blocked: {rel_path}")
                        os.makedirs(os.path.dirname(dest_file), exist_ok=True)
                        with zf.open(arc_path) as src, open(dest_file, "wb") as dst:
                            shutil.copyfileobj(src, dst)
                        if _sha256_file(dest_file) != entry["sha256"]:
                            raise ValueError(f"Staged file checksum mismatch: {rel_path}")

                # Quiesce SQLAlchemy connections before swapping SQLite file
                if self.engine is not None:
                    self.engine.dispose()

                rollback_dir = os.path.join(
                    os.path.dirname(self.db_path),
                    f".restore_rollback_{uuid.uuid4().hex[:8]}"
                )
                os.makedirs(rollback_dir, exist_ok=True)
                old_db_backup = os.path.join(rollback_dir, "investra.db")
                old_uploads_backup = os.path.join(rollback_dir, "uploads")

                try:
                    # Move current live DB + WAL/SHM sidecars into rollback_dir
                    if os.path.isfile(self.db_path):
                        shutil.move(self.db_path, old_db_backup)
                    for suffix in ("-wal", "-shm"):
                        sidecar = self.db_path + suffix
                        if os.path.isfile(sidecar):
                            shutil.move(sidecar, old_db_backup + suffix)

                    if os.path.isdir(self.uploads_dir):
                        shutil.move(self.uploads_dir, old_uploads_backup)

                    # Copy staged verified files into live locations
                    os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
                    shutil.copy2(stage_db, self.db_path)
                    shutil.copytree(stage_uploads, self.uploads_dir)

                    # Post-restore live DB integrity check
                    live_conn = sqlite3.connect(self.db_path)
                    try:
                        chk = live_conn.execute("PRAGMA integrity_check").fetchone()
                        if not chk or str(chk[0]).lower() != "ok":
                            raise ValueError("Post-restore live DB integrity check failed.")
                    finally:
                        live_conn.close()

                    shutil.rmtree(rollback_dir, ignore_errors=True)
                except Exception:
                    # Roll back to previous valid state
                    for suffix in ("", "-wal", "-shm"):
                        target = self.db_path + suffix
                        if os.path.isfile(target):
                            os.remove(target)
                        rb_file = old_db_backup + suffix
                        if os.path.isfile(rb_file):
                            shutil.move(rb_file, target)
                    if os.path.isdir(self.uploads_dir):
                        shutil.rmtree(self.uploads_dir, ignore_errors=True)
                    if os.path.isdir(old_uploads_backup):
                        shutil.move(old_uploads_backup, self.uploads_dir)
                    shutil.rmtree(rollback_dir, ignore_errors=True)
                    raise

            return {
                "restored": True,
                "filename": filename,
                "safety_backup": safety_info["filename"] if safety_info else None,
                "upload_count": validation.get("upload_count", 0),
                "db_size_bytes": os.path.getsize(self.db_path),
            }
        finally:
            BackupManager._restore_in_progress = False
            self._global_lock.release()
