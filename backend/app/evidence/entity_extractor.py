import re
import uuid
import datetime
from typing import List, Dict, Any, Set

# Compiled regex patterns
IPV4_REGEX = re.compile(
    r'\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b'
)
IPV6_REGEX = re.compile(
    r'\b(?:[A-Fa-f0-9]{1,4}:){7}[A-Fa-f0-9]{1,4}\b'
)
EMAIL_REGEX = re.compile(
    r'\b[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+\b'
)
URL_REGEX = re.compile(
    r'https?://[a-zA-Z0-9\-._~:/?#\[\]@!$&\'()*+,;=%]+'
)
DOMAIN_REGEX = re.compile(
    r'\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b'
)
HASH_SHA256_REGEX = re.compile(r'\b[a-fA-F0-9]{64}\b')
HASH_SHA1_REGEX = re.compile(r'\b[a-fA-F0-9]{40}\b')
HASH_MD5_REGEX = re.compile(r'\b[a-fA-F0-9]{32}\b')

CRYPTO_BTC_REGEX = re.compile(r'\b(?:[13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-z0-9]{39,59})\b')
CRYPTO_ETH_REGEX = re.compile(r'\b0x[a-fA-F0-9]{40}\b')

ACCOUNT_PATTERNS = [
    re.compile(r'\b(?:(?:svc_|admin_)[a-zA-Z0-9_-]+|admin(?:istrator)?|root|guest)\b', re.IGNORECASE),
    re.compile(r'\bIBAN-[A-Z]{2}[0-9]{2}-[0-9A-Z-]+\b', re.IGNORECASE)
]

TIMESTAMP_REGEX = re.compile(
    r'\b\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}| UTC)?\b'
)

CVE_REGEX = re.compile(r'\bCVE-\d{4}-\d{4,7}\b', re.IGNORECASE)

COMMON_NOISE_DOMAINS = {
    'localhost', 'example.com', 'w3.org', 'schema.org', 'schemas.microsoft.com',
    'purl.org', 'openxmlformats.org'
}

def extract_entities_from_text(
    text: str,
    source_evidence_id: str,
    page_or_line_info: str = "Pristine Ingest"
) -> List[Dict[str, Any]]:
    """Extracts, validates, and normalizes forensic entities with strict provenance references."""
    entities: List[Dict[str, Any]] = []
    seen_normalized: Set[str] = set()

    now_iso = datetime.datetime.utcnow().isoformat()

    def add_entity(etype: str, raw_val: str, norm_val: str, conf: float, method: str = "deterministic_regex"):
        key = f"{etype}:{norm_val}"
        if key in seen_normalized:
            return
        seen_normalized.add(key)
        eid = f"ENT-{uuid.uuid4().hex[:8].upper()}"
        entities.append({
            "entity_id": eid,
            "entity_type": etype,
            "normalized_value": norm_val,
            "original_value": raw_val,
            "source_evidence_id": source_evidence_id,
            "source_location": page_or_line_info,
            "extraction_method": method,
            "confidence": conf,
            "extraction_timestamp": now_iso
        })

    # 1. IPv4 Addresses
    for ip in IPV4_REGEX.findall(text):
        # Exclude common subnet masks
        if ip not in ["255.255.255.0", "0.0.0.0", "255.255.255.255"]:
            add_entity("ip_address", ip, ip.strip(), 0.98)

    # 2. IPv6 Addresses
    for ip6 in IPV6_REGEX.findall(text):
        add_entity("ip_address", ip6, ip6.lower().strip(), 0.95)

    # 3. Emails
    for email in EMAIL_REGEX.findall(text):
        add_entity("email", email, email.lower().strip(), 0.99)

    # 4. URLs
    for url in URL_REGEX.findall(text):
        add_entity("url", url, url.strip(), 0.95)

    # 5. Domains (excluding pure emails or URLs already captured)
    for dom in DOMAIN_REGEX.findall(text):
        dom_norm = dom.lower().strip()
        if dom_norm not in COMMON_NOISE_DOMAINS and not any(dom_norm in e["normalized_value"] for e in entities if e["entity_type"] == "email"):
            # Avoid single digit top level domains
            if len(dom_norm.split('.')[-1]) >= 2:
                add_entity("domain", dom, dom_norm, 0.90)

    # 6. Hashes
    for h64 in HASH_SHA256_REGEX.findall(text):
        add_entity("file_hash", h64, h64.lower(), 1.0)

    for h40 in HASH_SHA1_REGEX.findall(text):
        add_entity("file_hash", h40, h40.lower(), 0.95)

    for h32 in HASH_MD5_REGEX.findall(text):
        add_entity("file_hash", h32, h32.lower(), 0.90)

    # 7. User Accounts & Identifiers
    for pat in ACCOUNT_PATTERNS:
        for acct in pat.findall(text):
            add_entity("account", acct, acct.strip(), 0.92)

    # 8. CVE Vulnerabilities
    for cve in CVE_REGEX.findall(text):
        add_entity("vulnerability", cve, cve.upper().strip(), 1.0)

    # 9. Cryptocurrency Wallets
    for btc in CRYPTO_BTC_REGEX.findall(text):
        add_entity("crypto_wallet", btc, btc.strip(), 0.90)

    for eth in CRYPTO_ETH_REGEX.findall(text):
        # Ensure it's not a hash
        if len(eth) == 42:
            add_entity("crypto_wallet", eth, eth.lower().strip(), 0.92)

    # 10. Timestamps
    for ts in TIMESTAMP_REGEX.findall(text):
        add_entity("timestamp", ts, ts.strip(), 0.95)

    return entities
