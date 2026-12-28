import React, { useState, useEffect } from 'react';
import { MapVibeMap, type AppConfig, type MapVibeRuntimeOptions } from './lib';
import { normalizeRememberLastPosition } from './lib/map/rememberLastPosition';
import { normalizeRememberLayerVisibility } from './lib/map/rememberLayerVisibility';
import { normalizeOptionalBooleanString } from './lib/utils/stringBoolean';
import { getMapLabels } from './lib/translations';
import { resolveGeoJsonSources } from './configSources';

const MOBILE_COOPERATIVE_GESTURES_PARAM = 'mgc';
const REMEMBER_LAST_POSITION_PARAM = 'rlp';
const REMEMBER_LAYER_VISIBILITY_PARAM = 'rlv';
const FULLSCREEN_PARAM = 'fs';
const LANGUAGE_PARAM = 'lang';

const App: React.FC = () => {
    const [config, setConfig] = useState<AppConfig | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [runtimeOptions, setRuntimeOptions] = useState<MapVibeRuntimeOptions>({});
    const [urlParams] = useState(() => new URLSearchParams(window.location.search));
    const { lang } = getMapLabels(urlParams.get(LANGUAGE_PARAM));

    useEffect(() => {
        document.documentElement.lang = lang;
        const initializeApp = async () => {
            const configUrl = urlParams.get('config');
            const mobileCooperativeGesturesParam = urlParams.get(MOBILE_COOPERATIVE_GESTURES_PARAM);
            const rememberLastPositionParam = urlParams.get(REMEMBER_LAST_POSITION_PARAM);
            const rememberLayerVisibilityParam = urlParams.get(REMEMBER_LAYER_VISIBILITY_PARAM);
            const fullscreenParam = urlParams.get(FULLSCREEN_PARAM);

            const options: MapVibeRuntimeOptions = {};
            const mobileCooperativeGesturesOverride = normalizeOptionalBooleanString(
                mobileCooperativeGesturesParam
            );
            if (mobileCooperativeGesturesOverride !== null) {
                options.mobileCooperativeGestures = mobileCooperativeGesturesOverride;
            }
            const fullscreenOverride = normalizeOptionalBooleanString(fullscreenParam);
            if (fullscreenOverride !== null) {
                options.controls = { fullscreen: fullscreenOverride };
            }
            // Missing or invalid URL values defer to JSON instead of forcing the runtime default.
            const rememberScope = rememberLastPositionParam?.trim().toLowerCase();
            if (
                normalizeOptionalBooleanString(rememberLastPositionParam) !== null ||
                rememberScope === 'page' ||
                rememberScope === 'domain'
            ) {
                options.rememberLastPosition =
                    normalizeRememberLastPosition(rememberLastPositionParam);
            }
            // Layer visibility accepts the same scoped and boolean overrides as position.
            const visibilityScope = rememberLayerVisibilityParam?.trim().toLowerCase();
            if (
                normalizeOptionalBooleanString(rememberLayerVisibilityParam) !== null ||
                visibilityScope === 'page' ||
                visibilityScope === 'domain'
            ) {
                options.rememberLayerVisibility = normalizeRememberLayerVisibility(
                    rememberLayerVisibilityParam
                );
            }
            setRuntimeOptions(options);

            if (!configUrl) {
                setError('Error: The `config` URL parameter is missing.');
                return;
            }

            try {
                const response = await fetch(configUrl);
                if (!response.ok) {
                    throw new Error(`Failed to fetch config file: ${response.statusText}`);
                }
                const configData: AppConfig = await response.json();
                resolveGeoJsonSources(configData.sources, response.url);

                if (configData.title) {
                    document.title = configData.title;
                }

                setConfig(configData);
            } catch (err) {
                setError(
                    `Error initializing application: ${err instanceof Error ? err.message : String(err)}`
                );
            }
        };

        initializeApp();
    }, [lang, urlParams]);

    if (error) {
        return (
            <div style={{ padding: '20px', fontFamily: 'sans-serif', color: 'red' }}>{error}</div>
        );
    }

    if (!config) {
        return null;
    }

    return <MapVibeMap config={config} lang={lang} runtimeOptions={runtimeOptions} />;
};

export default App;
