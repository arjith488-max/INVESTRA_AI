import os
import hashlib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import engine, Base, SessionLocal
from .api import api_router
from .models.user import User
from .models.investigation import Investigation
from .models.evidence import Evidence
from .security.auth import hash_password
from .audit.ledger import log_audit_event

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="INVESTRA AI - Unified Multi-Agent Investigation Platform",
    description="Enterprise Multi-Agent Intelligence & Forensics Backend by Team CYBER DAWN (Panimalar Engineering College)",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Configuration (explicit trusted origins, optional regex for preview deployments)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers_middleware(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["X-Investra-Governance"] = "Active"
    return response

app.include_router(api_router)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "INVESTRA AI Core Backend",
        "environment": settings.ENVIRONMENT,
        "team": "CYBER DAWN",
        "institution": "Panimalar Engineering College, Chennai"
    }

def seed_database():
    db = SessionLocal()
    try:
        # 1. Seed Initial Users
        if db.query(User).count() == 0:
            users_to_seed = [
                ("admin@investra.ai", "Chief Administrator", "admin", "InvestraAdmin2026!"),
                ("investigator@investra.ai", "Lead Investigator", "investigator", "InvestraCase2026!"),
                ("reviewer@investra.ai", "Senior Intelligence Reviewer", "reviewer", "InvestraReview2026!"),
                ("viewer@investra.ai", "Compliance Auditor", "viewer", "InvestraView2026!")
            ]
            for email, name, role, pwd in users_to_seed:
                user = User(
                    email=email,
                    full_name=name,
                    role=role,
                    hashed_password=hash_password(pwd),
                    is_active=True
                )
                db.add(user)
            db.commit()

            log_audit_event(
                db,
                actor_email="system@investra.local",
                action="SYSTEM_INITIALIZED",
                resource_type="system",
                metadata_json={"default_users_seeded": 4}
            )

        # 2. Seed 4 Fictional Demonstration Cases
        if db.query(Investigation).count() == 0:
            fictional_cases = [
                {
                    "investigation_id": "INV-2026-001",
                    "title": "Operation Apex Phantom",
                    "category": "cybersecurity",
                    "description": "Suspicious credential stuffing targeting elevated domain controller service accounts with anomalous lateral egress.",
                    "objective": "Identify breached credentials, reconstruct lateral path, and isolate compromised network segments.",
                    "priority": "critical",
                    "status": "active",
                    "assigned_investigator": "Lead Investigator",
                    "assigned_agents": ["supervisor", "data_analysis", "threat_detection", "evidence_correlation", "risk_analysis", "report_generation"],
                    "indicators": [{"type": "IP", "value": "198.51.100.42"}, {"type": "Account", "value": "svc_backup_admin"}]
                },
                {
                    "investigation_id": "INV-2026-002",
                    "title": "Project Cobalt Shield",
                    "category": "cybersecurity",
                    "description": "Outbound DNS tunneling and encrypted payload staging from isolated development enclaves.",
                    "objective": "Correlate packet captures with workstation host artifacts to detect beaconing frequency.",
                    "priority": "high",
                    "status": "under_review",
                    "assigned_investigator": "Lead Investigator",
                    "assigned_agents": ["supervisor", "threat_detection", "evidence_correlation"],
                    "indicators": [{"type": "Domain", "value": "ns1.phantom-drop.org"}, {"type": "Hash", "value": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"}]
                },
                {
                    "investigation_id": "INV-2026-003",
                    "title": "Aegis Breach Analysis",
                    "category": "cybersecurity",
                    "description": "Third-party vendor dependency manipulation resulting in unauthorized token generation and API key extraction.",
                    "objective": "Inspect package lockfiles, GitHub deployment tokens, and cloud audit trails.",
                    "priority": "medium",
                    "status": "completed",
                    "assigned_investigator": "Senior Intelligence Reviewer",
                    "assigned_agents": ["data_analysis", "report_generation"],
                    "indicators": [{"type": "CVE", "value": "CVE-2024-21413"}, {"type": "Repository", "value": "core-auth-gateway"}]
                },
                {
                    "investigation_id": "INV-2026-004",
                    "title": "Operation Vesper Ledger",
                    "category": "general",
                    "description": "Forensic reconciliation of cross-entity invoices, offshore wire transfers, and shell organization directors.",
                    "objective": "Reconstruct document correlation timeline, identify hidden beneficial owners, and extract anomaly patterns.",
                    "priority": "high",
                    "status": "active",
                    "assigned_investigator": "Lead Investigator",
                    "assigned_agents": ["supervisor", "data_analysis", "evidence_correlation", "risk_analysis"],
                    "indicators": [{"type": "Entity", "value": "Vesper Holdings Ltd"}, {"type": "Account", "value": "IBAN-CH93-0000-1111-2222"}]
                }
            ]

            for case_data in fictional_cases:
                inv = Investigation(
                    investigation_id=case_data["investigation_id"],
                    title=case_data["title"],
                    category=case_data["category"],
                    description=case_data["description"],
                    objective=case_data["objective"],
                    priority=case_data["priority"],
                    status=case_data["status"],
                    assigned_investigator=case_data["assigned_investigator"],
                    assigned_agents=case_data["assigned_agents"],
                    indicators=case_data["indicators"],
                    governance_config={"max_tool_invocations": 30, "human_approval_required_for_restricted": True},
                    is_synthetic_demo="Synthetic Demonstration Case"
                )
                db.add(inv)
            db.commit()

            # Seed a sample evidence file for INV-2026-001
            sample_content = (
                "2026-11-20 03:12:00 UTC [WARN] [AuthGateway] Recon probe from 198.51.100.42\n"
                "2026-11-20 03:14:22 UTC [INFO] [AuthGateway] Login SUCCESS for svc_backup_admin from 198.51.100.42\n"
                "2026-11-20 03:22:10 UTC [CRIT] [HostMonitor] Process spoolsv.exe injected by thread 4110 (Account: svc_backup_admin)\n"
                "2026-11-20 03:31:45 UTC [WARN] [EgressFirewall] 48291040 bytes transmitted to 198.51.100.42:443\n"
            )
            sample_filename = "auth_audit_202611.log"
            sample_path = os.path.join(settings.STORAGE_DIR, f"seed_{sample_filename}")
            with open(sample_path, "w", encoding="utf-8") as f:
                f.write(sample_content)
            
            sample_hash = hashlib.sha256(sample_content.encode("utf-8")).hexdigest()
            ev = Evidence(
                evidence_id="EVD-2026-001",
                investigation_id="INV-2026-001",
                original_filename=sample_filename,
                stored_filename=f"seed_{sample_filename}",
                mime_type="text/plain",
                file_extension=".log",
                file_size_bytes=len(sample_content.encode("utf-8")),
                sha256_hash=sample_hash,
                storage_path=sample_path,
                uploaded_by="investigator@investra.ai",
                processing_status="processed",
                verification_status="verified",
                extracted_text_preview=sample_content,
                metadata_json={"seeded_demonstration": True}
            )
            db.add(ev)
            db.commit()

            log_audit_event(
                db,
                actor_email="system@investra.local",
                action="DEMO_CASES_SEEDED",
                resource_type="investigation",
                metadata_json={"cases_count": 4}
            )
    finally:
        db.close()

# Run seed on startup
seed_database()
