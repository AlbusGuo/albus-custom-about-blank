import type { App } from "obsidian";
import { FormModal, type FormOptions, type FormRow } from "src/reusable/form-modal";
import { type DateStatDefinition, DATE_STAT_TYPES, createDateStat, isDateStatComplete } from "./dateStatTypes";

export class DateStatEditorModal extends FormModal<DateStatDefinition> {
  constructor(
    app: App,
    stat: DateStatDefinition | undefined,
    handlers: Pick<FormOptions<DateStatDefinition>, "onSubmit" | "onClose">,
  ) {
    super(app, {
      ...handlers,
      title: stat ? "编辑日期统计" : "添加日期统计",
      size: "medium",
      initialValue: stat ?? createDateStat(),
      submitText: stat ? "保存" : "添加",
      validate: draft => {
        if (!draft.title.trim()) return "请填写名称";
        if (!isDateStatComplete(draft)) return "请填写有效目标日期";
      },
      render: (form, draft) => {
        form.row("名称", "设置日期统计显示的名称").text(text => {
          text.setPlaceholder("日期统计名称").setValue(draft.title)
            .onChange(value => { draft.title = value; });
          form.focus(text.inputEl);
        });

        let dateRow: FormRow;
        const drawDate = () => {
          dateRow?.el.remove();
          const anniversary = draft.type === DATE_STAT_TYPES.anniversary;
          dateRow = form.row("目标日期", anniversary
            ? "选择用于计算累计天数的日期"
            : "设置每年重复计算的月和日").text(text => {
            text.inputEl.type = anniversary ? "date" : "text";
            text.setPlaceholder(anniversary ? "" : "MM-DD, 如 12-25").setValue(draft.date)
              .onChange(value => { draft.date = value; });
          });
        };
        form.row("类型", "设置日期统计的计算方式").dropdown(select => {
          select.addOption(DATE_STAT_TYPES.anniversary, "纪念日")
            .addOption(DATE_STAT_TYPES.countdown, "倒数日")
            .setValue(draft.type)
            .onChange(value => {
              if (value === draft.type) return;
              draft.type = value === DATE_STAT_TYPES.countdown
                ? DATE_STAT_TYPES.countdown : DATE_STAT_TYPES.anniversary;
              draft.date = "";
              drawDate();
            });
        });
        drawDate();
      },
    });
  }
}
