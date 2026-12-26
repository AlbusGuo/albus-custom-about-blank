import { type App, setIcon, setTooltip } from "obsidian";
import { type CustomIconsIntegration } from "src/integrations/customIconsIntegration";
import { loggerOnError } from "src/commons";
import { newShortcut, renameShortcut } from "./action-basic";
import { IconSuggestModal } from "src/ui/iconSuggestModal";
import { FormModal, type FormBody } from "src/reusable/form-modal";
import { PointerSortController } from "src/ui/pointerSort";
import { type ActionFields, renderActionFields } from "src/shortcutEditor";
import {
  actionSummary,
  copyShortcut,
  pasteShortcut,
  shortcutIssue,
  type ShortcutButton,
  type ShortcutGroup,
  type ShortcutItem,
} from "src/reusable/shortcut-actions";

interface ActionEditorModalOptions {
  customIconsIntegration: CustomIconsIntegration;
  isNew: boolean;
  onSubmit: (item: ShortcutItem) => void | Promise<void>;
  onClose: () => void;
}

export class ActionEditorModal extends FormModal<ShortcutItem> {
  private iconPreviewEl: HTMLElement | null = null;
  private fields?: ActionFields;
  private memberList?: HTMLElement;
  private memberSort?: PointerSortController<HTMLElement>;
  private child?: ActionEditorModal;

  constructor(app: App, item: ShortcutItem, private readonly editor: ActionEditorModalOptions) {
    const group = item.kind === "group";
    const label = group ? "快捷方式组" : "快捷方式";
    super(app, {
      size: "medium",
      title: (editor.isNew ? "添加" : "编辑") + label,
      initialValue: item,
      submitText: editor.isNew ? "添加" : "保存",
      validate: shortcutIssue,
      onSubmit: editor.onSubmit,
      onClose: editor.onClose,
      render: (form, draft) => {
        form.row("名称", group ? "设置主页上显示的组名" : "设置快捷方式显示的名称").text(text => {
          text.setPlaceholder(label + "名称").setValue(draft.name)
            .onChange(value => { draft.name = value; });
          form.focus(text.inputEl);
        });
        this.renderIconPicker(form.row("图标", group ? "设置用于展开组的图标" : "设置快捷方式显示的图标").controlEl);
        if (draft.kind === "button") {
          this.fields = renderActionFields(form, app, draft.action, next => {
            draft.action = next;
          }, "current");
        } else {
          this.renderGroup(form, draft);
        }
        return () => {
          this.child?.destroy();
          this.fields?.();
          this.memberSort?.destroy();
          this.memberList = undefined;
          this.iconPreviewEl = null;
        };
      },
    });
  }

  rename(oldPath: string, nextPath: string): void {
    this.fields?.rename(oldPath, nextPath);
    this.child?.rename(oldPath, nextPath);
    if (renameShortcut(this.draft, oldPath, nextPath)) this.renderMembers();
  }

  private renderIconPicker(control: HTMLElement): void {
    const iconButton = control.createEl("button", {
      cls: ["clickable-icon", "about-blank-action-editor-icon-picker"],
      attr: { type: "button", "aria-label": "选择图标" },
    });
    this.iconPreviewEl = iconButton.createSpan({
      cls: "about-blank-action-editor-icon-preview",
    });
    setTooltip(iconButton, "选择图标");
    this.updateIconPreview();
    iconButton.addEventListener("click", () => {
      void this.openIconPicker(iconButton);
    });
  }

  private async openIconPicker(sourceEl: HTMLElement): Promise<void> {
    try {
      const result = await this.editor.customIconsIntegration.openIconPicker(
        sourceEl,
        this.draft.icon,
      );
      if (result.handled) {
        if (result.icon !== null) {
          this.applySelectedIcon(result.icon);
        }
        return;
      }
    } catch (error) {
      loggerOnError(error, "打开 Custom Icons 图标选择器失败\n(About Blank)");
    }

    if (!sourceEl.isConnected) return;
    IconSuggestModal.create(this.app, icon => this.applySelectedIcon(icon)).open();
  }

  private applySelectedIcon(selectedIcon: string): void {
    if (!this.iconPreviewEl?.isConnected) return;
    this.draft.icon = selectedIcon;
    this.updateIconPreview();
  }

  private updateIconPreview(): void {
    if (this.iconPreviewEl) this.renderIcon(this.iconPreviewEl, this.draft.icon);
  }

  private renderIcon(target: HTMLElement, icon: string): void {
    target.empty();
    if (!icon) {
      setIcon(target, "slash");
      return;
    }

    if (this.editor.customIconsIntegration.renderIcon(target, icon)) return;
    try {
      setIcon(target, icon);
      if (!target.querySelector("svg")) setIcon(target, "help-circle");
    } catch {
      setIcon(target, "help-circle");
    }
  }

  refreshIconPreview(): void {
    this.updateIconPreview();
    this.child?.refreshIconPreview();
    if (!this.memberSort || !this.memberList?.classList.contains("about-blank-pointer-sorting")) {
      this.renderMembers();
    }
  }

  private renderGroup(form: FormBody, group: ShortcutGroup): void {
    const members = form.panel("快捷方式组", "设置组内显示的快捷方式");
    const body = members.createDiv({ cls: "about-blank-group-body" });
    this.memberList = body.createDiv({ cls: "about-blank-member-list" });
    const controls = body.createDiv({ cls: "about-blank-group-controls" });
    const add = controls.createEl("button", {
      cls: ["clickable-icon", "about-blank-group-add"],
      attr: { type: "button" },
    });
    setIcon(add, "plus");
    add.createSpan({ text: "添加快捷方式" });
    add.addEventListener("click", () => this.editMember(group));
    this.iconButton(controls, "clipboard-paste", "粘贴快捷方式", () => {
      void pasteShortcut((item) => this.insertMember(group, item), false, form.el.win);
    });
    this.renderMembers();
  }

  private iconButton(parent: HTMLElement, icon: string, label: string, onClick?: () => void): HTMLButtonElement {
    const button = parent.createEl("button", {
      cls: "clickable-icon",
      attr: { type: "button", "aria-label": label },
    });
    setIcon(button, icon);
    setTooltip(button, label);
    if (onClick) button.addEventListener("click", onClick);
    return button;
  }

  private insertMember(group: ShortcutGroup, item: ShortcutItem): void {
    if (item.kind !== "button" || !this.memberList) return;
    group.items.push(item);
    this.renderMembers();
  }

  private editMember(group: ShortcutGroup, original?: ShortcutButton): void {
    if (this.child || !this.memberList) return;
    this.child = new ActionEditorModal(this.app, original ?? newShortcut(), {
      customIconsIntegration: this.editor.customIconsIntegration,
      isNew: !original,
      onSubmit: item => {
        const index = original ? group.items.indexOf(original) : group.items.length;
        if (index < 0 || item.kind !== "button") throw new Error("快捷方式组已变化");
        group.items[index] = item;
        this.renderMembers();
      },
      onClose: () => { this.child = undefined; },
    });
    this.child.open();
  }

  private renderMembers(): void {
    const list = this.memberList;
    const group = this.draft;
    if (!list || group.kind !== "group") return;
    const scrollEl = this.contentEl;
    const scrollTop = scrollEl.scrollTop;
    this.memberSort?.destroy();
    this.memberSort = undefined;
    list.empty();
    if (!group.items.length) {
      list.createDiv({ cls: "about-blank-group-empty", text: "还没有添加快捷方式" });
    }

    const elements = group.items.map((item, index) => {
      const row = list.createDiv({ cls: ["about-blank-group-item", "about-blank-pointer-sort-setting"] });
      row.dataset.index = String(index);
      this.renderIcon(row.createSpan({ cls: "about-blank-group-item-icon" }), item.icon);
      const info = row.createDiv({ cls: "about-blank-group-item-info" });
      info.createDiv({ cls: "about-blank-group-item-name", text: item.name.trim() || "未命名快捷方式" });
      info.createDiv({ cls: "about-blank-group-item-description", text: actionSummary(this.app, item.action) });
      const actions = row.createDiv({ cls: "about-blank-group-item-actions" });
      this.iconButton(actions, "pencil", "编辑快捷方式", () => this.editMember(group, item));
      this.iconButton(actions, "copy", "复制快捷方式", () => { void copyShortcut(item, list.win); });
      this.iconButton(actions, "trash", "删除快捷方式", () => {
        const at = group.items.indexOf(item);
        if (at < 0) return;
        group.items.splice(at, 1);
        this.renderMembers();
      });
      this.iconButton(actions, "grip-vertical", "拖拽排序").addClass("about-blank-drag-handle");
      return row;
    });
    if (elements.length > 1) {
      this.memberSort = new PointerSortController({
        rootEl: list,
        itemSelector: ".about-blank-group-item",
        handleSelector: ".about-blank-drag-handle",
        movementAxis: "vertical",
        strategy: "vertical",
        scrollEl,
        getItems: () => elements,
        getId: (el) => el.dataset.index!,
        onCommit: (order) => {
          group.items = order.map((key) => group.items[Number(key)]);
          this.renderMembers();
        },
      });
    }
    scrollEl.scrollTop = scrollTop;
  }
}
