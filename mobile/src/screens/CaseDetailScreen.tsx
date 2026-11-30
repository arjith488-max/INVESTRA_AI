import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator
} from 'react-native';
import { Colors } from '../theme/colors';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { Investigation } from '../types';

interface CaseDetailScreenProps {
  caseId: string;
  onBack: () => void;
  onLaunchSwarm: (caseId: string) => void;
  onViewRisk: (caseId: string) => void;
  onViewReport: (caseId: string) => void;
  onViewGraph?: (caseId: string) => void;
  onViewTimeline?: (caseId: string) => void;
  onViewCopilot?: (caseId: string) => void;
}

export const CaseDetailScreen: React.FC<CaseDetailScreenProps> = ({
  caseId,
  onBack,
  onLaunchSwarm,
  onViewRisk,
  onViewReport,
  onViewGraph,
  onViewTimeline,
  onViewCopilot,
}) => {
  const [investigation, setInvestigation] = useState<Investigation | null>(null);
  const [loading, setLoading] = useState(true);
  const [graphMetrics, setGraphMetrics] = useState<{
    nodes: number;
    verified: number;
    ai: number;
  } | null>(null);

  useEffect(() => {
    mobileApi.getInvestigation(caseId)
      .then(setInvestigation)
      .catch(() => showAlert('Error', 'Could not load case details.'))
      .finally(() => setLoading(false));

    mobileApi.getGraph(caseId)
      .then((data) => {
        setGraphMetrics({
          nodes: data.total_nodes,
          verified: data.verified_links_count,
          ai: data.ai_suggested_links_count,
        });
      })
      .catch(() => {
        // Graph might be empty yet, ignore
      });
  }, [caseId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!investigation) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <Text style={styles.notFoundText}>Case not found.</Text>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topNav}>
        <TouchableOpacity onPress={onBack} style={styles.navBackBtn}>
          <Text style={styles.navBackText}>‹ Cases</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>{investigation.investigation_id}</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Header Block */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.caseIdLarge}>{investigation.investigation_id}</Text>
            <View style={styles.row}>
              <PriorityBadge priority={investigation.priority} />
              <View style={{ width: 6 }} />
              <StatusBadge status={investigation.status} />
            </View>
          </View>
          <Text style={styles.titleLarge}>{investigation.title}</Text>
          <Text style={styles.categoryTag}>
            CATEGORY: {investigation.category.toUpperCase()} • ASSIGNED: {investigation.assigned_investigator || 'Lead Investigator'}
          </Text>
          <Text style={styles.syntheticBadge}>SYNTHETIC DEMONSTRATION RECORD</Text>
        </View>

        {/* Hypothesis & Objective */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>CORE HYPOTHESIS & SCOPE</Text>
          <Text style={styles.bodyText}>{investigation.description}</Text>

          <Text style={[styles.sectionLabel, { marginTop: 12 }]}>INVESTIGATION OBJECTIVE</Text>
          <Text style={styles.bodyText}>{investigation.objective || 'Identify intrusion paths, evidence artifacts, and lateral movement.'}</Text>
        </View>

        {/* Assigned AI Agent Swarm */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>ASSIGNED 6-AGENT SWARM</Text>
          <View style={styles.agentPills}>
            {(investigation.assigned_agents || [
              'supervisor', 'data_analysis', 'threat_detection',
              'evidence_correlation', 'risk_analysis', 'report_generation'
            ]).map((agent) => (
              <View key={agent} style={styles.agentPill}>
                <Text style={styles.agentPillText}>{agent.replace(/_/g, ' ').toUpperCase()}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Target Indicators */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>TARGET INDICATORS & OBSERVABLES</Text>
          {(investigation.indicators && investigation.indicators.length > 0) ? (
            investigation.indicators.map((ind, i) => (
              <View key={i} style={styles.indicatorRow}>
                <Text style={styles.indicatorType}>{ind.type}:</Text>
                <Text style={styles.indicatorValue}>{ind.value}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.bodyTextMuted}>No specific IOCs attached yet.</Text>
          )}
        </View>

        {/* Investigation Intelligence & Relationship Graph Overview */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionLabel}>EVIDENCE INTELLIGENCE & GRAPH</Text>
            <View style={styles.statusBadgeSmall}>
              <Text style={styles.statusBadgeSmallText}>CORRELATED</Text>
            </View>
          </View>
          <Text style={styles.descSmall}>
            Autonomous multi-agent correlation between evidence files, IP logs, domains, accounts, and cryptographic hashes.
          </Text>

          <View style={styles.intelligenceStatsRow}>
            <View style={styles.intelligenceStat}>
              <Text style={styles.statNumber}>{graphMetrics ? graphMetrics.nodes : '—'}</Text>
              <Text style={styles.statLabel}>Entities</Text>
            </View>
            <View style={styles.intelligenceStat}>
              <Text style={[styles.statNumber, { color: Colors.primary }]}>
                {graphMetrics ? graphMetrics.verified : '—'}
              </Text>
              <Text style={styles.statLabel}>Verified Facts</Text>
            </View>
            <View style={styles.intelligenceStat}>
              <Text style={[styles.statNumber, { color: Colors.accent }]}>
                {graphMetrics ? graphMetrics.ai : '—'}
              </Text>
              <Text style={styles.statLabel}>AI Hypotheses</Text>
            </View>
          </View>

          {onViewGraph && (
            <TouchableOpacity
              style={styles.openGraphButton}
              activeOpacity={0.8}
              onPress={() => onViewGraph(investigation.investigation_id)}
            >
              <Text style={styles.openGraphButtonText}>☊ Inspect Interactive Evidence Graph</Text>
            </TouchableOpacity>
          )}

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {onViewTimeline && (
              <TouchableOpacity
                style={[styles.openGraphButton, { flex: 1, backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
                activeOpacity={0.8}
                onPress={() => onViewTimeline(investigation.investigation_id)}
              >
                <Text style={[styles.openGraphButtonText, { color: '#B45309' }]}>⏱ Event Timeline</Text>
              </TouchableOpacity>
            )}
            {onViewCopilot && (
              <TouchableOpacity
                style={[styles.openGraphButton, { flex: 1, backgroundColor: '#EFF6FF', borderColor: '#3B82F6' }]}
                activeOpacity={0.8}
                onPress={() => onViewCopilot(investigation.investigation_id)}
              >
                <Text style={[styles.openGraphButtonText, { color: '#1D4ED8' }]}>🤖 Case Copilot</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Actions Row */}
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={styles.actionButtonPrimary}
            activeOpacity={0.8}
            onPress={() => onLaunchSwarm(investigation.investigation_id)}
          >
            <Text style={styles.actionBtnText}>Launch Multi-Agent Swarm</Text>
          </TouchableOpacity>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionButtonSecondary}
              activeOpacity={0.8}
              onPress={() => onViewRisk(investigation.investigation_id)}
            >
              <Text style={styles.actionSecondaryText}>Risk Analysis</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButtonSecondary}
              activeOpacity={0.8}
              onPress={() => onViewReport(investigation.investigation_id)}
            >
              <Text style={styles.actionSecondaryText}>Formal Report</Text>
            </TouchableOpacity>
          </View>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  topNav: {
    height: 48,
    backgroundColor: Colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  navBackBtn: {
    paddingVertical: 6,
  },
  navBackText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  navTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
  },
  caseIdLarge: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  titleLarge: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 4,
    marginBottom: 6,
  },
  categoryTag: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    marginBottom: 6,
  },
  syntheticBadge: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.textMuted,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  bodyText: {
    fontSize: 12,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  descSmall: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 10,
  },
  statusBadgeSmall: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusBadgeSmallText: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.primary,
  },
  intelligenceStatsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    justifyContent: 'space-around',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  intelligenceStat: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    marginTop: 2,
  },
  openGraphButton: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  openGraphButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  bodyTextMuted: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  agentPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  agentPill: {
    backgroundColor: Colors.aiLight,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 6,
  },
  agentPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.ai,
  },
  indicatorRow: {
    flexDirection: 'row',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  indicatorType: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    width: 70,
  },
  indicatorValue: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: Colors.textPrimary,
    flex: 1,
  },
  actionContainer: {
    marginTop: 8,
  },
  actionButtonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  actionBtnText: {
    color: Colors.textInverted,
    fontSize: 13,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButtonSecondary: {
    flex: 1,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  actionSecondaryText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  notFoundText: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 12,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  backButtonText: {
    color: Colors.textInverted,
    fontWeight: '700',
  },
});
