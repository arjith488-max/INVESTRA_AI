# INVESTRA AI – Architecture Assessment & System Specification
**Project:** INVESTRA AI (Unified Autonomous Multi-Agent Investigation Platform)  
**Team:** CYBER DAWN  
**Institution:** Panimalar Engineering College, Chennai  
**Date:** November 2026  

---

## 1. Existing Repository Structure & Status

The project workspace (`D:\innovate india`) was initialized as a fresh root directory. Prior prototype references and previous competition assets on the host machine (such as banking forensic modules in `D:\CYBERDAWN` and early mockups) established frontend interface patterns, but lacked a unified, persistent, production-grade enterprise backend.

### Existing Completed / Defined Features
1. **Authentication UI Conceptualization**: User registration, role assignments (Administrator, Investigator, Reviewer, Viewer), and credential input.
2. **Main Dashboard**: High-level telemetry, investigation metric cards, risk distribution visualizations, agent activity monitors, and recent alert feeds.
3. **Investigation Management**:
   - Summary cards (Total, Active, High Risk, Completed).
   - Search, multi-criteria filtering, and column sorting.
   - Investigation data table with fictional demonstration records (Operation Apex Phantom, Project Cobalt Shield, Aegis Breach Analysis, Operation Vesper Ledger) with synthetic demonstration labels.
   - Clickable case detail views.
   - 6-step creation wizard for new investigation scope definition.
   - Responsive layouts.

---

## 2. Missing Infrastructure Identified

Prior to this implementation, the project lacked:
- **Backend Application & Service Layer**: No persistent API server to process investigations, evidence, or agent workloads.
- **Database Configuration & Models**: Missing relational schemas for users, investigations, evidence metadata, agent runs, entity relationships, risk assessments, human approvals, and audit events.
- **Persistent Evidence Vault**: No secure on-disk/cloud object storage, no server-side cryptographic SHA-256 calculation, and no automated hash integrity verification.
- **Multi-Agent Orchestration Swarm**: No runtime state machine coordinating the 6 specialized AI agents (Supervisor, Data Analysis, Threat Detection, Evidence Correlation, Risk Analysis, Report Generation).
- **Interactive Evidence Relationship Graph**: No dynamic entity-relationship graph distinguishing verified forensic links from AI-hypothesized correlations.
- **Human-in-the-Loop Approval Center**: Missing server-side authorization gates preventing destructive or sensitive agent actions without explicit human approval.
- **Audit Infrastructure**: No tamper-evident SHA-256 hash-chained ledger logging all operations, downloads, and decisions.

---

## 3. Recommended & Selected Architecture

### Decision: Python FastAPI Backend with SQLite / PostgreSQL Hybrid Persistence & React 18 TypeScript Frontend

#### Rationale:
1. **Payload CMS Evaluation**: While Payload CMS was evaluated as an option, Payload CMS requires Node.js/TypeScript-centric collections and lacks first-class, high-throughput Python AI/ML ecosystem tools (Pydantic v2, PyPDF, Pandas, NetworkX, LangGraph, and Scikit-Learn). Furthermore, the host environment lacks native Docker and PostgreSQL client daemons (`psql`), making external daemon-dependent CMS deployments brittle.
2. **FastAPI Strengths**:
   - High-performance asynchronous API engine with automatic OpenAPI / Swagger documentation (`/docs`).
   - Native integration with Python AI agent orchestrators, cryptographic hashing (`hashlib`), file parsing, and graph algorithms.
   - Robust relational persistence through SQLAlchemy with SQLite as default zero-dependency local engine and seamless PostgreSQL compatibility via standard `DATABASE_URL` connection strings.
   - Strict input validation via Pydantic v2 schemas and role-based access control (RBAC).
3. **Decoupled Modern Frontend**:
   - Vite + React 18 + TypeScript + Tailwind CSS.
   - Strict implementation of the **Premium White** design system (#F7F9FC canvas, #FFFFFF cards, #2563EB primary accent, #7C3AED violet AI accent).
   - High accessibility (WCAG 2.2 AA target), responsive layout, and sub-200ms interaction feedback.

---

## 4. Required Dependencies

### Backend (`requirements.txt`):
- `fastapi>=0.110.0`
- `uvicorn[standard]>=0.28.0`
- `pydantic>=2.6.0`
- `pydantic-settings>=2.2.0`
- `sqlalchemy>=2.0.28`
- `python-multipart>=0.0.9`
- `python-jose[cryptography]>=3.3.0`
- `passlib[bcrypt]>=1.7.4`
- `bcrypt==4.0.1`
- `aiofiles>=23.2.1`
- `pytest>=8.1.0`
- `httpx>=0.27.0`

### Frontend (`package.json`):
- `react`, `react-dom` (^18.3.1)
- `vite` (^5.4.0)
- `typescript` (^5.5.0)
- `tailwindcss`, `postcss`, `autoprefixer`
- `lucide-react` (enterprise iconography)
- `@types/react`, `@types/react-dom`

---

## 5. Environment Variables Needed

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Backend server port | `8000` |
| `ENVIRONMENT` | Deployment environment | `development` / `production` |
| `SECRET_KEY` | JWT signing secret | Secure random hex string |
| `ALGORITHM` | JWT token algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Session validity duration | `480` (8 hours) |
| `DATABASE_URL` | Relational database connection | `sqlite:///./investra.db` |
| `STORAGE_DIR` | Evidence vault persistent folder | `./uploads` |
| `MAX_UPLOAD_SIZE_MB` | Maximum single evidence file size | `50` |
| `GEMINI_API_KEY` | Google Gemini AI / LLM API Key | Optional (Demo Mode active if absent) |
| `AI_MODEL_NAME` | Default AI orchestration model | `gemini-1.5-pro` |
| `CORS_ORIGINS` | Allowed frontend origins | `http://localhost:5173,http://localhost:3000` |

---

## 6. Implementation Phases

- **Phase 1**: Architecture & Inspection Assessment (Completed).
- **Phase 2**: Premium White Design System & Centralized Tokens.
- **Phase 3**: Backend Service Foundation (FastAPI, SQLite/PostgreSQL, JWT Auth, RBAC, Models).
- **Phase 4**: Persistent Investigation Management & 6-Step Creation Wizard.
- **Phase 5**: Evidence Vault (Upload, Server-side SHA-256, Integrity Check, Preview, Job Pipeline).
- **Phase 6**: AI Multi-Agent Swarm (6 Specialized Agents, State Machine, Traceable Provenance).
- **Phase 7**: Intelligence Modules (Evidence Relationship Graph, Risk Workspace, Human Approvals, Reports, Audit).
- **Phase 8**: Integration, Validation, Accessibility, and Automated Test Suite.
- **Phase 9**: Deployment & Operator Documentation.

---

## 7. Potential Migration & Security Risks

1. **Host Environment Limits**: Docker and psql are unavailable locally. Mitigated by building zero-dependency SQLite default storage with 100% SQLAlchemy migration readiness for PostgreSQL.
2. **Untrusted Evidence File Handling**: Uploaded files (PDF, LOG, CSV, JSON) may contain indirect prompt injections. Mitigated by sandboxing evidence extraction, treating raw text as untrusted data inputs, and prohibiting autonomous command execution.
3. **Data Integrity & Evidence Tampering**: Addressed via immediate server-calculated SHA-256 digests and append-only hash-chained audit ledgers.
