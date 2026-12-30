/*!
MIT License

Copyright (c) 2025 Ai-Jani
Copyright (c) 2026 Albus

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import { Notice } from "obsidian";
import { dateParts, fromParts, iso, lastPart, numberOf, pastePeriod, stamp, stepPart, type Period } from "./civil";

interface DateEditorOptions {
  mode: Period;
  label: string;
  emptyLabel?: string;
  value: () => string;
  reference: () => string;
  enabled: (iso: string) => boolean;
  change: (iso: string) => void;
  open: (mount: (panel: HTMLElement) => () => void) => void;
  dismiss: () => void;
  render: (panel: HTMLElement, draft: string, select: (iso: string) => void) => () => void;
}

const units = { day: "年月日", week: "年月周", month: "年月", year: "年" };
const names = { 年: "年份", 月: "月份", 日: "日期", 周: "月内周次" };

// 输入期间只移动草稿和日历高亮. 选中、确认或离开时才向视图/表单分派一次完整日期.
export function bindDateEditor(el: HTMLElement, display: HTMLElement, options: DateEditorOptions) {
  const { mode } = options;
  const doc = el.ownerDocument;
  const win = doc.defaultView!;
  const events = new win.AbortController();
  const { signal } = events;
  const parts = Array.from(units[mode], text => {
    const input = display.createSpan({
      cls: "date-input-segment",
      attr: { role: "spinbutton", "aria-label": names[text as keyof typeof names] },
    });
    const unit = display.createSpan({ cls: "date-input-literal", text, attr: { "aria-hidden": "true" } });
    return { input, unit };
  });
  const blank = display.createSpan({ cls: "date-input-placeholder", attr: { role: "button" } });
  let panel: HTMLElement | undefined;
  let release: (() => void) | undefined;
  let active = 0, digits = "", invalid = false, changed = false;
  let reference = 0, draft = "";
  let values: number[] = [];
  const maxFor = (index: number) => index === 0 ? 9999 : index === 1 ? 12 : lastPart(mode, values[0], values[1]);
  const enabled = (n: number | undefined): n is number =>
    n !== undefined && n >= stamp(1, 0) && n <= stamp(9999, 11, 31) && options.enabled(iso(n));

  function paint() {
    const empty = !panel && !draft;
    blank.setText(empty ? options.emptyLabel ?? "选择日期" : "");
    blank.hidden = !empty;
    blank.tabIndex = empty ? 0 : -1;
    el.setAttribute("aria-label", options.label);
    el.setAttribute("aria-expanded", String(!!panel));
    const partial = active === 0 ? digits.length > 0 && digits.length < 4 : digits === "0";
    el.setAttribute("aria-invalid", String(invalid && !partial));
    parts.forEach(({ input, unit }, i) => {
      const pending = i === active && digits !== "";
      const text = pending ? digits : String(values[i]);
      input.hidden = unit.hidden = empty;
      input.tabIndex = !empty && i === active ? 0 : -1;
      input.setText(text);
      input.setAttrs({
        "aria-valuemin": "1", "aria-valuemax": String(maxFor(i)),
        "aria-valuetext": text + unit.textContent,
      });
      if (pending && invalid) input.removeAttribute("aria-valuenow");
      else input.setAttribute("aria-valuenow", String(values[i]));
    });
  }

  function refresh() {
    draft = options.value();
    reference = numberOf(draft) ?? numberOf(options.reference()) ?? 0;
    values = dateParts(mode, reference);
    digits = "";
    invalid = changed = false;
    paint();
  }

  function focus() {
    (blank.hidden ? parts[active].input : blank).focus({ preventScroll: true });
  }

  function finish(restore: boolean, selected?: string) {
    const value = selected ?? (changed && !invalid ? draft : "");
    const notify = !!value && (selected !== undefined || value !== options.value());
    options.dismiss();
    if (restore && el.isConnected) focus();
    if (notify && !signal.aborted) {
      options.change(value);
      if (!signal.aborted) refresh();
    }
  }

  function updateCalendar() {
    if (!panel) return;
    release?.();
    release = options.render(panel, draft, value => finish(true, value));
  }

  function mount(host: HTMLElement) {
    refresh();
    panel = host;
    paint();
    updateCalendar();
    const lifetime = new win.AbortController();
    const listen = { signal: lifetime.signal };
    // Calendar clicks do not move typing focus away from the active segment.
    host.addEventListener("mousedown", e => { if (e.button === 0) e.preventDefault(); }, listen);
    host.addEventListener("keydown", e => {
      if (e.isComposing || e.key !== "Tab") return;
      e.preventDefault();
      e.stopPropagation();
      focus();
    }, listen);
    doc.addEventListener("pointerdown", event => {
      const path = event.composedPath();
      if (path.includes(el) || path.includes(host)) return;
      finish(false);
    }, { ...listen, capture: true });
    return () => {
      lifetime.abort();
      release?.();
      release = undefined;
      panel = undefined;
      refresh();
    };
  }

  function activate(index: number) {
    if (!panel) options.open(mount);
    if (!panel) return;
    if (active !== index || digits) {
      active = index;
      digits = "";
      invalid = changed && !options.enabled(draft);
      paint();
    }
    focus();
  }

  function propose(next: number | undefined, keepDigits = false) {
    if (next === undefined || next < stamp(1, 0) || next > stamp(9999, 11, 31)) {
      invalid = true;
      paint();
      return;
    }
    if (!keepDigits) digits = "";
    changed = true;
    draft = iso(next);
    // A bounded range can cross a year. Keep a complete year while the month
    // and day are still being entered, but never commit an out-of-range draft.
    invalid = !options.enabled(draft);
    values = dateParts(mode, next);
    paint();
    updateCalendar();
  }

  function typeDigit(key: string) {
    const max = maxFor(active);
    const size = active === 0 ? 4 : active === 2 && mode === "week" ? 1 : 2;
    if (digits.length === size || invalid && Number(digits) > max) digits = "";
    digits += key;
    const next = Number(digits);
    const done = digits.length === size || (active !== 0 && active + 1 < parts.length && next * 10 > max);
    if (!next || next > max || (active === 0 && !done)) {
      invalid = true;
      paint();
      return;
    }
    const nextParts = values.slice();
    nextParts[active] = next;
    propose(fromParts(mode, nextParts, reference, active < 2), !done);
    if (done && active + 1 < parts.length && !digits) activate(active + 1);
  }

  el.addEventListener("click", event => {
    const index = parts.findIndex(p => p.input === event.target || p.unit === event.target);
    if (index < 0 && panel && !display.contains(event.target as Node)) {
      finish(true);
      return;
    }
    activate(index < 0 ? active : index);
  }, { signal });
  el.addEventListener("focusout", event => {
    const next = event.relatedTarget as Node | null;
    if (panel && next && !el.contains(next) && !panel.contains(next)) finish(false);
  }, { signal });
  el.addEventListener("keydown", e => {
    if (e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    const key = e.key.normalize("NFKC");
    if (key === "Tab" || key === "ArrowLeft" || key === "ArrowRight" || ["/", ".", "-"].includes(key)) {
      const next = active + (key === "ArrowLeft" || (key === "Tab" && e.shiftKey) ? -1 : 1);
      if (!parts[next]) {
        if (key === "Tab" && panel) finish(false);
        return;
      }
      activate(next);
    } else if (key === "Enter" && panel) {
      if (invalid) new Notice("请检查日期和可选范围");
      else finish(true);
    } else if (key === "Enter" || key === " " || (e.altKey && key === "ArrowDown")) {
      activate(active);
      if (key !== "Enter") {
        panel?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
      }
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      if (!panel) activate(active);
      digits = "";
      const n = stepPart(mode, numberOf(draft) ?? reference, active, key === "ArrowUp" ? 1 : -1);
      if (enabled(n)) propose(n);
      else {
        invalid = changed && !options.enabled(draft);
        paint();
      }
    } else if (/^\d$/.test(key)) {
      if (!panel) activate(active);
      typeDigit(key);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }, { signal });
  el.addEventListener("paste", e => {
    const text = e.clipboardData?.getData("text/plain");
    if (!text) return;
    e.preventDefault();
    e.stopPropagation();
    if (!panel) activate(active);
    const n = pastePeriod(mode, text, reference);
    if (!enabled(n)) {
      new Notice("请检查日期和可选范围");
      return;
    }
    propose(n);
  }, { signal });
  refresh();
  return {
    refresh, focus,
    destroy() {
      events.abort();
      options.dismiss();
    },
  };
}
