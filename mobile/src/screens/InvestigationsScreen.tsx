import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, SafeAreaView, RefreshControl
} from 'react-native';
import { Colors } from '../theme/colors';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { Investigation } from '../types';

interface InvestigationsScreenProps {
  onSelectCase: (caseId: string) => void;
  onOpenWizard: () => void;
}

export const InvestigationsScreen: React.FC<InvestigationsScreenProps> = ({
  onSelectCase,
  onOpenWizard,
}) => {
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const loadCases = async () => {
    try {
      const data = await mobileApi.listInvestigations({
        status: statusFilter === 'all' ? undefined : statusFilter,
        search: search.trim() || undefined,
      });
      setInvestigations(data);
    } catch {
      // fallback
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, [statusFilter, search]);

  const onRefresh = () => {
    setRefreshing(true);
    loadCases();
  };

  const filterTabs = ['all', 'active', 'under_review', 'completed'];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerArea}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Investigation Cases</Text>
          <TouchableOpacity
            style={styles.addButton}
            activeOpacity={0.8}
            onPress={onOpenWizard}
          >
            <Text style={styles.addButtonText}>+ New Case</Text>
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by case title, ID, or hypothesis..."
          placeholderTextColor={Colors.textMuted}
        />

        {/* Filter Pills */}
        <View style={styles.pillRow}>
          {filterTabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setStatusFilter(tab)}
              style={[
                styles.pill,
                statusFilter === tab && styles.pillActive,
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  statusFilter === tab && styles.pillTextActive,
                ]}
              >
                {tab.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={investigations}
        keyExtractor={(item) => item.investigation_id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.caseCard}
            onPress={() => onSelectCase(item.investigation_id)}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardId}>{item.investigation_id}</Text>
              <View style={styles.badgeRow}>
                <PriorityBadge priority={item.priority} />
                <View style={{ width: 6 }} />
                <StatusBadge status={item.status} />
              </View>
            </View>

            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {item.description}
            </Text>

            <View style={styles.cardFooter}>
              <Text style={styles.investigatorText}>
                {item.category.toUpperCase()} • {item.assigned_investigator || 'Unassigned'}
              </Text>
              <Text style={styles.demoLabel}>SYNTHETIC DEMO</Text>
            </View>
          </TouchableOpacity>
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
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  addButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addButtonText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
  searchInput: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  pillRow: {
    flexDirection: 'row',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.surfaceMuted,
    marginRight: 6,
  },
  pillActive: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: Colors.textInverted,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardId: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    paddingTop: 6,
  },
  investigatorText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  demoLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.textMuted,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
});
