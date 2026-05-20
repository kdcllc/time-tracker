import { IInvoicePreview } from "../../core/ports";
import { InvoicePreviewPanel } from "../../views/invoicePreviewPanel";

export class VsCodeInvoicePreview implements IInvoicePreview {
  show(
    ...args: Parameters<IInvoicePreview["show"]>
  ): ReturnType<IInvoicePreview["show"]> {
    return InvoicePreviewPanel.show(...args);
  }
}
