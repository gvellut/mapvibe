Maplibre geolocatecontrol when tracking is active pinching on mobile allows to Zoom in then it auto goes back to some default view. It is quite unreliable : fit often interprets the pinching as pan and the tracking stop. I would like to control : that pinching allowance ( disable) ie pinching and pan stop the tracking; also control the zoom level it goes to when tracking

A small customized GeolocateControl:

- Pinch: Stop camera tracking, preserve the selected zoom.
- Pan: Stop camera tracking.
- Geolocate button: Resume tracking and recenter (standard I think)
- Tracking: Keep the current zoom instead of recalculating it from GPS accuracy. Keep this configurable : zoomToUserAccuracy: false

Possibly you can integrate the auto mode for mobile / desktop intenally

Create the customized Geolocate Control HERE
Update  /Users/guilhem/dev/projects/github/cgf_pwa to use it instead of the original control