# Security, accessibility and installed acceptance

Use disposable media and a nonproduction CMS/DAM. Record the exact SDK/plugin/app versions, build identity, architecture and license/edition. Do not record secrets or private media in evidence.

## Automated checks

```sh
node /absolute/path/sdk/bin/ibp-plugin-sdk.cjs validate /absolute/path/organization-cms
node /absolute/path/sdk/bin/ibp-plugin-sdk.cjs security /absolute/path/organization-cms
node /absolute/path/sdk/bin/ibp-plugin-sdk.cjs accessibility /absolute/path/organization-cms
```

The matching MCP tools perform the same checks. Validation reads only the manifest and declared files. Security checks flag unsafe paths, credential settings, probable embedded credentials, insecure transport, dynamic code/subprocesses, file mutation, unsafe HTML and private host imports. This is a limited static pattern scan; absence of findings is not a security pass. It does not inspect undeclared files, resolve dependencies or discover every vulnerability. Run `npm audit` for your plugin’s dependency tree and independently review authentication/authorization, injection, path handling, upload limits, destination scoping, redirects, errors, logs and original preservation.

Accessibility checks require a fresh **`accessibility.html`** in the plugin folder, rendered from its actual UI with document language, title, and a main landmark. Include error, empty, busy and result snapshots in your own test suite. The SDK’s own tests demonstrate rendering the starter with the host React contract and checking it with axe. A hand-written mockup is not acceptance for the real UI. Refresh the file after changes; the tool cannot attest freshness.

The MCP reads that HTML without running plugin scripts or fetching resources, and runs its pinned axe engine in jsdom. Snapshots are limited to 256 KiB / 5,000 elements and one concurrent MCP accessibility check. Color contrast is explicitly excluded because this environment has no reliable layout/canvas. Reports include violations, incomplete checks and required manual review. `AUTOMATED_CHECKS_PASSED` means only the included snapshot rules passed. No snapshot produces `NOT_TESTED`. No MCP result certifies the app or clears release gates.

## Behavior and safety

- [ ] Start/enable the plugin without opening a file, contacting a server or sending media.
- [ ] Reject missing credentials, non-HTTPS destinations, redirects, excessive responses, malformed JSON and missing remote IDs. Do not reveal keys in errors or logs.
- [ ] Cancel the file chooser and confirmation; verify zero uploads.
- [ ] Deliver a disposable JPEG and confirm remote bytes/metadata and actual server ID.
- [ ] Retry confirmed successes; verify receipts skip them. Test partial batch failure and uncertain response handling. Never assume exactly-once delivery from a local receipt.
- [ ] Check expired/revoked credentials, loss of network, rate limits, disable/re-enable, shutdown and any resource cleanup. Decide provider-specific cancellation/idempotency before production.
- [ ] Compare originals/sidecars before and after. The CMS starter should need only export copies.

## Real accessibility and app acceptance

- [ ] Install the packaged `.ibplugin` in a compatible licensed macOS app. Record any build/entitlement block; contact IBP rather than bypass it.
- [ ] Open the workspace via the card/sidebar. Test commands, settings, native dialogs, disabling and updating.
- [ ] Navigate entirely by keyboard; check Tab order, visible focus, disabled states, cancellation and focus return.
- [ ] Test VoiceOver names, status/error announcements, native text input, selection, paste and dictation.
- [ ] Check light/dark contrast, zoom, narrow windows, reduced motion and target sizes in the rendered app.
- [ ] Verify host startup/core workflow with the plugin absent or disabled.

## SDK 0.1 evidence boundary

The SDK test suite covers source-free scaffolding/packaging, archive contents, command behavior and delivery consent/receipts using explicitly labeled test doubles, connector response limits, MCP protocol discovery/calls, and axe on starter-rendered snapshots. These tests do not establish installation, a real provider API, VoiceOver or full trust isolation. Complete the checklist above for the exact plugin before sharing it with other users.

Local verification on November 30, 2026: all 14 standalone SDK tests passed on Node 22, including real stdio MCP discovery/calls, starter-rendered axe checks and workspace action/error interaction tests. An additional application-side contract test passed using the host’s actual manifest/frontend methods and native macOS archive extraction. The SDK dependency audit reported zero vulnerabilities after updating the pinned MCP/validation/ZIP libraries. These are developer-preview tool results; the installed-app and real-provider checklists above remain untested.
