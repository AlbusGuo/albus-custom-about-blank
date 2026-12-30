import { validDate } from "./calendar";
import { createDateField } from "./date";
import { type PickerHost, prefix } from "./field";
import { createTimeField, timeMinutes, timeText } from "./time";

interface RangeOptions extends PickerHost {
  start: string;
  end: string;
  onChange(start: string, end: string): void;
}

function rangeRow(parent: HTMLElement) {
  const el = parent.createDiv({ cls: prefix + "range" });
  const start = el.createDiv();
  const duration = el.createSpan({ cls: prefix + "duration" });
  const end = el.createDiv();
  return { el, start, end, duration };
}

export function createDateRangeField(parent: HTMLElement, options: RangeOptions & {
  min?: string;
  max?: string;
  allowOpenEnd?: boolean;
  maxEnd?: (start: string) => string;
}) {
  const row = rangeRow(parent);
  let start = validDate(options.start) ? options.start : "";
  let end = validDate(options.end) ? options.end : "";
  const span = (): [string, string] | undefined => start && end ? [start, end] : undefined;
  const max = () => {
    const bound = start && options.maxEnd?.(start);
    return bound && (!options.max || bound < options.max) ? bound : options.max;
  };
  const first = createDateField(row.start, {
    ...options, label: "开始日期", value: start, bounds: () => ({ min: options.min, max: options.max, range: span() }),
    onChange(iso) {
      start = iso;
      const limit = max();
      if (end && end < start) end = start;
      if (end && limit && end > limit) end = limit;
      last.setValue(end);
      update();
    },
  });
  const last = createDateField(row.end, {
    ...options, label: "结束日期", value: end, emptyLabel: options.allowOpenEnd ? "长期" : "选择日期",
    bounds: () => ({ min: start || options.min, max: max(), range: span() }),
    onChange(iso) { end = iso; update(); },
  });
  const clear = options.allowOpenEnd ? row.end.createEl("button", {
    cls: "clickable-icon", text: "清除", attr: { type: "button" },
  }) : null;
  if (clear) clear.onclick = () => {
    end = "";
    last.setValue(end);
    last.el.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    update();
  };
  function update(notify = true) {
    if (clear) clear.hidden = !end;
    row.duration.textContent = start && end ? (Date.parse(end) - Date.parse(start)) / 86400000 + 1 + " 天" : "至";
    if (notify) options.onChange(start, end);
  }
  update(false);
  return { el: row.el, destroy() { first.destroy(); last.destroy(); row.el.remove(); } };
}

export function createTimeRangeField(parent: HTMLElement, options: RangeOptions & { hour12?: boolean }) {
  const row = rangeRow(parent);
  let start = timeMinutes(options.start) ?? 540;
  let end = timeMinutes(options.end, true) ?? Math.min(1440, start + 30);
  let duration = Math.max(1, end - start);
  const first = createTimeField(row.start, {
    ...options, label: "开始时间", value: timeText(start),
    onChange(text) {
      start = timeMinutes(text)!;
      end = Math.min(1440, start + duration);
      last.setValue(timeText(end));
      update();
    },
  });
  const last = createTimeField(row.end, {
    ...options, label: "结束时间", value: timeText(end), allowEnd: true,
    onChange(text) {
      end = timeMinutes(text, true)!;
      if (end > start) duration = end - start;
      update();
    },
  });
  function update(notify = true) {
    const invalid = end <= start;
    last.el.setAttribute("aria-invalid", String(invalid));
    row.duration.textContent = invalid ? "时间倒置" : (end - start) + " 分钟";
    if (notify) options.onChange(timeText(start), timeText(end));
  }
  update(false);
  return { el: row.el, destroy() { first.destroy(); last.destroy(); row.el.remove(); } };
}
