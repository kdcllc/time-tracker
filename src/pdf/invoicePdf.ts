import { PDFDocument, PDFImage, StandardFonts, rgb } from "pdf-lib";
import { CompanySettings, Client, InvoicePreviewLine } from "../types";
import { CompanyLogo, fitLogoDimensions } from "../utils/companyLogo";
import { centsToDollars, formatDate, fromIsoDate } from "../utils/dates";

export interface InvoicePdfInput {
  company: CompanySettings;
  client: Client;
  invoiceNumber: string;
  invoiceDate: Date;
  periodStart: string;
  periodEnd: string;
  rateCents: number;
  lines: InvoicePreviewLine[];
  logo?: CompanyLogo;
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 50;
const LOGO_MAX_WIDTH = 120;
const LOGO_MAX_HEIGHT = 60;

export async function generateInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0, 0, 0);
  let y = PAGE_HEIGHT - MARGIN;
  let logoBottomY = y;

  if (input.logo) {
    let embedded: PDFImage;
    if (input.logo.kind === "png") {
      embedded = await doc.embedPng(input.logo.bytes);
    } else {
      embedded = await doc.embedJpg(input.logo.bytes);
    }
    const fitted = fitLogoDimensions(
      input.logo.width,
      input.logo.height,
      LOGO_MAX_WIDTH,
      LOGO_MAX_HEIGHT
    );
    const logoY = y - fitted.height;
    page.drawImage(embedded, {
      x: MARGIN,
      y: logoY,
      width: fitted.width,
      height: fitted.height,
    });
    logoBottomY = logoY - 12;
  }

  const drawTextAt = (
    text: string,
    x: number,
    yPos: number,
    size: number,
    bold = false,
    maxWidth?: number
  ) => {
    if (!text) {
      return;
    }
    const f = bold ? fontBold : font;
    page.drawText(text, { x, y: yPos, size, font: f, color: black, maxWidth });
  };

  // Title
  drawTextAt("Invoice", PAGE_WIDTH / 2 - 30, y, 18, true);
  y = logoBottomY;

  // Company block (left)
  drawTextAt(input.company.name, MARGIN, y, 11, true);
  y -= 14;
  if (input.company.addressLine1) {
    drawTextAt(input.company.addressLine1, MARGIN, y, 10);
    y -= 12;
  }
  if (input.company.addressLine2) {
    drawTextAt(input.company.addressLine2, MARGIN, y, 10);
    y -= 12;
  }
  if (input.company.email) {
    drawTextAt(input.company.email, MARGIN, y, 10);
    y -= 12;
  }
  y -= 16;

  // Right header block
  const rightX = 340;
  let rightY = PAGE_HEIGHT - MARGIN - 36;
  const drawRight = (label: string, value: string) => {
    page.drawText(label, { x: rightX, y: rightY, size: 9, font, color: black });
    page.drawText(value, { x: rightX + 80, y: rightY, size: 9, font: fontBold, color: black });
    rightY -= 14;
  };
  drawRight("Date:", formatDate(input.invoiceDate));
  drawRight("Invoice #:", input.invoiceNumber);
  drawRight("Customer ID:", input.client.customerId || "—");

  // Bill to
  y -= 10;
  drawTextAt("To:", MARGIN, y, 10, true);
  y -= 14;
  if (input.client.email) {
    drawTextAt(input.client.email, MARGIN, y, 10);
    y -= 12;
  }
  drawTextAt(input.client.name, MARGIN, y, 10, true);
  y -= 12;
  if (input.client.addressLine1) {
    drawTextAt(input.client.addressLine1, MARGIN, y, 10);
    y -= 12;
  }
  if (input.client.addressLine2) {
    drawTextAt(input.client.addressLine2, MARGIN, y, 10);
    y -= 12;
  }
  if (input.client.cityStateZip) {
    drawTextAt(input.client.cityStateZip, MARGIN, y, 10);
    y -= 12;
  }
  if (input.client.phone) {
    drawTextAt(input.client.phone, MARGIN, y, 10);
    y -= 12;
  }

  y -= 16;
  const periodStartFmt = formatDate(fromIsoDate(input.periodStart));
  const periodEndFmt = formatDate(fromIsoDate(input.periodEnd));
  const rateStr = `$${(input.rateCents / 100).toFixed(2)}`;

  page.drawText(`Start Date: ${periodStartFmt}`, { x: MARGIN, y, size: 9, font, color: black });
  page.drawText(`End Date: ${periodEndFmt}`, { x: 200, y, size: 9, font, color: black });
  page.drawText(`Rate per hour: ${rateStr}`, { x: 380, y, size: 9, font, color: black });
  y -= 28;

  // Table header
  const colDate = MARGIN;
  const colDesc = MARGIN + 70;
  const colHours = 400;
  const colTotal = 480;

  page.drawText("Date", { x: colDate, y, size: 9, font: fontBold, color: black });
  page.drawText("Description", { x: colDesc, y, size: 9, font: fontBold, color: black });
  page.drawText("Hours", { x: colHours, y, size: 9, font: fontBold, color: black });
  page.drawText("Line Total", { x: colTotal, y, size: 9, font: fontBold, color: black });
  y -= 6;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 0.5,
    color: black,
  });
  y -= 16;

  const includedLines = input.lines.filter((l) => l.included);
  let totalHours = 0;
  let totalCents = 0;

  for (const line of includedLines) {
    totalHours += line.hoursDecimal;
    totalCents += line.lineTotalCents;
    const dateFmt = formatDate(fromIsoDate(line.workDate));
    page.drawText(dateFmt, { x: colDate, y, size: 9, font, color: black });
    page.drawText(line.description.slice(0, 48), {
      x: colDesc,
      y,
      size: 9,
      font,
      color: black,
      maxWidth: 310,
    });
    page.drawText(line.hoursDecimal.toFixed(2), {
      x: colHours,
      y,
      size: 9,
      font,
      color: black,
    });
    page.drawText(`$${centsToDollars(line.lineTotalCents)}`, {
      x: colTotal,
      y,
      size: 9,
      font,
      color: black,
    });
    y -= 16;
    if (y < 120) {
      break;
    }
  }

  y -= 12;
  page.drawText(`Total Hours: ${totalHours.toFixed(2)}`, {
    x: colHours - 40,
    y,
    size: 10,
    font: fontBold,
    color: black,
  });
  page.drawText(`$${centsToDollars(totalCents)}`, {
    x: colTotal,
    y,
    size: 10,
    font: fontBold,
    color: black,
  });
  y -= 14;
  page.drawText("Total:", { x: colHours, y, size: 10, font: fontBold, color: black });

  y -= 40;
  page.drawText(input.company.paymentInstructions, {
    x: MARGIN,
    y,
    size: 9,
    font,
    color: black,
    maxWidth: PAGE_WIDTH - 2 * MARGIN,
  });
  y -= 20;
  page.drawText("Thank you for your business!", {
    x: MARGIN,
    y,
    size: 10,
    font: fontBold,
    color: black,
  });

  return doc.save();
}

export function computeInvoiceTotals(lines: InvoicePreviewLine[]): {
  totalHours: number;
  totalCents: number;
} {
  let totalHours = 0;
  let totalCents = 0;
  for (const line of lines.filter((l) => l.included)) {
    totalHours += line.hoursDecimal;
    totalCents += line.lineTotalCents;
  }
  return {
    totalHours: Math.round(totalHours * 100) / 100,
    totalCents,
  };
}

export function formatInvoiceNumber(slug: string, year: number, sequence: number): string {
  return `${slug}-${year}${String(sequence).padStart(4, "0")}`;
}
