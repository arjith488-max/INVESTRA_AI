import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.evidence.entity_extractor import extract_entities_from_text
from app.evidence.ocr_engine import extract_content_from_file
from app.graph.correlation_engine import ForensicCorrelationEngine
from app.models.investigation import Investigation
from app.models.entity import Entity, EntityRelationship

client = TestClient(app)

def get_token(email: str = "investigator@investra.ai", password: str = "InvestraCase2026!") -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]

def test_entity_extractor_deterministic():
    sample_text = """
    Incident Report:
    Attacker from IP 198.51.100.77 connected to host resolving to c2-beacon.darkops.io.
    User account admin_svc was targeted. Contact analyst at security-ops@corp.internal.
    Payload dropped SHA256: 2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae.
    Ransom note demanded payment to Bitcoin address 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa.
    Vulnerability referenced: CVE-2024-38077.
    """
    entities = extract_entities_from_text(sample_text, source_evidence_id="EVD-TEST-001")
    
    types_found = {e["entity_type"] for e in entities}
    values_found = {e["normalized_value"] for e in entities}

    assert "ip_address" in types_found
    assert "198.51.100.77" in values_found

    assert "domain" in types_found
    assert "c2-beacon.darkops.io" in values_found

    assert "account" in types_found
    assert "admin_svc" in values_found

    assert "email" in types_found
    assert "security-ops@corp.internal" in values_found

    assert "file_hash" in types_found
    assert "2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae" in values_found

    assert "crypto_wallet" in types_found
    assert "vulnerability" in types_found

    for e in entities:
        assert e["source_evidence_id"] == "EVD-TEST-001"
        assert e["confidence"] >= 0.70

def test_ocr_content_extractor(tmp_path):
    test_txt = tmp_path / "firewall.log"
    test_txt.write_text("2026-11-22 10:00:00 Connection blocked from 203.0.113.19")

    res = extract_content_from_file(str(test_txt), ".log")
    assert res["status"] in ["extracted", "success"]
    assert "203.0.113.19" in res["extracted_text"]
    assert res["total_characters"] > 0
    assert res["method"] in ["plain_text", "text_decode", "pymupdf_digital", "ocr_tesseract"]

def test_forensic_correlation_engine_separation():
    db = SessionLocal()
    try:
        inv_id = "INV-2026-001"

        # Ensure entity records exist
        ent1 = db.query(Entity).filter(Entity.name == "198.51.100.42").first()
        if not ent1:
            ent1 = Entity(
                entity_id="ENT-IP-TEST",
                investigation_id=inv_id,
                name="198.51.100.42",
                entity_type="ip_address",
                is_verified=True,
                source_evidence_ids=["EVD-001"]
            )
            db.add(ent1)

        ent2 = db.query(Entity).filter(Entity.name == "suspicious-c2.net").first()
        if not ent2:
            ent2 = Entity(
                entity_id="ENT-DOM-TEST",
                investigation_id=inv_id,
                name="suspicious-c2.net",
                entity_type="domain",
                is_verified=True,
                source_evidence_ids=["EVD-001"]
            )
            db.add(ent2)
        db.commit()

        correlator = ForensicCorrelationEngine(db, inv_id, "investigator@investra.ai")
        result = correlator.run_correlation()

        assert result["status"] in ["completed", "success"]
        assert result["investigation_id"] == inv_id
        assert result["total_entities"] >= 2
        assert "verified_facts_count" in result
        assert "ai_hypotheses_count" in result

        # Verify strict separation: Verified facts vs AI Hypotheses
        edges = db.query(EntityRelationship).filter(EntityRelationship.investigation_id == inv_id).all()
        for edge in edges:
            assert isinstance(edge.is_verified, bool)
            if edge.is_verified:
                assert edge.relationship_type != "potentially_related"
                assert float(edge.confidence_score or "0.8") >= 0.80
            else:
                assert float(edge.confidence_score or "0.75") <= 0.85

    finally:
        db.close()

def test_graph_api_and_edge_verification():
    token = get_token("investigator@investra.ai", "InvestraCase2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Fetch Graph
    res = client.get("/api/v1/graph/INV-2026-001", headers=headers)
    assert res.status_code == 200
    graph = res.json()
    assert "nodes" in graph
    assert "edges" in graph
    assert "verified_links_count" in graph
    assert "ai_suggested_links_count" in graph
    assert graph["investigation_id"] == "INV-2026-001"

    # 2. Run Correlation Endpoint
    res_corr = client.post("/api/v1/graph/INV-2026-001/correlate", headers=headers)
    assert res_corr.status_code == 200
    corr = res_corr.json()
    assert corr["status"] in ["completed", "success"]

    # 3. List Entities
    res_ents = client.get("/api/v1/graph/INV-2026-001/entities?entity_type=all", headers=headers)
    assert res_ents.status_code == 200
    assert isinstance(res_ents.json(), list)

    # 4. Verify/Unverify Edge Toggle
    if len(graph["edges"]) > 0:
        edge_to_toggle = graph["edges"][0]
        edge_id = edge_to_toggle["id"]
        original_status = edge_to_toggle["is_verified"]

        res_toggle = client.post(f"/api/v1/graph/INV-2026-001/verify-edge/{edge_id}", headers=headers)
        assert res_toggle.status_code == 200
        new_data = res_toggle.json()
        assert new_data["is_verified"] == (not original_status)

        # Toggle back to restore original state
        res_restore = client.post(f"/api/v1/graph/INV-2026-001/verify-edge/{edge_id}", headers=headers)
        assert res_restore.status_code == 200
        assert res_restore.json()["is_verified"] == original_status
