import hashlib
import json
import os
import sqlite3
import zipfile
import pytest
from app.backup.manager import BackupManager, resolve_sqlite_db_path


def _create_sample_env(tmp_path):
    data_dir = tmp_path / "data"
    uploads_dir = tmp_path / "uploads"
    backups_dir = tmp_path / "backups"
    data_dir.mkdir(parents=True, exist_ok=True)
    uploads_dir.mkdir(parents=True, exist_ok=True)
    backups_dir.mkdir(parents=True, exist_ok=True)

    db_path = data_dir / "investra.db"
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT)")
    conn.execute("CREATE TABLE investigations (id TEXT PRIMARY KEY, title TEXT)")
    conn.execute("CREATE TABLE evidence (id TEXT PRIMARY KEY, filename TEXT, sha256 TEXT)")
    conn.execute("CREATE TABLE audit_events (id TEXT PRIMARY KEY, action TEXT)")
    conn.execute("INSERT INTO users VALUES ('u1', 'investigator@investra.ai')")
    conn.execute("INSERT INTO investigations VALUES ('INV-1', 'Operation Phantom')")
    conn.execute("INSERT INTO audit_events VALUES ('a1', 'CASE_CREATED')")
    conn.commit()
    conn.close()

    f1 = uploads_dir / "log1.txt"
    f1.write_text("2026-11-29 auth success", encoding="utf-8")
    f2 = uploads_dir / "sub" / "capture.bin"
    f2.parent.mkdir(parents=True, exist_ok=True)
    f2.write_bytes(b"\x89PNG\r\n\x1a\nSAMPLE_IMAGE_BYTES")

    mgr = BackupManager(
        db_path=str(db_path),
        uploads_dir=str(uploads_dir),
        backups_dir=str(backups_dir),
        retention_count=3,
    )
    return mgr, db_path, uploads_dir, backups_dir


def test_backup_creation_wal_records_uploads_and_validation(tmp_path):
    """Covers tests 1–7: creation, WAL mode data, records, multiple uploads, ZIP, SHA-256, integrity."""
    mgr, db_path, uploads_dir, _ = _create_sample_env(tmp_path)

    # Write a WAL-mode row and keep a second connection open to exercise WAL backup
    wal_conn = sqlite3.connect(str(db_path))
    wal_conn.execute("INSERT INTO investigations VALUES ('INV-WAL', 'WAL Active Case')")
    wal_conn.commit()

    try:
        info = mgr.create_backup()
    finally:
        wal_conn.close()

    assert info["filename"].startswith("INVESTRA_AI_Backup_")
    assert info["upload_count"] == 2
    assert info["validation"]["valid"] is True
    assert os.path.isfile(info["path"])

    with zipfile.ZipFile(info["path"], "r") as zf:
        assert zf.testzip() is None
        names = set(zf.namelist())
        assert "manifest.json" in names
        assert "data/investra.db" in names
        assert "uploads/log1.txt" in names
        assert "uploads/sub/capture.bin" in names
        manifest = json.loads(zf.read("manifest.json").decode("utf-8"))
        assert manifest["upload_count"] == 2


def test_secret_files_excluded_from_backup(tmp_path):
    """Covers test 14 (security): .env, keystore.properties, .keystore never enter backup ZIP."""
    mgr, _, uploads_dir, _ = _create_sample_env(tmp_path)
    (uploads_dir / ".env").write_text("SECRET_KEY=should_not_leak", encoding="utf-8")
    (uploads_dir / "investra-release.keystore").write_bytes(b"KEYSTORE_DATA")
    (uploads_dir / "keystore.properties").write_text("storePassword=secret", encoding="utf-8")

    info = mgr.create_backup()
    with zipfile.ZipFile(info["path"], "r") as zf:
        names = zf.namelist()
        assert not any(".env" in n or "keystore" in n for n in names)


def test_restore_success_and_original_preservation(tmp_path):
    """Covers tests 8 & 14: successful restore recovers DB + uploads and preserves original backup."""
    mgr, db_path, uploads_dir, backups_dir = _create_sample_env(tmp_path)
    bkp = mgr.create_backup()

    # Simulate accidental data loss / modification
    conn = sqlite3.connect(str(db_path))
    conn.execute("DELETE FROM investigations")
    conn.commit()
    conn.close()
    (uploads_dir / "log1.txt").unlink()

    res = mgr.restore_backup(bkp["filename"], confirm=True)
    assert res["restored"] is True
    assert res["safety_backup"].startswith("SAFETY_PreRestore_")
    assert os.path.isfile(bkp["path"])

    # Verify restored DB & uploads
    conn = sqlite3.connect(str(db_path))
    rows = conn.execute("SELECT id FROM investigations").fetchall()
    conn.close()
    assert ("INV-1",) in rows
    assert (uploads_dir / "log1.txt").read_text(encoding="utf-8") == "2026-11-29 auth success"
    assert os.path.isfile(uploads_dir / "sub" / "capture.bin")


def test_restore_failure_rolls_back_to_previous_state(tmp_path, monkeypatch):
    """Covers test 9: simulated failure during live swap automatically rolls back to previous valid DB."""
    mgr, db_path, uploads_dir, _ = _create_sample_env(tmp_path)
    bkp = mgr.create_backup()

    # Add a newer record that must survive if restore fails mid-swap
    conn = sqlite3.connect(str(db_path))
    conn.execute("INSERT INTO investigations VALUES ('INV-LIVE', 'Must Survive Rollback')")
    conn.commit()
    conn.close()

    import shutil
    real_copytree = shutil.copytree

    def _boom_copytree(src, dst, *args, **kwargs):
        raise OSError("Simulated disk write failure during restore")

    monkeypatch.setattr(shutil, "copytree", _boom_copytree)
    try:
        with pytest.raises(OSError, match="Simulated disk write failure"):
            mgr.restore_backup(bkp["filename"], confirm=True)
    finally:
        monkeypatch.setattr(shutil, "copytree", real_copytree)

    conn = sqlite3.connect(str(db_path))
    rows = [r[0] for r in conn.execute("SELECT id FROM investigations").fetchall()]
    conn.close()
    assert "INV-LIVE" in rows
    assert (uploads_dir / "log1.txt").is_file()


def test_corrupted_missing_upload_and_path_traversal_rejection(tmp_path):
    """Covers tests 10, 11, 12: corrupted ZIP, missing upload, and ZIP path traversal rejected."""
    mgr, _, _, backups_dir = _create_sample_env(tmp_path)

    # 10. Corrupted archive
    bad_zip = backups_dir / "corrupt.zip"
    bad_zip.write_bytes(b"NOT_A_VALID_ZIP_FILE")
    val_bad = mgr.validate_backup("corrupt.zip")
    assert val_bad["valid"] is False

    # 11. Missing evidence file in archive
    valid_info = mgr.create_backup()
    tampered_zip = backups_dir / "missing_upload.zip"
    with zipfile.ZipFile(valid_info["path"], "r") as zin, zipfile.ZipFile(tampered_zip, "w") as zout:
        for item in zin.infolist():
            if item.filename != "uploads/log1.txt":
                zout.writestr(item, zin.read(item.filename))
    val_missing = mgr.validate_backup("missing_upload.zip")
    assert val_missing["valid"] is False
    assert "Missing upload" in val_missing["error"]

    # 12. ZIP path traversal protection
    trav_zip = backups_dir / "traversal.zip"
    with zipfile.ZipFile(trav_zip, "w") as zf:
        zf.writestr("../../evil.txt", "pwned")
    val_trav = mgr.validate_backup("traversal.zip")
    assert val_trav["valid"] is False
    assert "Unsafe ZIP path" in val_trav["error"]


def test_retention_policy_and_only_backup_protection(tmp_path):
    """Covers test 13: retention keeps latest N and never deletes the only valid backup."""
    mgr, _, _, backups_dir = _create_sample_env(tmp_path)
    created = [mgr.create_backup()["filename"] for _ in range(5)]

    listed = [b for b in mgr.list_backups() if b["filename"].startswith("INVESTRA_AI_Backup_")]
    assert len(listed) == 3  # retention_count=3

    # Delete 2 of the 3, then verify the last remaining valid backup cannot be deleted
    mgr.delete_backup(listed[0]["filename"], confirm=True)
    mgr.delete_backup(listed[1]["filename"], confirm=True)
    with pytest.raises(ValueError, match="only valid backup"):
        mgr.delete_backup(listed[2]["filename"], confirm=True)


def test_concurrent_backup_restore_lock_and_path_resolution(tmp_path):
    """Covers tests 15 & 16: concurrent lock protection and SQLite persistent path resolution."""
    mgr, db_path, _, _ = _create_sample_env(tmp_path)

    assert resolve_sqlite_db_path(f"sqlite:///{str(db_path)}") == str(db_path)

    # Simulate active lock held by another thread/operation
    assert BackupManager._global_lock.acquire(blocking=False)
    try:
        with pytest.raises(RuntimeError, match="currently in progress"):
            mgr.create_backup()
    finally:
        BackupManager._global_lock.release()
