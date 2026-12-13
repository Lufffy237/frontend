'use client';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'sonner';
import { Navigation, MapPin, X, Volume2, VolumeX, Route } from 'lucide-react';
import { Agency } from '@/lib/agencies';

// ✅ Import CSS Leaflet Routing Machine (via CDN)
if (typeof window !== 'undefined') {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.css';
  if (!document.querySelector(`link[href="${link.href}"]`)) {
    document.head.appendChild(link);
  }

  const script = document.createElement('script');
  script.src = 'https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.min.js';
  if (!document.querySelector(`script[src="${script.src}"]`)) {
    document.head.appendChild(script);
  }
}

interface AgencyMapProps {
  agencies: Agency[];
  selectedAgencyId: string | null;
  onSelectAgency: (id: string) => void;
}

// Correction icônes Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ✅ Icône utilisateur (cercle bleu pulsant)
const userIcon = L.divIcon({
  className: 'custom-user-marker',
  html: `
    <div style="position: relative; width: 24px; height: 24px;">
      <div style="
        position: absolute; top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        width: 16px; height: 16px;
        background: #3B82F6;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.3);
      "></div>
      <div style="
        position: absolute; top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        width: 40px; height: 40px;
        background: rgba(59, 130, 246, 0.15);
        border-radius: 50%;
        animation: pulse-ring 2s ease-out infinite;
      "></div>
    </div>
    <style>
      @keyframes pulse-ring {
        0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
        100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
      }
    </style>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// ✅ FORMULE HAVERSINE
function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

// ✅ SYNTHÈSE VOCALE (Web Speech API)
function speak(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  
  // Annule la lecture en cours
  window.speechSynthesis.cancel();
  
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  
  // Cherche une voix française
  const voices = window.speechSynthesis.getVoices();
  const frenchVoice = voices.find(v => v.lang.startsWith('fr'));
  if (frenchVoice) utterance.voice = frenchVoice;
  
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
  const [voiceEnabled, setVoiceEnabled] = useState(false); // ✅ Voix désactivée par défaut
  const [instructions, setInstructions] = useState<string[]>([]);

  // ✅ Nettoyer la route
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

  // ✅ Calculer et afficher l'itinéraire + VOIX
  const calculateRoute = (userLat: number, userLng: number, agencyLat: number, agencyLng: number) => {
    if (!mapInstanceRef.current) return;
    clearRoute();

    const checkRouting = setInterval(() => {
      if ((window as any).L && (window as any).L.Routing) {
        clearInterval(checkRouting);

        const L = (window as any).L;
        const routingControl = L.Routing.control({
          waypoints: [L.latLng(userLat, userLng), L.latLng(agencyLat, agencyLng)],
          routeWhileDragging: false,
          showAlternatives: false,
          fitSelectedRoutes: true,
          lineOptions: {
            styles: [
              { color: '#FF6600', opacity: 0.8, weight: 6 },
              { color: '#FF8533', opacity: 0.5, weight: 4 },
            ],
          },
          createMarker: () => null,
          addWaypoints: false,
          draggableWaypoints: false,
          language: 'fr',
          // ✅ Cacher le panneau d'instructions par défaut (on affiche le nôtre)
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

          // ✅ Récupérer les instructions textuelles
          const steps: string[] = route.instructions.map((inst: any) => inst.text);
          setInstructions(steps);

          // ✅ Annoncer la distance et durée à voix haute
          const announcement = `Itinéraire calculé. Distance : ${distanceKm} kilomètres. Durée estimée : ${durationText}.`;
          speak(announcement, voiceEnabled);

          toast.success(`Itinéraire : ${distanceKm} km en ${durationMin} min`, { duration: 3000 });
        });

        // ✅ Lire chaque instruction au fur et à mesure (quand l'utilisateur avance)
        routingControl.on('routeselected', (e: any) => {
          const route = e.route;
          const steps: string[] = route.instructions.map((inst: any) => inst.text);
          setInstructions(steps);
        });

        routingControl.on('routingerror', () => {
          toast.error('Impossible de calculer l\'itinéraire');
          clearRoute();
        });

        setShowRoute(true);
      }
    }, 100);

    setTimeout(() => clearInterval(checkRouting), 5000);
  };

  useEffect(() => {
    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        center: [2, 15],
        zoom: 4,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    agencies.forEach((agency) => {
      if (agency.latitude && agency.longitude) {
        const marker = L.marker([agency.latitude, agency.longitude]).addTo(map);

        const distanceText = userPosition
          ? `<br/><span style="font-size: 11px; color: #FF6600; font-weight: bold;">
               📍 ${getDistanceFromLatLonInKm(userPosition.lat, userPosition.lng, agency.latitude!, agency.longitude!).toFixed(1)} km
             </span>`
          : '';

        // ✅ Popup simplifié : juste nom + distance
        marker.bindPopup(`
          <div style="text-align: center; min-width: 120px;">
            <strong style="font-size: 13px;">${agency.name}</strong>
            ${distanceText}
          </div>
        `);

        marker.on('click', () => onSelectAgency(agency.id));
        markersRef.current.push(marker);
      }
    });

    if (selectedAgencyId) {
      const selected = agencies.find((a) => a.id === selectedAgencyId);
      if (selected && selected.latitude && selected.longitude) {
        map.flyTo([selected.latitude, selected.longitude], 10, { duration: 1.5 });
        const selectedMarker = markersRef.current.find((m) => {
          const latLng = m.getLatLng();
          return latLng.lat === selected.latitude && latLng.lng === selected.longitude;
        });
        if (selectedMarker) selectedMarker.openPopup();
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [agencies, selectedAgencyId, onSelectAgency, userPosition]);

  // ✅ Géolocalisation
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('Géolocalisation non supportée');
      return;
    }

    setIsLocating(true);
    toast.loading('Recherche de votre position...', { id: 'locate' });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserPosition({ lat: latitude, lng: longitude });

        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng([latitude, longitude]);
        } else {
          userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon })
            .addTo(mapInstanceRef.current!)
            .bindPopup('<div style="text-align:center;"><strong>📍 Vous êtes ici</strong></div>')
            .openPopup();
        }

        let closestAgency: Agency | null = null;
        let minDistance = Infinity;

        for (const agency of agencies) {
          if (agency.latitude && agency.longitude) {
            const distance = getDistanceFromLatLonInKm(latitude, longitude, agency.latitude, agency.longitude);
            if (distance < minDistance) {
              minDistance = distance;
              closestAgency = agency;
            }
          }
        }

        mapInstanceRef.current?.flyTo([latitude, longitude], 10, { duration: 1.5 });

        if (closestAgency) {
          const msg = `Agence la plus proche : ${closestAgency.name} à ${minDistance.toFixed(1)} kilomètres`;
          toast.success(msg, { id: 'locate', duration: 4000 });
          speak(msg, voiceEnabled); // ✅ Annonce vocale
          onSelectAgency(closestAgency.id);

          setTimeout(() => {
            calculateRoute(latitude, longitude, closestAgency!.latitude!, closestAgency!.longitude!);
          }, 1000);
        } else {
          toast.info('Aucune agence trouvée à proximité', { id: 'locate' });
        }

        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        toast.dismiss('locate');
        if (error.code === error.PERMISSION_DENIED) {
          toast.error('Géolocalisation refusée. Activez-la dans les paramètres.');
        } else {
          toast.error('Position indisponible.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // ✅ Bouton itinéraire manuel
  const handleShowRoute = () => {
    if (!userPosition) {
      handleLocateMe();
      return;
    }
    const selected = agencies.find((a) => a.id === selectedAgencyId);
    if (selected && selected.latitude && selected.longitude) {
      calculateRoute(userPosition.lat, userPosition.lng, selected.latitude, selected.longitude);
    } else {
      toast.error('L\'agence n\'a pas de coordonnées GPS.');
    }
  };

  // ✅ Lire une instruction spécifique à voix haute
  const speakInstruction = (text: string) => {
    speak(text, true); // Force la lecture même si voiceEnabled = false
  };

  return (
    <div className="relative w-full h-full" style={{ minHeight: '400px' }}>
      <div ref={mapRef} className="w-full h-full rounded-lg z-0" />

      {/* ✅ BOUTON PRINCIPAL "Agence la plus proche" */}
      <button
        onClick={handleLocateMe}
        disabled={isLocating}
        className="absolute z-[1000] flex items-center gap-2 sm:gap-3 bg-[#FF6600] text-white rounded-full font-bold shadow-[0_8px_30px_rgba(255,102,0,0.5)] hover:bg-[#e65c00] active:scale-95 transition-all duration-300 disabled:opacity-60 disabled:cursor-wait group
                   bottom-24 left-1/2 -translate-x-1/2 px-5 py-4 text-sm
                   sm:bottom-6 sm:left-auto sm:right-6 sm:-translate-x-0 sm:px-6 sm:py-4 sm:text-base"
        title="Trouver l'agence la plus proche"
      >
        <span className="absolute inset-0 rounded-full bg-[#FF6600] opacity-30 animate-ping pointer-events-none" />
        {isLocating ? (
          <>
            <div className="relative w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span className="relative">Localisation...</span>
          </>
        ) : (
          <>
            <Navigation className="relative w-5 h-5 sm:w-6 sm:h-6 group-hover:rotate-45 transition-transform duration-300" />
            <span className="relative">Agence la plus proche</span>
          </>
        )}
      </button>

      {/* ✅ BOUTON "Itinéraire" */}
      {selectedAgencyId && userPosition && !showRoute && (
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={handleShowRoute}
          className="absolute z-[1000] flex items-center gap-2 bg-white text-[#FF6600] border-2 border-[#FF6600] rounded-full font-bold shadow-lg hover:bg-[#FF6600] hover:text-white active:scale-95 transition-all duration-300
                     bottom-40 left-1/2 -translate-x-1/2 px-4 py-3 text-sm
                     sm:bottom-20 sm:left-auto sm:right-6 sm:-translate-x-0 sm:px-5 sm:py-3 sm:text-base"
          title="Calculer l'itinéraire"
        >
          <Route className="w-5 h-5" />
          <span>Itinéraire</span>
        </motion.button>
      )}

      {/* ✅ INDICATEURS SIMPLIFIÉS (juste distance + durée) */}
      {userPosition && (
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-auto z-[1000] flex flex-col gap-2">
          
          {/* Position détectée */}
          <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md px-3 py-2 flex items-center gap-2 w-fit">
            <MapPin className="w-4 h-4 text-[#FF6600]" />
            <span className="text-xs font-medium text-gray-700">Position détectée</span>
          </div>

          {/* ✅ Infos itinéraire (distance + durée uniquement) */}
          {routeInfo && showRoute && (
            <div className="bg-[#FF6600] text-white rounded-lg shadow-md px-4 py-3 flex items-center justify-between gap-3 w-fit max-w-full">
              <div>
                <div className="text-[10px] opacity-90">Distance</div>
                <div className="text-lg font-bold">{routeInfo.distance}</div>
              </div>
              <div className="h-8 w-px bg-white/30" />
              <div>
                <div className="text-[10px] opacity-90">Durée</div>
                <div className="text-lg font-bold">{routeInfo.duration}</div>
              </div>
              <button
                onClick={clearRoute}
                className="ml-2 p-1.5 hover:bg-white/20 rounded transition-colors"
                title="Supprimer l'itinéraire"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ✅ BOUTON VOIX ON/OFF */}
          <button
            onClick={() => {
              const newState = !voiceEnabled;
              setVoiceEnabled(newState);
              if (newState) {
                toast.success('🔊 Navigation vocale activée');
                if (routeInfo) {
                  speak(`Navigation vocale activée. Distance : ${routeInfo.distance}. Durée : ${routeInfo.duration}.`, true);
                }
              } else {
                toast.info('🔇 Navigation vocale désactivée');
                if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
              }
            }}
            className={`bg-white/95 backdrop-blur-sm rounded-lg shadow-md px-3 py-2 flex items-center gap-2 w-fit transition-all ${
              voiceEnabled ? 'text-green-600 border-2 border-green-500' : 'text-gray-500'
            }`}
            title={voiceEnabled ? 'Désactiver la voix' : 'Activer la voix GPS'}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span className="text-xs font-medium">{voiceEnabled ? 'Voix ON' : 'Voix OFF'}</span>
          </button>

          {/* ✅ LISTE DES INSTRUCTIONS (cliquables pour écouter) */}
          {instructions.length > 0 && showRoute && (
            <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md max-h-40 overflow-y-auto">
              <div className="px-3 py-2 border-b border-gray-200">
                <span className="text-xs font-bold text-gray-700">📍 Directions</span>
              </div>
              <div className="divide-y divide-gray-100">
                {instructions.map((inst, idx) => (
                  <button
                    key={idx}
                    onClick={() => speakInstruction(inst)}
                    className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-orange-50 transition-colors flex items-start gap-2"
                  >
                    <span className="text-[#FF6600] font-bold min-w-[20px]">{idx + 1}.</span>
                    <span className="flex-1">{inst}</span>
                    <Volume2 className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Styles Leaflet Routing Machine */}
      <style>{`
        @keyframes pulse-ring {
          0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
          100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
        }
        .leaflet-routing-container { display: none !important; }
      `}</style>
    </div>
  );
}