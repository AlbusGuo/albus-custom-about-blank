const GENERIC_FONT_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
]);

export const formatCssFontFamily = (fontFamily: string): string => {
  return fontFamily
    .replace(/"/g, "")
    .split(",")
    .map((value) => ({
      exact: value.replace(/^\s+/, ""),
      normalized: value.trim(),
    }))
    .filter((value) => Boolean(value.normalized))
    .map(({ exact, normalized }) => {
      if (GENERIC_FONT_FAMILIES.has(normalized.toLocaleLowerCase())) {
        return normalized;
      }
      return `"${exact.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
    })
    .join(", ");
};
