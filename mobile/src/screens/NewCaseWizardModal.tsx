import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, ScrollView,
  TextInput, TouchableOpacity
} from 'react-native';
import { Colors } from '../theme/colors';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';

interface NewCaseWizardModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (caseId: string) => void;
}

export const NewCaseWizardModal: React.FC<NewCaseWizardModalProps> = ({
  visible,
  onClose,
  onCreated,
}) => {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'cybersecurity' | 'general'>('cybersecurity');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('high');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [targetIndicator, setTargetIndicator] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleNext = () => {
    if (step === 1 && !title.trim()) {
      showAlert('Required', 'Please enter a case title.');
      return;
    }
    if (step < 6) {
      setStep(step + 1);
    } else {
      handleFinalSubmit();
    }
  };

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      const indicators = targetIndicator.trim() ? [{ type: 'Observable', value: targetIndicator.trim() }] : [];
      const res = await mobileApi.createInvestigation({
        title,
        category,
        priority,
        description: description || 'Automated multi-agent investigation scope.',
        objective: objective || 'Determine intrusion path and identify lateral movement.',
        indicators,
      });
      showAlert('Success', `Case ${res.investigation_id} created successfully.`);
      onCreated(res.investigation_id);
      onClose();
      // Reset
      setStep(1);
      setTitle('');
      setDescription('');
    } catch (err: any) {
      showAlert('Creation Failed', err.message || 'Error creating case.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.stepIndicator}>STEP {step} OF 6</Text>
              <Text style={styles.modalTitle}>
                {step === 1 && 'Case Scope & Title'}
                {step === 2 && 'Category & Priority'}
                {step === 3 && 'Investigation Objective'}
                {step === 4 && 'Target Indicators (IOCs)'}
                {step === 5 && 'Agent Swarm Assignment'}
                {step === 6 && 'Governance & Review'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Form Step Body */}
          <ScrollView contentContainerStyle={styles.body}>
            {step === 1 && (
              <View>
                <Text style={styles.label}>CASE TITLE</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Operation Sovereign Trace"
                  placeholderTextColor={Colors.textMuted}
                />
                <Text style={styles.label}>PRELIMINARY HYPOTHESIS</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                  placeholder="Describe initial breach indicators or anomaly symptoms..."
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            )}

            {step === 2 && (
              <View>
                <Text style={styles.label}>INVESTIGATION CATEGORY</Text>
                <View style={styles.pillRow}>
                  <TouchableOpacity
                    style={[styles.choicePill, category === 'cybersecurity' && styles.choiceActive]}
                    onPress={() => setCategory('cybersecurity')}
                  >
                    <Text style={[styles.choiceText, category === 'cybersecurity' && styles.choiceTextActive]}>
                      Cybersecurity
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.choicePill, category === 'general' && styles.choiceActive]}
                    onPress={() => setCategory('general')}
                  >
                    <Text style={[styles.choiceText, category === 'general' && styles.choiceTextActive]}>
                      General Investigation
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { marginTop: 14 }]}>PRIORITY CLASSIFICATION</Text>
                <View style={styles.pillRow}>
                  {(['critical', 'high', 'medium', 'low'] as const).map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.choicePill, priority === p && styles.choiceActive]}
                      onPress={() => setPriority(p)}
                    >
                      <Text style={[styles.choiceText, priority === p && styles.choiceTextActive]}>
                        {p.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {step === 3 && (
              <View>
                <Text style={styles.label}>CORE INVESTIGATION OBJECTIVE</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={objective}
                  onChangeText={setObjective}
                  multiline
                  numberOfLines={5}
                  placeholder="Define specific questions the multi-agent swarm must answer..."
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            )}

            {step === 4 && (
              <View>
                <Text style={styles.label}>PRIMARY TARGET INDICATOR (IP, HASH, DOMAIN)</Text>
                <TextInput
                  style={styles.input}
                  value={targetIndicator}
                  onChangeText={setTargetIndicator}
                  placeholder="e.g. 198.51.100.42 or malware SHA-256 hash"
                  placeholderTextColor={Colors.textMuted}
                />
                <Text style={styles.hintText}>
                  Additional evidence files can be uploaded directly in the Evidence Vault once created.
                </Text>
              </View>
            )}

            {step === 5 && (
              <View>
                <Text style={styles.label}>DEFAULT 6-AGENT CONFIGURATION</Text>
                <Text style={styles.bodyText}>
                  • Supervisor Agent (Task decomposition & planning)
                </Text>
                <Text style={styles.bodyText}>
                  • Data Analysis Agent (Entity & timestamp extraction)
                </Text>
                <Text style={styles.bodyText}>
                  • Threat Detection Agent (Attack pattern discovery)
                </Text>
                <Text style={styles.bodyText}>
                  • Evidence Correlation Agent (Topological link mapping)
                </Text>
                <Text style={styles.bodyText}>
                  • Risk Analysis Agent (Severity index calculation)
                </Text>
                <Text style={styles.bodyText}>
                  • Report Generation Agent (14-section formal report)
                </Text>
              </View>
            )}

            {step === 6 && (
              <View>
                <Text style={styles.label}>GOVERNANCE BOUNDARIES & HUMAN APPROVAL</Text>
                <View style={styles.govBox}>
                  <Text style={styles.govTitle}>Mandatory Human-in-the-Loop Gate</Text>
                  <Text style={styles.govDesc}>
                    Any destructive or sensitive active telemetry requests by agents require explicit sign-off in the Human Approval Center.
                  </Text>
                </View>
                <View style={[styles.govBox, { marginTop: 8 }]}>
                  <Text style={styles.govTitle}>Cryptographic Chain of Custody</Text>
                  <Text style={styles.govDesc}>
                    All case creations and findings are SHA-256 chained in the immutable audit ledger.
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer Controls */}
          <View style={styles.footer}>
            {step > 1 ? (
              <TouchableOpacity
                style={styles.backStepBtn}
                onPress={() => setStep(step - 1)}
              >
                <Text style={styles.backStepText}>Back</Text>
              </TouchableOpacity>
            ) : <View />}

            <TouchableOpacity
              style={styles.nextStepBtn}
              activeOpacity={0.8}
              onPress={handleNext}
              disabled={submitting}
            >
              <Text style={styles.nextStepText}>
                {step === 6 ? (submitting ? 'Creating Case...' : 'Confirm & Create Case') : 'Next Step ›'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  stepIndicator: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  body: {
    padding: 16,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  textArea: {
    height: 90,
    textAlignVertical: 'top',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  choicePill: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  choiceActive: {
    backgroundColor: Colors.primary,
  },
  choiceText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  choiceTextActive: {
    color: Colors.textInverted,
  },
  hintText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  bodyText: {
    fontSize: 12,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  govBox: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 10,
  },
  govTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  govDesc: {
    fontSize: 10,
    color: Colors.textSecondary,
    lineHeight: 15,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  backStepBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  backStepText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  nextStepBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  nextStepText: {
    color: Colors.textInverted,
    fontSize: 12,
    fontWeight: '700',
  },
});
