<p align="center">
  <img src="./public/icons/icon-128.png" alt="TabWeave icon" width="96" height="96">
</p>

<h1 align="center">TabWeave</h1>

<p align="center">
  Rule-driven Chrome tab grouping for people who keep a lot of tabs open.
</p>

<p align="center">
  <a href="./README.zh-CN.md">中文文档</a> ·
  <a href="https://chromewebstore.google.com/detail/tabweave/pmfoefbiapldlpljfpjienjahdfmefej">Chrome Web Store</a> ·
  <a href="./PRIVACY.md">Privacy Policy</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

TabWeave is a Chrome extension for keeping tab groups clean with rule-based automation. It can group tabs by domain, full URL, page title, or regular expressions, then keep existing managed groups in sync as pages finish loading.

## Highlights

- **Rule-based tab grouping** using domain, URL, title, contains, equals, and regex matching.
- **Multiple conditions per rule**. Each condition has its own field, match mode, and pattern.
- **Side panel workspace** for checking groups, expanding/collapsing groups, closing tabs, and creating manual groups.
- **Options page** for rule CRUD, drag-to-reorder priority, import/export, preferences, shortcuts, and issue links.
- **Automatic reconciliation**. If a tab no longer matches the rule that grouped it, TabWeave can move it back to ungrouped.
- **Dark, light, and system themes**.
- **Chinese / English UI**, defaulting to the browser language.
- **Chrome command shortcuts** for opening the side panel, organizing the current window, closing duplicate tabs, and opening Command search.
- **Command search** for jumping to open tabs, tab groups, history entries, and built-in cleanup commands.
- **Tab snooze**: schedule tabs or groups to close now and reopen at a specified time, with optional daily recurrence.
- **Window snapshots**: save and restore all tabs and groups of a window in one click.

## Screens and entry points

- Click the toolbar icon to open the **side panel** for the current window.
- Open **Settings** to edit rules, preview matches or protect sites from hibernation. Save with ⌘S or Ctrl+S. Language, theme and density take effect immediately.
- New tabs open the **TabWeave workspace**. To show only search on new tabs, turn off **Show workspace on new tabs** in **General & Shortcuts** and save. You can still open the full workspace from the same settings page.

AI grouping is optional. Use a supported Chrome built-in model or send tab details to a cloud provider you choose. Page excerpts are off by default. Enable **Use page content** and grant website access once to include eligible pages when you run AI grouping manually. **Test article extraction** shows what was extracted from the tabs you pick on your device. Review grouping suggestions before applying them. See the [privacy policy](PRIVACY.md).

The background service worker listens for tab creation, tab updates, and extension commands.

## Default rules

TabWeave includes a practical starter set:

| Rule | Examples | Group |
| --- | --- | --- |
| Chrome and extension pages | `chrome://settings/`, extension options pages | `Chrome` |
| GitHub workflow | `github.com` | `Code` |
| Documentation | docs, documentation, guide, manual, 文档, 指南 | `Docs` |
| AI assistants | ChatGPT, Claude, Gemini, Perplexity, Poe, Kimi, Doubao | `AI` |
| Design tools | Figma, Canva, Dribbble, Behance | `Design` |
| Notes and knowledge | Notion, Yuque, Feishu, Lark | `Notes` |
| Mail and calendar | Gmail, Outlook, Google Calendar | `Mail` |
| Video and streaming | YouTube, Bilibili, Netflix, Vimeo, Twitch, Douyin, Kuaishou, iQIYI, Youku | `Video` |
| Images and static assets | icon, img, image, upload, svg, png, jpg, webp | `Assets` |
| Local development | `localhost`, `127.0.0.1`, `0.0.0.0`, `::1` | `Local Dev` |

Default rules are installed for a fresh setup and can be restored from the Options page. After you save changes, your rule list is treated as intentional: deleting every rule keeps the list empty instead of recreating the defaults.

## Rule model

A rule contains:

- Rule name
- Target group name
- Group color
- Enabled state
- One or more match conditions

Each condition contains:

- **Field**: domain, URL, or title
- **Mode**: contains, equals, or regex
- **Pattern**: one or more lines; each line is treated as an OR condition

Rules are evaluated from top to bottom. The first enabled rule that matches a tab decides the target group.

## Import and export

Use **Export** from the Options page to save rules and preferences to a JSON file.

Use **Import** to restore from a JSON file. Confirming an import creates a draft. Saving the draft replaces the entire rule list and applies the preferences included in the file.

## Development

```bash
npm install
npm run dev
```

The Vite dev server is useful for React page development. Chrome extension APIs require loading the built `dist` directory in Chrome.

## Build

```bash
npm run build
```

Then load the extension:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the project `dist` directory.

Run `npm run package:store` to create the store ZIP in `releases/`.

## Shortcuts

Declared shortcuts:

| Action | macOS | Windows / Linux |
| --- | --- | --- |
| Open TabWeave | Command + B | Ctrl + B |
| Organize tabs | Option + Shift + G | Ctrl + Shift + G |
| Deduplicate tabs | Option + Shift + D | Ctrl + Shift + X |
| Command search | Command + Shift + K | Ctrl + Shift + K |

Chrome may leave a shortcut unset if it conflicts with another command. You can change shortcuts at:

```text
chrome://extensions/shortcuts
```

## Sync notes

TabWeave can store preferences and rules in `chrome.storage.sync`. During development, cross-device sync only works reliably when the extension ID is the same on every device. Unpacked extensions often have different IDs across machines. Published Chrome Web Store extensions have stable IDs.

For development builds, import/export is the most reliable way to move rules between machines. Because import replaces the whole rule set, export the current setup first if you may want to roll back.

## Project structure

```text
src/
  background.ts          MV3 service worker
  popup.tsx              Side panel workspace
  options.tsx            Options / rule editor
  components/ui.tsx      Shared UI primitives
  lib/
    constants.ts         Default rules, colors, storage keys
    grouping.ts          Rule matching, grouping, reconciliation
    i18n.ts              Chinese / English messages
    links.ts             GitHub and extension metadata links
    shortcuts.ts         Platform-aware shortcut formatting
    storage.ts           chrome.storage wrapper
    theme.ts             Theme application helpers
    types.ts             Shared TypeScript types
public/
  manifest.json          Chrome extension manifest
  icons/                 Extension icons
store-assets/
  chrome-web-store-assets.json  Chrome Web Store upload asset map
  store-*.png                   Store screenshots
```

## License

MIT
