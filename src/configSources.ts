import type { AppConfig } from './lib/types';
import { resolveMaybeRelativeUrl } from './lib/styles/styleUtils.ts';

export function resolveGeoJsonSources(sources: AppConfig['sources'], configUrl: string) {
    // MapLibre receives a parsed style and cannot infer the URL of its configuration.
    for (const source of Object.values(sources ?? {})) {
        if (source?.type !== 'geojson' || typeof source.data !== 'string') {
            continue;
        }
        // Root-relative URLs still refer to the viewer's origin, even for remote configs.
        if (!source.data.startsWith('/')) {
            source.data = resolveMaybeRelativeUrl(source.data, configUrl);
        }
    }
}
