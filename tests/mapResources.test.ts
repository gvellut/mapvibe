import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LngLat, LngLatBounds, Map } from 'maplibre-gl';
import { fitMapToBounds } from '../src/lib/map/mapResources.ts';

test('auto-fit handles empty, colocated and spread out GeoJSON points', async () => {
    const features: object[] = [];
    const moves: unknown[] = [];
    const map = {
        getSource: () => ({ getData: async () => ({ type: 'FeatureCollection', features }) }),
        jumpTo: (view: { center: LngLat; zoom: number }) =>
            moves.push([view.center.toArray(), view.zoom]),
        fitBounds: (bounds: LngLatBounds) => moves.push(bounds.toArray())
    } as unknown as Map;
    const sources = { hikes: { type: 'geojson', data: 'https://example.com/hikes.json' } };
    await fitMapToBounds(map, sources);
    assert.equal(moves.length, 0);
    const point = { geometry: { type: 'Point', coordinates: [6, 45] } };
    features.push(point);
    await fitMapToBounds(map, sources);
    features.push(point);
    await fitMapToBounds(map, sources);
    assert.deepEqual(moves, [
        [[6, 45], 12],
        [[6, 45], 12]
    ]);
    features.push({ geometry: { type: 'Point', coordinates: [7, 46] } });
    await fitMapToBounds(map, sources);
    assert.deepEqual(moves[2], [
        [6, 45],
        [7, 46]
    ]);
});
