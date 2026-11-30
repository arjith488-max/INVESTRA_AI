# INVESTRA AI — Security & Evidence Integrity Architecture

## 1. Zero-Trust Evidence Vault
- **Server-Side SHA-256 Calculation**: Client-provided hashes are never trusted. Hashes are computed byte-by-byte on the backend upon ingestion.
- **On-Demand Hash Recalculation**: The verification endpoint (`/evidence/{id}/verify-hash`) re-reads the physical bytes from disk, computes a fresh digest, compares it to the database record, and logs any mismatch as a security incident.
- **Filename Sanitization**: Uploaded filenames are stripped of path traversal characters (`..`, `/`, `\`) and stored with a cryptographically unique UUID prefix.

---

## 2. Append-Only Tamper-Evident Audit Ledger
All security-relevant actions are stored in an immutable blockchain-style ledger:
$$\text{Block Hash} = \text{SHA256}(\text{prev\_hash} \parallel \text{event\_id} \parallel \text{actor} \parallel \text{action} \parallel \text{outcome} \parallel \text{metadata} \parallel \text{timestamp})$$

The ledger integrity can be validated at any time using `/api/v1/audit/verify`. Any tampering or deletion breaks the chain and is immediately flagged.

---

## 3. Human-in-the-Loop Authorization Gate
- **Role Boundary**: Autonomous agents cannot grant themselves permissions, execute arbitrary shell code, delete evidence, or alter user roles.
- **Sensitive Invocations**: Any action classified as critical (e.g. active network reconnaissance or perimeter firewall adjustments) pauses the agent swarm and generates a pending request in the Human Approval Center.
