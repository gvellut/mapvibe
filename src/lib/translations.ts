const translations = {
    en: {
        lang: 'en',
        fullscreen: 'See larger',
        resetView: 'Reset view',
        layers: 'Layers',
        backgroundLayers: 'Background Layers',
        dataLayers: 'Data Layers'
    },
    fr: {
        lang: 'fr',
        fullscreen: 'Agrandir',
        resetView: 'Réinitialiser la vue',
        layers: 'Couches',
        backgroundLayers: 'Fonds de carte',
        dataLayers: 'Données'
    }
} as const;

export type MapLabels = (typeof translations)[keyof typeof translations];

export function getMapLabels(lang?: string | null): MapLabels {
    return lang?.trim().toLowerCase().split('-')[0] === 'fr' ? translations.fr : translations.en;
}
