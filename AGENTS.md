## Keep the docs up to date

- `docs/PRODUCT.md` is the living product spec. **Every change that adds, removes or alters product behaviour must update it in the same change**: the relevant feature section, rules, seed data, roadmap, the "Last updated" date and a changelog row.
- `docs/ADR.md` holds the architecture decisions. When a change makes a significant technical decision (new dependency, data model change, auth/infra choice, a trade-off someone will later wonder about), add a new numbered ADR. Never rewrite an accepted ADR; supersede it.
- If an API route changes, update the REST API section in `README.md` too.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
