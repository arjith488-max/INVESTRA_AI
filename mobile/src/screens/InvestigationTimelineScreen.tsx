import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, TextInput, Platform
} from 'react-native';
import { Colors } from '../theme/colors';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { TimelineEvent, TimelineResponse } from '../types';

interface InvestigationTimelineScreenProps {
  activeCaseId: string;
  onBack?: () => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; icon: string }> = {
  authentication: { bg: '#EFF6FF', text: '#2563EB', icon: '🔑' },
  network: { bg: '#F5F3FF', text: '#7C3AED', icon: '🌐' },
  file_system: { bg: '#FEF3C7', text: '#D97706', icon: '📁' },
  c2_communication: { bg: '#FEF2F2', text: '#DC2626', icon: '📡' },
  audit: { bg: '#ECFDF5', text: '#16A34A', icon: '🛡️' },
  anomaly: { bg: '#FFF1F2', text: '#E11D48', icon: '⚠️' },
  default: { bg: '#F1F5F9', text: '#475467', icon: '⏱' },
};

export const InvestigationTimelineScreen: React.FC<InvestigationTimelineScreenProps> = ({
  activeCaseId,
  onBack,
}) => {
  const [timelineData, setTimelineData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [reconstructing, setReconstructing] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const loadTimeline = async () => {
    try {
      setLoading(true);
      const res = await mobileApi.getTimeline(activeCaseId, categoryFilter, verifiedOnly);
      setTimelineData(res);
    } catch (err: any) {
      showAlert('Timeline Error', err.message || 'Could not load investigation timeline.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTimeline();
  }, [activeCaseId, categoryFilter, verifiedOnly]);

  const handleReconstruct = async () => {
    try {
      setReconstructing(true);
      const res = await mobileApi.reconstructTimeline(activeCaseId);
      showAlert(
        'Reconstruction Complete',
        `Extracted ${res.events_count} chronological events (${res.verified_events_count} verified facts, ${res.inferred_events_count} AI inferences).`
      );
      await loadTimeline();
    } catch (err: any) {
      showAlert('Reconstruction Failed', err.message || 'Error reconstructing timeline.');
    } finally {
      setReconstructing(false);
    }
  };

  const filteredEvents = (timelineData?.events || []).filter((e) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.description.toLowerCase().includes(q) ||
      e.original_timestamp.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q) ||
      (e.source_evidence_id && e.source_evidence_id.toLowerCase().includes(q))
    );
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backBtn}>
              <Text style={styles.backBtnText}>‹ Back</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Incident Event Reconstruction</Text>
            <Text style={styles.headerSubtitle}>Case: {activeCaseId} • Chronological Telemetry</Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={loadTimeline}
            disabled={loading}
          >
            <Text style={styles.refreshBtnText}>↻</Text>
          </TouchableOpacity>
        </View>

        {/* Counter Summary */}
        {timelineData && (
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{timelineData.total_events}</Text>
              <Text style={styles.statLbl}>Total Events</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: Colors.primary }]}>
                {timelineData.verified_events_count}
              </Text>
              <Text style={styles.statLbl}>Verified Facts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: Colors.accent }]}>
                {timelineData.inferred_events_count}
              </Text>
              <Text style={styles.statLbl}>AI Inferred</Text>
            </View>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search timeline events, IPs, tokens..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {/* Category Pills */}
        <Text style={styles.filterHeading}>EVENT CATEGORY:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow}>
          {['ALL', 'AUTHENTICATION', 'NETWORK', 'FILE_SYSTEM', 'C2_COMMUNICATION', 'AUDIT', 'ANOMALY'].map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.pill, categoryFilter === cat && styles.pillActive]}
              onPress={() => setCategoryFilter(cat)}
            >
              <Text style={[styles.pillText, categoryFilter === cat && styles.pillTextActive]}>
                {cat.replace(/_/g, ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Verification Toggle */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, !verifiedOnly && styles.toggleBtnActive]}
            onPress={() => setVerifiedOnly(false)}
          >
            <Text style={[styles.toggleText, !verifiedOnly && styles.toggleTextActive]}>
              All Events ({timelineData?.total_events || 0})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, verifiedOnly && styles.toggleBtnActive]}
            onPress={() => setVerifiedOnly(true)}
          >
            <Text style={[styles.toggleText, verifiedOnly && styles.toggleTextActive]}>
              ● Verified Facts Only ({timelineData?.verified_events_count || 0})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Timeline Stream */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.centerLoadingText}>Reconstructing chronological events...</Text>
          </View>
        ) : filteredEvents.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyTitle}>No Events Found</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery
                ? 'No events match your search term.'
                : 'Extract events from uploaded evidence files using the button below.'}
            </Text>
          </View>
        ) : (
          <View style={styles.streamContainer}>
            {filteredEvents.map((evt, idx) => {
              const catConfig = CATEGORY_COLORS[evt.category.toLowerCase()] || CATEGORY_COLORS.default;
              return (
                <View key={evt.event_id || idx} style={styles.eventItem}>
                  {/* Timeline connecting line */}
                  <View style={styles.leftLineCol}>
                    <View style={[styles.markerCircle, { backgroundColor: catConfig.text }]}>
                      <Text style={styles.markerIcon}>{catConfig.icon}</Text>
                    </View>
                    {idx < filteredEvents.length - 1 && <View style={styles.verticalTrack} />}
                  </View>

                  {/* Card Content */}
                  <View style={styles.eventCard}>
                    <View style={styles.eventCardHeader}>
                      <Text style={styles.timestampText}>{evt.original_timestamp}</Text>
                      <View style={[styles.badge, evt.is_verified ? styles.badgeVerified : styles.badgeInferred]}>
                        <Text style={styles.badgeText}>
                          {evt.is_verified ? 'VERIFIED FACT' : 'AI INFERRED'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.eventDescription}>{evt.description}</Text>

                    <View style={styles.eventCardFooter}>
                      <View style={[styles.categoryTag, { backgroundColor: catConfig.bg }]}>
                        <Text style={[styles.categoryTagText, { color: catConfig.text }]}>
                          {evt.category.replace(/_/g, ' ').toUpperCase()}
                        </Text>
                      </View>

                      {evt.source_evidence_id && (
                        <View style={styles.sourcePill}>
                          <Text style={styles.sourceText}>
                            📄 {evt.source_evidence_id} {evt.source_location ? `• ${evt.source_location}` : ''}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Action Button */}
        <TouchableOpacity
          style={[styles.actionBtn, reconstructing && { opacity: 0.7 }]}
          activeOpacity={0.8}
          onPress={handleReconstruct}
          disabled={reconstructing}
        >
          {reconstructing ? (
            <ActivityIndicator color={Colors.textInverted} size="small" />
          ) : (
            <Text style={styles.actionBtnText}>⚡ Reconstruct Timeline from Evidence</Text>
          )}
        </TouchableOpacity>
        <Text style={styles.actionNote}>
          Scans all evidence records, decodes timestamps, normalizes to UTC, and sequences incident progression.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.card,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    marginRight: 10,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  backBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtnText: {
    fontSize: 18,
    color: Colors.primary,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statCol: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  statLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.border,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  searchInput: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  filterHeading: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  pillRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  pillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: Colors.textInverted,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  toggleBtnActive: {
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  toggleTextActive: {
    color: Colors.primary,
  },
  centerBox: {
    height: 240,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  centerLoadingText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
    fontWeight: '600',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  streamContainer: {
    marginBottom: 16,
  },
  eventItem: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  leftLineCol: {
    width: 32,
    alignItems: 'center',
  },
  markerCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  markerIcon: {
    fontSize: 11,
  },
  verticalTrack: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.border,
    marginTop: -2,
    marginBottom: -4,
  },
  eventCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginLeft: 8,
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  timestampText: {
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '700',
    color: Colors.primary,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeVerified: {
    backgroundColor: '#ECFDF5',
  },
  badgeInferred: {
    backgroundColor: '#F5F3FF',
  },
  badgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  eventDescription: {
    fontSize: 12,
    color: Colors.textPrimary,
    lineHeight: 17,
    marginBottom: 8,
  },
  eventCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  categoryTagText: {
    fontSize: 8,
    fontWeight: '800',
  },
  sourcePill: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sourceText: {
    fontSize: 9,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: Colors.textSecondary,
  },
  actionBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  actionBtnText: {
    color: Colors.textInverted,
    fontSize: 13,
    fontWeight: '800',
  },
  actionNote: {
    fontSize: 10,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 14,
  },
});
