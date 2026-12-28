import type { MapLabels } from '../translations';

export function fullscreenUrl(href: string, lang: MapLabels['lang']): string {
    const url = new URL(href);
    // The host can switch languages without changing its own URL.
    url.searchParams.set('lang', lang);
    // Disable cooperative gestures and the new-tab button in the larger view.
    url.searchParams.set('mgc', 'no');
    url.searchParams.set('fs', 'no');
    return url.href;
}
