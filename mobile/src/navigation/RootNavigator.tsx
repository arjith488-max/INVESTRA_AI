import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';

// Screens
import { DashboardScreen } from '../screens/DashboardScreen';
import { InvestigationsScreen } from '../screens/InvestigationsScreen';
import { CaseDetailScreen } from '../screens/CaseDetailScreen';
import { EvidenceVaultScreen } from '../screens/EvidenceVaultScreen';
import { AgentCommandScreen } from '../screens/AgentCommandScreen';
import { RiskAnalysisScreen } from '../screens/RiskAnalysisScreen';
import { ApprovalsScreen } from '../screens/ApprovalsScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { AuditLedgerScreen } from '../screens/AuditLedgerScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { EvidenceGraphScreen } from '../screens/EvidenceGraphScreen';
import { InvestigationTimelineScreen } from '../screens/InvestigationTimelineScreen';
import { InvestigationCopilotScreen } from '../screens/InvestigationCopilotScreen';
import { NewCaseWizardModal } from '../screens/NewCaseWizardModal';
import { User } from '../types';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

interface RootNavigatorProps {
  currentUser: User | null;
  onLogout: () => void;
}

export const RootNavigator: React.FC<RootNavigatorProps> = ({
  currentUser,
  onLogout,
}) => {
  const [activeCaseId, setActiveCaseId] = useState('INV-2026-001');
  const [wizardVisible, setWizardVisible] = useState(false);
  const [selectedCaseDetailId, setSelectedCaseDetailId] = useState<string | null>(null);
  const [graphViewCaseId, setGraphViewCaseId] = useState<string | null>(null);
  const [timelineViewCaseId, setTimelineViewCaseId] = useState<string | null>(null);
  const [copilotViewCaseId, setCopilotViewCaseId] = useState<string | null>(null);
  const [moreSubTab, setMoreSubTab] = useState<'risk' | 'graph' | 'timeline' | 'copilot' | 'approvals' | 'reports' | 'audit' | 'settings'>('risk');

  // Cases Screen or Case Detail Screen
  const renderCasesView = (navigation: any) => {
    if (graphViewCaseId) {
      return (
        <EvidenceGraphScreen
          activeCaseId={graphViewCaseId}
          onBack={() => setGraphViewCaseId(null)}
        />
      );
    }
    if (timelineViewCaseId) {
      return (
        <InvestigationTimelineScreen
          activeCaseId={timelineViewCaseId}
          onBack={() => setTimelineViewCaseId(null)}
        />
      );
    }
    if (copilotViewCaseId) {
      return (
        <InvestigationCopilotScreen
          activeCaseId={copilotViewCaseId}
          onBack={() => setCopilotViewCaseId(null)}
        />
      );
    }
    if (selectedCaseDetailId) {
      return (
        <CaseDetailScreen
          caseId={selectedCaseDetailId}
          onBack={() => setSelectedCaseDetailId(null)}
          onLaunchSwarm={(id) => {
            setActiveCaseId(id);
            setSelectedCaseDetailId(null);
            navigation.navigate('Swarm');
          }}
          onViewRisk={(id) => {
            setActiveCaseId(id);
            setMoreSubTab('risk');
            navigation.navigate('Intelligence');
          }}
          onViewReport={(id) => {
            setActiveCaseId(id);
            setMoreSubTab('reports');
            navigation.navigate('Intelligence');
          }}
          onViewGraph={(id) => {
            setActiveCaseId(id);
            setGraphViewCaseId(id);
          }}
          onViewTimeline={(id) => {
            setActiveCaseId(id);
            setTimelineViewCaseId(id);
          }}
          onViewCopilot={(id) => {
            setActiveCaseId(id);
            setCopilotViewCaseId(id);
          }}
        />
      );
    }
    return (
      <InvestigationsScreen
        onSelectCase={(id) => {
          setActiveCaseId(id);
          setSelectedCaseDetailId(id);
        }}
        onOpenWizard={() => setWizardVisible(true)}
      />
    );
  };

  // Intelligence & More Sub-Tabs
  const renderIntelligenceView = () => {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        {/* Sub-tab selection bar */}
        <View style={styles.subTabBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'risk' && styles.subTabActive]}
              onPress={() => setMoreSubTab('risk')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'risk' && styles.subTabTextActive]}>Risk</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'graph' && styles.subTabActive]}
              onPress={() => setMoreSubTab('graph')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'graph' && styles.subTabTextActive]}>Graph</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'timeline' && styles.subTabActive]}
              onPress={() => setMoreSubTab('timeline')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'timeline' && styles.subTabTextActive]}>Timeline</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'copilot' && styles.subTabActive]}
              onPress={() => setMoreSubTab('copilot')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'copilot' && styles.subTabTextActive]}>Copilot</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'approvals' && styles.subTabActive]}
              onPress={() => setMoreSubTab('approvals')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'approvals' && styles.subTabTextActive]}>Approvals</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'reports' && styles.subTabActive]}
              onPress={() => setMoreSubTab('reports')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'reports' && styles.subTabTextActive]}>Report</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'audit' && styles.subTabActive]}
              onPress={() => setMoreSubTab('audit')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'audit' && styles.subTabTextActive]}>Audit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, moreSubTab === 'settings' && styles.subTabActive]}
              onPress={() => setMoreSubTab('settings')}
            >
              <Text style={[styles.subTabText, moreSubTab === 'settings' && styles.subTabTextActive]}>Settings</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Selected View */}
        <View style={{ flex: 1 }}>
          {moreSubTab === 'risk' && <RiskAnalysisScreen activeCaseId={activeCaseId} />}
          {moreSubTab === 'graph' && <EvidenceGraphScreen activeCaseId={activeCaseId} />}
          {moreSubTab === 'timeline' && <InvestigationTimelineScreen activeCaseId={activeCaseId} />}
          {moreSubTab === 'copilot' && <InvestigationCopilotScreen activeCaseId={activeCaseId} />}
          {moreSubTab === 'approvals' && <ApprovalsScreen />}
          {moreSubTab === 'reports' && <ReportsScreen activeCaseId={activeCaseId} />}
          {moreSubTab === 'audit' && <AuditLedgerScreen />}
          {moreSubTab === 'settings' && <SettingsScreen currentUser={currentUser} onLogout={onLogout} />}
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarStyle: {
            backgroundColor: Colors.card,
            borderTopColor: Colors.border,
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '700',
          },
        }}
      >
        <Tab.Screen
          name="Dashboard"
          options={{
            tabBarLabel: 'Dashboard',
            tabBarIcon: ({ color }) => (
              <View style={[styles.tabIconPlaceholder, { backgroundColor: color }]} />
            ),
          }}
        >
          {(props) => (
            <DashboardScreen
              onSelectInvestigation={(id) => {
                setActiveCaseId(id);
                setSelectedCaseDetailId(id);
                props.navigation.navigate('Cases');
              }}
              onNavigateTab={(tab) => {
                if (tab === 'cases') props.navigation.navigate('Cases');
                if (tab === 'vault') props.navigation.navigate('Vault');
                if (tab === 'agents') props.navigation.navigate('Swarm');
                if (tab === 'risk') {
                  setMoreSubTab('risk');
                  props.navigation.navigate('Intelligence');
                }
                if (tab === 'approvals') {
                  setMoreSubTab('approvals');
                  props.navigation.navigate('Intelligence');
                }
              }}
              onOpenNewCase={() => setWizardVisible(true)}
            />
          )}
        </Tab.Screen>

        <Tab.Screen
          name="Cases"
          options={{
            tabBarLabel: 'Cases',
            tabBarIcon: ({ color }) => (
              <View style={[styles.tabIconPlaceholder, { backgroundColor: color }]} />
            ),
          }}
        >
          {({ navigation }) => renderCasesView(navigation)}
        </Tab.Screen>

        <Tab.Screen
          name="Vault"
          component={EvidenceVaultScreen}
          options={{
            tabBarLabel: 'Vault',
            tabBarIcon: ({ color }) => (
              <View style={[styles.tabIconPlaceholder, { backgroundColor: color }]} />
            ),
          }}
        />

        <Tab.Screen
          name="Swarm"
          options={{
            tabBarLabel: 'AI Swarm',
            tabBarIcon: ({ color }) => (
              <View style={[styles.tabIconPlaceholder, { backgroundColor: color }]} />
            ),
          }}
        >
          {() => <AgentCommandScreen activeCaseId={activeCaseId} />}
        </Tab.Screen>

        <Tab.Screen
          name="Intelligence"
          options={{
            tabBarLabel: 'Intelligence',
            tabBarIcon: ({ color }) => (
              <View style={[styles.tabIconPlaceholder, { backgroundColor: color }]} />
            ),
          }}
        >
          {() => renderIntelligenceView()}
        </Tab.Screen>
      </Tab.Navigator>

      {/* New Case Creation Wizard Modal */}
      <NewCaseWizardModal
        visible={wizardVisible}
        onClose={() => setWizardVisible(false)}
        onCreated={(newId) => {
          setActiveCaseId(newId);
          setSelectedCaseDetailId(newId);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  tabIconPlaceholder: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  subTab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  subTabActive: {
    borderBottomColor: Colors.primary,
  },
  subTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  subTabTextActive: {
    color: Colors.primary,
  },
});
