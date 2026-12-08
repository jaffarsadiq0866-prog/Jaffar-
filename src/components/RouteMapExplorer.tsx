import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Clock,
  Coffee,
  Compass,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  Play,
  Route as RouteIcon,
  Search,
  Star,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {INDIAN_ROUTES, type IndianRoute} from '../game/gameData';
import {notifyIfQuotaError, useAutocompleteSuggestions} from '../hooks/useAutocompleteSuggestions';

interface RouteMapExplorerProps {
  selectedRoute: IndianRoute;
  onSelectRoute: (routeId: IndianRoute['id']) => void;
  onStartRide: () => void;
  hi: boolean;
}

interface ComputedRouteInfo {
  distanceMeters: number;
  durationMillis: number;
  description: string;
  originLatLng: google.maps.LatLngLiteral | null;
  destinationLatLng: google.maps.LatLngLiteral | null;
  midpointLatLng: google.maps.LatLngLiteral | null;
  originLabel: string;
  destinationLabel: string;
}

interface PitStopPlace {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  rating: number | null;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

const INDIA_DEFAULT_CENTER: google.maps.LatLngLiteral = {lat: 22.5, lng: 79.0};
const AUTOCOMPLETE_OPTIONS: Partial<google.maps.places.AutocompleteRequest> = {
  includedRegionCodes: ['in'],
};

function formatDuration(durationMillis: number, hi: boolean): string {
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return hi ? `${totalMinutes} मिनट` : `${totalMinutes} min`;
  }
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return hi ? `${hrs} घंटे` : `${hrs} hr`;
  return hi ? `${hrs} घं ${mins} मि` : `${hrs} hr ${mins} min`;
}

function toLatLngLiteral(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitude | null | undefined,
): google.maps.LatLngLiteral | null {
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : loc.lat;
  const lng = typeof loc.lng === 'function' ? loc.lng() : loc.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return {lat, lng};
  }
  return null;
}

export function RouteMapExplorer({
  selectedRoute,
  onSelectRoute,
  onStartRide,
  hi,
}: RouteMapExplorerProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

  if (!apiKey) {
    return (
      <div className="rounded-xl border border-[#2D3648] bg-[#171C26] p-8 text-center flex flex-col items-center gap-3">
        <Compass className="w-8 h-8 text-[#F97316]" />
        <h2 className="text-lg font-bold text-[#F8FAFC]">
          {hi ? 'गूगल मैप्स रूट एक्सप्लोरर उपलब्ध नहीं है' : 'Google Maps Route Explorer Unavailable'}
        </h2>
        <p className="text-sm text-[#94A3B8] max-w-md">
          {hi
            ? 'रियल-वर्ल्ड रूट प्रीव्यू देखने के लिए VITE_GOOGLE_MAPS_API_KEY कॉन्फ़िगर करें। आप अभी भी सभी 4 मार्गों पर गेम खेल सकते हैं।'
            : 'Configure VITE_GOOGLE_MAPS_API_KEY to preview real-world Indian highway corridors. You can still play all 4 routes right now.'}
        </p>
        <button
          onClick={onStartRide}
          className="mt-2 px-5 py-2.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] font-bold text-xs flex items-center gap-1.5 cursor-pointer">
          <Play className="w-3.5 h-3.5 fill-current" />
          {hi ? 'राइड शुरू करें' : 'Start Ride'}
        </button>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['routes', 'places', 'marker']}
      language={hi ? 'hi' : 'en'}
      region="IN">
      <RouteMapWorkspace
        selectedRoute={selectedRoute}
        onSelectRoute={onSelectRoute}
        onStartRide={onStartRide}
        hi={hi}
      />
    </APIProvider>
  );
}

function RouteMapWorkspace({
  selectedRoute,
  onSelectRoute,
  onStartRide,
  hi,
}: RouteMapExplorerProps) {
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [mode, setMode] = useState<'PRESET' | 'CUSTOM'>('PRESET');
  const [customOriginQuery, setCustomOriginQuery] = useState('');
  const [customDestQuery, setCustomDestQuery] = useState('');
  const [committedCustomOrigin, setCommittedCustomOrigin] = useState<string | google.maps.LatLngLiteral | null>(null);
  const [committedCustomDest, setCommittedCustomDest] = useState<string | google.maps.LatLngLiteral | null>(null);
  const [committedCustomOriginLabel, setCommittedCustomOriginLabel] = useState('');
  const [committedCustomDestLabel, setCommittedCustomDestLabel] = useState('');

  const [routeInfo, setRouteInfo] = useState<ComputedRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [pitStops, setPitStops] = useState<PitStopPlace[]>([]);
  const [pitStopsLoading, setPitStopsLoading] = useState(false);
  const [pitStopsError, setPitStopsError] = useState<string | null>(null);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);

  const activeOrigin: string | google.maps.LatLngLiteral =
    mode === 'CUSTOM' && committedCustomOrigin ? committedCustomOrigin : selectedRoute.originQuery;
  const activeDestination: string | google.maps.LatLngLiteral =
    mode === 'CUSTOM' && committedCustomDest ? committedCustomDest : selectedRoute.destinationQuery;
  const activeOriginLabel =
    mode === 'CUSTOM' && committedCustomOriginLabel
      ? committedCustomOriginLabel
      : selectedRoute.originQuery;
  const activeDestLabel =
    mode === 'CUSTOM' && committedCustomDestLabel
      ? committedCustomDestLabel
      : selectedRoute.destinationQuery;

  const handleSelectPreset = (routeId: IndianRoute['id']) => {
    setMode('PRESET');
    setPitStops([]);
    setPitStopsError(null);
    setActiveMarkerId(null);
    onSelectRoute(routeId);
  };

  const handleFindPitStops = useCallback(async () => {
    if (!placesLib || !routeInfo?.midpointLatLng) return;
    setPitStopsLoading(true);
    setPitStopsError(null);
    setActiveMarkerId(null);

    try {
      const {places} = await placesLib.Place.searchByText({
        textQuery: 'chai cafe or petrol pump',
        locationBias: routeInfo.midpointLatLng,
        maxResultCount: 5,
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating'],
      });

      const mapped: PitStopPlace[] = (places ?? [])
        .map((p) => {
          const loc = toLatLngLiteral(p.location);
          if (!loc) return null;
          return {
            id: p.id || `${loc.lat},${loc.lng}`,
            name: p.displayName ?? (hi ? 'हाईवे स्टॉप' : 'Highway Pit Stop'),
            address: p.formattedAddress ?? '',
            location: loc,
            rating: typeof p.rating === 'number' ? p.rating : null,
          };
        })
        .filter((x): x is PitStopPlace => x !== null);

      setPitStops(mapped);
      if (mapped.length === 0) {
        setPitStopsError(
          hi ? 'इस मार्ग के पास कोई स्टॉप नहीं मिला।' : 'No nearby pit stops found along this route.',
        );
      }
    } catch (err: unknown) {
      notifyIfQuotaError(err);
      console.error('Pit stop search failed:', err);
      setPitStopsError(
        hi
          ? 'पिट स्टॉप लोड करने में समस्या हुई।'
          : 'Unable to load pit stops. Please try again later.',
      );
    } finally {
      setPitStopsLoading(false);
    }
  }, [hi, placesLib, routeInfo?.midpointLatLng]);

  const handleCustomRouteSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const o = customOriginQuery.trim();
    const d = customDestQuery.trim();
    if (!o || !d) return;
    setMode('CUSTOM');
    setCommittedCustomOrigin(o);
    setCommittedCustomDest(d);
    setCommittedCustomOriginLabel(o);
    setCommittedCustomDestLabel(d);
    setPitStops([]);
    setPitStopsError(null);
    setActiveMarkerId(null);
  };

  const hasApiFailure =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Sidebar: Iconic Corridors & Custom Route Search */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        <div className="rounded-xl bg-[#171C26] border border-[#2D3648] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              {hi ? 'भारत राइड कॉरिडोर' : 'Bharat Ride Corridors'}
            </span>
            <span className="text-[11px] text-[#F97316] font-semibold">
              {hi ? 'रियल हाईवे मैप' : 'Real Highway Map'}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {INDIAN_ROUTES.map((route) => {
              const active = mode === 'PRESET' && route.id === selectedRoute.id;
              return (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => handleSelectPreset(route.id)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#212836] border-[#F97316] text-[#F8FAFC]'
                      : 'bg-[#0E1117]/60 border-[#2D3648] text-[#CBD5E1] hover:border-[#475569]'
                  }`}>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {hi ? route.nameHi : route.nameEn}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] truncate">
                      {hi ? route.regionHi : route.regionEn}
                    </div>
                  </div>
                  <RouteIcon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#F97316]' : 'text-[#64748B]'}`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom India Ride Planner using Places Autocomplete (New) */}
        <form
          onSubmit={handleCustomRouteSearch}
          className="rounded-xl bg-[#171C26] border border-[#2D3648] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              {hi ? 'कस्टम मार्ग खोजें' : 'Plan Custom India Ride'}
            </span>
            {mode === 'CUSTOM' && (
              <button
                type="button"
                onClick={() => handleSelectPreset(selectedRoute.id)}
                className="text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer">
                {hi ? 'गेम रूट पर लौटें' : 'Back to Game Route'}
              </button>
            )}
          </div>

          <PlaceSearchInput
            label={hi ? 'प्रस्थान (Origin)' : 'Start Location'}
            placeholder={hi ? 'जैसे: पुणे, मुंबई...' : 'e.g. Pune, Maharashtra'}
            value={customOriginQuery}
            onChange={setCustomOriginQuery}
            onSelectLocation={(label, loc) => {
              setCustomOriginQuery(label);
              setCommittedCustomOriginLabel(label);
              setCommittedCustomOrigin(loc);
              setMode('CUSTOM');
              setPitStops([]);
            }}
            hi={hi}
          />

          <PlaceSearchInput
            label={hi ? 'गंतव्य (Destination)' : 'Destination'}
            placeholder={hi ? 'जैसे: लोनावाला, गोवा...' : 'e.g. Lonavala, Maharashtra'}
            value={customDestQuery}
            onChange={setCustomDestQuery}
            onSelectLocation={(label, loc) => {
              setCustomDestQuery(label);
              setCommittedCustomDestLabel(label);
              setCommittedCustomDest(loc);
              setMode('CUSTOM');
              setPitStops([]);
            }}
            hi={hi}
          />

          <button
            type="submit"
            disabled={!customOriginQuery.trim() || !customDestQuery.trim()}
            className="w-full py-2.5 rounded-lg bg-[#212836] hover:bg-[#2D3648] disabled:opacity-50 text-[#F8FAFC] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
            <Search className="w-3.5 h-3.5 text-[#38BDF8]" />
            {hi ? 'रियल मार्ग देखें' : 'Preview Route on Map'}
          </button>
        </form>

        {/* Live Route Metrics Card */}
        <div className="rounded-xl bg-[#171C26] border border-[#2D3648] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              {hi ? 'मार्ग विवरण' : 'Live Corridor Stats'}
            </span>
            {routeLoading && <Loader2 className="w-4 h-4 text-[#F97316] animate-spin" />}
          </div>

          {routeError ? (
            <p className="text-xs text-[#EF4444]">{routeError}</p>
          ) : routeInfo ? (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#0E1117] border border-[#2D3648] p-2.5">
                  <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                    <Navigation className="w-3 h-3 text-[#F97316]" />
                    {hi ? 'दूरी' : 'Distance'}
                  </div>
                  <div className="text-base font-extrabold font-mono-tabular text-[#F8FAFC] mt-0.5">
                    {(routeInfo.distanceMeters / 1000).toFixed(1)} km
                  </div>
                </div>
                <div className="rounded-lg bg-[#0E1117] border border-[#2D3648] p-2.5">
                  <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#38BDF8]" />
                    {hi ? 'अनुमानित समय' : 'Est. Ride'}
                  </div>
                  <div className="text-base font-extrabold font-mono-tabular text-[#F8FAFC] mt-0.5">
                    {formatDuration(routeInfo.durationMillis, hi)}
                  </div>
                </div>
              </div>

              {routeInfo.description && (
                <p className="text-xs text-[#CBD5E1]">
                  {hi ? 'मुख्य मार्ग:' : 'Via:'}{' '}
                  <span className="font-semibold text-[#F8FAFC]">{routeInfo.description}</span>
                </p>
              )}

              <button
                type="button"
                onClick={handleFindPitStops}
                disabled={pitStopsLoading || !routeInfo.midpointLatLng}
                className="w-full py-2 rounded-lg border border-[#2D3648] hover:border-[#FBBF24] bg-[#0E1117]/60 text-xs font-semibold text-[#FBBF24] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50">
                {pitStopsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Coffee className="w-3.5 h-3.5" />
                )}
                {hi ? 'चाय व फ्यूल स्टॉप खोजें' : 'Find Chai & Fuel Stops'}
              </button>

              {pitStopsError && <p className="text-xs text-[#94A3B8]">{pitStopsError}</p>}
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              {hi ? 'रूट डेटा लोड हो रहा है...' : 'Calculating live highway corridor...'}
            </p>
          )}
        </div>
      </div>

      {/* Right Interactive Google Map Panel */}
      <div className="lg:col-span-8 flex flex-col gap-3">
        <div className="relative w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-[#2D3648] bg-[#171C26]">
          {hasApiFailure ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
              <MapPin className="w-8 h-8 text-[#EF4444]" />
              <p className="text-sm font-semibold text-[#F8FAFC]">
                {hi ? 'मैप लोड करने में त्रुटि' : 'Unable to load interactive map'}
              </p>
              <p className="text-xs text-[#94A3B8] max-w-sm">
                {hi
                  ? 'कृपया अपना नेटवर्क या Google Maps API कोटा जाँचें।'
                  : 'Please check your network connection or API key quota.'}
              </p>
            </div>
          ) : (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={INDIA_DEFAULT_CENTER}
              defaultZoom={5}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{width: '100%', height: '100%'}}>
              <RouteCorridorLayer
                origin={activeOrigin}
                destination={activeDestination}
                originLabel={activeOriginLabel}
                destinationLabel={activeDestLabel}
                onRouteComputed={setRouteInfo}
                onLoadingChange={setRouteLoading}
                onErrorChange={setRouteError}
              />

              {routeInfo?.originLatLng && (
                <RouteMarkerWithInfo
                  id="origin"
                  position={routeInfo.originLatLng}
                  title={hi ? 'प्रस्थान बिंदु' : 'Start Point'}
                  subtitle={routeInfo.originLabel}
                  pinBackground="#10B981"
                  pinBorder="#065F46"
                  pinGlyphColor="#FFFFFF"
                  glyphText="S"
                  isOpen={activeMarkerId === 'origin'}
                  onOpen={() => setActiveMarkerId('origin')}
                  onClose={() => setActiveMarkerId(null)}
                />
              )}

              {routeInfo?.destinationLatLng && (
                <RouteMarkerWithInfo
                  id="destination"
                  position={routeInfo.destinationLatLng}
                  title={hi ? 'गंतव्य' : 'Destination'}
                  subtitle={routeInfo.destinationLabel}
                  pinBackground="#F97316"
                  pinBorder="#9A3412"
                  pinGlyphColor="#FFFFFF"
                  glyphText="D"
                  isOpen={activeMarkerId === 'destination'}
                  onOpen={() => setActiveMarkerId('destination')}
                  onClose={() => setActiveMarkerId(null)}
                />
              )}

              {pitStops.map((stop) => (
                <RouteMarkerWithInfo
                  key={stop.id}
                  id={`stop-${stop.id}`}
                  position={stop.location}
                  title={stop.name}
                  subtitle={stop.address}
                  rating={stop.rating}
                  pinBackground="#FBBF24"
                  pinBorder="#92400E"
                  pinGlyphColor="#0E1117"
                  glyphText="★"
                  isOpen={activeMarkerId === `stop-${stop.id}`}
                  onOpen={() => setActiveMarkerId(`stop-${stop.id}`)}
                  onClose={() => setActiveMarkerId(null)}
                />
              ))}
            </GoogleMap>
          )}
        </div>

        {/* Bottom Map Action Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#171C26] border border-[#2D3648]">
          <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
            <Flag className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>
              {mode === 'PRESET'
                ? hi
                  ? `चयनित गेम मार्ग: ${selectedRoute.nameHi}`
                  : `Selected Game Corridor: ${selectedRoute.nameEn}`
                : hi
                  ? `कस्टम प्रीव्यू: ${activeOriginLabel} → ${activeDestLabel}`
                  : `Custom Preview: ${activeOriginLabel} → ${activeDestLabel}`}
            </span>
          </div>
          <button
            type="button"
            onClick={onStartRide}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer">
            <Play className="w-3.5 h-3.5 fill-current" />
            {hi ? `${selectedRoute.nameHi} पर रेस करें` : `Race ${selectedRoute.nameEn}`}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PlaceSearchInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  onSelectLocation: (label: string, loc: google.maps.LatLngLiteral) => void;
  hi: boolean;
}

function PlaceSearchInput({
  label,
  placeholder,
  value,
  onChange,
  onSelectLocation,
  hi,
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const [focused, setFocused] = useState(false);
  const {suggestions, error, retry, resetSession} = useAutocompleteSuggestions(
    value,
    AUTOCOMPLETE_OPTIONS,
  );

  const handlePickSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const predText = suggestion.placePrediction.text.text;
      const place = suggestion.placePrediction.toPlace();
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = toLatLngLiteral(place.location);
        const labelText = place.displayName || predText;
        resetSession();
        setFocused(false);
        if (loc) {
          onSelectLocation(labelText, loc);
        } else {
          onChange(labelText);
        }
      } catch (err: unknown) {
        notifyIfQuotaError(err);
        console.error('Place detail fetch halted:', err);
      }
    },
    [onChange, onSelectLocation, placesLib, resetSession],
  );

  return (
    <div className="relative flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-[#94A3B8]">{label}</label>
      <input
        type="text"
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          window.setTimeout(() => setFocused(false), 180);
        }}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-lg bg-[#0E1117] border border-[#2D3648] focus:border-[#F97316] outline-none text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
      />
      {error && (
        <div className="text-[11px] text-[#EF4444] flex items-center justify-between">
          <span>{hi ? 'खोज विफल रही' : 'Search failed'}</span>
          <button
            type="button"
            onClick={retry}
            className="underline text-[#38BDF8] cursor-pointer">
            {hi ? 'पुनः प्रयास' : 'Retry'}
          </button>
        </div>
      )}
      {focused && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-[#171C26] border border-[#2D3648] shadow-xl max-h-48 overflow-y-auto divide-y divide-[#2D3648]">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void handlePickSuggestion(s);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-[#F8FAFC] hover:bg-[#212836] transition-colors cursor-pointer">
                  {pred.text.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function serializeEndpoint(ep: string | google.maps.LatLngLiteral): string {
  if (typeof ep === 'string') return ep.trim();
  return `${ep.lat},${ep.lng}`;
}

interface RouteCorridorLayerProps {
  origin: string | google.maps.LatLngLiteral;
  destination: string | google.maps.LatLngLiteral;
  originLabel: string;
  destinationLabel: string;
  onRouteComputed: (info: ComputedRouteInfo | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onErrorChange: (error: string | null) => void;
}

function RouteCorridorLayer({
  origin,
  destination,
  originLabel,
  destinationLabel,
  onRouteComputed,
  onLoadingChange,
  onErrorChange,
}: RouteCorridorLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{key: string; promise: ComputeRoutesPromise} | null>(null);
  const cacheRef = useRef<
    Record<
      string,
      {
        route: google.maps.routes.Route;
        info: ComputedRouteInfo;
      }
    >
  >({});

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const originLabelRef = useRef(originLabel);
  const destinationLabelRef = useRef(destinationLabel);
  const onRouteComputedRef = useRef(onRouteComputed);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onErrorChangeRef = useRef(onErrorChange);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    originLabelRef.current = originLabel;
    destinationLabelRef.current = destinationLabel;
    onRouteComputedRef.current = onRouteComputed;
    onLoadingChangeRef.current = onLoadingChange;
    onErrorChangeRef.current = onErrorChange;
  });

  const originKey = serializeEndpoint(origin);
  const destinationKey = serializeEndpoint(destination);

  useEffect(() => {
    if (!originKey || !destinationKey || !routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:DRIVING`;

    const cached = cacheRef.current[requestKey];
    if (cached) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      const newPolylines = cached.route.createPolylines();
      newPolylines.forEach((polyline) => {
        polyline.setOptions({
          strokeColor: '#F97316',
          strokeOpacity: 0.92,
          strokeWeight: 6,
        });
        polyline.setMap(map);
      });
      polylinesRef.current = newPolylines;
      if (cached.route.viewport) {
        map.fitBounds(cached.route.viewport, 48);
      }
      lastFetchedKeyRef.current = requestKey;
      onErrorChangeRef.current(null);
      onLoadingChangeRef.current(false);
      onRouteComputedRef.current(cached.info);
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs', 'description'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onErrorChangeRef.current(null);
    onLoadingChangeRef.current(true);

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);

        if (!routes || routes.length === 0) {
          onRouteComputedRef.current(null);
          onErrorChangeRef.current('Unable to find a route between these locations.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#F97316',
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const firstLeg = primaryRoute.legs?.[0];
        const path = primaryRoute.path ?? [];
        const originLatLng =
          toLatLngLiteral(firstLeg?.startLocation) ?? toLatLngLiteral(path[0]);
        const destinationLatLng =
          toLatLngLiteral(firstLeg?.endLocation) ??
          toLatLngLiteral(path[path.length - 1]);
        const midpointLatLng =
          path.length > 0 ? toLatLngLiteral(path[Math.floor(path.length / 2)]) : originLatLng;

        const info: ComputedRouteInfo = {
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          description: primaryRoute.description ?? '',
          originLatLng,
          destinationLatLng,
          midpointLatLng,
          originLabel: originLabelRef.current,
          destinationLabel: destinationLabelRef.current,
        };

        cacheRef.current[requestKey] = {route: primaryRoute, info};
        onRouteComputedRef.current(info);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);
        onRouteComputedRef.current(null);
        notifyIfQuotaError(err);
        console.error('Error computing routes:', err);
        onErrorChangeRef.current(
          'Unable to load route data. Please check your network or API quota.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface RouteMarkerWithInfoProps {
  id: string;
  position: google.maps.LatLngLiteral;
  title: string;
  subtitle: string;
  rating?: number | null;
  pinBackground: string;
  pinBorder: string;
  pinGlyphColor: string;
  glyphText: string;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

function RouteMarkerWithInfo({
  position,
  title,
  subtitle,
  rating,
  pinBackground,
  pinBorder,
  pinGlyphColor,
  glyphText,
  isOpen,
  onOpen,
  onClose,
}: RouteMarkerWithInfoProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker ref={markerRef} position={position} title={title} onClick={onOpen}>
        <Pin
          background={pinBackground}
          borderColor={pinBorder}
          glyphColor={pinGlyphColor}
          glyphText={glyphText}
        />
      </AdvancedMarker>
      {isOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={240}>
          <div className="text-[#0E1117] p-0.5">
            <div className="font-bold text-xs">{title}</div>
            {subtitle && <div className="text-[11px] text-[#475569] mt-0.5">{subtitle}</div>}
            {typeof rating === 'number' && (
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#B45309] mt-1">
                <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                <span>{rating.toFixed(1)}</span>
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}
