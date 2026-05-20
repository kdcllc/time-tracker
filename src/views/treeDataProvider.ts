import * as vscode from "vscode";
import {
  IClientRepository,
  IInvoiceRepository,
  IProjectRepository,
  ITimeEntryRepository,
} from "../core/ports";
import { centsToDollars, formatDate, fromIsoDate } from "../utils/dates";

export type TreeItemType =
  | "root-clients"
  | "root-entries"
  | "root-invoices"
  | "client"
  | "project"
  | "entry"
  | "invoice";

export interface TreeItemMeta {
  itemType: TreeItemType;
  dataId?: number;
}

const treeItemMeta = new WeakMap<vscode.TreeItem, TreeItemMeta>();

export function getTreeItemMeta(item: vscode.TreeItem): TreeItemMeta | undefined {
  return treeItemMeta.get(item);
}

function createTreeItem(
  itemType: TreeItemType,
  label: string,
  collapsibleState: vscode.TreeItemCollapsibleState,
  dataId?: number
): vscode.TreeItem {
  const item = new vscode.TreeItem(label, collapsibleState);
  item.id = dataId !== undefined ? `${itemType}-${dataId}` : itemType;
  treeItemMeta.set(item, { itemType, dataId });
  return item;
}

export class TimeTrackerTreeProvider
  implements vscode.TreeDataProvider<vscode.TreeItem>
{
  private _onDidChangeTreeData = new vscode.EventEmitter<vscode.TreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(
    private readonly clientRepo: IClientRepository,
    private readonly projectRepo: IProjectRepository,
    private readonly timeEntryRepo: ITimeEntryRepository,
    private readonly invoiceRepo: IInvoiceRepository
  ) {}

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    const meta = treeItemMeta.get(element);
    if (meta?.itemType === "client") {
      element.contextValue = "client";
    } else if (meta?.itemType === "entry") {
      element.contextValue = "entry";
    } else if (meta?.itemType === "invoice") {
      element.contextValue = "invoice";
    }
    return element;
  }

  getChildren(element?: vscode.TreeItem): vscode.TreeItem[] {
    try {
      return this.buildChildren(element);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      void vscode.window.showErrorMessage(`Time Tracker tree error: ${message}`);
      return element
        ? []
        : [
            createTreeItem(
              "root-clients",
              "Clients (reload window if this persists)",
              vscode.TreeItemCollapsibleState.None
            ),
          ];
    }
  }

  private buildChildren(element?: vscode.TreeItem): vscode.TreeItem[] {
    const itemType = element ? treeItemMeta.get(element)?.itemType : undefined;

    if (!itemType) {
      return [
        createTreeItem(
          "root-clients",
          "Clients",
          vscode.TreeItemCollapsibleState.Expanded
        ),
        createTreeItem(
          "root-entries",
          "Recent Time Entries",
          vscode.TreeItemCollapsibleState.Collapsed
        ),
        createTreeItem(
          "root-invoices",
          "Invoices",
          vscode.TreeItemCollapsibleState.Collapsed
        ),
      ];
    }

    switch (itemType) {
      case "root-clients":
        return this.clientRepo.listActive().map((c) =>
          createTreeItem(
            "client",
            c.name,
            vscode.TreeItemCollapsibleState.Collapsed,
            c.id
          )
        );
      case "client": {
        const clientId = treeItemMeta.get(element!)?.dataId;
        if (!clientId) {
          return [];
        }
        return this.projectRepo.listByClient(clientId).map((p) =>
          createTreeItem(
            "project",
            p.name,
            vscode.TreeItemCollapsibleState.None,
            p.id
          )
        );
      }
      case "root-entries":
        return this.timeEntryRepo.listRecent(20).map((e) => {
          const client = this.clientRepo.getById(e.clientId);
          const item = createTreeItem(
            "entry",
            `${formatDate(fromIsoDate(e.workDate))} — ${e.description} (${e.hoursDecimal.toFixed(2)}h)`,
            vscode.TreeItemCollapsibleState.None,
            e.id
          );
          item.description = client?.name;
          item.iconPath = e.billed
            ? new vscode.ThemeIcon("check")
            : new vscode.ThemeIcon("clock");
          return item;
        });
      case "root-invoices":
        return this.invoiceRepo.listAll().slice(0, 30).map((inv) => {
          const client = this.clientRepo.getById(inv.clientId);
          const item = createTreeItem(
            "invoice",
            `${inv.invoiceNumber} — $${centsToDollars(inv.totalCents)}`,
            vscode.TreeItemCollapsibleState.None,
            inv.id
          );
          item.description = client?.name;
          item.iconPath = new vscode.ThemeIcon("file-pdf");
          return item;
        });
      default:
        return [];
    }
  }
}
