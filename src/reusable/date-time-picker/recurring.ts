import { type FieldOptions } from "./field";
import { pad, segmentedField, type Segment } from "./segments";

export function createRecurringDateField(parent: HTMLElement, options: FieldOptions & {
  repeat: "monthly" | "yearly";
}) {
  const annual = options.repeat === "yearly";
  const last = 32;
  let month: number | null = null;
  let day: number | null = null;
  const maxDay = (m: number | null) => m ? new Date(Date.UTC(2000, m, 0)).getUTCDate() : 31;
  const parse = (value: string) => {
    if (!value) {
      month = day = null;
      return true;
    }
    if (annual) {
      const match = /^(?:\d{4}-)?(\d{1,2})[-/](\d{1,2})$/.exec(value);
      if (!match) return false;
      const m = Number(match[1]), d = Number(match[2]);
      if (m < 1 || m > 12 || d < 1 || d > maxDay(m)) return false;
      month = m;
      day = d;
    } else {
      if (value !== "last" && !/^(?:0?[1-9]|[12]\d|3[01])$/.test(value)) return false;
      day = value === "last" ? last : Number(value);
    }
    return true;
  };
  const parts: Segment[] = [];
  if (annual) parts.push({
    name: "月份", suffix: "月", text: String, min: 1, max: () => 12, read: () => month,
    write(m) {
      month = m;
      if (day && day > maxDay(m)) day = null;
    },
  });
  parts.push({
    name: "日期", suffix: "日", text: String, min: 1, max: () => annual ? maxDay(month) : last,
    capacity: annual ? 31 : last, lastLabel: annual ? undefined : "最后一天",
    read: () => day, write(n) { day = n; },
  });
  const serialize = () => {
    if (!day || (annual && !month)) return "";
    if (month) return pad(month) + "-" + pad(day);
    return day === last ? "last" : String(day);
  };
  return segmentedField(parent, options, "partial", parts, serialize, parse);
}
