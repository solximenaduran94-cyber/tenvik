import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WHATSAPP_AGENTS } from '../types/catalog';

interface FreeZoneConfig {
  id: string;
  label: string;
  query: string;
  fillColor: string;
  strokeColor: string;
}

interface ResolvedZone {
  id: string;
  label: string;
  placeId: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  radiusMeters: number;
  fillColor: string;
  strokeColor: string;
  fetchedAt: number;
}

interface CustomPlacePin {
  label: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

export const FREE_SHIPPING_LOCALITIES: FreeZoneConfig[] = [
  {
    id: 'berazategui',
    label: 'Berazategui',
    query: 'Berazategui, Provincia de Buenos Aires, Argentina',
    fillColor: '#0088D8',
    strokeColor: '#005B99',
  },
  {
    id: 'villa-espana',
    label: 'Villa España',
    query: 'Villa España, Berazategui, Provincia de Buenos Aires, Argentina',
    fillColor: '#0284C7',
    strokeColor: '#0369A1',
  },
  {
    id: 'platanos',
    label: 'Plátanos',
    query: 'Plátanos, Berazategui, Provincia de Buenos Aires, Argentina',
    fillColor: '#0EA5E9',
    strokeColor: '#0284C7',
  },
  {
    id: 'hudson',
    label: 'Hudson',
    query: 'Guillermo Enrique Hudson, Provincia de Buenos Aires, Argentina',
    fillColor: '#0369A1',
    strokeColor: '#0B1319',
  },
  {
    id: 'ranelagh',
    label: 'Ranelagh',
    query: 'Ranelagh, Berazategui, Provincia de Buenos Aires, Argentina',
    fillColor: '#0088D8',
    strokeColor: '#005B99',
  },
  {
    id: 'barrio-maritimo',
    label: 'Barrio Marítimo',
    query: 'Barrio Marítimo, Berazategui, Provincia de Buenos Aires, Argentina',
    fillColor: '#38BDF8',
    strokeColor: '#0284C7',
  },
  {
    id: 'ezpeleta',
    label: 'Ezpeleta',
    query: 'Ezpeleta, Quilmes, Provincia de Buenos Aires, Argentina',
    fillColor: '#0284C7',
    strokeColor: '#0369A1',
  },
  {
    id: 'cruce-varela',
    label: 'Cruce Varela',
    query: 'Cruce Varela, Florencio Varela, Provincia de Buenos Aires, Argentina',
    fillColor: '#0EA5E9',
    strokeColor: '#0369A1',
  },
  {
    id: 'quilmes-centro',
    label: 'Quilmes Centro',
    query: 'Quilmes Centro, Quilmes, Provincia de Buenos Aires, Argentina',
    fillColor: '#006FB9',
    strokeColor: '#0B1319',
  },
];

const ZONES_CACHE_KEY = 'tenvik_free_zones_places_v1';
const ZONES_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (<= 30 days GMP limit)
const QUICK_OTHER_ZONES = [
  'Quilmes Oeste',
  'Florencio Varela Centro',
  'Bernal',
  'Wilde',
  'Avellaneda',
  'La Plata',
];

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /quota|over_query_limit|resource_exhausted|429/i.test(msg);
}

function loadCachedZones(): Record<string, ResolvedZone> {
  try {
    const raw = localStorage.getItem(ZONES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ResolvedZone>;
    const now = Date.now();
    const valid: Record<string, ResolvedZone> = {};
    for (const cfg of FREE_SHIPPING_LOCALITIES) {
      const item = parsed[cfg.id];
      if (
        item &&
        typeof item.fetchedAt === 'number' &&
        now - item.fetchedAt < ZONES_CACHE_TTL_MS &&
        item.location &&
        typeof item.location.lat === 'number' &&
        typeof item.location.lng === 'number'
      ) {
        valid[cfg.id] = {
          ...item,
          fillColor: cfg.fillColor,
          strokeColor: cfg.strokeColor,
        };
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function saveCachedZones(zones: Record<string, ResolvedZone>) {
  try {
    localStorage.setItem(ZONES_CACHE_KEY, JSON.stringify(zones));
  } catch {
    // Ignore storage errors
  }
}

function estimateRadiusFromViewport(
  center: google.maps.LatLng,
  viewport: google.maps.LatLngBounds | null | undefined,
  geometryLib: google.maps.GeometryLibrary | null
): number {
  if (!viewport) return 1450;
  try {
    const ne = viewport.getNorthEast();
    if (geometryLib?.spherical) {
      const dist = geometryLib.spherical.computeDistanceBetween(center, ne);
      return Math.round(Math.min(2100, Math.max(1050, dist * 0.55)));
    }
    const dLat = Math.abs(ne.lat() - center.lat()) * 111320;
    const dLng =
      Math.abs(ne.lng() - center.lng()) *
      111320 *
      Math.cos((center.lat() * Math.PI) / 180);
    const approx = Math.sqrt(dLat * dLat + dLng * dLng) * 0.55;
    return Math.round(Math.min(2100, Math.max(1050, approx)));
  } catch {
    return 1450;
  }
}

interface InnerMapProps {
  quotaExceeded: boolean;
  onSelectZoneId: (id: string | null) => void;
  selectedZoneId: string | null;
  zonesById: Record<string, ResolvedZone>;
  setZonesById: React.Dispatch<React.SetStateAction<Record<string, ResolvedZone>>>;
  customPin: CustomPlacePin | null;
  onLocateCustomPlace: (
    place: CustomPlacePin | null,
    errorMsg: string | null
  ) => void;
  customLocateRequest: { query: string; nonce: number } | null;
}

function ShippingMapInner({
  quotaExceeded,
  onSelectZoneId,
  selectedZoneId,
  zonesById,
  setZonesById,
  customPin,
  onLocateCustomPlace,
  customLocateRequest,
}: InnerMapProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const geometryLib = useMapsLibrary('geometry');
  const apiStatus = useApiLoadingStatus();

  const [isLoadingZones, setIsLoadingZones] = useState(false);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [showCustomInfo, setShowCustomInfo] = useState(false);

  const geometryLibRef = useRef(geometryLib);
  geometryLibRef.current = geometryLib;

  const initialZonesRef = useRef(zonesById);
  const fetchedZonesLatchedRef = useRef(false);
  const hasFittedInitialBoundsRef = useRef(false);
  const lastCustomNonceRef = useRef<number>(0);

  const resolvedList = useMemo(
    () =>
      FREE_SHIPPING_LOCALITIES.map((cfg) => zonesById[cfg.id]).filter(
        (z): z is ResolvedZone => Boolean(z)
      ),
    [zonesById]
  );

  useEffect(() => {
    if (
      !placesLib ||
      quotaExceeded ||
      fetchedZonesLatchedRef.current ||
      apiStatus === APILoadingStatus.FAILED ||
      apiStatus === APILoadingStatus.AUTH_FAILURE
    ) {
      return;
    }

    const baseZones = { ...initialZonesRef.current };
    const missingConfigs = FREE_SHIPPING_LOCALITIES.filter(
      (cfg) => !baseZones[cfg.id]
    );
    if (missingConfigs.length === 0) return;

    fetchedZonesLatchedRef.current = true;
    let cancelled = false;
    let finishedOrErrored = false;

    const resolveZones = async () => {
      setIsLoadingZones(true);
      setZonesError(null);
      const updates: Record<string, ResolvedZone> = { ...baseZones };

      try {
        for (const cfg of missingConfigs) {
          if (cancelled) return;
          if (updates[cfg.id]) continue;
          const { places } = await placesLib.Place.searchByText({
            textQuery: cfg.query,
            fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
            region: 'AR',
            language: 'es',
            maxResultCount: 1,
          });
          const place = places?.[0];
          if (place?.location) {
            const locLiteral: google.maps.LatLngLiteral = {
              lat: place.location.lat(),
              lng: place.location.lng(),
            };
            updates[cfg.id] = {
              id: cfg.id,
              label: cfg.label,
              placeId: place.id ?? cfg.id,
              formattedAddress: place.formattedAddress ?? cfg.label,
              location: locLiteral,
              radiusMeters: estimateRadiusFromViewport(
                place.location,
                place.viewport,
                geometryLibRef.current
              ),
              fillColor: cfg.fillColor,
              strokeColor: cfg.strokeColor,
              fetchedAt: Date.now(),
            };
            initialZonesRef.current = updates;
            saveCachedZones(updates);
            if (!cancelled) {
              setZonesById({ ...updates });
            }
          }
        }
        finishedOrErrored = true;
      } catch (err) {
        finishedOrErrored = true;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          setZonesError(
            'No se pudieron cargar todas las coordenadas del mapa en este momento.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingZones(false);
        }
      }
    };

    void resolveZones();

    return () => {
      cancelled = true;
      if (!finishedOrErrored) {
        fetchedZonesLatchedRef.current = false;
      }
    };
  }, [placesLib, quotaExceeded, apiStatus, setZonesById]);

  const fitAllZones = useCallback(() => {
    if (!map || resolvedList.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    for (const z of resolvedList) {
      bounds.extend(z.location);
    }
    if (customPin) {
      bounds.extend(customPin.location);
    }
    map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
  }, [map, resolvedList, customPin]);

  useEffect(() => {
    if (!map || hasFittedInitialBoundsRef.current || resolvedList.length < 2) {
      return;
    }
    hasFittedInitialBoundsRef.current = true;
    fitAllZones();
  }, [map, resolvedList, fitAllZones]);

  useEffect(() => {
    if (!map || !selectedZoneId) return;
    const zone = zonesById[selectedZoneId];
    if (!zone) return;
    map.panTo(zone.location);
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 13) {
      map.setZoom(13);
    }
  }, [map, selectedZoneId, zonesById]);

  // Handle user-triggered lookup of an outside locality
  useEffect(() => {
    if (
      !customLocateRequest ||
      !placesLib ||
      quotaExceeded ||
      customLocateRequest.nonce === lastCustomNonceRef.current
    ) {
      return;
    }
    lastCustomNonceRef.current = customLocateRequest.nonce;
    let cancelled = false;

    const locateCustom = async () => {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: `${customLocateRequest.query}, Buenos Aires, Argentina`,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          region: 'AR',
          language: 'es',
          maxResultCount: 1,
        });
        if (cancelled) return;
        const found = places?.[0];
        if (found?.location) {
          const pin: CustomPlacePin = {
            label: found.displayName || customLocateRequest.query,
            formattedAddress: found.formattedAddress || customLocateRequest.query,
            location: {
              lat: found.location.lat(),
              lng: found.location.lng(),
            },
          };
          onLocateCustomPlace(pin, null);
          setShowCustomInfo(true);
          onSelectZoneId(null);
          if (map) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(pin.location);
            for (const z of resolvedList) {
              bounds.extend(z.location);
            }
            map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
          }
        } else {
          onLocateCustomPlace(
            null,
            'No encontramos esa ubicación exacta, pero igual podés consultarla directo por WhatsApp.'
          );
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          onLocateCustomPlace(
            null,
            'No se pudo ubicar en el mapa ahora; consultá el costo directo con nuestros agentes.'
          );
        }
      }
    };

    void locateCustom();

    return () => {
      cancelled = true;
    };
  }, [
    customLocateRequest,
    placesLib,
    quotaExceeded,
    map,
    resolvedList,
    onLocateCustomPlace,
    onSelectZoneId,
  ]);

  const activeZone = selectedZoneId ? zonesById[selectedZoneId] : undefined;
  const initialCenter = resolvedList[0]?.location;

  if (
    quotaExceeded ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="h-[340px] sm:h-[420px] rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#0088D8] mb-2" />
        <p className="font-display text-base font-bold text-[#0B1319]">
          Cobertura sin cargo en Zona Sur
        </p>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-md">
          El mapa interactivo alcanzó su límite temporal de visualización, pero todas nuestras 9 localidades con envío gratuito están activas.
        </p>
      </div>
    );
  }

  if (!initialCenter) {
    return (
      <div className="h-[340px] sm:h-[420px] rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        {zonesError ? (
          <>
            <MapPin className="w-7 h-7 text-[#0088D8] mb-2" />
            <p className="text-sm font-semibold text-[#0B1319]">{zonesError}</p>
          </>
        ) : (
          <>
            <Loader2 className="w-7 h-7 text-[#0088D8] animate-spin mb-2" />
            <p className="text-sm font-semibold text-[#0B1319]">
              Cargando mapa de zonas gratuitas...
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ubicando Berazategui, Quilmes Centro y localidades adheridas
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[360px] sm:h-[430px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={initialCenter}
        defaultZoom={12}
        gestureHandling="cooperative"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        {resolvedList.map((zone) => {
          const isSelected = zone.id === selectedZoneId;
          return (
            <Circle
              key={`circle-${zone.id}`}
              center={zone.location}
              radius={zone.radiusMeters}
              fillColor={zone.fillColor}
              fillOpacity={isSelected ? 0.38 : 0.22}
              strokeColor={isSelected ? '#0B1319' : zone.strokeColor}
              strokeWeight={isSelected ? 2.5 : 1.75}
              clickable
              onClick={() => {
                setShowCustomInfo(false);
                onSelectZoneId(zone.id);
              }}
            />
          );
        })}

        {resolvedList.map((zone) => {
          const isSelected = zone.id === selectedZoneId;
          return (
            <AdvancedMarker
              key={`marker-${zone.id}`}
              position={zone.location}
              title={`${zone.label} — Envío gratuito`}
              clickable
              onClick={() => {
                setShowCustomInfo(false);
                onSelectZoneId(zone.id);
              }}
            >
              <Pin
                background={isSelected ? '#0B1319' : zone.fillColor}
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                scale={isSelected ? 1.18 : 0.95}
              />
            </AdvancedMarker>
          );
        })}

        {customPin && (
          <AdvancedMarker
            position={customPin.location}
            title={`${customPin.label} — Consultar envío`}
            clickable
            onClick={() => {
              onSelectZoneId(null);
              setShowCustomInfo(true);
            }}
          >
            <Pin
              background="#0B1319"
              borderColor="#0088D8"
              glyphColor="#38BDF8"
              scale={1.15}
            />
          </AdvancedMarker>
        )}

        {activeZone && (
          <InfoWindow
            position={activeZone.location}
            pixelOffset={[0, -34]}
            onCloseClick={() => onSelectZoneId(null)}
          >
            <div className="p-1 max-w-[210px] text-[#0B1319]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#006FB9]">
                Envío Gratuito TENVIK
              </p>
              <p className="font-display text-sm font-extrabold mt-0.5">
                {activeZone.label}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                {activeZone.formattedAddress}
              </p>
            </div>
          </InfoWindow>
        )}

        {customPin && showCustomInfo && (
          <InfoWindow
            position={customPin.location}
            pixelOffset={[0, -34]}
            onCloseClick={() => setShowCustomInfo(false)}
          >
            <div className="p-1 max-w-[220px] text-[#0B1319]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Destino a consultar
              </p>
              <p className="font-display text-sm font-extrabold mt-0.5">
                {customPin.label}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                Consultá el costo de envío por WhatsApp con nuestros agentes.
              </p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-2 text-xs font-semibold text-[#0B1319]">
          <span className="w-3 h-3 rounded-full bg-[#0088D8]/35 border-2 border-[#0088D8] shrink-0" />
          <span>Zonas con envío $0</span>
        </div>
        {isLoadingZones && (
          <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0088D8]" />
            <span>Actualizando zonas...</span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onSelectZoneId(null);
          setShowCustomInfo(false);
          fitAllZones();
        }}
        className="absolute bottom-3 left-3 z-10 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-slate-200 hover:border-[#0088D8] shadow-sm text-xs font-bold text-[#0B1319] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <Compass className="w-3.5 h-3.5 text-[#006FB9]" />
        <span>Ver las 9 zonas</span>
      </button>
    </div>
  );
}

interface ShippingZoneMapProps {
  quotaExceeded: boolean;
}

export function ShippingZoneMap({ quotaExceeded }: ShippingZoneMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
  const [zonesById, setZonesById] = useState<Record<string, ResolvedZone>>(
    loadCachedZones
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [otherLocation, setOtherLocation] = useState<string>('');
  const [customPin, setCustomPin] = useState<CustomPlacePin | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [locateRequest, setLocateRequest] = useState<{
    query: string;
    nonce: number;
  } | null>(null);

  const handleLocateCustomPlace = useCallback(
    (pin: CustomPlacePin | null, errMsg: string | null) => {
      setCustomPin(pin);
      setCustomError(errMsg);
    },
    []
  );

  const handleTriggerLocate = (targetText?: string) => {
    const query = (targetText ?? otherLocation).trim();
    if (!query) return;
    setCustomError(null);
    setLocateRequest({ query, nonce: Date.now() });
  };

  const trimmedOther = otherLocation.trim();
  const whatsappShippingQuery = trimmedOther
    ? `Hola TENVIK! Quiero consultar cuánto sale el envío hasta: ${trimmedOther}.`
    : 'Hola TENVIK! Quiero consultar el costo de envío para mi localidad.';
  const encodedShippingQuery = encodeURIComponent(whatsappShippingQuery);

  return (
    <section
      id="envio-gratuito"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006FB9]">
            <Truck className="w-4 h-4 text-[#0088D8]" />
            <span>Logística y entregas Zona Sur</span>
          </div>
          <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#0B1319] tracking-tight">
            Envío Gratuito en 9 localidades
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Tocá cualquier zona coloreada en azul en el mapa o elegí tu localidad para ver la cobertura sin costo de envío.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1319] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-[#0088D8] shrink-0" />
          <span>Costo de envío: $0 en zonas destacadas</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Colored Google Map + 9 Free Localities */}
        <div className="lg:col-span-7 space-y-4">
          {apiKey ? (
            <APIProvider apiKey={apiKey} language="es" region="AR">
              <ShippingMapInner
                quotaExceeded={quotaExceeded}
                selectedZoneId={selectedZoneId}
                onSelectZoneId={setSelectedZoneId}
                zonesById={zonesById}
                setZonesById={setZonesById}
                customPin={customPin}
                onLocateCustomPlace={handleLocateCustomPlace}
                customLocateRequest={locateRequest}
              />
            </APIProvider>
          ) : (
            <div className="h-[340px] sm:h-[420px] rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
              <MapPin className="w-8 h-8 text-[#0088D8] mb-2" />
              <p className="font-display text-base font-bold text-[#0B1319]">
                Mapa de cobertura TENVIK
              </p>
              <p className="mt-1 text-xs text-slate-600 max-w-md">
                Configurá la clave de Google Maps para visualizar el mapa interactivo de las 9 zonas gratuitas.
              </p>
            </div>
          )}

          {/* Interactive 9-locality selector grid */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Localidades con envío sin cargo (tocá para centrar en el mapa)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FREE_SHIPPING_LOCALITIES.map((loc) => {
                const active = selectedZoneId === loc.id;
                const resolved = Boolean(zonesById[loc.id]);
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedZoneId(active ? null : loc.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#006FB9] text-white border-[#006FB9] shadow-xs'
                        : 'bg-slate-50 hover:bg-white text-[#0B1319] border-slate-200 hover:border-[#0088D8]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: active ? '#FFFFFF' : loc.fillColor,
                      }}
                    />
                    <span className="text-xs sm:text-[13px] font-bold truncate">
                      {loc.label}
                    </span>
                    {!resolved && apiKey && !quotaExceeded && (
                      <span className="sr-only">Cargando</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Delivery Visual + Other Localities Cost Inquiry */}
        <div className="lg:col-span-5 bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="relative h-40 sm:h-48 w-full bg-[#0B1319] overflow-hidden">
            <img
              src="/src/assets/images/tenvik_delivery_courier_1797646389224.jpg"
              alt="Despacho y envíos TENVIK Repuestos"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1319] via-[#0B1319]/40 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                ¿Estás en otra zona?
              </p>
              <h3 className="font-display text-lg font-extrabold leading-tight">
                Consultá cuánto sale el envío
              </h3>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Si tu taller o domicilio está fuera de las zonas gratuitas, escribí tu localidad o barrio y consultá el costo exacto al instante con nuestros agentes.
              </p>

              <div className="space-y-2">
                <label
                  htmlFor="other-shipping-zone"
                  className="block text-xs font-bold text-[#0B1319]"
                >
                  Tu localidad o dirección aproximada
                </label>
                <div className="flex gap-2">
                  <input
                    id="other-shipping-zone"
                    type="text"
                    value={otherLocation}
                    onChange={(e) => setOtherLocation(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && apiKey && !quotaExceeded) {
                        handleTriggerLocate();
                      }
                    }}
                    placeholder="Ej: Quilmes Oeste, Varela, Avellaneda..."
                    className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:border-[#0088D8] focus:outline-none text-base text-[#0B1319] placeholder:text-slate-400"
                  />
                  {apiKey && !quotaExceeded && (
                    <button
                      type="button"
                      onClick={() => handleTriggerLocate()}
                      disabled={!trimmedOther}
                      title="Ubicar destino en el mapa"
                      aria-label="Ubicar destino en el mapa"
                      className="min-h-[46px] px-3.5 rounded-xl bg-[#0B1319] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Search className="w-4 h-4 text-sky-400" />
                      <span className="hidden sm:inline">Ubicar</span>
                    </button>
                  )}
                </div>

                {customError && (
                  <p className="text-xs text-slate-600">{customError}</p>
                )}

                {customPin && (
                  <div className="px-3 py-2 rounded-xl bg-white border border-[#0088D8]/40 text-xs text-[#0B1319] flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#006FB9] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{customPin.label}</p>
                      <p className="text-slate-500 truncate">{customPin.formattedAddress}</p>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Consultas frecuentes de otras zonas:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_OTHER_ZONES.map((zoneName) => (
                    <button
                      key={zoneName}
                      type="button"
                      onClick={() => {
                        setOtherLocation(zoneName);
                        if (apiKey && !quotaExceeded) {
                          handleTriggerLocate(zoneName);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        otherLocation.toLowerCase() === zoneName.toLowerCase()
                          ? 'bg-[#0B1319] text-white border-[#0B1319]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0088D8]'
                      }`}
                    >
                      {zoneName}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="text-xs font-bold text-[#0B1319]">
                Consultar costo de envío por WhatsApp:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {WHATSAPP_AGENTS.map((agent) => (
                  <a
                    key={agent.id}
                    href={`https://wa.me/${agent.waNumber}?text=${encodedShippingQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white flex items-center gap-2 transition-colors shadow-xs"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <div className="min-w-0 leading-tight">
                      <span className="block text-xs font-bold truncate">
                        {agent.name}
                      </span>
                      <span className="block font-mono tabular-nums text-[11px] text-sky-100 truncate">
                        {agent.displayPhone}
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
