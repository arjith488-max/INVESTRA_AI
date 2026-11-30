# INVESTRA AI — Database Schema & Data Models

## Relational Architecture
INVESTRA AI utilizes SQLAlchemy ORM with SQLite by default for zero-friction local development, with 100% production compatibility for PostgreSQL.

### Core Tables

#### 1. `users`
- `id` (VARCHAR(36), PK): UUID.
- `email` (VARCHAR(255), Unique, Indexed): Enterprise email.
- `full_name` (VARCHAR(255)): Analyst name.
- `hashed_password` (VARCHAR(255)): Bcrypt password hash.
- `role` (VARCHAR(50)): `admin`, `investigator`, `reviewer`, `viewer`.
- `is_active` (BOOLEAN): Status.
- `created_at` (DATETIME): Timestamp.

#### 2. `investigations`
- `id` (VARCHAR(36), PK): UUID.
- `investigation_id` (VARCHAR(64), Unique, Indexed): e.g. `INV-2026-001`.
- `title` (VARCHAR(255)): Incident title.
- `category` (VARCHAR(50)): `cybersecurity` or `general`.
- `description` (TEXT): Core incident hypothesis.
- `objective` (TEXT): Investigation objective.
- `priority` (VARCHAR(20)): `low`, `medium`, `high`, `critical`.
- `status` (VARCHAR(30)): `draft`, `active`, `under_review`, `completed`.
- `assigned_investigator` (VARCHAR(255)): Assigned analyst.
- `assigned_agents` (JSON): Assigned specialized agents.
- `indicators` (JSON): Observables and IOCs.
- `is_synthetic_demo` (VARCHAR(50)): Fixed label `Synthetic Demonstration Case`.

#### 3. `evidence`
- `id` (VARCHAR(36), PK): UUID.
- `evidence_id` (VARCHAR(64), Unique, Indexed): e.g. `EVD-2026-001`.
- `investigation_id` (VARCHAR(64), Indexed): Foreign case ID.
- `original_filename` (VARCHAR(255)): Uploaded filename.
- `stored_filename` (VARCHAR(255)): Secure randomized physical file name.
- `mime_type` (VARCHAR(100)): MIME type.
- `file_size_bytes` (INTEGER): Exact byte length.
- `sha256_hash` (VARCHAR(64), Indexed): Server-calculated cryptographic hash.
- `storage_path` (VARCHAR(500)): Local file path.
- `verification_status` (VARCHAR(30)): `verified`, `mismatch`, `unavailable`.
- `processing_status` (VARCHAR(30)): `uploaded`, `queued`, `processing`, `processed`.

#### 4. `agent_runs`
- `id` (VARCHAR(36), PK): UUID.
- `investigation_id` (VARCHAR(64), Indexed): Associated case.
- `agent_name` (VARCHAR(50)): Name of the specialized agent.
- `status` (VARCHAR(30)): `idle`, `running`, `completed`, `failed`.
- `reasoning_log` (JSON): Timestamped thought process.
- `findings` (JSON): Evidence-backed findings with provenance tags.
- `token_usage` (INTEGER): Executed tokens.
- `duration_ms` (INTEGER): Runtime in milliseconds.

#### 5. `approval_requests`
- `id` (VARCHAR(36), PK): UUID.
- `request_id` (VARCHAR(64), Unique, Indexed): e.g. `APP-XXXXXX`.
- `investigation_id` (VARCHAR(64), Indexed): Target case.
- `requesting_agent` (VARCHAR(50)): Requesting agent.
- `requested_action` (VARCHAR(255)): Specific sensitive action requested.
- `reason` (TEXT): Security rationale.
- `risk_level` (VARCHAR(20)): `critical`, `high`, `medium`.
- `status` (VARCHAR(30)): `pending`, `approved`, `rejected`, `info_requested`.

#### 6. `audit_events`
- `id` (VARCHAR(36), PK): UUID.
- `event_id` (VARCHAR(64), Unique, Indexed): e.g. `EVT-YYYYMMDDHHMMSS-XXXXXX`.
- `actor_email` (VARCHAR(255)): Acting user email.
- `action` (VARCHAR(100)): Event action name.
- `resource_type` (VARCHAR(50)): Type of affected resource.
- `outcome` (VARCHAR(20)): `success`, `failure`, `warning`.
- `prev_hash` (VARCHAR(64)): Previous record's hash (genesis: 64 zeros).
- `current_hash` (VARCHAR(64), Indexed): SHA-256 hash of previous hash + event content.
