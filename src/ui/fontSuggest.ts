import {
  AbstractInputSuggest,
  type App,
} from "obsidian";

import {
  getSystemFontFamilies,
} from "src/services/systemFontService";

import {
  formatCssFontFamily,
} from "src/utils/font";

const GENERIC_FONT_FAMILIES = [
  "system-ui",
  "sans-serif",
  "serif",
  "monospace",
];

const OBSIDIAN_BUNDLED_FONT_FAMILIES = [
  "Inter",
  "Source Code Pro",
];

const OBSIDIAN_FONT_CANDIDATES = [
  "Segoe UI",
  "Arial",
  "Arial Black",
  "Bahnschrift",
  "Calibri",
  "Cambria",
  "Cambria Math",
  "Candara",
  "Comic Sans MS",
  "Consolas",
  "Constantia",
  "Corbel",
  "Courier New",
  "Ebrima",
  "Franklin Gothic Medium",
  "Gabriola",
  "Gadugi",
  "Georgia",
  "HoloLens MDL2 Assets",
  "Impact",
  "Ink Free",
  "Javanese Text",
  "Leelawadee UI",
  "Lucida Console",
  "Lucida Sans Unicode",
  "Malgun Gothic",
  "Marlett",
  "Microsoft Himalaya",
  "Microsoft JhengHei",
  "Microsoft New Tai Lue",
  "Microsoft PhagsPa",
  "Microsoft Sans Serif",
  "Microsoft Tai Le",
  "Microsoft YaHei",
  "Microsoft Yi Baiti",
  "MingLiU-ExtB",
  "Mongolian Baiti",
  "MS Gothic",
  "MV Boli",
  "Myanmar Text",
  "Nirmala UI",
  "Palatino Linotype",
  "Segoe MDL2 Assets",
  "Segoe Print",
  "Segoe Script",
  "Segoe UI Historic",
  "Segoe UI Emoji",
  "Segoe UI Symbol",
  "SimSun",
  "Sitka",
  "Sylfaen",
  "Symbol",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
  "Webdings",
  "Wingdings",
  "Yu Gothic",
  "American Typewriter",
  "Andale Mono",
  "Arial Narrow",
  "Arial Rounded MT Bold",
  "Arial Unicode MS",
  "Avenir",
  "Avenir Next",
  "Avenir Next Condensed",
  "Baskerville",
  "Big Caslon",
  "Bodoni 72",
  "Bodoni 72 Oldstyle",
  "Bodoni 72 Smallcaps",
  "Bradley Hand",
  "Brush Script MT",
  "Chalkboard",
  "Chalkboard SE",
  "Chalkduster",
  "Charter",
  "Cochin",
  "Copperplate",
  "Courier",
  "Didot",
  "DIN Alternate",
  "DIN Condensed",
  "Futura",
  "Geneva",
  "Gill Sans",
  "Helvetica",
  "Helvetica Neue",
  "Herculanum",
  "Hoefler Text",
  "Lucida Grande",
  "Luminari",
  "Marker Felt",
  "Menlo",
  "Monaco",
  "Noteworthy",
  "Optima",
  "Palatino",
  "Papyrus",
  "Phosphate",
  "Rockwell",
  "Savoye LET",
  "SignPainter",
  "Skia",
  "Snell Roundhand",
  "Times",
  "Trattatello",
  "Zapfino",
];

const FONT_PROBE_TEXT = "abcdefghijklmnopqrstuvwxyz0123456789中文字体测试";
const FONT_BASELINES = ["monospace", "sans-serif", "serif"];

interface FontDetector {
  context: CanvasRenderingContext2D;
  baselines: Map<string, number>;
}

let availableFontFamiliesPromise: Promise<string[]> | null = null;

const createFontDetector = (document: Document): FontDetector | null => {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) {
    return null;
  }
  const baselines = new Map<string, number>();
  FONT_BASELINES.forEach((baseline) => {
    context.font = `72px ${baseline}`;
    baselines.set(baseline, context.measureText(FONT_PROBE_TEXT).width);
  });
  return { context, baselines };
};

const isFontAvailable = (
  detector: FontDetector | null,
  fontFamily: string,
): boolean => {
  if (!detector || !fontFamily.trim()) {
    return false;
  }
  if (GENERIC_FONT_FAMILIES.includes(fontFamily)) {
    return true;
  }
  for (const baseline of FONT_BASELINES) {
    detector.context.font = `72px ${formatCssFontFamily(fontFamily)}, ${baseline}`;
    if (
      detector.context.measureText(FONT_PROBE_TEXT).width
      !== detector.baselines.get(baseline)
    ) {
      return true;
    }
  }
  return false;
};

const loadAvailableFontFamilies = async (
  document: Document,
): Promise<string[]> => {
  const detector = createFontDetector(document);
  const fontFamilies = [
    ...GENERIC_FONT_FAMILIES,
    ...OBSIDIAN_BUNDLED_FONT_FAMILIES,
  ];
  const seen = new Set(fontFamilies);
  const systemFontFamiliesPromise = getSystemFontFamilies();
  const ownerWindow = document.defaultView ?? window;

  for (let index = 0; index < OBSIDIAN_FONT_CANDIDATES.length; index += 1) {
    const font = OBSIDIAN_FONT_CANDIDATES[index];
    if (font && !seen.has(font) && isFontAvailable(detector, font)) {
      seen.add(font);
      fontFamilies.push(font);
    }
    if ((index + 1) % 10 === 0) {
      await new Promise<void>((resolve) => {
        ownerWindow.setTimeout(resolve, 0);
      });
    }
  }

  const systemFontFamilies = await systemFontFamiliesPromise;
  for (let index = 0; index < systemFontFamilies.length; index += 1) {
    const font = systemFontFamilies[index];
    if (font && !seen.has(font)) {
      seen.add(font);
      fontFamilies.push(font);
    }
    if ((index + 1) % 100 === 0) {
      await new Promise<void>((resolve) => {
        ownerWindow.setTimeout(resolve, 0);
      });
    }
  }

  return fontFamilies.sort((left, right) => left.localeCompare(right));
};

export class FontSuggest extends AbstractInputSuggest<string> {
  private readonly detector: FontDetector | null;
  private readonly fontFamiliesPromise: Promise<string[]>;

  constructor(app: App, private readonly inputEl: HTMLInputElement) {
    super(app, inputEl);
    this.limit = 50;
    this.detector = createFontDetector(inputEl.ownerDocument);
    availableFontFamiliesPromise ??= loadAvailableFontFamilies(
      inputEl.ownerDocument,
    );
    this.fontFamiliesPromise = availableFontFamiliesPromise;
    this.inputEl.addEventListener("focus", this.handleFocus);
  }

  destroy(): void {
    this.inputEl.removeEventListener("focus", this.handleFocus);
    this.close();
  }

  async resolveFontFamily(fontFamily: string): Promise<string | null> {
    const normalizedFontFamily = fontFamily.trim().toLocaleLowerCase();
    if (!normalizedFontFamily) {
      return "";
    }
    const fontFamilies = await this.fontFamiliesPromise;
    const systemFamily = fontFamilies.find((font) => (
      font.trim().toLocaleLowerCase() === normalizedFontFamily
    ));
    if (systemFamily) {
      return systemFamily;
    }
    return isFontAvailable(this.detector, fontFamily)
      ? fontFamily.trim()
      : null;
  }

  protected async getSuggestions(query: string): Promise<string[]> {
    const fontFamilies = await this.fontFamiliesPromise;
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) {
      return fontFamilies;
    }
    return fontFamilies
      .filter((font) => font.toLocaleLowerCase().includes(normalizedQuery))
      .sort((left, right) => {
        const leftStartsWith = left.toLocaleLowerCase().startsWith(normalizedQuery);
        const rightStartsWith = right.toLocaleLowerCase().startsWith(normalizedQuery);
        return Number(rightStartsWith) - Number(leftStartsWith);
      });
  }

  renderSuggestion(font: string, element: HTMLElement): void {
    element.addClass("about-blank-font-suggestion");
    element.style.setProperty(
      "--about-blank-font-preview",
      `${formatCssFontFamily(font)}, var(--font-interface)`,
    );
    element.setText(font.trim());
  }

  private readonly handleFocus = (): void => {
    const ownerWindow = this.inputEl.ownerDocument.defaultView;
    const EventConstructor = ownerWindow?.Event ?? Event;
    this.inputEl.dispatchEvent(new EventConstructor("input", { bubbles: true }));
  };
}
