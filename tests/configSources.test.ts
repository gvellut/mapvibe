import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveGeoJsonSources } from '../src/configSources.ts';

test('standalone GeoJSON paths follow the final config URL only for relative files', () => {
    const inline = { type: 'FeatureCollection', features: [] };
    const sources = {
        hikes: { type: 'geojson', data: 'hikes.json' },
        shared: { type: 'geojson', data: '../peaks.geojson?v=2' },
        local: { type: 'geojson', data: '/tracks/path.geojson' },
        remote: { type: 'geojson', data: 'https://other.example/points.json' },
        inline: { type: 'geojson', data: inline },
        raster: { type: 'raster', tiles: ['tiles/{z}/{x}/{y}'] }
    };
    resolveGeoJsonSources(sources, 'https://example.com/maps/alps/config.json?v=1');
    assert.equal(sources.hikes.data, 'https://example.com/maps/alps/hikes.json');
    assert.equal(sources.shared.data, 'https://example.com/maps/peaks.geojson?v=2');
    assert.equal(sources.local.data, '/tracks/path.geojson');
    assert.equal(sources.remote.data, 'https://other.example/points.json');
    assert.equal(sources.inline.data, inline);
    assert.deepEqual(sources.raster.tiles, ['tiles/{z}/{x}/{y}']);
});
