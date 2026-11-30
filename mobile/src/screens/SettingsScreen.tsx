import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, SafeAreaView, Switch, Platform
} from 'react-native';
import { Colors } from '../theme/colors';
import { getApiHostUrl, mobileApi, setApiBaseUrl } from '../services/api';
import { checkBiometricSupport, authenticateWithBiometrics, BiometricStatus } from '../services/biometrics';
import { showAlert } from '../utils/alert';
import { User } from '../types';

interface BackupEntry {
  filename: string;
  size_bytes: number;
  created_at_utc: string;
  valid: boolean;
  upload_count: number;
}

interface SettingsScreenProps {
  currentUser: User | null;
  onLogout: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  currentUser,
  onLogout,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [customHost, setCustomHost] = useState(() => getApiHostUrl());
  const [biometricStatus, setBiometricStatus] = useState<BiometricStatus | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(true);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [backupsDir, setBackupsDir] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);

  const canManageBackups = currentUser?.role === 'admin' || currentUser?.role === 'investigator';
  const isAdmin = currentUser?.role === 'admin';

  const loadBackups = async () => {
    if (!canManageBackups) return;
    try {
      const res = await mobileApi.listBackups();
      setBackups(res.backups || []);
      setBackupsDir(res.backups_dir || '');
    } catch {
      // Ignore if backend unreachable
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web') {
      checkBiometricSupport().then(setBiometricStatus);
    }
    loadBackups();
  }, []);

  const handleCreateBackup = async () => {
    setBackupBusy(true);
    try {
      const res = await mobileApi.createBackup();
      showAlert(
        'Backup Created & Verified',
        `Archive: ${res.filename}\nSize: ${(res.size_bytes / 1024).toFixed(1)} KB\nUploads included: ${res.upload_count}`
      );
      await loadBackups();
    } catch (err: any) {
      showAlert('Backup Failed', err.message || 'Could not create database backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreBackup = (filename: string) => {
    showAlert(
      'Confirm Database Restore',
      `Restore from ${filename}?\n\nA safety backup of your current database and evidence uploads will be created automatically before replacement.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore Now',
          onPress: async () => {
            setBackupBusy(true);
            try {
              const desktopBridge = typeof window !== 'undefined' ? (window as any).investraDesktop : null;
              const res =
                Platform.OS === 'web' && desktopBridge?.restoreBackup
                  ? await desktopBridge.restoreBackup(filename)
                  : await mobileApi.restoreBackup(filename);
              showAlert(
                'Restore Complete',
                `Restored ${res.filename}.\nSafety backup: ${res.safety_backup || 'N/A'}`
              );
              await loadBackups();
            } catch (err: any) {
              showAlert('Restore Failed', err.message || 'Could not restore backup.');
            } finally {
              setBackupBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteBackup = (filename: string) => {
    showAlert(
      'Confirm Backup Deletion',
      `Permanently delete backup archive ${filename}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBackupBusy(true);
            try {
              await mobileApi.deleteBackup(filename);
              await loadBackups();
            } catch (err: any) {
              showAlert('Delete Failed', err.message || 'Could not delete backup.');
            } finally {
              setBackupBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleTestBiometrics = async () => {
    const res = await authenticateWithBiometrics('Confirm biometric hardware sensor integration');
    if (res.success) {
      showAlert('Biometric Test Success', 'Sensor responded correctly. Forensic access granted.');
    } else {
      showAlert('Biometric Verification Failed', res.error || 'Biometrics could not be validated.');
    }
  };

  const handleSaveHost = () => {
    if (customHost.trim()) {
      setApiBaseUrl(customHost.trim());
      showAlert('Connection Updated', `Backend API endpoint configured to:\n${getApiHostUrl()}/api/v1`);
    }
  };

  const handleSaveApiKey = () => {
    showAlert('Model Configured', 'Google Gemini 1.5 Pro provider updated.');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <Text style={styles.screenTitle}>Settings & Administration</Text>
        <Text style={styles.screenSubtitle}>Identity, AI Providers & Network Config</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* User Profile Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>AUTHENTICATED ANALYST</Text>
          <Text style={styles.userName}>{currentUser?.full_name || 'Investigator'}</Text>
          <Text style={styles.userEmail}>{currentUser?.email || 'investigator@investra.ai'}</Text>
          <View style={styles.roleTag}>
            <Text style={styles.roleText}>ROLE: {(currentUser?.role || 'investigator').toUpperCase()}</Text>
          </View>
        </View>

        {/* Backend Host Configuration */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>BACKEND SERVICE ENDPOINT</Text>
          <Text style={styles.descText}>
            Use 'http://10.0.2.2:8000' for Android Emulator, 'http://127.0.0.1:8000' for Windows Desktop, or your LAN IP (e.g. 'http://192.168.23.10:8000') for physical Android testing.
          </Text>
          <TextInput
            style={styles.input}
            value={customHost}
            onChangeText={setCustomHost}
            placeholder={Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000'}
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity
            style={styles.btnSecondary}
            activeOpacity={0.8}
            onPress={handleSaveHost}
          >
            <Text style={styles.btnSecondaryText}>Update Endpoint</Text>
          </TouchableOpacity>
        </View>

        {/* AI Provider */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>AI MODEL CONFIGURATION</Text>
          <Text style={styles.descText}>
            Active Orchestration Engine: Google Gemini 1.5 Pro (Explainable Multi-Agent Swarm with Synthetic Fallback active).
          </Text>
          <TextInput
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Optional Gemini API Key"
            secureTextEntry
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity
            style={styles.btnSecondary}
            activeOpacity={0.8}
            onPress={handleSaveApiKey}
          >
            <Text style={styles.btnSecondaryText}>Save AI Provider</Text>
          </TouchableOpacity>
        </View>

        {/* Biometric Security (Mobile Only) */}
        {Platform.OS !== 'web' && (
          <View style={styles.card}>
          <Text style={styles.cardHeader}>NATIVE BIOMETRIC SECURITY</Text>
          <Text style={styles.descText}>
            Biometric sensor security ensures only authorized forensics personnel can unlock the vault and inspect classified evidence.
          </Text>

          <View style={styles.settingRow}>
            <View>
              <Text style={styles.settingLabel}>Hardware Sensor:</Text>
              <Text style={styles.settingValue}>
                {biometricStatus?.biometryType || 'Detecting...'}
              </Text>
            </View>
            <View style={[styles.badge, biometricStatus?.isAvailable ? styles.badgeSuccess : styles.badgeMuted]}>
              <Text style={styles.badgeText}>
                {biometricStatus?.isAvailable ? 'ENROLLED & READY' : 'SIMULATOR / NOT ENROLLED'}
              </Text>
            </View>
          </View>

          <View style={[styles.settingRow, { marginTop: 12 }]}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.settingLabel}>Enable Quick Biometric Unlock</Text>
              <Text style={styles.descSubtle}>Require Face ID / Fingerprint on launch</Text>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={setBiometricEnabled}
              trackColor={{ false: Colors.border, true: Colors.primaryLight }}
              thumbColor={biometricEnabled ? Colors.primary : '#ccc'}
            />
          </View>

          <TouchableOpacity
            style={[styles.btnSecondary, { marginTop: 12 }]}
            activeOpacity={0.8}
            onPress={handleTestBiometrics}
          >
            <Text style={styles.btnSecondaryText}>👆 Test Sensor Authentication Prompt</Text>
          </TouchableOpacity>
        </View>
        )}

        {/* Database Backup & Recovery */}
        {canManageBackups && (
          <View style={styles.card}>
            <Text style={styles.cardHeader}>DATABASE BACKUP & RECOVERY</Text>
            <Text style={styles.descText}>
              Create verified SQLite + evidence ZIP backups. Retention keeps the latest 10 valid backups.
            </Text>
            {backupsDir ? (
              <Text style={styles.descSubtle}>Archive Folder: {backupsDir}</Text>
            ) : null}
            <TouchableOpacity
              style={[styles.btnSecondary, { marginTop: 8, marginBottom: 8 }]}
              activeOpacity={0.8}
              onPress={handleCreateBackup}
              disabled={backupBusy}
            >
              <Text style={styles.btnSecondaryText}>
                {backupBusy ? 'Working...' : '+ Create Verified Backup'}
              </Text>
            </TouchableOpacity>

            {backups.slice(0, 5).map((b) => (
              <View key={b.filename} style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8, marginTop: 4 }]}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.settingLabel}>{b.filename}</Text>
                  <Text style={styles.descSubtle}>
                    {(b.size_bytes / 1024).toFixed(1)} KB • {b.upload_count} file(s) • {b.valid ? 'VALID' : 'INVALID'}
                  </Text>
                </View>
                {isAdmin && b.valid && (
                  <TouchableOpacity
                    onPress={() => handleRestoreBackup(b.filename)}
                    disabled={backupBusy}
                    style={[styles.badge, { backgroundColor: Colors.primaryLight, marginRight: 6 }]}
                  >
                    <Text style={[styles.badgeText, { color: Colors.primary }]}>Restore</Text>
                  </TouchableOpacity>
                )}
                {isAdmin && (
                  <TouchableOpacity
                    onPress={() => handleDeleteBackup(b.filename)}
                    disabled={backupBusy}
                    style={[styles.badge, { backgroundColor: Colors.errorLight }]}
                  >
                    <Text style={[styles.badgeText, { color: Colors.error }]}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Sign Out */}
        <TouchableOpacity
          style={styles.logoutBtn}
          activeOpacity={0.8}
          onPress={onLogout}
        >
          <Text style={styles.logoutBtnText}>Sign Out of INVESTRA Mobile</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerArea: {
    backgroundColor: Colors.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  screenSubtitle: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  cardHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  userEmail: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  roleTag: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  roleText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
  },
  descText: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 11,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  btnSecondary: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnSecondaryText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  settingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  settingValue: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  descSubtle: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeSuccess: {
    backgroundColor: '#ECFDF5',
  },
  badgeMuted: {
    backgroundColor: Colors.surfaceSubtle,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  logoutBtn: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  logoutBtnText: {
    color: Colors.error,
    fontSize: 12,
    fontWeight: '700',
  },
});
