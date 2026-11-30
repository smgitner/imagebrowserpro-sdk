# Standalone GitHub repository

The SDK lives at the root of its **own repository**, [smgitner/imagebrowserpro-sdk](https://github.com/smgitner/imagebrowserpro-sdk), independent of ImageBrowserPro application source. Developers can use **Code → Download ZIP** or clone that SDK repository, then follow its README. Publication is owner-authorized and separate from preparing an export.

## Prepare the source-free handoff

From the SDK directory:

```sh
node bin/ibp-plugin-sdk.cjs export-sdk /absolute/path/to/new-ibp-plugin-sdk
```

The destination must not exist. The tool copies only the explicit SDK directories/files, including its own README, instructions for Codex/Claude, docs, tools, tests, pinned shrinkwrap, GitHub checks and registration form. It excludes the parent app, `.git`, `node_modules`, local evidence and build artifacts. `SDK-CONTENTS.json` records the exported files and SHA-256 hashes. Review that inventory before uploading anything.

In the exported directory:

```sh
npm ci --ignore-scripts
npm test
npm audit --audit-level=moderate
npm pack --ignore-scripts --dry-run
```

The owner approved public GitHub publication at the repository above and MIT licensing for the SDK and original starter code only. The SDK’s `private:true` still prevents accidental npm publication; it does not make the GitHub repository private. The private application is excluded. Generated starters retain the MIT notice in `SDK-NOTICE.txt`.

## Owner launch checklist

- [x] Approve the public destination and MIT reuse license for SDK/starters only.
- [x] Review the source-free inventory and checks; publish only this exported repository.
- [x] Enable GitHub Issues and include the **Register a plugin** form.
- [x] Subscribe the owning account to repository activity.
- [ ] Verify a real registration submission and notification/email delivery. No synthetic public issue has been posted.
- [x] Verify the published ZIP download and clean GitHub CI run.
- [ ] Record installed-app and provider acceptance separately; do not label the preview a certified plugin platform.

The included workflow runs tests, dependency auditing and package inspection. It does not publish packages or plugins, deploy IBP, access private diagnostics, send messages, or use release credentials.

Published November 30, 2026: initial source-only commit `10d9107`. [The initial GitHub check run passed](https://github.com/smgitner/imagebrowserpro-sdk/actions/runs/46436384424): 14 standalone tests, dependency auditing and package inspection. The public ZIP contained 33 SDK files and no application source; its package metadata identifies this repository and the MIT license. This does not establish installed-plugin or provider acceptance.
