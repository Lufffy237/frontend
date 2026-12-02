'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toast } from 'sonner';
import { Navigation, MapPin } from 'lucide-react';
import { Agency } from '@/lib/agencies';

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

// ✅ Icône personnalisée pour la position utilisateur (cercle bleu)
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
  const [isLocating, setIsLocating] = useState(false);
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number } | null>(null);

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

  // ✅ FONCTION PRINCIPALE : Trouver l'agence la plus proche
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

        // ✅ CORRECTION : for...of au lieu de forEach pour que TypeScript suive l'assignation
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

  return (
    <div className="relative w-full h-full" style={{ minHeight: '400px' }}>
      <div ref={mapRef} className="w-full h-full rounded-lg z-0" />

      <button
        onClick={handleLocateMe}
        disabled={isLocating}
        className="absolute bottom-6 right-6 z-[1000] flex items-center gap-2 px-4 py-3 bg-[#FF6600] text-white rounded-full shadow-lg hover:bg-[#e65c00] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
        title="Trouver l'agence la plus proche"
      >
        {isLocating ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-semibold">Localisation...</span>
          </>
        ) : (
          <>
            <Navigation className="w-4 h-4 group-hover:rotate-45 transition-transform duration-300" />
            <span className="text-sm font-semibold">Agence la plus proche</span>
          </>
        )}
      </button>

      {userPosition && (
        <div className="absolute top-4 left-4 z-[1000] bg-white/95 backdrop-blur-sm rounded-lg shadow-md px-4 py-2 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#FF6600]" />
          <span className="text-xs font-medium text-gray-700">
            Position détectée
          </span>
        </div>
      )}
    </div>
  );
}