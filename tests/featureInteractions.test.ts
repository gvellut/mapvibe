import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Map, MapGeoJSONFeature } from 'maplibre-gl';
import { buildBackgroundCatalog } from '../src/lib/styles/backgrounds.ts';
import {
    getHoverTitle,
    getInfoPanelItemKey,
    openFeatureUrl,
    resolveInteractiveFeatureAction,
    zoomToClusterFeature
} from '../src/lib/map/featureInteractions.ts';

function catalog(clusterInteractive = true, openUrl = false, hoverTitle = false) {
    return buildBackgroundCatalog({
        layers: [
            { id: 'clusters', type: 'circle' },
            { id: 'leaves', type: 'symbol' }
        ],
        customUi: {
            panel: { width: '250px', backgroundColor: 'white' },
            backgroundLayers: [],
            dataLayers: [
                {
                    id: 'poi',
                    name: 'POI',
                    layerIds: ['clusters', 'leaves'],
                    interactive: true,
                    clusterInteractive,
                    hoverTitle,
                    openUrl
                }
            ]
        }
    });
}

function feature(layer: string, properties: Record<string, unknown>): MapGeoJSONFeature {
    return {
        type: 'Feature',
        layer: { id: layer },
        source: 'poi',
        properties,
        geometry: { type: 'Point', coordinates: [6, 45] }
    } as MapGeoJSONFeature;
}

const cluster = feature('clusters', { cluster: true, cluster_id: '12', point_count: 20 });
const leaf = feature('leaves', { title: 'POI', url: 'https://example.test/poi' });

test('hover titles follow the top actionable feature and require opt-in', () => {
    const enabled = catalog(true, false, true);
    assert.equal(getHoverTitle(resolveInteractiveFeatureAction([leaf], catalog())), null);
    assert.equal(getHoverTitle(resolveInteractiveFeatureAction([leaf], enabled)), 'POI');
    assert.equal(getHoverTitle(resolveInteractiveFeatureAction([cluster, leaf], enabled)), null);
    assert.equal(getHoverTitle(null), null);
    for (const title of [undefined, '   ', 123]) {
        const action = resolveInteractiveFeatureAction([feature('leaves', { title })], enabled);
        assert.equal(getHoverTitle(action), null);
    }
    const plain = feature('leaves', { title: '  A < B  ' });
    const action = resolveInteractiveFeatureAction([plain], catalog(true, true, true));
    assert.equal(getHoverTitle(action), 'A < B');
    assert.equal(action?.kind, 'open-url');
});

test('feature links default to new tabs and can navigate the embedding page', (t) => {
    const open = t.mock.fn();
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: { open, document: { baseURI: 'https://example.test/mapvibe/' } }
    });
    t.after(() => Reflect.deleteProperty(globalThis, 'window'));
    const layer = catalog(true, true).dataLayerEntries[0];
    openFeatureUrl(leaf, layer);
    openFeatureUrl(feature('leaves', { url: '/point/lac/' }), { ...layer, openUrlTarget: '_top' });
    assert.deepEqual(
        open.mock.calls.map((call) => call.arguments),
        [
            ['https://example.test/poi', '_blank', 'noopener,noreferrer'],
            ['https://example.test/point/lac/', '_top', 'noopener,noreferrer']
        ]
    );

    const warning = t.mock.method(console, 'warn', () => {});
    for (const url of [undefined, 'data:text/plain,example']) {
        openFeatureUrl(feature('leaves', { url }), { ...layer, openUrlTarget: '_top' });
    }
    assert.equal(warning.mock.callCount(), 2);
    assert.equal(open.mock.callCount(), 2);
});

test('panel identity distinguishes markers with identical content and preserves repeat clicks', () => {
    const other = feature('leaves', leaf.properties);
    assert.equal(getInfoPanelItemKey(leaf), getInfoPanelItemKey(other));
    other.geometry = { type: 'Point', coordinates: [7, 46] };
    assert.notEqual(getInfoPanelItemKey(leaf), getInfoPanelItemKey(other));

    const first = feature('leaves', leaf.properties);
    first.id = 0;
    other.id = 0;
    assert.equal(getInfoPanelItemKey(first), getInfoPanelItemKey(other));
    other.id = 1;
    assert.notEqual(getInfoPanelItemKey(first), getInfoPanelItemKey(other));
    const anotherLayer = feature('other', leaf.properties);
    anotherLayer.id = 0;
    assert.notEqual(getInfoPanelItemKey(first), getInfoPanelItemKey(anotherLayer));
});

test('opted-in clusters zoom while leaves retain panel or URL actions', () => {
    assert.equal(resolveInteractiveFeatureAction([cluster, leaf], catalog())?.kind, 'cluster-zoom');
    assert.equal(resolveInteractiveFeatureAction([leaf], catalog())?.kind, 'info-panel');
    assert.equal(resolveInteractiveFeatureAction([leaf], catalog(true, true))?.kind, 'open-url');
    assert.equal(
        resolveInteractiveFeatureAction([cluster], catalog(true, true))?.kind,
        'cluster-zoom'
    );
});

test('clusters without opt-in are skipped so an underlying leaf remains actionable', () => {
    const action = resolveInteractiveFeatureAction([cluster, leaf], catalog(false));
    assert.equal(action?.kind, 'info-panel');
    assert.equal(action?.feature, leaf);
    assert.equal(resolveInteractiveFeatureAction([cluster], catalog(false)), null);
    assert.equal(resolveInteractiveFeatureAction([feature('unmanaged', {})], catalog()), null);
});

test('cluster expansion uses the source, numeric cluster id and point coordinates', async () => {
    let expandedId: number | undefined;
    let view: unknown;
    const map = {
        getSource: (id: string) => {
            assert.equal(id, 'poi');
            return {
                getClusterExpansionZoom: async (clusterId: number) => {
                    expandedId = clusterId;
                    return 14;
                }
            };
        },
        easeTo: (options: unknown) => {
            view = options;
        }
    } as unknown as Map;
    await zoomToClusterFeature(map, cluster);
    assert.equal(expandedId, 12);
    assert.deepEqual(view, { center: [6, 45], zoom: 14 });
});

test('cluster expansion failures warn without moving the map', async (t) => {
    const warning = t.mock.method(console, 'warn', () => {});
    const easeTo = t.mock.fn();
    const map = {
        getSource: () => ({
            getClusterExpansionZoom: async () => {
                throw new Error('unavailable');
            }
        }),
        easeTo
    } as unknown as Map;
    await zoomToClusterFeature(map, cluster);
    assert.equal(warning.mock.callCount(), 1);
    assert.equal(easeTo.mock.callCount(), 0);
});
