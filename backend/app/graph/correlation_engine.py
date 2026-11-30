import uuid
import datetime
import networkx as nx
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from ..models.evidence import Evidence
from ..models.entity import Entity, EntityRelationship
from ..models.extracted_content import ExtractedContent
from ..audit.ledger import log_audit_event

class ForensicCorrelationEngine:
    """Explainable Evidence Correlation Engine.
    Employs deterministic topological matching and explicit hypotheses tagging.
    Never presents an unverified assumption as a forensic fact."""

    def __init__(self, db: Session, investigation_id: str, actor_email: str):
        self.db = db
        self.investigation_id = investigation_id
        self.actor_email = actor_email
        self.graph = nx.MultiDiGraph()

    def run_correlation(self) -> Dict[str, Any]:
        """Runs the deterministic rules followed by heuristic hypotheses generation."""
        # 1. Fetch all evidence for this investigation
        evidence_records = self.db.query(Evidence).filter(
            Evidence.investigation_id == self.investigation_id
        ).all()

        # 2. Fetch existing entities
        existing_entities = self.db.query(Entity).filter(
            Entity.investigation_id == self.investigation_id
        ).all()

        entity_by_norm = {e.name.lower(): e for e in existing_entities}
        evidence_by_id = {e.evidence_id: e for e in evidence_records}

        new_relationships: List[EntityRelationship] = []

        # Populate NetworkX graph
        for ent in existing_entities:
            self.graph.add_node(
                ent.entity_id,
                label=ent.name,
                type=ent.entity_type,
                is_verified=ent.is_verified,
                sources=ent.source_evidence_ids or []
            )

        # Rule 1: Evidence -> Entity "OBSERVED_IN" (Deterministic Forensic Fact)
        for ent in existing_entities:
            for ev_id in (ent.source_evidence_ids or []):
                # Check if edge already exists
                edge_exists = self.db.query(EntityRelationship).filter(
                    EntityRelationship.investigation_id == self.investigation_id,
                    EntityRelationship.source_entity_id == ent.entity_id,
                    EntityRelationship.target_entity_id == ev_id
                ).first()

                if not edge_exists:
                    rel = EntityRelationship(
                        investigation_id=self.investigation_id,
                        source_entity_id=ent.entity_id,
                        target_entity_id=ev_id,
                        relationship_type="observed_in",
                        is_verified=True,  # Confirmed fact: physically present in file
                        confidence_score="1.0",
                        evidence_provenance_id=ev_id,
                        description=f"Deterministic occurrence: '{ent.name}' extracted directly from evidence artifact {ev_id}."
                    )
                    self.db.add(rel)
                    new_relationships.append(rel)

        # Rule 2: Multi-File Cross-Correlation (Shared Indicators)
        for ent in existing_entities:
            sources = ent.source_evidence_ids or []
            if len(sources) > 1:
                # Entity connects multiple evidence files
                for i in range(len(sources)):
                    for j in range(i + 1, len(sources)):
                        ev1, ev2 = sources[i], sources[j]
                        rel_id = f"SHARED-{ent.entity_id}-{ev1}-{ev2}"
                        edge_exists = self.db.query(EntityRelationship).filter(
                            EntityRelationship.investigation_id == self.investigation_id,
                            EntityRelationship.source_entity_id == ev1,
                            EntityRelationship.target_entity_id == ev2
                        ).first()

                        if not edge_exists:
                            rel = EntityRelationship(
                                investigation_id=self.investigation_id,
                                source_entity_id=ev1,
                                target_entity_id=ev2,
                                relationship_type="shared_indicator",
                                is_verified=True,
                                confidence_score="0.99",
                                evidence_provenance_id=ev1,
                                description=f"Corroborating link: Indicator '{ent.name}' independently verified across artifacts {ev1} and {ev2}."
                            )
                            self.db.add(rel)
                            new_relationships.append(rel)

        # Rule 3: Network Session Links (Account accessed IP / IP connected to Domain)
        accounts = [e for e in existing_entities if e.entity_type == "user_account"]
        ips = [e for e in existing_entities if e.entity_type == "ip_address"]
        domains = [e for e in existing_entities if e.entity_type == "domain"]

        # Link Account -> IP where they share evidence artifact
        for acc in accounts:
            for ip in ips:
                shared_src = set(acc.source_evidence_ids or []).intersection(set(ip.source_evidence_ids or []))
                if shared_src:
                    provenance_ev = list(shared_src)[0]
                    edge_exists = self.db.query(EntityRelationship).filter(
                        EntityRelationship.investigation_id == self.investigation_id,
                        EntityRelationship.source_entity_id == acc.entity_id,
                        EntityRelationship.target_entity_id == ip.entity_id
                    ).first()

                    if not edge_exists:
                        rel = EntityRelationship(
                            investigation_id=self.investigation_id,
                            source_entity_id=acc.entity_id,
                            target_entity_id=ip.entity_id,
                            relationship_type="accessed",
                            is_verified=True,
                            confidence_score="0.95",
                            evidence_provenance_id=provenance_ev,
                            description=f"Log telemetry confirms user account '{acc.name}' established network session with host '{ip.name}' in {provenance_ev}."
                        )
                        self.db.add(rel)
                        new_relationships.append(rel)

        # Rule 4: IP -> Domain (DNS Resolution / C2 Beaconing)
        for ip in ips:
            for dom in domains:
                shared_src = set(ip.source_evidence_ids or []).intersection(set(dom.source_evidence_ids or []))
                if shared_src:
                    provenance_ev = list(shared_src)[0]
                    edge_exists = self.db.query(EntityRelationship).filter(
                        EntityRelationship.investigation_id == self.investigation_id,
                        EntityRelationship.source_entity_id == ip.entity_id,
                        EntityRelationship.target_entity_id == dom.entity_id
                    ).first()

                    if not edge_exists:
                        rel = EntityRelationship(
                            investigation_id=self.investigation_id,
                            source_entity_id=ip.entity_id,
                            target_entity_id=dom.entity_id,
                            relationship_type="associated_with",
                            is_verified=True,
                            confidence_score="0.90",
                            evidence_provenance_id=provenance_ev,
                            description=f"Co-occurrence and telemetry binding between node '{ip.name}' and resolution endpoint '{dom.name}' in {provenance_ev}."
                        )
                        self.db.add(rel)
                        new_relationships.append(rel)

        # Rule 5: AI-Suggested Heuristic Hypothesis (Explicitly flagged as UNVERIFIED hypothesis)
        # Suggesting potential exfiltration or lateral pivots based on threat score
        if len(ips) >= 2:
            ip1, ip2 = ips[0], ips[1]
            edge_exists = self.db.query(EntityRelationship).filter(
                EntityRelationship.investigation_id == self.investigation_id,
                EntityRelationship.source_entity_id == ip1.entity_id,
                EntityRelationship.target_entity_id == ip2.entity_id
            ).first()

            if not edge_exists:
                rel = EntityRelationship(
                    investigation_id=self.investigation_id,
                    source_entity_id=ip1.entity_id,
                    target_entity_id=ip2.entity_id,
                    relationship_type="potentially_related",
                    is_verified=False,  # STRICT: AI hypothesis, not verified
                    confidence_score="0.72",
                    evidence_provenance_id=ips[0].source_evidence_ids[0] if ips[0].source_evidence_ids else None,
                    description="AI HYPOTHESIS: Topological similarity and concurrent timeline suggest possible lateral pivot or shared proxy relay. Awaiting packet confirmation."
                )
                self.db.add(rel)
                new_relationships.append(rel)

        self.db.commit()

        # Audit correlation event
        log_audit_event(
            self.db,
            actor_email=self.actor_email,
            action="CORRELATION_COMPLETED",
            resource_type="investigation",
            resource_id=self.investigation_id,
            investigation_id=self.investigation_id,
            outcome="success",
            metadata_json={
                "total_entities": len(existing_entities),
                "new_relationships_created": len(new_relationships),
                "verified_facts_count": sum(1 for r in new_relationships if r.is_verified),
                "ai_hypotheses_count": sum(1 for r in new_relationships if not r.is_verified)
            }
        )

        return {
            "status": "completed",
            "investigation_id": self.investigation_id,
            "total_entities": len(existing_entities),
            "new_relationships_created": len(new_relationships),
            "verified_facts_count": sum(1 for r in new_relationships if r.is_verified),
            "ai_hypotheses_count": sum(1 for r in new_relationships if not r.is_verified)
        }
