'use client';

import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'sonner';
import { Navigation, MapPin, X, Volume2, VolumeX, Route } from 'lucide-react';
import { Agency } from '@/lib/agencies';

// ✅ Import Leaflet Routing Machine (via CDN)
if (typeof window !== 'undefined') {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.css';
  if (!document.querySelector(`link[href="${link.href}"]`)) document.head.appendChild(link);

  const script = document.createElement('script');
  script.src = 'https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.min.js';
  if (!document.querySelector(`script[src="${script.src}"]`)) document.head.appendChild(script);
}

interface AgencyMapProps {
  agencies: Agency[];
  selectedAgencyId: string | null;
  onSelectAgency: (id: string) => void;
}

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const userIcon = L.divIcon({
  className: 'custom-user-marker',
  html: `
    <div style="position: relative; width: 24px; height: 24px;">
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:16px;height:16px;background:#3B82F6;border:3px solid white;border-radius:50%;box-shadow:0 0 0 4px rgba(59,130,246,0.3);"></div>
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:40px;height:40px;background:rgba(59,130,246,0.15);border-radius:50%;animation:pulse-ring 2s ease-out infinite;"></div>
    </div>
    <style>@keyframes pulse-ring{0%{transform:translate(-50%,-50%) scale(0.5);opacity:1;}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0;}}</style>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function deg2rad(deg: number): number { return deg * (Math.PI / 180); }

function speak(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = 1;
  const voices = window.speechSynthesis.getVoices();
  const fr = voices.find((v) => v.lang.startsWith('fr'));
  if (fr) utterance.voice = fr;
  window.speechSynthesis.speak(utterance);
}

export function AgencyMap({ agencies, selectedAgencyId, onSelectAgency }: AgencyMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const routingControlRef = useRef<any>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [showRoute, setShowRoute] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [instructions, setInstructions] = useState<string[]>([]);

  const clearRoute = () => {
    if (routingControlRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeControl(routingControlRef.current);
      routingControlRef.current = null;
    }
    setShowRoute(false);
    setRouteInfo(null);
    setInstructions([]);
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  };

  const calculateRoute = (userLat: number, userLng: number, agencyLat: number, agencyLng: number) => {
    if (!mapInstanceRef.current) return;
    clearRoute();
    const checkRouting = setInterval(() => {
      if ((window as any).L && (window as any).L.Routing) {
        clearInterval(checkRouting);
        const LL = (window as any).L;
        const routingControl = LL.Routing.control({
          waypoints: [LL.latLng(userLat, userLng), LL.latLng(agencyLat, agencyLng)],
          routeWhileDragging: false,
          showAlternatives: false,
          fitSelectedRoutes: true,
          lineOptions: { styles: [{ color: '#FF6600', opacity: 0.8, weight: 6 }, { color: '#FF8533', opacity: 0.5, weight: 4 }] },
          createMarker: () => null,
          addWaypoints: false,
          draggableWaypoints: false,
          language: 'fr',
          show: false,
        }).addTo(mapInstanceRef.current);
        routingControlRef.current = routingControl;
        routingControl.on('routesfound', (e: any) => {
          const route = e.routes[0];
          const distanceKm = (route.summary.totalDistance / 1000).toFixed(1);
          const durationMin = Math.round(route.summary.totalTime / 60);
          const durationText = durationMin < 60 ? `${durationMin} minutes` : `${Math.floor(durationMin / 60)} heures ${durationMin % 60} minutes`;
          setRouteInfo({
            distance: `${distanceKm} km`,
            duration: durationMin < 60 ? `${durationMin} min` : `${Math.floor(durationMin / 60)}h ${durationMin % 60}min`,
          });
          setInstructions(route.instructions.map((inst: any) => inst.text));
          speak(`Itinéraire calculé. Distance : ${distanceKm} kilomètres. Durée estimée : ${durationText}.`, voiceEnabled);
          toast.success(`Itinéraire : ${distanceKm} km en ${durationMin} min`, { duration: 3000 });
        });
        routingControl.on('routingerror', () => { toast.error('Impossible de calculer l\'itinéraire'); clearRoute(); });
        setShowRoute(true);
      }
    }, 100);
    setTimeout(() => clearInterval(checkRouting), 5000);
  };

  useEffect(() => {
    if (!mapRef.current) return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, { center: [2, 15], zoom: 4, zoomControl: true, scrollWheelZoom: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
      mapInstanceRef.current = map;
    }
    const map = mapInstanceRef.current;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    agencies.forEach((agency) => {
      if (agency.latitude && agency.longitude) {
        const marker = L.marker([agency.latitude, agency.longitude]).addTo(map);
        const distanceText = userPosition
          ? `<br/><span style="font-size:11px;color:#FF6600;font-weight:bold;">📍 ${getDistanceFromLatLonInKm(userPosition.lat, userPosition.lng, agency.latitude!, agency.longitude!).toFixed(1)} km</span>`
          : '';
        marker.bindPopup(`<div style="text-align:center;min-width:120px;"><strong style="font-size:13px;">${agency.name}</strong>${distanceText}</div>`);
        marker.on('click', () => onSelectAgency(agency.id));
        markersRef.current.push(marker);
      }
    });
    if (selectedAgencyId) {
      const selected = agencies.find((a) => a.id === selectedAgencyId);
      if (selected && selected.latitude && selected.longitude) {
        map.flyTo([selected.latitude, selected.longitude], 10, { duration: 1.5 });
        const sel = markersRef.current.find((m) => { const ll = m.getLatLng(); return ll.lat === selected.latitude && ll.lng === selected.longitude; });
        if (sel) sel.openPopup();
      }
    }
    return () => {
      if (mapInstanceRef.current) { mapInstanceRef.current.remove(); mapInstanceRef.current = null; }
    };
  }, [agencies, selectedAgencyId, onSelectAgency, userPosition]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) { toast.error('Géolocalisation non supportée'); return; }
    setIsLocating(true);
    toast.loading('Recherche de votre position...', { id: 'locate' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserPosition({ lat: latitude, lng: longitude });
        if (userMarkerRef.current) userMarkerRef.current.setLatLng([latitude, longitude]);
        else userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon }).addTo(mapInstanceRef.current!).bindPopup('<div style="text-align:center;"><strong>📍 Vous êtes ici</strong></div>').openPopup();
        let closestAgency: Agency | null = null;
        let minDistance = Infinity;
        for (const agency of agencies) {
          if (agency.latitude && agency.longitude) {
            const d = getDistanceFromLatLonInKm(latitude, longitude, agency.latitude, agency.longitude);
            if (d < minDistance) { minDistance = d; closestAgency = agency; }
          }
        }
        mapInstanceRef.current?.flyTo([latitude, longitude], 10, { duration: 1.5 });
        if (closestAgency) {
          const msg = `Agence la plus proche : ${closestAgency.name} à ${minDistance.toFixed(1)} kilomètres`;
          toast.success(msg, { id: 'locate', duration: 4000 });
          speak(msg, voiceEnabled);
          onSelectAgency(closestAgency.id);
          setTimeout(() => calculateRoute(latitude, longitude, closestAgency!.latitude!, closestAgency!.longitude!), 1000);
        } else {
          toast.info('Aucune agence trouvée à proximité', { id: 'locate' });
        }
        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        toast.dismiss('locate');
        if (error.code === error.PERMISSION_DENIED) toast.error('Géolocalisation refusée. Activez-la dans les paramètres.');
        else toast.error('Position indisponible.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleShowRoute = () => {
    if (!userPosition) { handleLocateMe(); return; }
    const selected = agencies.find((a) => a.id === selectedAgencyId);
    if (selected && selected.latitude && selected.longitude) calculateRoute(userPosition.lat, userPosition.lng, selected.latitude, selected.longitude);
    else toast.error('L\'agence n\'a pas de coordonnées GPS.');
  };

  const speakInstruction = (text: string) => speak(text, true);

  return (
    <div className="flex flex-col w-full">
      {/* ✅ LA CARTE : hauteur interne garantie, tracé 100% visible */}
      <div className="relative w-full h-[380px] sm:h-[440px] lg:h-[520px] rounded-lg overflow-hidden">
        <div ref={mapRef} className="absolute inset-0 w-full h-full z-0" />

        {/* Bouton "Agence la plus proche" (reste sur la carte) */}
        <button
          onClick={handleLocateMe}
          disabled={isLocating}
          className="absolute z-[1000] bottom-3 right-3 flex items-center gap-2 bg-[#FF6600] text-white rounded-full font-bold shadow-[0_8px_30px_rgba(255,102,0,0.5)] hover:bg-[#e65c00] active:scale-95 transition-all duration-300 disabled:opacity-60 disabled:cursor-wait group px-4 py-3 text-sm"
          title="Trouver l'agence la plus proche"
        >
          {isLocating ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Localisation...</span>
            </>
          ) : (
            <>
              <Navigation className="w-5 h-5 group-hover:rotate-45 transition-transform duration-300" />
              <span>Agence la plus proche</span>
            </>
          )}
        </button>

        {/* Bouton "Itinéraire" (sur la carte) */}
        {selectedAgencyId && userPosition && !showRoute && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={handleShowRoute}
            className="absolute z-[1000] bottom-16 right-3 flex items-center gap-2 bg-white text-[#FF6600] border-2 border-[#FF6600] rounded-full font-bold shadow-lg hover:bg-[#FF6600] hover:text-white active:scale-95 transition-all duration-300 px-4 py-2 text-sm"
            title="Calculer l'itinéraire"
          >
            <Route className="w-5 h-5" />
            <span>Itinéraire</span>
          </motion.button>
        )}
      </div>

      {/* ✅ PANNEAU D'INFOS : EN DESSOUS de la carte (jamais en absolute) */}
      {userPosition && (
        <div className="mt-3 space-y-2 w-full">
          {/* Position + Distance/Durée + Voix */}
          <div className="bg-white rounded-lg shadow-md border border-border px-3 py-2 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF6600]" />
              <span className="text-xs font-medium text-gray-700">Position détectée</span>
            </div>

            {routeInfo && showRoute && (
              <div className="flex items-center gap-3 sm:gap-4 ml-auto">
                <div className="text-center">
                  <div className="text-[10px] text-gray-500">Distance</div>
                  <div className="text-base font-bold text-[#FF6600] leading-tight">{routeInfo.distance}</div>
                </div>
                <div className="h-8 w-px bg-gray-200" />
                <div className="text-center">
                  <div className="text-[10px] text-gray-500">Durée</div>
                  <div className="text-base font-bold text-[#FF6600] leading-tight">{routeInfo.duration}</div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  const newState = !voiceEnabled;
                  setVoiceEnabled(newState);
                  if (newState) {
                    toast.success('🔊 Navigation vocale activée');
                    if (routeInfo) speak(`Navigation vocale activée. Distance : ${routeInfo.distance}. Durée : ${routeInfo.duration}.`, true);
                  } else {
                    toast.info('🔇 Navigation vocale désactivée');
                    window.speechSynthesis?.cancel();
                  }
                }}
                className={`p-1.5 rounded-lg transition-colors ${voiceEnabled ? 'bg-green-100 text-green-600 border border-green-500' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                title={voiceEnabled ? 'Couper la voix' : 'Activer la voix GPS'}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              {routeInfo && showRoute && (
                <button onClick={clearRoute} className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:bg-red-100 hover:text-red-600 transition-colors" title="Supprimer l'itinéraire">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Liste des directions */}
          {instructions.length > 0 && showRoute && (
            <div className="bg-white rounded-lg shadow-md border border-border overflow-hidden">
              <div className="px-3 py-2 border-b border-gray-200 flex items-center gap-2 bg-gray-50">
                <MapPin className="w-4 h-4 text-[#FF6600]" />
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Directions</span>
              </div>
              <div className="max-h-[180px] sm:max-h-[220px] overflow-y-auto divide-y divide-gray-100">
                {instructions.map((inst, idx) => (
                  <button
                    key={idx}
                    onClick={() => speakInstruction(inst)}
                    className="w-full text-left px-3 py-2 text-xs sm:text-sm text-gray-700 hover:bg-orange-50 transition-colors flex items-start gap-2"
                  >
                    <span className="text-[#FF6600] font-bold min-w-[18px]">{idx + 1}.</span>
                    <span className="flex-1">{inst}</span>
                    <Volume2 className="w-3.5 h-3.5 text-gray-400 flex-shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <style>{`
        .leaflet-routing-container { display: none !important; }
      `}</style>
    </div>
  );
}