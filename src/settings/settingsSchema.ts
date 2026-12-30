import {
  type Action,
} from "src/settings/action-basic";

import {
  type DateStatDefinition,
} from "src/settings/dateStatTypes";

import {
  type CustomStatDefinition,
} from "src/utils/customStatQuery";

import {
  createNewTabLayout,
  type NewTabLayoutSettings,
} from "src/newTab/layoutTypes";

export interface AboutBlankSettings {
  newTabLayout: NewTabLayoutSettings;
  logoEnabled: boolean;
  logoPath: string;
  logoIcon: string;
  wordmarkText: string;
  wordmarkFontFamily: string;
  particleEffectEnabled: boolean;
  particleUseCustomColor: boolean;
  particleColor: string;
  particleAmbientMotion: ParticleAmbientMotion;
  particleScale: number;
  particleSpacing: number;
  particleDotSize: number;
  particleDisturbRadius: number;
  particleDisturbStrength: number;
  logoSize: number;
  showStats: boolean;
  showFileCount: boolean;
  showStorageSize: boolean;
  showFestival: boolean;
  heatmapEnabled: boolean;
  heatmapDataSource: string;
  heatmapColorSegments: Array<{ min: number; max: number; color: string }>;
  customStats: CustomStatDefinition[];
  statOrder: string[];
  dateStats: DateStatDefinition[];
  dateStatOrder: string[];
  actions: Action[];
  shortcutGroupTrigger: "click" | "hover";
  settingsTab: string;
}

export type ParticleAmbientMotion =
  | "none"
  | "wave"
  | "float"
  | "undulate"
  | "pulse"
  | "ripple"
  | "breathe";

const DEFAULT_SETTINGS: AboutBlankSettings = {
  newTabLayout: createNewTabLayout(),
  logoEnabled: true,
  logoPath: "",
  logoIcon: "",
  wordmarkText: "",
  wordmarkFontFamily: "",
  particleEffectEnabled: true,
  particleUseCustomColor: false,
  particleColor: "#6c31e3",
  particleAmbientMotion: "none",
  particleScale: 1,
  particleSpacing: 3.6,
  particleDotSize: 0.8,
  particleDisturbRadius: 72,
  particleDisturbStrength: 1.45,
  logoSize: 350,
  showStats: true,
  showFileCount: true,
  showStorageSize: true,
  showFestival: false,
  heatmapEnabled: true,
  heatmapDataSource: "note.created",
  heatmapColorSegments: [
    { min: 0, max: 0, color: "var(--background-primary)" },
    { min: 1, max: 2, color: "#9be9a8" },
    { min: 3, max: 5, color: "#40c463" },
    { min: 6, max: 9, color: "#30a14e" },
    { min: 10, max: 999, color: "#216e39" },
  ],
  customStats: [],
  statOrder: [],
  dateStats: [],
  dateStatOrder: [],
  actions: [],
  shortcutGroupTrigger: "click",
  settingsTab: "shortcuts",
};

export const defaultSettingsClone = (): AboutBlankSettings => {
  return structuredClone(DEFAULT_SETTINGS);
};
