import {
    resolveControlOptions,
    type ControlsConfig,
    type ControlVisibilityOverrides,
    type ResolvedControlOptions
} from '../controls/controlConfig.ts';
import type { RememberLastPositionValue } from './rememberLastPosition';
import type { RememberLayerVisibilityValue } from './rememberLayerVisibility';

export interface InteractionConfig {
    dragRotate?: boolean;
    keyboardRotate?: boolean;
    touchRotation?: boolean;
    touchPitch?: boolean;
    mobileCooperativeGestures?: boolean;
}

export interface MapVibeRuntimeOptions {
    controls?: ControlVisibilityOverrides;
    mobileCooperativeGestures?: boolean;
    rememberLastPosition?: RememberLastPositionValue;
    rememberLayerVisibility?: RememberLayerVisibilityValue;
}

export interface ResolvedMapOptions extends ResolvedControlOptions {
    interaction: Required<InteractionConfig>;
    rememberLastPosition: RememberLastPositionValue;
    rememberLayerVisibility: RememberLayerVisibilityValue;
}

const DEFAULT_INTERACTION: Required<InteractionConfig> = {
    dragRotate: false,
    keyboardRotate: false,
    touchRotation: false,
    touchPitch: false,
    mobileCooperativeGestures: true
};

export function resolveMapOptions(
    config: {
        controls?: ControlsConfig;
        interaction?: InteractionConfig;
        rememberLastPosition?: RememberLastPositionValue;
        rememberLayerVisibility?: RememberLayerVisibilityValue;
    } = {},
    runtimeOptions: MapVibeRuntimeOptions = {},
    registeredNames: readonly string[] = []
): ResolvedMapOptions {
    const controls = resolveControlOptions(
        config.controls,
        runtimeOptions.controls,
        registeredNames
    );

    const interaction = { ...DEFAULT_INTERACTION };
    for (const key of Object.keys(DEFAULT_INTERACTION) as (keyof InteractionConfig)[]) {
        if (typeof config.interaction?.[key] === 'boolean') {
            interaction[key] = config.interaction[key];
        }
    }
    interaction.mobileCooperativeGestures =
        runtimeOptions.mobileCooperativeGestures ?? interaction.mobileCooperativeGestures;

    return {
        ...controls,
        interaction,
        rememberLastPosition:
            runtimeOptions.rememberLastPosition ?? config.rememberLastPosition ?? false,
        rememberLayerVisibility:
            runtimeOptions.rememberLayerVisibility ?? config.rememberLayerVisibility ?? false
    };
}
