import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const getColors = () => {
    switch (status.toLowerCase()) {
      case 'active':
        return { bg: Colors.primaryLight, text: Colors.primary };
      case 'under_review':
        return { bg: Colors.aiLight, text: Colors.ai };
      case 'pending_approval':
        return { bg: Colors.warningLight, text: Colors.warning };
      case 'completed':
      case 'verified':
        return { bg: Colors.successLight, text: Colors.success };
      case 'mismatch':
        return { bg: Colors.errorLight, text: Colors.error };
      default:
        return { bg: Colors.surfaceMuted, text: Colors.textSecondary };
    }
  };

  const c = getColors();

  return (
    <View style={[styles.badgeContainer, { backgroundColor: c.bg }]}>
      <View style={[styles.dot, { backgroundColor: c.text }]} />
      <Text style={[styles.badgeText, { color: c.text }]}>
        {status.replace(/_/g, ' ').toUpperCase()}
      </Text>
    </View>
  );
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
  const getColors = () => {
    switch (priority.toLowerCase()) {
      case 'critical':
        return { bg: Colors.errorLight, text: Colors.error };
      case 'high':
        return { bg: Colors.warningLight, text: Colors.warning };
      case 'medium':
        return { bg: Colors.primaryLight, text: Colors.primary };
      default:
        return { bg: Colors.surfaceMuted, text: Colors.textSecondary };
    }
  };

  const c = getColors();

  return (
    <View style={[styles.badgeContainer, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.text }]}>
        {priority.toUpperCase()}
      </Text>
    </View>
  );
};

export const ProvenanceBadge: React.FC<{ isVerified: boolean }> = ({ isVerified }) => {
  return (
    <View
      style={[
        styles.badgeContainer,
        { backgroundColor: isVerified ? Colors.successLight : Colors.aiLight },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: isVerified ? Colors.success : Colors.ai },
        ]}
      >
        {isVerified ? 'VERIFIED FORENSIC FACT' : 'AI-SUGGESTED LINK'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 5,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
