import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  SafeAreaView, RefreshControl
} from 'react-native';
import { Colors } from '../theme/colors';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { ApprovalRequest } from '../types';

export const ApprovalsScreen: React.FC = () => {
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadApprovals = async () => {
    try {
      const data = await mobileApi.listApprovals();
      setApprovals(data);
    } catch {
      // fallback
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const handleDecision = async (req: ApprovalRequest, decision: 'approved' | 'rejected' | 'info_requested') => {
    try {
      await mobileApi.decideApproval(req.request_id, decision, `Action ${decision} by mobile reviewer.`);
      showAlert('Decision Recorded', `Request ${req.request_id} has been marked as ${decision.toUpperCase()}.`);
      loadApprovals();
    } catch (err: any) {
      showAlert('Action Failed', err.message || 'Could not record decision.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <Text style={styles.screenTitle}>Human Approval Center</Text>
        <Text style={styles.screenSubtitle}>
          Mandatory Human-in-the-Loop gate for sensitive & restricted actions
        </Text>
      </View>

      <FlatList
        data={approvals}
        keyExtractor={(item) => item.request_id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadApprovals(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.reqId}>{item.request_id}</Text>
                <Text style={styles.caseTag}>CASE: {item.investigation_id}</Text>
              </View>
              <View style={styles.badgeRow}>
                <PriorityBadge priority={item.risk_level} />
                <View style={{ width: 6 }} />
                <StatusBadge status={item.status} />
              </View>
            </View>

            <Text style={styles.agentActionLabel}>REQUESTED ACTION:</Text>
            <Text style={styles.actionText}>{item.requested_action}</Text>

            <Text style={[styles.agentActionLabel, { marginTop: 6 }]}>JUSTIFICATION:</Text>
            <Text style={styles.reasonText}>{item.reason}</Text>

            {item.status === 'pending' && (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnApprove]}
                  activeOpacity={0.8}
                  onPress={() => handleDecision(item, 'approved')}
                >
                  <Text style={styles.btnTextApprove}>Approve Action</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.btnReject]}
                  activeOpacity={0.8}
                  onPress={() => handleDecision(item, 'rejected')}
                >
                  <Text style={styles.btnTextReject}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.btnInfo]}
                  activeOpacity={0.8}
                  onPress={() => handleDecision(item, 'info_requested')}
                >
                  <Text style={styles.btnTextInfo}>Request Info</Text>
                </TouchableOpacity>
              </View>
            )}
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
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  reqId: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  caseTag: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  agentActionLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.4,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  reasonText: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    paddingTop: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  btnApprove: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  btnTextApprove: {
    color: Colors.success,
    fontSize: 10,
    fontWeight: '700',
  },
  btnReject: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  btnTextReject: {
    color: Colors.error,
    fontSize: 10,
    fontWeight: '700',
  },
  btnInfo: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnTextInfo: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
});
