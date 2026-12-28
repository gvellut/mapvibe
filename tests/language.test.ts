import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullscreenUrl } from '../src/lib/controls/fullscreen.ts';
import { getMapLabels } from '../src/lib/translations.ts';

test('French tags select the French controls, other or missing tags default to English', () => {
    const french = getMapLabels('fr');
    assert.deepEqual(french, {
        lang: 'fr',
        fullscreen: 'Agrandir',
        resetView: 'Réinitialiser la vue',
        layers: 'Couches',
        backgroundLayers: 'Fonds de carte',
        dataLayers: 'Données'
    });
    assert.equal(getMapLabels('FR-ca'), french);
    for (const lang of [undefined, null, '', 'en', 'en-GB', 'de', 'french']) {
        assert.equal(getMapLabels(lang).lang, 'en');
        assert.equal(getMapLabels(lang).fullscreen, 'See larger');
    }
});

test('fullscreen keeps the iframe configuration and uses the latest React language', () => {
    const href =
        'https://example.org/mapvibe/?config=/carte/config.json&lang=fr&mgc=y&fs=1&rlp=page#map';
    for (const lang of ['fr', 'en'] as const) {
        const url = new URL(fullscreenUrl(href, lang));
        assert.equal(url.pathname, '/mapvibe/');
        assert.equal(url.hash, '#map');
        assert.equal(url.searchParams.get('config'), '/carte/config.json');
        assert.deepEqual(url.searchParams.getAll('lang'), [lang]);
        assert.equal(url.searchParams.get('rlp'), 'page');
        assert.equal(url.searchParams.get('fs'), 'no');
        assert.equal(url.searchParams.get('mgc'), 'no');
    }
    const host = new URL(fullscreenUrl('https://example.org/webcams/', 'fr'));
    assert.equal(host.searchParams.get('lang'), 'fr');
});
