# TabWeave Privacy Policy

Last updated: December 28, 2026

TabWeave is a Chrome extension for organizing browser tabs into useful tab groups. This policy explains what information TabWeave handles, how it is used, and when it may be shared.

## Information TabWeave Handles

TabWeave may access the following information in Chrome to provide its tab organization features:

- Open tab metadata, including tab titles, URLs, domains, window IDs, tab group names, and tab activity state.
- Browser history entries when the command search feature is used to search and reopen history results.
- User-created rules, group preferences, theme and language preferences, hibernation settings, and AI grouping settings.
- AI provider settings entered by the user, including API keys and model or endpoint configuration.
- Optional page context for AI grouping from eligible open tabs, including page descriptions, headings, and short article excerpts. You can also preview that content locally for tabs you select.

TabWeave does not request cookies or read form field values for grouping. Tab titles, URLs, and page text can contain sensitive information. Close pages you want to exclude before running AI grouping with page content enabled.

## How Information Is Used

TabWeave uses this information only to provide and improve its single purpose: organizing and navigating browser tabs.

Specifically, TabWeave uses tab metadata and user rules to:

- Match tabs against grouping rules.
- Create, rename, collapse, deduplicate, or hibernate tab groups.
- Show open tabs, groups, commands, and matching history results in the extension UI.
- Apply user preferences such as grouping scope, theme, language, and sync behavior.
- Generate an optional AI grouping plan when the user enables and runs AI grouping.

## Storage

TabWeave stores settings in Chrome extension storage:

- General preferences use `chrome.storage.sync`. Rules use `chrome.storage.sync` when rule sync is enabled and `chrome.storage.local` otherwise. A previous copy may remain in the other storage area after switching.
- Window snapshots and scheduled tab reminders, including the tab addresses needed to reopen them, are stored in `chrome.storage.local`.
- AI grouping settings and API keys are stored in `chrome.storage.local`. Page excerpts are processed in memory and are not saved by the extension.

Chrome may sync data stored in `chrome.storage.sync` through the user's Google account if Chrome sync is enabled. TabWeave does not operate its own account system or backend service.

## Sharing and Third Parties

TabWeave does not sell user data and does not share user data with the developer's own server.

When the optional AI grouping feature is enabled and the user runs it with a cloud provider, TabWeave sends selected tab metadata to the AI provider configured by the user. Supported cloud providers include OpenAI, OpenRouter, Google Gemini, or a user-configured OpenAI-compatible endpoint. Depending on the user's settings, this request may include tab titles, domains, URLs, group names, and optional page context. The user's API key is used only to make requests to the selected provider from the extension.

AI grouping omits query strings and fragments from tab URLs. Page reading is off by default. In version 0.9.3 and later, if you opt in and grant website access, TabWeave can read up to 40 eligible open pages in the grouping scope each time you run AI grouping. Earlier versions read only eligible tabs from the sites you selected and authorized. TabWeave extracts descriptions, up to three headings and up to 320 characters of article text per page locally. These snippets can be sent to your chosen model along with the tab metadata. Turn off the setting and save to stop this use. You can manage the underlying website access in Chrome. The extraction preview in 0.9.3 and later reads only the tabs you select and keeps the results on your device. Connection tests send a short test message without tab data.

If the user selects Chrome built-in AI for AI grouping, TabWeave asks Chrome to process the grouping prompt locally with the browser-managed on-device model when it is available. In that mode, TabWeave does not send the AI grouping prompt to a TabWeave server or to a user-configured cloud AI provider.

When you search the web from the TabWeave workspace, Chrome sends the query to your current default search provider through the Chrome Search API.

Third-party services process information according to their own privacy policies and terms.

## Limited Use

TabWeave limits its use of user data to providing or improving its tab organization, tab navigation, history search, hibernation, deduplication, and optional AI grouping features. TabWeave does not use user data for advertising, user profiling, creditworthiness, or unrelated purposes.

The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Remote Code

TabWeave does not load or execute remotely hosted extension code. Optional AI providers return grouping suggestions as data; they are not executed as extension code.

## Data Retention and Deletion

TabWeave keeps settings only as long as they remain in Chrome extension storage. Users can delete this data by:

- Removing the extension from Chrome.
- Clearing the extension's storage data in Chrome.
- Editing or deleting rules and preferences from TabWeave's Options page.
- Removing AI provider API keys from TabWeave's Options page.
- Deleting snapshots and scheduled reminders from the workspace.

## Security

Remote AI providers must use HTTPS. HTTP is allowed only for a local server at localhost, 127.0.0.1 or [::1]. Only configure trusted endpoints and enter keys you are comfortable storing locally.

## Contact

For privacy questions or requests, please contact the developer through the TabWeave GitHub repository:

https://github.com/zxpzdtom/tabweave
