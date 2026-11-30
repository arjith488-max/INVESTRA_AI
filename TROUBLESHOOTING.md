# INVESTRA AI — Troubleshooting Guide

## 1. "BACKEND UNAVAILABLE" on Windows Desktop
- **Cause:** Port `8000` is blocked, or the local backend is still starting.
- **Fix:**
  1. Wait 5 seconds and click **Retry** on the login screen.
  2. Check `%APPDATA%\investra-ai-desktop\logs\backend.log` for startup details.
  3. If connecting to a remote server, click **Settings** in the connection banner and enter the remote URL.

## 2. "BACKEND UNAVAILABLE" on Android
- **Cause:** Android Emulator uses `http://10.0.2.2:8000` to reach your PC, whereas a physical phone requires your PC's LAN IP (e.g., `http://192.168.23.10:8000`).
- **Fix:** Ensure your PC backend is started with `--host 0.0.0.0 --port 8000`, allow port `8000` in Windows Firewall, and update the endpoint in **Settings**.

## 3. Live Database Restore Reports File Lock on Windows
- **Cause:** Windows prevents replacing `investra.db` if an active process still holds a file handle.
- **Fix:** Close INVESTRA AI completely, reopen it so no background tasks are running, and retry **Restore** in **Settings → DATABASE BACKUP & RECOVERY**. Your original data is always preserved by the automatic rollback.

## 4. Electron Fails to Start from an IDE Terminal
- **Cause:** VS Code / Antigravity terminals set `ELECTRON_RUN_AS_NODE=1`.
- **Fix:** Launch `INVESTRA AI.exe` directly from Windows Explorer / Start Menu, or run `Remove-Item Env:ELECTRON_RUN_AS_NODE` in PowerShell first.

## 5. Gradle Build Fails with `serviceOf` Error
- **Cause:** Gradle 9.x is incompatible with React Native `0.74.5`.
- **Fix:** Ensure `mobile/android/gradle/wrapper/gradle-wrapper.properties` uses `gradle-8.8-all.zip`.
