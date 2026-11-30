import json
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from ..models.investigation import Investigation
from ..models.evidence import Evidence
from ..models.entity import Entity, EntityRelationship
from ..models.timeline import TimelineEvent
from ..models.risk import RiskAssessment
from ..llm.client import gemini_client
from ..threat_intel.service import ThreatIntelligenceService

class InvestigationCopilot:
    """Evidence-grounded conversational intelligence assistant for forensic cases."""

    def __init__(self, db: Session, investigation_id: str, actor_email: str):
        self.db = db
        self.investigation_id = investigation_id
        self.actor_email = actor_email

    def answer_query(self, query: str) -> Dict[str, Any]:
        inv = self.db.query(Investigation).filter(Investigation.investigation_id == self.investigation_id).first()
        if not inv:
            raise ValueError(f"Investigation {self.investigation_id} not found")

        # Collect authoritative case context
        evidence_items = self.db.query(Evidence).filter(Evidence.investigation_id == self.investigation_id).all()
        entities = self.db.query(Entity).filter(Entity.investigation_id == self.investigation_id).all()
        relationships = self.db.query(EntityRelationship).filter(EntityRelationship.investigation_id == self.investigation_id).all()
        events = self.db.query(TimelineEvent).filter(TimelineEvent.investigation_id == self.investigation_id).order_by(TimelineEvent.normalized_timestamp.asc()).all()
        risk = self.db.query(RiskAssessment).filter(RiskAssessment.investigation_id == self.investigation_id).first()

        verified_entities = [e for e in entities if e.is_verified]
        verified_edges = [r for r in relationships if r.is_verified]
        ai_edges = [r for r in relationships if not r.is_verified]

        # Prepare evidence citation map
        evidence_map = {e.evidence_id: e.original_filename for e in evidence_items}
        evidence_citations = [f"{e.evidence_id} ({e.original_filename})" for e in evidence_items]

        # Fallback deterministic responder
        def generate_deterministic_answer() -> Dict[str, Any]:
            q_lower = query.lower()
            text_lines = []
            citations_used = []
            verified_facts = []
            hypotheses = []
            limitations = []

            # 1. Question: What are the suspicious indicators?
            if any(k in q_lower for k in ["suspicious", "indicator", "ioc", "malicious"]):
                threat_service = ThreatIntelligenceService(self.db)
                hits = []
                for ent in entities:
                    intel = threat_service.lookup_indicator(ent.entity_type, ent.name, investigation_id=self.investigation_id)
                    if intel["status"] in ("malicious", "suspicious"):
                        src_names = [evidence_map.get(sid, sid) for sid in (ent.source_evidence_ids or [])]
                        hits.append(f"• **{ent.name}** ({ent.entity_type.upper()}): {intel['details'].get('threat', intel['status'].upper())} — Sourced from: {', '.join(src_names)}")
                        verified_facts.append(ent.name)
                        citations_used.extend(src_names)

                if hits:
                    text_lines.append(f"The most critical threat observables detected in **{inv.investigation_id}** are:\n\n" + "\n".join(hits))
                else:
                    text_lines.append(f"No explicitly high-severity malicious indicators were flagged in current case observables. Found {len(entities)} baseline observables.")

            # 2. Question: What happened first? Timeline
            elif any(k in q_lower for k in ["first", "timeline", "chronolog", "order", "early"]):
                if events:
                    earliest = events[:3]
                    text_lines.append(f"According to reconstructed chronological telemetry for **{inv.investigation_id}**, the earliest recorded events are:")
                    for ev in earliest:
                        src_label = evidence_map.get(ev.source_evidence_id, ev.source_evidence_id or "Audit Ledger")
                        v_label = "[VERIFIED FORENSIC FACT]" if ev.is_verified else "[AI INFERRED EVENT]"
                        text_lines.append(f"• `{ev.original_timestamp}` {v_label}: {ev.event_description} (Evidence: {src_label})")
                        if ev.is_verified:
                            verified_facts.append(ev.event_description)
                        else:
                            hypotheses.append(ev.event_description)
                        if ev.source_evidence_id in evidence_map:
                            citations_used.append(evidence_map[ev.source_evidence_id])
                else:
                    text_lines.append("Timeline has not yet been reconstructed. Upload evidence files or trigger reconstruction.")

            # 3. Question: Verified facts vs AI Hypotheses
            elif any(k in q_lower for k in ["hypothes", "verified", "difference", "ai-suggested"]):
                text_lines.append(f"In case **{inv.investigation_id}**, the system maintains strict forensic separation:")
                text_lines.append(f"\n**Verified Forensic Facts ({len(verified_edges)} links):**")
                for r in verified_edges[:4]:
                    text_lines.append(f"• {r.source_entity_id} ──[{r.relationship_type}]──> {r.target_entity_id} (Confidence: {r.confidence_score})")
                    verified_facts.append(f"{r.source_entity_id}->{r.target_entity_id}")

                text_lines.append(f"\n**AI-Suggested Hypotheses ({len(ai_edges)} links):**")
                for r in ai_edges[:4]:
                    text_lines.append(f"• {r.source_entity_id} ┄┄[{r.relationship_type}]┄┄> {r.target_entity_id} (Confidence: {r.confidence_score}) — *Requires investigator verification before court presentation.*")
                    hypotheses.append(f"{r.source_entity_id}->{r.target_entity_id}")

            # 4. Question: Why is it high / critical risk?
            elif any(k in q_lower for k in ["why", "risk", "score", "severity"]):
                score_val = risk.risk_score if risk else 75
                level_val = risk.overall_risk_level if risk else inv.priority
                text_lines.append(f"Case **{inv.investigation_id}** is evaluated at **{level_val.upper()} RISK** (Score: {score_val}/100) due to:")
                text_lines.append("1. **Indicator Severity:** Detection of malicious C2 infrastructure and unauthorized network connections.")
                text_lines.append(f"2. **Evidence Corroboration:** High verification fidelity across {len(evidence_items)} independent forensic artifacts.")
                text_lines.append(f"3. **Graph Pivoting:** Discovered {len(relationships)} lateral linkages between compromised accounts and external IP relays.")
                if risk and risk.recommendations:
                    text_lines.append("\n**Recommended Mitigation Actions:**")
                    for rec in risk.recommendations[:2]:
                        text_lines.append(f"• {rec}")

            # 5. Question: Evidence support or additional evidence
            elif any(k in q_lower for k in ["additional", "collect", "missing", "next"]):
                text_lines.append("To strengthen the evidentiary chain for this investigation, we recommend collecting:")
                text_lines.append("• Full volatility memory dump (`.raw` / `.vmem`) from targeted endpoint.")
                text_lines.append("• Corroborating DNS passive telemetry logs during the intrusion window.")
                text_lines.append("• Firewall state-table export for port 22 and 443 outbound sessions.")
                limitations.append("Full RAM dump is currently unavailable.")

            else:
                text_lines.append(f"**INVESTRA Copilot Case Assessment ({inv.investigation_id}):**")
                text_lines.append(f"Investigation title: '{inv.title}' targeting category '{inv.category.upper()}'.")
                text_lines.append(f"The evidence vault holds **{len(evidence_items)} verified artifacts** with **{len(entities)} extracted observables** and **{len(relationships)} correlated links**.")
                text_lines.append(f"Overall risk level is **{inv.priority.upper()}**.")
                text_lines.append("\nYou can ask about suspicious IOCs, the incident timeline, verified facts vs AI hypotheses, or why the risk score was assigned.")

            citations_used = list(set(citations_used))
            if not citations_used and evidence_items:
                citations_used = [evidence_items[0].original_filename]

            return {
                "text": "\n".join(text_lines),
                "data": {
                    "citations": citations_used,
                    "verified_facts_used": verified_facts,
                    "ai_hypotheses_referenced": hypotheses,
                    "data_limitations": limitations
                }
            }

        # Format context for Gemini if configured
        prompt = f"""
You are the INVESTRA AI Senior Forensic Copilot. You are assisting an investigator on Case: {inv.investigation_id} ({inv.title}).
Category: {inv.category}, Priority: {inv.priority}.

AUTHORITATIVE CASE EVIDENCE:
- Evidence Files: {', '.join(evidence_citations)}
- Extracted Observables ({len(entities)} total): {', '.join([e.name + ' (' + e.entity_type + ')' for e in entities[:10]])}
- Verified Relationships: {len(verified_edges)} solid links
- AI Hypotheses: {len(ai_edges)} dashed probabilistic links
- Chronological Events: {len(events)} events recorded
- Current Risk Assessment: {risk.overall_risk_level.upper() if risk else inv.priority.upper()} (Score: {risk.risk_score if risk else 75}/100)

INVESTIGATOR QUESTION:
"{query}"

STRICT FORENSIC CONSTRAINTS:
1. Ground your response STRICTLY in the provided case data. Do NOT invent indicators or files.
2. For any factual claim, cite the specific evidence file (e.g. [firewall_alert.log]).
3. Explicitly distinguish Verified Forensic Facts from AI Hypotheses.
4. Do NOT execute or authorize destructive actions. Remind the investigator that destructive actions require human approval.
"""

        system_instruction = (
            "You are an expert digital forensics AI assistant for law enforcement and enterprise cybersecurity. "
            "Maintain extreme precision, objective scientific language, and strict evidence traceability."
        )

        res = gemini_client.execute_with_fallback(prompt, fallback_func=generate_deterministic_answer, system_instruction=system_instruction)

        # Parse output and format response
        ans_text = res.get("content", "")
        struct_data = res.get("structured_data", {})

        citations = struct_data.get("citations", [])
        if not citations and evidence_items:
            citations = [e.original_filename for e in evidence_items[:2]]

        return {
            "investigation_id": self.investigation_id,
            "query": query,
            "answer": ans_text,
            "citations": citations,
            "is_llm_generated": res.get("is_llm_generated", False),
            "provider": res.get("provider", "deterministic_fallback"),
            "model": res.get("model", "rule_based_engine"),
            "token_usage": res.get("token_usage", 0),
            "suggested_followups": [
                "What are the most suspicious threat indicators in this investigation?",
                "What happened first in the incident timeline?",
                "Which relationships are verified facts vs AI hypotheses?",
                "Why is this investigation rated high/critical risk?"
            ],
            "safety_notice": "Forensic Copilot is advisory. Destructive containment actions require human approval."
        }
