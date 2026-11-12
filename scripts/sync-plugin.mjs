import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from "node:fs";
import {
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path";

const VAULT_ROOT = resolve("D:\\Albus");
const OBSIDIAN_ROOT = join(VAULT_ROOT, ".obsidian");
const PLUGINS_ROOT = join(OBSIDIAN_ROOT, "plugins");
const DEPLOY_FILES = ["main.js", "manifest.json", "styles.css"];
const PLUGIN_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const normalizeForComparison = (value) => {
  return resolve(value).replaceAll("/", "\\").toLowerCase();
};

const isInside = (parentPath, childPath) => {
  const relativePath = relative(parentPath, childPath);
  return relativePath.length > 0
    && !relativePath.startsWith("..")
    && !isAbsolute(relativePath);
};

const assertDirectory = (directoryPath, label) => {
  if (!existsSync(directoryPath)) {
    throw new Error(`${label}不存在: ${directoryPath}`);
  }
  const entry = lstatSync(directoryPath);
  if (entry.isSymbolicLink()) {
    throw new Error(`${label}不能是符号链接或目录联接: ${directoryPath}`);
  }
  if (!entry.isDirectory()) {
    throw new Error(`${label}不是目录: ${directoryPath}`);
  }
};

const readJson = (filePath, label) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}无效: ${message}`);
  }
};

const hashFile = (filePath) => {
  return createHash("sha256")
    .update(readFileSync(filePath))
    .digest("hex");
};

const validateDist = (projectRoot, distDir) => {
  assertDirectory(distDir, "构建输出目录");
  const entries = readdirSync(distDir, { withFileTypes: true });
  const entryNames = entries.map((entry) => entry.name).sort();
  const expectedNames = [...DEPLOY_FILES].sort();
  if (entryNames.join("\n") !== expectedNames.join("\n")) {
    throw new Error(
      `dist 只能包含当前部署文件: ${expectedNames.join(", ")}; 实际为: ${entryNames.join(", ")}`,
    );
  }

  DEPLOY_FILES.forEach((fileName) => {
    const filePath = join(distDir, fileName);
    const entry = lstatSync(filePath);
    if (entry.isSymbolicLink() || !entry.isFile() || statSync(filePath).size === 0) {
      throw new Error(`构建产物无效: ${filePath}`);
    }
  });

  const sourceManifest = readJson(join(projectRoot, "manifest.json"), "项目清单");
  const distManifest = readJson(join(distDir, "manifest.json"), "构建清单");
  if (
    distManifest.id !== sourceManifest.id
    || distManifest.version !== sourceManifest.version
  ) {
    throw new Error("dist/manifest.json 与项目清单的 id 或版本不一致");
  }
  if (
    typeof distManifest.id !== "string"
    || !PLUGIN_ID_PATTERN.test(distManifest.id)
  ) {
    throw new Error(`插件 id 不安全: ${String(distManifest.id)}`);
  }
  return distManifest.id;
};

const validateDeploymentRoot = () => {
  assertDirectory(VAULT_ROOT, "Obsidian 库");
  assertDirectory(OBSIDIAN_ROOT, "Obsidian 配置目录");
  assertDirectory(PLUGINS_ROOT, "Obsidian 插件目录");
  const resolvedPluginsRoot = realpathSync(PLUGINS_ROOT);
  if (
    normalizeForComparison(resolvedPluginsRoot)
    !== normalizeForComparison(PLUGINS_ROOT)
  ) {
    throw new Error(`Obsidian 插件目录解析到其他位置: ${resolvedPluginsRoot}`);
  }
  return resolvedPluginsRoot;
};

const prepareTargetDirectory = (pluginsRoot, pluginId) => {
  const targetDir = resolve(pluginsRoot, pluginId);
  if (!isInside(pluginsRoot, targetDir)) {
    throw new Error(`插件同步目标越界: ${targetDir}`);
  }
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir);
  }
  assertDirectory(targetDir, "插件同步目标");
  const resolvedTarget = realpathSync(targetDir);
  if (!isInside(pluginsRoot, resolvedTarget)) {
    throw new Error(`插件同步目标解析到插件目录之外: ${resolvedTarget}`);
  }
  return resolvedTarget;
};

const copyAndVerify = (sourcePath, targetPath) => {
  if (existsSync(targetPath)) {
    const targetEntry = lstatSync(targetPath);
    if (targetEntry.isSymbolicLink() || !targetEntry.isFile()) {
      throw new Error(`目标文件不能覆盖: ${targetPath}`);
    }
  }
  copyFileSync(sourcePath, targetPath);
  if (!existsSync(targetPath) || hashFile(sourcePath) !== hashFile(targetPath)) {
    throw new Error(`同步后内容校验失败: ${targetPath}`);
  }
};

export const syncPluginBuild = ({ projectRoot, distDir }) => {
  const pluginId = validateDist(projectRoot, distDir);
  const pluginsRoot = validateDeploymentRoot();
  const targetDir = prepareTargetDirectory(pluginsRoot, pluginId);

  DEPLOY_FILES.forEach((fileName) => {
    copyAndVerify(join(distDir, fileName), join(targetDir, fileName));
  });

  return {
    pluginId,
    targetDir,
    files: [...DEPLOY_FILES],
  };
};
