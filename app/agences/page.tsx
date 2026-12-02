'use client';

export const dynamic = 'force-dynamic';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Navigation, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import dynamicImport from 'next/dynamic';

const AgencyHero = dynamicImport(() => import('@/components/agencies/AgencyHero').then(mod => ({ default: mod.AgencyHero })), { ssr: false, loading: () => <div className="h-64 bg-surface animate-pulse" /> });
const AgencyFilters = dynamicImport(() => import('@/components/agencies/AgencyFilters').then(mod => ({ default: mod.AgencyFilters })), { ssr: false });
const AgencyCard = dynamicImport(() => import('@/components/agencies/AgencyCard').then(mod => ({ default: mod.AgencyCard })), { ssr: false });
const AgencyMap = dynamicImport(() => import('@/components/agencies/AgencyMap').then(mod => ({ default: mod.AgencyMap })), { ssr: false });
const FloatingButtons = dynamicImport(() => import('@/components/services/FloatingButtons').then(mod => ({ default: mod.FloatingButtons })), { ssr: false });

interface Agency {
  id: string;
  name: string;
  type: 'AGENCY' | 'DEPOT';
  country: string;
  city: string;
  province: string | null;
  address: string;
  phone: string | null;
  email: string | null;
  hours: string | null;
  latitude: number | null;
  longitude: number | null;
  published: boolean;
}

type AgencyType = 'AGENCY' | 'DEPOT';

export default function AgenciesPage() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [search, setSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedType, setSelectedType] = useState<'ALL' | AgencyType>('ALL');
  const [selectedAgencyId, setSelectedAgencyId] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    const fetchAgencies = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const targetUrl = `${apiUrl}/api/agencies/public`;
        
        console.log("🔍 URL appelée par le frontend :", targetUrl);

        const res = await fetch(targetUrl);
        
        if (!res.ok) {
          throw new Error(`Erreur HTTP: ${res.status}`);
        }
        
        const data = await res.json();
        
        console.log("✅ Réponse du backend :", data);

        if (data.success) {
          setAgencies(data.data);
        } else {
          throw new Error(data.message || 'Erreur inconnue');
        }
      } catch (error) {
        console.error('❌ Erreur de chargement des agences:', error);
        toast.error('Impossible de charger la liste des agences.');
      } finally {
        setLoading(false);
      }
    };

    fetchAgencies();
  }, []);

  const availableCountries = useMemo(() => {
    const countries = agencies.map((a) => a.country).filter((c, i, self) => self.indexOf(c) === i);
    return countries.sort();
  }, [agencies]);

  const availableCities = useMemo(() => {
    if (!selectedCountry) return [];
    const cities = agencies
      .filter((a) => a.country === selectedCountry)
      .map((a) => a.city)
      .filter((city, index, self) => self.indexOf(city) === index);
    return cities.sort();
  }, [agencies, selectedCountry]);

  const filteredAgencies = useMemo(() => {
    return agencies.filter((agency) => {
      const matchesSearch =
        search === '' ||
        agency.name.toLowerCase().includes(search.toLowerCase()) ||
        agency.address.toLowerCase().includes(search.toLowerCase()) ||
        agency.city.toLowerCase().includes(search.toLowerCase());

      const matchesCountry = selectedCountry === '' || agency.country === selectedCountry;
      const matchesCity = selectedCity === '' || agency.city === selectedCity;
      const matchesType = selectedType === 'ALL' || agency.type === selectedType;

      return matchesSearch && matchesCountry && matchesCity && matchesType;
    });
  }, [agencies, search, selectedCountry, selectedCity, selectedType]);

  const globalStats = useMemo(() => ({
    agencies: agencies.filter((a) => a.type === 'AGENCY').length,
    depots: agencies.filter((a) => a.type === 'DEPOT').length,
    countries: availableCountries.length,
    regions: new Set(agencies.map(a => a.province || a.city)).size,
  }), [agencies, availableCountries]);

  const handleCountryChange = useCallback((country: string) => {
    setSelectedCountry(country);
    setSelectedCity('');
  }, []);

  const handleSelectAgency = useCallback((id: string) => {
    setSelectedAgencyId((prev) => (prev === id ? null : id));
  }, []);

  // ✅ FONCTION DE GÉOLOCALISATION (réutilisable)
  const handleFindNearest = useCallback(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('La géolocalisation n\'est pas supportée par votre navigateur');
      return;
    }

    setIsLocating(true);
    toast.loading('Recherche de l\'agence la plus proche...', { id: 'locate' });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const agenciesWithCoords = agencies.filter(a => a.latitude && a.longitude);
        
        if (agenciesWithCoords.length === 0) {
          toast.dismiss('locate');
          toast.error('Aucune agence avec des coordonnées GPS disponibles.');
          setIsLocating(false);
          return;
        }

        let nearestAgency = agenciesWithCoords[0];
        let minDistance = Infinity;

        agenciesWithCoords.forEach((agency) => {
          const R = 6371;
          const dLat = ((agency.latitude! - latitude) * Math.PI) / 180;
          const dLon = ((agency.longitude! - longitude) * Math.PI) / 180;
          const a = Math.sin(dLat / 2) ** 2 + Math.cos((latitude * Math.PI) / 180) * Math.cos((agency.latitude! * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distance = R * c;

          if (distance < minDistance) {
            minDistance = distance;
            nearestAgency = agency;
          }
        });

        toast.dismiss('locate');
        toast.success(`Agence la plus proche : ${nearestAgency.name} (${minDistance.toFixed(1)} km)`, { duration: 4000 });
        setSelectedCountry(nearestAgency.country);
        setSelectedCity(nearestAgency.city);
        setSelectedAgencyId(nearestAgency.id);
        setIsLocating(false);
      },
      (error) => {
        toast.dismiss('locate');
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          toast.error('Géolocalisation refusée. Veuillez sélectionner manuellement un pays et une ville.');
        } else {
          toast.error('Impossible de déterminer votre position. Recherche manuelle activée.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [agencies]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  const safeAgenciesForMap = filteredAgencies.map(agency => ({
    ...agency,
    province: agency.province || '',
    phone: agency.phone || '',
    email: agency.email || '',
    hours: agency.hours || '',
    latitude: agency.latitude || 0,
    longitude: agency.longitude || 0,
  }));

  return (
    <div className="min-h-screen bg-surface">
      {/* ✅ HERO avec bouton de géolocalisation bien visible */}
      <AgencyHero onFindNearest={handleFindNearest} stats={globalStats} />

      {/* ✅ FILTRES */}
      <AgencyFilters
        search={search}
        onSearchChange={setSearch}
        countries={availableCountries}
        selectedCountry={selectedCountry}
        onCountryChange={handleCountryChange}
        cities={availableCities}
        selectedCity={selectedCity}
        onCityChange={setSelectedCity}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
      />

      {/* ✅ SECTION PRINCIPALE : Layout fluide */}
      <section className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-6 md:py-8">
        {/* Titre */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-4 md:mb-6">
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-secondary mb-1 md:mb-2">
            NOTRE RÉSEAU D'AGENCES
          </h2>
          <p className="text-xs sm:text-sm md:text-base text-muted italic">
            Où nous trouver en Afrique Centrale
          </p>
        </motion.div>

        {/* ✅ GRILLE RESPONSIVE : Liste + Carte */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
          
          {/* LISTE DES AGENCES */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }} 
            animate={{ opacity: 1, x: 0 }} 
            transition={{ duration: 0.5 }} 
            className="lg:col-span-2 w-full"
          >
            <div className="bg-white rounded-lg shadow-soft overflow-hidden border border-border">
              {/* Header avec compteur */}
              <div className="bg-primary text-white px-3 sm:px-4 py-2 sm:py-3">
                <p className="text-xs sm:text-sm font-semibold">
                  Nombre d'agences : <span className="text-base sm:text-lg font-bold">{filteredAgencies.length}</span>
                </p>
              </div>

              {/* Liste scrollable */}
              <div className="max-h-[300px] sm:max-h-[400px] md:max-h-[500px] lg:max-h-[600px] overflow-y-auto">
                <AnimatePresence mode="popLayout">
                  {filteredAgencies.length > 0 ? (
                    filteredAgencies.map((agency) => {
                      const safeAgency = { 
                        ...agency, 
                        province: agency.province || '', 
                        phone: agency.phone || '', 
                        email: agency.email || '', 
                        hours: agency.hours || '', 
                        latitude: agency.latitude || 0, 
                        longitude: agency.longitude || 0 
                      };
                      return (
                        <AgencyCard 
                          key={agency.id} 
                          agency={safeAgency} 
                          isSelected={selectedAgencyId === agency.id} 
                          onSelect={handleSelectAgency} 
                        />
                      );
                    })
                  ) : (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-6 sm:p-8 text-center">
                      <p className="text-sm sm:text-base text-muted">Aucune agence publiée pour le moment.</p>
                      <p className="text-xs sm:text-sm text-muted mt-2">Connectez-vous au panneau d'administration pour en ajouter une.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>

          {/* CARTE */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }} 
            animate={{ opacity: 1, x: 0 }} 
            transition={{ duration: 0.5, delay: 0.1 }} 
            className="lg:col-span-3 w-full"
          >
            <div className="bg-white rounded-lg shadow-soft overflow-hidden border border-border h-[350px] sm:h-[400px] md:h-[500px] lg:h-[600px]">
              <AgencyMap 
                agencies={safeAgenciesForMap} 
                selectedAgencyId={selectedAgencyId} 
                onSelectAgency={handleSelectAgency} 
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ✅ BOUTON FLOTTANT DE GÉOLOCALISATION (toujours visible) */}
      <motion.button
        onClick={handleFindNearest}
        disabled={isLocating}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-24 right-4 sm:bottom-8 sm:right-8 z-[9999] flex items-center gap-2 px-4 py-3 sm:px-6 sm:py-4 bg-[#FF6600] text-white rounded-full shadow-2xl hover:bg-[#e65c00] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
        title="Trouver l'agence la plus proche"
      >
        {isLocating ? (
          <>
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span className="text-sm sm:text-base font-semibold">Localisation...</span>
          </>
        ) : (
          <>
            <Navigation className="w-5 h-5 group-hover:rotate-45 transition-transform duration-300" />
            <span className="text-sm sm:text-base font-semibold">Agence la plus proche</span>
          </>
        )}
      </motion.button>

      <FloatingButtons />
    </div>
  );
}