export interface QueuedEvidenceItem {
  id: string;
  uri: string;
  filename: string;
  mimeType: string;
  fileSizeBytes: number;
  investigationId: string;
  queuedAt: string;
  status: 'pending' | 'uploading' | 'failed';
  errorMessage?: string;
  webFile?: any;
}

class OfflineEvidenceQueue {
  private queue: QueuedEvidenceItem[] = [];

  constructor() {
    // Initialized empty
  }

  public enqueue(item: Omit<QueuedEvidenceItem, 'id' | 'queuedAt' | 'status'>): QueuedEvidenceItem {
    const queuedItem: QueuedEvidenceItem = {
      ...item,
      id: `OFFLINE-EVD-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      queuedAt: new Date().toISOString(),
      status: 'pending',
    };
    this.queue.push(queuedItem);
    return queuedItem;
  }

  public getQueue(): QueuedEvidenceItem[] {
    return [...this.queue];
  }

  public getPendingCount(): number {
    return this.queue.filter((i) => i.status === 'pending' || i.status === 'failed').length;
  }

  public remove(id: string) {
    this.queue = this.queue.filter((item) => item.id !== id);
  }

  public clear() {
    this.queue = [];
  }

  public async syncAll(
    uploader: (item: QueuedEvidenceItem) => Promise<any>
  ): Promise<{ synced: number; failed: number }> {
    let synced = 0;
    let failed = 0;

    for (const item of this.queue) {
      if (item.status === 'uploading') continue;
      item.status = 'uploading';
      try {
        await uploader(item);
        item.status = 'pending'; // marked for removal
        this.remove(item.id);
        synced++;
      } catch (err: any) {
        item.status = 'failed';
        item.errorMessage = err.message || 'Sync failed';
        failed++;
      }
    }

    return { synced, failed };
  }
}

export const offlineEvidenceQueue = new OfflineEvidenceQueue();
