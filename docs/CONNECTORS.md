# Connect your CMS or DAM

## Keep the photographer’s workflow short

1. Configure the destination once in Plugin Manager. Store its API token as a secure setting.
2. Select/review photos and captions using IBP’s existing tools. Export editor-approved JPEG copies with the intended IPTC and sizing.
3. Open your plugin, choose **Test CMS / DAM connection**, then **Deliver export copies**.
4. Choose those approved copies and confirm the destination. Read the delivery result; verify the remote asset and captions in the CMS/DAM.

The starter delivers a batch sequentially, never reads browser originals implicitly, sends JPEG bytes unchanged and remembers successful remote IDs locally. An unchanged file already delivered to the same endpoint/credential is skipped on another attempt. No model call is required. Local receipts reduce repeated transfer, but are not server-enforced idempotency: an interrupted response or failed receipt save can leave an uncertain upload. Check the server before retrying. Add provider-supported idempotency keys when available. The starter has no automatic retry, background sync, two-way DAM browser or publish-to-story operation.

## What you adapt

Start with `init cms`. Keep `index.cjs` and `workspace.mjs` for the shared behavior; adapt `connector.cjs` to the actual API. Supply a real protocol specification and a nonproduction CMS/DAM account. No IBP source is required.

| Sample contract | Adaptation point |
| --- | --- |
| HTTPS media endpoint entered by the user | Validate your organization’s permitted origin/path. |
| Bearer token in secure settings | Replace with the provider’s approved auth; do not implement password/OAuth flows by guessing. |
| `GET endpoint` returns JSON | Map a read-only identity/capability check; a JSON response alone does not prove upload permission. |
| `POST endpoint`, raw `image/jpeg`, `X-Filename` URL-encoded | Replace with the provider’s multipart/media request and required fields. |
| JSON response `{ "id": "remote-asset-id" }` | Validate the actual response and return a normalized `{remoteId}` receipt. |
| 25 JPEG copies, 50 MiB each, one request at a time | Tune only against measured server limits; keep bounded requests and cancellation. |

Captions, credits, keywords and rights already embedded in the JPEG travel with its unchanged bytes. That does not prove the remote CMS indexes them. Map and verify explicit metadata fields or an associated metadata request if the API requires it. The SDK has no automatic tagging, name inference, caption generation or collection indexing.

## Economical implementation

One connector module, shared host UI, encrypted settings, local diagnostics, and batch receipts avoid rebuilding common desktop features. Local validation catches packaging mistakes before an app test. MCP gives Codex/Claude the exact contract without loading the application repository. Ask the assistant to read only the needed guide and template, then work on the small connector module. Use synthetic files and local test doubles before spending provider requests. Report the actual transfer count and errors; no measured cost or competitive performance guarantee is implied.

For a team-wide DAM’s indexing, search or collection enrichment, use MediaBrowserPro as the service owner. An IBP connector is a photographer-requested handoff to that DAM, not a replacement indexing engine. Backend plugins are trusted code; review provider credentials, access scope and dependencies before installing one.
