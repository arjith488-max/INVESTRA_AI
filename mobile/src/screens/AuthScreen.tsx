import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, SafeAreaView, StatusBar, ActivityIndicator, Platform
} from 'react-native';
import { Colors } from '../theme/colors';
import { getApiHostUrl, mobileApi, setApiBaseUrl, setAuthToken } from '../services/api';
import { authenticateWithBiometrics } from '../services/biometrics';
import { showAlert } from '../utils/alert';
import { User } from '../types';

const SHOW_DEMO_PROFILES =
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  process.env.EXPO_PUBLIC_ENABLE_DEMO_PROFILES === 'true';

interface AuthScreenProps {
  onLoginSuccess: (user: User) => void;
  backendHealthy?: boolean;
  backendChecking?: boolean;
  backendMessage?: string;
  onRetryConnection?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLoginSuccess,
  backendHealthy = true,
  backendChecking = false,
  backendMessage = '',
  onRetryConnection,
}) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [showConnectionConfig, setShowConnectionConfig] = useState(false);
  const [endpointInput, setEndpointInput] = useState(() => getApiHostUrl());

  const handleAuth = async () => {
    if (!email || !password) {
      showAlert('Required', 'Please enter email and password.');
      return;
    }
    if (!backendHealthy && !backendChecking) {
      showAlert(
        'Backend Unavailable',
        'INVESTRA AI cannot reach the investigation server. Please check Connection Settings or retry the connection.'
      );
      return;
    }
    setLoading(true);
    try {
      if (isRegister) {
        const res = await mobileApi.register({ email, password, full_name: fullName, role: 'investigator' });
        setAuthToken(res.access_token);
        onLoginSuccess(res.user);
      } else {
        const res = await mobileApi.login({ email, password });
        setAuthToken(res.access_token);
        onLoginSuccess(res.user);
      }
    } catch (err: any) {
      showAlert('Authentication Failed', err.message || 'Please check your connection and credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEndpoint = () => {
    if (!endpointInput.trim()) return;
    setApiBaseUrl(endpointInput.trim());
    setShowConnectionConfig(false);
    onRetryConnection?.();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Brand Header */}
        <View style={styles.brandBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>IA</Text>
          </View>
          <Text style={styles.brandTitle}>
            INVESTRA <Text style={styles.brandTitleAccent}>AI</Text>
          </Text>
          <Text style={styles.tagline}>
            INVESTIGATE SMARTER. CORRELATE EVIDENCE. TRUST THE INTELLIGENCE.
          </Text>
          <Text style={styles.institution}>
            TEAM CYBER DAWN • PANIMALAR ENGINEERING COLLEGE, CHENNAI
          </Text>
          <View style={styles.trackBadge}>
            <Text style={styles.trackText}>INNOVATE INDIA 2026 • AI & EMERGING TECH</Text>
          </View>
        </View>

        {/* Backend Connection Status Banner */}
        <View
          style={[
            styles.statusCard,
            backendChecking
              ? styles.statusChecking
              : backendHealthy
              ? styles.statusOk
              : styles.statusErr,
          ]}
        >
          <View style={styles.statusRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.statusTitle}>
                {backendChecking
                  ? 'CONNECTING TO INVESTIGATION ENGINE...'
                  : backendHealthy
                  ? 'BACKEND CONNECTED'
                  : 'BACKEND UNAVAILABLE'}
              </Text>
              <Text style={styles.statusSubtitle}>
                {backendChecking
                  ? `Checking ${getApiHostUrl()}`
                  : backendHealthy
                  ? `Ready at ${getApiHostUrl()}`
                  : backendMessage || `Could not reach ${getApiHostUrl()}. Verify server status or update endpoint.`}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.statusBtn}
              onPress={() => onRetryConnection?.()}
              disabled={backendChecking}
            >
              <Text style={styles.statusBtnText}>{backendChecking ? '...' : 'Retry'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statusBtn, { marginLeft: 6 }]}
              onPress={() => setShowConnectionConfig((v) => !v)}
            >
              <Text style={styles.statusBtnText}>Settings</Text>
            </TouchableOpacity>
          </View>

          {showConnectionConfig && (
            <View style={styles.endpointBox}>
              <Text style={styles.label}>BACKEND SERVICE ENDPOINT</Text>
              <TextInput
                style={styles.input}
                value={endpointInput}
                onChangeText={setEndpointInput}
                autoCapitalize="none"
                placeholder={Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000'}
                placeholderTextColor={Colors.textMuted}
              />
              <TouchableOpacity style={styles.saveEndpointBtn} onPress={handleSaveEndpoint}>
                <Text style={styles.saveEndpointText}>Save & Test Connection</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Auth Card */}
        <View style={styles.card}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, !isRegister && styles.tabActive]}
              onPress={() => setIsRegister(false)}
            >
              <Text style={[styles.tabText, !isRegister && styles.tabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, isRegister && styles.tabActive]}
              onPress={() => setIsRegister(true)}
            >
              <Text style={[styles.tabText, isRegister && styles.tabTextActive]}>
                Register
              </Text>
            </TouchableOpacity>
          </View>

          {isRegister && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>FULL NAME</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Lead Analyst"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>ENTERPRISE EMAIL</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="analyst@investra.ai"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleAuth}
            disabled={loading}
            style={[styles.submitButton, loading && { opacity: 0.7 }]}
          >
            {loading ? (
              <ActivityIndicator color={Colors.textInverted} size="small" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isRegister ? 'Register Mobile Analyst' : 'Authenticate & Enter'}
              </Text>
            )}
          </TouchableOpacity>

          {!isRegister && Platform.OS !== 'web' && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={async () => {
                const bioResult = await authenticateWithBiometrics('Verify biometric identity to enter INVESTRA AI');
                if (bioResult.success) {
                  setLoading(true);
                  try {
                    if (!email || !password) {
                      showAlert('Credentials Required', 'Enter your email and password once to bind biometric unlock.');
                      return;
                    }
                    const res = await mobileApi.login({
                      email,
                      password,
                    });
                    setAuthToken(res.access_token);
                    onLoginSuccess(res.user);
                  } catch (e: any) {
                    showAlert('Authentication Failed', e.message || 'Could not verify credentials after biometric prompt.');
                  } finally {
                    setLoading(false);
                  }
                } else if (bioResult.error) {
                  showAlert('Biometric Security', bioResult.error);
                }
              }}
              style={styles.biometricButton}
            >
              <Text style={styles.biometricButtonText}>
                👆 Unlock with Biometrics (Touch ID / Face ID)
              </Text>
            </TouchableOpacity>
          )}

          {SHOW_DEMO_PROFILES && (
            <View style={styles.demoSection}>
              <Text style={styles.demoTitle}>DEVELOPMENT DEMO PROFILES</Text>
              <Text style={styles.statusSubtitle}>
                Enabled only in local development mode via EXPO_PUBLIC_ENABLE_DEMO_PROFILES.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    padding: 20,
    justifyContent: 'center',
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 10,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  logoText: {
    color: Colors.textInverted,
    fontSize: 18,
    fontWeight: '900',
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  brandTitleAccent: {
    color: Colors.primary,
  },
  tagline: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    textAlign: 'center',
    marginTop: 4,
  },
  institution: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.textMuted,
    marginTop: 4,
  },
  trackBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 8,
  },
  trackText: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.primary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingBottom: 10,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: Colors.textInverted,
    fontSize: 13,
    fontWeight: '700',
  },
  biometricButton: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 8,
  },
  biometricButtonText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  demoTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 8,
    textAlign: 'center',
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  demoButton: {
    width: '48%',
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
  },
  demoBtnRole: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  demoBtnEmail: {
    fontSize: 9,
    color: Colors.textMuted,
    marginTop: 2,
  },
  statusCard: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  statusOk: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusChecking: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  statusErr: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: 0.4,
  },
  statusSubtitle: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBtn: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  endpointBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  saveEndpointBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  saveEndpointText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
});
