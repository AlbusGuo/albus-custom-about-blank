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
import { makeField, type FieldControl, type FieldOptions } from "./field";

export const pad = (n: number) => String(n).padStart(2, "0");
export interface Segment {
  name: string;
  min: number;
  max(): number;
  read(): number | null;
  write(n: number): void;
  text?(n: number): string;
  suffix?: string;
  hidden?(): boolean;
  // 键盘逐个数值输入. 列表允许更大的步长及特殊的末项.
  step?: number;
  capacity?: number;
  lastLabel?: string;
  list?: false | { count: number; read(): number; write(n: number): void; text(n: number): string };
}

export function segmentedField(parent: HTMLElement, options: FieldOptions, kind: "time" | "partial",
  parts: Segment[], serialize: () => string, parse: (value: string) => boolean): FieldControl {
  const field = makeField(parent, kind, options);
  const { el, display, signal } = field;
  if (kind === "time" && parts.length === 3) el.classList.add("is-hour12");
  if (options.label) el.setAttribute("aria-label", options.label);
  const rows = parts.map(part => {
    const input = display.createSpan({
      cls: "date-input-segment",
      attr: { role: "spinbutton", "aria-label": part.name, "aria-valuemin": String(part.min) },
    });
    const unit = part.suffix ? display.createSpan({
      cls: "date-input-literal", text: part.suffix, attr: { "aria-hidden": "true" },
    }) : null;
    return { part, input, unit };
  });
  let active = 0;
  let digits = "";
  let refreshLists: (() => void) | undefined;

  function focus(index: number, move = true) {
    const row = rows[index];
    if (!row || row.input.hidden) return false;
    active = index;
    digits = "";
    rows.forEach(({ input }, i) => { input.tabIndex = i === active ? 0 : -1; });
    if (move) row.input.focus({ preventScroll: true });
    return true;
  }

  function refresh() {
    for (const { part, input, unit } of rows) {
      input.hidden = !!part.hidden?.();
      const n = part.read();
      const max = part.max();
      const special = !!part.lastLabel && n === max;
      const text = n === null ? "--" : special ? part.lastLabel! : (part.text ?? pad)(n);
      input.textContent = text;
      input.setAttribute("aria-valuemax", String(max));
      input.setAttribute("aria-valuetext", n === null ? "未选择" :
        !special && part.suffix && part.suffix !== ":" ? text + " " + part.suffix : text);
      if (n === null) input.removeAttribute("aria-valuenow");
      else input.setAttribute("aria-valuenow", String(n));
      if (unit) unit.hidden = special || input.hidden;
    }
    if (rows[active].input.hidden) focus(0, el.contains(el.ownerDocument.activeElement));
    refreshLists?.();
  }

  function commit() {
    refresh();
    options.onChange(serialize());
  }

  function advance() {
    const missing = parts.findIndex(p => p.read() === null);
    if (missing >= 0) focus(missing);
    else if (!focus(active + 1)) field.dismiss();
  }

  const open = () => field.open(panel => {
    panel.classList.toggle("is-hour12", el.classList.contains("is-hour12"));
    panel.addEventListener("mousedown", event => event.preventDefault());
    const updates: Array<() => void> = [];
    rows.forEach(({ part, input }, index) => {
      const choices = part.list;
      if (choices === false) return;
      const column = panel.createDiv({
        cls: "time-picker-column", attr: { role: "listbox", "aria-label": part.name },
      });
      column.id = "albus-custom-about-blank-dt-list-" + Math.random().toString(36).slice(2);
      input.setAttribute("aria-controls", column.id);
      const items: HTMLElement[] = [];
      const start = choices ? 0 : part.min;
      const end = choices ? choices.count - 1 : part.capacity ?? part.max();
      const step = part.step ?? 1;
      for (let n = start; n <= end; n += step) {
        const text = choices ? choices.text(n) : n === end && part.lastLabel ? part.lastLabel : pad(n);
        const item = column.createDiv({ cls: "time-picker-item", text, attr: { role: "option" } });
        item.onclick = () => {
          if (item.getAttribute("aria-disabled") === "true") return;
          focus(index);
          if (choices) choices.write(n);
          else part.write(n);
          commit();
          if (kind === "time" && index === 1) field.dismiss();
          else advance();
        };
        items.push(item);
      }
      updates.push(() => {
        const current = choices ? choices.read() : part.read();
        const max = choices ? end : part.max();
        items.forEach((item, i) => {
          const n = start + i * step;
          item.hidden = kind === "partial" && n > max;
          item.setAttribute("aria-disabled", String(n > max));
          item.classList.toggle("is-selected", n === current);
          item.setAttribute("aria-selected", String(n === current));
        });
        const selected = current === null ? null :
          items[Math.min(items.length - 1, Math.round((current - start) / step))];
        if (selected) column.scrollTop = selected.offsetTop - (column.clientHeight - selected.offsetHeight) / 2;
      });
    });
    refreshLists = () => updates.forEach(update => update());
    refreshLists();
    return () => {
      refreshLists = undefined;
      rows.forEach(({ input }) => input.removeAttribute("aria-controls"));
      digits = "";
    };
  });

  el.addEventListener("mousedown", event => event.preventDefault(), { signal });
  el.addEventListener("click", event => {
    const index = rows.findIndex(row => row.input === event.target || row.unit === event.target);
    focus(index < 0 ? active : index);
    open();
  }, { signal });
  el.addEventListener("focusout", event => {
    if (el.contains(event.relatedTarget as Node | null)) return;
    digits = "";
    field.dismiss();
  }, { signal });
  el.addEventListener("paste", event => {
    const text = event.clipboardData?.getData("text/plain").trim();
    if (text && parse(text)) {
      event.preventDefault();
      digits = "";
      commit();
    }
  }, { signal });
  el.addEventListener("keydown", event => {
    if (event.isComposing || event.metaKey || event.ctrlKey) return;
    const key = event.key.normalize("NFKC");
    const part = parts[active];
    const max = part.max();
    const n = part.read();
    if (key === "Tab" || key === "ArrowLeft" || key === "ArrowRight") {
      if (!focus(active + (key === "ArrowLeft" || event.shiftKey ? -1 : 1))) return;
    } else if (key === "Enter" || key === " " || (event.altKey && key === "ArrowDown")) {
      digits = "";
      if (field.isOpen() && n !== null) advance();
      else open();
    } else if (/^\d$/.test(key)) {
      const next = Number(digits + key);
      const limit = part.lastLabel ? max - 1 : max;
      const done = !!digits || next * 10 > limit;
      digits = done ? "" : key;
      if (next >= part.min && next <= limit) {
        part.write(next);
        commit();
        if (done) advance();
      }
    } else if (key === ":" || key === "/" || key === ".") {
      focus(1);
    } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
      digits = "";
      const up = key === "ArrowUp";
      const next = key === "Home" ? part.min : key === "End" ? max :
        up ? n === null || n >= max ? part.min : n + 1 : n === null || n <= part.min ? max : n - 1;
      part.write(next);
      commit();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal });

  function setValue(value: string) {
    parse(value);
    refresh();
  }
  setValue(options.value);
  focus(0, false);
  return { el, setValue, destroy: field.destroy };
}
