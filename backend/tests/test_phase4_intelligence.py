import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.llm.client import GeminiClient
from app.threat_intel.service import ThreatIntelligenceService
from app.timeline.reconstruction import EventReconstructionService, parse_and_normalize_timestamp
from app.risk.engine import ExplainableRiskEngine
from app.copilot.service import InvestigationCopilot
from app.reports.generator import ComprehensiveReportGenerator
from app.schemas.schemas import AgentTaskOutput
from app.models.investigation import Investigation
from app.models.approval import ApprovalRequest

client = TestClient(app)

def get_token(email: str = "investigator@investra.ai", password: str = "InvestraCase2026!") -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]

def test_gemini_client_fallback_and_token_tracking():
    # Test client with blank key to verify deterministic fallback
    offline_client = GeminiClient(api_key="", model_name="gemini-1.5-pro")
    assert not offline_client.is_configured()

    def dummy_fallback():
        return {
            "text": "Deterministic fallback reasoning: identified C2 beacon pattern.",
            "data": {"iocs": ["198.51.100.42"]}
        }

    res = offline_client.execute_with_fallback(
        prompt="Analyze intrusion vector",
        fallback_func=dummy_fallback
    )

    assert res["status"] == "success"
    assert res["is_llm_generated"] is False
    assert res["provider"] == "deterministic_fallback"
    assert res["model"] == "rule_based_forensic_engine"
    assert "Deterministic fallback reasoning" in res["content"]
    assert res["token_usage"] == 0
    assert "fallback_reason" in res

def test_six_agent_structured_output_schema():
    # Validates strict Pydantic AgentTaskOutput structure
    task_out = AgentTaskOutput(
        agent_id="threat_detection",
        task="Detect anomalous lateral movement and C2 infrastructure",
        execution_status="completed",
        findings=[{
            "finding_id": "FND-001",
            "observed_fact": "Port 443 outbound traffic to 198.51.100.42",
            "ai_interpretation": "Suspected Cobalt Strike beacon",
            "confidence": 0.92,
            "verification_status": "ai_suggested"
        }],
        evidence_references=["firewall_alert.log"],
        reasoning_summary="Observed connection matches known threat actor TTPs.",
        confidence=0.92,
        timestamp="2026-11-22T10:14:22Z",
        errors=None
    )

    assert task_out.agent_id == "threat_detection"
    assert task_out.execution_status == "completed"
    assert len(task_out.findings) == 1
    assert task_out.evidence_references == ["firewall_alert.log"]
    assert task_out.confidence >= 0.90

def test_threat_intel_caching_and_unavailable_handling():
    db = SessionLocal()
    try:
        service = ThreatIntelligenceService(db)

        # 1. Known malicious indicator in local knowledgebase
        res_mal = service.lookup_indicator("ip_address", "198.51.100.42", investigation_id="INV-2026-001")
        assert res_mal["status"] == "malicious"
        assert res_mal["threat_score"] > 80
        assert "INVESTRA" in res_mal["attribution_source"]

        # 2. Cache test - second lookup should be from cache
        res_cached = service.lookup_indicator("ip_address", "198.51.100.42", investigation_id="INV-2026-001")
        assert res_cached["from_cache"] is True
        assert res_cached["status"] == "malicious"

        # 3. Unconfigured indicator without external key must return status="unavailable"
        # and MUST NOT be claimed as safe!
        res_unavail = service.lookup_indicator("ip_address", "8.8.8.8", investigation_id="INV-2026-001")
        if not service.vt_api_key and not service.abuse_api_key:
            assert res_unavail["status"] == "unavailable"
            assert res_unavail["is_unavailable"] is True
            assert "cannot prove safety" in res_unavail["details"].get("advisory", "")
    finally:
        db.close()

def test_timeline_reconstruction_and_utc_normalization():
    db = SessionLocal()
    try:
        # Test timestamp parsing
        iso_dt = parse_and_normalize_timestamp("2026-11-22 10:14:22 UTC")
        assert iso_dt is not None
        assert iso_dt.year == 2026
        assert iso_dt.hour == 10

        # Reconstruct timeline for Case 1
        service = EventReconstructionService(db, "INV-2026-001")
        events = service.reconstruct_timeline()
        assert len(events) > 0

        # Verify UTC sorting
        for i in range(len(events) - 1):
            assert events[i].normalized_timestamp <= events[i+1].normalized_timestamp

        # Verify separation of verified forensic facts and inferred events
        verified_count = sum(1 for e in events if e.is_verified)
        inferred_count = sum(1 for e in events if not e.is_verified)
        assert verified_count > 0
        assert inferred_count > 0

        # Test category filtering
        network_events = service.get_timeline(category="network")
        for ne in network_events:
            assert ne.event_category == "network"
    finally:
        db.close()

def test_explainable_risk_reproducibility_and_deduplication():
    db = SessionLocal()
    try:
        engine = ExplainableRiskEngine(db, "INV-2026-001")
        res1 = engine.calculate_risk()
        res2 = engine.calculate_risk()

        # Deterministic scoring check: both runs must produce identical score
        assert res1["risk_score"] == res2["risk_score"]
        assert res1["overall_risk_level"] == res2["overall_risk_level"]
        assert 0 <= res1["risk_score"] <= 100
        assert "factor_breakdown" in res1
        assert "indicator_severity" in res1["factor_breakdown"]
        assert "evidence_corroboration" in res1["factor_breakdown"]
        assert "graph_topology" in res1["factor_breakdown"]
        assert "timeline_progression" in res1["factor_breakdown"]
    finally:
        db.close()

def test_copilot_grounded_citations_and_disclaimer():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Query Copilot
    res = client.post(
        "/api/v1/copilot/INV-2026-001/query",
        headers=headers,
        json={"query": "What are the most suspicious indicators in this investigation?"}
    )
    assert res.status_code == 200
    data = res.json()
    assert "answer" in data
    assert "citations" in data
    assert len(data["citations"]) > 0
    assert "safety_notice" in data
    assert "human approval" in data["safety_notice"].lower()

def test_intelligence_report_17_sections_and_pdf_export():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Regenerate report
    res_regen = client.post("/api/v1/reports/INV-2026-001/regenerate", headers=headers)
    assert res_regen.status_code == 200
    report = res_regen.json()
    sections = report["sections_json"]

    # Verify key sections exist
    assert "01_identification" in sections
    assert "03_executive_summary" in sections
    assert "06_evidence_inventory" in sections
    assert "10_incident_timeline" in sections
    assert "11_risk_assessment" in sections
    assert "12_verified_findings" in sections
    assert "13_ai_hypotheses" in sections
    assert "17_audit_signoff" in sections

    # 2. Export PDF
    res_pdf = client.get("/api/v1/reports/INV-2026-001/export/pdf", headers=headers)
    assert res_pdf.status_code == 200
    assert res_pdf.headers["content-type"] == "application/pdf"
    assert res_pdf.content.startswith(b"%PDF-")
    assert len(res_pdf.content) > 1000  # Genuine rendered PDF bytes
