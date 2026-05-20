import { IInvoiceRepository } from "../core/ports";
import { InvoicePreviewLine, TimeEntry } from "../types";
import { formatInvoiceNumber } from "../pdf/invoicePdf";
import { getWeekRange, toIsoDate } from "../utils/dates";

export interface InvoicePeriod {
  start: string;
  end: string;
}

export class InvoiceDraftService {
  constructor(private readonly invoices: IInvoiceRepository) {}

  resolvePeriod(
    reference: Date,
    weekOffset: number,
    weekStartsOn: "monday" | "sunday"
  ): InvoicePeriod {
    const { start, end } = getWeekRange(reference, weekOffset, weekStartsOn);
    return { start: toIsoDate(start), end: toIsoDate(end) };
  }

  buildPreviewLines(entries: TimeEntry[], rateCents: number): InvoicePreviewLine[] {
    return entries.map((e) => ({
      timeEntryId: e.id,
      workDate: e.workDate,
      description: e.description,
      hoursDecimal: e.hoursDecimal,
      lineTotalCents: Math.round(e.hoursDecimal * rateCents),
      included: true,
    }));
  }

  allocateInvoiceNumber(clientSlug: string, invoiceDate: Date): string {
    const year = invoiceDate.getFullYear();
    const sequence = this.invoices.nextSequence(clientSlug, year);
    return formatInvoiceNumber(clientSlug, year, sequence);
  }
}
