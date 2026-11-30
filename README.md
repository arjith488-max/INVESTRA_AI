# INVESTRA AI — Unified Autonomous Multi-Agent Investigation Platform

**Tagline:** *Investigate Smarter. Correlate Evidence. Trust the Intelligence.*  
**Team:** CYBER DAWN  
**Institution:** Panimalar Engineering College, Chennai  
**Track:** Artificial Intelligence & Emerging Technologies (INNOVATE INDIA 2026)  
**Application ID:** `com.cyberdawn.investraai` (Android) / `com.cyberdawn.investraai.desktop` (Windows)

---

## 1. Project Overview

INVESTRA AI is a cross-platform digital forensics and autonomous investigation platform built for **Android** and **Windows Desktop**, powered by a shared **FastAPI + SQLite** intelligence backend. It enables investigators to securely ingest digital evidence, verify cryptographic integrity, orchestrate a six-agent investigation swarm, visualize entity relationships, score risk transparently, query an evidence-grounded Copilot, and generate court-ready 17-section PDF dossiers.

---

## 2. Problem Statement

Cybersecurity and digital forensic teams face fragmented tooling, manual log correlation, chain-of-custody tampering risks, and opaque "black-box" AI conclusions that cannot be audited or defended in formal proceedings.

---

## 3. Proposed Solution

INVESTRA AI unifies evidence collection, automated multi-agent analysis, human-in-the-loop governance, and tamper-evident SHA-256 audit logging into a single native **Android** mobile app and **Windows Desktop** application backed by a persistent FastAPI engine.

---

## 4. Key Features

- **Cross-Platform Native Clients:** Native Android app (React Native + Expo SDK 51) and Windows Desktop app (Electron + Expo Web + managed PyInstaller backend).
- **Cryptographic Evidence Vault:** Multipart upload with MIME/magic-byte validation, automatic SHA-256 digesting, and on-demand tamper detection.
- **Six-Agent Autonomous Swarm:** Coordinated analysis pipeline with rollback safety and full audit logging.
- **Interactive Relationship Graph:** NetworkX-powered entity correlation distinguishing **Verified Forensic Facts** from **AI-Suggested Hypotheses**.
- **Investigation Timeline & Copilot:** UTC-normalized incident reconstruction and evidence-cited Q&A.
- **Explainable Risk Engine:** Reproducible 0–100 risk scoring with transparent factor breakdowns.
- **Human Approval Center & Audit Ledger:** Role-gated approvals and hash-chained SHA-256 audit verification.
- **17-Section PDF Dossiers:** Automated ReportLab PDF generation with authenticated export.
- **SQLite Online Backup & Recovery:** WAL-safe ZIP snapshots with manifest SHA-256 validation, retention policy, and rollback-protected restore.

---

## 5. Six AI Agents & Responsibilities

| Agent | Responsibility |
|---|---|
| **1. Supervisor Agent** | Deconstructs case objectives, establishes scope, and orchestrates worker execution. |
| **2. Data Analysis Agent** | Parses uploaded logs/documents, triggers OCR, and extracts cyber observables (IPs, CVEs, hashes, emails). |
| **3. Threat Detection Agent** | Evaluates extracted indicators against threat intelligence feeds and flags lateral movement / C2 anomalies. |
| **4. Evidence Correlation Agent** | Maps cross-artifact entity links into the NetworkX relationship graph. |
| **5. Risk Analysis Agent** | Computes a reproducible 0–100 explainable risk score with factor weights and recommendations. |
| **6. Report Generation Agent** | Compiles the structured 17-section intelligence report with evidence citations. |

---

## 6. System Architecture

```
┌─────────────────────────────────────┐     ┌─────────────────────────────────────┐
│       Native Android Client         │     │      Windows Desktop Client         │
│  React Native 0.74.5 • Expo SDK 51  │     │  Electron + Expo Web (app://)       │
│  Camera • Biometrics • File Picker  │     │  Managed investra-backend.exe       │
└──────────────────┬──────────────────┘     └──────────────────┬──────────────────┘
                   │  HTTPS / HTTP JSON + Bearer JWT           │
                   └─────────────────────┬─────────────────────┘
                                         ▼
                   ┌───────────────────────────────────────────┐
                   │        FastAPI + SQLite Backend           │
                   │  Auth/RBAC • 6-Agent Swarm • NetworkX     │
                   │  SHA-256 Vault • ReportLab • Backup/Audit │
                   └───────────────────────────────────────────┘
```

---

## 7. Technology Stack

- **Mobile & Shared UI:** React Native `0.74.5`, Expo SDK `51`, TypeScript `~5.3.3`, React Navigation `v6`, `react-native-svg`
- **Windows Desktop:** Electron `^31.3.1`, `electron-builder` `^24.13.3`, PyInstaller `6.x`
- **Backend:** Python `3.11+`, FastAPI, Uvicorn, SQLAlchemy `2.0`, SQLite (WAL mode), Pydantic v2, NetworkX, ReportLab, PyJWT, bcrypt
- **Testing:** Pytest, FastAPI `TestClient`, TypeScript `tsc --noEmit`

---

## 8. Setup Instructions

### Backend Setup (`backend/`)
```powershell
cd backend
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your local SECRET_KEY and settings
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
- **API Documentation:** Once running, open `http://127.0.0.1:8000/docs` (Swagger UI) or `http://127.0.0.1:8000/redoc`.
- **Database Setup:** SQLite tables and initial demonstration seed records initialize automatically on first startup (`DATABASE_URL` in `.env`).

### Android Setup (`mobile/`)
```powershell
cd mobile
npm install
npm run typecheck
# Configure local signing in mobile/android/keystore.properties (see keystore.properties.example)
cd android
.\gradlew.bat app:assembleRelease -x lint
```
See [ANDROID_INSTALLATION.md](ANDROID_INSTALLATION.md) for device installation and LAN backend configuration (`http://<YOUR_PC_LAN_IP>:8000`).

### Windows Desktop Setup (`desktop/`)
```powershell
cd mobile
npx expo export --platform web
cd ..\desktop
npm install
npm run pack:win
```
See [WINDOWS_INSTALLATION.md](WINDOWS_INSTALLATION.md) for NSIS installer and Portable `.exe` details, and [BACKEND_SETUP.md](BACKEND_SETUP.md) for environment variables.

---

## 9. Testing Instructions

```powershell
# Backend unit, security, SQLite WAL, swarm, and backup/restore tests
cd backend
python -m pytest tests/ -v

# Shared frontend TypeScript validation
cd ..\mobile
npm run typecheck
```

---

## 10. Security Considerations

- **Never commit** `.env`, `*.keystore`, `*.jks`, `keystore.properties`, `desktop-config.json`, `investra.db`, or `backend/uploads/`.
- Set `ENVIRONMENT=production` and a strong unique `SECRET_KEY` on deployed servers.
- Public self-registration forces the `investigator` role; only administrators can elevate roles via `PATCH /api/v1/auth/users/{user_id}/role`.
- When running FastAPI on `--host 0.0.0.0` for physical Android device testing, restrict access to a trusted private LAN and firewall.
- See [DATABASE_BACKUP.md](DATABASE_BACKUP.md), [USER_GUIDE.md](USER_GUIDE.md), [TROUBLESHOOTING.md](TROUBLESHOOTING.md), and [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) for operational guides.

---

## 11. Team & Institution

- **Team:** CYBER DAWN
- **Institution:** Panimalar Engineering College, Chennai
- **Hackathon:** INNOVATE INDIA – National Hackathon 2026
