import * as vscode from "vscode";
import { IExtensionConfiguration, IUserPrompt } from "../core/ports";
import {
  formatDate,
  fromIsoDate,
  isValidPeriod,
  parseDateInput,
  toIsoDate,
} from "../utils/dates";
import { InvoiceDraftService, InvoicePeriod } from "./invoiceDraftService";

type PeriodQuickPickItem = vscode.QuickPickItem & {
  period?: InvoicePeriod;
  custom?: boolean;
};

function formatPeriodLabel(title: string, period: InvoicePeriod): string {
  const start = formatDate(fromIsoDate(period.start));
  const end = formatDate(fromIsoDate(period.end));
  return `${title} (${start} – ${end})`;
}

export function buildPresetPeriodItems(
  draftService: InvoiceDraftService,
  reference: Date,
  weekStartsOn: "monday" | "sunday"
): { previous: PeriodQuickPickItem; current: PeriodQuickPickItem } {
  const previousPeriod = draftService.resolvePeriod(reference, -1, weekStartsOn);
  const currentPeriod = draftService.resolvePeriod(reference, 0, weekStartsOn);
  return {
    previous: {
      label: formatPeriodLabel("Previous work week", previousPeriod),
      period: previousPeriod,
    },
    current: {
      label: formatPeriodLabel("Current work week", currentPeriod),
      period: currentPeriod,
    },
  };
}

export async function pickInvoicePeriod(
  prompt: IUserPrompt,
  configuration: IExtensionConfiguration,
  draftService: InvoiceDraftService
): Promise<InvoicePeriod | undefined> {
  const config = configuration.get();
  const reference = new Date();
  const presets = buildPresetPeriodItems(draftService, reference, config.weekStartsOn);

  const items: PeriodQuickPickItem[] =
    config.defaultWorkWeek === "previous"
      ? [presets.previous, presets.current]
      : [presets.current, presets.previous];

  items.push({
    label: "Custom date range…",
    description: "Enter start and end dates",
    custom: true,
  });

  const picked = await prompt.showQuickPick(items, {
    placeHolder: "Select invoice period",
  });
  if (!picked) {
    return undefined;
  }

  if (picked.custom) {
    return pickCustomPeriod(prompt);
  }

  return picked.period;
}

async function pickCustomPeriod(prompt: IUserPrompt): Promise<InvoicePeriod | undefined> {
  const startIso = await promptIsoDate(prompt, "Period start (M/D/YYYY)", new Date());
  if (!startIso) {
    return undefined;
  }

  const defaultEnd = fromIsoDate(startIso);
  let endIso: string | undefined;
  while (endIso === undefined) {
    const candidate = await promptIsoDate(prompt, "Period end (M/D/YYYY)", defaultEnd);
    if (!candidate) {
      return undefined;
    }
    if (!isValidPeriod(startIso, candidate)) {
      prompt.showErrorMessage("End date must be on or after the start date.");
      continue;
    }
    endIso = candidate;
  }

  return { start: startIso, end: endIso };
}

async function promptIsoDate(
  prompt: IUserPrompt,
  message: string,
  defaultDate: Date
): Promise<string | undefined> {
  const dateStr = await prompt.showInputBox({
    prompt: message,
    value: defaultDate.toLocaleDateString("en-US"),
  });
  if (!dateStr) {
    return undefined;
  }
  const parsed = parseDateInput(dateStr);
  if (!parsed) {
    prompt.showErrorMessage("Invalid date. Use M/D/YYYY or YYYY-MM-DD.");
    return undefined;
  }
  return toIsoDate(parsed);
}
