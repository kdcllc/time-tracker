import * as vscode from "vscode";
import {
  ISyncCoordinator,
  ISyncPayloadSerializer,
  LOCAL_UPDATED_AT_KEY,
  SYNC_KEYS,
  SYNC_META_KEY,
  SYNC_PAYLOAD_KEY,
  SYNC_SIZE_WARN_BYTES,
  SyncMeta,
} from "../core/ports/sync";
import { TimeTrackerSyncPayload } from "../core/ports/sync";

const PUSH_DEBOUNCE_MS = 2000;

export class SyncApplicationService implements ISyncCoordinator {
  private pushTimer: NodeJS.Timeout | null = null;
  private warnedSize = false;

  constructor(
    private readonly globalState: vscode.ExtensionContext["globalState"],
    private readonly serializer: ISyncPayloadSerializer,
    private readonly output?: vscode.OutputChannel
  ) {}

  registerForSettingsSync(): void {
    this.globalState.setKeysForSync([...SYNC_KEYS]);
  }

  isEnabled(): boolean {
    return vscode.workspace.getConfiguration("timeTracker").get<boolean>("sync.enabled", true);
  }

  async pullIfRemoteNewer(): Promise<"imported" | "local_current" | "disabled" | "no_remote"> {
    if (!this.isEnabled()) {
      return "disabled";
    }

    const remoteMeta = this.globalState.get<SyncMeta>(SYNC_META_KEY);
    const remotePayload = this.globalState.get<unknown>(SYNC_PAYLOAD_KEY);

    if (!remoteMeta?.updatedAt || !remotePayload) {
      return "no_remote";
    }

    const localUpdatedAt = this.globalState.get<string>(LOCAL_UPDATED_AT_KEY);
    if (localUpdatedAt && localUpdatedAt >= remoteMeta.updatedAt) {
      this.log(`Sync: local data is current (${localUpdatedAt})`);
      return "local_current";
    }

    this.serializer.importPayload(remotePayload as TimeTrackerSyncPayload);
    await this.globalState.update(LOCAL_UPDATED_AT_KEY, remoteMeta.updatedAt);
    this.log(`Sync: imported remote data from ${remoteMeta.updatedAt}`);
    return "imported";
  }

  async pushNow(): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    const payload = this.serializer.exportPayload();
    const json = JSON.stringify(payload);
    const payloadBytes = Buffer.byteLength(json, "utf8");

    if (payloadBytes > SYNC_SIZE_WARN_BYTES && !this.warnedSize) {
      this.warnedSize = true;
      void vscode.window.showWarningMessage(
        `Time Tracker sync payload is ${(payloadBytes / 1024 / 1024).toFixed(1)} MB. Settings Sync may struggle with very large datasets.`
      );
    }

    const updatedAt = new Date().toISOString();
    const meta: SyncMeta = {
      updatedAt,
      schemaVersion: payload.schemaVersion,
      payloadBytes,
    };

    await this.globalState.update(SYNC_PAYLOAD_KEY, payload);
    await this.globalState.update(SYNC_META_KEY, meta);
    await this.globalState.update(LOCAL_UPDATED_AT_KEY, updatedAt);

    this.log(`Sync: pushed ${payloadBytes} bytes at ${updatedAt}`);
  }

  schedulePush(): void {
    if (!this.isEnabled()) {
      return;
    }
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
    }
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      void this.pushNow();
    }, PUSH_DEBOUNCE_MS);
  }

  getLastSyncMeta(): SyncMeta | undefined {
    return this.globalState.get<SyncMeta>(SYNC_META_KEY);
  }

  getLocalUpdatedAt(): string | undefined {
    return this.globalState.get<string>(LOCAL_UPDATED_AT_KEY);
  }

  async syncNow(): Promise<void> {
    await this.pushNow();
    const pullResult = await this.pullIfRemoteNewer();
    this.log(`Sync now complete (pull: ${pullResult})`);
  }

  async pullThenPushIfNeeded(): Promise<"imported" | "local_current" | "disabled" | "no_remote" | "pushed"> {
    const pullResult = await this.pullIfRemoteNewer();
    if (pullResult !== "no_remote") {
      return pullResult;
    }

    const payload = this.serializer.exportPayload();
    const hasData =
      payload.clients.length > 0 ||
      payload.timeEntries.length > 0 ||
      payload.invoices.length > 0;

    if (hasData) {
      await this.pushNow();
      return "pushed";
    }

    return "no_remote";
  }

  private log(message: string): void {
    this.output?.appendLine(message);
  }
}
