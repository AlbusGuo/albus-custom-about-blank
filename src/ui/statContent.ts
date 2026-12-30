import { FESTIVAL_STAT_ID, getDateStatResult, getFestivalResult, todayKey, type DateStatDefinition } from "src/settings/dateStatTypes";

export function appendStatText(bubble: HTMLElement, label: string, value: string): void {
  const row = (kind: string, text: string) => {
    const line = bubble.ownerDocument.createElement("div");
    line.className = "about-blank-stats-bubble-" + kind;
    const content = bubble.ownerDocument.createElement("span");
    content.className = "about-blank-stat-text";
    content.textContent = text;
    line.append(content);
    return line;
  };
  bubble.append(row("label", label), row("value", value));
}

function updateDate(bubble: HTMLElement, stat: DateStatDefinition | typeof FESTIVAL_STAT_ID, now: Date): void {
  const festival = stat === FESTIVAL_STAT_ID;
  const result = festival ? getFestivalResult(now) : getDateStatResult(stat, now);
  const past = result?.phase === "past" || (result?.phase === "today" && !festival && stat.type === "anniversary");
  const platform = bubble.closest(".about-blank-stat-platform");
  for (const target of [bubble, platform]) {
    target?.classList.toggle("is-anniversary", past);
    target?.classList.toggle("is-countdown", !past);
  }

  const [label, value] = Array.from(bubble.querySelectorAll<HTMLElement>(".about-blank-stat-text"));
  label.textContent = result?.label || (festival ? "节日" : stat.title || "日期统计");
  if (!result || result.phase === "today") {
    value.textContent = result ? "就在今天" : "日期无效";
    return;
  }

  const affix = (text: string) => {
    const part = bubble.ownerDocument.createElement("span");
    part.className = "about-blank-stat-affix";
    part.textContent = text;
    return part;
  };
  value.replaceChildren(affix(past ? "已经 " : "还有 "), String(result.days), affix(" 天"));
}

// 两种布局都按变换前的局部宽度适配. 缩放不改变排版尺寸, 字体加载和从隐藏恢复时可重新测量.
export function watchStatContent(
  root: Element,
  dates: ReadonlyMap<string, DateStatDefinition>,
): () => void {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const observer = new win.ResizeObserver(entries => {
    for (const entry of entries) {
      const text = entry.target as HTMLElement;
      const available = text.parentElement?.clientWidth ?? 0;
      const width = entry.contentRect.width;
      if (available && width) {
        text.style.transform = width > available ? `scale(${available / width})` : "";
      }
    }
  });
  root.querySelectorAll(".about-blank-stat-text").forEach(text => observer.observe(text));

  const items = Array.from(root.querySelectorAll<HTMLElement>("div.is-date-stat[data-stat-id]"));
  if (!items.length) return () => observer.disconnect();

  let day = "";
  let timer: number;
  const refresh = () => {
    const now = new Date();
    const key = todayKey(now);
    if (day !== key) {
      for (const item of items) {
        const id = item.dataset.statId ?? "";
        const stat = id === FESTIVAL_STAT_ID ? id : dates.get(id);
        if (stat) updateDate(item, stat, now);
      }
      day = key;
    }
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    win.clearTimeout(timer);
    timer = win.setTimeout(refresh, next.getTime() - now.getTime());
  };
  refresh();
  win.addEventListener("focus", refresh);
  doc.addEventListener("visibilitychange", refresh);
  return () => {
    observer.disconnect();
    win.clearTimeout(timer);
    win.removeEventListener("focus", refresh);
    doc.removeEventListener("visibilitychange", refresh);
  };
}
