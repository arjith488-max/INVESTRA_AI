import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal
from app.audit.ledger import verify_audit_chain, log_audit_event

client = TestClient(app)

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert "CYBER DAWN" in data["team"]

def test_authentication_flow():
    # 1. Login with seeded admin
    login_res = client.post("/api/v1/auth/login", json={
        "email": "admin@investra.ai",
        "password": "InvestraAdmin2026!"
    })
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    assert token is not None

    # 2. Get Current Profile
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "admin@investra.ai"
    assert me_res.json()["role"] == "admin"

def test_investigations_and_seed_records():
    # Login as investigator
    login_res = client.post("/api/v1/auth/login", json={
        "email": "investigator@investra.ai",
        "password": "InvestraCase2026!"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # List investigations - must include the 4 fictional demonstration cases
    res = client.get("/api/v1/investigations", headers=headers)
    assert res.status_code == 200
    invs = res.json()
    assert len(invs) >= 4
    case_titles = [i["title"] for i in invs]
    assert "Operation Apex Phantom" in case_titles
    assert "Operation Vesper Ledger" in case_titles

    # Create new investigation
    create_res = client.post("/api/v1/investigations", headers=headers, json={
        "title": "Operation Cerberus Gate",
        "category": "cybersecurity",
        "description": "Unauthorized API token rotation detected in Kubernetes ingress controller.",
        "objective": "Determine attack path and enforce token revocation.",
        "priority": "critical"
    })
    assert create_res.status_code == 200
    new_inv = create_res.json()
    assert new_inv["title"] == "Operation Cerberus Gate"
    assert new_inv["status"] == "active"

def test_evidence_integrity_and_sha256():
    login_res = client.post("/api/v1/auth/login", json={
        "email": "investigator@investra.ai",
        "password": "InvestraCase2026!"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload test evidence
    file_bytes = b"Timestamp: 2026-11-22 10:00:00 UTC Host: 10.0.0.1 Action: Unauthorized SSH login by root"
    res = client.post(
        "/api/v1/evidence/upload",
        headers=headers,
        data={"investigation_id": "INV-2026-001"},
        files={"file": ("incident_log.txt", file_bytes, "text/plain")}
    )
    assert res.status_code == 200
    ev = res.json()
    assert ev["verification_status"] == "verified"
    assert len(ev["sha256_hash"]) == 64

    # Verify Hash Endpoint
    verify_res = client.post(f"/api/v1/evidence/{ev['evidence_id']}/verify-hash", headers=headers)
    assert verify_res.status_code == 200
    vdata = verify_res.json()
    assert vdata["status"] == "verified"
    assert vdata["recalculated_hash"] == ev["sha256_hash"]

def test_multi_agent_swarm_execution():
    login_res = client.post("/api/v1/auth/login", json={
        "email": "investigator@investra.ai",
        "password": "InvestraCase2026!"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Run agent swarm on INV-2026-001
    swarm_res = client.post("/api/v1/agents/execute/INV-2026-001", headers=headers)
    assert swarm_res.status_code == 200
    data = swarm_res.json()
    assert data["status"] == "completed"
    assert len(data["agents_executed"]) == 6

    # Verify agent status list
    status_res = client.get("/api/v1/agents/status/INV-2026-001", headers=headers)
    assert status_res.status_code == 200
    runs = status_res.json()
    assert len(runs) >= 6
    completed_names = [r["agent_name"] for r in runs if r["status"] == "completed"]
    assert "supervisor" in completed_names
    assert "report_generation" in completed_names

def test_audit_ledger_cryptographic_chain():
    db = SessionLocal()
    try:
        is_valid, count, err_idx = verify_audit_chain(db)
        assert is_valid is True
        assert count > 0
        assert err_idx is None
    finally:
        db.close()
