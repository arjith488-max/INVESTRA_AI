# INVESTRA AI — Mobile & Backend Setup Guide

## Prerequisites
- **Node.js**: v18+ or v22+
- **Python**: 3.11+
- **Expo CLI**: Installed via npm
- **Android Studio / Xcode** (Optional for local emulation; Expo Go works on physical mobile devices)

---

## Step 1: Backend Initialization

1. Open PowerShell and navigate to `backend`:
   ```powershell
   cd "d:\innovate india\backend"
   ```
2. Verify Python dependencies:
   ```powershell
   python -m pip install -r requirements.txt
   ```
3. Run backend unit tests:
   ```powershell
   python -m pytest tests/ -v
   ```
4. Start the FastAPI server:
   ```powershell
   python run.py
   ```
   Server runs on `http://0.0.0.0:8000`.

---

## Step 2: Mobile Application Initialization

1. Open a new terminal and navigate to `mobile`:
   ```powershell
   cd "d:\innovate india\mobile"
   ```
2. Validate TypeScript compilation:
   ```powershell
   npm run typecheck
   ```
3. Start the Expo development server:
   ```powershell
   npm start
   ```
4. Testing on Device or Emulator:
   - **Android Emulator**: In the Expo terminal, press `a`. The app automatically routes through `http://10.0.2.2:8000/api/v1` to communicate with the host backend.
   - **Physical Device**: Ensure your phone is on the same local Wi-Fi. In the app Settings screen, update the Backend API endpoint to `http://<your-pc-ip>:8000`.

---

## Seed Authentication Accounts

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Investigator** | `investigator@investra.ai` | `InvestraCase2026!` | Active case creation, evidence upload, AI swarm execution |
| **Reviewer** | `reviewer@investra.ai` | `InvestraReview2026!` | Human-in-the-Loop approval gate, intelligence report sign-off |
| **Admin** | `admin@investra.ai` | `InvestraAdmin2026!` | Full administrative control, evidence deletion, user management |
| **Viewer** | `viewer@investra.ai` | `InvestraView2026!` | Read-only compliance & audit ledger inspection |
