# INVESTRA AI — Android Installation Guide

**Application ID:** `com.cyberdawn.investraai`  
**Minimum Android:** Android 7.0 (API 24)  
**Target Android:** Android 14 (API 34)

---

## Distribution Artifacts

- **Signed Release APK (Direct Install):**
  `d:\innovate india\mobile\android\app\build\outputs\apk\release\app-release.apk`
- **Signed Android App Bundle (Google Play Store):**
  `d:\innovate india\mobile\android\app\build\outputs\bundle\release\app-release.aab`
- **Debug APK (Development Only):**
  `d:\innovate india\mobile\android\app\build\outputs\apk\debug\app-debug.apk`

---

## Installing on a Physical Android Device

### Method A: Direct APK Transfer
1. Copy `app-release.apk` to your Android phone.
2. Open the file and allow **Install unknown apps** for your file manager if prompted.
3. Tap **Install**.

### Method B: Install via ADB (USB Debugging)
```powershell
& "C:\Users\HP\AppData\Local\Android\Sdk\platform-tools\adb.exe" install -r "d:\innovate india\mobile\android\app\build\outputs\apk\release\app-release.apk"
```

---

## Connecting Android to the Backend

On the login screen, tap **Settings** in the **Backend Connection Status** banner (or update in **Settings** after login):
- **Android Emulator (connecting to your PC):** `http://10.0.2.2:8000`
- **Physical Android Phone (same Wi-Fi/LAN as your PC):** `http://<YOUR_PC_LAN_IP>:8000` (for example, `http://192.168.23.10:8000`)

---

## Keystore Backup Reminder

For developers maintaining future releases: back up `mobile/android/app/investra-release.keystore` and `mobile/android/keystore.properties` in a secure offline vault. Never commit them to Git.
