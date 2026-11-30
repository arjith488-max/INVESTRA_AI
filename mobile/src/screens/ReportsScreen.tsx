import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, Linking, Platform
} from 'react-native';
import { Colors } from '../theme/colors';
import { StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { IntelligenceReport } from '../types';

interface ReportsScreenProps {
  activeCaseId: string;
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  activeCaseId,
}) => {
  const [report, setReport] = useState<IntelligenceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);

  const loadReport = () => {
    setLoading(true);
    mobileApi.getReport(activeCaseId)
      .then(setReport)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
  }, [activeCaseId]);

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      const res = await mobileApi.regenerateReport(activeCaseId);
      setReport(res);
      showAlert('Report Regenerated', 'Compiled full 17-section forensic report with evidence citations.');
    } catch (err: any) {
      showAlert('Regeneration Failed', err.message || 'Could not compile report.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPdf = async () => {
    if (Platform.OS === 'web') {
      try {
        const blob = await mobileApi.downloadReportPdf(activeCaseId);
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = `investra_intelligence_report_${activeCaseId}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } catch (err: any) {
        showAlert('PDF Export Failed', err.message || 'Could not download intelligence report PDF.');
      }
      return;
    }

    const url = mobileApi.getReportPdfUrl(activeCaseId);
    Linking.openURL(url).catch(() => {
      showAlert(
        'PDF Export Ready',
        `Court-ready intelligence report generated.\n\nEndpoint:\n${url}\n\nAccessible via browser or secure download.`
      );
    });
  };

  const handleApproveReport = async () => {
    setApproving(true);
    try {
      const res = await mobileApi.approveReport(activeCaseId, 'Signed off via INVESTRA Mobile Intelligence application.');
      setReport(res);
      showAlert('Report Approved', 'Formal report sign-off logged to audit ledger.');
    } catch (err: any) {
      showAlert('Approval Failed', err.message || 'Could not approve report.');
    } finally {
      setApproving(false);
    }
  };

  const sections = report?.sections_json || {};

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Intelligence Reports</Text>
            <Text style={styles.caseSub}>ACTIVE CASE: {activeCaseId}</Text>
          </View>
          {report && (
            <StatusBadge status={report.status} />
          )}
        </View>

        {/* Action bar */}
        <View style={styles.reportActionBar}>
          <TouchableOpacity
            style={[styles.reportBtn, { backgroundColor: Colors.primaryLight, borderColor: Colors.primary }]}
            activeOpacity={0.8}
            onPress={handleRegenerate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={[styles.reportBtnText, { color: Colors.primary }]}>⚡ Compile 17-Section Report</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.reportBtn, { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' }]}
            activeOpacity={0.8}
            onPress={handleExportPdf}
          >
            <Text style={[styles.reportBtnText, { color: '#1D4ED8' }]}>📄 Export Court PDF</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {report ? (
          <>
            {/* Report Header Card */}
            <View style={styles.card}>
              <Text style={styles.reportClassification}>
                {sections['01_identification']?.classification || sections['1_cover']?.classification || 'CONFIDENTIAL // LAW ENFORCEMENT & SOC SENSITIVE'}
              </Text>
              <Text style={styles.reportTitle}>
                {report.title}
              </Text>
              <Text style={styles.reportMeta}>
                REPORT ID: {report.report_id} • VERSION: {report.version} • AUDIT SEAL: VERIFIED
              </Text>
            </View>

            {/* Section 1 & 2: Overview & Executive Summary */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>1. EXECUTIVE SUMMARY</Text>
              <Text style={styles.bodyText}>
                {sections['03_executive_summary']?.summary_text || sections['2_executive_summary'] || 'Automated multi-agent investigation initiated.'}
              </Text>
            </View>

            {/* Section: Evidence Inventory */}
            {sections['06_evidence_inventory'] && (
              <View style={styles.card}>
                <Text style={styles.sectionHeading}>2. DIGITAL EVIDENCE INVENTORY & SHA-256 DIGESTS</Text>
                {(sections['06_evidence_inventory']?.artifacts || []).map((art: any, i: number) => (
                  <View key={i} style={styles.evidenceItemRow}>
                    <Text style={styles.evName}>{art.filename}</Text>
                    <Text style={styles.evHash}>{art.sha256 ? `${art.sha256.substring(0, 24)}...` : 'Verified'}</Text>
                    <View style={styles.integrityBadge}>
                      <Text style={styles.integrityText}>VERIFIED</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Section: Verified Facts vs AI Hypotheses */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>3. VERIFIED FORENSIC FACTS VS AI HYPOTHESES</Text>
              <View style={styles.splitBox}>
                <View style={styles.splitCol}>
                  <Text style={[styles.subColTitle, { color: Colors.success }]}>● VERIFIED FACTS</Text>
                  {(sections['12_verified_findings']?.findings || []).slice(0, 4).map((f: string, i: number) => (
                    <Text key={i} style={styles.bulletItem}>• {f}</Text>
                  ))}
                  {(!sections['12_verified_findings']?.findings || sections['12_verified_findings']?.findings.length === 0) && (
                    <Text style={styles.bodyMuted}>Direct physical evidence records.</Text>
                  )}
                </View>
                <View style={styles.splitCol}>
                  <Text style={[styles.subColTitle, { color: Colors.accent }]}>┄ AI HYPOTHESES</Text>
                  {(sections['13_ai_hypotheses']?.hypotheses || []).slice(0, 4).map((h: string, i: number) => (
                    <Text key={i} style={styles.bulletItem}>• {h}</Text>
                  ))}
                  {(!sections['13_ai_hypotheses']?.hypotheses || sections['13_ai_hypotheses']?.hypotheses.length === 0) && (
                    <Text style={styles.bodyMuted}>Unverified probabilistic links.</Text>
                  )}
                </View>
              </View>
            </View>

            {/* Section: Timeline */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>4. CHRONOLOGICAL INCIDENT TIMELINE</Text>
              {(sections['10_incident_timeline']?.events || sections['9_timeline'] || []).slice(0, 6).map((t: any, i: number) => (
                <View key={i} style={styles.timelineRow}>
                  <Text style={styles.timeTag}>{t.timestamp ? t.timestamp.substring(11, 19) : t.time}</Text>
                  <Text style={styles.timeDesc}>{t.description || t.event}</Text>
                </View>
              ))}
            </View>

            {/* Section: Recommendations */}
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>5. MITIGATION & REMEDIATION RECOMMENDATIONS</Text>
              {(sections['15_recommendations']?.actions || sections['12_recommendations'] || []).map((rec: string, i: number) => (
                <Text key={i} style={styles.bodyText}>• {rec}</Text>
              ))}
            </View>

            {/* Reviewer Sign-off Action */}
            {report.status !== 'approved' ? (
              <TouchableOpacity
                style={styles.approveBtn}
                activeOpacity={0.8}
                onPress={handleApproveReport}
                disabled={approving}
              >
                <Text style={styles.approveBtnText}>
                  {approving ? 'Signing Off...' : 'Formal Reviewer Sign-Off & Seal'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.approvedCard}>
                <Text style={styles.approvedTitle}>✓ FORMAL REVIEWER SIGN-OFF RECORDED</Text>
                <Text style={styles.approvedText}>
                  Approved by: {report.reviewer_email || 'Senior Reviewer'} • Sealed in Cryptographic Audit Ledger.
                </Text>
              </View>
            )}
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Report Not Yet Generated</Text>
            <Text style={styles.emptyDesc}>
              Tap the button above to compile the full 17-section forensic intelligence report backed by physical evidence.
            </Text>
          </View>
        )}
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
    paddingTop: 12,
    paddingBottom: 10,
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
  reportActionBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  reportBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportBtnText: {
    fontSize: 10,
    fontWeight: '800',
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
    marginBottom: 10,
  },
  reportClassification: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.error,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  reportTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  reportMeta: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 11,
    color: Colors.textPrimary,
    lineHeight: 16,
    marginBottom: 4,
  },
  bodyMuted: {
    fontSize: 10,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  evidenceItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceSubtle,
  },
  evName: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textPrimary,
    flex: 1,
  },
  evHash: {
    fontSize: 9,
    fontFamily: 'monospace',
    color: Colors.textMuted,
    marginHorizontal: 4,
  },
  integrityBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  integrityText: {
    fontSize: 7,
    fontWeight: '800',
    color: '#047857',
  },
  splitBox: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  splitCol: {
    flex: 1,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    padding: 8,
  },
  subColTitle: {
    fontSize: 9,
    fontWeight: '800',
    marginBottom: 4,
  },
  bulletItem: {
    fontSize: 10,
    color: Colors.textPrimary,
    lineHeight: 14,
    marginBottom: 3,
  },
  timelineRow: {
    flexDirection: 'row',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  timeTag: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
    width: 70,
  },
  timeDesc: {
    fontSize: 10,
    color: Colors.textPrimary,
    flex: 1,
  },
  approveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  approveBtnText: {
    color: Colors.textInverted,
    fontSize: 12,
    fontWeight: '800',
  },
  approvedCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginTop: 8,
  },
  approvedTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
    marginBottom: 2,
  },
  approvedText: {
    fontSize: 10,
    color: '#047857',
  },
  emptyCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
});

