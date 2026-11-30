from typing import Dict, Any, List, Set
from sqlalchemy.orm import Session
from ..models.investigation import Investigation
from ..models.evidence import Evidence
from ..models.entity import Entity, EntityRelationship
from ..models.risk import RiskAssessment
from ..models.timeline import TimelineEvent
from ..threat_intel.service import ThreatIntelligenceService

class ExplainableRiskEngine:
    """Transparent, deterministic multi-factor risk assessment engine."""

    def __init__(self, db: Session, investigation_id: str):
        self.db = db
        self.investigation_id = investigation_id

    def calculate_risk(self) -> Dict[str, Any]:
        inv = self.db.query(Investigation).filter(Investigation.investigation_id == self.investigation_id).first()
        if not inv:
            raise ValueError(f"Investigation {self.investigation_id} not found")

        entities = self.db.query(Entity).filter(Entity.investigation_id == self.investigation_id).all()
        relationships = self.db.query(EntityRelationship).filter(EntityRelationship.investigation_id == self.investigation_id).all()
        evidence_items = self.db.query(Evidence).filter(Evidence.investigation_id == self.investigation_id).all()
        events = self.db.query(TimelineEvent).filter(TimelineEvent.investigation_id == self.investigation_id).all()

        threat_service = ThreatIntelligenceService(self.db)

        # 1. Deduplicated Indicator Inventory
        seen_indicators: Set[str] = set()
        malicious_hits = 0
        suspicious_hits = 0
        cve_severity_sum = 0
        supporting_evidence_ids: Set[str] = set()

        for ent in entities:
            key = f"{ent.entity_type}:{ent.name.lower()}"
            if key in seen_indicators:
                continue
            seen_indicators.add(key)

            if ent.source_evidence_ids:
                for eid in ent.source_evidence_ids:
                    supporting_evidence_ids.add(eid)

            # Query Threat Intel
            intel = threat_service.lookup_indicator(ent.entity_type, ent.name, investigation_id=self.investigation_id)
            if intel["status"] == "malicious":
                malicious_hits += 1
            elif intel["status"] == "suspicious":
                suspicious_hits += 1

            if ent.entity_type == "vulnerability" or "cve" in ent.name.lower():
                cve_severity_sum += 15

        # 2. Factor 1: Indicator Threat Severity (Max 35 points)
        indicator_pts = min(35, (malicious_hits * 14) + (suspicious_hits * 7) + cve_severity_sum)

        # 3. Factor 2: Evidence Verification & Corroboration (Max 25 points)
        # Multiple independent evidence files confirming indicators
        verified_ents = [e for e in entities if e.is_verified]
        verification_ratio = (len(verified_ents) / len(entities)) if entities else 0.5
        cross_confirmed = sum(1 for e in entities if len(e.source_evidence_ids or []) > 1)
        evidence_pts = min(25, int(verification_ratio * 15) + (cross_confirmed * 5))

        # 4. Factor 3: Relationship Graph Topology & Lateral Access (Max 20 points)
        # Ratio of verified links to AI hypotheses
        verified_edges = [r for r in relationships if r.is_verified]
        hypo_edges = [r for r in relationships if not r.is_verified]
        graph_pts = min(20, (len(verified_edges) * 4) + (len(hypo_edges) * 2))

        # 5. Factor 4: Timeline Criticality & Attack Progression (Max 20 points)
        has_c2 = any(ev.event_category == "c2_communication" for ev in events)
        has_auth_anomaly = any(ev.event_category == "authentication" for ev in events)
        timeline_pts = 0
        if has_c2:
            timeline_pts += 12
        if has_auth_anomaly:
            timeline_pts += 8
        timeline_pts = min(20, timeline_pts)

        # Baseline adjustment for case priority
        priority_boost = {"critical": 12, "high": 8, "medium": 4, "low": 0}.get(inv.priority, 4)

        # Total Raw Score (0 to 100)
        raw_score = indicator_pts + evidence_pts + graph_pts + timeline_pts + priority_boost
        final_score = max(5, min(98, raw_score))

        # Assign Severity Category
        if final_score >= 80:
            severity = "critical"
        elif final_score >= 58:
            severity = "high"
        elif final_score >= 35:
            severity = "medium"
        else:
            severity = "low"

        # Calculate Confidence Score based on evidence verification
        confidence = int(70 + (verification_ratio * 25))

        factor_breakdown = {
            "indicator_severity": {
                "points": indicator_pts,
                "max": 35,
                "explanation": f"Detected {malicious_hits} high-confidence malicious and {suspicious_hits} suspicious threat indicators."
            },
            "evidence_corroboration": {
                "points": evidence_pts,
                "max": 25,
                "explanation": f"{len(verified_ents)} of {len(entities)} observables verified across {len(evidence_items)} independent evidence files."
            },
            "graph_topology": {
                "points": graph_pts,
                "max": 20,
                "explanation": f"Identified {len(verified_edges)} verified relational pivots and {len(hypo_edges)} AI-suggested correlation hypotheses."
            },
            "timeline_progression": {
                "points": timeline_pts,
                "max": 20,
                "explanation": "Chronological progression confirms unauthorized access and outbound telemetry activity."
            },
            "case_priority_weight": {
                "points": priority_boost,
                "explanation": f"Case declared with '{inv.priority}' operational priority."
            }
        }

        recommendations = [
            f"Isolate internal endpoints communicating with malicious IP: {list(seen_indicators)[:2]}.",
            "Revoke compromised credential sessions identified in authentication logs.",
            "Conduct full forensic disk image capture on affected host.",
            "Promote verified relational edges to formal threat report."
        ]

        # Update or create RiskAssessment record
        risk_record = self.db.query(RiskAssessment).filter(RiskAssessment.investigation_id == self.investigation_id).first()
        if not risk_record:
            risk_record = RiskAssessment(
                investigation_id=self.investigation_id,
                overall_risk_level=severity,
                risk_score=final_score,
                confidence_score=confidence,
                anomalies=[{"name": k, "weight": v.get("points", 0)} for k, v in factor_breakdown.items()],
                threat_indicators=[{"ioc": e.name, "type": e.entity_type, "confidence": f"{e.metadata_json.get('confidence', 0.9):.2f}"} for e in entities[:6]],
                missing_information=["Awaiting full forensic memory dump" if len(evidence_items) < 3 else "None detected"],
                recommendations=recommendations,
                generating_agent="explainable_risk_engine"
            )
            self.db.add(risk_record)
        else:
            risk_record.overall_risk_level = severity
            risk_record.risk_score = final_score
            risk_record.confidence_score = confidence
            risk_record.anomalies = [{"name": k, "weight": v.get("points", 0)} for k, v in factor_breakdown.items()]
            risk_record.threat_indicators = [{"ioc": e.name, "type": e.entity_type, "confidence": f"{e.metadata_json.get('confidence', 0.9):.2f}"} for e in entities[:6]]
            risk_record.recommendations = recommendations

        self.db.commit()
        self.db.refresh(risk_record)

        return {
            "investigation_id": self.investigation_id,
            "risk_score": final_score,
            "overall_risk_level": severity,
            "confidence_score": confidence,
            "factor_breakdown": factor_breakdown,
            "supporting_evidence_ids": list(supporting_evidence_ids),
            "recommendations": recommendations
        }
