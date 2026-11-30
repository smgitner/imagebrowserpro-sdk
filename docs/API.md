# Public developer-preview API

Read [the types](../types/index.d.ts) alongside this guide. This contract documents a narrow existing interface; it does not expose IBP implementation. SDK 0.1 targets IBP 1.x, but a version declaration alone is not compatibility proof. Current host compatibility checks are coarse; exact build/edition/license acceptance is required.

## Backend

An entry such as `index.cjs` exports `activate(api)` and optionally `deactivate()`. Activation registers commands only; do not contact a CMS, open a dialog, read media or upload at startup. Release timers/resources and cancel work you own on deactivation.

| API | Behavior |
| --- | --- |
| `api.commands.register('local-id', handler, {rendererCallable:true})` | Registers `plugin-id.local-id`. Never register an already-prefixed ID. |
| `api.images.getSelected()` | Returns `Promise<string[]>` of selected paths, with focused-photo fallback. Requires `images:read`; paths can be original media. |
| `api.images.getMetadata(path)` | Returns host metadata; the schema is not frozen. Requires `images:read`; handle failure and absent fields. |
| `api.settings.get/set(key, value)` | Uses manifest defaults. A string setting marked `secure:true` is encrypted by the host. Never use ordinary storage for credentials. |
| `api.storage.get/set/delete(key, value)` | Plugin-local JSON values, for ordinary preferences/receipts. Not a credential vault or a concurrent database. |
| `api.ui.showMessage(message, type)` | Sends a text notification. |
| `api.ui.showDialog(options)` | Native Electron message box; returns `{response, checkboxChecked}`. Use Cancel as the default for external delivery. |

Declare only permissions needed by your plugin. The preview supports `images:read`, `storage:local`, `network`, `filesystem`, `ui:commands`. These declarations describe intent and gate some host APIs; they do **not** constrain Node code in a backend. No arbitrary CMS request method is provided by `api.network`; that internal licensed-service API is outside this SDK.

Node built-ins and Electron’s public `dialog` may be used in the backend, with main-process privileges and explicit user action. Renderer code must not receive tokens or perform privileged filesystem operations. The CMS starter uses native file selection to choose approved JPEG derivatives. There is no generic public SDK API for generating toned/exported copies, writing IPTC, or browsing every DAM. Reuse IBP’s normal export workflow; do not invent host methods or import app files.

## Frontend

`frontend: {entry:'workspace.mjs', style:'workspace.css'}` names ready-to-load browser ESM/CSS. The starter needs no bundler. The host supplies `globalThis.__IBP_PLUGIN_HOST__.react`; export named React components and `pluginConfig` with `id`, `defaultRoute`, `routes` and `sidebarItems`. Route component names must match exports. Reuse host React; never bundle a second copy.

The documented renderer bridge is `window.api.pluginExecuteCommand('plugin-id.local-id', ...args)`. Only expressly renderer-callable commands are available. Validate arguments in the backend, where credentials and privileged operations remain. Avoid scraping the app DOM or calling unrelated preload functions.

## Manifest and packaging

Required fields: `name`, `displayName`, `version`, `imagebrowser.version`, `main`, `permissions`, `sdk.files`. `contributes.commands` uses local IDs; `contributes.settings` supports string/boolean settings. The host ignores the SDK packaging field; the tool uses it as an explicit archive allowlist.

This preview packages self-contained CommonJS and prebuilt browser ESM. Relative imports must refer to files included in `sdk.files`. Dependencies must be bundled by the developer into declared runtime files; `node_modules` is not shipped and no dependency on IBP’s private installed modules is supported. Assets, scripts and manifests are limited to 2 MiB each and 16 MiB total. No symlinks, path traversal, credential/settings files, app internals or package install scripts enter the archive.

Build and license gates still apply. Stop on incompatibility or entitlement errors and contact the app owner; never weaken them to test a plugin.
