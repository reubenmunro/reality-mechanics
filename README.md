# Reality Mechanics

Reality Mechanics observes structural relations already carried in reality and keeps each determination retraceable.

## Authority

The entries under [`Reality_Mechanics/`](Reality_Mechanics/) are the sole maintained structural authority. Calibration and every software or public representation are non-canonical participation. The generated manifest supplies the current entry count and source identity.

```text
Reality
  -> Calibration
  -> Participant Determination
  -> Atlas
  -> Canonical Graph
  -> deterministic Translation
  -> generated participation
```

`D1`, MCP protocol data, AI records, search, manifests, generated source documentation, Observatory data, Field data, and Public Theory are disposable outputs. If an output differs from the Atlas, Translation is wrong.

## Translation

Run Canonical Translation and package its public participation bundle:

```bash
npm --prefix .atlas-publisher run translate
```

The Ruby former parses the Atlas once, validates the Atlas-owned schema, forms one disposable Canonical Graph, and generates every downstream structural representation from that graph. The Node packaging step consumes those generated outputs, calculates release identities, and prepares the Main Worker static asset bundle without reparsing the Atlas.

Generated files are ignored by Git. Delete them freely; the command above must reconstruct them byte-for-byte.

## D1

Generate without writing D1:

```bash
npm --prefix .atlas-publisher run sync:d1 -- --allow-dirty
```

The `--apply` flag is an explicit production write and is not part of normal build or test execution.

## Public Participation

- **Observatory / Field:** generated identities, relations, placement, labels, determinations, and source identity; maintained rendering and interaction.
- **Public Theory:** complete canonical Theory entry generated from the Atlas; maintained presentation only.
- **Proof:** generated canonical result links plus maintained evidence and review records.
- **Calculus:** generated comparison baseline plus maintained, explicitly non-canonical derivation evidence.
- **MCP / AI:** generated schema, protocol, entry structure, determinations, and D1 read model; read-only transport.
- **Generated web bundle:** `/ai/current/*`, `/participation/search-index.json`, `/participation/atlas-reader.js`, `/manifest.json`, and `/participation/atlas-source-format.md` are release-bound Main Worker assets. Browser code is generated before Worker bundling and included in the translation identity.
- **Public writing:** `/writing` and `/api/writing` read the original Substack RSS feed. Metadata is non-canonical, automatically refreshed and linked to its original publication. No articles are imported into the Atlas.
- **Examples:** `/examples` projects existing canonical applied reads; the collection declares no additional relations.
- **Participation:** `/participate` and `/mcp` expose machine access and exports; `/feedback` prepares an opt-in report without submitting it; `/oracle` states that no answer service is configured on this website.
- **Pulse / Calibration:** participant investigation; never a structural input to Translation.

## Tests

```bash
npm --prefix .atlas-publisher test
npm --prefix reality-mechanics-mcp test
npm --prefix member test
```

The publisher suite includes invalid-target rejection, clean D1 reconstruction, surface parity, and two byte-identical disposable rebuilds.

`npm --prefix .atlas-publisher run verify:participation` checks every generated entry and declaration against the local read-only Workers. `npm --prefix .atlas-publisher run preview` starts a local-only preview using a disposable in-memory database. See [participation operations](docs/operations/PARTICIPATION.md) for failure recovery, public checks and maintenance.

## Deployment

Deployment is separate from Translation. See [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) and [`docs/deployment/CLOUDFLARE_SURFACE_MAP.md`](docs/deployment/CLOUDFLARE_SURFACE_MAP.md). The Main Worker deploys code and generated assets as one unit. No Translation command deploys, pushes, tags, or writes remote D1 unless explicitly invoked with the production action.

Pushes and pull requests run validation only. Publication requires an explicit manual dispatch, the exact reviewed commit SHA, successful checks and the `production` environment gate. Configure responsible reviewers before enabling publication. The health schedule is read-only and never publishes or amends canonical content.
