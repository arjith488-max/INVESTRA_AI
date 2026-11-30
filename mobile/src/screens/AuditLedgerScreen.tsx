import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  SafeAreaView, RefreshControl
} from 'react-native';
import { Colors } from '../theme/colors';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { AuditEvent } from '../types';

export const AuditLedgerScreen: React.FC = () => {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const loadAudit = async () => {
    try {
      const data = await mobileApi.listAudit();
      setEvents(data);
    } catch {
      // fallback
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAudit();
  }, []);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await mobileApi.verifyAudit();
      showAlert(
        res.is_valid ? 'Ledger Cryptographically Intact' : 'TAMPER ALERT',
        res.is_valid
          ? `Verified ${res.total_records} append-only SHA-256 blocks.\nNo hash tampering or chain breaks detected.`
          : `Chain break discovered at index ${res.first_tampered_index}!`,
        [{ text: 'OK' }]
      );
    } catch (err: any) {
      showAlert('Verification Error', err.message || 'Audit service failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Audit Ledger</Text>
            <Text style={styles.screenSubtitle}>Tamper-evident SHA-256 hash-chained history</Text>
          </View>
          <TouchableOpacity
            style={styles.verifyBtn}
            activeOpacity={0.8}
            onPress={handleVerifyChain}
            disabled={verifying}
          >
            <Text style={styles.verifyBtnText}>
              {verifying ? 'Verifying...' : 'Verify Chain'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={events}
        keyExtractor={(item) => item.event_id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAudit(); }} />}
        renderItem={({ item }) => (
          <View style={styles.eventCard}>
            <View style={styles.eventTop}>
              <Text style={styles.actionName}>{item.action}</Text>
              <Text style={styles.timestamp}>
                {new Date(item.timestamp).toLocaleTimeString()}
              </Text>
            </View>

            <Text style={styles.actorText}>Actor: {item.actor_email}</Text>
            <Text style={styles.resourceText}>
              Resource: {item.resource_type} ({item.resource_id || item.investigation_id || 'System'})
            </Text>

            <View style={styles.hashBox}>
              <Text style={styles.hashLabel}>BLOCK SHA-256 HASH:</Text>
              <Text style={styles.hashValue} numberOfLines={1}>{item.current_hash}</Text>
            </View>
          </View>
        )}
      />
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  verifyBtn: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  verifyBtnText: {
    color: Colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  eventCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
  },
  eventTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  actionName: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  timestamp: {
    fontSize: 9,
    color: Colors.textMuted,
  },
  actorText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  resourceText: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  hashBox: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 4,
    padding: 4,
  },
  hashLabel: {
    fontSize: 7,
    fontWeight: '800',
    color: Colors.textMuted,
  },
  hashValue: {
    fontSize: 9,
    fontFamily: 'monospace',
    color: Colors.textPrimary,
  },
});
