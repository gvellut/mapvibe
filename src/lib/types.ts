import type React from 'react';
import type * as maplibregl from 'maplibre-gl';
import type { AddProtocolAction } from 'maplibre-gl';
import type { ControlsConfig } from './controls/controlConfig';
import type { InteractionConfig, MapVibeRuntimeOptions } from './map/mapConfig';
import type { RememberLastPositionValue } from './map/rememberLastPosition';
import type { RememberLayerVisibilityValue } from './map/rememberLayerVisibility';

export type SpriteConfig = string | Array<{ id: string; url: string }> | undefined;

// --- TYPE DEFINITIONS for custom config properties ---
export interface BackgroundLayerConfig {
    id: string;
    name: string;
    layerIds: string[];
    visible?: boolean;
    /** Optional UI image, interpreted by the host control. */
    thumbnailUrl?: string;
}

export interface StyleImportConfig {
    id: string;
    url: string;
}

export interface DataLayerConfig {
    id: string;
    name: string;
    /** Top-style member IDs in bottom-to-top stacking order. */
    layerIds: string[];
    visible?: boolean;
    /** Optional UI image, interpreted by the host control. */
    thumbnailUrl?: string;
    interactive?: boolean;
    /** Display the feature title as plain text on pointer hover. */
    hoverTitle?: boolean;
    clusterInteractive?: boolean;
    openUrl?: boolean;
    /** Open feature links in a new tab (default) or navigate the entire current tab. */
    openUrlTarget?: '_blank' | '_top';
}

export interface CustomUiConfig {
    panel: {
        backgroundColor: string;
        width: string;
        imageSizeIsMax?: boolean;
        recenterOnOpen?: boolean;
        marginRecenterOnOpen?: number;
    };
    controls?: ControlsConfig;
    interaction?: InteractionConfig;
    rememberLastPosition?: RememberLastPositionValue;
    rememberLayerVisibility?: RememberLayerVisibilityValue;
    imports?: StyleImportConfig[];
    backgroundLayers: BackgroundLayerConfig[];
    /** Chooser order and bottom-to-top map stacking, above all backgrounds. */
    dataLayers: DataLayerConfig[];
    globalMinZoom?: number;
    globalMaxZoom?: number;
}

export interface AppConfig {
    title?: string;
    version?: number;
    name?: string;
    metadata?: any;
    center?: [number, number];
    centerAltitude?: number;
    zoom?: number;
    bearing?: number;
    pitch?: number;
    roll?: number;
    bounds?: [number, number, number, number];
    state?: any;
    light?: any;
    sky?: any;
    projection?: any;
    terrain?: any;
    sources?: Record<string, any>;
    sprite?: SpriteConfig;
    glyphs?: string;
    layers?: any[];
    customUi: CustomUiConfig;
    customImageResources?: Array<{
        id: string;
        url: string;
        pixelRatio?: number;
    }>;
}

export interface InfoPanelData {
    title?: string;
    description?: string;
    imageUrl?: string;
    imageBackgroundColor?: string;
    imageSize?: [number, number];
    imagePadding?: [number, number, number, number];
}

export interface MapVibeImportInfo {
    id: string;
    url: string;
    layerIds: string[];
    sourceIds: string[];
    spriteIds: string[];
    glyphsUrl?: string;
}

export interface MapVibeMapHandle {
    getMap: () => maplibregl.Map | null;
    getLayerIdsForBackgroundLayer: (id: string) => string[];
    getImportInfo: (id: string) => MapVibeImportInfo | null;
    closeInfoPanel: () => void;
}

export type LayerGroup = 'background' | 'data';

/** One shared, reactive layer model for built-in and host-provided controls. */
export interface MapVibeLayerController {
    backgroundLayers: readonly BackgroundLayerConfig[];
    dataLayers: readonly DataLayerConfig[];
    selectedBackgroundLayer: string;
    visibleDataLayers: ReadonlySet<string>;
    selectBackground: (id: string) => void;
    setDataLayerVisible: (id: string, visible: boolean) => void;
    moveLayer: (group: LayerGroup, id: string, toIndex: number) => void;
    removeLayer: (group: LayerGroup, id: string) => void;
}

export interface MapVibeControlProps<Options = Record<string, unknown>> {
    options: Options;
    map: maplibregl.Map;
    layers: MapVibeLayerController;
}

// Registries contain heterogeneous option types; each component owns its options contract.
export type ControlComponents = Record<string, React.ComponentType<MapVibeControlProps<any>>>;

export interface MapVibeMapProps {
    config: AppConfig;
    /** Live control language. French for fr and fr-* tags, English by default. */
    lang?: string;
    customProtocols?: Array<{ name: string; loadFn: AddProtocolAction }>;
    /** Component names referenced by customUi.controls; built-in names are reserved. */
    controlComponents?: ControlComponents;
    /** Host-provided overrides take precedence over JSON settings and defaults. */
    runtimeOptions?: MapVibeRuntimeOptions;
    ref?: React.Ref<MapVibeMapHandle>;
}
