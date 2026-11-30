# Plugins in the Browser Pro Studio ecosystem

The [Browser Pro Studio ecosystem](https://browserprostudio.com/) includes related tools for photographic and media workflows. This SDK is the extension point for **ImageBrowserPro**: use it to add a focused workflow or connect a system you already use.

Examples include a nonprofit media CMS, an agency DAM, a university marketing media library, and an individual photographer’s metadata-preparation or archiving handoff. The SDK is not restricted to a particular industry or organization size.

## Keep ownership clear

| Area | Boundary |
| --- | --- |
| IBP plugin | Photographer-requested workflow, custom workspace, metadata inspection/preparation, or explicit delivery integration using documented APIs. |
| MediaBrowserPro | Shared DAM indexing, collection search and collection-wide enrichment. An IBP connector hands off to the DAM; it does not replace its indexing service. |
| Frame Intake, FrameRelay, BrowserPro Connect | Related intake, delivery and collaboration workflows have their own service configuration, access controls and supported interfaces. Verify the target product’s actual API and availability before implementing a connector. |
| External CMS, DAM or archive | The external system owns its authentication, metadata schema, remote IDs, retention and publication rules. Test those against its real API. |

Use IBP’s current browsing, selection, metadata and export tools before adding a competing implementation. The SDK currently exposes selected paths and metadata reads, commands, settings, storage, dialogs and a workspace bridge. It has no generic metadata-write, derivative-export or archive engine API. An archiving or metadata-preparation add-on can build review reports or hand off already-prepared copies; deeper host operations need a separately reviewed public API extension.

## AI-assisted development versus AI inside a plugin

Codex or Claude can help write and test the integration using the SDK’s MCP. The resulting plugin need not call any model. Do not add inference simply to make a workflow “smart.” If a proposed extension would send media/metadata to a model, identify provider, destination, purpose and editor approval first. Shared DAM enrichment belongs with MediaBrowserPro; individual photographer-requested suggestions require a separately reviewed optional plugin. IBP’s editorial photo workflow excludes AI toning/masking and pixel-changing plugins.

Do not assume a plugin works in every ecosystem app. This SDK targets IBP only; each additional connection needs its own supported interface, credentials, testing and compatibility decision. Registration does not confer endorsement or approval.
