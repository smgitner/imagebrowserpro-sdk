# ImageBrowserPro Plugin SDK

[GitHub repository](https://github.com/smgitner/imagebrowserpro-sdk) · [Download ZIP](https://github.com/smgitner/imagebrowserpro-sdk/archive/refs/heads/main.zip) · [Register your SDK use](https://browserprostudio.com/sdk-registration/)

**Use Codex or Claude to build your own ImageBrowserPro integration or add-on. Describe your workflow, give the assistant this SDK and its MCP, and develop your plugin without ImageBrowserPro’s application source.**

Developer preview **0.1.0**, targeting the existing **IBP 1.x** plugin interface. The recommended getting-started path is AI-assisted development with **Codex or Claude**: use the bundled prompts, public API definitions, original starter code and MCP checks. Developers can also use the tools directly. The kit contains no IBP application source, license keys, private support tickets or production configuration. Using AI to write a plugin does not require AI inside the finished plugin.

## Who this is for

| Who | Example integration or add-on |
| --- | --- |
| Nonprofit media organizations | Connect an existing CMS and hand off approved photographs with captions and credits. |
| Agencies | Connect a digital asset manager and adapt asset-delivery and metadata mapping to a client’s requirements. |
| Higher-education marketing departments | Prepare campaign metadata and connect institutional media libraries, DAMs or publishing systems. |
| Individual photographers | Update a personal workflow, review metadata readiness, prepare archive handoffs or connect a client’s delivery system. |
| Other teams and developers | Add a focused workflow, report, workspace or integration suited to how they work. |

These are intended uses, not prebuilt vendor connectors. CMS/DAM delivery is one starter; the workflow starter is a general foundation. Metadata preparation and archiving extensions must use documented capabilities, preserve originals and show what has actually been saved or delivered. This preview does not expose a generic metadata-write or archive engine API.

## Part of the Browser Pro Studio ecosystem

ImageBrowserPro is part of the [Browser Pro Studio ecosystem](https://browserprostudio.com/). Plugins let people adapt their IBP workflow and connect their own systems while retaining the existing browsing, selection, metadata and export tools. MediaBrowserPro owns shared DAM indexing, search and collection enrichment. Related workflows may connect with Frame Intake, FrameRelay or BrowserPro Connect through those products’ own supported interfaces.

This SDK targets **ImageBrowserPro**. It does not grant access to other products, promise a universal API, or make one plugin compatible with every Browser Pro Studio app. Each connection needs its own documented API, access scope and real acceptance test. See [ecosystem boundaries](docs/ECOSYSTEM.md).

## Contents

1. [Start here](#start-here)
2. [Build with Codex or Claude and MCP](docs/AI-ASSISTANTS.md)
3. [Public API and compatibility](docs/API.md)
4. [Custom CMS / DAM connectors](docs/CONNECTORS.md)
5. [Security, accessibility and acceptance](docs/ACCEPTANCE.md)
6. [Roadmap](docs/roadmap.md)
7. [Package the SDK for another developer](#package-the-sdk-for-another-developer)
8. [Download / publish the standalone GitHub repository](docs/GITHUB.md)
9. [Register your plugin and contact the maintainer](docs/REGISTRATION.md)
10. [Browser Pro Studio ecosystem](docs/ECOSYSTEM.md)

## Start here

Requirements: Node **22+**, npm, and a compatible licensed macOS ImageBrowserPro build with plugin installation enabled. Ask your IBP contact to approve your chosen plugin ID for that build/license. Generating a package does not grant installation or bypass edition restrictions. You can build and check the plugin before getting app access.

Download this SDK repository with **Code → Download ZIP**, or clone it into its own directory. You do not need the IBP application repository. Open the SDK and your plugin workspace in Codex or Claude, then give the assistant this prompt:

> Help me build an ImageBrowserPro integration or add-on with this SDK and its MCP. Read AGENTS.md / CLAUDE.md and README.md. My goal is [DESCRIBE THE WORKFLOW]. Ask for the external API specification if needed. Choose the workflow or CMS/DAM starter, explain the data flow, and use only documented APIs. Keep original media intact and credentials in secure host settings. Implement and test the plugin, run the SDK validation, security and accessibility checks, and fix findings. Package an .ibplugin and report what still needs real-app testing. Prepare a plugin registration summary for my review; do not submit or publish anything without my permission.

Follow [Codex / Claude MCP setup](docs/AI-ASSISTANTS.md). The assistant can guide you through the commands below. From the SDK directory:

```sh
npm ci --ignore-scripts
npm test
node bin/ibp-plugin-sdk.cjs init cms ../organization-cms organization-cms
node bin/ibp-plugin-sdk.cjs validate ../organization-cms
node bin/ibp-plugin-sdk.cjs security ../organization-cms
```

Use `init workflow` for a read-only selection workflow. The `cms` starter is for CMS or DAM integrations. Adapt **`connector.cjs`** to the organization’s documented API. The shared workspace and delivery code provide explicit approval, sequential batches and local delivery receipts. There is no universal CMS protocol: the included sample mapping must match or be adapted to your server.

```sh
node bin/ibp-plugin-sdk.cjs package ../organization-cms ../plugin-packages
```

The result is `organization-cms-0.1.0.ibplugin` plus a printed SHA-256. Only `plugin.json` and its explicit `sdk.files` list enter the archive. No build hooks or plugin code run during validation or packaging. No root repository, build system, source aliases or private API imports are used. Increment `plugin.json`’s version before rebuilding changed code; an existing versioned file is never overwritten.

In IBP, open **Settings → Plugins → Install Plugin File…**, choose the archive and enable the plugin. Open its workspace from the plugin card/sidebar. Configure the endpoint/token in the plugin’s options in Plugin Manager. Test connection, then deliver disposable approved JPEG export copies to a test CMS/DAM. Verify the remote item and its metadata before production use. See the [acceptance checklist](docs/ACCEPTANCE.md).

## Codex / Claude and MCP

The [AI development guide](docs/AI-ASSISTANTS.md) covers both general add-ons and CMS/DAM integrations. Start with your workflow description, not application source. The assistant should ask for missing requirements, use the public contract and keep changes within your plugin project.

The SDK MCP supplies guides, API types, templates, validation, static security checks, and axe accessibility checks of a rendered HTML snapshot. Checks produce scoped evidence; they do not certify a plugin or replace installed-app, keyboard and VoiceOver testing.

## Tell us what you build

[Register your SDK project with Browser Pro Studio](https://browserprostudio.com/sdk-registration/) when you start an integration or add-on. Tell us who you are, what you are building, who it is for, and how you intend to use the SDK. The website form records your contact details and project summary privately for site administrators; internal projects can register without sharing source code. Optional fields include organization, plugin ID, public project URL, and SDK/IBP versions.

Registration is voluntary. It does not grant an app license, plugin installation access, compatibility approval, endorsement, or catalog listing. Do not include private media, service endpoints, client data, or credentials. Nothing is reported automatically by the SDK or your plugin. [Registration details](docs/REGISTRATION.md).

The website registration page must be deployed before it can accept submissions. If it is unavailable, you may use **Issues → New issue → Register a plugin** for a public registration/discussion; GitHub issues are public, so share only non-confidential information.

## Cost and repeated work

Reuse the host UI/React, secure settings and command bridge instead of building another desktop app. Develop the connector locally, batch approved deliveries, and skip identical bytes already delivered to the same endpoint/credential. No model calls, subscriptions or per-image AI fees are required by this SDK. Your CMS, hosting, IBP licensing and chosen coding assistant may have their own costs. No comparison with competing apps has been measured.

## Package the SDK for another developer

From the SDK directory:

```sh
npm test
npm pack --ignore-scripts --pack-destination /absolute/path/to/handoff
```

Share only the resulting `browserprostudio-ibp-plugin-sdk-0.1.0.tgz`, not the parent app checkout. The package’s explicit `files` list limits contents to this standalone kit. The recipient unpacks it and runs the start-here steps. `private: true` prevents accidental npm publication. Publication and distribution remain separate actions; this preview is not a public npm release.

Backend plugins currently have Electron main-process privileges. Install only reviewed, trusted plugins; manifest permissions are not an isolation boundary. The SDK version is a developer-tool version, not a newly enforced host API version. Installed-app acceptance and a stronger third-party execution boundary remain roadmap gates.

## License

The SDK tools, public definitions, documentation and original starter code are [MIT licensed](LICENSE). Keep the included copyright/license notice when reusing that code; generated plugins include `SDK-NOTICE.txt`. This license covers this SDK repository only. It does not license the private ImageBrowserPro application, grant an app/plugin entitlement, or change a third-party service’s terms. Your own plugin code and dependencies need their own appropriate notices and licensing decisions.
