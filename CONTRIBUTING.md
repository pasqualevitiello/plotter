# Contributing to Plotter

Start with the [local setup](README.md#run-the-website) and [repository guidelines](AGENTS.md). For illustration work, follow the [Plotter skill](skills/plotter/SKILL.md) and its drawing or animation workflow.

## Sources of truth

| Source                                           | Owns                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------- |
| `skills/plotter/`                                | The complete, portable skill package                                       |
| `skills/plotter/assets/foundation/standard.json` | Shared numeric drawing roles and helper defaults                           |
| `skills/plotter/assets/foundation/`              | Portable geometry helpers and generated role styles                        |
| `components/plotter/drawings/`                   | Editable catalogue SVG sources                                             |
| `components/plotter/`                            | Website catalogue, animation timelines, playback, and grammar interactions |
| `content/docs/`                                  | Website documentation                                                      |
| `scripts/`                                       | Website adapters, generators, and export scripts                           |

Edit SVG sources before regenerating drawing components. Foundation runtime data, CSS, and reference tables derive from `standard.json`. Keep approved reference revisions and stable catalogue codes intact.

Drawings use a native `560 × 440` viewBox and scale proportionally in the website. Every current illustration uses 1-unit visible strokes. Shared role-token customization currently covers **AGT-01, MEC-05, GEO-11, SYS-06, CRF-06–08, INT-13, MEC-07, OBJ-06–08, and TYP-08–09**. Other drawings retain their authored opacity and dash patterns; uniform width does not imply a catalogue-wide token migration.

Keep static geometry, animation timing, and host playback separate. Website loops have no visible controls, pause off-screen, and use a readable static fallback for reduced motion. Preserve transparent forms, attached hatching, and one owner per shared edge.

## Regenerate affected outputs

Choose the commands that match the sources you changed:

```sh
python3 skills/plotter/scripts/build-standard.py # Shared standard outputs
bun run drawings                              # Drawing components
bun run grammar                               # Grammar components
bun run catalogue                             # Bundled catalogue SVGs and index
bun run downloads                             # Catalogue, downloads, and public docs
```

After a shared-standard change, regenerate the drawing components that consume it. After a catalogue change, refresh the bundled catalogue. `bun run build` also refreshes the documentation copies in `public/docs` before building the website.

Generation produces files; it does not establish visual correctness.

Repository previews live in `.github/assets/`. The README’s galleries are in `showcase/`:

- `overview-preferred`: **GEO-01**, **TYP-01**, **EMP-04**, **GEO-03**, **INT-03**, and **SRV-04**.
- `interfaces-preferred`: **INT-02** and **INT-09**.
- `systems`: **SYS-02** and **SRV-09**.
- `emptystates-preferred`: **EMP-01** and **EMP-03**.
- `time`: **TIM-03** and **TIM-05**.

The fourteen static selections come from the existing [approved reference set](skills/plotter/references/approved-references.md).

These are presentation compositions of the original catalogue SVGs, with unused margins cropped and each drawing scaled proportionally. Preview SVGs outline typography for consistent rendering and have 3200-pixel-wide PNG companions. The **MEC-01** iris GIF is exported at twice its displayed size and has a static SVG fallback for reduced motion. Editable text and drawing sources remain in the catalogue and animation components; refresh these presentation exports when the featured artwork changes, and use new filenames so cached README images do not show the old artwork.

## Website integration

The installed skill does not depend on the website. These paths are relative to the repository root.

| Responsibility                                 | Source                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Gallery SVG wrapper and role-style opt-in      | `components/plotter/blueprint-drawing.tsx`                                                                         |
| Animation and 3D galleries                     | `app/animations/page.tsx`, `app/3d/page.tsx`, `components/motion-gallery.tsx`                                      |
| Catalogue compiler and SVG serializer          | `scripts/build-plotter-drawings.py`, `scripts/plotter_svg.py`                                                      |
| Bundled catalogue SVGs and index               | `skills/plotter/references/catalogue/`, generated by `scripts/build-plotter-catalogue.tsx`                         |
| AGT-01 helper-fragment recipe                  | `skills/plotter/assets/examples/render-registration.mjs`                                                           |
| AGT-01 host file adapter                       | `scripts/build-plotter-registration.mjs`                                                                           |
| Static MEC-05 and OBJ-05                       | `components/plotter/engineering-studies.tsx`                                                                       |
| MEC-05 shared core hatching                    | `components/plotter/production-chain-hatching.tsx`                                                                 |
| MEC-05 and OBJ-05 timelines                    | `components/plotter/production-chain-motion-drawing.tsx`, `components/plotter/newtons-cradle-motion-drawing.tsx`   |
| Geneva and crank/piston stills and timelines   | `components/plotter/geneva-mechanism-motion-drawing.tsx`, `components/plotter/crank-piston-motion-drawing.tsx`     |
| Slotted lever source and gallery adapter       | `examples/slotted-lever/`, `scripts/build-plotter-slotted-lever.py`, `components/plotter/slotted-lever-motion.tsx` |
| Silk lift, Rose engine, and Phantom wheel      | `components/plotter/one-circle-geometry.ts`, `components/plotter/one-circle-drawing.tsx`                           |
| Silk lift wire geometry and choreography       | `components/plotter/silk-lift.ts`                                                                                  |
| One circle timelines                           | `components/plotter/one-circle-preview.tsx`                                                                        |
| Clockwork butterfly plan, flight and callouts  | `components/plotter/clockwork-butterfly/`                                                                          |
| Veiltail drawing, swim and measurements        | `components/plotter/veiltail/`                                                                                     |
| Pantheon plan and section                      | `components/plotter/pantheon/`                                                                                     |
| Eiffel Tower elevation and orbit               | `components/plotter/eiffel-tower/`                                                                                 |
| Moka pot profile, assembly and orbit           | `components/plotter/moka-pot/`                                                                                     |
| Racing yacht plan, hull sections and tack      | `components/plotter/racing-yacht/`                                                                                 |
| Projection, hidden lines and wireframe drawing | `components/plotter/projection.ts`, `components/plotter/wireframe.tsx`                                             |
| Projected drawing playback and timing          | `components/plotter/projected-preview.tsx`, `components/plotter/motion-timing.ts`                                  |
| Engineering playback, fallback, and visibility | `components/plotter/engineering-motion-preview.tsx`                                                                |
| Resolved pilot export adapter                  | `scripts/export-plotter-pilots.tsx`                                                                                |
| Download artifact generator                    | `scripts/build-plotter-downloads.tsx`                                                                              |

`BlueprintDrawing` opts into shared roles with `roles`. The independent highlight-opacity token is used by TIM-01, TIM-03, and TIM-05 without changing their stroke-role adoption. The SVG-to-JSX builder preserves supported root styles, removes standalone fixed ink and the root font family so the gallery inherits its theme and loaded font, and gives repeated definitions local IDs. Font weight, optical sizing, and GEOM settings remain authored. Standalone SVGs retain their own font stack.

Catalogue codes are a three-letter family prefix (`familyPrefix` in `components/plotter/study-types.ts`) and a number, without gaps within a family. A new drawing takes the next number in its family; a retired drawing keeps its code reserved in `retiredStudies`. Keep study IDs stable and keep removed studies out of active metadata. COS-01 and COS-02 retain their published codes within Services and Systems; the catalogue check explicitly allows those two legacy codes.

MEC-05’s static and animated core faces share a hatch component; its carrier frames remain unhatched. Timeline edits preserve the chosen still unless redesign is requested. Grammar isolation keeps focused marks at their original appearance, and supplemental grid segments restore only portions hidden with a form.

`bun scripts/export-plotter-pilots.tsx /tmp/plotter-exports` renders the selected static MEC-05 drawing and sends it, with AGT-01, through the packaged exporter. Neither a resolved static SVG nor an animated HTML file should rely on website imports.

## Formatting and checks

Biome formats handwritten JavaScript/TypeScript, JSON, CSS, Markdown, and YAML: two spaces, 80 columns, double quotes, and trailing commas. Use the recommended Biome editor extension for formatting on save.

```sh
bun run format        # Format source files
bun run format:check  # Read-only formatting check; also runs in CI
bun run imports       # Organize imports separately
bun run lint          # Report lint diagnostics
bun run lint:fix      # Apply safe lint fixes for review
bun run typecheck
bun run plotter:check
```

Formatting does not apply lint fixes. Linting uses Biome’s recommended rules and reports Tailwind class ordering; it is separate from the formatting CI job. Neither fix command enables unsafe fixes.

Generated drawing components, foundation outputs, and public assets are excluded in `biome.json`. SVG sources and HTML examples are excluded to preserve reference hashes and embedded stylesheet checks. Markdown code blocks stay as authored. Python is outside Biome’s scope.

## Review and portable output

Include the brief and relevant before/after drawings when proposing visual changes. Inspect the drawing at its intended size with `python3 skills/plotter/scripts/render.py` and, for motion, watch a complete cycle and inspect its fallback. Report the review actually performed; sampled frames establish poses, not playback rhythm.

Keep exports independent of the website. Resolved static SVG carries its own appearance and definitions. Standalone animation includes its editable timeline and required local resources, or inlines them in one HTML file. Exact Cal Sans appearance requires the font to be available; SVG text remains editable with a sans-serif fallback. The skill bundles the font for previews and for exports made with `--embed-font`.

The skill’s dated coss review records were removed from the tree after commit `37f3464` and remain in git history. Preserve [ATTRIBUTION.md](ATTRIBUTION.md), [LICENSE](LICENSE), and accompanying third-party license information.
