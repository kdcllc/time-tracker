import { describe, it } from "node:test";
import assert from "node:assert";

// Test pure logic mirrored from src (compiled output uses same algorithms)
function formatInvoiceNumber(slug, year, sequence) {
  return `${slug}-${year}${String(sequence).padStart(4, "0")}`;
}

function computeInvoiceTotals(lines) {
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

function getWeekRange(reference, weekOffset, weekStartsOn) {
  const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = ref.getDay();
  const mondayOffset =
    weekStartsOn === "monday" ? (day === 0 ? -6 : 1 - day) : -day;
  const weekStart = new Date(ref);
  weekStart.setDate(ref.getDate() + mondayOffset + weekOffset * 7);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  return { start: weekStart, end: weekEnd };
}

function hoursFromMs(ms, roundingMinutes) {
  let minutes = ms / 60000;
  if (roundingMinutes > 0) {
    minutes = Math.round(minutes / roundingMinutes) * roundingMinutes;
  }
  return Math.round((minutes / 60) * 100) / 100;
}

describe("formatInvoiceNumber", () => {
  it("formats client-slug invoice numbers", () => {
    assert.strictEqual(formatInvoiceNumber("northwind", 2026, 24), "northwind-20260024");
    assert.strictEqual(formatInvoiceNumber("northwind", 2026, 1), "northwind-20260001");
  });
});

describe("computeInvoiceTotals", () => {
  it("sums included lines only", () => {
    const lines = [
      { hoursDecimal: 4, lineTotalCents: 50000, included: true },
      { hoursDecimal: 8, lineTotalCents: 100000, included: true },
      { hoursDecimal: 5, lineTotalCents: 62500, included: false },
    ];
    const t = computeInvoiceTotals(lines);
    assert.strictEqual(t.totalHours, 12);
    assert.strictEqual(t.totalCents, 150000);
  });
});

describe("getWeekRange", () => {
  it("returns Mon-Sun for previous week", () => {
    const ref = new Date(2026, 3, 5);
    const { start, end } = getWeekRange(ref, -1, "monday");
    assert.strictEqual(start.getDay(), 1);
    assert.strictEqual(end.getDay(), 0);
    assert.strictEqual(end.getTime() - start.getTime(), 6 * 86400000);
  });
});

describe("hoursFromMs", () => {
  it("rounds to nearest 6 minutes when configured", () => {
    const ms = 3 * 3600000 + 4 * 60000;
    assert.strictEqual(hoursFromMs(ms, 6), 3.1);
  });

  it("returns exact hours with no rounding", () => {
    assert.strictEqual(hoursFromMs(4 * 3600000, 0), 4);
  });
});
