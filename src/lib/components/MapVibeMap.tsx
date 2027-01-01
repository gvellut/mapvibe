import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import {
    normalizeRememberLastPosition,
    loadRememberedViewState,
    saveRememberedViewState
} from '../map/rememberLastPosition';
import {
    normalizeRememberLayerVisibility,
    loadRememberedLayerVisibility,
    saveRememberedLayerVisibility
} from '../map/rememberLayerVisibility';
// App reads URL overrides. The new-tab control writes the current language and mgc/fs.
import { getControlName } from '../controls/controlConfig';
import { resolveMapOptions } from '../map/mapConfig';
import { createControl } from '../controls/controls';
import { fullscreenUrl } from '../controls/fullscreen';
import { getMapLabels } from '../translations';
import { ReactControlHost } from '../controls/reactControlHost';
import {
    createLayerState,
    reduceLayerState,
    applyDataLayerOrder,
    type LayerAction
} from '../map/layerState';
import type { InfoPanelData, MapVibeMapProps, MapVibeLayerController } from '../types';
import { MapCanvas, type MapInstanceHandle } from './MapCanvas';
import { LayerChooser } from '../controls/LayerChooser';
import { InfoPanel, parseImageSize, parseImagePadding } from './InfoPanel';
import {
    createBackgroundRuntimeState,
    createInitialMapStyle,
    buildBackgroundCatalog,
    getImportInfo,
    getBackgroundLayerIds,
    applyBackgroundSelection,
    applyDataLayerVisibilitySelection,
    type BackgroundRuntimeState
} from '../styles/backgrounds';
import { loadBackgroundImport, cleanupImportedBackgrounds } from '../styles/styleImports';
import {
    getHoverTitle,
    getInfoPanelItemKey,
    getInteractiveFeatureActionAtPoint,
    zoomToClusterFeature
} from '../map/featureInteractions';
import { fitMapToBounds, loadCustomImageOnDemand } from '../map/mapResources';

// defined in css: width of map smaller than that : infopanel takes full size
const INFO_PANEL_DESKTOP_WIDTH = 450;

// --- MAP ORCHESTRATION COMPONENT ---
export const MapVibeMap = ({
    config,
    lang,
    customProtocols,
    runtimeOptions,
    controlComponents,
    ref
}: MapVibeMapProps) => {
    const labels = getMapLabels(lang);
    // Map options are resolved once, matching the map's initialization-based lifecycle.
    const [registeredComponents] = useState(() => ({ ...controlComponents }));
    const [resolvedOptions] = useState(() =>
        resolveMapOptions(config.customUi, runtimeOptions, Object.keys(registeredComponents))
    );
    const [controlHosts, setControlHosts] = useState<Record<string, HTMLElement>>({});
    const [loadedMap, setLoadedMap] = useState<maplibregl.Map | null>(null);
    const backgroundCatalog = useMemo(() => buildBackgroundCatalog(config), [config]);
    const initialMapStyle = useMemo(() => createInitialMapStyle(config), [config]);
    const backgroundCatalogRef = useRef(backgroundCatalog);
    const configRef = useRef(config);

    const mapRef = useRef<MapInstanceHandle>(null);
    const homeView = useRef<maplibregl.JumpToOptions>({});
    const backgroundRuntimeRef = useRef<BackgroundRuntimeState>(createBackgroundRuntimeState());

    const [layerChooserVisible, setLayerChooserVisible] = useState(false);
    const [infoPanel, setInfoPanel] = useState<{ key: string; data: InfoPanelData } | null>(null);
    const rememberLayerVisibilityScope = normalizeRememberLayerVisibility(
        resolvedOptions.rememberLayerVisibility
    );
    const [layerState, setLayerState] = useState(() =>
        createLayerState(
            backgroundCatalog,
            loadRememberedLayerVisibility(rememberLayerVisibilityScope)
        )
    );
    const layerStateRef = useRef(layerState);
    const { selectedBackgroundLayer, visibleDataLayers } = layerState;
    const selectedBackgroundLayerRef = useRef(selectedBackgroundLayer);
    const visibleDataLayersRef = useRef(visibleDataLayers);
    const [previousBackgroundCatalog, setPreviousBackgroundCatalog] = useState(backgroundCatalog);

    // Reset chooser state before committing a render with a new configuration.
    if (previousBackgroundCatalog !== backgroundCatalog) {
        setPreviousBackgroundCatalog(backgroundCatalog);
        setLayerState(
            createLayerState(
                backgroundCatalog,
                loadRememberedLayerVisibility(rememberLayerVisibilityScope)
            )
        );
    }

    const rememberLastPositionScope = normalizeRememberLastPosition(
        resolvedOptions.rememberLastPosition
    );
    const rememberedViewState = useMemo(
        () => loadRememberedViewState(rememberLastPositionScope),
        [rememberLastPositionScope]
    );
    const hasRememberedViewState = Boolean(rememberedViewState);
    const hasConfiguredCenterZoom = Array.isArray(config.center) && typeof config.zoom === 'number';
    const hasConfiguredBounds = Array.isArray(config.bounds) && config.bounds.length === 4;
    const initialViewState = rememberedViewState
        ? { center: rememberedViewState.center, zoom: rememberedViewState.zoom }
        : hasConfiguredCenterZoom
          ? { center: config.center, zoom: config.zoom }
          : hasConfiguredBounds
            ? { bounds: config.bounds }
            : {};

    // Map callbacks read the latest committed configuration and selection.
    useLayoutEffect(() => {
        backgroundCatalogRef.current = backgroundCatalog;
        configRef.current = config;
    }, [backgroundCatalog, config]);

    useLayoutEffect(() => {
        layerStateRef.current = layerState;
        selectedBackgroundLayerRef.current = layerState.selectedBackgroundLayer;
    }, [layerState]);

    useLayoutEffect(() => {
        visibleDataLayersRef.current = visibleDataLayers;
    }, [visibleDataLayers]);

    useEffect(() => {
        // Save config defaults on first use and reconciled choices on config replacement.
        saveRememberedLayerVisibility(
            rememberLayerVisibilityScope,
            layerStateRef.current.rememberedVisibility
        );
    }, [backgroundCatalog, rememberLayerVisibilityScope]);

    useLayoutEffect(() => {
        backgroundRuntimeRef.current = createBackgroundRuntimeState();
    }, [backgroundCatalog]);

    React.useImperativeHandle(
        ref,
        () => ({
            getMap: () => mapRef.current?.getMap() ?? null,
            getLayerIdsForBackgroundLayer: (id: string) =>
                getBackgroundLayerIds(
                    id,
                    backgroundCatalogRef.current,
                    backgroundRuntimeRef.current
                ),
            getImportInfo: (id: string) => getImportInfo(backgroundRuntimeRef.current, id),
            closeInfoPanel: () => setInfoPanel(null)
        }),
        []
    );

    const changeLayers = useCallback(
        (action: LayerAction) => {
            const previous = layerStateRef.current;
            const next = reduceLayerState(previous, action);
            if (next === previous) return;
            // Update refs immediately so consecutive actions and async imports see the same state.
            layerStateRef.current = next;
            selectedBackgroundLayerRef.current = next.selectedBackgroundLayer;
            visibleDataLayersRef.current = next.visibleDataLayers;
            // Save explicit choices immediately; session-only moves/removals retain this snapshot.
            if (next.rememberedVisibility !== previous.rememberedVisibility) {
                saveRememberedLayerVisibility(
                    rememberLayerVisibilityScope,
                    next.rememberedVisibility
                );
            }
            setLayerState(next);
            const map = mapRef.current?.getMap();
            if (!map) return;
            const catalog = backgroundCatalogRef.current;
            if (next.selectedBackgroundLayer !== previous.selectedBackgroundLayer) {
                applyBackgroundSelection(
                    map,
                    next.selectedBackgroundLayer,
                    catalog,
                    backgroundRuntimeRef.current,
                    configRef.current.customUi
                );
            }
            applyDataLayerVisibilitySelection(map, catalog, next.visibleDataLayers);
            if (action.type === 'move' && action.group === 'data') {
                applyDataLayerOrder(map, catalog, next.dataIds, backgroundRuntimeRef.current);
            }
        },
        [rememberLayerVisibilityScope]
    );

    const applySelectedBackground = useCallback(
        (backgroundId: string, options?: { updateState?: boolean; closeChooser?: boolean }) => {
            const map = mapRef.current?.getMap();
            if (!map || !layerStateRef.current.backgroundIds.includes(backgroundId)) return;
            if (options?.updateState !== false) {
                changeLayers({ type: 'select', id: backgroundId });
            } else {
                // Imported members arrive asynchronously and must use the current selection.
                applyBackgroundSelection(
                    map,
                    backgroundId,
                    backgroundCatalogRef.current,
                    backgroundRuntimeRef.current,
                    configRef.current.customUi
                );
            }
            if (options?.closeChooser !== false) setLayerChooserVisible(false);
        },
        [changeLayers]
    );

    const ensureConfiguredImportsLoaded = useCallback(() => {
        for (const importConfig of backgroundCatalogRef.current.importConfigs.values()) {
            void loadBackgroundImport(
                importConfig,
                backgroundCatalogRef,
                backgroundRuntimeRef,
                mapRef,
                selectedBackgroundLayerRef,
                applySelectedBackground
            );
        }
    }, [applySelectedBackground]);

    const resolveMissingStyleImage = useCallback(async (imageId: string) => {
        const map = mapRef.current?.getMap();
        const currentConfig = configRef.current;
        if (!map || !currentConfig) return;
        await loadCustomImageOnDemand(map, currentConfig, imageId);
    }, []);

    const onMapLoad = useCallback(async () => {
        const map = mapRef.current?.getMap();
        const currentConfig = configRef.current;
        if (!map || !currentConfig) return;

        // Apply customUi stacking before backgrounds use the refreshed overlay boundary.
        applyDataLayerOrder(
            map,
            backgroundCatalogRef.current,
            layerStateRef.current.dataIds,
            backgroundRuntimeRef.current
        );
        applyBackgroundSelection(
            map,
            selectedBackgroundLayerRef.current,
            backgroundCatalogRef.current,
            backgroundRuntimeRef.current,
            currentConfig.customUi
        );
        applyDataLayerVisibilitySelection(
            map,
            backgroundCatalogRef.current,
            visibleDataLayersRef.current
        );

        // Capture the loaded camera, including remembered positions and configured bounds.
        homeView.current = {
            center: map.getCenter(),
            zoom: map.getZoom(),
            bearing: map.getBearing(),
            pitch: map.getPitch(),
            roll: map.getRoll(),
            padding: map.getPadding()
        };

        // Keep built-in and host controls in the JSON's order within each corner.
        // Runtime-enabled, omitted controls follow the explicitly configured entries.
        const controlOrder = new Set([
            ...Object.keys(currentConfig.customUi.controls ?? {}).map(
                (name) => getControlName(name) ?? name
            ),
            ...resolvedOptions.controls.map((control) => control.name),
            ...resolvedOptions.customControls.map((control) => control.name)
        ]);
        for (const name of controlOrder) {
            const builtIn = resolvedOptions.controls.find((control) => control.name === name);
            const control = builtIn ?? resolvedOptions.customControls.find((c) => c.name === name);
            if (!control?.visible) continue;
            const onHostChange = (host: HTMLElement | null) => {
                setControlHosts((previous) => {
                    const next = { ...previous };
                    if (host) next[name] = host;
                    else delete next[name];
                    return next;
                });
            };
            map.addControl(
                builtIn
                    ? createControl(builtIn, onHostChange)
                    : new ReactControlHost(control.position, onHostChange),
                control.position
            );
        }
        setLoadedMap(map);

        ensureConfiguredImportsLoaded();

        if (
            !hasRememberedViewState &&
            !hasConfiguredCenterZoom &&
            !hasConfiguredBounds &&
            currentConfig.sources
        ) {
            const fittedView = await fitMapToBounds(map, currentConfig.sources);
            homeView.current = { ...homeView.current, ...fittedView };
        }
    }, [
        ensureConfiguredImportsLoaded,
        resolvedOptions.controls,
        resolvedOptions.customControls,
        hasConfiguredBounds,
        hasConfiguredCenterZoom,
        hasRememberedViewState
    ]);

    useEffect(() => {
        if (!loadedMap) return;
        const canvas = loadedMap.getCanvas();
        let popup: maplibregl.Popup | undefined;
        let currentTitle: string | null = null;
        const clearHover = () => {
            canvas.style.cursor = '';
            popup?.remove();
            currentTitle = null;
        };
        const onHover = (event: maplibregl.MapMouseEvent) => {
            const action = getInteractiveFeatureActionAtPoint(
                loadedMap,
                event.point,
                backgroundCatalogRef.current
            );
            canvas.style.cursor = action ? 'pointer' : '';
            const title = getHoverTitle(action);
            if (!title) {
                if (currentTitle) popup?.remove();
            } else {
                popup ??= new maplibregl.Popup({
                    className: 'mapvibe-hover-title',
                    closeButton: false,
                    closeOnClick: false,
                    focusAfterOpen: false,
                    offset: 12
                });
                popup.setLngLat(event.lngLat);
                if (title !== currentTitle) popup.setText(title);
                if (!popup.isOpen()) popup.addTo(loadedMap);
            }
            currentTitle = title;
        };
        loadedMap.on('mousemove', onHover);
        loadedMap.on('mouseout', clearHover);
        loadedMap.on('movestart', clearHover);
        loadedMap.on('click', clearHover);
        return () => {
            loadedMap.off('mousemove', onHover);
            loadedMap.off('mouseout', clearHover);
            loadedMap.off('movestart', clearHover);
            loadedMap.off('click', clearHover);
            clearHover();
        };
    }, [loadedMap, visibleDataLayers]);

    const onMapMoveEnd = useCallback(() => {
        const map = mapRef.current?.getMap();
        if (!map) return;

        const center = map.getCenter();
        saveRememberedViewState(rememberLastPositionScope, [center.lng, center.lat], map.getZoom());
    }, [rememberLastPositionScope]);

    const onMapClick = useCallback(async (e: maplibregl.MapMouseEvent) => {
        const map = mapRef.current?.getMap();
        const currentConfig = configRef.current;
        if (!map || !currentConfig) return;

        setLayerChooserVisible(false);

        const action = getInteractiveFeatureActionAtPoint(
            map,
            e.point,
            backgroundCatalogRef.current
        );

        if (!action) {
            setInfoPanel(null);
            return;
        }

        if (action.kind === 'cluster-zoom') {
            setInfoPanel(null);
            await zoomToClusterFeature(map, action.feature);
            return;
        }

        if (action.kind === 'open-url') {
            const properties = action.properties;
            const featureUrl = typeof properties?.url === 'string' ? properties.url : undefined;
            if (!featureUrl) {
                console.warn(
                    `Feature in data layer "${action.dataLayer.id}" is missing a string "url" property.`,
                    action.feature
                );
            } else {
                window.open(featureUrl, '_blank', 'noopener,noreferrer');
            }
            return;
        }

        const properties = action.properties;
        const imageSize = parseImageSize(properties.imageSize);
        const imagePadding = parseImagePadding(properties.imagePadding);

        setInfoPanel({
            key: getInfoPanelItemKey(action.feature),
            data: {
                title: properties.title,
                description: properties.description,
                imageUrl: properties.imageUrl,
                imageBackgroundColor: properties.imageBackgroundColor,
                imageSize,
                imagePadding
            }
        });

        const { recenterOnOpen, marginRecenterOnOpen } = currentConfig.customUi.panel;
        if (recenterOnOpen && window.innerWidth > INFO_PANEL_DESKTOP_WIDTH) {
            const panelWidth = parseInt(currentConfig.customUi.panel.width, 10);
            const margin = marginRecenterOnOpen || 0;
            const mapContainer = map.getContainer();
            const mapWidth = mapContainer.offsetWidth;
            const mapHeight = mapContainer.offsetHeight;

            let coveredLeft = panelWidth + margin;
            let coveredRight = mapWidth - margin;
            let coveredTop = margin;
            let coveredBottom = mapHeight - margin;

            let [clickX, clickY] = [e.point.x, e.point.y];
            if (
                clickX < coveredLeft ||
                clickX > coveredRight ||
                clickY < coveredTop ||
                clickY > coveredBottom
            ) {
                const visibleWidth = mapWidth - panelWidth;
                const targetX = panelWidth + visibleWidth / 2;
                const targetY = mapHeight / 2;

                const panX = -(targetX - clickX);
                const panY = -(targetY - clickY);

                map.panBy([panX, panY], { duration: 0 });
            }
        }
    }, []);

    const handleBackgroundLayerChange = useCallback(
        (layerId: string) => {
            applySelectedBackground(layerId, { updateState: true, closeChooser: true });
        },
        [applySelectedBackground]
    );

    const handleDataLayerToggle = useCallback(
        (id: string, visible: boolean) => {
            changeLayers({ type: 'visibility', id, visible });
        },
        [changeLayers]
    );

    const layerController: MapVibeLayerController = {
        backgroundLayers: layerState.backgroundIds.map((id) =>
            backgroundCatalog.backgroundEntries.find((entry) => entry.id === id)!
        ),
        dataLayers: layerState.dataIds.map((id) => backgroundCatalog.dataLayerConfigs.get(id)!),
        selectedBackgroundLayer,
        visibleDataLayers,
        selectBackground: (id) => changeLayers({ type: 'select', id }),
        setDataLayerVisible: handleDataLayerToggle,
        moveLayer: (group, id, toIndex) => changeLayers({ type: 'move', group, id, toIndex }),
        removeLayer: (group, id) => changeLayers({ type: 'remove', group, id })
    };

    useEffect(() => {
        // Retain this mounted map handle for cleanup even if the ref changes later.
        const mapHandle = mapRef.current;
        return () => {
            const map = mapHandle?.getMap();
            if (map) {
                cleanupImportedBackgrounds(
                    map,
                    backgroundRuntimeRef.current,
                    backgroundCatalogRef.current
                );
            }
        };
    }, []);

    return (
        <div style={{ width: '100%', height: '100%', position: 'relative' }}>
            <MapCanvas
                ref={mapRef}
                mapStyle={initialMapStyle as any}
                initialViewState={initialViewState}
                style={{ width: '100%', height: '100%' }}
                attributionControl={false}
                interaction={resolvedOptions.interaction}
                onLoad={onMapLoad}
                onClick={onMapClick}
                onDrag={() => setLayerChooserVisible(false)}
                onMoveEnd={onMapMoveEnd}
                onDblClick={() => {
                    setInfoPanel(null);
                    setLayerChooserVisible(false);
                }}
                resolveMissingStyleImage={resolveMissingStyleImage}
                customProtocols={customProtocols}
            />

            {controlHosts.FullscreenControl &&
                createPortal(
                    <button
                        type="button"
                        title={labels.fullscreen}
                        aria-label={labels.fullscreen}
                        onClick={() =>
                            window.open(
                                fullscreenUrl(window.location.href, labels.lang),
                                '_blank',
                                'noopener'
                            )
                        }
                    >
                        <span />
                    </button>,
                    controlHosts.FullscreenControl
                )}

            {controlHosts.ResetViewControl &&
                loadedMap &&
                createPortal(
                    <button
                        type="button"
                        title={labels.resetView}
                        aria-label={labels.resetView}
                        onClick={() => loadedMap.easeTo(homeView.current)}
                    >
                        <span />
                    </button>,
                    controlHosts.ResetViewControl
                )}

            {controlHosts.LayerChooserControl &&
                createPortal(
                    <LayerChooser
                        labels={labels}
                        backgroundLayers={layerController.backgroundLayers}
                        dataLayers={layerController.dataLayers}
                        visible={layerChooserVisible}
                        onToggle={() => {
                            setLayerChooserVisible(!layerChooserVisible);
                            setInfoPanel(null);
                        }}
                        selectedBackgroundLayer={selectedBackgroundLayer}
                        visibleDataLayers={visibleDataLayers}
                        onBackgroundLayerChange={handleBackgroundLayerChange}
                        onDataLayerToggle={handleDataLayerToggle}
                    />,
                    controlHosts.LayerChooserControl
                )}

            {loadedMap &&
                resolvedOptions.customControls.map((control) => {
                    const host = controlHosts[control.name];
                    const Component = registeredComponents[control.name];
                    return host && Component
                        ? createPortal(
                              <Component
                                  options={control.options}
                                  map={loadedMap}
                                  layers={layerController}
                              />,
                              host,
                              control.name
                          )
                        : null;
                })}

            {infoPanel && (
                <InfoPanel
                    key={infoPanel.key}
                    config={config.customUi.panel}
                    data={infoPanel.data}
                    onClose={() => setInfoPanel(null)}
                />
            )}
        </div>
    );
};

MapVibeMap.displayName = 'MapVibeMap';
