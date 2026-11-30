import os
import io
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models.evidence import Evidence
from app.audit.ledger import verify_audit_chain

client = TestClient(app)

def get_token(email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]

def test_evidence_upload_valid_image_and_log():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Valid log file
    log_content = b"2026-11-22 11:30:00 UTC [SEC] Inbound connection from 198.51.100.42 to Port 22"
    res = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("firewall_alert.log", log_content, "text/plain")}
    )
    assert res.status_code == 200
    ev = res.json()
    assert ev["original_filename"] == "firewall_alert.log"
    assert ev["mime_type"] == "text/plain"
    assert len(ev["sha256_hash"]) == 64
    assert ev["processing_status"] in ["stored", "processing", "processed"]

    # 2. Valid PNG image (valid magic bytes \x89PNG\r\n\x1a\n)
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
    res_img = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("evidence_screenshot.png", png_bytes, "image/png")}
    )
    assert res_img.status_code == 200
    assert res_img.json()["mime_type"] == "image/png"

def test_evidence_upload_rejections():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Dangerous executable extension
    res_exe = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("malware_payload.exe", b"MZDummyPayloadContent", "application/octet-stream")}
    )
    assert res_exe.status_code == 400
    assert "strictly prohibited" in res_exe.json()["detail"]

    # 2. Unsupported format
    res_unsupported = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("archive.tar", b"dummy tar bytes", "application/x-tar")}
    )
    assert res_unsupported.status_code == 400
    assert "Unsupported format" in res_unsupported.json()["detail"]

    # 3. Empty file
    res_empty = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("empty.txt", b"", "text/plain")}
    )
    assert res_empty.status_code == 400
    assert "Empty files cannot be ingested" in res_empty.json()["detail"]

    # 4. Target non-existent investigation
    res_no_inv = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-NON-EXISTENT-999"},
        files={"file": ("sample.log", b"sample content", "text/plain")}
    )
    assert res_no_inv.status_code == 404

def test_sha256_verification_and_tampering_detection():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Ingest evidence
    original_data = b"Original pristine forensic content recorded at 11:32 UTC"
    res = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("tamper_test.txt", original_data, "text/plain")}
    )
    ev = res.json()
    ev_id = ev["evidence_id"]

    # 1. Verify pristine state
    v_res1 = client.post(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
    assert v_res1.status_code == 200
    assert v_res1.json()["status"] == "verified"

    # 2. Simulate physical file tampering on disk
    db = SessionLocal()
    db_ev = db.query(Evidence).filter(Evidence.evidence_id == ev_id).first()
    storage_path = db_ev.storage_path
    db.close()

    with open(storage_path, "wb") as f:
        f.write(b"TAMPERED CONTENT INJECTED BY ATTACKER")

    # 3. Re-verify - must detect mismatch and alert
    v_res2 = client.post(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
    assert v_res2.status_code == 200
    assert v_res2.json()["status"] == "mismatch"
    assert "tampering detected" in v_res2.json()["explanation"]

    # Check that database record marked as mismatch
    detail_res = client.get(f"/api/v1/evidence/{ev_id}", headers=headers)
    assert detail_res.json()["verification_status"] == "mismatch"

def test_role_based_access_control_on_evidence():
    inv_token = get_token("investigator@investra.ai", "InvestraCase2026!")
    view_token = get_token("viewer@investra.ai", "InvestraView2026!")
    admin_token = get_token("admin@investra.ai", "InvestraAdmin2026!")

    # Viewer cannot upload
    res_view_upload = client.post(
        "/api/v1/evidence/upload",
        headers={"Authorization": f"Bearer {view_token}"},
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("unauth.txt", b"test", "text/plain")}
    )
    assert res_view_upload.status_code == 403

    # Upload as investigator
    res_up = client.post(
        "/api/v1/evidence/upload",
        headers={"Authorization": f"Bearer {inv_token}"},
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("lifecycle_test.txt", b"lifecycle content", "text/plain")}
    )
    ev_id = res_up.json()["evidence_id"]

    # Investigator cannot delete
    del_inv = client.delete(f"/api/v1/evidence/{ev_id}", headers={"Authorization": f"Bearer {inv_token}"})
    assert del_inv.status_code == 403

    # Admin can delete
    del_admin = client.delete(f"/api/v1/evidence/{ev_id}", headers={"Authorization": f"Bearer {admin_token}"})
    assert del_admin.status_code == 200

def test_evidence_audit_history_and_retry():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Upload
    res = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("audit_track.txt", b"track audit events", "text/plain")}
    )
    ev_id = res.json()["evidence_id"]

    # Get evidence audit history
    audit_res = client.get(f"/api/v1/evidence/{ev_id}/audit", headers=headers)
    assert audit_res.status_code == 200
    events = audit_res.json()
    assert len(events) >= 1
    actions = [e["action"] for e in events]
    assert "EVIDENCE_UPLOADED" in actions

    # Retry processing
    retry_res = client.post(f"/api/v1/evidence/{ev_id}/retry-processing", headers=headers)
    assert retry_res.status_code == 200
    assert retry_res.json()["new_status"] == "queued"

    # Verify entire system audit chain is valid
    db = SessionLocal()
    is_valid, count, err = verify_audit_chain(db)
    db.close()
    assert is_valid is True
    assert count > 0
    assert err is None
