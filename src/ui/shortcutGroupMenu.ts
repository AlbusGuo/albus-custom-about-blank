import { setIcon, setTooltip } from "obsidian";
import type { ShortcutButton } from "src/reusable/shortcut-actions";
import { measureShelf, placeShelf, type ShelfLayout } from "./shortcutShelfLayout";
import { PointerSortController } from "./pointerSort";

interface OpenGroup {
  card: HTMLElement;
  root: HTMLElement;
  strip: HTMLElement;
  members: ShortcutButton[];
  buttons: HTMLButtonElement[];
  sorter?: PointerSortController<HTMLButtonElement>;
  page: number;
  layout: ShelfLayout;
  dispose(): void;
  schedule: () => void;
}

const CLOSE_MS = 150;

// The overlay is a sibling of the workspace. No member enters the card flex layout.
export class ShortcutGroupMenu {
  private current?: OpenGroup;
  private pending?: { card: HTMLElement; cancel: () => void };
  private finishExit?: () => void;
  private readonly saving = new WeakSet<ShortcutButton[]>();

  constructor(
    private readonly onSelect: (button: ShortcutButton, card: HTMLElement) => void,
    private readonly useHover: () => boolean,
    private readonly renderFace: (host: HTMLElement, member: ShortcutButton) => void,
    private readonly reorder: (members: ShortcutButton[], before: ShortcutButton[], next: ShortcutButton[]) => Promise<boolean>,
  ) {}

  bind(card: HTMLElement, members: ShortcutButton[]): void {
    card.classList.add("about-blank-group-card");
    card.id = "about-blank-group-" + crypto.randomUUID();
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-haspopup", "menu");
    card.setAttribute("aria-expanded", "false");
    card.addEventListener("keydown", (event) => {
      if (event.repeat || event.isComposing || !["Enter", " ", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (this.current?.card === card) this.focusItem(this.current, 0);
      else this.open(card, members, true);
    });
    card.addEventListener("pointerdown", () => this.cancelPending());
    card.addEventListener("pointerenter", (event) => {
      if (!this.useHover() || event.buttons || event.pointerType === "touch" || this.busy(card)
        || this.current?.strip.classList.contains("about-blank-pointer-sorting")) return;
      if (this.current?.card === card) return;
      // Allow crossing a neighboring group on the way into the shelf.
      const delay = this.current?.card.ownerDocument === card.ownerDocument ? 240 : 140;
      this.cancelPending();
      const owner = card.win;
      const id = owner.setTimeout(() => {
        this.pending = undefined;
        if (this.useHover() && this.current?.card !== card) this.open(card, members);
      }, delay);
      this.pending = { card, cancel: () => owner.clearTimeout(id) };
    });
    card.addEventListener("pointerleave", () => {
      if (this.pending?.card === card) this.cancelPending();
    });
  }

  open(card: HTMLElement, members: ShortcutButton[], keyboard = false): void {
    const doc = card.ownerDocument;
    const win = doc.defaultView;
    if (!win || this.busy(card) || !members.length) return;
    if (this.current?.card === card) {
      this.close();
      return;
    }
    this.clear();
    const layout = this.measure(card, members.length);
    if (!layout) return;

    const root = doc.body.createDiv({
      cls: "about-blank-shortcut-shelf",
      attr: { role: "menu", "aria-labelledby": card.id },
    });
    const strip = root.createDiv({ cls: "about-blank-shelf-items" });
    const controller = new win.AbortController();
    const { signal } = controller;
    const capture = { signal, capture: true };
    let frame: number | undefined;
    let observer: ResizeObserver | undefined;
    const state: OpenGroup = {
      card, members, root, strip, layout, buttons: [], page: 0,
      schedule: () => {
        if (frame !== undefined || signal.aborted) return;
        frame = win.requestAnimationFrame(() => {
          frame = undefined;
          if (this.current !== state) return;
          const next = this.measure(card, members.length);
          if (!next || this.busy(card) || card.ownerDocument !== doc) {
            this.clear();
            return;
          }
          if (strip.classList.contains("about-blank-pointer-sorting")) return;
          const previous = state.layout;
          const focused = state.buttons.indexOf(doc.activeElement as HTMLButtonElement);
          const index = state.page * previous.pageSize + Math.max(0, focused);
          state.layout = next;
          if (next.pageSize !== previous.pageSize) {
            state.page = Math.floor(index / next.pageSize);
            this.renderPage(state);
            if (focused >= 0) this.focusItem(state, index);
          } else {
            this.position(state);
          }
        });
      },
      dispose: () => {
        controller.abort();
        observer?.disconnect();
        if (frame !== undefined) win.cancelAnimationFrame(frame);
        // A released drop still counts if the user dismisses the shelf during its landing animation.
        state.sorter?.destroy(true);
      },
    };
    this.current = state;
    card.setAttribute("aria-expanded", "true");
    this.renderPage(state);
    const outside = (event: Event) => {
      const path = event.composedPath();
      if (!path.includes(root) && !path.includes(card)) this.close();
    };
    doc.addEventListener("pointerdown", outside, capture);
    doc.addEventListener("focusin", outside, capture);
    doc.addEventListener("keydown", (event) => this.keydown(event, state), capture);
    root.addEventListener("pointerenter", () => this.cancelPending(), { signal });
    win.addEventListener("scroll", (event) => {
      if (event.target !== strip) state.schedule();
    }, capture);
    win.addEventListener("resize", state.schedule, { signal });
    win.addEventListener("blur", () => this.clear(), { signal });
    win.addEventListener("pagehide", () => this.clear(), { signal });
    if (win.ResizeObserver) {
      observer = new win.ResizeObserver(state.schedule);
      observer.observe(card);
      observer.observe(strip);
      if (card.parentElement) observer.observe(card.parentElement);
      const leaf = card.closest(".workspace-leaf-content");
      if (leaf) observer.observe(leaf);
    }
    if (keyboard) this.focusItem(state, 0);
  }

  private measure(card: HTMLElement, count: number): ShelfLayout | null {
    const win = card.win;
    return measureShelf(
      card.getBoundingClientRect(),
      card.parentElement?.getBoundingClientRect(),
      card.closest(".workspace-leaf-content")?.getBoundingClientRect(),
      win.innerWidth, win.innerHeight, count,
    );
  }

  private renderPage(state: OpenGroup): void {
    const { root, strip, layout, page, members } = state;
    state.sorter?.destroy();
    state.sorter = undefined;
    strip.style.removeProperty("height");
    strip.empty();
    strip.scrollTop = 0;
    root.querySelector(".about-blank-shelf-pager")?.remove();
    const start = page * layout.pageSize;
    state.buttons = members.slice(start, start + layout.pageSize)
      .map((member, i) => this.makeButton(state, member, start + i));
    if (members.length > 1) this.bindMemberSort(state);

    if (layout.pageSize < members.length) {
      const pages = Math.ceil(members.length / layout.pageSize);
      const pager = root.createDiv({ cls: "about-blank-shelf-pager" });
      const step = (direction: number) => {
        const label = direction < 0 ? "上一页" : "下一页";
        const arrow = pager.createEl("button", {
          cls: "clickable-icon", attr: { type: "button", "aria-label": label, role: "menuitem" },
        });
        arrow.tabIndex = -1;
        setIcon(arrow, direction < 0 ? "chevron-left" : "chevron-right");
        setTooltip(arrow, label);
        arrow.addEventListener("click", () => {
          if (this.current === state && !strip.classList.contains("about-blank-pointer-sorting")) {
            this.changePage(state, direction);
          }
        });
      };
      step(-1);
      pager.createSpan({ text: (page + 1) + "/" + pages });
      step(1);
    }
    this.position(state);
  }

  private makeButton(state: OpenGroup, member: ShortcutButton, index: number): HTMLButtonElement {
    const button = state.strip.createEl("button", {
      cls: "about-blank-card-item",
      attr: { role: "menuitem", type: "button" },
    });
    button.tabIndex = -1;
    button.dataset.member = String(index);
    this.renderFace(button, member);
    button.addEventListener("pointerdown", (event) => {
      if (event.isPrimary && event.button === 0) delete button.dataset.aboutBlankSuppressClick;
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (event.detail && button.dataset.aboutBlankSuppressClick) {
        event.preventDefault();
        return;
      }
      if (this.current !== state || !state.card.isConnected || !state.strip.contains(button)
        || state.strip.classList.contains("about-blank-pointer-sorting")) return;
      this.close();
      this.onSelect(member, state.card);
    });
    return button;
  }

  private bindMemberSort(state: OpenGroup): void {
    const { members, strip, layout, page } = state;
    const paged = members.length > layout.pageSize;
    const before = members.slice();
    let changed = false;
    state.sorter = new PointerSortController<HTMLButtonElement>({
      rootEl: strip,
      itemSelector: ".about-blank-card-item",
      strategy: "shortcuts",
      scrollEl: strip,
      getItems: () => this.saving.has(members) ? [] : state.buttons,
      getId: button => button.dataset.member!,
      onStart: () => this.cancelPending(),
      expandItems: paged ? () => this.expandForDrag(state) : undefined,
      onCommit: (order, source) => {
        const next = order.map(id => before[Number(id)]);
        changed = true;
        state.page = Math.floor(order.indexOf(source) / layout.pageSize);
        this.saving.add(members);
        void this.reorder(members, before, next).then(saved => {
          this.saving.delete(members);
          const open = this.current;
          if (!saved && open?.members === members) {
            if (open === state) open.page = page;
            this.renderPage(open);
          }
        });
      },
      onSettled: () => {
        if (this.current !== state) return;
        if (paged || changed) this.renderPage(state);
        state.schedule();
      },
    });
  }

  // While dragging, expose adjacent pages to the controller's edge scroll. Keep
  // the original buttons mounted and the visible frame at exactly the same height.
  private expandForDrag(state: OpenGroup): HTMLButtonElement[] {
    const { strip, buttons, members, layout, page } = state;
    const first = buttons[0];
    const start = page * layout.pageSize;
    const offset = first.offsetTop - strip.scrollTop;
    strip.style.height = strip.offsetHeight + "px";
    // Hide the temporary scrollbar before the controller measures the grid.
    strip.classList.add("about-blank-pointer-sorting");
    state.buttons = members.map((member, index) => {
      const visible = buttons[index - start];
      if (visible) return visible;
      const button = this.makeButton(state, member, index);
      if (index < start) strip.insertBefore(button, first);
      return button;
    });
    strip.scrollTop = first.offsetTop - offset;
    return state.buttons;
  }

  private position({ root, strip, layout }: OpenGroup): void {
    root.style.width = layout.width + "px";
    root.style.left = layout.x + "px";
    root.style.setProperty("--cab-shelf-pointer", layout.pointer + "px");
    root.style.setProperty("--cab-shelf-columns", String(layout.columns));
    // Measure the full content, including wrapped labels, even when already clipped.
    const height = strip.scrollHeight + root.offsetHeight - strip.clientHeight;
    const { up, maxHeight, y } = placeShelf(layout, height);
    root.classList.toggle("is-above", up);
    root.style.maxHeight = maxHeight + "px";
    root.style.top = y + "px";
  }

  refreshIcons(): void {
    const state = this.current;
    if (!state) return;
    state.buttons.forEach(button => this.renderFace(button, state.members[Number(button.dataset.member)]));
  }

  reposition(): void {
    this.current?.schedule();
  }

  private changePage(state: OpenGroup, delta: number): void {
    const total = Math.ceil(state.members.length / state.layout.pageSize);
    if (total < 2) return;
    state.page = (state.page + delta + total) % total;
    this.renderPage(state);
  }

  private focusItem(state: OpenGroup, index: number): void {
    const { members, layout } = state;
    const next = (index + members.length) % members.length;
    const page = Math.floor(next / layout.pageSize);
    if (state.page !== page) {
      state.page = page;
      this.renderPage(state);
    }
    const target = state.buttons[next % layout.pageSize];
    target.focus({ preventScroll: true });
    const { strip } = state;
    if (target.offsetTop < strip.scrollTop) strip.scrollTop = target.offsetTop;
    else if (target.offsetTop + target.offsetHeight > strip.scrollTop + strip.clientHeight) {
      strip.scrollTop = target.offsetTop + target.offsetHeight - strip.clientHeight;
    }
  }

  private keydown(event: KeyboardEvent, state: OpenGroup): void {
    if (this.current !== state || event.isComposing || event.defaultPrevented) return;
    if (state.strip.classList.contains("about-blank-pointer-sorting")) return;
    if (event.key === "Tab") { this.close(); return; }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      state.card.focus({ preventScroll: true });
      return;
    }
    const active = state.card.ownerDocument.activeElement;
    if (active !== state.card && !state.root.contains(active)) return;
    const current = state.buttons.indexOf(active as HTMLButtonElement);
    const first = state.page * state.layout.pageSize;
    let index: number;
    switch (event.key) {
      case "Home": index = 0; break;
      case "End": index = state.members.length - 1; break;
      case "ArrowDown":
      case "ArrowRight": index = first + current + 1; break;
      case "ArrowUp":
      case "ArrowLeft": index = first + Math.max(0, current) - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.focusItem(state, index);
  }

  private close(immediate = false): void {
    const active = this.current;
    if (!active) return;
    this.current = undefined;
    const { card, root } = active;
    active.dispose();
    card.setAttribute("aria-expanded", "false");
    if (immediate || root.win.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.remove();
      return;
    }
    root.addClass("is-leaving");
    root.inert = true;
    const owner = root.win;
    const timer = owner.setTimeout(() => {
      root.remove();
      this.finishExit = undefined;
    }, CLOSE_MS);
    this.finishExit = () => {
      owner.clearTimeout(timer);
      root.remove();
      this.finishExit = undefined;
    };
  }

  clear(list?: HTMLElement): void {
    if (!list || (this.pending && list.contains(this.pending.card))) this.cancelPending();
    if (!list || (this.current && list.contains(this.current.card))) this.close(true);
    this.finishExit?.();
  }

  private busy(card: HTMLElement): boolean {
    return !card.isConnected || !!card.closest(".about-blank-pointer-sorting");
  }

  private cancelPending(): void {
    this.pending?.cancel();
    this.pending = undefined;
  }
}
