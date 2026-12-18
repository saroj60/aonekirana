/// <reference types="google.maps" />
import React, { useEffect, useRef, useState } from 'react';
import { Bike, Navigation, Compass, Phone, Sparkles, Key, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { Order } from '../../data/mockData';
import { loadGoogleMaps } from '../../services/googleMapsLoader';
import { useLocation } from '../../context/LocationContext';
import { settingService } from '../../services/settingService';

interface GoogleDeliveryMapProps {
  order: Order;
  onFallbackToOSM?: () => void;
}

const DEFAULT_SHOP_COORDS = { lat: 27.6616, lng: 85.3532 };
const DEFAULT_CUSTOMER_COORDS = { lat: 27.6590, lng: 85.3582 };

export const GoogleDeliveryMap: React.FC<GoogleDeliveryMapProps> = ({ order, onFallbackToOSM }) => {
  const { selectedLocation } = useLocation();
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapInstance = useRef<google.maps.Map | null>(null);
  const riderMarkerRef = useRef<google.maps.Marker | null>(null);
  const plannedPolylineRef = useRef<google.maps.Polyline | null>(null);
  const completedPolylineRef = useRef<google.maps.Polyline | null>(null);

  const [shopCoords, setShopCoords] = useState<{ lat: number; lng: number }>(() =>
    order.storeCoordinates || DEFAULT_SHOP_COORDS
  );
  const customerCoords = order.deliveryCoordinates
    ? order.deliveryCoordinates
    : selectedLocation.latitude && selectedLocation.longitude
    ? { lat: selectedLocation.latitude, lng: selectedLocation.longitude }
    : DEFAULT_CUSTOMER_COORDS;

  const [routeWaypoints, setRouteWaypoints] = useState<{ lat: number; lng: number }[]>(() => [
    shopCoords,
    customerCoords
  ]);
  const [totalRouteKm, setTotalRouteKm] = useState<number>(1.8);
  const [baseEtaMins, setBaseEtaMins] = useState<number>(14);

  useEffect(() => {
    if (order.storeCoordinates) {
      setShopCoords(order.storeCoordinates);
      return;
    }
    settingService.getSettings().then(s => {
      if (s.store?.latitude && s.store?.longitude) {
        setShopCoords({ lat: s.store.latitude, lng: s.store.longitude });
      }
    }).catch(() => {});
  }, [order.storeCoordinates]);

  const envKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [apiKey, setApiKey] = useState(() => {
    return localStorage.getItem('aone_google_maps_api_key') || envKey;
  });
  const [inputKey, setInputKey] = useState('');
  const [isKeyConfigured, setIsKeyConfigured] = useState(Boolean(apiKey && apiKey.trim().length > 10));
  const [isLoadingMap, setIsLoadingMap] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Live animation state
  const [waypointIndex, setWaypointIndex] = useState(0);
  const [progress, setProgress] = useState(0.15);
  const [riderSpeed, setRiderSpeed] = useState(28);
  const [etaMinutes, setEtaMinutes] = useState(14);
  const [distanceRemaining, setDistanceRemaining] = useState('1.6 km');
  const [isAutoCentering, setIsAutoCentering] = useState(true);
  const [isArrived, setIsArrived] = useState(false);
  const [deliveryOtp] = useState(() => Math.floor(1000 + Math.random() * 9000).toString());

  const currentCoords = useRef<{ lat: number; lng: number }>(shopCoords);

  // Load Google Maps & compute real route via Google Routes API
  useEffect(() => {
    if (!apiKey || apiKey.trim().length < 10) {
      setIsKeyConfigured(false);
      return;
    }

    let cancelled = false;
    setIsKeyConfigured(true);
    setIsLoadingMap(true);
    setMapError(null);

    loadGoogleMaps(apiKey.trim())
      .then(async () => {
        if (cancelled || !mapRef.current) return;

        const startPt = shopCoords;
        const endPt = customerCoords;

        // Fetch Google Routes API v2 path
        let computedPath: { lat: number; lng: number }[] = [startPt, endPt];
        try {
          const routeRes = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey.trim(),
              'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline'
            },
            body: JSON.stringify({
              origin: { location: { latLng: { latitude: startPt.lat, longitude: startPt.lng } } },
              destination: { location: { latLng: { latitude: endPt.lat, longitude: endPt.lng } } },
              travelMode: 'TWO_WHEELER'
            })
          });

          if (routeRes.ok) {
            const routeData = await routeRes.json();
            const r = routeData?.routes?.[0];
            if (r?.polyline?.encodedPolyline && google.maps.geometry?.encoding) {
              const decoded = google.maps.geometry.encoding.decodePath(r.polyline.encodedPolyline);
              if (decoded.length >= 2) {
                computedPath = decoded.map(pt => ({ lat: pt.lat(), lng: pt.lng() }));
              }
            }
            if (r?.distanceMeters) {
              setTotalRouteKm(Math.max(0.1, r.distanceMeters / 1000));
            }
            if (r?.duration) {
              const secs = parseInt(String(r.duration).replace('s', ''), 10);
              if (!isNaN(secs)) setBaseEtaMins(Math.max(1, Math.ceil(secs / 60)));
            }
          }
        } catch (routeErr) {
          console.warn('Google Routes API notice:', routeErr);
        }

        if (cancelled || !mapRef.current) return;
        setRouteWaypoints(computedPath);
        setWaypointIndex(0);
        setProgress(0.05);
        setIsArrived(false);

        // Custom clean map style matching Aone Kirana theme
        const mapOptions: google.maps.MapOptions = {
          center: {
            lat: (startPt.lat + endPt.lat) / 2,
            lng: (startPt.lng + endPt.lng) / 2
          },
          zoom: 15,
          mapTypeId: google.maps.MapTypeId.ROADMAP,
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_TOP
          },
          styles: [
            {
              featureType: 'poi',
              elementType: 'labels',
              stylers: [{ visibility: 'off' }]
            }
          ]
        };

        const map = new google.maps.Map(mapRef.current, mapOptions);
        googleMapInstance.current = map;

        // 1. Planned Route Polyline
        const plannedLine = new google.maps.Polyline({
          path: computedPath,
          geodesic: true,
          strokeColor: '#94a3b8',
          strokeOpacity: 0.8,
          strokeWeight: 5,
          map
        });
        plannedPolylineRef.current = plannedLine;

        // 2. Traveled Route Polyline (Purple)
        const completedLine = new google.maps.Polyline({
          path: [startPt, startPt],
          geodesic: true,
          strokeColor: '#7e22ce',
          strokeOpacity: 1.0,
          strokeWeight: 6,
          map
        });
        completedPolylineRef.current = completedLine;

        // 3. Dispatch Hub Store Marker
        new google.maps.Marker({
          position: startPt,
          map,
          title: 'Aone Kirana Tikathali Hub',
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#581c87',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 3
          }
        });

        // 4. Customer Home Destination Marker
        new google.maps.Marker({
          position: endPt,
          map,
          title: order.deliveryAddress || 'Your Delivery Address',
          icon: {
            path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
            scale: 7,
            fillColor: '#16a34a',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2.5
          }
        });

        // 5. Animated Moving Delivery Rider Scooter Marker
        const riderMarker = new google.maps.Marker({
          position: startPt,
          map,
          title: `Rider: ${order.riderName || 'Bikash Tamang'}`,
          icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 6,
            fillColor: '#9333ea',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2.5,
            rotation: 45
          },
          zIndex: 999
        });
        riderMarkerRef.current = riderMarker;

        // Fit bounds to show entire route
        const bounds = new google.maps.LatLngBounds();
        computedPath.forEach(pt => bounds.extend(pt));
        map.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });

        setIsLoadingMap(false);
      })
      .catch((err) => {
        console.warn('Failed to initialize Google Maps (auto-switching to Free Live Map):', err);
        setIsLoadingMap(false);
        if (onFallbackToOSM) {
          onFallbackToOSM();
        } else {
          setMapError('Invalid API Key or Google Maps service error. Please verify your credentials.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey, onFallbackToOSM, shopCoords.lat, shopCoords.lng, customerCoords.lat, customerCoords.lng]);

  // Handle Google Maps runtime auth failure (e.g. invalid key or unbilled project)
  useEffect(() => {
    (window as any).gm_authFailure = () => {
      console.warn('Google Maps authentication failure. Automatically switching to Free Live GPS Map.');
      if (onFallbackToOSM) {
        onFallbackToOSM();
      }
    };
  }, [onFallbackToOSM]);

  // Movement Loop
  useEffect(() => {
    if (!isKeyConfigured || mapError || routeWaypoints.length < 2) return;

    const totalWaypoints = routeWaypoints.length;
    const stepIncrement = totalWaypoints > 10 ? 0.35 : 0.05;

    const interval = setInterval(() => {
      setProgress(prev => {
        const next = prev + stepIncrement;
        if (next >= 1) {
          setWaypointIndex(currIdx => {
            const nextIdx = currIdx + 1;
            if (nextIdx >= totalWaypoints - 1) {
              setIsArrived(true);
              setDistanceRemaining('0 m');
              setEtaMinutes(0);
              setRiderSpeed(0);
              return Math.max(0, totalWaypoints - 2);
            }
            return nextIdx;
          });
          return 0;
        }
        return next;
      });
    }, 450);

    return () => clearInterval(interval);
  }, [isKeyConfigured, mapError, routeWaypoints.length]);

  // Position updates
  useEffect(() => {
    if (!isKeyConfigured || isArrived || mapError || routeWaypoints.length < 2) return;

    const safeIdx = Math.min(waypointIndex, routeWaypoints.length - 2);
    const p1 = routeWaypoints[safeIdx];
    const p2 = routeWaypoints[safeIdx + 1] || p1;

    const lat = p1.lat + (p2.lat - p1.lat) * progress;
    const lng = p1.lng + (p2.lng - p1.lng) * progress;
    currentCoords.current = { lat, lng };

    if (riderMarkerRef.current && window.google?.maps) {
      const newPos = new google.maps.LatLng(lat, lng);
      riderMarkerRef.current.setPosition(newPos);
    }

    if (completedPolylineRef.current) {
      const traveled = routeWaypoints.slice(0, safeIdx + 1);
      traveled.push({ lat, lng });
      completedPolylineRef.current.setPath(traveled);
    }

    const totalSegs = Math.max(1, routeWaypoints.length - 1);
    const remainingFraction = Math.max(0, 1 - (safeIdx + progress) / totalSegs);
    const remKm = (remainingFraction * totalRouteKm).toFixed(1);

    if (parseFloat(remKm) < 1.0) {
      setDistanceRemaining(`${Math.round(parseFloat(remKm) * 1000)} m`);
    } else {
      setDistanceRemaining(`${remKm} km`);
    }

    setEtaMinutes(Math.max(1, Math.ceil(remainingFraction * 14)));
    setRiderSpeed(Math.floor(25 + Math.sin(Date.now() / 1500) * 6));

    if (isAutoCentering && googleMapInstance.current) {
      googleMapInstance.current.panTo({ lat, lng });
    }
  }, [waypointIndex, progress, isAutoCentering, isArrived, isKeyConfigured, mapError]);

  const handleSaveCustomKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputKey.trim()) return;
    localStorage.setItem('aone_google_maps_api_key', inputKey.trim());
    setApiKey(inputKey.trim());
  };

  const handleCenterRider = () => {
    setIsAutoCentering(true);
    if (googleMapInstance.current) {
      googleMapInstance.current.setCenter(currentCoords.current);
      googleMapInstance.current.setZoom(16);
    }
  };

  const handleFitRoute = () => {
    setIsAutoCentering(false);
    if (googleMapInstance.current && window.google?.maps) {
      const bounds = new google.maps.LatLngBounds();
      routeWaypoints.forEach(pt => bounds.extend(pt));
      googleMapInstance.current.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });
    }
  };

  // If no Google Maps API key is configured yet, show setup banner with fallback button
  if (!isKeyConfigured || mapError) {
    return (
      <div className="flex flex-col rounded-3xl overflow-hidden border border-slate-200 shadow-md bg-white p-5">
        <div className="text-center py-4 max-w-md mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3 shadow-xs border border-amber-200">
            <Key className="w-7 h-7" />
          </div>

          <h3 className="text-base font-black text-slate-900">Google Maps API Key Required</h3>
          <p className="text-xs text-slate-500 mt-1">
            To render official Google Maps in Aone Kirana, enter your Google Cloud API key below or use the free built-in OpenStreetMap live tracking.
          </p>

          {mapError && (
            <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 text-left">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{mapError}</span>
            </div>
          )}

          {/* Key Input Form */}
          <form onSubmit={handleSaveCustomKey} className="mt-4 space-y-2">
            <input
              type="text"
              value={inputKey}
              onChange={e => setInputKey(e.target.value)}
              placeholder="Paste Google Maps API Key (AIzaSy...)"
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-700"
            />
            <button
              type="submit"
              disabled={!inputKey.trim()}
              className="w-full py-2.5 bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              Activate Google Maps
            </button>
          </form>

          {/* Or Fallback to Free Live Map */}
          {onFallbackToOSM && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col items-center gap-2">
              <span className="text-[11px] text-slate-400 font-medium">Or continue without an API key:</span>
              <button
                type="button"
                onClick={onFallbackToOSM}
                className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Switch to Free Live GPS Map (No Key Required)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-3xl overflow-hidden border border-slate-200 shadow-md bg-white">
      {/* Top Header */}
      <div className="bg-gradient-to-r from-brand-900 via-brand-800 to-purple-900 text-white p-3.5 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-purple-200">
            <Bike className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white tracking-wide">
                {isArrived ? 'Rider Has Arrived!' : 'Google Maps Live Tracking'}
              </span>
              <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-400/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                GOOGLE GPS
              </span>
            </div>
            <p className="text-[11px] text-purple-200 font-medium mt-0.5">
              Tikathali Hub → {order.deliveryAddress || 'Customer Home'}
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-purple-200 tracking-wider block">Estimated ETA</span>
          <span className="text-lg font-black text-white">
            {isArrived ? '0 Mins' : `${etaMinutes} Mins`}
          </span>
        </div>
      </div>

      {/* Google Map Container */}
      <div className="relative w-full h-[280px] sm:h-[320px] bg-slate-100">
        <div ref={mapRef} className="w-full h-full" />

        {isLoadingMap && (
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-10 text-white text-xs font-bold gap-2">
            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>Loading Google Maps...</span>
          </div>
        )}

        {/* Map Controls */}
        <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-2">
          <button
            onClick={handleCenterRider}
            title="Follow & Recenter Rider"
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
              isAutoCentering
                ? 'bg-brand-700 text-white shadow-brand-700/30 ring-2 ring-purple-300'
                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            <Navigation className="w-4 h-4" />
          </button>
          <button
            onClick={handleFitRoute}
            title="View Entire Route"
            className="w-9 h-9 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 flex items-center justify-center shadow-md transition-all active:scale-95"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>

        {/* Telemetry Badge */}
        <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-2.5 px-3 shadow-md flex items-center gap-3">
          <div>
            <span className="text-[9px] uppercase font-extrabold text-slate-400 block tracking-wider">Distance</span>
            <span className="text-xs font-black text-slate-900">{distanceRemaining}</span>
          </div>
          <div className="w-px h-6 bg-slate-200"></div>
          <div>
            <span className="text-[9px] uppercase font-extrabold text-slate-400 block tracking-wider">Speed</span>
            <span className="text-xs font-black text-brand-700">{riderSpeed} km/h</span>
          </div>
        </div>
      </div>

      {/* Bottom Details & Rider Profile Card */}
      <div className="p-4 bg-slate-50 border-t border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-brand-700 to-purple-600 text-white font-black text-sm flex items-center justify-center shadow-xs flex-shrink-0">
              {(order.deliveryPerson?.name || order.riderName || 'RD')
                .split(' ')
                .map(n => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  {order.deliveryPerson?.name || order.riderName}
                </h4>
                <span className="text-[9px] bg-purple-100 text-brand-800 font-extrabold px-1.5 py-0.2 rounded">
                  Verified Rider
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {order.deliveryPerson?.vehicle || 'Delivery Scooter'} • {order.assignedStore?.storeName || 'Tikathali Dispatch Hub'}
              </p>
            </div>
          </div>

          {(order.deliveryPerson?.phone || order.riderPhone) && (
            <a
              href={`tel:${order.deliveryPerson?.phone || order.riderPhone}`}
              className="px-3.5 py-2 bg-brand-700 hover:bg-brand-800 active:scale-95 transition text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call Rider</span>
            </a>
          )}
        </div>

        {/* Security OTP Card */}
        <div className="p-3 bg-purple-50/80 border border-purple-200/80 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-brand-900 block tracking-wide">
              Delivery Confirmation PIN
            </span>
            <p className="text-[11px] text-purple-700 font-medium">
              Share with rider only when order is received
            </p>
          </div>
          <div className="bg-white border-2 border-brand-300 px-3 py-1 rounded-xl shadow-xs">
            <span className="text-base font-black tracking-widest text-brand-800">{deliveryOtp}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
