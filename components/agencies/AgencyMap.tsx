'use client';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'sonner';
import { Navigation, MapPin, X, Route } from 'lucide-react';
import { Agency } from '@/lib/agencies';

// ✅ Import CSS Leaflet Routing Machine (via CDN dans le composant)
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

// Correction des icônes Leaflet par défaut dans Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ✅ Icône personnalisée pour la position utilisateur (cercle bleu pulsant)
const userIcon = L.divIcon({
  className: 'custom-user-marker',
  html: `
    <div style="position: relative; width: 24px; height: 24px;">
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 16px;
        height: 16px;
        background: #3B82F6;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.3);
      "></div>
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 40px;
        height: 40px;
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

// ✅ FORMULE DE HAVERSINE : calcule la distance entre 2 points GPS (en km)
function getDistanceFromLatLonInKm(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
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

  // ✅ Fonction pour supprimer l'itinéraire
  const clearRoute = () => {
    if (routingControlRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeControl(routingControlRef.current);
      routingControlRef.current = null;
    }
    setShowRoute(false);
    setRouteInfo(null);
  };

  // ✅ Fonction pour calculer et afficher l'itinéraire
  const calculateRoute = (userLat: number, userLng: number, agencyLat: number, agencyLng: number) => {
    if (!mapInstanceRef.current) return;

    clearRoute();

    const checkRouting = setInterval(() => {
      if ((window as any).L && (window as any).L.Routing) {
        clearInterval(checkRouting);

        const L = (window as any).L;
        const routingControl = L.Routing.control({
          waypoints: [
            L.latLng(userLat, userLng),
            L.latLng(agencyLat, agencyLng),
          ],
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
        }).addTo(mapInstanceRef.current);

        routingControlRef.current = routingControl;

        routingControl.on('routesfound', (e: any) => {
          const route = e.routes[0];
          const distanceKm = (route.summary.totalDistance / 1000).toFixed(1);
          const durationMin = Math.round(route.summary.totalTime / 60);

          setRouteInfo({
            distance: `${distanceKm} km`,
            duration: durationMin < 60 ? `${durationMin} min` : `${Math.floor(durationMin / 60)}h ${durationMin % 60}min`,
          });

          toast.success(`Itinéraire calculé : ${distanceKm} km en ${durationMin} min`, { duration: 3000 });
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
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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
               📍 À ${getDistanceFromLatLonInKm(
                 userPosition.lat, userPosition.lng,
                 agency.latitude!, agency.longitude!
               ).toFixed(1)} km de vous
             </span>`
          : '';

        marker.bindPopup(`
          <div style="text-align: center; min-width: 150px;">
            <strong>${agency.name}</strong><br/>
            <span style="font-size: 12px; color: #666;">${agency.city}, ${agency.country}</span>
            ${distanceText}
          </div>
        `);

        marker.on('click', () => {
          onSelectAgency(agency.id);
        });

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

  // ✅ FONCTION PRINCIPALE : Trouver l'agence la plus proche + afficher l'itinéraire
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('La géolocalisation n\'est pas supportée par votre navigateur');
      return;
    }

    setIsLocating(true);
    toast.loading('Recherche de votre position...', { id: 'locate' });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const userLat = latitude;
        const userLng = longitude;

        setUserPosition({ lat: userLat, lng: userLng });

        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng([userLat, userLng]);
        } else {
          userMarkerRef.current = L.marker([userLat, userLng], { icon: userIcon })
            .addTo(mapInstanceRef.current!)
            .bindPopup('<div style="text-align:center;"><strong>📍 Vous êtes ici</strong></div>')
            .openPopup();
        }

        let closestAgency: Agency | null = null;
        let minDistance = Infinity;

        for (const agency of agencies) {
          if (agency.latitude && agency.longitude) {
            const distance = getDistanceFromLatLonInKm(userLat, userLng, agency.latitude, agency.longitude);
            if (distance < minDistance) {
              minDistance = distance;
              closestAgency = agency;
            }
          }
        }

        mapInstanceRef.current?.flyTo([userLat, userLng], 10, { duration: 1.5 });

        if (closestAgency) {
          toast.success(
            `Agence la plus proche : ${closestAgency.name} (${minDistance.toFixed(1)} km)`,
            { id: 'locate', duration: 4000 }
          );
          onSelectAgency(closestAgency.id);

          setTimeout(() => {
            calculateRoute(userLat, userLng, closestAgency!.latitude!, closestAgency!.longitude!);
          }, 1000);
        } else {
          toast.info('Aucune agence trouvée à proximité', { id: 'locate' });
        }

        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        toast.dismiss('locate');

        switch (error.code) {
          case error.PERMISSION_DENIED:
            toast.error('Accès à la position refusé. Activez la géolocalisation dans les paramètres de votre téléphone.');
            break;
          case error.POSITION_UNAVAILABLE:
            toast.error('Position indisponible. Vérifiez votre connexion GPS.');
            break;
          case error.TIMEOUT:
            toast.error('Délai d\'attente dépassé. Réessayez.');
            break;
          default:
            toast.error('Erreur de géolocalisation inconnue.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // ✅ Bouton "Itinéraire" manuel (quand une agence est sélectionnée ET position connue)
  const handleShowRoute = () => {
    if (!userPosition) {
      handleLocateMe();
      return;
    }
    const selected = agencies.find((a) => a.id === selectedAgencyId);
    if (selected && selected.latitude && selected.longitude) {
      calculateRoute(userPosition.lat, userPosition.lng, selected.latitude, selected.longitude);
    } else {
      toast.error('L\'agence sélectionnée n\'a pas de coordonnées GPS.');
    }
  };

  return (
    <div className="relative w-full h-full" style={{ minHeight: '400px' }}>
      <div ref={mapRef} className="w-full h-full rounded-lg z-0" />

      {/* ✅ BOUTON PRINCIPAL "Agence la plus proche" — ULTRA-VISIBLE SUR MOBILE */}
      <button
        onClick={handleLocateMe}
        disabled={isLocating}
        className="absolute z-[1000] flex items-center gap-2 sm:gap-3 bg-[#FF6600] text-white rounded-full font-bold shadow-[0_8px_30px_rgba(255,102,0,0.5)] hover:bg-[#e65c00] active:scale-95 transition-all duration-300 disabled:opacity-60 disabled:cursor-wait group
                   /* Positionnement mobile : au-dessus des FloatingButtons */
                   bottom-24 left-1/2 -translate-x-1/2 px-5 py-4 text-sm
                   /* Positionnement desktop : en bas à droite */
                   sm:bottom-6 sm:left-auto sm:right-6 sm:-translate-x-0 sm:px-6 sm:py-4 sm:text-base"
        title="Trouver l'agence la plus proche"
      >
        {/* Anneau animé pour attirer l'œil sur mobile */}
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

      {/* ✅ BOUTON SECONDAIRE "Itinéraire" — apparaît quand une agence est sélectionnée */}
      {selectedAgencyId && userPosition && !showRoute && (
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={handleShowRoute}
          className="absolute z-[1000] flex items-center gap-2 bg-white text-[#FF6600] border-2 border-[#FF6600] rounded-full font-bold shadow-lg hover:bg-[#FF6600] hover:text-white active:scale-95 transition-all duration-300
                     bottom-40 left-1/2 -translate-x-1/2 px-4 py-3 text-sm
                     sm:bottom-20 sm:left-auto sm:right-6 sm:-translate-x-0 sm:px-5 sm:py-3 sm:text-base"
          title="Calculer l'itinéraire vers cette agence"
        >
          <Route className="w-5 h-5" />
          <span>Itinéraire</span>
        </motion.button>
      )}

      {/* ✅ INDICATEURS EN HAUT (position + infos itinéraire) */}
      {userPosition && (
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-auto z-[1000] flex flex-col gap-2">
          <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md px-3 py-2 sm:px-4 sm:py-2 flex items-center gap-2 w-fit">
            <MapPin className="w-4 h-4 text-[#FF6600]" />
            <span className="text-xs sm:text-sm font-medium text-gray-700">
              Position détectée
            </span>
          </div>

          {routeInfo && showRoute && (
            <div className="bg-[#FF6600] text-white rounded-lg shadow-md px-3 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-3 w-fit max-w-full">
              <div>
                <div className="text-[10px] sm:text-xs opacity-90">Distance</div>
                <div className="text-base sm:text-lg font-bold">{routeInfo.distance}</div>
              </div>
              <div className="h-8 w-px bg-white/30" />
              <div>
                <div className="text-[10px] sm:text-xs opacity-90">Durée</div>
                <div className="text-base sm:text-lg font-bold">{routeInfo.duration}</div>
              </div>
              <button
                onClick={clearRoute}
                className="ml-1 sm:ml-2 p-1.5 hover:bg-white/20 rounded transition-colors"
                title="Supprimer l'itinéraire"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Styles personnalisés pour Leaflet Routing Machine */}
      <style>{`
        .leaflet-routing-container {
          background: white !important;
          border-radius: 8px !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
          max-height: 300px !important;
          overflow-y: auto !important;
          font-family: system-ui, sans-serif !important;
        }
        .leaflet-routing-alt {
          padding: 12px !important;
        }
        .leaflet-routing-alt h3 {
          color: #FF6600 !important;
          font-weight: bold !important;
          margin-bottom: 8px !important;
        }
        .leaflet-routing-alt table {
          width: 100% !important;
          font-size: 12px !important;
        }
        .leaflet-routing-alt tr {
          border-bottom: 1px solid #eee !important;
        }
        .leaflet-routing-alt td {
          padding: 6px 4px !important;
        }
        .leaflet-routing-icon {
          color: #FF6600 !important;
        }
        /* Cacher le panneau d'itinéraire sur très petits écrans pour éviter les chevauchements */
        @media (max-width: 640px) {
          .leaflet-routing-container {
            max-height: 180px !important;
            font-size: 11px !important;
          }
        }
      `}</style>
    </div>
  );
}