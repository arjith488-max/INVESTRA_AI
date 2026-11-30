import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.main import app
from app.config import Settings
from app.database import engine, SessionLocal
from app.models.audit import AuditEvent
from app.models.investigation import Investigation
from app.agents.swarm import MultiAgentInvestigationSwarm

client = TestClient(app)


def _login(email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_self_registration_forces_investigator_role():
    """Public registration must ignore client-supplied admin/reviewer roles."""
    for attempted_role in ("admin", "reviewer"):
        unique_email = f"reg_{attempted_role}_{uuid.uuid4().hex[:8]}@investra.ai"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "email": unique_email,
                "full_name": "Regression Test User",
                "password": "TestPassword2026!",
                "role": attempted_role,
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["user"]["role"] == "investigator"


def test_only_admin_can_elevate_user_role():
    """Only authenticated admins may elevate or change user roles."""
    unique_email = f"elevate_{uuid.uuid4().hex[:8]}@investra.ai"
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "full_name": "Elevation Target",
            "password": "TestPassword2026!",
            "role": "admin",
        },
    )
    assert reg_resp.status_code == 200
    target_id = reg_resp.json()["user"]["id"]
    inv_token = reg_resp.json()["access_token"]

    # Non-admin must be rejected with 403
    forbidden = client.patch(
        f"/api/v1/auth/users/{target_id}/role?role=reviewer",
        headers={"Authorization": f"Bearer {inv_token}"},
    )
    assert forbidden.status_code == 403

    # Admin can elevate
    admin_token = _login("admin@investra.ai", "InvestraAdmin2026!")
    ok = client.patch(
        f"/api/v1/auth/users/{target_id}/role?role=reviewer",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["role"] == "reviewer"


def test_production_requires_explicit_secret_key():
    """Production environment must reject the development SECRET_KEY fallback."""
    with pytest.raises(ValueError):
        Settings(ENVIRONMENT="production", _env_file=None)

    prod_ok = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a-strong-unique-production-secret-key-value",
        _env_file=None,
    )
    assert prod_ok.ENVIRONMENT == "production"


def test_sqlite_wal_busy_timeout_and_foreign_keys():
    """SQLite connections must enable WAL mode, 5000ms busy_timeout, and foreign_keys=ON."""
    with engine.connect() as conn:
        journal_mode = conn.execute(text("PRAGMA journal_mode")).scalar()
        busy_timeout = conn.execute(text("PRAGMA busy_timeout")).scalar()
        foreign_keys = conn.execute(text("PRAGMA foreign_keys")).scalar()

    assert str(journal_mode).lower() == "wal"
    assert int(busy_timeout) == 5000
    assert int(foreign_keys) == 1


def test_cors_allows_trusted_origins_and_blocks_untrusted():
    """CORS must allow Electron/localhost origins and reject untrusted external origins."""
    allowed = client.options(
        "/health",
        headers={"Origin": "app://investra.local", "Access-Control-Request-Method": "GET"},
    )
    assert allowed.headers.get("access-control-allow-origin") == "app://investra.local"

    blocked = client.options(
        "/health",
        headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "GET"},
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_swarm_execution_rollback_and_failure_audit(monkeypatch):
    """If an intermediate swarm stage fails, uncommitted changes roll back and AGENT_SWARM_FAILED is logged."""
    db = SessionLocal()
    try:
        inv = db.query(Investigation).filter(Investigation.investigation_id == "INV-2026-001").first()
        assert inv is not None
        original_status = inv.status

        swarm = MultiAgentInvestigationSwarm(db=db, investigation_id="INV-2026-001", actor_email="investigator@investra.ai")

        def _boom(*_args, **_kwargs):
            raise RuntimeError("Simulated threat detection failure")

        monkeypatch.setattr(swarm, "_run_threat_detection", _boom)

        with pytest.raises(RuntimeError, match="Simulated threat detection failure"):
            swarm.execute_swarm()

        db.refresh(inv)
        assert inv.status == original_status

        failed_event = (
            db.query(AuditEvent)
            .filter(
                AuditEvent.investigation_id == "INV-2026-001",
                AuditEvent.action == "AGENT_SWARM_FAILED",
            )
            .order_by(AuditEvent.timestamp.desc())
            .first()
        )
        assert failed_event is not None
        assert failed_event.outcome == "failure"
    finally:
        db.close()
