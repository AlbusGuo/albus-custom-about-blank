import { type FieldOptions } from "./field";
import { pad, segmentedField, type Segment } from "./segments";

export function timeMinutes(value: string, allowEnd = false): number | null {
  if (allowEnd && value === "24:00") return 1440;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export const timeText = (minutes: number) => pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);

export function createTimeField(parent: HTMLElement, options: FieldOptions & {
  allowEnd?: boolean;
  hour12?: boolean;
}) {
  const win = parent.ownerDocument.defaultView!;
  let hour12 = options.hour12;
  if (hour12 === undefined) {
    let override: string | null = null;
    try { override = win.localStorage.getItem("24-hour-time"); } catch { /* 离线沙箱可能不开放存储 */ }
    hour12 = override === "false" || (override !== "true" &&
      !!new Intl.DateTimeFormat(win.navigator.language, { hour: "numeric" }).resolvedOptions().hour12);
  }
  let hour = 0, minute = 0;
  const setHour = (n: number) => {
    hour = n;
    if (hour === 24) minute = 0;
  };
  const parse = (text: string) => {
    const n = timeMinutes(text, options.allowEnd);
    if (n === null) return false;
    hour = Math.floor(n / 60);
    minute = n % 60;
    return true;
  };
  const period = (n: number) => n < 12 ? "上午" : "下午";
  const maxHour = options.allowEnd ? 24 : 23;
  const parts: Segment[] = [{
    name: "小时", min: hour12 ? 1 : 0, suffix: ":",
    max: () => hour12 && hour !== 24 ? 12 : maxHour,
    read: () => hour12 && hour !== 24 ? hour % 12 || 12 : hour,
    write: n => setHour(hour12 && hour !== 24 ? n % 12 + (hour >= 12 ? 12 : 0) : n),
    list: {
      count: maxHour + 1, read: () => hour, write: setHour,
      text: n => hour12 && n < 24 ? period(n) + " " + pad(n % 12 || 12) : pad(n),
    },
  }, {
    name: "分钟", min: 0, max: () => hour === 24 ? 0 : 59, step: 5, capacity: 59,
    read: () => minute, write(n) { minute = n; },
  }];
  if (hour12) parts.push({
    name: "时段", min: 0, max: () => 1, list: false, hidden: () => hour === 24,
    read: () => Number(hour >= 12), text: n => period(n * 12),
    write: n => setHour(hour % 12 + n * 12),
  });
  return segmentedField(parent, options, "time", parts, () => pad(hour) + ":" + pad(minute), parse);
}
