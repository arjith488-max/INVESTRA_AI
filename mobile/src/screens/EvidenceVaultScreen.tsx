import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  SafeAreaView, RefreshControl, Modal, ScrollView,
  TextInput, Image, ActivityIndicator, Platform
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../theme/colors';
import { StatusBadge } from '../components/Badge';
import { mobileApi } from '../services/api';
import { offlineEvidenceQueue, QueuedEvidenceItem } from '../services/offlineQueue';
import { showAlert } from '../utils/alert';
import { EvidenceItem, AuditEvent, Investigation } from '../types';

export const EvidenceVaultScreen: React.FC = () => {
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedCaseFilter, setSelectedCaseFilter] = useState('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all');

  // Pre-upload Staging
  const [stagedFile, setStagedFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size: number;
    webFile?: any;
  } | null>(null);
  const [stagedCaseId, setStagedCaseId] = useState('INV-2026-001');

  // Detailed Inspection Modal
  const [inspectItem, setInspectItem] = useState<EvidenceItem | null>(null);
  const [inspectAudit, setInspectAudit] = useState<AuditEvent[]>([]);
  const [inspectPreview, setInspectPreview] = useState<string>('');
  const [loadingInspect, setLoadingInspect] = useState(false);

  // Offline Queue Count
  const [offlineCount, setOfflineCount] = useState(0);

  const loadAll = async () => {
    try {
      const [evs, invs] = await Promise.all([
        mobileApi.listEvidence({
          investigation_id: selectedCaseFilter === 'all' ? undefined : selectedCaseFilter,
        }),
        mobileApi.listInvestigations(),
      ]);
      setEvidenceList(evs);
      setInvestigations(invs);
      setOfflineCount(offlineEvidenceQueue.getPendingCount());
    } catch {
      // offline or server error
      setOfflineCount(offlineEvidenceQueue.getPendingCount());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedCaseFilter]);

  // Native File Picker
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setStagedFile({
          uri: file.uri,
          name: file.name,
          mimeType: file.mimeType || 'application/octet-stream',
          size: file.size || 1024,
          webFile: (file as any).file,
        });
      }
    } catch (err: any) {
      showAlert('File Picker Error', err.message || 'Could not select file.');
    }
  };

  // Native Camera Capture
  const handleCaptureCamera = async () => {
    if (Platform.OS === 'web') {
      showAlert('Desktop Mode', 'Camera capture is only available on mobile devices. Please use Select File.');
      return;
    }
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Camera Permission Required', 'Please enable camera access in system settings.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photo = result.assets[0];
        const filename = photo.fileName || `camera_capture_${Date.now()}.jpg`;
        setStagedFile({
          uri: photo.uri,
          name: filename,
          mimeType: 'image/jpeg',
          size: photo.fileSize || 204800,
        });
      }
    } catch (err: any) {
      showAlert('Camera Error', err.message || 'Could not open device camera.');
    }
  };

  // Native Photo Library
  const handlePickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photo = result.assets[0];
        const filename = photo.fileName || `photo_evidence_${Date.now()}.jpg`;
        setStagedFile({
          uri: photo.uri,
          name: filename,
          mimeType: photo.mimeType || 'image/jpeg',
          size: photo.fileSize || 150000,
          webFile: (photo as any).file,
        });
      }
    } catch (err: any) {
      showAlert('Photo Picker Error', err.message || 'Could not open photo library.');
    }
  };

  const appendFileToFormData = async (
    formData: FormData,
    fileInfo: { uri: string; name: string; mimeType: string; webFile?: any }
  ) => {
    if (Platform.OS === 'web') {
      if (fileInfo.webFile) {
        formData.append('file', fileInfo.webFile, fileInfo.name);
      } else {
        const resp = await fetch(fileInfo.uri);
        const blob = await resp.blob();
        formData.append('file', blob, fileInfo.name);
      }
      return;
    }

    const filePayload: any = {
      uri: Platform.OS === 'android' ? fileInfo.uri : fileInfo.uri.replace('file://', ''),
      name: fileInfo.name,
      type: fileInfo.mimeType,
    };
    formData.append('file', filePayload);
  };

  // Confirm Upload
  const handleConfirmUpload = async () => {
    if (!stagedFile) return;
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('investigation_id', stagedCaseId);
      await appendFileToFormData(formData, stagedFile);

      const res = await mobileApi.uploadEvidence(formData);
      showAlert(
        'Evidence Ingested',
        `Artifact ${res.evidence_id} successfully bound to ${stagedCaseId}.\n\nServer SHA-256 Digest:\n${res.sha256_hash.substring(0, 32)}...`,
        [{ text: 'OK' }]
      );
      setStagedFile(null);
      loadAll();
    } catch (err: any) {
      // Offer offline queuing if network fails
      showAlert(
        'Upload Unsuccessful',
        `${err.message || 'Network unreachable'}.\n\nWould you like to queue this artifact locally for offline synchronization?`,
        [
          { text: 'Discard', style: 'cancel' },
          {
            text: 'Queue Offline',
            onPress: () => {
              offlineEvidenceQueue.enqueue({
                uri: stagedFile.uri,
                filename: stagedFile.name,
                mimeType: stagedFile.mimeType,
                fileSizeBytes: stagedFile.size,
                investigationId: stagedCaseId,
                webFile: stagedFile.webFile,
              });
              setStagedFile(null);
              setOfflineCount(offlineEvidenceQueue.getPendingCount());
              showAlert('Queued', 'Evidence stored in local offline queue.');
            },
          },
        ]
      );
    } finally {
      setUploading(false);
    }
  };

  // Sync Offline Queue
  const handleSyncOfflineQueue = async () => {
    const queue = offlineEvidenceQueue.getQueue();
    if (queue.length === 0) return;

    setUploading(true);
    const { synced, failed } = await offlineEvidenceQueue.syncAll(async (item) => {
      const formData = new FormData();
      formData.append('investigation_id', item.investigationId);
      await appendFileToFormData(formData, {
        uri: item.uri,
        name: item.filename,
        mimeType: item.mimeType,
        webFile: item.webFile,
      });
      return mobileApi.uploadEvidence(formData);
    });

    setUploading(false);
    setOfflineCount(offlineEvidenceQueue.getPendingCount());
    showAlert(
      'Offline Synchronization',
      `Successfully synced: ${synced} artifact(s).\nRemaining in queue: ${failed}`
    );
    loadAll();
  };

  // Verify SHA-256 Hash
  const handleVerifyHash = async (item: EvidenceItem) => {
    setVerifyingId(item.evidence_id);
    try {
      const res = await mobileApi.verifyEvidenceHash(item.evidence_id);
      const isVerified = res.status === 'verified';
      showAlert(
        isVerified ? 'SHA-256 Integrity Confirmed' : 'SECURITY ALERT: HASH MISMATCH',
        `File: ${item.original_filename}\n\nIngest Digest:\n${res.stored_hash.substring(0, 32)}...\n\nDisk Recalculated:\n${res.recalculated_hash.substring(0, 32)}...\n\nStatus: ${res.status.toUpperCase()}\n\n${res.explanation}\n\nAudit Event ID: ${res.audit_event_id}`,
        [{ text: 'Acknowledged' }]
      );
      loadAll();
    } catch (err: any) {
      showAlert('Verification Service Error', err.message || 'Could not reach verification service.');
    } finally {
      setVerifyingId(null);
    }
  };

  // Open Detailed Inspection Modal
  const handleOpenInspect = async (item: EvidenceItem) => {
    setInspectItem(item);
    setLoadingInspect(true);
    try {
      const [prevData, auditData] = await Promise.all([
        mobileApi.getEvidencePreview(item.evidence_id).catch(() => ({ preview_content: item.extracted_text_preview || '' })),
        mobileApi.getEvidenceAudit(item.evidence_id).catch(() => []),
      ]);
      setInspectPreview(prevData.preview_content);
      setInspectAudit(auditData);
    } finally {
      setLoadingInspect(false);
    }
  };

  // Filtered evidence list
  const filteredEvidence = evidenceList.filter((ev) => {
    const matchesSearch =
      ev.original_filename.toLowerCase().includes(search.toLowerCase()) ||
      ev.evidence_id.toLowerCase().includes(search.toLowerCase()) ||
      ev.sha256_hash.toLowerCase().includes(search.toLowerCase());

    const ext = ev.file_extension.toLowerCase();
    let matchesType = true;
    if (selectedTypeFilter === 'images') {
      matchesType = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
    } else if (selectedTypeFilter === 'pdf') {
      matchesType = ext === '.pdf';
    } else if (selectedTypeFilter === 'text') {
      matchesType = ['.txt', '.log'].includes(ext);
    } else if (selectedTypeFilter === 'structured') {
      matchesType = ['.csv', '.json'].includes(ext);
    }

    return matchesSearch && matchesType;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Header */}
      <View style={styles.headerArea}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.screenTitle}>Evidence Vault</Text>
            <Text style={styles.screenSubtitle}>
              Chain-of-Custody • Server SHA-256 Verification
            </Text>
          </View>
          <View style={styles.verifiedCountBadge}>
            <Text style={styles.verifiedCountText}>
              {evidenceList.filter((e) => e.verification_status === 'verified').length} VERIFIED
            </Text>
          </View>
        </View>

        {/* Offline Queue Notification Banner */}
        {offlineCount > 0 && (
          <TouchableOpacity
            style={styles.offlineBanner}
            activeOpacity={0.8}
            onPress={handleSyncOfflineQueue}
            disabled={uploading}
          >
            <Text style={styles.offlineBannerText}>
              ⚠️ {offlineCount} offline artifact(s) queued for sync. Tap to sync now.
            </Text>
          </TouchableOpacity>
        )}

        {/* Native Collection Action Buttons */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={styles.actionBtnPrimary}
            activeOpacity={0.8}
            onPress={handlePickDocument}
          >
            <Text style={styles.actionBtnText}>+ Select File</Text>
          </TouchableOpacity>
          {Platform.OS !== 'web' && (
            <TouchableOpacity
              style={styles.actionBtnSecondary}
              activeOpacity={0.8}
              onPress={handleCaptureCamera}
            >
              <Text style={styles.actionBtnSecText}>📷 Camera Scan</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.actionBtnSecondary}
            activeOpacity={0.8}
            onPress={handlePickPhoto}
          >
            <Text style={styles.actionBtnSecText}>🖼 Gallery</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by filename, artifact ID, or SHA-256..."
          placeholderTextColor={Colors.textMuted}
        />

        {/* Format Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          {['all', 'images', 'pdf', 'text', 'structured'].map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setSelectedTypeFilter(t)}
              style={[
                styles.typePill,
                selectedTypeFilter === t && styles.typePillActive,
              ]}
            >
              <Text
                style={[
                  styles.typePillText,
                  selectedTypeFilter === t && styles.typePillTextActive,
                ]}
              >
                {t.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Pre-Upload Staged File Inspection Card */}
      {stagedFile && (
        <View style={styles.stagedCard}>
          <View style={styles.stagedHeader}>
            <Text style={styles.stagedTitle}>NEW EVIDENCE TO INGEST</Text>
            <TouchableOpacity onPress={() => setStagedFile(null)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.stagedFilename}>{stagedFile.name}</Text>
          <Text style={styles.stagedMeta}>
            Size: {(stagedFile.size / 1024).toFixed(1)} KB • Type: {stagedFile.mimeType}
          </Text>

          <View style={styles.caseSelectRow}>
            <Text style={styles.caseSelectLabel}>ASSOCIATE WITH CASE:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {investigations.map((inv) => (
                <TouchableOpacity
                  key={inv.investigation_id}
                  onPress={() => setStagedCaseId(inv.investigation_id)}
                  style={[
                    styles.caseChoicePill,
                    stagedCaseId === inv.investigation_id && styles.caseChoicePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.caseChoiceText,
                      stagedCaseId === inv.investigation_id && styles.caseChoiceTextActive,
                    ]}
                  >
                    {inv.investigation_id}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <TouchableOpacity
            style={[styles.uploadConfirmBtn, uploading && { opacity: 0.6 }]}
            activeOpacity={0.8}
            onPress={handleConfirmUpload}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color={Colors.textInverted} size="small" />
            ) : (
              <Text style={styles.uploadConfirmText}>Compute SHA-256 & Store in Vault</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Evidence List */}
      <FlatList
        data={filteredEvidence}
        keyExtractor={(item) => item.evidence_id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Evidence Artifacts Found</Text>
            <Text style={styles.emptySub}>
              Select documents or capture scans above to ingest evidence into the cryptographic vault.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.evId}>{item.evidence_id}</Text>
                <Text style={styles.evFilename} numberOfLines={1}>
                  {item.original_filename}
                </Text>
              </View>
              <View style={styles.badgeCol}>
                <StatusBadge status={item.verification_status} />
                <View style={{ height: 4 }} />
                <Text style={styles.procStatusText}>
                  {item.processing_status.toUpperCase()}
                </Text>
              </View>
            </View>

            {/* SHA-256 Digest Box */}
            <View style={styles.digestBox}>
              <Text style={styles.digestLabel}>SERVER SHA-256 DIGEST:</Text>
              <Text style={styles.digestText} numberOfLines={1}>
                {item.sha256_hash}
              </Text>
            </View>

            {/* Metadata Footer */}
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>
                {(item.file_size_bytes / 1024).toFixed(1)} KB • {item.mime_type}
              </Text>
              <Text style={styles.metaText}>Case: {item.investigation_id}</Text>
            </View>

            {/* Actions */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.verifyBtn}
                activeOpacity={0.8}
                onPress={() => handleVerifyHash(item)}
                disabled={verifyingId === item.evidence_id}
              >
                <Text style={styles.verifyBtnText}>
                  {verifyingId === item.evidence_id ? 'Verifying...' : 'Verify SHA-256'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.inspectBtn}
                activeOpacity={0.8}
                onPress={() => handleOpenInspect(item)}
              >
                <Text style={styles.inspectBtnText}>Inspect Artifact ›</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      {/* Full Evidence Inspection Modal */}
      <Modal visible={!!inspectItem} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTag}>FORENSIC ARTIFACT DETAILS</Text>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {inspectItem?.original_filename}
                </Text>
                <Text style={styles.modalId}>{inspectItem?.evidence_id}</Text>
              </View>
              <TouchableOpacity onPress={() => setInspectItem(null)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalScroll}>
              {loadingInspect ? (
                <ActivityIndicator color={Colors.primary} size="large" style={{ marginVertical: 30 }} />
              ) : (
                <>
                  {/* Safe Preview Section */}
                  <Text style={styles.modalSectionHeading}>EXECUTION-SAFE PREVIEW</Text>
                  {inspectPreview.startsWith('data:image/') ? (
                    <View style={styles.imagePreviewContainer}>
                      <Image
                        source={{ uri: inspectPreview }}
                        style={styles.imagePreview}
                        resizeMode="contain"
                      />
                    </View>
                  ) : (
                    <View style={styles.textPreviewContainer}>
                      <Text style={styles.textPreviewContent}>
                        {inspectPreview || '[No preview generated]'}
                      </Text>
                    </View>
                  )}

                  {/* Forensic Metadata Attributes */}
                  <Text style={[styles.modalSectionHeading, { marginTop: 14 }]}>
                    METADATA & CHAIN-OF-CUSTODY
                  </Text>
                  <View style={styles.metaGrid}>
                    <View style={styles.metaItem}>
                      <Text style={styles.metaItemLabel}>MIME TYPE:</Text>
                      <Text style={styles.metaItemValue}>{inspectItem?.mime_type}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Text style={styles.metaItemLabel}>FILE SIZE:</Text>
                      <Text style={styles.metaItemValue}>
                        {inspectItem ? (inspectItem.file_size_bytes / 1024).toFixed(2) : 0} KB
                      </Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Text style={styles.metaItemLabel}>UPLOADED BY:</Text>
                      <Text style={styles.metaItemValue}>{inspectItem?.uploaded_by}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Text style={styles.metaItemLabel}>INGEST DATE:</Text>
                      <Text style={styles.metaItemValue}>
                        {inspectItem ? new Date(inspectItem.created_at).toLocaleString() : ''}
                      </Text>
                    </View>
                    <View style={styles.metaItemFull}>
                      <Text style={styles.metaItemLabel}>SHA-256 DIGEST:</Text>
                      <Text style={styles.metaDigestFull}>{inspectItem?.sha256_hash}</Text>
                    </View>
                  </View>

                  {/* Audit History Trail */}
                  <Text style={[styles.modalSectionHeading, { marginTop: 14 }]}>
                    ARTIFACT AUDIT LEDGER TRAIL
                  </Text>
                  {inspectAudit.length > 0 ? (
                    inspectAudit.map((evt) => (
                      <View key={evt.event_id} style={styles.auditEventItem}>
                        <View style={styles.auditEventHeader}>
                          <Text style={styles.auditAction}>{evt.action}</Text>
                          <Text style={styles.auditTime}>
                            {new Date(evt.timestamp).toLocaleTimeString()}
                          </Text>
                        </View>
                        <Text style={styles.auditActor}>Actor: {evt.actor_email}</Text>
                        <Text style={styles.auditHash} numberOfLines={1}>
                          Block: {evt.current_hash}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.noAuditText}>No specific audit entries recorded yet.</Text>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  screenSubtitle: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  verifiedCountBadge: {
    backgroundColor: Colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  verifiedCountText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.success,
  },
  offlineBanner: {
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  offlineBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.warning,
    textAlign: 'center',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  actionBtnPrimary: {
    flex: 1.2,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginRight: 6,
  },
  actionBtnText: {
    color: Colors.textInverted,
    fontSize: 11,
    fontWeight: '700',
  },
  actionBtnSecondary: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginRight: 6,
  },
  actionBtnSecText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  searchInput: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 11,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  pillScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.surfaceMuted,
    marginRight: 6,
  },
  typePillActive: {
    backgroundColor: Colors.primary,
  },
  typePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  typePillTextActive: {
    color: Colors.textInverted,
  },
  stagedCard: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 12,
    margin: 16,
    marginBottom: 4,
  },
  stagedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  stagedTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  cancelText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  stagedFilename: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  stagedMeta: {
    fontSize: 10,
    color: '#78350F',
    marginTop: 2,
    marginBottom: 8,
  },
  caseSelectRow: {
    marginBottom: 8,
  },
  caseSelectLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#78350F',
    marginBottom: 4,
  },
  caseChoicePill: {
    backgroundColor: '#FDE68A',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
  },
  caseChoicePillActive: {
    backgroundColor: Colors.primary,
  },
  caseChoiceText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#78350F',
  },
  caseChoiceTextActive: {
    color: Colors.textInverted,
  },
  uploadConfirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  uploadConfirmText: {
    color: Colors.textInverted,
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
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
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  evId: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
  },
  evFilename: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 1,
  },
  badgeCol: {
    alignItems: 'flex-end',
  },
  procStatusText: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  digestBox: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    padding: 6,
    marginBottom: 8,
  },
  digestLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.4,
  },
  digestText: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metaText: {
    fontSize: 9,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    paddingTop: 8,
  },
  verifyBtn: {
    flex: 1,
    backgroundColor: Colors.primaryLight,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginRight: 6,
  },
  verifyBtnText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  inspectBtn: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  inspectBtnText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 20,
  },
  modalHeader: {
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
  modalTag: {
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
  modalId: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 16,
    color: Colors.textMuted,
    fontWeight: '800',
  },
  modalScroll: {
    padding: 16,
  },
  modalSectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  imagePreviewContainer: {
    height: 200,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  textPreviewContainer: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
    maxHeight: 180,
  },
  textPreviewContent: {
    fontFamily: 'monospace',
    fontSize: 10,
    color: Colors.textPrimary,
    lineHeight: 15,
  },
  metaGrid: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
  },
  metaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  metaItemFull: {
    paddingTop: 6,
  },
  metaItemLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  metaItemValue: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  metaDigestFull: {
    fontSize: 9,
    fontFamily: 'monospace',
    color: Colors.primary,
    marginTop: 2,
  },
  auditEventItem: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 6,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  auditEventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  auditAction: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
  },
  auditTime: {
    fontSize: 9,
    color: Colors.textMuted,
  },
  auditActor: {
    fontSize: 9,
    color: Colors.textSecondary,
  },
  auditHash: {
    fontSize: 8,
    fontFamily: 'monospace',
    color: Colors.textMuted,
    marginTop: 2,
  },
  noAuditText: {
    fontSize: 10,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
});
