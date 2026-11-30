import {
    GeolocateControl,
    LngLat,
    LngLatBounds,
    type GeolocateControlOptions,
    type Map
} from 'maplibre-gl';
import { isMobile } from '../utils/deviceDetection.ts';

export type TrackingGeolocateControlOptions = Omit<
    GeolocateControlOptions,
    'trackUserLocation' | 'zoomToUserAccuracy'
> & {
    /** Track on mobile and locate once on desktop unless explicitly overridden. */
    trackUserLocation?: boolean | 'auto';
    /** Fit GPS accuracy instead of keeping the current zoom. Defaults to false. */
    zoomToUserAccuracy?: boolean;
};

type CameraMovementEvent = {
    geolocateSource?: boolean;
    originalEvent?: { type: string };
    0?: unknown;
};

/** Geolocate with stable zoom; pinch and pan release camera tracking. */
export class TrackingGeolocateControl extends GeolocateControl {
    private readonly zoomToUserAccuracy: boolean;

    constructor(options: TrackingGeolocateControlOptions = {}) {
        const {
            trackUserLocation = 'auto',
            zoomToUserAccuracy = false,
            ...nativeOptions
        } = options;
        super({
            ...nativeOptions,
            trackUserLocation: trackUserLocation === 'auto' ? isMobile() : trackUserLocation,
            fitBoundsOptions: { maxZoom: 15, ...nativeOptions.fitBoundsOptions }
        });
        this.zoomToUserAccuracy = zoomToUserAccuracy;
    }

    override onAdd(map: Map): HTMLElement {
        const container = super.onAdd(map);
        if (this.options.trackUserLocation) {
            // Register before the native async setup. Also catch gestures that start
            // while a GPS recentering animation is already moving the camera.
            map.on('movestart', this.onCameraStart);
            map.on('zoomstart', this.onCameraStart);
            map.on('dragstart', this.onCameraStart);
        }
        return container;
    }

    override onRemove(): void {
        this._map.off('movestart', this.onCameraStart);
        this._map.off('zoomstart', this.onCameraStart);
        this._map.off('dragstart', this.onCameraStart);
        super.onRemove();
    }

    // Older supported MapLibre versions have no zoomToUserAccuracy option.
    // easeTo also avoids flyTo's temporary zoom-out while recentering.
    override _updateCamera = (position: GeolocationPosition): void => {
        const center = new LngLat(position.coords.longitude, position.coords.latitude);
        const options = { bearing: this._map.getBearing(), ...this.options.fitBoundsOptions };
        const eventData = { geolocateSource: true };
        if (this.zoomToUserAccuracy) {
            this._map.fitBounds(
                LngLatBounds.fromLngLat(center, position.coords.accuracy),
                options,
                eventData
            );
        } else {
            this._map.easeTo({ ...options, center, zoom: this._map.getZoom() }, eventData);
        }
    };

    // Use the native background state so the button resumes tracking and the
    // position dot keeps updating. MapLibre's own move handler then has no work.
    private onCameraStart = (event: CameraMovementEvent): void => {
        const fromResize =
            event.originalEvent?.type === 'resize' ||
            (typeof ResizeObserverEntry !== 'undefined' && event[0] instanceof ResizeObserverEntry);
        if (!this._map || event.geolocateSource || fromResize) return;
        if (
            this._watchState !== 'ACTIVE_LOCK' &&
            this._watchState !== 'WAITING_ACTIVE' &&
            this._watchState !== 'ACTIVE_ERROR'
        )
            return;

        const error = this._watchState === 'ACTIVE_ERROR';
        this._watchState = error ? 'BACKGROUND_ERROR' : 'BACKGROUND';
        this._geolocateButton.classList.remove(
            'maplibregl-ctrl-geolocate-active',
            'maplibregl-ctrl-geolocate-active-error'
        );
        this._geolocateButton.classList.add(
            error
                ? 'maplibregl-ctrl-geolocate-background-error'
                : 'maplibregl-ctrl-geolocate-background'
        );
        this.fire('trackuserlocationend');
        this.fire('userlocationlostfocus');
    };
}
