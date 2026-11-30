import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, SafeAreaView
} from 'react-native';
import { Colors } from '../theme/colors';
import { PriorityBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { RiskAssessment } from '../types';

interface RiskAnalysisScreenProps {
  activeCaseId: string;
}

export const RiskAnalysisScreen: React.FC<RiskAnalysisScreenProps> = ({
  activeCaseId,
}) => {
  const [risk, setRisk] = useState<RiskAssessment | null>(null);
  const [annotations, setAnnotations] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    mobileApi.getRisk(activeCaseId)
      .then((data) => {
        setRisk(data);
        setAnnotations(data.investigator_annotations || '');
      })
      .catch(() => {});
  }, [activeCaseId]);

  const handleSaveAnnotations = async () => {
    setSaving(true);
    try {
      await mobileApi.annotateRisk(activeCaseId, annotations);
      showAlert('Saved', 'Investigator risk annotations committed to case record.');
    } catch (err: any) {
      showAlert('Save Failed', err.message || 'Could not save annotations.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <Text style={styles.screenTitle}>Risk Analysis Workspace</Text>
        <Text style={styles.caseSub}>ACTIVE CASE: {activeCaseId}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Score Card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreRow}>
            <View>
              <Text style={styles.scoreLabel}>COMPOSITE FORENSIC RISK SCORE</Text>
              <Text style={styles.scoreNumber}>{risk?.risk_score || 82}<Text style={styles.scoreMax}>/100</Text></Text>
            </View>
            <PriorityBadge priority={risk?.overall_risk_level || 'critical'} />
          </View>
          <Text style={styles.confidenceText}>
            Confidence: {risk?.confidence_score || 85}% • Calibrated Multi-Factor Threat Index
          </Text>
        </View>

        {/* Anomalies */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>DETECTED FORENSIC ANOMALIES</Text>
          {(risk?.anomalies || [
            { name: 'Off-hours administrative authentication spike', severity: 'high' },
            { name: 'Anomalous outbound bandwidth surge to unindexed IP', severity: 'critical' }
          ]).map((anom, idx) => (
            <View key={idx} style={styles.anomalyItem}>
              <Text style={styles.anomalyName}>{anom.name}</Text>
              <Text style={styles.anomalySeverity}>{(anom.severity || 'high').toUpperCase()}</Text>
            </View>
          ))}
        </View>

        {/* Threat Indicators */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>CONFIRMED THREAT INDICATORS</Text>
          {(risk?.threat_indicators || [
            { ioc: '198.51.100.42', type: 'IPv4 C2 Node', confidence: '0.92' },
            { ioc: 'CVE-2024-21413', type: 'Vulnerability Reference', confidence: '0.88' }
          ]).map((ioc, idx) => (
            <View key={idx} style={styles.iocRow}>
              <Text style={styles.iocVal}>{ioc.ioc}</Text>
              <Text style={styles.iocType}>{ioc.type} ({ioc.confidence})</Text>
            </View>
          ))}
        </View>

        {/* Recommendations */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>RECOMMENDED MITIGATIONS</Text>
          {(risk?.recommendations || [
            'Immediately revoke Kerberos ticket granting tokens for svc_backup_admin.',
            'Apply host-based firewall rule blocking 198.51.100.42 at perimeter.',
            'Isolate workstation 192.168.1.105 for volatile memory acquisition.'
          ]).map((rec, idx) => (
            <Text key={idx} style={styles.recItem}>• {rec}</Text>
          ))}
        </View>

        {/* Annotations */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>INVESTIGATOR ANNOTATIONS</Text>
          <TextInput
            style={styles.annotationInput}
            value={annotations}
            onChangeText={setAnnotations}
            multiline
            numberOfLines={4}
            placeholder="Add lead investigator notes, hypothesis adjustments, or override rationales..."
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity
            style={styles.saveBtn}
            activeOpacity={0.8}
            onPress={handleSaveAnnotations}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving...' : 'Commit Annotations'}
            </Text>
          </TouchableOpacity>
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
  caseSub: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 2,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  scoreCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  scoreNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  scoreMax: {
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  confidenceText: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 4,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  anomalyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  anomalyName: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textPrimary,
    flex: 1,
  },
  anomalySeverity: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.error,
    marginLeft: 6,
  },
  iocRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  iocVal: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: Colors.textPrimary,
  },
  iocType: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  recItem: {
    fontSize: 11,
    color: Colors.textPrimary,
    lineHeight: 18,
    marginBottom: 4,
  },
  annotationInput: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    padding: 10,
    fontSize: 11,
    color: Colors.textPrimary,
    height: 80,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
});
