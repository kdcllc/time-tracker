import { IInvoicePdfGenerator } from "../../core/ports";
import { InvoicePdfInput, generateInvoicePdf } from "../../pdf/invoicePdf";

export class PdfLibInvoiceGenerator implements IInvoicePdfGenerator {
  generate(input: InvoicePdfInput): Promise<Uint8Array> {
    return generateInvoicePdf(input);
  }
}
