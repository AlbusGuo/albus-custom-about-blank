import type { App } from "obsidian";
import { anchorPanel } from "src/reusable/anchored-panel";
import { createDateField, createRecurringDateField, type FieldControl } from "src/reusable/date-time-picker";
import { FormModal, type FormBody, type FormOptions, type FormRow } from "src/reusable/form-modal";
import {
  type DateRepeat, type DateStatDefinition, DATE_STAT_TYPES, createDateStat,
  getDateStatTypeLabel, isDateStatComplete, todayKey,
} from "./dateStatTypes";

const repeats: Record<DateRepeat, string> = { once: "不重复", weekly: "每周", monthly: "每月", yearly: "每年" };
const weekdays = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"];

export function dateStatSummary(stat: DateStatDefinition): string {
  const type = getDateStatTypeLabel(stat.type);
  if (stat.type === DATE_STAT_TYPES.anniversary) return `${type} - ${stat.date}`;
  const repeat = stat.repeat ?? "yearly";
  let target = stat.date;
  if (repeat === "weekly") target = weekdays[Number(stat.date) - 1];
  if (repeat === "monthly") target = stat.date === "last" ? "最后一天" : `${stat.date} 日`;
  if (repeat === "yearly") target = stat.date.trim().slice(-5);
  return `${type} - ${repeats[repeat]} ${target || "未设置日期"}`;
}

function renderDate(app: App, form: FormBody, draft: DateStatDefinition): () => void {
  const anniversary = draft.type === DATE_STAT_TYPES.anniversary;
  const repeat = anniversary ? "once" : draft.repeat ?? "yearly";
  const hints = {
    once: anniversary ? "选择今天或过去的日期, 从当天开始计算已过天数"
      : "可选过去或未来的日期, 到期后自动显示已过天数",
    weekly: "选择每周的目标日",
    monthly: "当月没有指定日期时跳过该月, 也可以选择每月最后一天",
    yearly: "每年倒数到指定月日, 选择 2 月 29 日时只计算闰年",
  };
  const row = form.row(anniversary ? "起始日期" : "目标日期", hints[repeat]);
  const setDate = (date: string) => { draft.date = date; };
  const picker = { app, anchorPanel, value: draft.date, onChange: setDate };
  let control: FieldControl | undefined;
  if (repeat === "once") {
    control = createDateField(row.controlEl, {
      ...picker,
      label: anniversary ? "起始日期" : "目标日期",
      bounds: anniversary ? () => ({ max: todayKey() }) : undefined,
    });
  } else if (repeat === "weekly") {
    row.dropdown(select => {
      select.addOption("", "选择星期");
      weekdays.forEach((name, i) => { select.addOption(String(i + 1), name); });
      select.setValue(draft.date).onChange(setDate);
    });
  } else {
    control = createRecurringDateField(row.controlEl, { ...picker, repeat });
  }
  return () => {
    control?.destroy();
    row.el.remove();
  };
}

export class DateStatEditorModal extends FormModal<DateStatDefinition> {
  constructor(
    app: App,
    stat: DateStatDefinition | undefined,
    handlers: Pick<FormOptions<DateStatDefinition>, "onSubmit" | "onClose" | "sourceEl">,
  ) {
    super(app, {
      ...handlers,
      title: stat ? "编辑日期统计" : "添加日期统计",
      size: "medium",
      initialValue: stat ?? createDateStat(),
      submitText: stat ? "保存" : "添加",
      validate: draft => {
        if (!draft.title.trim()) return "请填写名称";
        const anniversary = draft.type === DATE_STAT_TYPES.anniversary;
        if (anniversary && draft.date > todayKey()) return "起始日期不能晚于今天, 未来的日期请选择倒数日";
        if (!isDateStatComplete(draft)) return anniversary ? "请填写有效的起始日期" : "请填写有效的目标日期";
      },
      render: (form, draft) => {
        form.row("名称", "填写事件名称, 天数和时间描述会自动更新").text(text => {
          text.setPlaceholder("日期统计名称").setValue(draft.title)
            .onChange(value => { draft.title = value; });
          form.submitOnEnter(text.inputEl);
          form.focus(text.inputEl);
        });

        let repeatRow: FormRow | undefined;
        let removeDate: (() => void) | undefined;
        const drawDate = () => {
          removeDate?.();
          removeDate = renderDate(app, form, draft);
        };
        const drawFields = () => {
          repeatRow?.el.remove();
          if (draft.type === DATE_STAT_TYPES.countdown) {
            repeatRow = form.row("重复", "选择重复周期后, 到期次日自动倒数到下一次").dropdown(select => {
              for (const [key, label] of Object.entries(repeats)) select.addOption(key, label);
              select.setValue(draft.repeat ?? "yearly").onChange(value => {
                draft.repeat = value as DateRepeat;
                draft.date = "";
                drawDate();
              });
            });
          }
          drawDate();
        };
        form.row("类型", "设置日期统计的计算方式").dropdown(select => {
          for (const type of Object.values(DATE_STAT_TYPES)) select.addOption(type, getDateStatTypeLabel(type));
          select.setValue(draft.type)
            .onChange(value => {
              if (value === draft.type) return;
              if (draft.type === DATE_STAT_TYPES.countdown && draft.repeat !== "once") {
                draft.date = "";
              }
              draft.type = value as DateStatDefinition["type"];
              if (draft.type === DATE_STAT_TYPES.countdown) draft.repeat = "once";
              else delete draft.repeat;
              drawFields();
            });
        });
        drawFields();
        return () => removeDate?.();
      },
    });
  }
}
