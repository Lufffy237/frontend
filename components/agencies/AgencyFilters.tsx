'use client';

import { Search, X, MapPin, Phone, Building2 } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import type { AgencyType } from '@/lib/agencies';

interface AgencyFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  countries: string[];
  selectedCountry: string;
  onCountryChange: (value: string) => void;
  cities: string[];
  selectedCity: string;
  onCityChange: (value: string) => void;
  selectedType: 'ALL' | AgencyType;
  onTypeChange: (value: 'ALL' | AgencyType) => void;
  resultsCount?: number; // ✅ Nouveau : compteur de résultats
}

export function AgencyFilters({
  search,
  onSearchChange,
  countries,
  selectedCountry,
  onCountryChange,
  cities,
  selectedCity,
  onCityChange,
  selectedType,
  onTypeChange,
  resultsCount,
}: AgencyFiltersProps) {
  const [localSearch, setLocalSearch] = useState(search);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // ✅ Synchroniser avec le parent si changé ailleurs
  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  // ✅ Debounce : attendre 300ms après la dernière frappe
  const handleSearchChange = (value: string) => {
    setLocalSearch(value);
    
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    
    debounceTimer.current = setTimeout(() => {
      onSearchChange(value);
    }, 300);
  };

  // ✅ Reset de la recherche
  const clearSearch = () => {
    setLocalSearch('');
    onSearchChange('');
    inputRef.current?.focus();
  };

  // ✅ Raccourci clavier Ctrl+K pour focus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && isFocused) {
        inputRef.current?.blur();
        clearSearch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFocused]);

  // Cleanup timer
  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  return (
    <div className="bg-white border-b border-border sticky top-[72px] z-20 shadow-soft">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col lg:flex-row gap-3">
          
          {/* ✅ RECHERCHE AMÉLIORÉE */}
          <div className={`relative flex-1 transition-all duration-200 ${isFocused ? 'ring-2 ring-primary/20 rounded-lg' : ''}`}>
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${isFocused ? 'text-primary' : 'text-muted'}`} />
            <input
              ref={inputRef}
              type="text"
              value={localSearch}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Rechercher par nom, ville, adresse, téléphone..."
              className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-border bg-white text-secondary text-sm focus:outline-none focus:border-primary"
            />
            
            {/* Bouton effacer (apparaît quand il y a du texte) */}
            {localSearch && (
              <button
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full bg-gray-200 hover:bg-gray-300 transition-colors"
                title="Effacer la recherche (Échap)"
              >
                <X className="w-3 h-3 text-gray-600" />
              </button>
            )}
            
            {/* Badge Ctrl+K (visible au focus) */}
            {isFocused && !localSearch && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 border border-gray-200">
                <span className="text-[10px] text-gray-500 font-mono">Ctrl+K</span>
              </div>
            )}
          </div>

          {/* Compteur de résultats */}
          {resultsCount !== undefined && (
            <div className="flex items-center px-3 py-2 bg-primary/10 rounded-lg border border-primary/20">
              <span className="text-xs font-semibold text-primary">
                {resultsCount} résultat{resultsCount > 1 ? 's' : ''}
              </span>
            </div>
          )}

          {/* Dropdown Pays */}
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
            <select
              value={selectedCountry}
              onChange={(e) => onCountryChange(e.target.value)}
              className="pl-9 pr-4 py-2.5 rounded-lg border border-border bg-white text-secondary text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent cursor-pointer min-w-[150px] appearance-none"
            >
              <option value="">Tous les pays</option>
              {countries.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown Ville */}
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
            <select
              value={selectedCity}
              onChange={(e) => onCityChange(e.target.value)}
              disabled={!selectedCountry}
              className="pl-9 pr-4 py-2.5 rounded-lg border border-border bg-white text-secondary text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent cursor-pointer min-w-[150px] disabled:bg-surface disabled:cursor-not-allowed appearance-none"
            >
              <option value="">Toutes les villes</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          {/* Boutons type */}
          <div className="flex gap-2">
            <button
              onClick={() => onTypeChange('ALL')}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                selectedType === 'ALL'
                  ? 'bg-secondary text-white shadow-soft scale-105'
                  : 'bg-white border border-border text-secondary hover:bg-surface'
              }`}
            >
              Tout
            </button>
            <button
              onClick={() => onTypeChange('AGENCY')}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                selectedType === 'AGENCY'
                  ? 'bg-secondary text-white shadow-soft scale-105'
                  : 'bg-white border border-border text-secondary hover:bg-surface'
              }`}
            >
              Agences
            </button>
            <button
              onClick={() => onTypeChange('DEPOT')}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                selectedType === 'DEPOT'
                  ? 'bg-secondary text-white shadow-soft scale-105'
                  : 'bg-white border border-border text-secondary hover:bg-surface'
              }`}
            >
              Dépôts
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}