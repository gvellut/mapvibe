import {
    AttributionControl,
    GeolocateControl,
    NavigationControl,
    ScaleControl,
    type IControl
} from 'maplibre-gl';
import { resolveGeolocateOptions, type ResolvedControl } from './controlConfig';
import { isMobile } from '../utils/deviceDetection';
import { ReactControlHost } from './reactControlHost';
import { InitiallyCollapsedAttributionControl } from './initiallyCollapsedAttributionControl';
import { TrackingGeolocateControl } from './TrackingGeolocateControl';

export function createControl(
    config: ResolvedControl,
    onHostChange: (host: HTMLElement | null) => void
): IControl {
    // Keep construction explicit when adding new registered control types.
    switch (config.name) {
        case 'NavigationControl':
            return new NavigationControl(config.options);
        case 'ScaleControl':
            return new ScaleControl(config.options);
        case 'AttributionControl':
            return new AttributionControl(config.options);
        case 'InitiallyCollapsedAttributionControl':
            // Keep initial collapse opt-in; the standard attribution control retains its behavior.
            return new InitiallyCollapsedAttributionControl(config.options);
        case 'GeolocateControl':
            // Select tracking mode without activating geolocation.
            return new GeolocateControl(resolveGeolocateOptions(config.options, isMobile()));
        case 'TrackingGeolocateControl':
            return new TrackingGeolocateControl(config.options);
        // Keep the hosts mounted while React updates their labels and click handlers.
        case 'LayerChooserControl':
            return new ReactControlHost(config.position, onHostChange, 'custom-layer-chooser');
        case 'FullscreenControl':
            return new ReactControlHost(config.position, onHostChange, 'custom-fullscreen-btn');
        case 'ResetViewControl':
            return new ReactControlHost(config.position, onHostChange, 'custom-reset-view-btn');
    }
}
