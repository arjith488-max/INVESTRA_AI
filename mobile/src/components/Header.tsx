import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../theme/colors';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  activeCaseId?: string;
  onOpenCasePicker?: () => void;
  tamperVerified?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title = 'INVESTRA AI',
  subtitle = 'CYBER DAWN • PANIMALAR',
  activeCaseId,
  onOpenCasePicker,
  tamperVerified = true,
}) => {
  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <View style={styles.brandIcon}>
            <Text style={styles.brandIconText}>IA</Text>
          </View>
          <View>
            <Text style={styles.brandTitle}>
              INVESTRA <Text style={styles.brandTitleAccent}>AI</Text>
            </Text>
            <Text style={styles.brandSubtitle}>{subtitle}</Text>
          </View>
        </View>

        <View style={styles.integrityBadge}>
          <View style={[styles.integrityDot, { backgroundColor: tamperVerified ? Colors.success : Colors.error }]} />
          <Text style={styles.integrityText}>
            {tamperVerified ? 'SHA-256 LEDGER OK' : 'TAMPER ALERT'}
          </Text>
        </View>
      </View>

      {activeCaseId && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onOpenCasePicker}
          style={styles.casePicker}
        >
          <Text style={styles.casePickerLabel}>ACTIVE CASE:</Text>
          <Text style={styles.casePickerValue}>{activeCaseId}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.card,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  brandIconText: {
    color: Colors.textInverted,
    fontWeight: '800',
    fontSize: 12,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  brandTitleAccent: {
    color: Colors.primary,
  },
  brandSubtitle: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginTop: 1,
  },
  integrityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  integrityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  integrityText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.success,
  },
  casePicker: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  casePickerLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
    marginRight: 6,
  },
  casePickerValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
});
