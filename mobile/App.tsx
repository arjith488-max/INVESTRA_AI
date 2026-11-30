import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar, View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AuthScreen } from './src/screens/AuthScreen';
import { mobileApi, setAuthToken } from './src/services/api';
import { User } from './src/types';
import { Colors } from './src/theme/colors';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [backendChecking, setBackendChecking] = useState(true);
  const [backendHealthy, setBackendHealthy] = useState(false);
  const [backendMessage, setBackendMessage] = useState('');

  const verifyBackendReadiness = useCallback(async () => {
    setBackendChecking(true);
    setBackendMessage('');
    try {
      await mobileApi.checkHealth();
      setBackendHealthy(true);
      setBackendMessage('');
    } catch (err: any) {
      setBackendHealthy(false);
      setBackendMessage(
        err?.message || 'Unable to reach INVESTRA AI backend. Start the server or update Connection Settings.'
      );
    } finally {
      setBackendChecking(false);
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    verifyBackendReadiness();
  }, [verifyBackendReadiness]);

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
  };

  if (initializing) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.splashContainer}>
          <View style={styles.splashLogo}>
            <Text style={styles.splashLogoText}>IA</Text>
          </View>
          <Text style={styles.splashTitle}>INVESTRA AI</Text>
          <Text style={styles.splashSub}>Initializing Investigation Engine...</Text>
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: 14 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <NavigationContainer>
        {currentUser && backendHealthy ? (
          <RootNavigator
            currentUser={currentUser}
            onLogout={handleLogout}
          />
        ) : (
          <AuthScreen
            onLoginSuccess={setCurrentUser}
            backendHealthy={backendHealthy}
            backendChecking={backendChecking}
            backendMessage={backendMessage}
            onRetryConnection={verifyBackendReadiness}
          />
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  splashLogo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  splashLogoText: {
    color: Colors.textInverted,
    fontSize: 20,
    fontWeight: '900',
  },
  splashTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.textPrimary,
  },
  splashSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 6,
  },
});
