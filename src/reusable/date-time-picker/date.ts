import { renderCalendar, today, validDate, type CalendarOptions } from "./calendar";
import { bindDateEditor } from "./editor";
import { makeField, type FieldControl, type FieldOptions } from "./field";

export interface DateOptions extends FieldOptions, Pick<CalendarOptions, "mode"> {
  emptyLabel?: string;
  bounds?: () => Pick<CalendarOptions, "min" | "max" | "range">;
}

export function createDateField(parent: HTMLElement, options: DateOptions): FieldControl {
  const field = makeField(parent, "date", options);
  let value = validDate(options.value) ? options.value : "";
  const editor = bindDateEditor(field.el, field.display, {
    mode: options.mode ?? "day",
    label: options.label ?? "选择日期",
    emptyLabel: options.emptyLabel,
    value: () => value,
    reference: () => today(),
    enabled(iso) {
      const { min, max } = options.bounds?.() ?? {};
      return (!min || iso >= min) && (!max || iso <= max);
    },
    change(iso) {
      value = iso;
      options.onChange(iso);
    },
    open: field.open,
    dismiss: field.dismiss,
    render(panel, draft, onSelect) {
      panel.setAttribute("role", "dialog");
      return renderCalendar(panel, { value: draft, mode: options.mode, ...options.bounds?.(), onSelect });
    },
  });
  return {
    el: field.el,
    setValue(iso) {
      field.dismiss();
      value = validDate(iso) ? iso : "";
      editor.refresh();
    },
    destroy() {
      editor.destroy();
      field.destroy();
    },
  };
}
