// =============================================================================

export const ACTION_KINDS = {
  command: "command",
  file: "file",
  url: "url",
} as const;

export interface ContentOfCommand {
  kind: typeof ACTION_KINDS.command;
  commandName: string;
  commandId: string;
}

export interface ContentOfFile {
  kind: typeof ACTION_KINDS.file;
  fileName: string;
  filePath: string;
}

export interface ContentOfUrl {
  kind: typeof ACTION_KINDS.url;
  url: string;
}

type ContentType = ContentOfCommand | ContentOfFile | ContentOfUrl;

const NEW_ACTION_CONTENT: {
  [ACTION_KINDS.command]: ContentOfCommand;
  [ACTION_KINDS.file]: ContentOfFile;
  [ACTION_KINDS.url]: ContentOfUrl;
} = {
  command: {
    kind: ACTION_KINDS.command,
    commandName: "",
    commandId: "",
  },
  file: {
    kind: ACTION_KINDS.file,
    fileName: "",
    filePath: "",
  },
  url: {
    kind: ACTION_KINDS.url,
    url: "",
  },
} as const;

export interface Action {
  icon: string;
  name: string;
  content: ContentType;
}

export const NEW_ACTION: Action = {
  icon: "",
  name: "",
  content: NEW_ACTION_CONTENT[ACTION_KINDS.command],
} as const;

// =============================================================================

export const newActionClone = (): Action => {
  return structuredClone(NEW_ACTION);
};

export const isActionComplete = (action: Action): boolean => {
  if (!action.name.trim()) {
    return false;
  }
  if (action.content.kind === ACTION_KINDS.command) {
    return Boolean(
      action.content.commandId.trim()
      && action.content.commandName.trim(),
    );
  }
  if (action.content.kind === ACTION_KINDS.file) {
    return Boolean(
      action.content.filePath.trim()
      && action.content.fileName.trim(),
    );
  }
  return Boolean(action.content.url.trim());
};
