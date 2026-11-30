import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, useWindowDimensions, Platform
} from 'react-native';
import Svg, { Line, Circle, Text as SvgText, G, Rect } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { GraphResponse, GraphNode, GraphEdge } from '../types';

interface EvidenceGraphScreenProps {
  activeCaseId: string;
  onBack?: () => void;
}

// Color mapping for entity types
const ENTITY_TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  ip_address: { bg: '#EFF6FF', border: '#2563EB', text: '#1D4ED8' },
  domain: { bg: '#F5F3FF', border: '#7C3AED', text: '#6D28D9' },
  email: { bg: '#ECFDF5', border: '#10B981', text: '#047857' },
  account: { bg: '#FFFBEB', border: '#D97706', text: '#B45309' },
  file_hash: { bg: '#F1F5F9', border: '#64748B', text: '#334155' },
  artifact: { bg: '#EEF2FF', border: '#4F46E5', text: '#3730A3' },
  crypto_wallet: { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E' },
  cve: { bg: '#FEF2F2', border: '#EF4444', text: '#B91C1C' },
  default: { bg: '#F8FAFC', border: '#94A3B8', text: '#475569' },
};

export const EvidenceGraphScreen: React.FC<EvidenceGraphScreenProps> = ({
  activeCaseId,
  onBack,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const canvasWidth = Math.max(windowWidth - 32, 340);
  const canvasHeight = windowWidth >= 768 ? 480 : 380;

  const [graphData, setGraphData] = useState<GraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [correlating, setCorrelating] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<'ALL' | 'VERIFIED' | 'AI_SUGGESTED'>('ALL');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const loadGraph = async () => {
    try {
      setLoading(true);
      const data = await mobileApi.getGraph(activeCaseId);
      setGraphData(data);
    } catch (err: any) {
      showAlert('Graph Error', err.message || 'Could not load evidence graph.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, [activeCaseId]);

  const handleRunCorrelation = async () => {
    try {
      setCorrelating(true);
      const res = await mobileApi.runCorrelation(activeCaseId);
      showAlert(
        'Correlation Completed',
        `Evaluated ${res.entities_evaluated} entities.\nFound ${res.relationships_found} relationships (${res.verified_relationships} verified facts, ${res.hypothetical_relationships} AI hypotheses).`
      );
      await loadGraph();
    } catch (err: any) {
      showAlert('Correlation Failed', err.message || 'Error executing correlation engine.');
    } finally {
      setCorrelating(false);
    }
  };

  const handleToggleEdgeVerification = async (edge: GraphEdge) => {
    try {
      const res = await mobileApi.verifyEdge(activeCaseId, edge.id);
      showAlert(
        res.is_verified ? 'Forensic Fact Verified' : 'Marked as AI Hypothesis',
        res.is_verified
          ? 'Link promoted to Verified Forensic Fact backed by evidence.'
          : 'Link set to AI-suggested probabilistic relationship.'
      );
      await loadGraph();
      if (selectedEdge && selectedEdge.id === edge.id) {
        setSelectedEdge({ ...selectedEdge, is_verified: res.is_verified });
      }
    } catch (err: any) {
      showAlert('Verification Error', err.message || 'Could not update relationship status.');
    }
  };

  // Compute Layout coordinates for nodes
  const layoutNodes = useMemo(() => {
    if (!graphData || !graphData.nodes || graphData.nodes.length === 0) return [];

    let filtered = graphData.nodes;
    if (typeFilter !== 'ALL') {
      filtered = filtered.filter((n) => n.type.toLowerCase().includes(typeFilter.toLowerCase()));
    }
    if (verificationFilter === 'VERIFIED') {
      filtered = filtered.filter((n) => n.is_verified);
    } else if (verificationFilter === 'AI_SUGGESTED') {
      filtered = filtered.filter((n) => !n.is_verified);
    }

    const count = filtered.length;
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const baseRadius = Math.min(canvasWidth, canvasHeight) * 0.38;

    return filtered.map((node, index) => {
      if (count === 1) {
        return { ...node, x: centerX, y: centerY };
      }
      // Use a two-ring concentric layout for >16 nodes to reduce angular crowding
      const useTwoRings = count > 16;
      const isOuter = !useTwoRings || index % 2 === 0;
      const ringCount = useTwoRings ? Math.ceil(count / 2) : count;
      const ringIndex = useTwoRings ? Math.floor(index / 2) : index;
      const angleOffset = useTwoRings && !isOuter ? Math.PI / ringCount : 0;
      const angle = (2 * Math.PI * ringIndex) / ringCount - Math.PI / 2 + angleOffset;
      const r = useTwoRings
        ? baseRadius * (isOuter ? 1.05 : 0.62)
        : baseRadius * (0.85 + (index % 2) * 0.25);
      const x = centerX + r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);
      return { ...node, x, y };
    });
  }, [graphData, typeFilter, verificationFilter, canvasWidth, canvasHeight]);

  // Map nodes by id for fast coordinate lookup
  const nodePositionMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number; node: GraphNode }>();
    layoutNodes.forEach((n) => {
      if (n.x !== undefined && n.y !== undefined) {
        map.set(n.id, { x: n.x, y: n.y, node: n });
      }
    });
    return map;
  }, [layoutNodes]);

  // Filter edges connected to visible nodes
  const visibleEdges = useMemo(() => {
    if (!graphData || !graphData.edges) return [];
    return graphData.edges.filter((e) => {
      const hasSource = nodePositionMap.has(e.source);
      const hasTarget = nodePositionMap.has(e.target);
      if (!hasSource || !hasTarget) return false;

      if (verificationFilter === 'VERIFIED') {
        return e.is_verified;
      } else if (verificationFilter === 'AI_SUGGESTED') {
        return !e.is_verified;
      }
      return true;
    });
  }, [graphData, nodePositionMap, verificationFilter]);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <Text style={styles.backButtonText}>‹ Back</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Evidence Relationship Graph</Text>
            <Text style={styles.headerSubtitle}>Case: {activeCaseId} • Real-Time Correlation</Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={loadGraph}
            disabled={loading}
          >
            <Text style={styles.refreshBtnText}>↻</Text>
          </TouchableOpacity>
        </View>

        {/* Graph Summary Metrics */}
        {graphData && (
          <View style={styles.metricsBar}>
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{graphData.total_nodes}</Text>
              <Text style={styles.metricLbl}>Entities</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{graphData.total_edges}</Text>
              <Text style={styles.metricLbl}>Total Links</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: Colors.primary }]}>
                {graphData.verified_links_count}
              </Text>
              <Text style={styles.metricLbl}>Verified Facts</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: Colors.accent }]}>
                {graphData.ai_suggested_links_count}
              </Text>
              <Text style={styles.metricLbl}>AI Hypotheses</Text>
            </View>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Filter Pills */}
        <View style={styles.filterSection}>
          <Text style={styles.filterHeading}>ENTITY FILTER:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow}>
            {['ALL', 'IP', 'DOMAIN', 'ACCOUNT', 'HASH', 'EMAIL'].map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.pill, typeFilter === t && styles.pillActive]}
                onPress={() => {
                  setTypeFilter(t);
                  setSelectedNode(null);
                  setSelectedEdge(null);
                }}
              >
                <Text style={[styles.pillText, typeFilter === t && styles.pillTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[styles.filterHeading, { marginTop: 8 }]}>VERIFICATION FIDELITY:</Text>
          <View style={styles.verificationToggleRow}>
            <TouchableOpacity
              style={[
                styles.verToggleBtn,
                verificationFilter === 'ALL' && styles.verToggleBtnActive,
              ]}
              onPress={() => setVerificationFilter('ALL')}
            >
              <Text style={[styles.verToggleText, verificationFilter === 'ALL' && styles.verToggleTextActive]}>
                All Links
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.verToggleBtn,
                verificationFilter === 'VERIFIED' && styles.verToggleBtnActive,
              ]}
              onPress={() => setVerificationFilter('VERIFIED')}
            >
              <Text style={[styles.verToggleText, verificationFilter === 'VERIFIED' && styles.verToggleTextActive]}>
                ● Verified Facts
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.verToggleBtn,
                verificationFilter === 'AI_SUGGESTED' && styles.verToggleBtnActive,
              ]}
              onPress={() => setVerificationFilter('AI_SUGGESTED')}
            >
              <Text style={[styles.verToggleText, verificationFilter === 'AI_SUGGESTED' && styles.verToggleTextActive]}>
                ┄ AI Hypotheses
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Legend */}
        <View style={styles.legendCard}>
          <View style={styles.legendItem}>
            <View style={[styles.legendLine, { backgroundColor: Colors.primary }]} />
            <Text style={styles.legendText}>
              <Text style={{ fontWeight: '700' }}>Solid Blue:</Text> Verified Forensic Fact (Directly observed in evidence)
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendLineDashed]} />
            <Text style={styles.legendText}>
              <Text style={{ fontWeight: '700', color: Colors.accent }}>Dashed Violet:</Text> AI-Suggested Hypothesis (Requires verification)
            </Text>
          </View>
        </View>

        {/* Graph Canvas */}
        <View style={styles.canvasCard}>
          {loading ? (
            <View style={styles.canvasCenter}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.canvasLoadingText}>Assembling Evidence Relationship Graph...</Text>
            </View>
          ) : layoutNodes.length === 0 ? (
            <View style={styles.canvasCenter}>
              <Text style={styles.emptyTitle}>No Entities or Links Found</Text>
              <Text style={styles.emptySubtitle}>
                Upload evidence files to extract observables, or run the correlation engine below.
              </Text>
            </View>
          ) : (
            <View>
              {/* Zoom controls */}
              <View style={styles.zoomBar}>
                <TouchableOpacity
                  style={styles.zoomBtn}
                  onPress={() => setZoomLevel((z) => Math.min(z + 0.15, 1.45))}
                >
                  <Text style={styles.zoomBtnText}>＋</Text>
                </TouchableOpacity>
                <Text style={styles.zoomLabel}>{Math.round(zoomLevel * 100)}%</Text>
                <TouchableOpacity
                  style={styles.zoomBtn}
                  onPress={() => setZoomLevel((z) => Math.max(z - 0.15, 0.7))}
                >
                  <Text style={styles.zoomBtnText}>－</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.zoomBtn, { width: 50 }]}
                  onPress={() => {
                    setZoomLevel(1);
                    setSelectedNode(null);
                    setSelectedEdge(null);
                  }}
                >
                  <Text style={styles.zoomBtnText}>Reset</Text>
                </TouchableOpacity>
              </View>

              {/* Native SVG Visualization */}
              <View style={[styles.svgWrapper, { transform: [{ scale: zoomLevel }] }]}>
                <Svg width={canvasWidth} height={canvasHeight}>
                  {/* Edges */}
                  {visibleEdges.map((edge) => {
                    const src = nodePositionMap.get(edge.source);
                    const tgt = nodePositionMap.get(edge.target);
                    if (!src || !tgt) return null;

                    const isEdgeSelected = selectedEdge?.id === edge.id;
                    const strokeColor = edge.is_verified ? Colors.primary : Colors.accent;
                    const strokeWidth = isEdgeSelected ? 3.5 : edge.is_verified ? 2 : 1.8;

                    return (
                      <G key={edge.id} onPress={() => {
                        setSelectedEdge(edge);
                        setSelectedNode(null);
                      }}>
                        <Line
                          x1={src.x}
                          y1={src.y}
                          x2={tgt.x}
                          y2={tgt.y}
                          stroke={strokeColor}
                          strokeWidth={strokeWidth}
                          strokeDasharray={edge.is_verified ? undefined : '5, 4'}
                          strokeOpacity={isEdgeSelected ? 1 : 0.75}
                        />
                      </G>
                    );
                  })}

                  {/* Nodes */}
                  {layoutNodes.map((node, idx) => {
                    if (node.x === undefined || node.y === undefined) return null;
                    const isSelected = selectedNode?.id === node.id;
                    const styleInfo = ENTITY_TYPE_COLORS[node.type] || ENTITY_TYPE_COLORS.default;
                    const isDense = layoutNodes.length > 25;
                    const radius = isSelected ? 22 : isDense ? 14 : 18;
                    const showLabel = !isDense || isSelected || node.is_verified || idx % 2 === 0;
                    const maxLabelLen = isDense ? 9 : 14;

                    return (
                      <G
                        key={node.id}
                        onPress={() => {
                          setSelectedNode(node);
                          setSelectedEdge(null);
                        }}
                      >
                        {/* Glow halo when selected */}
                        {isSelected && (
                          <Circle
                            cx={node.x}
                            cy={node.y}
                            r={radius + 6}
                            fill={Colors.primaryLight}
                            fillOpacity={0.4}
                          />
                        )}

                        {/* Node Body */}
                        <Circle
                          cx={node.x}
                          cy={node.y}
                          r={radius}
                          fill={styleInfo.bg}
                          stroke={isSelected ? Colors.primaryDark : styleInfo.border}
                          strokeWidth={isSelected ? 3 : 2}
                        />

                        {/* Node Label (Short initial or type code) */}
                        <SvgText
                          x={node.x}
                          y={node.y + 4}
                          fontSize="9"
                          fontWeight="bold"
                          textAnchor="middle"
                          fill={styleInfo.text}
                        >
                          {node.type.substring(0, 3).toUpperCase()}
                        </SvgText>

                        {/* Truncated Name Label beneath node (thinned for dense >25 node graphs) */}
                        {showLabel && (
                          <SvgText
                            x={node.x}
                            y={node.y + radius + 11}
                            fontSize={isDense ? '7' : '8'}
                            fontWeight={isSelected ? 'bold' : 'normal'}
                            textAnchor="middle"
                            fill={isSelected ? Colors.textPrimary : Colors.textSecondary}
                          >
                            {node.label.length > maxLabelLen
                              ? `${node.label.substring(0, maxLabelLen - 2)}…`
                              : node.label}
                          </SvgText>
                        )}
                      </G>
                    );
                  })}
                </Svg>
              </View>
            </View>
          )}
        </View>

        {/* Interactive Inspector Panel */}
        {selectedNode && (
          <View style={styles.inspectorCard}>
            <View style={styles.inspectorHeader}>
              <View>
                <Text style={styles.inspectorTag}>SELECTED ENTITY</Text>
                <Text style={styles.inspectorTitle}>{selectedNode.label}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedNode(null)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Entity Type:</Text>
              <Text style={styles.detailVal}>{selectedNode.type.toUpperCase()}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Verification:</Text>
              <View style={[styles.statusBadge, selectedNode.is_verified ? styles.badgeVerified : styles.badgeHypothesis]}>
                <Text style={styles.statusBadgeText}>
                  {selectedNode.is_verified ? 'FORENSIC FACT' : 'AI-EXTRACTED'}
                </Text>
              </View>
            </View>

            {selectedNode.evidence_sources && selectedNode.evidence_sources.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.detailKey}>Supporting Evidence Files:</Text>
                {selectedNode.evidence_sources.map((src, idx) => (
                  <View key={idx} style={styles.evidenceSourcePill}>
                    <Text style={styles.evidenceSourceText}>📄 {src}</Text>
                  </View>
                ))}
              </View>
            )}

            {selectedNode.properties && Object.keys(selectedNode.properties).length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.detailKey}>Observed Properties:</Text>
                <Text style={styles.jsonText}>
                  {JSON.stringify(selectedNode.properties, null, 2)}
                </Text>
              </View>
            )}
          </View>
        )}

        {selectedEdge && (
          <View style={styles.inspectorCard}>
            <View style={styles.inspectorHeader}>
              <View>
                <Text style={styles.inspectorTag}>RELATIONSHIP LINK</Text>
                <Text style={styles.inspectorTitle}>{selectedEdge.label.replace(/_/g, ' ')}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedEdge(null)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Status:</Text>
              <View style={[styles.statusBadge, selectedEdge.is_verified ? styles.badgeVerified : styles.badgeHypothesis]}>
                <Text style={styles.statusBadgeText}>
                  {selectedEdge.is_verified ? 'VERIFIED FORENSIC FACT' : 'AI-SUGGESTED HYPOTHESIS'}
                </Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Source Entity:</Text>
              <Text style={styles.detailVal}>{selectedEdge.source}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Target Entity:</Text>
              <Text style={styles.detailVal}>{selectedEdge.target}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Confidence:</Text>
              <Text style={styles.detailVal}>{Math.round(parseFloat(selectedEdge.confidence || '0.8') * 100)}%</Text>
            </View>

            {selectedEdge.provenance_evidence_id && (
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Provenance:</Text>
                <Text style={styles.detailVal}>Artifact {selectedEdge.provenance_evidence_id}</Text>
              </View>
            )}

            {/* Toggle Verification Action */}
            <TouchableOpacity
              style={[
                styles.verifyActionBtn,
                selectedEdge.is_verified ? styles.unverifyBtn : styles.verifyBtn,
              ]}
              activeOpacity={0.8}
              onPress={() => handleToggleEdgeVerification(selectedEdge)}
            >
              <Text style={styles.verifyActionBtnText}>
                {selectedEdge.is_verified
                  ? 'Demote to AI Hypothesis'
                  : '✓ Accept & Verify as Forensic Fact'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Engine Actions */}
        <View style={styles.actionsCard}>
          <TouchableOpacity
            style={[styles.correlateBtn, correlating && { opacity: 0.7 }]}
            activeOpacity={0.8}
            onPress={handleRunCorrelation}
            disabled={correlating}
          >
            {correlating ? (
              <ActivityIndicator color={Colors.textInverted} size="small" />
            ) : (
              <Text style={styles.correlateBtnText}>⚡ Run Correlation Engine</Text>
            )}
          </TouchableOpacity>
          <Text style={styles.actionNote}>
            Applies deterministic rules and 6-agent threat intelligence to identify connections across all uploaded evidence artifacts.
          </Text>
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
  backButton: {
    marginRight: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  backButtonText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '700',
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
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  metricLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    marginTop: 1,
  },
  metricDivider: {
    width: 1,
    height: 22,
    backgroundColor: Colors.border,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  filterSection: {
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
    marginBottom: 6,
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
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: Colors.textInverted,
  },
  verificationToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  verToggleBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  verToggleBtnActive: {
    backgroundColor: Colors.card,
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  verToggleText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  verToggleTextActive: {
    color: Colors.primary,
  },
  legendCard: {
    backgroundColor: Colors.card,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendLine: {
    width: 24,
    height: 3,
    marginRight: 8,
    borderRadius: 2,
  },
  legendLineDashed: {
    width: 24,
    height: 2,
    borderWidth: 1,
    borderColor: Colors.accent,
    borderStyle: 'dashed',
    marginRight: 8,
  },
  legendText: {
    fontSize: 11,
    color: Colors.textSecondary,
    flex: 1,
  },
  canvasCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 14,
  },
  zoomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 6,
  },
  zoomBtn: {
    width: 32,
    height: 28,
    borderRadius: 6,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  zoomLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
    marginHorizontal: 4,
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  canvasCenter: {
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  canvasLoadingText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 10,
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
  inspectorCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
  },
  inspectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  inspectorTag: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  inspectorTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 16,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  detailKey: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  detailVal: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeVerified: {
    backgroundColor: '#ECFDF5',
  },
  badgeHypothesis: {
    backgroundColor: '#F5F3FF',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  evidenceSourcePill: {
    backgroundColor: Colors.background,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 4,
  },
  evidenceSourceText: {
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: Colors.textSecondary,
  },
  jsonText: {
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: Colors.textMuted,
    backgroundColor: Colors.background,
    padding: 8,
    borderRadius: 6,
    marginTop: 4,
  },
  verifyActionBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  verifyBtn: {
    backgroundColor: Colors.primary,
  },
  unverifyBtn: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  verifyActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textInverted,
  },
  actionsCard: {
    backgroundColor: Colors.card,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  correlateBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  correlateBtnText: {
    color: Colors.textInverted,
    fontSize: 13,
    fontWeight: '800',
  },
  actionNote: {
    fontSize: 10,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 14,
  },
});
