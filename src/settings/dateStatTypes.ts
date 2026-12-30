import { Solar } from "lunar-typescript";
import isPlainObject from "../utils/isPlainObject";

export const FESTIVAL_STAT_ID = "festival";

export const DATE_STAT_TYPES = {
  anniversary: "anniversary",
  countdown: "countdown",
} as const;

export type DateStatType = typeof DATE_STAT_TYPES[keyof typeof DATE_STAT_TYPES];
export type DateRepeat = "once" | "weekly" | "monthly" | "yearly";

export interface DateStatDefinition {
  id: string;
  type: DateStatType;
  title: string;
  // 固定日期 YYYY-MM-DD, 每周 1 至 7, 每月 1 至 31 或 last, 每年 MM-DD.
  date: string;
  repeat?: DateRepeat;
}

export interface DateStatResult {
  label: string;
  days: number;
  phase: "past" | "today" | "future";
}

export const createDateStat = (): DateStatDefinition => ({
  id: `date-stat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  type: DATE_STAT_TYPES.anniversary,
  title: "",
  date: "",
});

const labels: Record<DateStatType, string> = {
  anniversary: "纪念日",
  countdown: "倒数日",
};

export const getDateStatTypeLabel = (type: DateStatType): string => labels[type];

const isDateStatDefinition = (value: unknown): value is DateStatDefinition => {
  if (!isPlainObject(value)) return false;
  return typeof value.id === "string"
    && typeof value.title === "string"
    && typeof value.date === "string"
    && (value.type === "anniversary" || value.type === "countdown")
    && (value.repeat === undefined || value.repeat === "once" || value.repeat === "weekly"
      || value.repeat === "monthly" || value.repeat === "yearly");
};

export function getDateStatItemId(stat: DateStatDefinition, index: number): string {
  return `date-${stat.id.trim() || index}`;
}

function readOrder(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

export function readDateStatSettings(raw: Record<string, unknown>) {
  const entries: unknown[] = Array.isArray(raw.dateStats) ? raw.dateStats : [];
  const dateStats = entries.filter(isDateStatDefinition);
  const statOrder = readOrder(raw.statOrder);
  const dateStatOrder = readOrder(raw.dateStatOrder);
  const hasFestival = entries.some(item => isPlainObject(item) && item.type === "festival");
  const showFestival = typeof raw.showFestival === "boolean" ? raw.showFestival : hasFestival;
  if (!hasFestival) return { dateStats, showFestival, statOrder, dateStatOrder };

  // 旧节日占用自定义日期的槽位. 先转换旧索引和稳定 ID, 再按原列表补齐未拖排的项目.
  const aliases = new Map<string, string>();
  const originalOrder: string[] = [];
  let dateIndex = 0;
  entries.forEach((item, index) => {
    let id: string;
    if (isDateStatDefinition(item)) {
      id = getDateStatItemId(item, dateIndex++);
    } else if (isPlainObject(item) && item.type === "festival") {
      id = FESTIVAL_STAT_ID;
      if (typeof item.id === "string" && item.id.trim()) aliases.set(`date-${item.id.trim()}`, id);
    } else return;
    aliases.set(`date-${index}`, id);
    originalOrder.push(id);
  });
  const saved = [...statOrder, ...dateStatOrder].map(id => aliases.get(id) ?? id);
  return {
    dateStats, showFestival,
    statOrder: Array.from(new Set([...saved, ...originalOrder])),
    dateStatOrder: [],
  };
}

// 只取本地年月日. 用 UTC 零点表示日历日期, 避免夏令时和年份 1 至 99 的构造偏移.
const dayMs = 86_400_000;
const calendarDate = (year: number, month: number, day: number): Date => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
};

const localDay = (now: Date): Date => calendarDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const todayKey = (now = new Date()): string => localDay(now).toISOString().slice(0, 10);

const dateOffset = (stat: DateStatDefinition, today: Date): number | null => {
  const value = stat.date.trim();
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + 1;
  const daysUntil = (target: Date): number => (target.getTime() - today.getTime()) / dayMs;

  // 旧倒数日即使保存了完整日期, 也一直按月日逐年重复.
  const repeat = stat.type === "anniversary" ? "once" : stat.repeat ?? "yearly";
  switch (repeat) {
    case "once": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const [y, m, d] = value.split("-").map(Number);
      const target = calendarDate(y, m, d);
      if (!y || target.getUTCMonth() + 1 !== m || target.getUTCDate() !== d) return null;
      return daysUntil(target);
    }
    case "weekly":
      return /^[1-7]$/.test(value) ? (Number(value) + 7 - today.getUTCDay()) % 7 : null;
    case "monthly": {
      if (value === "last") return daysUntil(calendarDate(year, month + 1, 0));
      if (!/^([1-9]|[12]\d|3[01])$/.test(value)) return null;
      const day = Number(value);
      // RFC 5545: 跳过不存在的日期. 两个相邻月中至少一个有 31 天.
      for (let i = 0; i <= 2; i++) {
        const target = calendarDate(year, month + i, day);
        if (target.getUTCDate() === day && target >= today) return daysUntil(target);
      }
      return null;
    }
    case "yearly": {
      const matched = /^(?:\d{4}-)?(\d{2})-(\d{2})$/.exec(value);
      if (!matched) return null;
      const m = Number(matched[1]);
      const d = Number(matched[2]);
      // 跨过非闰世纪年时, 两次 2 月 29 日最长相隔 8 年.
      for (let i = 0; i <= 8; i++) {
        const target = calendarDate(year + i, m, d);
        if (target.getUTCMonth() + 1 === m && target.getUTCDate() === d && target >= today) {
          return daysUntil(target);
        }
      }
      return null;
    }
  }
};

type Festival = { from: number; target: number; label: string };
let festivalCache: Festival | null = null;

const findFestival = (today: Date): Festival | null => {
  const start = today.getTime();
  try {
    let solar = Solar.fromYmd(today.getUTCFullYear(), today.getUTCMonth() + 1, today.getUTCDate());
    // 最迟在下一次元旦停止. 只取主要节日和指定节气, 不依赖年度放假安排.
    for (let days = 0; days <= 366; days++, solar = solar.next(1)) {
      const lunar = solar.getLunar();
      const names = [...solar.getFestivals(), ...lunar.getFestivals()];
      const term = lunar.getJieQi();
      if (term === "清明") names.push("清明节");
      if (term === "冬至") names.push(term);
      if (names.length === 0) continue;
      return { from: start, target: start + days * dayMs, label: names.join("·") };
    }
  } catch {
    // 历法库不接受的日期不能中断其余统计项的渲染.
    return null;
  }
  return null;
};

export const getFestivalResult = (now = new Date()): DateStatResult | null => {
  if (!Number.isFinite(now.getTime())) return null;
  const today = localDay(now);
  const start = today.getTime();
  if (!festivalCache || start < festivalCache.from || start > festivalCache.target) {
    festivalCache = findFestival(today);
  }
  if (!festivalCache) return null;
  const days = (festivalCache.target - start) / dayMs;
  return { label: festivalCache.label, days, phase: days ? "future" : "today" };
};

export const getDateStatResult = (stat: DateStatDefinition, now = new Date()): DateStatResult | null => {
  if (!Number.isFinite(now.getTime())) return null;
  const today = localDay(now);
  const label = stat.title.trim();
  if (!label) return null;
  const offset = dateOffset(stat, today);
  if (offset === null) return null;
  return {
    label,
    days: Math.abs(offset),
    phase: offset < 0 ? "past" : offset > 0 ? "future" : "today",
  };
};

export const isDateStatComplete = (stat: DateStatDefinition, now = new Date()): boolean => {
  const result = getDateStatResult(stat, now);
  return result !== null && (stat.type !== "anniversary" || result.phase !== "future");
};
