import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LngLat, LngLatBounds, Map } from 'maplibre-gl';
import { fitMapToBounds } from '../src/lib/map/mapResources.ts';

test('auto-fit handles empty, colocated and spread out GeoJSON points', async () => {
    const features: object[] = [];
    const moves: unknown[] = [];
    const target = { center: [6.5, 45.5], zoom: 8, bearing: 0 };
    const map = {
        getSource: () => ({ getData: async () => ({ type: 'FeatureCollection', features }) }),
        jumpTo: (view: { center: LngLat; zoom: number }) =>
            moves.push([view.center.toArray(), view.zoom]),
        getCenter: () => [6, 45],
        getZoom: () => 10,
        cameraForBounds: (bounds: LngLatBounds, options: unknown) => {
            assert.deepEqual(bounds.toArray(), [[6, 45], [7, 46]]);
            assert.deepEqual(options, { padding: 100 });
            return target;
        },
        flyTo: (view: unknown) => moves.push(view)
    } as unknown as Map;
    const sources = { hikes: { type: 'geojson', data: 'https://example.com/hikes.json' } };
    assert.equal(await fitMapToBounds(map, sources), undefined);
    assert.equal(moves.length, 0);
    const point = { geometry: { type: 'Point', coordinates: [6, 45] } };
    features.push(point);
    // Reset to the actual zoom after MapLibre clamps the single-point view.
    assert.deepEqual(await fitMapToBounds(map, sources), { center: [6, 45], zoom: 10 });
    features.push(point);
    await fitMapToBounds(map, sources);
    assert.deepEqual(moves, [
        [[6, 45], 12],
        [[6, 45], 12]
    ]);
    features.push({ geometry: { type: 'Point', coordinates: [7, 46] } });
    assert.deepEqual(await fitMapToBounds(map, sources), target);
    assert.deepEqual(moves[2], target);
});
