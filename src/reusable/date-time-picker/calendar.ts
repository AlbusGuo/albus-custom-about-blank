import { setIcon } from "obsidian";

import { asDate, dateParts, iso, monday, numberOf, shift, stamp, today, type Period } from "./civil";
export { today, validDate, type Period } from "./civil";
export interface CalendarOptions {
  value: string;
  mode?: Period;
  min?: string;
  max?: string;
  range?: readonly [string, string];
  onSelect: (iso: string) => void;
}

export function renderCalendar(parent: HTMLElement, options: CalendarOptions): () => void {
  const mode = options.mode ?? "day";
  const daily = mode === "day" || mode === "week";
  const stride = daily ? 1 : mode === "month" ? 12 : 120;
  const lower = numberOf(options.min) ?? stamp(1, 0);
  const upper = numberOf(options.max) ?? stamp(9999, 11, 31);
  const current = numberOf(today())!;
  const chosen = numberOf(options.value);
  const from = numberOf(options.range?.[0]);
  const to = numberOf(options.range?.[1]);
  const clamp = (day: number) => Math.max(lower, Math.min(day, upper));
  const base = clamp(chosen ?? current);
  let cursor = mode === "week" ? clamp(monday(base) + 3) : base;

  const prefix = "albus-custom-about-blank-dt-";
  const root = parent.createDiv({ cls: prefix + "calendar" });
  root.dataset.mode = mode;
  const header = root.createDiv({ cls: prefix + "head" });
  const grid = root.createDiv({ cls: prefix + "grid" });
  const navigation = new Map<HTMLButtonElement, number>();
  const buttons: HTMLButtonElement[] = [];
  const nav = (delta: number, name: string, icon: string) => {
    const button = header.createEl("button", {
      cls: "clickable-icon", attr: { type: "button", "aria-label": name },
    });
    setIcon(button, icon);
    navigation.set(button, delta);
    button.onclick = () => browse(delta);
  };
  const unit = daily ? "个月" : mode === "month" ? "年" : "个十年";
  if (daily) nav(-12, "上一年", "chevrons-left");
  nav(-stride, "上一" + unit, "chevron-left");
  const heading = header.createSpan({ cls: prefix + "title", attr: { "aria-live": "polite" } });
  nav(stride, "下一" + unit, "chevron-right");
  if (daily) nav(12, "下一年", "chevrons-right");

  // 按每个选项覆盖的闭区间判断选中与可用状态. 月和年保留原始日期, 月末自动收敛.
  function cell(first: number, last: number, label: string, adjacent = false, target = first) {
    const b = grid.createEl("button", {
      cls: "clickable-icon " + prefix + "cell", attr: { type: "button", "aria-label": label },
    });
    buttons.push(b);
    b.tabIndex = -1;
    const includes = (n?: number) => n !== undefined && first <= n && n <= last;
    const selected = includes(chosen);
    b.classList.toggle("is-adjacent", adjacent);
    b.classList.toggle("is-selected", selected);
    b.setAttribute("aria-pressed", String(selected));
    if (includes(current)) {
      b.classList.add("is-today");
      b.setAttribute("aria-current", "date");
    }
    if (from !== undefined && to !== undefined && first <= to && last >= from) {
      b.classList.add("is-range");
      b.classList.toggle("is-start", includes(from));
      b.classList.toggle("is-end", includes(to));
    }
    b.disabled = target < lower || target > upper || !includes(target);
    if (!b.disabled) {
      const date = iso(target);
      b.dataset.date = date;
      b.onclick = () => options.onSelect(date);
      if (includes(cursor)) b.tabIndex = 0;
    }
    return b;
  }

  function draw() {
    const year = asDate(cursor).getUTCFullYear();
    const month = asDate(cursor).getUTCMonth();
    const decade = Math.floor(year / 10) * 10;
    const start = daily ? stamp(year, month) : stamp(mode === "year" ? decade : year, 0);
    navigation.forEach((delta, button) => {
      const next = shift(start, delta);
      button.disabled = next > upper || shift(next, stride) <= lower;
    });
    grid.replaceChildren();
    buttons.length = 0;
    if (daily) {
      heading.textContent = `${year}年${month + 1}月`;
      const weekly = mode === "week";
      for (const text of weekly ? "周一二三四五六日" : "一二三四五六日") {
        grid.createSpan({ cls: prefix + "weekday", text });
      }
      const first = monday(start);
      for (let n = first; n < first + 42; n += weekly ? 7 : 1) {
        if (!weekly) {
          const date = asDate(n);
          const valid = date.getUTCFullYear() <= 9999;
          const b = cell(n, n, valid ? iso(n) : "超出日期范围", date.getUTCMonth() !== month);
          b.createSpan({ text: valid ? String(date.getUTCDate()) : "" });
          continue;
        }
        const [weekYear, weekMonth, week] = dateParts("week", n);
        const button = cell(n, n + 6, `${weekYear}年${weekMonth}月${week}周`);
        const index = button.createSpan({ text: String(week) });
        if (weekMonth !== month + 1) index.classList.add("is-adjacent");
        for (let d = n; d < n + 7; d++) {
          const date = asDate(d);
          const digit = button.createSpan({ text: String(date.getUTCDate()) });
          if (date.getUTCMonth() !== month) digit.classList.add("is-adjacent");
          if (d === current) digit.classList.add("is-today");
        }
      }
    } else {
      const months = mode === "month";
      heading.textContent = months ? `${year}年` : `${Math.max(1, decade)} - ${decade + 9}`;
      const anchor = asDate(base);
      for (let i = 0; i < 12; i++) {
        const y = months ? year : decade - 1 + i;
        const m = months ? i : 0;
        const label = months ? `${m + 1}月` : `${y}年`;
        const delta = (y - anchor.getUTCFullYear()) * 12 + (months ? m - anchor.getUTCMonth() : 0);
        const button = cell(stamp(y, m), stamp(y, m + (months ? 1 : 12), 0), label,
          !months && (i === 0 || i === 11), clamp(shift(base, delta)));
        button.createSpan({ text: y < 1 || y > 9999 ? "" : months ? label : String(y) });
      }
    }
    if (!buttons.some(b => b.tabIndex === 0)) {
      const fallback = buttons.find(b => !b.disabled);
      if (fallback) fallback.tabIndex = 0;
    }
  }

  function browse(delta: number) {
    cursor = clamp(shift(cursor, delta));
    draw();
  }

  grid.onkeydown = event => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    const width = mode === "day" ? 7 : mode === "week" ? 1 : 3;
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: width, ArrowUp: -width };
    let target: HTMLButtonElement | undefined;
    if (event.key === "PageUp" || event.key === "PageDown") {
      browse((event.key === "PageUp" ? -1 : 1) * (daily && event.shiftKey ? 12 : stride));
      target = buttons.find(b => b.tabIndex === 0);
    } else if (event.key === "Home" || event.key === "End") {
      target = (event.key === "Home" ? buttons : buttons.slice().reverse()).find(b => !b.disabled);
    } else if (moves[event.key]) {
      target = buttons[index + moves[event.key]];
    } else return;
    event.preventDefault();
    if (!target || target.disabled) return;
    buttons.forEach(b => { b.tabIndex = b === target ? 0 : -1; });
    // 键盘焦点可以停在邻月格上, 翻页仍以标题对应的月份为准.
    target.focus({ preventScroll: true });
  };
  draw();
  return () => root.remove();
}
