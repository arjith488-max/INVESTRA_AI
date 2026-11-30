import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
  TouchableOpacity, SafeAreaView
} from 'react-native';
import { Colors } from '../theme/colors';
import { MetricCard } from '../components/MetricCard';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { SystemOverview, Investigation } from '../types';

interface DashboardScreenProps {
  onSelectInvestigation: (id: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenNewCase: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onSelectInvestigation,
  onNavigateTab,
  onOpenNewCase,
}) => {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [cases, setCases] = useState<Investigation[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [stats, invs] = await Promise.all([
        mobileApi.getOverview().catch(() => null),
        mobileApi.listInvestigations().catch(() => []),
      ]);
      if (stats) setOverview(stats);
      if (invs) setCases(invs.slice(0, 4));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Banner Card */}
        <View style={styles.banner}>
          <Text style={styles.bannerBadge}>CYBER DAWN MOBILE INTELLIGENCE</Text>
          <Text style={styles.bannerTitle}>Autonomous Multi-Agent Investigation</Text>
          <Text style={styles.bannerDesc}>
            Continuous orchestration of 6 AI agents, cryptographic evidence hashes, and human governance.
          </Text>
          <View style={styles.bannerActionRow}>
            <TouchableOpacity
              style={styles.bannerButtonPrimary}
              activeOpacity={0.8}
              onPress={onOpenNewCase}
            >
              <Text style={styles.bannerButtonPrimaryText}>+ New Case Wizard</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bannerButtonSecondary}
              activeOpacity={0.8}
              onPress={() => onNavigateTab('agents')}
            >
              <Text style={styles.bannerButtonSecondaryText}>Launch Swarm</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Metrics Grid */}
        <Text style={styles.sectionHeader}>INVESTIGATION METRICS</Text>
        <View style={styles.metricGrid}>
          <MetricCard
            title="Total Cases"
            value={overview?.total_investigations || 4}
            subtitle={`${overview?.active_investigations || 2} Active`}
            onPress={() => onNavigateTab('cases')}
          />
          <MetricCard
            title="Evidence Vault"
            value={overview?.total_evidence_files || 1}
            subtitle="SHA-256 Verified"
            onPress={() => onNavigateTab('vault')}
          />
        </View>
        <View style={styles.metricGrid}>
          <MetricCard
            title="High / Critical"
            value={overview?.high_risk_investigations || 3}
            subtitle="Risk Alerts"
            onPress={() => onNavigateTab('risk')}
          />
          <MetricCard
            title="Approvals"
            value={overview?.pending_approvals || 1}
            subtitle="Pending Gate"
            onPress={() => onNavigateTab('approvals')}
          />
        </View>

        {/* Recent Cases */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeader}>RECENT CASES</Text>
          <TouchableOpacity onPress={() => onNavigateTab('cases')}>
            <Text style={styles.seeAllText}>VIEW ALL</Text>
          </TouchableOpacity>
        </View>

        {cases.map((inv) => (
          <TouchableOpacity
            key={inv.investigation_id}
            activeOpacity={0.7}
            style={styles.caseCard}
            onPress={() => onSelectInvestigation(inv.investigation_id)}
          >
            <View style={styles.caseCardHeader}>
              <Text style={styles.caseId}>{inv.investigation_id}</Text>
              <View style={styles.badgeRow}>
                <PriorityBadge priority={inv.priority} />
                <View style={{ width: 6 }} />
                <StatusBadge status={inv.status} />
              </View>
            </View>
            <Text style={styles.caseTitle}>{inv.title}</Text>
            <Text style={styles.caseDesc} numberOfLines={2}>
              {inv.description}
            </Text>
            <View style={styles.caseFooter}>
              <Text style={styles.caseCategory}>
                {inv.category.toUpperCase()} • {inv.assigned_investigator || 'Unassigned'}
              </Text>
              <Text style={styles.caseDemoTag}>SYNTHETIC DEMO</Text>
            </View>
          </TouchableOpacity>
        ))}

        {/* Live Telemetry Feed */}
        <Text style={[styles.sectionHeader, { marginTop: 16 }]}>FORENSIC TELEMETRY FEED</Text>
        {(overview?.recent_alerts || [
          { id: '1', severity: 'critical', message: 'Egress anomaly: 48MB staged to 198.51.100.42', time: '12m ago' },
          { id: '2', severity: 'high', message: 'Credential stuffing attack on svc_backup_admin', time: '24m ago' },
          { id: '3', severity: 'warning', message: 'SHA-256 verified: auth_audit_202611.log', time: '1h ago' }
        ]).map((item, i) => (
          <View key={i} style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <Text style={[styles.alertSeverity, {
                color: item.severity === 'critical' ? Colors.error : item.severity === 'high' ? Colors.warning : Colors.primary
              }]}>
                {item.severity.toUpperCase()} ALERT
              </Text>
              <Text style={styles.alertTime}>{item.time}</Text>
            </View>
            <Text style={styles.alertMessage}>{item.message}</Text>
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
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  banner: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  bannerBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  bannerDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  bannerActionRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  bannerButtonPrimary: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
  },
  bannerButtonPrimaryText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
  bannerButtonSecondary: {
    backgroundColor: Colors.aiLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  bannerButtonSecondaryText: {
    color: Colors.ai,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  seeAllText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  metricGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  caseCard: {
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
  caseCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  caseId: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  caseTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  caseDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 8,
  },
  caseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    paddingTop: 6,
  },
  caseCategory: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  caseDemoTag: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.textMuted,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  alertCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  alertSeverity: {
    fontSize: 9,
    fontWeight: '800',
  },
  alertTime: {
    fontSize: 9,
    color: Colors.textMuted,
  },
  alertMessage: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
});
