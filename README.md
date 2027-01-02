# MapVibe

A static map interface for embedding in blog posts or websites, as a Google My Maps replacement. Runs fully client-side, loads configuration from a single JSON file.

Made with [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) and React in TypeScript.

## Configuration

- Uses the [MapLibre Style Spec](https://maplibre.org/maplibre-style-spec/) for sources, layers, and styling.
- The config file must include a `customUi` object:
  - `customUi.imports`: Optional list of imported style fragments using Mapbox-style `{ id, url }` entries. Imported styles are fetched asynchronously and inserted below non-background top-style overlay/data layers. It is similar to the *Imports* in the Mapbox SDK v2 (after the Maplibre fork).
  - `customUi.backgroundLayers`: List of selectable backgrounds shown in the layer chooser.
    - Each entry uses its own `id` / `name` plus a required `layerIds` array.
    - `backgroundLayers[].id` is a `customUi` id, separate from top-style layer ids and import ids.
    - `backgroundLayers[].layerIds` references top-style layer ids and/or import ids in bottom-to-top order.
    - Set `visible: true` on one entry to choose the initial GUI selection. If multiple entries set it, MapVibe warns and uses the first. If none set it, MapVibe selects the first background entry.
    - Background entries default to not selected unless `visible: true` is set.
  - `customUi.dataLayers`: List of data layers (lines, points, polygons) in chooser order and bottom-to-top map stacking order. The first entry is lowest and the last highest, above all backgrounds.
    - `dataLayers[].layerIds` references top-style layer ids in bottom-to-top order within each entry.
    - The root-level `layers` array supplies MapLibre layer definitions; its order does not determine data-layer stacking. Visibility toggles preserve the configured stacking, including layers that start hidden. Runtime data reordering through the layer controller updates both chooser and map order.
    - Data layers default to visible. Set `visible: false` to start hidden.
    - Set `interactive: true` to make a data layer clickable.
    - Set `hoverTitle: true` on an interactive data layer to show the feature's `title` as plain text on pointer hover. Clusters and features without a text title have no tooltip. Click and tap keep their configured action.
    - Add `clusterInteractive: true` on an interactive clustered data layer to make generated cluster features zoom to their expansion level instead of opening the info panel. When omitted or `false`, cluster clicks are ignored and only non-cluster features remain actionable.
    - Add `openUrl: true` on an interactive data layer to follow the clicked feature's `url` directly. The default `openUrlTarget: "_blank"` opens a new tab.
    - Set `openUrlTarget: "_top"` with `openUrl: true` to navigate the current tab, including the page containing an embedded map. This target accepts HTTP and HTTPS links, including relative URLs resolved against the viewer document.
  - `customUi.panel`: Panel color and width.
    - Selecting a different marker opens its info panel at the top. Clicking the same marker again preserves the scroll position.
    - Optional `imageSizeIsMax: true` uses each feature's `imageSize` as the maximum image box size in the info panel. Default is `false`, which keeps the current full-width behavior.
    - Info panel features can also provide `imageBackgroundColor` as a hex color string such as `#000000` to fill the image wrapper behind the image.
  - `customUi.controls`: Named controls with visibility, position, and constructor options (see below).
  - `customUi.interaction`: Optional gesture settings (see below).
  - `customUi.rememberLastPosition`: Optional remembered-position default; accepts `false`, `0`, `true`, `1`, `"page"`, or `"domain"`. Default: `false`.
  - `customUi.rememberLayerVisibility`: Optional remembered background/data visibility; accepts the same values as `rememberLastPosition`. Default: `false`.
  - `customUi.globalMinZoom` / `globalMaxZoom`: Clamp zoom range for all backgrounds.
- On startup, MapVibe hides all top-style layers first, then applies visibility from `customUi.backgroundLayers` and `customUi.dataLayers`. Raw top-style `layout.visibility` does not control initial visibility.
- The layer chooser still uses a single selected background at a time. Selecting a background entry hides the other managed backgrounds and restores that entry's top-style/import members as one virtual background.

### Controls and interactions

Each `controls` entry accepts a boolean or `{ visible?, position?, options? }`. An object enables the control unless `visible` is `false`. Positions are `top-left`, `top-right`, `bottom-left`, and `bottom-right`.

```json
"controls": {
  "NavigationControl": { "options": { "showCompass": false } },
  "ResetView": true,
  "Scale": { "position": "bottom-right", "options": { "unit": "metric", "maxWidth": 120 } },
  "layerChooser": true,
  "fullscreen": true,
  "Attribution": { "position": "bottom-left", "options": { "compact": true } },
  "Geolocate": { "visible": false, "options": { "trackUserLocation": "auto" } }
}
```

Names are case-sensitive. Accept the full name below, the same name without `Control`, or the legacy alias. Built-in controls are explicitly registered in Mapvibe. Host-supplied controls can be registered through `controlComponents` (see below); unknown unregistered names warn in the console and are skipped. Duplicate aliases for one type use the first entry.

| Control | Legacy alias | Default position | `options` |
| --- | --- | --- | --- |
| `NavigationControl` | `zoom` | `top-left` | `showZoom`, `showCompass`, `visualizePitch`, `visualizeRoll` ([MapLibre](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/NavigationControlOptions/)) |
| `ResetViewControl` | None | `top-left` | None |
| `ScaleControl` | `scale` | `bottom-right` | `unit`: `metric`, `imperial`, or `nautical`; `maxWidth` in pixels ([MapLibre](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/ScaleControlOptions/)) |
| `LayerChooserControl` | `layerChooser` | `top-right` | None |
| `FullscreenControl` | `fullscreen` | `top-left` | None; opens the current URL in a new tab |
| `AttributionControl` | `attribution` | `bottom-left` | `compact`, `customAttribution` (string or array) ([MapLibre](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/AttributionControlOptions/)) |
| `InitiallyCollapsedAttributionControl` | None | `bottom-left` | `compact` (defaults to `true`), `customAttribution` (string or array) |
| `GeolocateControl` | `geolocate` | `top-left` | `positionOptions`, `fitBoundsOptions`, `trackUserLocation`, `showUserLocation`, `showAccuracyCircle` ([MapLibre](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/GeolocateControlOptions/)) |
| `TrackingGeolocateControl` | None | `top-left` | Same options as `GeolocateControl`, plus `zoomToUserAccuracy` (defaults to `false`) |

When `controls` is absent, Mapvibe enables zoom buttons without a compass, metric scale, the layer chooser, fullscreen, and expanded attribution. An explicit object enables only its listed entries. Use `{}` to hide all controls. Options inherit the defaults above, then pass to MapLibre after resolving Mapvibe-specific options.

Add `"ResetView": true` to `customUi.controls` to show the Home button. It restores the camera from the start of this page load, including any remembered position, configured bounds, or automatic fit to the data. Layer selections stay unchanged. [Sample 6](samples/sample6/config.json) places Home below the navigation buttons.

Use `InitiallyCollapsedAttributionControl` (or `InitiallyCollapsedAttribution`) instead of `AttributionControl` to start attribution closed. Compact mode defaults to `true`; attribution remains closed when its text arrives or changes, and the information button still opens and closes it. Mouse clicks leave the information button focused without a blue ring; keyboard focus keeps its focus indicator. Rapid toggle clicks do not select attribution text. Explicit `compact: false` retains MapLibre's expanded behavior. The original `AttributionControl` keeps MapLibre's behavior, which starts expanded even with `compact: true` and collapses on drag. The subclass is also exported for direct use with `map.addControl(new InitiallyCollapsedAttributionControl(options))`.

Geolocation's `trackUserLocation` accepts `true`, `false`, or `"auto"` (the default when omitted). `"auto"` resolves to `true` on detected mobile devices, including iPads, and `false` on desktop. `true` uses MapLibre's tracking toggle; `false` uses its simple location button. Explicit booleans override device detection. The mode is selected when the control is installed and does not change afterward. TypeScript consumers can use the exported `MapVibeGeolocateControlOptions` type.

Use `TrackingGeolocateControl` (or `TrackingGeolocate`) for stable zoom and consistent gesture behavior. Pinching, panning, and other manual camera movements release camera tracking while the location dot keeps updating. Pressing the geolocate button resumes tracking and recenters at the selected zoom. With the default `zoomToUserAccuracy: false`, initial location and subsequent updates preserve the current zoom throughout recentering; `fitBoundsOptions.zoom` and `maxZoom` do not change it. Set `zoomToUserAccuracy: true` to fit the GPS accuracy bounds, using `fitBoundsOptions` (including `maxZoom`, which defaults to 15). It supports the same `trackUserLocation` modes, resolving `"auto"` internally, and is disabled unless configured. The class and its `TrackingGeolocateControlOptions` type are exported for direct use:

```ts
import { TrackingGeolocateControl } from 'mapvibe';

map.addControl(new TrackingGeolocateControl({
    trackUserLocation: 'auto',
    zoomToUserAccuracy: false,
    positionOptions: { enableHighAccuracy: true }
}));
```

Geolocation requires browser support, a secure context (HTTPS or localhost), and permission; an iframe host may also need `allow="geolocation"`. It requests location when its button is used. `"auto"` only selects tracking mode and does not request location or activate tracking on map load.

Configure interactions under `customUi.interaction`. Missing fields inherit these defaults:

```json
"interaction": {
  "dragRotate": false,
  "keyboardRotate": false,
  "touchRotation": false,
  "touchPitch": false,
  "mobileCooperativeGestures": true
}
```

`dragRotate` enables mouse rotation and pitch. Set `keyboardRotate` to `true` to enable Shift+Left/Right rotation and Shift+Up/Down tilt independently of `dragRotate`. Keyboard rotation and tilt are disabled by default, including in existing configs that omit this field; arrow-key panning and keyboard zoom remain enabled. `touchRotation` enables two-finger rotation without changing pinch zoom; `touchPitch` enables touch tilt. `mobileCooperativeGestures` applies only on detected mobile devices, including iPads using either mobile or desktop browser mode. Detection requires touch support plus a mobile user agent, or a `MacIntel` platform with more than one touch point for iPadOS desktop mode. Windows touchscreen desktops retain desktop behavior. These settings control gestures, not terrain or 3D rendering. Controls and interactions are configured at initialization.

[Sample 6](samples/sample6/config.json) demonstrates the richer format, initially collapsed attribution, and remembered layer visibility per page; samples 1–5 retain legacy boolean controls.

### Notes

In `"customUi" > "panel"`,  to recenter marker when it would be covered by info panel, add:

```js
"marginRecenterOnOpen": 10,
"recenterOnOpen": true
```

Use `/mapvibe/?config=/carte/config.json&lang=fr` for French controls. The standalone app sets the document language and passes it to the map. French tags such as `fr-CA` select French. Missing or unsupported values default to English. The fullscreen button carries the active language into the new tab.

To override mobile cooperative gestures (two-finger pan on mobile) in the standalone `/mapvibe` app, add `mgc=y` to the URL. `mgc=0`, `mgc=n`, or `mgc=no` disables it. The fullscreen button opens its new tab with `mgc=no`.

To remember the last map position, use `rlp=page` or `rlp=domain` in the standalone `/mapvibe` URL:
- `rlp=page` remembers pan/zoom per host + path
- `rlp=domain` remembers pan/zoom per host across paths
- `rlp=1` is the same as `rlp=page`
- `rlp=0` disables the feature and ignores any saved position

To remember layer visibility, configure `customUi.rememberLayerVisibility` or use `rlv=page` / `rlv=domain` in the standalone URL. `rlv=1` means `page`; `rlv=0` disables persistence and ignores saved choices without deleting them. Boolean URL strings (`true`, `yes`, `y`, `false`, `no`, `n`) are also accepted, as with `rlp`.

On first use, visibility follows the config. Later loads restore the selected background and each data layer's visible or hidden state using their `customUi` IDs. A saved background that no longer exists falls back to the configured default (or the first background). Removed data IDs are ignored; newly added data IDs use their config visibility, which defaults to visible. Initial choices are saved even if no controls are used. Explicit changes from the built-in chooser and host layer controls are remembered; reordering and removal remain session-only.

Both persistence settings use localStorage independently. `page` uses hostname + path; `domain` uses hostname across paths. Query parameters, including `config`, do not separate saved choices, so different configs within the same scope share storage. Invalid or inaccessible saved visibility falls back to config defaults.

To override the fullscreen button in the standalone `/mapvibe` app, use `fs=y` to force-enable it or `fs=0`, `fs=n`, or `fs=no` to force-disable it. Visibility overrides preserve the control's configured options and position. The fullscreen button opens the new tab with `fs=no` so that view does not show another fullscreen button.

Absent or invalid `mgc`, `rlp`, `rlv`, and `fs` values defer to JSON and then defaults. The standalone app parses these four URL overrides and passes them in `runtimeOptions`. No URL overrides are provided for the other controls.

When enabled, the remembered position takes precedence over `center`, `zoom`, `bounds`, and auto-fit-to-data on reload.

When an imported background is selected, MapVibe may switch the map `glyphs` URL to the imported style's `glyphs` URL. For background entries with multiple imported styles declaring different `glyphs` URLs, MapVibe warns and uses the last imported member in the entry's order.

## Usage

- Host the `dist` output (see the doc on [Build](#build)) in folder `/mapvibe`.
  - You will have to create a config JSON file and host it on the same server (see the `samples` folder for examples for `config.json` files).
  - Your config JSON file can refer to icons other than the included ones: Host them on your server.
  - The standalone viewer resolves relative GeoJSON `data` paths against the fetched configuration URL. For example, `"data": "hikes.json"` loads the file beside `config.json`. Paths starting with `/` still use the viewer origin. Absolute URLs and inline GeoJSON are unchanged.
  - Without a saved position, explicit center and zoom or bounds, the map fits the data. A single location opens at zoom 12 within the configured zoom limits.
- Embed in your page with `<iframe src="/mapvibe/?config=.../config.json" ...>`.

### Deployment in Hugo

The `dist` output can be added under `static/mapvibe` in the Hugo folder, for later deployment on your server.

Create a new `mapvibe` shortcode in `layouts/shortcodes/mapvibe.html`. For example:

```html
<iframe loading="lazy" frameborder="0" scrolling="no" marginheight="0" marginwidth="0" 
    src="/mapvibe/?config={{ .Page.RelPermalink }}config.json" 
    width="100%" height="{{ .Get 1 }}"></iframe>
```

This assumes the post is a page bundle with the `config.json` hosted inside (so `RelPermalink` is actually a folder in Hugo).

The map can be embedded in a Hugo content using:

```html
{{< mapvibe "640" "480" >}}
```

### Example

Hugo blog:

https://blog.vellut.com/2025/07/hike-to-pointe-noire-de-pormenaz/ (scroll a little to see the map)

`MapVibe` was meant to replace something like:

https://blog.vellut.com/2025/06/hike-to-pointe-des-aravis-aiguille-de-borderan/ (Google My Maps)

## Development

```bash
npm install
npm run dev
```

Some simple `config.json` samples can be found in folder `samples`. To load one of them, use something like

`http://localhost:5173/mapvibe/?config=samples/sample1/config.json`

as the URL for testing. For imports and multi-layer backgrounds, file `samples/sample4/config.json` has a sample of use. For clustered interactive points with click-to-zoom clusters, file `samples/sample5/config.json` shows `clusterInteractive: true`.

Or, since the project will be used inside an iframe (with limited width and height), use :

`http://localhost:5173/mapvibe/iframe.html?config=samples/sample2/config.json`

## Build

### Building the Website

```bash
npm run build
```

This will output static files to `dist` for hosting as a standalone website.

Before building:
- The hosting path can be customized in `vite.config.ts` (the CSS will load some assets using that path so it should correspond to where it will be hosted).
- The favicon can also be changed.
- New icons can be added in `public/assets/markers` (but they can be loaded from any place so not really needed except convenience).

### Building the Library

To build MapVibe as an npm library:

```bash
npm run build:lib
```

This will generate:
- `dist/mapvibe.mjs` - ES module build
- `dist/mapvibe.cjs` - CommonJS build
- `dist/mapvibe.css` - Compiled CSS styles
- `dist/lib.d.ts` - TypeScript declarations for autocomplete and type checking

## Publishing to NPM

To publish the library to npm:

1. Update the version in `package.json`
2. Ensure you're logged in to npm: `npm login`
3. Run: `npm publish`

The `prepublishOnly` script will automatically run `npm run build:lib` before publishing.

## Using MapVibe as a Library

### Installation

```bash
npm install mapvibe
```

### Peer Dependencies

MapVibe requires the following peer dependencies:
- `react` (^19.0.0)
- `react-dom` (^19.0.0)
- `maplibre-gl` (^6.11.2)

Make sure to install them if not already present:

```bash
npm install react react-dom maplibre-gl
```

MapLibre 6 requires bundler applications to configure its worker URL before rendering a map. The standalone app handles this in `src/main.tsx`. For a Vite application embedding the library, add the following to the application's entry point:

```ts
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(workerUrl);
```

The `?worker&url` import bundles the worker's shared dependencies for production. See [MapLibre's installation guide](https://maplibre.org/maplibre-gl-js/docs/#installation) for other bundlers.

### Basic Usage

```tsx
import { MapVibeMap, type AppConfig } from 'mapvibe';
import 'mapvibe/style.css';

function App({ config }: { config: AppConfig }) {
  return <MapVibeMap config={config} runtimeOptions={{ rememberLastPosition: "page" }} />;
}
```

`MapVibeMap` is the embeddable component for host applications. If you want the standalone app that reads a `config` URL parameter, use the built website output described earlier in this README.

The library's public entry point is `src/lib/index.tsx`, which imports the stylesheet and re-exports the component and public types. Internal modules are grouped by responsibility: `components` contains React rendering and lifecycle components, `map` contains MapLibre behavior, `styles` contains map-style processing and visual assets, and `utils` contains shared browser and parsing helpers. Component orchestration lives in `src/lib/components/MapVibeMap.tsx`. Application code should continue importing from `mapvibe`.

Pass the current UI language as `<MapVibeMap config={config} lang={lang} />`. Keep `lang` in the parent state and keep the same `config` object when switching languages. This updates the layer chooser, fullscreen and reset controls in place, preserving the camera, selected layers and open panel. Layer names and feature content still come from your data. The fullscreen button opens the host URL with the current `lang` parameter, which the host can read on startup.

Use `runtimeOptions` for initialization overrides.

```tsx
<MapVibeMap
  config={config}
  runtimeOptions={{
    controls: { fullscreen: false, Geolocate: true },
    mobileCooperativeGestures: false,
    rememberLastPosition: "page",
    rememberLayerVisibility: "page"
  }}
/>
```

`runtimeOptions.controls` accepts the registered control names and aliases with boolean values. Enabling an omitted control uses its defaults. Host-provided overrides must be passed through `runtimeOptions`; the separate `fullscreen`, `mobileCooperativeGestures`, and `rememberLastPosition` props are no longer supported. Precedence for each setting is explicit `runtimeOptions` value, JSON value, then default; `false` and `0` are explicit overrides.

`runtimeOptions.rememberLastPosition` accepts `false | 0 | true | 1 | "page" | "domain"`.
- `false` / `0`: disabled, never load saved pan/zoom even if one exists
- `true` / `1` / `"page"`: remember pan/zoom per host + path
- `"domain"`: remember pan/zoom per host across paths

When a remembered position exists, it overrides `config.center`, `config.zoom`, `config.bounds`, and the automatic fit-to-sources fallback.

`runtimeOptions.rememberLayerVisibility` accepts the same values and scopes as `rememberLastPosition`, independently of position persistence. Its explicit value overrides `customUi.rememberLayerVisibility`, including `false` and `0`; otherwise the config value applies, then the default of `false`. It is resolved at initialization. The public `RememberLayerVisibilityValue` and `RememberLayerVisibilityScope` types are exported from `mapvibe`.

### Host-supplied React controls

Reference the component by name in JSON (or in the same `AppConfig` object passed by React):

```json
{
  "customUi": {
    "controls": {
      "MyLayers": {
        "position": "top-right",
        "options": { "compact": true }
      }
    }
  }
}
```

Register the implementation in the caller; JSON never imports or executes code:

```tsx
import { MapVibeMap, type MapVibeControlProps } from 'mapvibe';

function MyLayers({ options, layers }: MapVibeControlProps<{ compact?: boolean }>) {
  return (
    <div className={options.compact ? 'compact' : undefined}>
      {layers.backgroundLayers.map((layer) => (
        <button key={layer.id} onClick={() => layers.selectBackground(layer.id)}>
          {layer.name}
        </button>
      ))}
    </div>
  );
}

const controlComponents = { MyLayers };
// Pass the complete map style/customUi config, including the entry above.
<MapVibeMap config={config} controlComponents={controlComponents} />;
```

`MapVibeControlProps<Options>` supplies `options`, the live MapLibre `map`, and a reactive `layers` controller. The registry type is `ControlComponents`; the controller type is `MapVibeLayerController`. The caller validates its component-specific options. Built-in names and aliases are reserved and cannot be replaced by a registry entry.

- Custom controls accept the same boolean or `{ visible?, position?, options? }` shape and `runtimeOptions.controls` visibility overrides as built-ins. Their default corner is `top-right`.
- Registry/configuration entries are resolved at mount, like built-in map options. Remount the map when replacing initialization settings or the registry.
- Components render through React portals into MapLibre control containers, retaining caller React context. Hosts isolate map gestures and unmount their portal content when removed. Components must clean up their own subscriptions and document listeners.
- `layers.backgroundLayers`, `layers.dataLayers`, `layers.selectedBackgroundLayer`, and `layers.visibleDataLayers` are the shared current state used by both host controls and the built-in chooser.
- `selectBackground(id)` and `setDataLayerVisible(id, visible)` use Mapvibe's existing background, imported-style, and visibility behavior.
- `moveLayer(group, id, toIndex)` reorders within `'background'` or `'data'`. Background moves change the chooser order. Data moves also change map stacking: the last data entry paints highest; each entry retains its member order and backgrounds remain below overlays.
- `removeLayer(group, id)` removes a logical entry for the current session and hides its map content. Removing the selected background selects the first remaining one; the last background cannot be removed. Sources/styles stay allocated until the map is disposed. Remounting restores the configured entries and order, with remembered visibility when enabled, otherwise config visibility. Removal and its automatic background fallback do not overwrite remembered choices.
- Background and data entries support an optional `thumbnailUrl`. Mapvibe preserves this UI metadata; the host decides how to render thumbnails and fallbacks. The built-in chooser remains text-only.

### Accessing the MapLibre Instance

`MapVibeMap` exposes the underlying `maplibregl.Map` instance through a React ref so the embedding app can wire custom globals such as `window.goto`.

The handle also exposes:
- `getLayerIdsForBackgroundLayer(id)` to resolve a `customUi.backgroundLayers[].id` to the concrete runtime layer ids currently associated with it
- `getImportInfo(id)` to inspect a loaded import's original URL and namespaced layer/source/sprite ids

```tsx
import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { MapVibeMap, type AppConfig, type MapVibeMapHandle } from 'mapvibe';
import 'mapvibe/style.css';

const mapRef = createRef<MapVibeMapHandle>();
const root = createRoot(document.getElementById('map')!);

declare global {
  interface Window {
    goto?: (lat: number, lon: number) => void;
  }
}

window.goto = (lat: number, lon: number) => {
  mapRef.current?.getMap()?.flyTo({ center: [lon, lat] });
};

root.render(
  <MapVibeMap
    ref={mapRef}
    config={config}
  />
);
```

### Importing CSS and Assets

When impoorting the library published on NPM (TBD):

**CSS**: The library exports a compiled CSS file that must be imported in your application:

```tsx
import 'mapvibe/style.css';
```

Alternatively, you can import it in your main CSS file:
 
```css
@import 'mapvibe/style.css';
```

**Icons and Assets**: The library includes UI icons (layers, close, fullscreen) in the compiled CSS (by default Vite inline the referenced icons smaller than 4kB: These are embedded as data URIs). When using the library:

1. If you're using custom marker icons, host them on your server and reference them in your config.json
2. The default UI icons (layer chooser, close button, fullscreen) are bundled with the CSS

### TypeScript Support

MapVibe is written in TypeScript and includes full type definitions. When using the library in a TypeScript project, you'll get:

- Full autocomplete for the `MapVibeMap` component
- Type definitions for configuration interfaces:
  - `AppConfig`
  - `BackgroundLayerConfig`
  - `StyleImportConfig`
  - `DataLayerConfig`
  - `CustomUiConfig`
  - `InfoPanelData`
  - `MapVibeImportInfo`
  - `MapVibeMapHandle`

Example with types:

```tsx
import { MapVibeMap, AppConfig } from 'mapvibe';
import 'mapvibe/style.css';

// TypeScript will provide autocomplete for config structure
const config: AppConfig = {
  title: "My Map",
  center: [6.8665, 45.9237],
  zoom: 12,
  // ... rest of config with full type checking
};
```

For `openUrl` layers, each clicked feature is expected to expose a string `url` property in its GeoJSON `properties`. If `url` is missing, MapVibe logs a warning in the console and does not open a popup.

For clustered GeoJSON sources, generated cluster features should be grouped into the same `dataLayers[].layerIds` entry as the leaf layer if they share one visibility toggle. `clusterInteractive: true` changes only click behavior for those generated cluster features; leaf features in the same data layer still use `openUrl` or the info panel.


## Notes

### Upgrade dev deps

`npx npm-check-updates -u --dep dev`

## License

MIT
