import type { App } from "obsidian";
import { FormModal, type FormOptions } from "src/reusable/form-modal";
import { CustomStatQueryEditor } from "src/ui/customStatQueryEditor";
import {
  createCustomStatDefinition,
  isCustomStatComplete,
  type CustomStatDefinition,
} from "src/utils/customStatQuery";

export class CustomStatEditorModal extends FormModal<CustomStatDefinition> {
  constructor(
    app: App,
    stat: CustomStatDefinition | undefined,
    handlers: Pick<FormOptions<CustomStatDefinition>, "onSubmit" | "onClose">,
  ) {
    super(app, {
      ...handlers,
      title: stat ? "编辑文件统计" : "添加文件统计",
      size: "medium",
      initialValue: stat ?? createCustomStatDefinition(),
      submitText: stat ? "保存" : "添加",
      validate: draft => {
        if (!draft.displayName.trim()) return "请填写名称";
        if (!isCustomStatComplete(draft)) return "请添加并补全筛选条件";
      },
      render: (form, draft) => {
        form.row("名称", "设置文件统计显示的名称").text(text => {
          text.setPlaceholder("文件统计名称").setValue(draft.displayName)
            .onChange(value => { draft.displayName = value; });
          form.focus(text.inputEl);
        });
        const control = form.panel("筛选", "设置参与文件统计的筛选条件");
        const filters = new CustomStatQueryEditor(app, draft.filters, form.el);
        filters.mount(control.createDiv());
        return () => filters.destroy();
      },
    });
  }
}
