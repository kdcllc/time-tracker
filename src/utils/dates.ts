export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${m}/${day}/${y}`;
}

export function parseDateInput(input: string): Date | null {
  const trimmed = input.trim();
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (slash) {
    const month = parseInt(slash[1], 10) - 1;
    const day = parseInt(slash[2], 10);
    const year = parseInt(slash[3], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) {
      return d;
    }
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    const d = new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
    if (!isNaN(d.getTime())) {
      return d;
    }
  }
  return null;
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Inclusive ISO date range (YYYY-MM-DD sorts lexicographically). */
export function isValidPeriod(startIso: string, endIso: string): boolean {
  return startIso <= endIso;
}

export function getWeekRange(
  reference: Date,
  weekOffset: number,
  weekStartsOn: "monday" | "sunday"
): { start: Date; end: Date } {
  const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = ref.getDay();
  const mondayOffset = weekStartsOn === "monday" ? (day === 0 ? -6 : 1 - day) : -day;
  const weekStart = new Date(ref);
  weekStart.setDate(ref.getDate() + mondayOffset + weekOffset * 7);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  return { start: weekStart, end: weekEnd };
}

export function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function hoursFromMs(ms: number, roundingMinutes: number): number {
  let minutes = ms / 60000;
  if (roundingMinutes > 0) {
    minutes = Math.round(minutes / roundingMinutes) * roundingMinutes;
  }
  return Math.round((minutes / 60) * 100) / 100;
}

export function centsToDollars(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function slugify(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9]+/g, "")
    .replace(/^./, (c) => c.toUpperCase()) || "Client";
}
