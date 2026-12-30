![](https://socialify.git.ci/AlbusGuo/albus-custom-about-blank/image?font=Inter&name=1&owner=1&pattern=Transparent&theme=Light)

[简体中文](README.md) | [English](README_EN.md)

# Custom About Blank

Turn Obsidian's new tab into a stable, efficient, and personal workspace entry point.

Custom About Blank enhances Obsidian's empty new tab directly. It brings search, shortcuts, a custom logo, vault statistics, and a yearly heatmap into one page, with two complete layouts that can be switched instantly. The plugin favors Obsidian APIs and core views and does not require a dedicated home note.

## Highlights

### Two complete new-tab layouts

- **3D view**. An isometric yearly heatmap is the visual focus. Statistics become perspective-matched platforms arranged around the calendar, while the logo, subtitle, search, and shortcuts stay compact and aligned.
- **2D view**. A logo-led composition combines a flat yearly heatmap with statistics rails on both sides. The logo and title can become a colored particle wordmark with pointer interaction and ambient motion.
- Switch layouts directly from the new-tab header with a single click and no intermediate menu.

### Native Obsidian search

- Embeds Obsidian's Search view inside the new tab, preserving search syntax, suggestions, history, and result interactions.
- Search results use a fixed-height panel and open upward when there is not enough room below.
- The search panel stays open while interacting inside it and closes only after clicking outside.

### Shortcuts

- Add shortcuts and one-level groups. Choose click or hover above the Shortcuts heading in settings. Members open in a floating row below the group, or above it when space is limited. The home page stays in place. Click a member to run it, or press Esc or click outside to dismiss.
- Drag a home card or a member inside an open group to reorder it. For groups with several pages, drag near the top or bottom edge to scroll. The group stays on the destination page after the drop. Press Esc during a drag to cancel.
- Each shortcut or group has a single icon. Search for commands or vault files. Files open in the current tab by default, with options for a new tab or window. File and folder renames update vault targets while the plugin is active.
- Open HTTP, HTTPS, mailto, and obsidian links. Bare domains use HTTPS.
- Enter a local file or folder as an absolute path or file URL. For HTML, choose Web Viewer or the system default app. Existing local HTML links keep using Web Viewer.
- In settings, click Copy on the right of an item, group, or group member. Use Paste in the destination list. Copies shared with Custom Buttons carry the name, a single icon, and action settings. Pasting saves an independent copy without running the action.
- Choose Add or Save to apply shortcut, group and statistic changes. Cancel or close to discard them. Confirm the group to save member edits, pastes, deletions and reordering. Dragging on the home page still saves immediately.

### Logo and particle effects

- When [Custom Icons](https://github.com/AlbusGuo/albus-custom-icons) is installed, its public API provides the logo and shortcut icon picker.
- Without Custom Icons, logo selection falls back to the system file picker and other icons fall back to Obsidian's default icon capability.
- The 2D view supports an interactive particle logo with per-pixel color sampling, an optional uniform color, density, size, scale, disturbance radius, and disturbance strength controls.
- Low-cost ambient modes include wave, float, staggered float, heartbeat, ripple, and breathe.
- The 3D view uses a compact logo and subtitle aligned with the search box.

### File and date statistics

- Built-in file count and vault storage statistics.
- Custom file statistics with nested condition groups, property suggestions, multiple comparison operators, and properties discovered from the actual vault, following the interaction model of Obsidian Bases.
- Anniversaries count days elapsed since a date on or before today. New countdowns default to a single date and can repeat weekly, monthly or yearly. Existing countdowns still repeat yearly.
- For anniversaries and one-time countdowns, click the year, month or day to open the calendar. Type digits, use the arrow keys or paste a full date. Press Enter to confirm the date or Escape to restore it. You can also pick a day in the calendar. Confirm the form to save.
- The new tab shows days remaining, marks the event day, then counts elapsed days for one-time events. Recurring events skip nonexistent dates such as February 29 in common years. Choose the last day of the month to include every month.
- Pick a month and day for yearly countdowns or a day for monthly countdowns. Type digits or use the arrow keys to adjust a segment. Escape closes the picker.
- Turn on the festival toggle in the default statistics group to follow the main solar and lunar festivals from [lunar-typescript](https://github.com/6tail/lunar-typescript), plus Qingming and the winter solstice. Names are combined when events coincide. Calculations run offline and exclude public holiday schedules. The toggle starts off unless you already added a festival statistic.
- Both layouts scale long statistic labels and values to fit.
- Click a custom file statistic to open its matching file list.
- Drag statistics to exchange positions, with layout-specific motion for both 2D and 3D views.
- Built-in, custom file, and date statistics use stable and distinct color semantics.

### 2D and 3D yearly heatmaps

- Use file creation time, modification time, or a note date property as the data source.
- Customize value segments and empty-cell colors.
- Click a populated date to inspect its files.
- Year controls stay beside the year label. The 2D and 3D views use continuous cell and pillar transitions respectively.
- Tooltips use Obsidian's native interaction style.

## Requirements

- Obsidian `1.11.4` or newer.
- Desktop only.
- Enable the Web Viewer core plugin to display local HTML inside Obsidian.
- Custom Icons is optional. The plugin remains usable without it.

## Installation

### Obsidian community plugins

1. Open `Settings -> Community plugins -> Browse`.
2. Search for `Custom About Blank`.
3. Install and enable the plugin.

### BRAT

Add this repository in BRAT:

```text
https://github.com/AlbusGuo/albus-custom-about-blank
```

### Manual installation

Download these three files from [Releases](https://github.com/AlbusGuo/albus-custom-about-blank/releases) and place them in `.obsidian/plugins/albus-custom-about-blank/` inside your vault:

```text
main.js
manifest.json
styles.css
```

Reload Obsidian and enable the plugin.

## Basic usage

1. Open a new empty tab.
2. Use the header action to switch between the 2D and 3D new-tab styles.
3. Configure shortcuts, the logo, particles, statistics, and the heatmap data source in plugin settings.
4. Drag shortcuts or statistics to reorder them directly.

The selected layout manages every core component as one composition. There is no separate set of component visibility switches to maintain.

## Compatibility and boundaries

- Running multiple plugins that replace the new tab can cause conflicts.
- The plugin enhances only Obsidian's empty view and does not alter normal Markdown pages.
- Web Viewer uses a temporary loopback address for local HTML and resources in its directory. Open only trusted pages. System opening supports local paths and excludes network shares, programs, scripts, and OS shortcuts.
- Semantic search and external models are not included. Search continues to use Obsidian's native capability.

## Development

```bash
npm install
npm run build
```

The production build type-checks TypeScript and generates `main.js` and `styles.css`.

## Acknowledgments and references

- This project is forked from [About Blank](https://github.com/Ai-Jani/about-blank) `1.2.0`, created by [Ai-Jani](https://github.com/Ai-Jani) and released under the MIT License.
- [Home Tab Plus](https://github.com/Moyf/home-tab-plus) was an important reference for new-tab information architecture, search entry design, and the particle wordmark experience.
- [Home Tab](https://github.com/olrenso/Obsidian-home-tab) is the original project behind Home Tab Plus and inspired the browser-like new-tab concept.
- The particle interaction concept also references [Arknights-FlowingPoints](https://github.com/BlackCoder0/Arknights-FlowingPoints). This plugin implements its own engine for the Obsidian DOM, multi-window behavior, and performance constraints.
- The isometric commit calendar in [github-badge-collection](https://github.com/AlbusGuo/github-badge-collection) informed the visual direction of the 3D heatmap.
- Thanks to the Obsidian community and all authors and contributors of the projects above.

## License

[MIT License](LICENSE). Copyright (c) 2025 Ai-Jani and 2026 Albus.
