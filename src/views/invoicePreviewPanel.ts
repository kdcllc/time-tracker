import * as vscode from "vscode";
import { Client, InvoicePreviewLine } from "../types";
import { centsToDollars, formatDate, fromIsoDate } from "../utils/dates";
import { computeInvoiceTotals } from "../pdf/invoicePdf";

export interface InvoicePreviewResult {
  lines: InvoicePreviewLine[];
}

export class InvoicePreviewPanel {
  private static currentPanel: InvoicePreviewPanel | undefined;

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    private readonly resolve: (result: InvoicePreviewResult | undefined) => void,
    private lines: InvoicePreviewLine[]
  ) {
    this.panel.onDidDispose(() => {
      InvoicePreviewPanel.currentPanel = undefined;
      this.resolve(undefined);
    });
    this.panel.webview.onDidReceiveMessage((msg) => {
      if (msg.type === "toggle") {
        const line = this.lines.find((l) => l.timeEntryId === msg.id);
        if (line) {
          line.included = msg.included;
          this.panel.webview.html = this.getHtml();
        }
      } else if (msg.type === "confirm") {
        this.resolve({ lines: this.lines });
        this.panel.dispose();
      } else if (msg.type === "cancel") {
        this.resolve(undefined);
        this.panel.dispose();
      }
    });
  }

  private clientName = "";
  private periodStart = "";
  private periodEnd = "";
  private rateCents = 0;

  static show(
    client: Client,
    periodStart: string,
    periodEnd: string,
    rateCents: number,
    lines: InvoicePreviewLine[]
  ): Promise<InvoicePreviewResult | undefined> {
    if (InvoicePreviewPanel.currentPanel) {
      InvoicePreviewPanel.currentPanel.panel.dispose();
    }

    return new Promise((resolve) => {
      const panel = vscode.window.createWebviewPanel(
        "timeTrackerInvoicePreview",
        `Invoice Preview — ${client.name}`,
        vscode.ViewColumn.One,
        { enableScripts: true, retainContextWhenHidden: true }
      );

      const instance = new InvoicePreviewPanel(
        panel,
        resolve,
        lines.map((l) => ({ ...l }))
      );
      instance.clientName = client.name;
      instance.periodStart = periodStart;
      instance.periodEnd = periodEnd;
      instance.rateCents = rateCents;
      instance.panel.webview.html = instance.getHtml();
      InvoicePreviewPanel.currentPanel = instance;
    });
  }

  private getHtml(): string {
    const { totalHours, totalCents } = computeInvoiceTotals(this.lines);
    const rows = this.lines
      .map(
        (l) => `
      <tr>
        <td><input type="checkbox" ${l.included ? "checked" : ""} data-id="${l.timeEntryId}" class="line-toggle" /></td>
        <td>${formatDate(fromIsoDate(l.workDate))}</td>
        <td>${escapeHtml(l.description)}</td>
        <td class="num">${l.hoursDecimal.toFixed(2)}</td>
        <td class="num">$${centsToDollars(l.lineTotalCents)}</td>
      </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: var(--vscode-font-family); padding: 16px; color: var(--vscode-foreground); }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid var(--vscode-panel-border); }
    .num { text-align: right; }
    .totals { font-weight: bold; margin-top: 16px; }
    button { margin-right: 8px; padding: 8px 16px; cursor: pointer; }
    .primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; }
    .secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: none; }
  </style>
</head>
<body>
  <h2>Invoice Preview — ${escapeHtml(this.clientName)}</h2>
  <p>Period: ${formatDate(fromIsoDate(this.periodStart))} – ${formatDate(fromIsoDate(this.periodEnd))} &nbsp;|&nbsp; Rate: $${(this.rateCents / 100).toFixed(2)}/hr</p>
  <p>Uncheck lines to exclude from this invoice.</p>
  <table>
    <thead>
      <tr><th></th><th>Date</th><th>Description</th><th>Hours</th><th>Line Total</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    Total Hours: ${totalHours.toFixed(2)} &nbsp;|&nbsp; Total: $${centsToDollars(totalCents)}
  </div>
  <div style="margin-top: 24px;">
    <button class="primary" id="confirm">Generate Invoice</button>
    <button class="secondary" id="cancel">Cancel</button>
  </div>
  <script>
    const vscode = acquireVsCodeApi();
    document.querySelectorAll('.line-toggle').forEach(el => {
      el.addEventListener('change', e => {
        vscode.postMessage({ type: 'toggle', id: parseInt(e.target.dataset.id), included: e.target.checked });
      });
    });
    document.getElementById('confirm').addEventListener('click', () => vscode.postMessage({ type: 'confirm' }));
    document.getElementById('cancel').addEventListener('click', () => vscode.postMessage({ type: 'cancel' }));
  </script>
</body>
</html>`;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
