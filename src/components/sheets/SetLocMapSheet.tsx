import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bluetooth,
  Bookmark,
  Crosshair,
  Layers,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Settings,
  Smartphone,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  CoordSystem,
  PackageEntry,
  PortalEnvConfig,
  SavedPin,
  SavedRoute,
  SpoofProfile,
} from '../../types/copg';
import {
  convertCoords,
  nudgeCoordinatesMeters,
  parseCoordinateString,
} from '../../utils/geoMath';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const MAP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

interface SetLocMapSheetProps {
  open: boolean;
  initialTab?: 'map' | 'signals';
  onClose: () => void;
  routes: SavedRoute[];
  savedPins: SavedPin[];
  packages: PackageEntry[];
  portalEnv: PortalEnvConfig;
  activeProfile: SpoofProfile | null;
  gpsSpoofingActive: boolean;
  isDarkTheme: boolean;
  onUpdatePortalEnv: (patch: Partial<PortalEnvConfig>, msg?: string) => void;
  onToggleGpsSpoofing: (next: boolean) => void;
  onAddSavedPin: (pin: SavedPin) => void;
  onDeleteSavedPin: (id: string) => void;
  onApplyLocation: (
    lat: number,
    lng: number,
    label: string,
    packageIds: string[],
    meta?: { altitude: number; accuracy: number; coordSystem: CoordSystem; driftRadiusMeters: number }
  ) => void;
}

interface RouteControllerProps {
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral | null;
  travelMode: 'DRIVING' | 'WALKING' | 'BICYCLING';
  onPathResolved: (path: google.maps.LatLngLiteral[]) => void;
}

function RoutePolylineController({
  origin,
  destination,
  travelMode,
  onPathResolved,
}: RouteControllerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<unknown> } | null>(null);
  const onPathResolvedRef = useRef(onPathResolved);
  onPathResolvedRef.current = onPathResolved;

  const oLat = origin?.lat ?? null;
  const oLng = origin?.lng ?? null;
  const dLat = destination?.lat ?? null;
  const dLng = destination?.lng ?? null;

  useEffect(() => {
    if (!routesLib || !map || oLat === null || oLng === null || dLat === null || dLng === null) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${oLat.toFixed(5)},${oLng.toFixed(5)}->${dLat.toFixed(5)},${dLng.toFixed(5)}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;

    const promise = reusesInFlight
      ? inFlightRef.current!.promise
      : routesLib.Route.computeRoutes({
          origin: { lat: oLat, lng: oLng },
          destination: { lat: dLat, lng: dLng },
          travelMode: travelMode as google.maps.TravelMode,
          fields: ['path'],
        });

    if (!reusesInFlight) {
      inFlightRef.current = { key: requestKey, promise };
    }

    promise
      .then((res) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const result = res as { routes?: google.maps.routes.Route[] };
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
        const route = result.routes?.[0];
        if (!route) return;
        const lines = route.createPolylines();
        lines.forEach((line) => {
          line.setOptions({
            strokeColor: '#14b8a6',
            strokeOpacity: 0.9,
            strokeWeight: 4,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;

        if (route.viewport) {
          map.fitBounds(route.viewport);
        }

        const pathPoints = (route.path ?? []).map((pt) => ({
          lat: Number(pt.lat),
          lng: Number(pt.lng),
        }));
        if (pathPoints.length > 0) {
          onPathResolvedRef.current(pathPoints);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = String(err ?? '');
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('Quota')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, oLat, oLng, dLat, dLng, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
    };
  }, []);

  return null;
}

function PlacesSearchBar({
  onSelectPlace,
  onPasteCoords,
}: {
  onSelectPlace: (lat: number, lng: number, label: string) => void;
  onPasteCoords: (lat: number, lng: number) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const map = useMap();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastKeyRef = useRef<string>('');

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || parseCoordinateString(trimmed)) {
      setSuggestions([]);
      setErrorMsg(null);
      return;
    }
    if (trimmed === lastKeyRef.current) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          lastKeyRef.current = trimmed;
          setErrorMsg(null);
          setSuggestions(res.suggestions ?? []);
          setOpen((res.suggestions ?? []).length > 0);
        })
        .catch((err) => {
          if (cancelled) return;
          lastKeyRef.current = trimmed;
          const msg = String(err ?? '');
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setErrorMsg('Search unavailable — paste lat, lng directly.');
          setSuggestions([]);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query]);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const prediction = suggestion.placePrediction;
    if (!prediction) return;
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ['location', 'displayName', 'formattedAddress'] });
      sessionTokenRef.current = null;
      const loc = place.location;
      if (loc) {
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const label = place.displayName ?? prediction.text.text ?? 'Selected Place';
        onSelectPlace(lat, lng, label);
        map?.panTo({ lat, lng });
        map?.setZoom(15);
      }
      setQuery(prediction.text.text);
      setOpen(false);
    } catch {
      setErrorMsg('Could not fetch place coordinates.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCoordinateString(query);
    if (parsed) {
      onPasteCoords(parsed.lat, parsed.lng);
      map?.panTo(parsed);
      map?.setZoom(15);
      setOpen(false);
    }
  };

  return (
    <div className="absolute left-3 right-3 top-3 z-20">
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-full bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-lg backdrop-blur-md"
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Search place or paste lat, lng..."
          aria-label="Search Google Maps location or paste coordinates"
          className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </form>

      {errorMsg && (
        <div className="mt-1.5 rounded-xl bg-amber-500/95 px-3 py-1.5 text-[11px] font-medium text-white shadow">
          {errorMsg}
        </div>
      )}

      {open && suggestions.length > 0 && (
        <div className="mt-1.5 max-h-48 overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xl">
          {suggestions.map((s, idx) => {
            const text = s.placePrediction?.text?.text ?? 'Unknown place';
            const secondary = s.placePrediction?.secondaryText?.text;
            return (
              <button
                key={`${text}-${idx}`}
                type="button"
                onClick={() => handleSelectSuggestion(s)}
                className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-[12px] hover:bg-[var(--bg-surface-subtle)]"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-500" />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{text}</div>
                  {secondary && (
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">{secondary}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PanToCenterHelper({
  center,
  trigger,
  zoomDelta,
}: {
  center: google.maps.LatLngLiteral;
  trigger: number;
  zoomDelta: { seq: number; delta: number };
}) {
  const map = useMap();
  useEffect(() => {
    if (trigger === 0 || !map) return;
    map.panTo(center);
  }, [map, trigger, center.lat, center.lng]);
  useEffect(() => {
    if (zoomDelta.seq === 0 || !map) return;
    const z = map.getZoom() ?? 14;
    map.setZoom(Math.max(2, Math.min(20, z + zoomDelta.delta)));
  }, [map, zoomDelta.seq, zoomDelta.delta]);
  return null;
}

export function SetLocMapSheet({
  open,
  initialTab = 'map',
  onClose,
  routes,
  savedPins,
  packages,
  portalEnv,
  activeProfile,
  gpsSpoofingActive,
  isDarkTheme,
  onUpdatePortalEnv,
  onToggleGpsSpoofing,
  onAddSavedPin,
  onDeleteSavedPin,
  onApplyLocation,
}: SetLocMapSheetProps) {
  const [activeTab, setActiveTab] = useState<'map' | 'signals'>(initialTab);
  const [apSsid, setApSsid] = useState('');
  const [apBssid, setApBssid] = useState('');
  const [pin, setPin] = useState({
    lat: activeProfile?.identity?.latitude ?? 37.422065,
    lng: activeProfile?.identity?.longitude ?? -122.08409,
    label: activeProfile?.identity?.locationLabel ?? 'Googleplex, Mountain View',
  });
  const [zoomDelta, setZoomDelta] = useState({ seq: 0, delta: 0 });
  const [showAdvancedLoc, setShowAdvancedLoc] = useState(true);
  const [panTrigger, setPanTrigger] = useState(0);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite' | 'hybrid' | 'terrain'>('roadmap');
  const [coordInput, setCoordInput] = useState('37.422065, -122.084090');
  const [inputCoordSystem, setInputCoordSystem] = useState<CoordSystem>('WGS84');
  const [altitude, setAltitude] = useState(activeProfile?.identity?.altitude ?? 12);
  const [accuracy, setAccuracy] = useState(4.5);
  const [driftRadius, setDriftRadius] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(28);
  const [stepMeters, setStepMeters] = useState(15);
  const [playing, setPlaying] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState(routes[0]?.id ?? '');
  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>([]);
  const [routeStep, setRouteStep] = useState(0);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING' | 'BICYCLING'>('DRIVING');
  const [selectedPkgIds, setSelectedPkgIds] = useState<string[]>(() =>
    packages.filter((p) => p.spoof.fakeLocation).map((p) => p.id)
  );

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    if (activeProfile?.identity) {
      setPin({
        lat: activeProfile.identity.latitude,
        lng: activeProfile.identity.longitude,
        label: activeProfile.identity.locationLabel || activeProfile.name,
      });
      setAltitude(activeProfile.identity.altitude);
    }
  }, [open, initialTab, activeProfile?.id]);

  const activeRoute = routes.find((r) => r.id === activeRouteId) ?? routes[0];
  const routeOrigin = activeRoute?.points[0]
    ? { lat: activeRoute.points[0].lat, lng: activeRoute.points[0].lng }
    : null;
  const routeDest = activeRoute?.points[activeRoute.points.length - 1]
    ? {
        lat: activeRoute.points[activeRoute.points.length - 1].lat,
        lng: activeRoute.points[activeRoute.points.length - 1].lng,
      }
    : null;

  useEffect(() => {
    setCoordInput(`${pin.lat.toFixed(6)}, ${pin.lng.toFixed(6)}`);
  }, [pin.lat, pin.lng]);

  useEffect(() => {
    if (!playing) return;
    const activePts =
      routePath.length > 1
        ? routePath
        : activeRoute?.points.map((p) => ({ lat: p.lat, lng: p.lng })) ?? [];
    if (activePts.length < 2) return;

    const intervalMs = Math.max(250, Math.round(1400 - speedKmh * 15));
    const id = window.setInterval(() => {
      setRouteStep((prev) => {
        const nextIdx = (prev + 1) % activePts.length;
        const base = activePts[nextIdx];
        const driftLat = driftRadius > 0 ? (Math.random() - 0.5) * (driftRadius / 111320) * 2 : 0;
        const driftLng = driftRadius > 0 ? (Math.random() - 0.5) * (driftRadius / 111320) * 2 : 0;
        setPin({
          lat: Number((base.lat + driftLat).toFixed(6)),
          lng: Number((base.lng + driftLng).toFixed(6)),
          label: activeRoute?.name ?? 'Active Route',
        });
        return nextIdx;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, routePath, activeRoute, speedKmh, driftRadius]);

  const handleApplyPastedCoords = () => {
    const parsed = parseCoordinateString(coordInput);
    if (!parsed) return;
    const wgs = convertCoords(parsed.lat, parsed.lng, inputCoordSystem, 'WGS84');
    setPin({ lat: Number(wgs.lat.toFixed(6)), lng: Number(wgs.lng.toFixed(6)), label: `Pinned (${inputCoordSystem}→WGS84)` });
    setPlaying(false);
    setPanTrigger((n) => n + 1);
  };

  const handleJoystick = (north: number, east: number) => {
    const moved = nudgeCoordinatesMeters(pin.lat, pin.lng, north * stepMeters, east * stepMeters);
    setPin((prev) => ({ ...prev, lat: moved.lat, lng: moved.lng, label: 'Joystick Step' }));
    setPlaying(false);
    setPanTrigger((n) => n + 1);
  };

  const handleRouteResolved = useCallback((path: google.maps.LatLngLiteral[]) => {
    setRoutePath(path);
    setRouteStep(0);
  }, []);

  const cycleMapType = () => {
    const order: ('roadmap' | 'satellite' | 'hybrid' | 'terrain')[] = [
      'roadmap',
      'satellite',
      'hybrid',
      'terrain',
    ];
    setMapType(order[(order.indexOf(mapType) + 1) % order.length]);
  };

  const gcjPreview = convertCoords(pin.lat, pin.lng, 'WGS84', 'GCJ02');
  const bdPreview = convertCoords(pin.lat, pin.lng, 'WGS84', 'BD09');

  const togglePkg = (id: string) => {
    setSelectedPkgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const targetChoices = packages.filter((p) =>
    [
      'dml.epresensi.sleman',
      'com.google.android.gms',
      'com.google.android.apps.maps',
      'com.cheq.retail',
      'com.supercell.brawlstars',
      'com.whatsapp',
    ].includes(p.packageName)
  );

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setPlaying(false);
        onClose();
      }}
      title="SetLoc · Google Maps Spoofer"
      subtitle="Click the live Google Map for real WGS-84 coordinates, search places, simulate real routes, or step with the AnyDoor joystick."
      maxWidthClass="md:max-w-[740px]"
      footer={
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              const next = !gpsSpoofingActive;
              onToggleGpsSpoofing(next);
              if (next) {
                onApplyLocation(pin.lat, pin.lng, pin.label, selectedPkgIds, {
                  altitude,
                  accuracy,
                  coordSystem: portalEnv.coordSystem,
                  driftRadiusMeters: driftRadius,
                });
              }
            }}
            className={`h-11 w-full rounded-2xl text-[14px] font-bold text-white transition-colors ${
              gpsSpoofingActive
                ? 'bg-[#b91c1c] hover:bg-[#991b1b]'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {gpsSpoofingActive ? 'Stop GPS spoofing' : 'Turn on GPS spoofing'}
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyLocation(pin.lat, pin.lng, pin.label, selectedPkgIds, {
                altitude,
                accuracy,
                coordSystem: portalEnv.coordSystem,
                driftRadiusMeters: driftRadius,
              });
              setPlaying(false);
              onClose();
            }}
            className="h-10 w-full rounded-2xl text-[12.5px] font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Apply Coordinates to {selectedPkgIds.length} App{selectedPkgIds.length === 1 ? '' : 's'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Profile for GPS Header Card */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Profile for GPS
              </div>
              <div className="truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile
                  ? `${activeProfile.countryFlag} ${activeProfile.name}`
                  : 'All targeted apps (global)'}
              </div>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${
              gpsSpoofingActive
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                gpsSpoofingActive ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            {gpsSpoofingActive ? 'Live' : 'Standby'}
          </span>
        </div>

        {/* 2-Tab Bar: Google Map vs Portal/AnyDoor Signals */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              activeTab === 'map'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Google Map
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('signals')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              activeTab === 'signals'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Signals &amp; Env ({portalEnv.satelliteCount} sats)
          </button>
        </div>

        {activeTab === 'map' ? (
          <>
        {/* Live Google Map Viewport */}
        <div className="relative h-[320px] w-full overflow-hidden rounded-[22px] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'routes']} language="en" region="US">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={MAP_ATTRIBUTION_IDS}
                defaultCenter={{ lat: pin.lat, lng: pin.lng }}
                defaultZoom={14}
                mapTypeId={mapType}
                colorScheme={isDarkTheme ? ColorScheme.DARK : ColorScheme.LIGHT}
                gestureHandling="greedy"
                disableDefaultUI
                className="h-full w-full"
                onClick={(e) => {
                  const ll = e.detail.latLng;
                  if (!ll) return;
                  setPin({
                    lat: Number(ll.lat.toFixed(6)),
                    lng: Number(ll.lng.toFixed(6)),
                    label: 'Dropped Google Map Pin',
                  });
                  setPlaying(false);
                }}
              >
                <AdvancedMarker position={{ lat: pin.lat, lng: pin.lng }} title={pin.label} />
                <PlacesSearchBar
                  onSelectPlace={(lat, lng, label) => {
                    setPin({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), label });
                    setPlaying(false);
                  }}
                  onPasteCoords={(lat, lng) => {
                    const wgs = convertCoords(lat, lng, inputCoordSystem, 'WGS84');
                    setPin({
                      lat: Number(wgs.lat.toFixed(6)),
                      lng: Number(wgs.lng.toFixed(6)),
                      label: 'Pasted Coordinates',
                    });
                    setPlaying(false);
                  }}
                />
                <RoutePolylineController
                  origin={routeOrigin}
                  destination={routeDest}
                  travelMode={travelMode}
                  onPathResolved={handleRouteResolved}
                />
                <PanToCenterHelper
                  center={{ lat: pin.lat, lng: pin.lng }}
                  trigger={panTrigger}
                  zoomDelta={zoomDelta}
                />
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <MapPin className="h-8 w-8 text-teal-500" />
              <div className="mt-2 text-[14px] font-semibold text-[var(--text-primary)]">
                Google Maps API key not configured
              </div>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Paste or edit exact WGS-84, GCJ-02, or BD-09 coordinates below.
              </p>
            </div>
          )}

        </div>

        {/* Map Action Toolbar (kept outside map canvas so Google attribution stays unobstructed) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause route simulation' : 'Play route simulation'}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-teal-600 px-3 text-[12px] font-semibold text-white transition-transform active:scale-95"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => setZoomDelta((z) => ({ seq: z.seq + 1, delta: 1 }))}
              aria-label="Zoom in"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-transform active:scale-95"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoomDelta((z) => ({ seq: z.seq + 1, delta: -1 }))}
              aria-label="Zoom out"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-transform active:scale-95"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPanTrigger((n) => n + 1)}
              aria-label="Center on pin"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-transform active:scale-95"
            >
              <Crosshair className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </button>
            <button
              type="button"
              onClick={() =>
                onAddSavedPin({
                  id: `pin-${Date.now()}`,
                  label: pin.label,
                  lat: pin.lat,
                  lng: pin.lng,
                })
              }
              aria-label="Save current pin"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-transform active:scale-95"
            >
              <Bookmark className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleMapType}
              aria-label="Cycle map layer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px] font-bold uppercase text-[var(--text-primary)] transition-transform active:scale-95"
            >
              <Layers className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{mapType}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAdvancedLoc((v) => !v)}
              aria-label="Toggle location settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!showAdvancedLoc && <div className="sr-only">Advanced location controls hidden</div>}

        {/* Active Coordinate Paste + WGS84 / GCJ02 / BD09 Auto-Conversion */}
        <div className="rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
              <MapPin className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <span className="truncate">{pin.label}</span>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
              WGS-84: {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={inputCoordSystem}
              onChange={(e) => setInputCoordSystem(e.target.value as CoordSystem)}
              aria-label="Input coordinate system"
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)]"
            >
              <option value="WGS84">WGS-84 (GPS)</option>
              <option value="GCJ02">GCJ-02 (Mars)</option>
              <option value="BD09">BD-09 (Baidu)</option>
            </select>
            <div className="flex flex-1 items-center gap-2">
              <input
                type="text"
                value={coordInput}
                onChange={(e) => setCoordInput(e.target.value)}
                placeholder="lat, lng"
                aria-label="Direct coordinates input"
                className="font-mono-tech h-9 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={handleApplyPastedCoords}
                className="h-9 shrink-0 rounded-xl bg-teal-600 px-3.5 text-[12px] font-semibold text-white"
              >
                Jump
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tech text-[var(--text-secondary)]">
            <div className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">
              GCJ-02: {gcjPreview.lat.toFixed(5)}, {gcjPreview.lng.toFixed(5)}
            </div>
            <div className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">
              BD-09: {bdPreview.lat.toFixed(5)}, {bdPreview.lng.toFixed(5)}
            </div>
          </div>
        </div>

        {/* AnyDoor Joystick + Simulation Sliders */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                Live Joystick (AnyDoor)
              </span>
              <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                {stepMeters}m / step
              </span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleJoystick(0, -1)}
                aria-label="Move West"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleJoystick(1, 0)}
                  aria-label="Move North"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm active:scale-95"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleJoystick(-1, 0)}
                  aria-label="Move South"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm active:scale-95"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleJoystick(0, 1)}
                aria-label="Move East"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm active:scale-95"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <input
              type="range"
              min={5}
              max={200}
              step={5}
              value={stepMeters}
              onChange={(e) => setStepMeters(Number(e.target.value))}
              aria-label="Joystick step meters"
              className="mt-2.5 w-full accent-teal-500"
            />
          </div>

          <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-[12px]">
            <label className="block">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Route Speed</span>
                <span className="font-mono-tech font-semibold text-[var(--text-primary)]">{speedKmh} km/h</span>
              </div>
              <input
                type="range"
                min={5}
                max={80}
                value={speedKmh}
                onChange={(e) => setSpeedKmh(Number(e.target.value))}
                className="mt-1 w-full accent-teal-500"
              />
            </label>
            <label className="block">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Random Drift Radius</span>
                <span className="font-mono-tech font-semibold text-[var(--text-primary)]">{driftRadius} m</span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={driftRadius}
                onChange={(e) => setDriftRadius(Number(e.target.value))}
                className="mt-1 w-full accent-teal-500"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <label className="block">
                <span className="text-[11px] text-[var(--text-secondary)]">Altitude (m)</span>
                <input
                  type="number"
                  value={altitude}
                  onChange={(e) => setAltitude(Number(e.target.value))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--text-secondary)]">Accuracy (m)</span>
                <input
                  type="number"
                  step={0.5}
                  value={accuracy}
                  onChange={(e) => setAccuracy(Number(e.target.value))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Saved Routes & Travel Mode */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Saved routes (Google Routes API)</span>
            <div className="flex gap-1">
              {(['DRIVING', 'WALKING', 'BICYCLING'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTravelMode(mode)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                    travelMode === mode
                      ? 'bg-teal-600 text-white'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {routes.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setActiveRouteId(r.id);
                  setRouteStep(0);
                  if (r.travelMode) setTravelMode(r.travelMode);
                  setSpeedKmh(r.speedKmh);
                  if (r.points[0]) {
                    setPin({
                      lat: r.points[0].lat,
                      lng: r.points[0].lng,
                      label: r.points[0].label ?? r.name,
                    });
                    setPanTrigger((n) => n + 1);
                  }
                }}
                className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  activeRouteId === r.id
                    ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {r.name} · {r.speedKmh} km/h
              </button>
            ))}
          </div>
        </div>

        {/* Saved Favorite Pins */}
        {savedPins.length > 0 && (
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">Saved pins</div>
            <div className="flex flex-wrap gap-1.5">
              {savedPins.map((sp) => (
                <div
                  key={sp.id}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pl-2.5 pr-1 py-1 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPin({ lat: sp.lat, lng: sp.lng, label: sp.label });
                      setPanTrigger((n) => n + 1);
                    }}
                    className="font-medium text-[var(--text-primary)]"
                  >
                    {sp.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedPin(sp.id)}
                    aria-label={`Delete pin ${sp.label}`}
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Target Apps */}
        <div>
          <div className="mb-2 text-[12px] font-semibold text-[var(--text-secondary)]">Target apps</div>
          <div className="flex flex-wrap gap-2">
            {targetChoices.map((pkg) => {
              const checked = selectedPkgIds.includes(pkg.id);
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => togglePkg(pkg.id)}
                  className={`rounded-xl border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {pkg.displayName}
                </button>
              );
            })}
          </div>
        </div>
          </>
        ) : (
          <div className="space-y-4">
            {/* Environment Spoofing Quick Toggles (Cells / Wi-Fi / Bluetooth) */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdatePortalEnv(
                    { cellSpoofEnabled: !portalEnv.cellSpoofEnabled },
                    `Cells spoofing -> ${!portalEnv.cellSpoofEnabled ? 'ON' : 'OFF'}`
                  )
                }
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-[12px] font-bold transition-all ${
                  portalEnv.cellSpoofEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" />
                <span>Cells {portalEnv.cellSpoofEnabled ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(portalEnv.wifiSpoofEnabled ?? true);
                  onUpdatePortalEnv(
                    { wifiSpoofEnabled: next },
                    `Wi-Fi spoofing -> ${next ? 'ON' : 'OFF'}`
                  );
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-[12px] font-bold transition-all ${
                  (portalEnv.wifiSpoofEnabled ?? true)
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Wifi className="h-3.5 w-3.5 shrink-0" />
                <span>Wi-Fi {(portalEnv.wifiSpoofEnabled ?? true) ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(portalEnv.bluetoothSpoofEnabled ?? false);
                  onUpdatePortalEnv(
                    { bluetoothSpoofEnabled: next },
                    `Bluetooth spoofing -> ${next ? 'ON' : 'OFF'}`
                  );
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-[12px] font-bold transition-all ${
                  (portalEnv.bluetoothSpoofEnabled ?? false)
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Bluetooth className="h-3.5 w-3.5 shrink-0" />
                <span>Bluetooth {(portalEnv.bluetoothSpoofEnabled ?? false) ? 'On' : 'Off'}</span>
              </button>
            </div>

            {/* System & Leak Protection Scope */}
            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
              {([
                ['systemServerScope', 'system_server Scope', 'Global LocationManagerService interception'],
                ['phoneProcessScope', 'com.android.phone Scope', 'Block cell tower leaks system-wide'],
                ['stripMockProviderFlag', 'Strip isFromMockProvider', 'Report mock locations as hardware GPS'],
                ['persistentIndoorPush', 'Persistent Indoor Output', 'Push stable coordinates without sky view'],
                ['blockConnectedBssid', 'Block Connected Wi-Fi BSSID', 'Prevent SDK reverse-geocoding'],
                ['blockWifiScans', 'Block Nearby Wi-Fi Scans', 'Hide real surrounding routers'],
                ['blockCellLeaks', 'Block Cell Tower Identity', 'Prevent MCC/MNC/CID exposure'],
                ['blockRawGnss', 'Block Raw GNSS Feeds', 'Mask unspoofed satellite measurements'],
              ] as const).map(([key, label, desc]) => (
                <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{desc}</div>
                  </div>
                  <ToggleSwitch
                    label={label}
                    checked={portalEnv[key]}
                    onChange={(next) => onUpdatePortalEnv({ [key]: next })}
                  />
                </div>
              ))}
            </div>

            {/* GNSS / NMEA Constellations */}
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[var(--text-primary)]">GNSS / NMEA Constellations</span>
                <ToggleSwitch
                  label="GNSS spoofing"
                  checked={portalEnv.gnssSpoofEnabled}
                  onChange={(next) => onUpdatePortalEnv({ gnssSpoofEnabled: next })}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {([
                  ['gps', 'GPS'],
                  ['glonass', 'GLONASS'],
                  ['galileo', 'Galileo'],
                  ['beidou', 'BeiDou'],
                ] as const).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      onUpdatePortalEnv({
                        constellations: { ...portalEnv.constellations, [k]: !portalEnv.constellations[k] },
                      })
                    }
                    className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
                      portalEnv.constellations[k]
                        ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Satellites</span>
                    <span className="font-mono-tech font-semibold">{portalEnv.satelliteCount}</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={32}
                    value={portalEnv.satelliteCount}
                    onChange={(e) => onUpdatePortalEnv({ satelliteCount: Number(e.target.value) })}
                    className="mt-1 w-full accent-teal-500"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Avg SNR</span>
                    <span className="font-mono-tech font-semibold">{portalEnv.avgSnrDbHz} dB-Hz</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={50}
                    value={portalEnv.avgSnrDbHz}
                    onChange={(e) => onUpdatePortalEnv({ avgSnrDbHz: Number(e.target.value) })}
                    className="mt-1 w-full accent-teal-500"
                  />
                </label>
              </div>
            </div>

            {/* Cell Tower / Base Station */}
            <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[var(--text-primary)]">Cell Tower / Base Station</span>
                <ToggleSwitch
                  label="Cell tower spoof"
                  checked={portalEnv.cellSpoofEnabled}
                  onChange={(next) => onUpdatePortalEnv({ cellSpoofEnabled: next })}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  ['mcc', 'MCC'],
                  ['mnc', 'MNC'],
                  ['lac', 'LAC'],
                  ['cid', 'CID'],
                  ['pci', 'PCI'],
                  ['signalDbm', 'RSSI dBm'],
                ] as const).map(([field, label]) => (
                  <label key={field} className="block text-[11px] text-[var(--text-secondary)]">
                    {label}
                    <input
                      type="number"
                      value={portalEnv[field]}
                      onChange={(e) => onUpdatePortalEnv({ [field]: Number(e.target.value) })}
                      className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-primary)]"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Fake Wi-Fi AP Scans */}
            <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">Fake Nearby Wi-Fi Access Points</div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={apSsid}
                  onChange={(e) => setApSsid(e.target.value)}
                  placeholder="SSID"
                  className="h-9 min-w-[110px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
                />
                <input
                  type="text"
                  value={apBssid}
                  onChange={(e) => setApBssid(e.target.value)}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="font-mono-tech h-9 min-w-[140px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!apSsid.trim()) return;
                    onUpdatePortalEnv({
                      fakeWifiAps: [
                        ...portalEnv.fakeWifiAps,
                        {
                          id: `ap-${Date.now()}`,
                          ssid: apSsid.trim(),
                          bssid: apBssid.trim() || '02:8F:A1:C2:3D:4E',
                          rssiDbm: -64,
                          frequencyMhz: 5180,
                        },
                      ],
                    });
                    setApSsid('');
                    setApBssid('');
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-teal-600 px-3 text-[12px] font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="space-y-1.5">
                {portalEnv.fakeWifiAps.map((ap) => (
                  <div key={ap.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">{ap.ssid}</span>
                      <span className="font-mono-tech ml-2 text-[var(--text-secondary)]">
                        {ap.bssid} · {ap.rssiDbm} dBm · {ap.frequencyMhz} MHz
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePortalEnv({
                          fakeWifiAps: portalEnv.fakeWifiAps.filter((x) => x.id !== ap.id),
                        })
                      }
                      className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                      aria-label={`Remove AP ${ap.ssid}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
