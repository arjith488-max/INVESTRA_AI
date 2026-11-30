# INVESTRA AI — Windows Installation Guide

## System Requirements
- **OS:** Windows 10 or Windows 11 (64-bit / x64)
- **Disk Space:** ~500 MB free space
- **Python Required?** **No.** The Windows installer bundles the standalone `investra-backend.exe` engine.

---

## Option 1: Install Using the Setup Wizard (Recommended)

1. Locate the installer:
   `d:\innovate india\desktop\dist\INVESTRA AI Setup 1.0.0.exe`
2. Double-click `INVESTRA AI Setup 1.0.0.exe`.
   - If Windows SmartScreen prompts *"Windows protected your PC"*, click **More info → Run anyway** (applies to unsigned hackathon/internal builds).
3. Choose your installation folder and finish the wizard.
4. Launch **INVESTRA AI** from the **Desktop shortcut** or **Start Menu**.

## Option 2: Run the Portable Executable

1. Locate `d:\innovate india\desktop\dist\INVESTRA AI 1.0.0.exe`.
2. Double-click to launch directly without modifying `Program Files`.

---

## First Launch & Backend Lifecycle

1. On startup, **INVESTRA AI** checks `http://127.0.0.1:8000/health`.
2. If no backend is running, the desktop app automatically starts the bundled `investra-backend.exe` in the background.
3. The login screen displays **BACKEND CONNECTED** once ready.
4. If you prefer connecting to a shared team server, click **Settings** in the connection banner on the login screen and enter your server URL.
5. When you close **INVESTRA AI**, it stops only the backend process it started.

---

## Where Your Data Is Stored (Upgrades & Uninstalls)

All investigation data is stored in your Windows user profile — **never** inside `Program Files`:
- **Database:** `%APPDATA%\investra-ai-desktop\data\investra.db`
- **Uploads:** `%APPDATA%\investra-ai-desktop\uploads\` (or `data\uploads\`)
- **Backups:** `%APPDATA%\investra-ai-desktop\backups\`
- **Logs:** `%APPDATA%\investra-ai-desktop\logs\backend.log`

Uninstalling or upgrading **INVESTRA AI** preserves your database, evidence uploads, and backups automatically.
