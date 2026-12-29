# Public participation operations

This is delivery documentation, not Atlas content or a participant determination.

## Maintained sources and generated carriers

The Atlas under `Reality_Mechanics/` remains the sole maintained structural reference. Its entries, IDs, placement, statuses, determinations, targets and authored relation reads are not edited by any participation mechanism.

`npm --prefix .atlas-publisher run translate` reads the Atlas once through the existing Ruby former. The Node packaging step adds the maintained browser program, then calculates output identities and builds the public bundle. It does not determine Atlas structure. Main and MCP consume the same generated graph and release identity.

The reader's program is generated as `/participation/atlas-reader.js` **before** Worker bundling. Do not move its function serialization back into the Worker: bundlers may inject server-only helpers into `Function.toString()` output. The asset is hashed in the manifest, loaded with a version query, and delivered with the other generated assets.

Canonical source and graph identities must be unchanged by a delivery-only amendment. Translation identity may change when generated metadata, presentation code or delivery copies change. A release identifier is not a substitute for comparing source and translation hashes.

## Discovery and reference boundaries

- `participation-discovery.mjs` contains shared lexical handling and an explicitly non-canonical vocabulary-hint list. The browser searches generated text; MCP retains D1 FTS and ranks bounded text snippets with the shared code. Rankings may differ and are not structural claims.
- Hints contain vocabulary and repository scopes, not new canonical aliases or essay-to-entry edges. Review additions as discovery behaviour. Test ambiguous and unmatched questions as well as successful examples.
- Scope describes repository-carried field/domain placement for browsing. It is not the set of every entry relevant to a discipline. Clearing scope must remain available.
- Links in prose remain authored references. Exact canonical titles, authored aliases, IDs and unambiguous maintained source filenames can resolve a reference. Resolution provenance is carried on the link. Source filenames do not become canonical definitions or aliases.
- Graph edges come only from explicit targets under the seven relation types. Incoming traversal retains the original declaration's arrow. A visit history is separate from canonical `traces`.
- Empty target arrays and authored reads remain visible. The renderer must not infer a target from prose or silently reconcile a source tension.

## Website and accessibility

The home question form, examples, writing, reader, Observatory and machine-access guide are entrances to the same discipline. `/mcp` is a human guide; the actual transport remains `https://mcp.realitymechanics.nz/mcp`.

The reader paginates the whole generated index. Search, scope and page survive entry navigation and browser Back. Visit history is capped at 40 events in page memory and is not submitted. New-tab and modified-link activation retain normal browser behaviour.

Relation types, direction and depth are also represented in the reader URL so returning or sharing a view preserves the selected declared traversal. A graph-node selection does not pretend the participant selected one unique relation when several declared routes exist.

Deep entry pages are rendered from their generated JSON before JavaScript. Complete authored text, the declared target/read record, the Markdown body and the full entry list remain available without JavaScript. Interactive discovery and the graph require the generated client asset. A failed client/index refresh must not erase an already served record from its identified release.

The Observatory keeps exact term entry and its native text-reader link. An unmatched question opens reader discovery instead of doing nothing. Term changes create retraceable browser-history entries. Motion can be paused, starts paused when reduced motion is requested, and is suspended while the document is hidden. The text reader remains the alternative to the canvas.

The clean generated D1 read model does not contain the old `entry_revisions`, `proposals` or `garden_config` tables. Optional visual-history observations can use them where already present, but their absence must not prevent canonical relations from being viewed. The field response labels missing history metadata explicitly; it does not alter canonical statuses or determinations. Do not recreate retired tables or services to make the field run.

These changes are not a claim of complete WCAG conformance. Continue keyboard, screen-reader, zoom, reduced-motion and device testing with participants.

## Substack writing

The maintained publication is `https://2eu3en.substack.com`; its RSS feed is `https://2eu3en.substack.com/feed`. The original archive remains `https://2eu3en.substack.com/archive`.

`/writing` and `/api/writing` use the existing Main Worker and Cache API. They need no new database, scheduled publishing, credential, AI service or subscription. Only public metadata is retained: title, original URL/date, publisher description, author and explicitly authored Atlas-reference provenance. Article bodies are read transiently to locate authored links and are not republished or stored in the metadata cache.

The feed is a **recent window**, currently 20 publications, not an exhaustive historical catalogue. The original archive remains a first-class link when old work falls outside RSS. No manually maintained essay catalogue is introduced. Feed items are unclassified public writing unless the publisher provides a future reviewed classification. They are not automatically described as canonical material or worked examples.

Explicit publication links to current exact Atlas IDs are marked authored references. Unresolved links remain unresolved and visible for review. A title-based Atlas search is labelled suggested relevance and is not an assertion that the author linked those entries.

Successful feed metadata is fresh for 15 minutes. Failed refreshes back off for five minutes. A last-good copy can be served for at most seven days and is visibly labelled stale. Cold failures provide the original publication/archive links. Cache entries are release-aware and can be evicted; this is not a permanent archive. Caches are local to Cloudflare locations, not a globally synchronized database. Concurrent cold requests or eviction can cause additional fetches.

The upstream URL is fixed. Requests have a four-second timeout, a 600 KB body limit and a 100-item parser limit. DTDs/entities, malformed nesting and off-publication post URLs are rejected. Remote HTML is never inserted into the page. If Substack changes its feed format or domain, update the allowlist/parser, run fixture tests and inspect the original links before review.

## Oracle and feedback

`/oracle` is an availability page and a direct-reader search form. This website has **no configured Oracle answer service**. It does not synthesize answers, spend model credits or reactivate a retired service. Introducing an operating Oracle requires separate participant review of its canonical carrying conditions, model/cost/storage/review arrangements and operating evidence.

`/feedback` prepares a report for the participant to review and submit on GitHub. The website does not submit the issue or store a feedback record. Search questions and visit history are not included automatically. Default metadata is limited to entry, public path and release identity. Pulse remains the existing route for broader participant investigation. Feedback does not constitute acceptance or determination.

Search questions can appear in browser URLs and ordinary hosting request logs. No additional question/history analytics or application database is introduced. Do not claim that hosting providers keep no logs.

## Validation

Use Node 22.19+ (or the existing newer local Node), Ruby and `sqlite3`. Tests need no Cloudflare credentials or installed Wrangler:

```sh
npm --prefix .atlas-publisher test
npm --prefix reality-mechanics-mcp test
npm --prefix member test
node scripts/verify-participation.mjs --report participation-validation.json
```

The verifier checks all generated entries, every declaration, export/MCP field equality, the advertised determination filters and representative cross-discipline discovery. Relevance checks identify possible starting points, not disciplinary truth. It records source observations separately and writes a diagnostic report on failure.

The runtime tool contract already derives determination filters from the current records. A separately connected ChatGPT plugin can retain an older advertised schema; refresh its tool discovery after participant review rather than changing a canonical determination to match that cache. The repository cannot publish a connector-definition refresh by changing the Atlas.

For a delivery-only worktree, capture canonical file hashes before edits and use:

```sh
node scripts/verify-participation.mjs --baseline /path/to/canonical-baseline.json --report participation-validation.json
```

The baseline JSON has a `canonicalFiles` object mapping repository-relative paths to SHA-256 digests. The investigation deliverables contain the original/review baselines. Recheck added/deleted canonical paths with `git diff --name-status -- Reality_Mechanics` as well as comparing bytes.

Public checks are read-only:

```sh
node scripts/verify-participation.mjs --live --full --report participation-health.json
```

This checks all public entry exports and production website/MCP source/translation identity, plus four production MCP entry records. Before publication, production is expected to carry the previous delivery version. After an approved publication add `--require-current-delivery` to require the just-built translation and release identifier.

`participation-health.yml` runs the comparison daily and retains reports for 14 days. It also requires the participation pages, Observatory data, browser asset hash, four MCP discovery inquiries and writing metadata endpoint. `--require-writing` flags unavailable metadata separately after canonical checks pass; the runtime still serves canonical access and the original-publication fallback. Configure existing GitHub Actions notifications for the responsible account so a failed health run is noticed. It never commits, writes D1, amends the Atlas or deploys. A failure is an observation for the responsible participant; it is not authority to repair a source claim.

## Local and bundled preview

```sh
npm --prefix .atlas-publisher run preview
```

The preview binds only `127.0.0.1:8787`, reconstructs a disposable in-memory D1 from generated SQL and rejects runtime writes. Its MCP testing route is `/__preview/mcp`. Public writing still reads the public feed unless a test supplies a fixture.

Before review, also dry-run both Workers with the existing locked Wrangler toolchain under `member/`. This compiles locally and is not publication. Set `WRANGLER_SEND_METRICS=false` when appropriate. Test the actual bundle, not only raw source. `RM_PREVIEW_MAIN_BUNDLE` and `RM_PREVIEW_MCP_BUNDLE` can point the local preview at the dry-run JavaScript files.

## Publication, rollback and ongoing responsibility

Pushes and pull requests validate only. The manual publication workflow defaults `deploy` to false and requires the exact `reviewed_commit`, successful website/MCP/Calibration checks and the `production` environment. A repository administrator must configure responsible environment reviewers before publication is enabled; declaring an environment in YAML alone does not establish approval protection. Check the existing GitHub plan's capabilities rather than upgrading a paid plan implicitly.

The publication job uses the existing pinned `member` Wrangler toolchain for the existing three Workers. It does not synchronize D1. For this delivery-only change the expected canonical D1 datasets are unchanged. Future participant-approved canonical releases must separately review the existing D1 sync/backup procedure and coordinate it with both Workers; their source checks deliberately fail closed during mismatches. Do not add an autonomous canonical or database repair to health checks.

Before any approved publication, record the current Worker deployment/version IDs, the live manifest, the reviewed code commit and any D1 Time Travel bookmark needed for an approved read-model update. Obtain the authenticated version inventory before publishing; do not treat a public release name as a Cloudflare rollback ID.

The manual workflow now runs `scripts/verify-operations.mjs` using the existing repository deployment credentials. A validation-only dispatch (`deploy: false`) performs this read-only operational preflight without publication. It checks all five remote canonical D1 datasets against generated rows, `quick_check`, the live source/graph identity, and retrievability of the current 100% versions of all three existing Workers. Split traffic or missing versions stop the operation for review. The publication job repeats this capture immediately before publishing and uploads the rollback record before any deployment.

The CI token needs D1 Read for the account that owns the configured `atlas-d1`, alongside its existing Worker deployment/version permissions. The operational queries use read access only. An authorization failure stops publication; do not remove the D1 parity check to work around an expired or underscoped credential. Keep credential values in the existing repository secrets, never in source, reports or issue text.

Worker deployment changes take time to reach Cloudflare locations. Publication verification runs the complete set of canonical and surface checks up to three times, with 15 seconds between failed attempts. Every failed attempt is retained with its stage; failed JSON endpoint responses also retain the public URL, status, identity/cache headers and a bounded body excerpt. A successful complete verification is required. A retry does not turn a failed check into a pass or prove every Cloudflare location has converged; the independent daily checks continue after publication.

If a Worker publication or the bounded canonical/surface verification fails, the workflow attempts to restore every recorded pre-publication Worker version, verifies the active version IDs, and rechecks canonical access. It never restores or writes D1. Failed recovery remains a failed workflow and requires intervention. An interrupted runner may not execute recovery; use the already uploaded `immediate-rollback` artefact and the same pinned toolchain:

```sh
node scripts/verify-operations.mjs --restore /path/to/before-publication.json --report recovery.json
node scripts/verify-participation.mjs --live --full --report recovered-access.json
```

Capture and recovery reports contain deployment metadata, not credentials. Keep a durable local copy of the immediate rollback record because workflow artefacts expire after 14 days. Preflight establishes that the current version IDs can be retrieved and the bound data is unchanged. The first participation publication on 2026-12-29 failed its `/api/writing` status check; automated recovery restored all three recorded Worker versions and the complete canonical access check passed. That actual recovery is recorded in workflow run `52428842848`; it was not a disruptive preflight rehearsal.

For a delivery rollback, restore the recorded Main and MCP versions together, or revert the reviewed delivery commit, regenerate and publish the resulting reviewed rollback commit. This change needs no canonical or D1 data rollback. Validate source/translation parity and the entry/export smoke checks after restoration. If a future release also changed D1, its separately approved recovery plan must cover that read model.

Maintenance remains with the responsible participants: review health failures, test discovery with new language and disciplines, inspect feed-format changes, review dependency/compatibility-date updates, and approve publication. The current compatibility dates were retained. The existing deployment toolchain is pinned to Wrangler 4.177.0 to address the earlier tooling audit findings; this adds no runtime dependency, paid plan, retired service or model dependency. Hosting/CI quotas, traffic cost and reviewer configuration remain account-specific and require authenticated operational review.
