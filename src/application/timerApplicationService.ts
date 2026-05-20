import * as vscode from "vscode";
import {
  IClientRepository,
  IExtensionConfiguration,
  ITimeEntryRepository,
  IUserPrompt,
} from "../core/ports";
import { WorkspaceContext } from "../core/domain/workspaceContext";
import { ActiveTimer } from "../types";
import { formatDuration, hoursFromMs, toIsoDate } from "../utils/dates";
import { WorkspaceApplicationService } from "./workspaceApplicationService";
import { DataChangeNotifier } from "./dataChangeNotifier";

export class TimerApplicationService {
  private activeTimer: ActiveTimer | null = null;
  private readonly statusBarItem: vscode.StatusBarItem;
  private tickInterval: NodeJS.Timeout | null = null;
  private onChange?: () => void;

  constructor(
    private readonly entries: ITimeEntryRepository,
    private readonly clients: IClientRepository,
    private readonly workspaces: WorkspaceApplicationService,
    private readonly configuration: IExtensionConfiguration,
    private readonly prompt: IUserPrompt,
    private readonly changes: DataChangeNotifier
  ) {
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      100
    );
    this.statusBarItem.command = "timeTracker.stopTimer";
  }

  setOnChange(callback: () => void): void {
    this.onChange = callback;
  }

  isRunning(): boolean {
    return this.activeTimer !== null;
  }

  async start(): Promise<void> {
    if (this.activeTimer) {
      await this.prompt.showWarningMessage("Timer is already running. Stop it first.");
      return;
    }

    let ctx = this.workspaces.getContext();
    if (!ctx) {
      ctx = await this.workspaces.resolve();
    }
    if (!ctx) {
      const link = await this.prompt.showInformationMessage(
        "No client linked to this workspace.",
        "Link Workspace"
      );
      if (link === "Link Workspace") {
        ctx = await this.workspaces.promptLinkWorkspace();
      }
      if (!ctx) {
        return;
      }
    }

    this.beginTimer(ctx);
  }

  async stop(): Promise<void> {
    if (!this.activeTimer) {
      await this.prompt.showWarningMessage("No timer is running.");
      return;
    }

    const roundingMinutes = this.configuration.get().roundingMinutes;
    const endedAt = new Date();
    const ms = endedAt.getTime() - this.activeTimer.startedAt.getTime();
    const hours = hoursFromMs(ms, roundingMinutes);
    const rateCents =
      this.clients.getById(this.activeTimer.clientId)?.defaultRateCents ?? 12500;

    this.entries.create({
      clientId: this.activeTimer.clientId,
      projectId: this.activeTimer.projectId,
      workDate: toIsoDate(this.activeTimer.startedAt),
      description: this.activeTimer.description,
      hoursDecimal: hours,
      rateCents,
      startedAt: this.activeTimer.startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      source: "timer",
    });

    const label = this.activeTimer.description;
    this.clearTimer();
    this.changes.notify();
    await this.prompt.showInformationMessage(
      `Stopped timer: ${label} — ${hours.toFixed(2)}h saved`
    );
  }

  discard(): void {
    if (!this.activeTimer) {
      return;
    }
    this.clearTimer();
    void this.prompt.showInformationMessage("Timer discarded.");
  }

  async handleWorkspaceChange(newCtx: WorkspaceContext | null): Promise<void> {
    if (!this.activeTimer || !newCtx) {
      return;
    }
    if (
      newCtx.client.id === this.activeTimer.clientId &&
      (newCtx.project?.id ?? null) === this.activeTimer.projectId
    ) {
      return;
    }

    const choice = await this.prompt.showWarningMessage(
      `Workspace changed while timer runs (${this.activeTimer.clientName}).`,
      "Keep Current Client",
      "Stop Timer",
      "Switch to New Client"
    );

    if (choice === "Stop Timer") {
      await this.stop();
    } else if (choice === "Switch to New Client") {
      this.activeTimer.clientId = newCtx.client.id;
      this.activeTimer.projectId = newCtx.project?.id ?? null;
      this.activeTimer.clientName = newCtx.client.name;
      this.activeTimer.projectName = newCtx.project?.name ?? null;
      this.activeTimer.description = newCtx.project?.name ?? newCtx.client.name;
      this.updateStatusBar();
    }
  }

  dispose(): void {
    this.clearTimer();
    this.statusBarItem.dispose();
  }

  private beginTimer(ctx: WorkspaceContext): void {
    const description = ctx.project?.name ?? ctx.client.name;
    this.activeTimer = {
      clientId: ctx.client.id,
      projectId: ctx.project?.id ?? null,
      clientName: ctx.client.name,
      projectName: ctx.project?.name ?? null,
      description,
      startedAt: new Date(),
    };

    this.updateStatusBar();
    this.tickInterval = setInterval(() => this.updateStatusBar(), 1000);
    this.onChange?.();
    void this.prompt.showInformationMessage(`Timer started: ${description}`);
  }

  private clearTimer(): void {
    this.activeTimer = null;
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.statusBarItem.hide();
    this.onChange?.();
  }

  private updateStatusBar(): void {
    if (!this.activeTimer) {
      this.statusBarItem.hide();
      return;
    }
    const elapsed = Date.now() - this.activeTimer.startedAt.getTime();
    const parts = [this.activeTimer.clientName];
    if (this.activeTimer.projectName) {
      parts.push(this.activeTimer.projectName);
    }
    parts.push(formatDuration(elapsed));
    this.statusBarItem.text = `$(clock) ${parts.join(" · ")}`;
    this.statusBarItem.tooltip = "Click to stop timer";
    this.statusBarItem.show();
  }
}
