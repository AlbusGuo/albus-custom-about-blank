export type Period = "day" | "week" | "month" | "year";

// 只在读取今天时使用本地时区. 网格以日序运算, 不受夏令时及 1 至 99 年的构造偏移影响.
const dayMs = 86400000;
export const stamp = (year: number, month: number, day = 1) =>
  new Date(0).setUTCFullYear(year, month, day) / dayMs;
export const asDate = (n: number) => new Date(n * dayMs);
export const iso = (n: number) => asDate(n).toISOString().slice(0, 10);
export const monday = (n: number) => n - (asDate(n).getUTCDay() + 6) % 7;

export function today(): string {
  const now = new Date();
  return iso(stamp(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && iso(time / dayMs) === value;
}

export function numberOf(value?: string): number | undefined {
  return value && validDate(value) ? Date.parse(value) / dayMs : undefined;
}

export function shift(n: number, months: number): number {
  const date = asDate(n);
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  return Math.min(stamp(y, m, date.getUTCDate()), stamp(y, m + 1, 0));
}

const firstThursday = (year: number, month: number) => monday(stamp(year, month, 4)) + 3;
const lastDay = (year: number, month: number) => asDate(stamp(year, month + 1, 0)).getUTCDate();

// 每一周只归在星期四所在月. 以周一为结果, 统计和文件仍使用实际日期.
export function dateParts(mode: Period, n: number): number[] {
  const d = asDate(mode === "week" ? monday(n) + 3 : n);
  const parts = [d.getUTCFullYear()];
  if (mode !== "year") parts.push(d.getUTCMonth() + 1);
  if (mode === "day") parts.push(d.getUTCDate());
  if (mode === "week") parts.push(Math.ceil(d.getUTCDate() / 7));
  return parts;
}

export function lastPart(mode: Period, year: number, month: number): number {
  return mode === "week"
    ? (firstThursday(year, month) - firstThursday(year, month - 1)) / 7
    : lastDay(year, month - 1);
}

// 月/年选择保留原日期, 月末夹取. 改较大单位时只夹取较小单位, 直接键入越界值则拒绝.
export function fromParts(mode: Period, parts: number[], reference: number, clamp: boolean): number | undefined {
  const anchor = asDate(reference);
  const [year, month = anchor.getUTCMonth() + 1, part = anchor.getUTCDate()] = parts;
  if (year < 1 || year > 9999 || month < 1 || month > 12 || part < 1) return;
  const limit = lastPart(mode, year, month);
  if (part > limit && !clamp && parts.length === 3) return;
  const value = Math.min(part, limit);
  return mode === "week"
    ? firstThursday(year, month - 1) - 3 + 7 * (value - 1)
    : stamp(year, month - 1, value);
}

export function stepPart(mode: Period, n: number, index: number, delta: number): number | undefined {
  if (index === 2) return mode === "week" ? monday(n) + 7 * delta : n + delta;
  if (mode !== "week") return shift(n, delta * (index ? 1 : 12));
  const target = shift(monday(n) + 3, delta * (index ? 1 : 12));
  const parts = dateParts("month", target);
  parts.push(dateParts("week", n)[2]);
  return fromParts(mode, parts, n, true);
}

export function pastePeriod(mode: Period, text: string, reference: number): number | undefined {
  const raw = text.trim().normalize("NFKC");
  const full = /^(\d{4})(?:[-/.](\d{1,2})[-/.](\d{1,2})|年(\d{1,2})月(\d{1,2})日?)$/.exec(raw);
  if (full) {
    const n = fromParts("day", [+full[1], +(full[2] ?? full[4]), +(full[3] ?? full[5])], reference, false);
    if (n === undefined) return;
    return mode === "week" ? monday(n) : fromParts(mode, dateParts(mode, n), reference, false);
  }
  if (mode === "day") return;
  const pattern = mode === "year" ? /^(\d{4})年?$/
    : mode === "month" ? /^(\d{4})[-/.年](\d{1,2})月?$/
    : /^(\d{4})年(\d{1,2})月(\d)周$/;
  const match = pattern.exec(raw);
  if (match) return fromParts(mode, match.slice(1).map(Number), reference, false);
}
