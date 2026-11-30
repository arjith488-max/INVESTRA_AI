import io
import time
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models.investigation import Investigation
from app.models.evidence import Evidence
from app.models.audit import AuditEvent
from app.audit.ledger import verify_audit_chain, calculate_event_hash

client = TestClient(app)

def get_token_for(email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]

def test_phase5_complete_15_step_investigation_scenario():
    """Executes the full end-to-end autonomous investigation lifecycle from authentication to court PDF export."""
    
    # 1. Authenticate an investigator
    token = get_token_for("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create a new investigation
    case_payload = {
        "title": "E2E Automated Security Validation Operation",
        "category": "cybersecurity",
        "description": "Synthetic verification case for full autonomous agent pipeline, threat intel, and PDF report.",
        "objective": "Verify end-to-end forensic chain of custody and multi-agent coordination.",
        "priority": "critical"
    }
    res_case = client.post("/api/v1/investigations", headers=headers, json=case_payload)
    assert res_case.status_code == 200
    case_data = res_case.json()
    case_id = case_data["investigation_id"]
    assert case_id.startswith("INV-")

    # 3. Upload a synthetic evidence file
    synthetic_log = (
        "2026-11-22 04:15:00 UTC [AUTH] Inbound SSH connection from 198.51.100.42 to Port 22\n"
        "2026-11-22 04:15:32 UTC [AUTH] Failed password for svc_backup_admin from 198.51.100.42\n"
        "2026-11-22 04:16:10 UTC [AUTH] Accepted password for svc_backup_admin from 198.51.100.42\n"
        "2026-11-22 04:22:05 UTC [NETW] Outbound HTTPS beacon to c2-beacon.darkops.io\n"
    )
    res_upload = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": case_id},
        files={"file": ("synthetic_auth_gateway.log", synthetic_log.encode("utf-8"), "text/plain")}
    )
    assert res_upload.status_code == 200
    ev_data = res_upload.json()
    evidence_id = ev_data["evidence_id"]
    assert len(ev_data["sha256_hash"]) == 64

    # 4. Generate and verify its SHA-256 hash
    res_verify = client.post(f"/api/v1/evidence/{evidence_id}/verify-hash", headers=headers)
    assert res_verify.status_code == 200
    assert res_verify.json()["status"] == "verified"
    assert res_verify.json()["stored_hash"] == res_verify.json()["recalculated_hash"]

    # 5. Extract text and entities
    res_extract = client.post(f"/api/v1/graph/{case_id}/extract-entities/{evidence_id}", headers=headers)
    assert res_extract.status_code == 200
    extract_result = res_extract.json()
    assert extract_result["status"] == "success"
    assert extract_result["entities_extracted"] >= 2

    # 6. Generate the evidence graph
    res_graph = client.get(f"/api/v1/graph/{case_id}", headers=headers)
    assert res_graph.status_code == 200
    graph_data = res_graph.json()
    assert graph_data["total_nodes"] >= 2
    assert "verified_links_count" in graph_data

    # 7. Run the six-agent investigation
    res_swarm = client.post(f"/api/v1/agents/execute/{case_id}", headers=headers)
    assert res_swarm.status_code == 200
    swarm_data = res_swarm.json()
    assert swarm_data["status"] == "completed"
    assert len(swarm_data["agents_executed"]) == 6

    # 8. Reconstruct the incident timeline
    res_timeline = client.post(f"/api/v1/timeline/{case_id}/reconstruct", headers=headers)
    assert res_timeline.status_code == 200
    timeline_data = res_timeline.json()
    assert timeline_data["status"] == "reconstructed"
    assert timeline_data["events_count"] > 0
    assert timeline_data["verified_events_count"] > 0

    # 9. Retrieve threat intelligence
    res_intel = client.get("/api/v1/threat-intel/lookup?type=ip_address&value=198.51.100.42", headers=headers)
    assert res_intel.status_code == 200
    intel_data = res_intel.json()
    assert intel_data["status"] in ("malicious", "suspicious", "clean", "unavailable")
    assert "provider" in intel_data

    # 10. Calculate the explainable risk score
    res_risk = client.post(f"/api/v1/risk/{case_id}/calculate", headers=headers)
    assert res_risk.status_code == 200
    risk_data = res_risk.json()
    assert 0 <= risk_data["risk_score"] <= 100
    assert risk_data["overall_risk_level"] in ("low", "medium", "high", "critical")
    assert "factor_breakdown" in risk_data

    # 11. Ask the Investigation Copilot a question
    res_copilot = client.post(
        f"/api/v1/copilot/{case_id}/query",
        headers=headers,
        json={"query": "What suspicious activity was detected in this investigation?"}
    )
    assert res_copilot.status_code == 200
    copilot_data = res_copilot.json()
    assert "answer" in copilot_data
    assert len(copilot_data["citations"]) > 0

    # 12. Generate the 17-section intelligence report
    res_report = client.post(f"/api/v1/reports/{case_id}/regenerate", headers=headers)
    assert res_report.status_code == 200
    report_data = res_report.json()
    sections = report_data["sections_json"]
    assert len(sections) >= 14
    assert "01_identification" in sections or "1_cover" in sections

    # 13. Export the PDF
    res_pdf = client.get(f"/api/v1/reports/{case_id}/export/pdf", headers=headers)
    assert res_pdf.status_code == 200
    assert res_pdf.headers["content-type"] == "application/pdf"
    assert res_pdf.content.startswith(b"%PDF-")

    # 14. Verify the audit trail
    res_audit = client.get("/api/v1/audit/verify", headers=headers)
    assert res_audit.status_code == 200
    audit_verify = res_audit.json()
    assert audit_verify["is_valid"] is True
    assert audit_verify["total_records"] > 0
    assert audit_verify["first_tampered_index"] is None

    # 15. Confirm that unauthorized users cannot access restricted operations
    viewer_token = get_token_for("viewer@investra.ai", "InvestraView2026!")
    viewer_headers = {"Authorization": f"Bearer {viewer_token}"}

    # Viewer attempting to upload evidence must be rejected with HTTP 403 Forbidden
    res_viewer_upload = client.post(
        "/api/v1/evidence/upload",
        headers=viewer_headers,
        data={"investigation_id": case_id},
        files={"file": ("unauthorized.log", b"test", "text/plain")}
    )
    assert res_viewer_upload.status_code == 403

    # Viewer attempting to execute swarm must be rejected with HTTP 403 Forbidden
    res_viewer_swarm = client.post(f"/api/v1/agents/execute/{case_id}", headers=viewer_headers)
    assert res_viewer_swarm.status_code == 403

def test_security_auth_and_invalid_token():
    # 1. Invalid credentials
    res_bad = client.post("/api/v1/auth/login", json={"email": "nonexistent@investra.ai", "password": "WrongPassword!"})
    assert res_bad.status_code == 401

    # 2. Invalid JWT token
    res_invalid_jwt = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert res_invalid_jwt.status_code == 401

def test_security_path_traversal_and_malicious_upload():
    token = get_token_for("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Dangerous executable format prohibited
    res_exe = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("trojan.exe", b"MZDummyExecutableBytes", "application/octet-stream")}
    )
    assert res_exe.status_code == 400
    assert "prohibited" in res_exe.json()["detail"].lower()

    # 2. Path traversal in filename sanitized safely without error
    res_trav = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("../../../../etc/passwd.log", b"root:x:0:0:root:/root:/bin/bash", "text/plain")}
    )
    # The file should either be sanitized safely or uploaded as clean basename
    assert res_trav.status_code in (200, 400)
    if res_trav.status_code == 200:
        clean_name = res_trav.json()["original_filename"]
        assert ".." not in clean_name
        assert "/" not in clean_name

def test_tamper_evident_audit_detection():
    """Explicitly tampers with an audit record in the database and proves that verify_audit_chain detects it!"""
    db = SessionLocal()
    try:
        # Get an existing event
        event = db.query(AuditEvent).first()
        assert event is not None

        original_action = event.action
        try:
            # Tamper with the record
            event.action = "TAMPERED_ACTION_FOR_TESTING"
            db.commit()

            # Audit chain verification MUST fail!
            is_valid, total, tampered_idx = verify_audit_chain(db)
            assert is_valid is False
            assert tampered_idx is not None
        finally:
            # Restore the original action to maintain clean state
            event.action = original_action
            db.commit()

        # Audit chain verification should now pass
        is_valid_restored, _, _ = verify_audit_chain(db)
        assert is_valid_restored is True
    finally:
        db.close()
