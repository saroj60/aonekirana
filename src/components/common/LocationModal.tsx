import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { X, MapPin, Check, Navigation, Sparkles, AlertCircle, Compass, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useLocation, DeliveryLocation, isRealAddress } from '../../context/LocationContext';
import { API_BASE_URL } from '../../config/api';
import { loadGoogleMaps } from '../../services/googleMapsLoader';

const POPULAR_NEIGHBORHOODS = [
  { name: 'Tikathali Chowk', address: 'Ward 5, Tikathali Chowk, Mahalaxmi, Lalitpur', lat: 27.6616, lon: 85.3532 },
  { name: 'Gwarko Flyover', address: 'Gwarko Chowk, Ring Road, Lalitpur', lat: 27.6685, lon: 85.3340 },
  { name: 'Imadol', address: 'Krishna Mandir Road, Imadol, Lalitpur', lat: 27.6601, lon: 85.3421 },
  { name: 'Sanagaun', address: 'Sanagaun, Ward 4, Siddhipur Road, Lalitpur', lat: 27.6534, lon: 85.3512 },
  { name: 'Balkumari', address: 'Balkumari Bridge Chowk, Lalitpur', lat: 27.6740, lon: 85.3410 },
  { name: 'Lubhu', address: 'Lubhu Bus Park, Mahalaxmi Ward 7, Lalitpur', lat: 27.6490, lon: 85.3670 }
];

export const LocationModal: React.FC = () => {
  const {
    selectedLocation,
    setSelectedLocation,
    isLocationModalOpen,
    setIsLocationModalOpen,
    hasUserConfirmedLocation
  } = useLocation();

  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'detecting' | 'success' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState<string>('');
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const googleMarkerRef = useRef<google.maps.Marker | null>(null);

  // Sync state whenever modal opens or selectedLocation changes
  useEffect(() => {
    if (isLocationModalOpen) {
      if (hasUserConfirmedLocation && isRealAddress(selectedLocation.address)) {
        setAddress(selectedLocation.address);
        setLandmark(selectedLocation.landmark || '');
        if (selectedLocation.latitude && selectedLocation.longitude) {
          setCoords({ lat: selectedLocation.latitude, lon: selectedLocation.longitude });
        }
      } else {
        setAddress('');
        setLandmark('');
      }
      setGpsStatus('idle');
      setGpsMessage('');
    }
  }, [isLocationModalOpen, selectedLocation, hasUserConfirmedLocation]);

  // Robust Reverse Geocoding: Google Geocoding API -> Backend Proxy -> OpenStreetMap Nominatim -> Local fallback
  const reverseGeocode = async (lat: number, lon: number): Promise<string> => {
    const googleKey =
      (typeof window !== 'undefined' && localStorage.getItem('aone_google_maps_api_key')) ||
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
      '';

    // 1. Try Google Maps Geocoding API first when configured
    if (googleKey && googleKey.trim().length > 10) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const gRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${encodeURIComponent(googleKey.trim())}`,
          { signal: controller.signal }
        );
        clearTimeout(timeoutId);

        if (gRes.ok) {
          const gData = await gRes.json();
          if (gData.status === 'OK' && Array.isArray(gData.results) && gData.results.length > 0) {
            // Prefer a street/neighborhood result over a raw Plus Code if available
            const preferred =
              gData.results.find((r: any) => !r.types?.includes('plus_code')) || gData.results[0];
            const components = preferred.address_components || [];
            const getComp = (type: string) =>
              components.find((c: any) => c.types?.includes(type))?.long_name || '';

            const route = getComp('route');
            const premise = getComp('premise') || getComp('point_of_interest') || getComp('establishment');
            const sublocality =
              getComp('sublocality_level_2') ||
              getComp('sublocality_level_1') ||
              getComp('sublocality') ||
              getComp('neighborhood');
            const locality = getComp('locality') || getComp('administrative_area_level_2');
            const landmarkComp =
              getComp('point_of_interest') || getComp('establishment') || getComp('premise');

            const parts = [premise, route, sublocality, locality].filter(Boolean);
            const formattedClean = (preferred.formatted_address || '')
              .replace(/,\s*\d{5}\s*,?\s*Nepal$/i, '')
              .replace(/,\s*Nepal$/i, '')
              .trim();
            const cleanAddress =
              route || premise
                ? parts.join(', ')
                : formattedClean || parts.join(', ');

            if (cleanAddress && isRealAddress(cleanAddress)) {
              setAddress(cleanAddress);
              if (landmarkComp && !landmark) {
                setLandmark(landmarkComp);
              }
              setGpsStatus('success');
              setGpsMessage(`Location: ${cleanAddress}`);
              return cleanAddress;
            }
          }
        }
      } catch (err) {
        console.warn('Google reverse-geocode notice:', err);
      }
    }

    // 2. Try backend proxy (avoids browser CORS & adds proper User-Agent)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const backendRes = await fetch(
        `${API_BASE_URL}/location/reverse-geocode?lat=${lat}&lon=${lon}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);
      if (backendRes.ok) {
        const data = await backendRes.json();
        if (data.success && data.address && isRealAddress(data.address)) {
          setAddress(data.address);
          if (data.landmark && !landmark) {
            setLandmark(data.landmark);
          }
          setGpsStatus('success');
          setGpsMessage(`Location: ${data.address}`);
          return data.address;
        }
      }
    } catch (err) {
      console.warn('Backend reverse-geocode notice:', err);
    }

    // 2. Direct OpenStreetMap Nominatim fallback
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=en`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const addrObj = data.address || {};

        const road = addrObj.road || '';
        const neighborhood = addrObj.suburb || addrObj.neighbourhood || addrObj.village || addrObj.quarter || addrObj.hamlet || '';
        const municipality = addrObj.municipality || addrObj.city_district || addrObj.town || addrObj.city || '';
        const district = addrObj.county || 'Lalitpur';

        const parts = [road, neighborhood, municipality, district].filter(Boolean);
        const uniqueParts = parts.filter((part, idx) =>
          parts.findIndex(p => p.toLowerCase().trim() === part.toLowerCase().trim()) === idx
        );

        let fullDetected = uniqueParts.join(', ');
        if (!fullDetected) {
          fullDetected = data.display_name?.split(',').slice(0, 3).join(', ') || 'Tikathali, Lalitpur';
        }

        setAddress(fullDetected);
        if (!landmark && (addrObj.amenity || addrObj.building || addrObj.shop)) {
          setLandmark(addrObj.amenity || addrObj.building || addrObj.shop || '');
        }
        setGpsStatus('success');
        setGpsMessage(`Location: ${fullDetected}`);
        return fullDetected;
      }
    } catch (err) {
      console.warn('OSM Nominatim direct reverse geocode notice:', err);
    }

    // 3. Coordinate-based Lalitpur/Kathmandu approximation fallback
    let fallbackArea = 'Tikathali, Mahalaxmi, Lalitpur';
    if (lat >= 27.65 && lat <= 27.67 && lon >= 85.34 && lon <= 85.37) {
      fallbackArea = 'Tikathali, Mahalaxmi, Lalitpur';
    } else if (lat >= 27.65 && lat <= 27.67 && lon >= 85.33 && lon <= 85.35) {
      fallbackArea = 'Imadol, Mahalaxmi, Lalitpur';
    } else if (lat >= 27.66 && lat <= 27.68 && lon >= 85.32 && lon <= 85.34) {
      fallbackArea = 'Gwarko, Lalitpur';
    } else if (lat >= 27.67 && lat <= 27.69 && lon >= 85.33 && lon <= 85.35) {
      fallbackArea = 'Balkumari, Lalitpur';
    } else if (lat >= 27.64 && lat <= 27.66 && lon >= 85.35 && lon <= 85.38) {
      fallbackArea = 'Lubhu, Mahalaxmi, Lalitpur';
    } else if (lat >= 27.68 && lat <= 27.73) {
      fallbackArea = 'Kathmandu Valley, Nepal';
    }

    setAddress(fallbackArea);
    setGpsStatus('success');
    setGpsMessage(`Location set: ${fallbackArea}`);
    return fallbackArea;
  };

  // Initialize interactive Google Map (with OpenStreetMap Leaflet fallback if key unavailable)
  useEffect(() => {
    if (!isLocationModalOpen) return;

    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const timer = setTimeout(async () => {
      if (!mapContainerRef.current || cancelled) return;

      const initialLat = coords?.lat || 27.6616;
      const initialLon = coords?.lon || 85.3532;

      const googleKey =
        (typeof window !== 'undefined' && localStorage.getItem('aone_google_maps_api_key')) ||
        import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
        '';

      if (googleKey && googleKey.trim().length > 10) {
        try {
          await loadGoogleMaps(googleKey.trim());
          if (cancelled || !mapContainerRef.current) return;

          if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
          }

          const gMap = new google.maps.Map(mapContainerRef.current, {
            center: { lat: initialLat, lng: initialLon },
            zoom: coords ? 16 : 14,
            mapTypeId: google.maps.MapTypeId.ROADMAP,
            disableDefaultUI: true,
            zoomControl: true,
            zoomControlOptions: {
              position: google.maps.ControlPosition.RIGHT_TOP
            }
          });
          googleMapRef.current = gMap;

          const gMarker = new google.maps.Marker({
            position: { lat: initialLat, lng: initialLon },
            map: gMap,
            draggable: true,
            title: 'Delivery Location'
          });
          googleMarkerRef.current = gMarker;

          gMap.addListener('click', (e: google.maps.MapMouseEvent) => {
            if (!e.latLng) return;
            const lat = e.latLng.lat();
            const lng = e.latLng.lng();
            setCoords({ lat, lon: lng });
            gMarker.setPosition({ lat, lng });
            reverseGeocode(lat, lng);
          });

          gMarker.addListener('dragend', () => {
            const pos = gMarker.getPosition();
            if (!pos) return;
            const lat = pos.lat();
            const lng = pos.lng();
            setCoords({ lat, lon: lng });
            reverseGeocode(lat, lng);
          });

          return;
        } catch (err) {
          console.warn('Google Maps picker fallback to Leaflet:', err);
        }
      }

      if (cancelled || !mapContainerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLon],
        zoom: coords ? 16 : 14,
        zoomControl: false,
        attributionControl: false
      });

      mapInstanceRef.current = map;

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      L.control.zoom({ position: 'topright' }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'custom-osm-pin',
        html: `
          <div style="transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center;">
            <div style="background-color: #7e22ce; color: white; padding: 7px; border-radius: 9999px; box-shadow: 0 4px 12px rgba(126,34,206,0.45); border: 2.5px solid white;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
            </div>
            <div style="width: 8px; height: 8px; background: #7e22ce; border-radius: 9999px; margin-top: -3px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);"></div>
          </div>
        `,
        iconSize: [0, 0]
      });

      const marker = L.marker([initialLat, initialLon], {
        icon: pinIcon,
        draggable: true
      }).addTo(map);

      markerRef.current = marker;

      map.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        setCoords({ lat, lon: lng });
        marker.setLatLng([lat, lng]);
        reverseGeocode(lat, lng);
      });

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setCoords({ lat: pos.lat, lon: pos.lng });
        reverseGeocode(pos.lat, pos.lng);
      });

      map.invalidateSize();
      resizeTimer = setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 350);
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (resizeTimer) clearTimeout(resizeTimer);
      googleMapRef.current = null;
      googleMarkerRef.current = null;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isLocationModalOpen]);

  if (!isLocationModalOpen) return null;

  // Multi-tier detection: Hardware GPS -> IP Geolocation -> Aone Hub
  const handleDetectLocation = async () => {
    setIsDetectingGps(true);
    setGpsStatus('detecting');
    setGpsMessage('Detecting your GPS position...');

    try {
      // Tier 1: Browser GPS (requires HTTPS or localhost)
      const tryGps = (): Promise<{ lat: number; lon: number; accuracy?: number; error?: string }> => {
        return new Promise((resolve) => {
          if (!('geolocation' in navigator)) {
            resolve({ lat: 0, lon: 0, error: 'unsupported' });
            return;
          }
          if (typeof window !== 'undefined' && !window.isSecureContext) {
            resolve({ lat: 0, lon: 0, error: 'insecure_context' });
            return;
          }

          navigator.geolocation.getCurrentPosition(
            (pos) => {
              resolve({
                lat: pos.coords.latitude,
                lon: pos.coords.longitude,
                accuracy: Math.round(pos.coords.accuracy)
              });
            },
            (err) => {
              console.warn('Browser GPS notice (high-acc):', err.code, err.message);
              // Do not retry if user explicitly denied permission
              if (err.code === 1) {
                resolve({ lat: 0, lon: 0, error: 'permission_denied' });
                return;
              }
              // Coarse/cached fallback if high-accuracy GPS times out on desktop
              navigator.geolocation.getCurrentPosition(
                (pos2) => {
                  resolve({
                    lat: pos2.coords.latitude,
                    lon: pos2.coords.longitude,
                    accuracy: Math.round(pos2.coords.accuracy)
                  });
                },
                (err2) => {
                  console.warn('Browser GPS notice (fallback):', err2.code, err2.message);
                  resolve({
                    lat: 0,
                    lon: 0,
                    error: err2.code === 1 ? 'permission_denied' : 'unavailable'
                  });
                },
                { enableHighAccuracy: false, timeout: 5000, maximumAge: 30000 }
              );
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
          );
        });
      };

      // Tier 2: IP Network Geolocation (with timeouts and secondary fallback)
      const tryIp = async (): Promise<{ lat: number; lon: number } | null> => {
        const googleKey =
          (typeof window !== 'undefined' && localStorage.getItem('aone_google_maps_api_key')) ||
          import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
          '';

        // 0. Try Google Geolocation API first when key is configured
        if (googleKey && googleKey.trim().length > 10) {
          try {
            const controller = new AbortController();
            const id = setTimeout(() => controller.abort(), 4500);
            const gGeoRes = await fetch(
              `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(googleKey.trim())}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ considerIp: true }),
                signal: controller.signal
              }
            );
            clearTimeout(id);
            if (gGeoRes.ok) {
              const gGeoData = await gGeoRes.json();
              if (gGeoData?.location?.lat && gGeoData?.location?.lng) {
                return {
                  lat: Number(gGeoData.location.lat),
                  lon: Number(gGeoData.location.lng)
                };
              }
            }
          } catch (e) {
            console.warn('Google Geolocation notice:', e);
          }
        }

        const fetchWithTimeout = async (url: string, ms = 4000) => {
          const controller = new AbortController();
          const id = setTimeout(() => controller.abort(), ms);
          try {
            const res = await fetch(url, { signal: controller.signal });
            return res;
          } finally {
            clearTimeout(id);
          }
        };

        try {
          const res = await fetchWithTimeout('https://ipwho.is/');
          if (res.ok) {
            const data = await res.json();
            if (data && data.success && data.latitude && data.longitude) {
              return { lat: Number(data.latitude), lon: Number(data.longitude) };
            }
          }
        } catch (e) {
          console.warn('ipwho.is notice:', e);
        }

        try {
          const res2 = await fetchWithTimeout('https://ipapi.co/json/');
          if (res2.ok) {
            const data2 = await res2.json();
            if (data2 && data2.latitude && data2.longitude) {
              return { lat: Number(data2.latitude), lon: Number(data2.longitude) };
            }
          }
        } catch (e) {
          console.warn('ipapi.co notice:', e);
        }

        return null;
      };

      let targetLat = 27.6616;
      let targetLon = 85.3532;
      let detectionMethod = 'Tikathali Hub';
      let gpsAccuracyMeters: number | undefined;

      // 1. Try GPS
      const gpsResult = await tryGps();
      if (!gpsResult.error && gpsResult.lat && gpsResult.lon) {
        targetLat = gpsResult.lat;
        targetLon = gpsResult.lon;
        gpsAccuracyMeters = gpsResult.accuracy;
        detectionMethod = gpsResult.accuracy && gpsResult.accuracy > 500
          ? `Network/Wi-Fi (±${(gpsResult.accuracy / 1000).toFixed(1)} km)`
          : `Device GPS (±${gpsResult.accuracy || '?'} m)`;
      } else {
        // 2. Try IP
        if (gpsResult.error === 'permission_denied') {
          setGpsMessage('Location permission denied. Using network location...');
        } else if (gpsResult.error === 'insecure_context') {
          setGpsMessage('GPS requires HTTPS or localhost. Using network location...');
        } else {
          setGpsMessage('GPS unavailable. Detecting area via network IP...');
        }
        const ipData = await tryIp();
        if (ipData) {
          targetLat = ipData.lat;
          targetLon = ipData.lon;
          detectionMethod = 'Network IP';
        }
      }

      setCoords({ lat: targetLat, lon: targetLon });

      if (googleMapRef.current && googleMarkerRef.current) {
        googleMapRef.current.panTo({ lat: targetLat, lng: targetLon });
        googleMapRef.current.setZoom(16);
        googleMarkerRef.current.setPosition({ lat: targetLat, lng: targetLon });
      } else if (mapInstanceRef.current && markerRef.current) {
        mapInstanceRef.current.flyTo([targetLat, targetLon], 16, { duration: 1 });
        markerRef.current.setLatLng([targetLat, targetLon]);
      }

      setGpsMessage(
        detectionMethod === 'Network IP' || (gpsAccuracyMeters && gpsAccuracyMeters > 500)
          ? `Low-accuracy ${detectionMethod} — drag pin for exact doorstep...`
          : `Resolving street & area (${detectionMethod})...`
      );
      const resolved = await reverseGeocode(targetLat, targetLon);
      if (resolved && (detectionMethod === 'Network IP' || (gpsAccuracyMeters && gpsAccuracyMeters > 500))) {
        setGpsMessage(`${resolved} (${detectionMethod} — drag pin to adjust)`);
      }
    } finally {
      setIsDetectingGps(false);
    }
  };

  // Search typed address via Google Geocoding API and snap pin
  const handleLocateTypedAddress = async () => {
    const query = address.trim();
    if (!query) return;
    const googleKey =
      (typeof window !== 'undefined' && localStorage.getItem('aone_google_maps_api_key')) ||
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
      '';
    if (!googleKey || googleKey.trim().length < 10) return;

    setIsDetectingGps(true);
    setGpsStatus('detecting');
    setGpsMessage('Finding address on Google Maps...');
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&region=np&key=${encodeURIComponent(googleKey.trim())}`
      );
      if (res.ok) {
        const data = await res.json();
        const result = data?.results?.[0];
        if (result?.geometry?.location) {
          const lat = Number(result.geometry.location.lat);
          const lon = Number(result.geometry.location.lng);
          setCoords({ lat, lon });
          if (result.formatted_address) {
            setAddress(result.formatted_address);
          }
          if (googleMapRef.current && googleMarkerRef.current) {
            googleMapRef.current.panTo({ lat, lng: lon });
            googleMapRef.current.setZoom(16);
            googleMarkerRef.current.setPosition({ lat, lng: lon });
          } else if (mapInstanceRef.current && markerRef.current) {
            mapInstanceRef.current.flyTo([lat, lon], 16, { duration: 0.8 });
            markerRef.current.setLatLng([lat, lon]);
          }
          setGpsStatus('success');
          setGpsMessage('Pin moved to your searched address');
          return;
        }
      }
      setGpsStatus('error');
      setGpsMessage('Could not find that address. Try dragging the map pin.');
    } catch {
      setGpsStatus('error');
      setGpsMessage('Address search failed. Try dragging the map pin.');
    } finally {
      setIsDetectingGps(false);
    }
  };

  // Quick select neighborhood chip
  const handleSelectNeighborhood = (hood: typeof POPULAR_NEIGHBORHOODS[0]) => {
    setAddress(hood.address);
    setCoords({ lat: hood.lat, lon: hood.lon });
    if (googleMapRef.current && googleMarkerRef.current) {
      googleMapRef.current.panTo({ lat: hood.lat, lng: hood.lon });
      googleMapRef.current.setZoom(16);
      googleMarkerRef.current.setPosition({ lat: hood.lat, lng: hood.lon });
    } else if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.flyTo([hood.lat, hood.lon], 16, { duration: 0.8 });
      markerRef.current.setLatLng([hood.lat, hood.lon]);
    }
    setGpsStatus('success');
    setGpsMessage(`Selected neighborhood: ${hood.name}`);
  };

  // Save the address and landmark
  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedAddress = address.trim();
    if (!trimmedAddress || !isRealAddress(trimmedAddress)) {
      setGpsStatus('error');
      setGpsMessage('Please enter or detect a valid delivery address.');
      return;
    }

    const newLoc: DeliveryLocation = {
      id: `loc-${Date.now()}`,
      name: trimmedAddress,
      address: trimmedAddress,
      landmark: landmark.trim() || undefined,
      city: 'Lalitpur',
      estTime: '30–45 mins',
      latitude: coords?.lat,
      longitude: coords?.lon,
      isCustom: true
    };

    setSelectedLocation(newLoc);
    setIsLocationModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs animate-fadeIn"
      style={{ zIndex: 1000 }}
      onClick={() => setIsLocationModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto border border-slate-100 animate-fadeIn"
        onClick={e => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={() => setIsLocationModalOpen(false)}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition active:scale-95"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Welcoming Header */}
        <div className="flex items-center gap-3.5 mb-4 pr-10">
          <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center text-brand-700 shadow-xs flex-shrink-0">
            <MapPin className="w-6 h-6 text-brand-700" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                {hasUserConfirmedLocation ? 'Change Delivery Location' : 'Set Delivery Location'}
              </h3>
              <span className="text-[10px] bg-purple-100 text-brand-800 font-extrabold px-1.5 py-0.5 rounded-full">
                NEPAL
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Detect your current location or save your current location
            </p>
          </div>
        </div>

        {/* GPS Live Detection Button: "Detect your current location" */}
        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={isDetectingGps}
          className="w-full flex items-center justify-between p-3.5 bg-gradient-to-r from-brand-700 to-purple-800 text-white rounded-2xl shadow-md hover:brightness-105 active:scale-98 transition group mb-3.5"
        >
          <div className="flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white flex-shrink-0">
              {isDetectingGps ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Navigation className="w-4 h-4 text-purple-100 group-hover:rotate-45 transition-transform" />
              )}
            </div>
            <div className="truncate">
              <span className="text-xs font-black block text-white truncate">
                {isDetectingGps ? 'Detecting Location...' : 'Detect your current location'}
              </span>
              <span className="text-[11px] text-purple-200 font-normal block truncate">
                {isDetectingGps ? 'Reading GPS / Google Maps coordinates' : 'Auto-detect your location with GPS & Google Maps'}
              </span>
            </div>
          </div>
          <span className="text-[11px] font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-xl flex-shrink-0 ml-2">
            {isDetectingGps ? 'Locating...' : 'Detect'}
          </span>
        </button>

        {/* GPS Status / Feedback Banner */}
        {gpsStatus === 'success' && (
          <div className="mb-3.5 flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-2 rounded-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="font-semibold leading-tight">{gpsMessage}</span>
          </div>
        )}

        {gpsStatus === 'error' && (
          <div className="mb-3.5 flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-900 text-xs px-3 py-2 rounded-xl">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span className="font-medium leading-tight">{gpsMessage}</span>
          </div>
        )}

        {/* Interactive OpenStreetMap Pinpoint Map */}
        <div className="mb-3.5 rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
          <div className="bg-slate-50 border-b border-slate-200/80 px-3 py-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-700" />
              <span>Pin on Google Maps</span>
            </div>
            <span className="text-[10px] text-brand-700 font-semibold bg-purple-100 px-2 py-0.5 rounded-full">
              Click map or drag pin
            </span>
          </div>
          <div ref={mapContainerRef} className="w-full h-44 bg-slate-100 relative z-0" />
        </div>

        {/* Popular Delivery Neighborhoods Chips */}
        <div className="mb-3.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1.5">
            Quick Select Area (Tikathali & Lalitpur):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_NEIGHBORHOODS.map(hood => (
              <button
                key={hood.name}
                type="button"
                onClick={() => handleSelectNeighborhood(hood)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-purple-100 hover:text-brand-800 hover:border-purple-300 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700 transition active:scale-95"
              >
                📍 {hood.name}
              </button>
            ))}
          </div>
        </div>

        {/* Address Entry Form */}
        <form onSubmit={handleSave} className="space-y-3.5">
          {/* Field 1: Delivery Address / Area */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-brand-700" />
                Delivery Address / Area <span className="text-red-500">*</span>
              </span>
              <span className="text-[10px] text-slate-400 font-normal">Required</span>
            </label>
            <div className="relative flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="e.g. Tikathali Ward 5, Mahalaxmi Municipality"
                  required
                  className="w-full pl-3.5 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-700 transition"
                />
                {address && (
                  <button
                    type="button"
                    onClick={() => setAddress('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleLocateTypedAddress}
                disabled={!address.trim() || isDetectingGps}
                className="px-3 py-2 bg-purple-50 hover:bg-purple-100 text-brand-800 border border-purple-200 rounded-2xl text-xs font-bold disabled:opacity-50 transition flex-shrink-0"
                title="Find typed address on Google Maps"
              >
                Locate
              </button>
            </div>
          </div>

          {/* Field 2: Landmark / Nearby Place */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-purple-600" />
                Landmark / Nearby Place
              </span>
              <span className="text-[10px] text-brand-700 font-medium">Helps rider find you</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={landmark}
                onChange={e => setLandmark(e.target.value)}
                placeholder="e.g. Near Shiva Temple, Opposite Big Mart, Green Gate"
                className="w-full pl-3.5 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-700 transition"
              />
              {landmark && (
                <button
                  type="button"
                  onClick={() => setLandmark('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Active Saved Location Preview if present */}
          {hasUserConfirmedLocation && selectedLocation.address && (
            <div className="p-3 bg-purple-50/70 border border-purple-200/70 rounded-2xl flex items-center justify-between text-xs">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] uppercase font-bold text-purple-700 block tracking-wider">
                  Currently Saved
                </span>
                <p className="font-bold text-slate-800 truncate mt-0.5">
                  {selectedLocation.address}
                </p>
                {selectedLocation.landmark && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.2">
                    Landmark: {selectedLocation.landmark}
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-brand-800 bg-white px-2 py-0.5 rounded-full border border-purple-200 shadow-2xs flex-shrink-0">
                <Check className="w-3 h-3 text-brand-700" />
                Active
              </span>
            </div>
          )}

          {/* Save Action Button: "Save your current location" */}
          <button
            type="submit"
            disabled={!address.trim() || isDetectingGps}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-brand-700 hover:bg-brand-800 text-white rounded-2xl font-bold text-xs sm:text-sm shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-98 transition-all"
          >
            <Check className="w-4 h-4" />
            <span>Save your current location</span>
          </button>
        </form>

        {/* Footer Guarantee */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Google Maps & GPS active • Express delivery in 30–60 mins</span>
        </div>
      </div>
    </div>
  );
};
