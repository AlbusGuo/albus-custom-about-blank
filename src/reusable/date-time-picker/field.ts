import { type App, Scope, setIcon } from "obsidian";

export interface PickerHost {
  app: App;
  // 调用方传入自己项目中的 anchored-panel, 不从公共目录加载.
  anchorPanel: (trigger: HTMLElement, panel: HTMLElement, onClose: () => void) => () => void;
}

export interface FieldOptions extends PickerHost {
  value: string;
  label?: string;
  onChange(value: string): void;
}

export interface FieldControl {
  el: HTMLElement;
  setValue(value: string): void;
  destroy(): void;
}

export const prefix = "albus-custom-about-blank-dt-";

export function fieldParts(el: HTMLElement, kind: "date" | "partial" | "time") {
  el.addClass("clickable-icon", "text-icon-button", prefix + "field");
  el.setAttribute("role", "group");
  if (kind === "date") el.setAttrs({ "aria-haspopup": "dialog", "aria-expanded": "false" });
  el.dataset.kind = kind;
  el.id = prefix + Math.random().toString(36).slice(2);
  const icon = el.createSpan({ cls: prefix + "icon", attr: { "aria-hidden": "true" } });
  setIcon(icon, kind === "time" ? "clock" : "calendar-days");
  const display = el.createSpan({ cls: "date-input " + prefix + "value" });
  return display;
}

export function makeField(parent: HTMLElement, kind: "date" | "partial" | "time", host: PickerHost) {
  const doc = parent.ownerDocument;
  const win = doc.defaultView!;
  const events = new win.AbortController();
  const el = parent.createDiv();
  const display = fieldParts(el, kind);
  let close: (() => void) | undefined;

  function open(render: (panel: HTMLElement) => () => void) {
    if (close || !el.isConnected || events.signal.aborted) return;
    const calendar = kind === "date";
    // 将日历放在当前 Modal 的焦点边界内, 同时避开表单正文的滚动裁切.
    const layer = el.closest<HTMLElement>(".modal-container") ?? doc.body;
    const panel = layer.createDiv({
      cls: "date-input-popup " + prefix + "popup" + (calendar ? "" : " time-picker-popup"),
    });
    panel.dataset.kind = kind;
    if (calendar) panel.setAttribute("aria-labelledby", el.id);
    const release = render(panel);
    const keys = new Scope();
    keys.register([], "Escape", event => {
      if (!event.isComposing) dismiss(true);
      return false;
    });
    host.app.keymap.pushScope(keys);
    el.classList.add("has-active-menu");
    if (calendar) el.setAttribute("aria-expanded", "true");
    close = host.anchorPanel(el, panel, () => {
      close = undefined;
      host.app.keymap.popScope(keys);
      release();
      panel.remove();
      el.classList.remove("has-active-menu");
      if (calendar) el.setAttribute("aria-expanded", "false");
    });
  }

  function dismiss(restoreFocus = false) {
    if (!close) return;
    close();
    if (restoreFocus && el.isConnected) {
      (el.querySelector<HTMLElement>('[tabindex="0"]') ?? el).focus({ preventScroll: true });
    }
  }

  el.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !close || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    dismiss(true);
  }, { signal: events.signal });

  return {
    el, display, open, dismiss, signal: events.signal, isOpen: () => !!close,
    destroy: () => {
      dismiss();
      events.abort();
      el.remove();
    },
  };
}
