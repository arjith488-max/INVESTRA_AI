import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, RefreshControl
} from 'react-native';
import { Colors } from '../theme/colors';
import { StatusBadge, ProvenanceBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { AgentRun } from '../types';

interface AgentCommandScreenProps {
  activeCaseId: string;
}

export const AgentCommandScreen: React.FC<AgentCommandScreenProps> = ({
  activeCaseId,
}) => {
  const [agents, setAgents] = useState<AgentRun[]>([]);
  const [executing, setExecuting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadAgents = async () => {
    try {
      const data = await mobileApi.getAgentStatus(activeCaseId);
      setAgents(data);
    } catch {
      // fallback
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [activeCaseId]);

  const handleLaunchSwarm = async () => {
    setExecuting(true);
    try {
      const res = await mobileApi.executeSwarm(activeCaseId);
      showAlert(
        'Swarm Orchestration Finished',
        `Executed 6 Specialized AI Agents.\nDuration: ${res.duration_ms}ms\nReport Generated: ${res.report_id || 'Active'}`,
        [{ text: 'Inspect Findings' }]
      );
      loadAgents();
    } catch (err: any) {
      showAlert('Execution Error', err.message || 'Could not complete swarm.');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>AI Command Center</Text>
            <Text style={styles.caseSub}>ACTIVE CASE: {activeCaseId}</Text>
          </View>
          <TouchableOpacity
            style={[styles.launchBtn, executing && { opacity: 0.6 }]}
            activeOpacity={0.8}
            onPress={handleLaunchSwarm}
            disabled={executing}
          >
            {executing ? (
              <ActivityIndicator color={Colors.textInverted} size="small" />
            ) : (
              <Text style={styles.launchBtnText}>Execute Swarm</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAgents(); }} />}
      >
        <View style={styles.banner}>
          <Text style={styles.bannerTag}>STATEFUL MULTI-AGENT ORCHESTRATION</Text>
          <Text style={styles.bannerDesc}>
            6 independent agents collaborate with strictly typed schemas and complete evidence traceability. No hallucinations presented as verified facts.
          </Text>
        </View>

        {agents.map((agent) => (
          <View key={agent.agent_name} style={styles.agentCard}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.agentName}>
                  {agent.agent_name.replace(/_/g, ' ').toUpperCase()} AGENT
                </Text>
                <Text style={styles.agentAction}>
                  {agent.current_action || 'Standing by for investigation dispatch'}
                </Text>
              </View>
              <StatusBadge status={agent.status} />
            </View>

            {/* Metrics */}
            <View style={styles.telemetryRow}>
              <Text style={styles.telemetryText}>Tokens: {agent.token_usage || 0}</Text>
              <Text style={styles.telemetryText}>Duration: {agent.duration_ms || 0}ms</Text>
            </View>

            {/* Findings List */}
            {agent.findings && agent.findings.length > 0 && (
              <View style={styles.findingsBlock}>
                <Text style={styles.findingHeader}>DISCOVERED FINDINGS:</Text>
                {agent.findings.map((f, i) => (
                  <View key={i} style={styles.findingItem}>
                    <View style={styles.findingTopRow}>
                      <Text style={styles.findingId}>{f.finding_id}</Text>
                      <ProvenanceBadge isVerified={f.verification_status === 'verified'} />
                    </View>
                    <Text style={styles.observedText}>Observed: {f.observed_fact}</Text>
                    <Text style={styles.interpText}>Interpretation: {f.ai_interpretation}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))}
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
  caseSub: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 2,
  },
  launchBtn: {
    backgroundColor: Colors.ai,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  launchBtnText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  banner: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  bannerTag: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.ai,
    marginBottom: 3,
  },
  bannerDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  agentCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  agentName: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  agentAction: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 2,
  },
  telemetryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 8,
  },
  telemetryText: {
    fontSize: 9,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  findingsBlock: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    paddingTop: 8,
  },
  findingHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 6,
  },
  findingItem: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
  },
  findingTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  findingId: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
  },
  observedText: {
    fontSize: 10,
    color: Colors.textPrimary,
    lineHeight: 14,
    marginBottom: 2,
  },
  interpText: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 14,
  },
});
