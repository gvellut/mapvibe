# Mapvibe

A static map interface for embedding in blog posts or websites, as a Google My Maps replacement. Runs fully client-side, loads configuration from a single JSON file.

## Technology

- TypeScript
- React: Simple component
- Vite

### lint / formatting

After code changes, before returning to the user, run `npm run lint` and `npm run fmt:check`. Apply `npm run lint:fix` or `npm run fmt` only when their changes belong to the requested task; do not rewrite unrelated files to satisfy these checks. Keep lint rules and formatting preferences in the shared root configurations so CLI and VS Code use the same settings.

For changes to the library integration API or layer stacking, validate an external caller as well as the standalone sample; standalone checks alone do not cover consumer bundling and React context.

When reorganizing control files, preserve public entry-point exports and existing JSON control names so external consumers do not need configuration changes.

When changing interaction settings, validate keyboard pan, zoom, rotation, and tilt in a browser; handler mocks alone do not verify camera behavior.

When validating persisted browser preferences, isolate test storage and preserve unrelated saved user preferences.

## Lib and app

### Lib (React component)

The library's public entry point re-exports the importable React component and public types:

`src/lib/index.tsx`

### Application

On top of the component, the project also has an application consisting of loading the component (to be used inside an iframe from another page).

`src/App.tsx`

The application can be loaded using the `index.html` or `iframe.html` files (use `/mapvibe` prefix when requesting them through `vite` with `npm run dev`).

## Running

```bash
npm run dev
```

Some simple `config.json` samples can be found in folder `samples`. To load one of them, use something like

`http://localhost:5173/mapvibe?config=samples/sample1/config.json`

## Config Notes

Mapvibe config files are based on the MapLibre style JSON format, but they also include Mapvibe-specific fields that are not part of the base MapLibre style spec.

- Standard MapLibre style fields still live at the top level: `version`, `sources`, `sprite`, `glyphs`, `layers`, `center`, `zoom`, `bounds`, and so on.
- `customUi` is a Mapvibe extension. It controls the layer chooser, panel, background layer list, data layer list, optional zoom bounds, and imported background styles.
- `customUi.backgroundLayers` is not the same thing as the raw `layers` array from MapLibre. It is a UI-facing list of selectable background targets.
- `backgroundLayers[].id` is a `customUi` id, separate from raw top-style layer ids and import ids.
- `backgroundLayers[].layerIds` is required. It references one or more top-style layer ids and/or import ids in display order.
- `backgroundLayers[].visible` is a Mapvibe-only initial-selection flag for the radio chooser. If none are `true`, the first background entry is selected.
- `dataLayers[].visible` is a Mapvibe-only visibility flag. It defaults to `true`; set `false` to start hidden.
- `dataLayers[].clusterInteractive` is a Mapvibe-only opt-in flag for interactive clustered GeoJSON layers. When `true`, generated cluster features zoom to expansion instead of opening the info panel; non-cluster features in the same data layer keep their normal click behavior.
- On startup, Mapvibe hides all top-style layers first and then applies visibility from `customUi`. Raw style-layer visibility is ignored for startup.

### Imports

- `customUi.imports` uses entries shaped like `{ "id": "...", "url": "..." }`.
- These imports are not native MapLibre style imports. Mapvibe fetches the style JSON asynchronously and materializes the imported sources/layers/sprites into the live map.
- Imported runtime ids are namespaced with the `__imports_<id>_` prefix to avoid collisions with the top style.
- The top style remains authoritative for map title, initial center/zoom/bounds, and the main style document. Imported styles contribute background layers plus their own supporting sources/sprites/glyphs.
- Imports behave as background members referenced from `backgroundLayers[].layerIds` even though they may expand to many concrete layers at runtime.

## Example

An example of project using this map control:

/Users/guilhem/dev/projects/github/webcams_maps

## AGENTS.md

When finishing the work, update this AGENTS.md with consideration for future work. Add or remove (if no longer relevant) depending on the outcome of the work. Keep notes focused on lasting instructions or constraints that cannot be found in the code or documentation; do not duplicate implementation details.

## Recent Notes

- Check hover labels with overlapping interactive layers. The label and click must refer to the same feature, including when a cluster covers a leaf.

- When changing camera startup or reset behavior, test an interrupted initial fit in a browser. Waiting for the animation to finish can hide bugs in the saved view.
- Validate geolocation gesture behavior against both this checkout's MapLibre version and the external consumer's version; their native tracking handlers differ. Include gestures during recentering and location updates after tracking loses focus.
- When upgrading dependencies, validate the standalone app's sample page as well as its build; type checking alone does not verify worker startup or custom marker image loading.
- `InfoPanelData` now supports an optional `imageBackgroundColor` string copied from interactive feature properties, alongside `imageUrl`, `imageSize`, and `imagePadding`.
- The info panel applies `imageBackgroundColor` to the outer image wrapper div, so GeoJSON feature properties can control the fill behind contained images.
- `customUi.dataLayers[].clusterInteractive` is an opt-in flag for clustered interactive GeoJSON layers. When `true`, generated cluster features zoom to their expansion zoom and do not open the info panel; leaf features in the same data layer keep the existing `openUrl` or info-panel behavior.
- Keep URL parsing in the standalone app and pass initialization overrides through `runtimeOptions`. Test live language changes with the layer chooser already open and a host URL that disagrees with the React language, then check the new tab.
- Check embedded deployments where the viewer and the map bundle live in different directories when changing how the standalone app loads resources.
- Test feature link targets in an iframe. Check both the host page URL and the number of tabs after a marker click.
- The custom fullscreen button opens a new tab with `mgc=no` and `fs=no`, so the fullscreen view disables cooperative gestures and hides the fullscreen button itself.
- Shared boolean-string parsing lives in `src/lib/utils/stringBoolean.ts`; reuse `isFalseString`, `isTrueString`, or `normalizeOptionalBooleanString` instead of duplicating accepted string lists.
