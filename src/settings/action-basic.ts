import {
  type ShortcutAction,
  type ShortcutButton,
  type ShortcutItem,
  renamedVaultPath,
  resolveLink,
  targetLabels,
} from "src/reusable/shortcut-actions";
import isPlainObject from "src/utils/isPlainObject";

// Keep CAB's existing disk keys. Shared editors and clipboard work with ShortcutItem.
export interface Action {
  icon: string;
  name: string;
  content:
    | { kind: "command"; commandName: string; commandId: string }
    | { kind: "file"; fileName: string; filePath: string; openMode?: ShortcutAction["openMode"] }
    | { kind: "url"; url: string }
    | { kind: "local-file"; filePath: string; htmlMode?: ShortcutAction["htmlMode"] }
    | { kind: "local-folder"; filePath: string }
    | { kind: "group"; items: ShortcutButton[] };
}

export function newShortcut(): ShortcutButton {
  return { kind: "button", name: "", icon: "", action: { type: "command", target: "" } };
}

function isMember(value: unknown): value is ShortcutButton {
  if (!isPlainObject(value) || value.kind !== "button" || !isPlainObject(value.action)) return false;
  const action = value.action;
  return typeof value.name === "string" && typeof value.icon === "string"
    && typeof action.type === "string" && Object.keys(targetLabels).includes(action.type)
    && typeof action.target === "string"
    && (action.commandName === undefined || typeof action.commandName === "string");
}

// Normalize once on load. Leave intact objects (including incomplete drafts) in
// their original slots so card identity survives subsequent settings saves.
export function readActions(input: unknown): Action[] {
  if (!Array.isArray(input)) return [];
  const result: Action[] = [];
  for (const value of input as unknown[]) {
    if (!isPlainObject(value) || !isPlainObject(value.content)) continue;
    const content = value.content;
    const name = typeof value.name === "string" ? value.name : "";
    const icon = typeof value.icon === "string" ? value.icon : "";
    if (content.kind === "group") {
      const items = Array.isArray(content.items) ? content.items.filter(isMember) : [];
      result.push({ name, icon, content: { kind: "group", items } });
    } else if (
      (content.kind === "command" && typeof content.commandId === "string")
      || (content.kind === "url" && typeof content.url === "string")
      || ((content.kind === "file" || content.kind === "local-file" || content.kind === "local-folder")
        && typeof content.filePath === "string")
    ) {
      if (content.kind === "command" && typeof content.commandName !== "string") {
        content.commandName = content.commandId;
      }
      const entry = value.name === name && value.icon === icon ? value : { ...value, name, icon };
      result.push(entry as unknown as Action);
    }
  }
  return result;
}

export function shortcutOf({ name, icon, content }: Action): ShortcutItem {
  const button = (action: ShortcutAction): ShortcutButton => ({ kind: "button", name, icon, action });
  switch (content.kind) {
    case "group":
      return { kind: "group", name, icon, items: content.items };
    case "command":
      return button({ type: "command", target: content.commandId, commandName: content.commandName });
    case "file":
      return button({ type: "file", target: content.filePath, openMode: content.openMode ?? "current" });
    case "local-file":
      return button({ type: "local-file", target: content.filePath, htmlMode: content.htmlMode ?? "viewer" });
    case "local-folder":
      return button({ type: "local-folder", target: content.filePath });
    case "url":
      return resolveLink(content.url)?.kind === "html"
        ? button({ type: "local-file", target: content.url, htmlMode: "viewer" })
        : button({ type: "url", target: content.url });
  }
}

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

export function storedAction(item: ShortcutItem): Action {
  const { name, icon } = item;
  if (item.kind === "group") {
    return { name, icon, content: { kind: "group", items: structuredClone(item.items) } };
  }
  const { type: kind, target, commandName, openMode, htmlMode } = item.action;
  switch (kind) {
    case "command":
      return { name, icon, content: { kind, commandId: target, commandName: commandName || target } };
    case "file":
      return { name, icon, content: { kind, filePath: target, fileName: fileName(target), openMode } };
    case "url":
      return { name, icon, content: { kind, url: target } };
    case "local-file":
      return { name, icon, content: { kind, filePath: target, htmlMode } };
    case "local-folder":
      return { name, icon, content: { kind, filePath: target } };
  }
}

export function renameShortcut(item: ShortcutItem, oldPath: string, nextPath: string): boolean {
  let changed = false;
  for (const { action } of item.kind === "group" ? item.items : [item]) {
    if (action.type !== "file") continue;
    const next = renamedVaultPath(action.target, oldPath, nextPath);
    if (next === action.target) continue;
    action.target = next;
    changed = true;
  }
  return changed;
}

// Preserve the identity of each card so in-flight sorts and open editors keep their targets.
export function renameFiles(actions: Action[], oldPath: string, nextPath: string): boolean {
  let changed = false;
  for (const entry of actions) {
    const content = entry.content;
    if (content.kind === "group") {
      for (const item of content.items) {
        if (renameShortcut(item, oldPath, nextPath)) changed = true;
      }
    } else if (content.kind === "file") {
      const path = renamedVaultPath(content.filePath, oldPath, nextPath);
      if (path === content.filePath) continue;
      content.filePath = path;
      content.fileName = fileName(path);
      changed = true;
    }
  }
  return changed;
}
