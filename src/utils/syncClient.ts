import { FootwearProject, OvertimeRecord } from '../types/footwear';
import { ProcessHandoffLog, ProcessPIC } from '../types/factoryOutput';

export interface SyncDataState {
  projects: FootwearProject[];
  handoffLogs: ProcessHandoffLog[];
  processPICs: ProcessPIC[];
  overtimeSchedules: OvertimeRecord[];
  customImages?: Record<string, string>;
}

export interface SyncServerResponse {
  exists: boolean;
  version: number;
  lastModified: number;
  lastUpdatedBy?: string;
  projects?: FootwearProject[];
  handoffLogs?: ProcessHandoffLog[];
  processPICs?: ProcessPIC[];
  overtimeSchedules?: OvertimeRecord[];
  customImages?: Record<string, string>;
}

export type SyncConnectionStatus = 'synced' | 'syncing' | 'offline';

export class FactoryLanSyncManager {
  private clientId: string;
  private localVersion: number = 0;
  private lastModified: number = 0;
  private status: SyncConnectionStatus = 'syncing';
  private pollingTimer: ReturnType<typeof setInterval> | null = null;
  private pushDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private statusListeners: Set<(status: SyncConnectionStatus, lastSyncTime: number) => void> = new Set();
  private remoteUpdateListeners: Set<(data: SyncDataState) => void> = new Set();
  private isPushing: boolean = false;
  private lastPushTimestamp: number = 0;

  constructor() {
    this.clientId = this.initClientId();
  }

  private initClientId(): string {
    try {
      let id = sessionStorage.getItem('pwi2_client_id');
      if (!id) {
        id = 'client-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now();
        sessionStorage.setItem('pwi2_client_id', id);
      }
      return id;
    } catch {
      return 'client-fallback-' + Date.now();
    }
  }

  public getClientId(): string {
    return this.clientId;
  }

  public getStatus(): SyncConnectionStatus {
    return this.status;
  }

  public getLastSyncTime(): number {
    return this.lastModified;
  }

  public subscribeStatus(listener: (status: SyncConnectionStatus, lastSyncTime: number) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status, this.lastModified);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public subscribeRemoteUpdate(listener: (data: SyncDataState) => void): () => void {
    this.remoteUpdateListeners.add(listener);
    return () => {
      this.remoteUpdateListeners.delete(listener);
    };
  }

  private notifyStatus(status: SyncConnectionStatus): void {
    this.status = status;
    this.statusListeners.forEach((l) => l(status, this.lastModified));
  }

  public async fetchInitialState(): Promise<SyncDataState | null> {
    try {
      this.notifyStatus('syncing');
      const response = await fetch('/api/erp-sync', {
        headers: { 'Cache-Control': 'no-cache' },
      });

      if (!response.ok) {
        this.notifyStatus('offline');
        return null;
      }

      const payload: SyncServerResponse = await response.json();
      this.localVersion = payload.version || 1;
      this.lastModified = payload.lastModified || Date.now();
      this.notifyStatus('synced');

      if (payload.projects && payload.handoffLogs) {
        return {
          projects: payload.projects,
          handoffLogs: payload.handoffLogs,
          processPICs: payload.processPICs || [],
          overtimeSchedules: payload.overtimeSchedules || [],
          customImages: payload.customImages || {},
        };
      }
      return null;
    } catch (err) {
      console.warn('[LAN Sync] Could not connect to central server:', err);
      this.notifyStatus('offline');
      return null;
    }
  }

  public startPolling(intervalMs: number = 3500): void {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
    }

    this.pollingTimer = setInterval(async () => {
      // Do not poll while a push mutation is actively inflight
      if (this.isPushing) return;
      if (Date.now() - this.lastPushTimestamp < 1500) return;

      try {
        const checkRes = await fetch('/api/erp-sync/version', {
          headers: { 'Cache-Control': 'no-cache' },
        });

        if (!checkRes.ok) {
          if (this.status !== 'offline') this.notifyStatus('offline');
          return;
        }

        const meta = await checkRes.json();
        if (meta.version > this.localVersion) {
          // Central database has newer updates from another device
          const fullRes = await fetch('/api/erp-sync', {
            headers: { 'Cache-Control': 'no-cache' },
          });

          if (fullRes.ok) {
            const data: SyncServerResponse = await fullRes.json();
            this.localVersion = data.version;
            this.lastModified = data.lastModified;

            if (data.projects && data.handoffLogs) {
              const updatedState: SyncDataState = {
                projects: data.projects,
                handoffLogs: data.handoffLogs,
                processPICs: data.processPICs || [],
                overtimeSchedules: data.overtimeSchedules || [],
                customImages: data.customImages || {},
              };
              this.remoteUpdateListeners.forEach((fn) => fn(updatedState));
            }
          }
        }

        if (this.status !== 'synced') {
          this.notifyStatus('synced');
        }
      } catch {
        if (this.status !== 'offline') {
          this.notifyStatus('offline');
        }
      }
    }, intervalMs);
  }

  public stopPolling(): void {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  public schedulePush(state: SyncDataState, roleLabel: string = 'User', delayMs: number = 700): void {
    if (this.pushDebounceTimer) {
      clearTimeout(this.pushDebounceTimer);
    }

    this.notifyStatus('syncing');

    this.pushDebounceTimer = setTimeout(async () => {
      this.isPushing = true;
      this.lastPushTimestamp = Date.now();

      try {
        const response = await fetch('/api/erp-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            updatedBy: `${roleLabel} (${this.clientId})`,
            projects: state.projects,
            handoffLogs: state.handoffLogs,
            processPICs: state.processPICs,
            overtimeSchedules: state.overtimeSchedules,
            customImages: state.customImages,
          }),
        });

        if (response.ok) {
          const resJson = await response.json();
          this.localVersion = resJson.version;
          this.lastModified = resJson.lastModified;
          this.notifyStatus('synced');
        } else {
          this.notifyStatus('offline');
        }
      } catch (err) {
        console.warn('[LAN Sync] Failed to push changes to server:', err);
        this.notifyStatus('offline');
      } finally {
        this.isPushing = false;
      }
    }, delayMs);
  }
}

export const lanSyncManager = new FactoryLanSyncManager();
