# INVESTRA AI — User Guide

## 1. Signing In
1. Launch **INVESTRA AI** on Windows or Android.
2. Wait for the **BACKEND CONNECTED** indicator on the login screen.
   - If **BACKEND UNAVAILABLE** appears, click **Settings** in the banner to verify the server URL, then click **Retry**.
3. Enter your analyst email and password and tap **Authenticate & Enter** (or use Biometric Unlock on supported mobile devices after your first sign-in).

---

## 2. Core Investigation Workflow
1. **Dashboard:** Review active case counts, risk alerts, and recent activity.
2. **Cases (`Investigations`):** Browse existing cases or tap **+ New Case** to launch the 6-step Investigation Wizard.
3. **Vault (`Evidence Vault`):**
   - Upload forensic logs, PDFs, JSON/CSV files, or images (`+ Select File` / `Gallery` on Windows & Android; `Camera Scan` on Android).
   - Every file is SHA-256 hashed on ingest. Tap **Verify Integrity** anytime to detect bit-level tampering.
4. **AI Swarm (`AI Command Center`):** Run the 6-agent investigation pipeline (`Supervisor`, `Data Analysis`, `Threat Detection`, `Evidence Correlation`, `Risk Analysis`, `Report Generation`).
5. **Intelligence Tabs:**
   - **Risk:** Review the 0–100 explainable risk score and add investigator annotations.
   - **Graph:** Inspect the interactive entity relationship graph (solid blue = verified forensic fact; dashed violet = AI hypothesis).
   - **Timeline:** View chronologically reconstructed UTC events.
   - **Copilot:** Ask forensic questions grounded strictly in verified evidence citations.
   - **Approvals:** Review and approve/reject high-risk actions (Reviewer/Admin roles).
   - **Report:** Compile and export the 17-section court-ready PDF dossier.
   - **Audit:** Inspect the SHA-256 hash-chained audit ledger and verify chain integrity.
   - **Settings:** Configure backend endpoint, view user profile, and manage **Database Backup & Recovery**.
