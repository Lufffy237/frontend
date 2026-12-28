'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Phone, Mail, Clock, X, Building2, Warehouse, ChevronRight } from 'lucide-react';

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
}

interface CountryData {
  id: string;
  name: string;
  agencies: Agency[];
}

function normalizeCountryId(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const ALL_COUNTRIES = [
  { id: 'tchad', displayName: 'TCHAD' },
  { id: 'cameroun', displayName: 'CAMEROUN' },
  { id: 'guinee-equatoriale', displayName: 'GUINÉE ÉQUATORIALE' },
  { id: 'gabon', displayName: 'GABON' },
  { id: 'congo', displayName: 'CONGO' },
];

// ============================================================
// 🗺️ PATHS — tracés calqués sur les images (repère 0-100)
// ============================================================
const COUNTRY_PATHS: Record<string, string> = {
  'tchad': 'M35,8 L55,5 L70,8 L80,15 L88,30 L92,50 L90,75 L85,100 L75,125 L65,145 L55,160 L45,168 L35,165 L28,155 L22,140 L18,120 L15,95 L15,70 L18,45 L25,25 Z',

  // ✅ CAMEROUN — pointe nord, diagonale ouest, bosse verte, encoche droite, queue sud-est
  'cameroun': 'M71.5,0 L73.5,5 L75.5,10 L76.5,16 L77.5,21 L79.5,25 L82.5,27.5 L83,30.5 L81.5,33 L83.5,38 L87,45 L92,50 L93,54 L91.5,58.5 L88,61.5 L80,63 L79.5,65.5 L84,68.5 L88,71 L87.5,75 L86,79 L88.5,85 L92,93 L96,103 L99,112 L99,119 L93,116.5 L86,115.5 L78,115 L70,114.5 L66,115.5 L58,114.5 L48,114.5 L40,115 L33.5,115.5 L28,115.5 L21,115.5 L18.5,112.5 L16.5,108.5 L15.5,101.5 L12,99.5 L7,96.5 L3,92.5 L1,88.5 L0.5,86 L2.5,83.5 L1.5,80.5 L3.5,78 L6.5,74.5 L10.5,70.5 L15.5,67.5 L20.5,65.5 L25.5,63.5 L28.5,66.5 L32,68.5 L33.5,69.5 L37,64 L41,58 L45,52 L49.5,46 L54,40.5 L58.5,35 L62.5,30 L66,25.5 L68,21 L69.5,15.5 L70.5,10 L71,5 Z',

  // ✅ GUINÉE ÉQUATORIALE — parallélogramme incliné, encoche, coin bas-gauche
  'guinee-equatoriale': 'M0,16 L8,11 L18,9 L26,9 L27,7 L34,7 L44,5 L56,4 L68,2.5 L80,1.5 L92,0.5 L98,0 L100,6 L101,18 L100,32 L99,46 L97,58 L95,68 L92,74 L84,78 L74,82 L64,86 L56,90 L52,95 L48,91 L42,93 L36,94 L30,96 L24,99 L18,100 L12,98 L7,94 L4,88 L3,80 L2,70 L3,60 L2,50 L3,40 L2,30 L1,22 Z',

  // ✅ GABON — bosse nord, pointe-cape à gauche, encoche verticale au sud
  'gabon': 'M59,1 L82,1 L84,7 L88,12 L87,20 L92,25 L96,31 L99,39 L100,48 L98,58 L94,68 L89,79 L84,88 L78,94 L70,96 L63,95 L61,94 L60,80 L57,78 L55,92 L48,97 L40,99 L31,99 L24,96 L19,89 L17,80 L13,71 L9,62 L6,56 L0,53 L5,50 L8,45 L10,38 L13,32 L16,28 L27,26 L41,25 L58,24 L58,8 Z',

  // ✅ CONGO — corne inclinée, renflement gauche, crochet côtier, escalier droit
  'congo': 'M40,8 L44,4 L48,3 L52,6 L56,10 L60,14 L64,18 L67,22 L69,27 L71,32 L73,37 L75,42 L77,47 L78,52 L76,55 L78,58 L76,61 L78,64 L76,67 L78,70 L75,73 L72,76 L69,79 L66,82 L62,86 L58,90 L54,94 L50,97 L46,99 L42,98 L38,95 L34,93 L30,92 L26,90 L22,88 L18,86 L14,84 L10,82 L7,79 L9,76 L13,74 L17,72 L14,68 L10,64 L7,60 L5,56 L6,52 L9,48 L13,44 L17,40 L21,36 L25,32 L29,28 L33,24 L36,19 L38,14 Z',
};

// ============================================================
// 🎨 COULEURS D'EXTRUSION PAR PAYS (profonde → surface)
// ============================================================
const EXTRUSION_COLORS: Record<string, string[]> = {
  'tchad':                ['#001233', '#001d52', '#002868', '#003380', '#003d99'],
  'cameroun':             ['#0a5c36', '#0d6b40', '#107a4a', '#138954', '#16985e'],
  'guinee-equatoriale':   ['#3d2817', '#5a3d22', '#7a5430', '#9a6d3e', '#b8874d'],
  'gabon':                ['#005c2b', '#006b32', '#007a38', '#008940', '#009e49'],
  'congo':                ['#003d1b', '#004d22', '#005c29', '#006b30', '#007a37'],
};

// Profondeurs des couches (identiques au modèle Cameroun)
const EXTRUSION_Z = [-15, -12, -9, -6, -3];

// ============================================================
// 🏳️ DRAPEAUX
// ============================================================
const COUNTRY_FLAGS: Record<string, {
  viewBox: string;
  width: number;
  height: number;
  render: () => JSX.Element;
}> = {
  'tchad': {
    viewBox: '0 0 100 180',
    width: 110,
    height: 180,
    render: () => (
      <>
        <rect x="0" y="0" width="33.3" height="180" fill="#002664" />
        <rect x="33.3" y="0" width="33.4" height="180" fill="#FECB00" />
        <rect x="66.7" y="0" width="33.3" height="180" fill="#C60C30" />
      </>
    ),
  },
  'cameroun': {
    viewBox: '0 0 100 120',
    width: 105,
    height: 126,
    render: () => (
      <>
        <rect x="0" y="0" width="33.5" height="120" fill="#007A3D" />
        <rect x="33.5" y="0" width="33" height="120" fill="#CE1126" />
        <rect x="66.5" y="0" width="33.5" height="120" fill="#FCD116" />
        <polygon
          points="50,62 53.3,71.5 63.3,71.7 55.3,77.7 58.2,87.3 50,81.6 41.8,87.3 44.7,77.7 36.7,71.7 46.7,71.5"
          fill="#FCD116"
        />
      </>
    ),
  },
  'guinee-equatoriale': {
    viewBox: '0 0 100 100',
    width: 120,
    height: 92,
    render: () => (
      <>
        <rect x="0" y="0" width="100" height="40" fill="#3E9A4D" />
        <rect x="0" y="40" width="100" height="29" fill="#FFFFFF" />
        <rect x="0" y="69" width="100" height="31" fill="#CE1126" />
        <polygon points="0,0 26,50 0,100" fill="#0073CE" />
        <rect x="40" y="42" width="15" height="13" fill="#FFFFFF" stroke="#B0B0B0" strokeWidth="0.6" />
        <rect x="46" y="48" width="2" height="6" fill="#8B5A2B" />
        <circle cx="47" cy="46.5" r="3.6" fill="#2E7D32" />
        <circle cx="38" cy="37.5" r="1.1" fill="#FCD116" />
        <circle cx="42" cy="36" r="1.1" fill="#FCD116" />
        <circle cx="46" cy="35.4" r="1.1" fill="#FCD116" />
        <circle cx="50" cy="35.4" r="1.1" fill="#FCD116" />
        <circle cx="54" cy="36" r="1.1" fill="#FCD116" />
        <circle cx="58" cy="37.5" r="1.1" fill="#FCD116" />
      </>
    ),
  },
  'gabon': {
    viewBox: '0 0 100 100',
    width: 96,
    height: 96,
    render: () => (
      <>
        <rect x="0" y="0" width="100" height="49" fill="#009E49" />
        <rect x="0" y="49" width="100" height="25" fill="#FCD116" />
        <rect x="0" y="74" width="100" height="26" fill="#3A75C4" />
      </>
    ),
  },
  // ✅ DRAPEAU CONGO-BRAZZAVILLE — diagonale vert/jaune/rouge
  'congo': {
    viewBox: '0 0 100 105',
    width: 100,
    height: 105,
    render: () => (
      <>
        <rect x="0" y="0" width="100" height="105" fill="#009543" />
        <polygon points="0,105 100,0 100,105" fill="#DC241F" />
        <polygon points="0,75 75,0 100,0 0,105" fill="#FBDE4A" />
      </>
    ),
  },
};

// ============================================================
// 🗺️ COMPOSANT CARTE 3D — moteur identique au modèle Cameroun
// ============================================================
interface Country3DMapProps {
  countryId: string;
  countryName: string;
  agencyCount: number;
  onClick: () => void;
  animationDelay: number;
}

function Country3DMap({ countryId, countryName, agencyCount, onClick, animationDelay }: Country3DMapProps) {
  const path = COUNTRY_PATHS[countryId];
  const flag = COUNTRY_FLAGS[countryId];

  if (!path || !flag) return null;

  const { viewBox, width, height, render } = flag;
  const colors = EXTRUSION_COLORS[countryId] ?? EXTRUSION_COLORS['guinee-equatoriale'];

  return (
    <motion.div
      className="absolute cursor-pointer group hidden md:block"
      style={{ width: `${width}px`, height: `${height}px` }}
      initial={{ opacity: 0, scale: 0 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: animationDelay }}
      onClick={onClick}
    >
      {/* Scène : perspective 1200px (classe CSS .scene-3d)
          Le scale du hover est ici pour ne PAS entrer en conflit
          avec l'animation float qui contrôle le transform de .map-3d */}
      <div className="scene-3d w-full h-full transition-transform duration-500 ease-out group-hover:scale-110">

        {/* Conteneur 3D animé — rotation + flottement via la classe CSS */}
        <div
          className="map-3d animate-float relative w-full h-full"
          style={{ animationDelay: `${animationDelay}s` }}
        >

          {/* ===== OMBRE PORTÉE AU SOL ===== */}
          <div className="layer-3d shadow-ground-3d pointer-events-none">
            <svg viewBox={viewBox} className="w-full h-full">
              <path d={path} fill="rgba(0,0,0,0.6)" />
            </svg>
          </div>

          {/* ===== COUCHES D'EXTRUSION (épaisseur) ===== */}
          {EXTRUSION_Z.map((z, idx) => (
            <div
              key={idx}
              className="layer-3d"
              style={{ transform: `translateZ(${z}px)` }}
            >
              <svg viewBox={viewBox} className="w-full h-full">
                <path d={path} fill={colors[idx]} />
              </svg>
            </div>
          ))}

          {/* ===== COUCHE SUPÉRIEURE — DRAPEAU ===== */}
          <div
            className="layer-3d top-layer-3d"
            style={{ filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.2))' }}
          >
            <svg viewBox={viewBox} className="w-full h-full">
              <defs>
                <clipPath id={`clip-${countryId}`}>
                  <path d={path} />
                </clipPath>
                <linearGradient id={`shine-${countryId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.3)" />
                  <stop offset="50%" stopColor="rgba(255,255,255,0.05)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.1)" />
                </linearGradient>
              </defs>

              <g clipPath={`url(#clip-${countryId})`}>
                {render()}
                <rect x="0" y="0" width="100%" height="100%" fill={`url(#shine-${countryId})`} />
              </g>

              <path
                d={path}
                fill="none"
                stroke="rgba(0,0,0,0.15)"
                strokeWidth="1.5"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* ===== ÉTIQUETTE DU PAYS ===== */}
      <motion.div
        className="absolute bg-white rounded-md shadow-xl px-3 py-1.5 whitespace-nowrap pointer-events-none"
        style={{ left: '50%', transform: 'translateX(-50%)', top: '-15px' }}
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: animationDelay + 0.4 }}
      >
        <div className="absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-white"></div>
        <div className="text-[7px] md:text-[8px] text-gray-500 font-bold uppercase tracking-wider leading-tight">
          Élégance Pressing
        </div>
        <div className="text-xs md:text-sm font-extrabold text-gray-900 leading-tight">
          {countryName}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ============================================================
// 📱 COMPOSANT LISTE MOBILE
// ============================================================
interface CountryListItemProps {
  countryId: string;
  countryName: string;
  agencyCount: number;
  onClick: () => void;
  animationDelay: number;
}

function CountryListItem({ countryId, countryName, agencyCount, onClick, animationDelay }: CountryListItemProps) {
  const flag = COUNTRY_FLAGS[countryId];
  if (!flag) return null;
  const { viewBox, render } = flag;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay: animationDelay }}
      className="md:hidden"
    >
      <button
        onClick={onClick}
        className="w-full bg-white rounded-xl shadow-soft border border-border p-4 flex items-center gap-4 hover:shadow-medium transition-all active:scale-98 group"
      >
        <div className="w-16 h-12 flex-shrink-0 rounded-lg overflow-hidden shadow-sm">
          <svg viewBox={viewBox} className="w-full h-full">
            <g>{render()}</g>
          </svg>
        </div>
        <div className="flex-1 text-left">
          <h3 className="font-bold text-secondary text-sm md:text-base">{countryName}</h3>
          <p className="text-xs text-muted mt-0.5">
            {agencyCount} agence{agencyCount > 1 ? 's' : ''}
          </p>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-[#FF6600] group-hover:translate-x-1 transition-all" />
      </button>
    </motion.div>
  );
}

// ============================================================
// 🌍 COMPOSANT PRINCIPAL
// ============================================================
export function NetworkSection() {
  const [dbCountries, setDbCountries] = useState<CountryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);

  useEffect(() => {
    const fetchAgencies = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const res = await fetch(`${apiUrl}/api/agencies/public`);
        const data = await res.json();
        if (data.success) {
          const grouped = data.data.reduce((acc: Record<string, Agency[]>, agency: Agency) => {
            const key = normalizeCountryId(agency.country);
            if (!acc[key]) acc[key] = [];
            acc[key].push(agency);
            return acc;
          }, {} as Record<string, Agency[]>);

          const countriesList: CountryData[] = (Object.entries(grouped) as [string, Agency[]][]).map(([id, agencies]) => ({
            id,
            name: (agencies[0]?.country || id).toUpperCase(),
            agencies,
          }));

          setDbCountries(countriesList);
        }
      } catch (error) {
        console.error('Erreur de chargement:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgencies();
  }, []);

  const countriesWithAgencies = ALL_COUNTRIES.map((c) => {
    const match = dbCountries.find((db) => db.id === c.id);
    return { ...c, agencies: match ? match.agencies : [] };
  });

  const countryPositions: Record<string, { x: number; y: number }> = {
    'tchad': { x: 78, y: 18 },
    'cameroun': { x: 58, y: 48 },
    'guinee-equatoriale': { x: 18, y: 42 },
    'gabon': { x: 35, y: 78 },
    'congo': { x: 72, y: 78 },
  };

  const groupByCity = (agencies: Agency[]) => {
    return agencies.reduce((acc, agency) => {
      const city = agency.city;
      if (!acc[city]) acc[city] = { agencies: [], depots: [] };
      if (agency.type === 'AGENCY') acc[city].agencies.push(agency);
      else acc[city].depots.push(agency);
      return acc;
    }, {} as Record<string, { agencies: Agency[]; depots: Agency[] }>);
  };

  if (loading) {
    return (
      <section className="py-20 bg-gradient-to-b from-gray-200 to-gray-400">
        <div className="max-w-6xl mx-auto text-center">
          <div className="animate-spin w-12 h-12 border-4 border-[#FF6600] border-t-transparent rounded-full mx-auto"></div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-20 md:py-28 bg-gradient-to-b from-gray-200 via-gray-300 to-gray-400 relative overflow-hidden min-h-[700px]">
      {/* Fond carte du monde */}
      <div className="absolute inset-0 opacity-30">
        <svg viewBox="0 0 1200 700" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <g fill="#999" opacity="0.5">
            <path d="M50,100 Q150,50 250,80 T400,100 Q350,150 300,200 T200,250 Q100,200 50,150 Z" />
            <path d="M250,280 Q300,270 350,300 T400,400 Q380,500 320,580 Q280,550 260,450 T250,280 Z" />
            <path d="M500,80 Q550,60 620,80 T700,100 Q680,150 620,170 T550,160 Q510,130 500,80 Z" />
            <path d="M520,200 Q580,180 640,200 T700,280 Q720,380 680,480 Q640,540 600,520 Q560,450 540,350 T520,200 Z" />
            <path d="M700,80 Q800,60 900,100 T1050,150 Q1100,200 1050,280 Q950,300 850,280 T700,200 Z" />
            <path d="M900,400 Q980,380 1050,420 T1100,500 Q1050,540 980,520 T900,450 Z" />
          </g>
          <g stroke="#aaa" strokeWidth="0.5" opacity="0.3" fill="none">
            <path d="M0,150 Q300,130 600,150 T1200,150" />
            <path d="M0,300 Q300,280 600,300 T1200,300" />
            <path d="M0,450 Q300,430 600,450 T1200,450" />
            <path d="M200,0 Q220,200 200,400 T180,700" />
            <path d="M500,0 Q520,200 500,400 T480,700" />
            <path d="M800,0 Q820,200 800,400 T780,700" />
          </g>
        </svg>
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12 md:mb-16"
        >
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#FF6600] uppercase tracking-tight">
            NOUS Y SOMMES
          </h2>
          <p className="text-sm md:text-base text-gray-600 mt-4 italic">
            Cliquez sur un pays pour voir nos agences
          </p>
        </motion.div>

        {/* VERSION MOBILE */}
        <div className="md:hidden space-y-3">
          {countriesWithAgencies.map((country, index) => (
            <CountryListItem
              key={country.id}
              countryId={country.id}
              countryName={country.displayName}
              agencyCount={country.agencies.length}
              onClick={() => setSelectedCountry({ id: country.id, name: country.displayName, agencies: country.agencies })}
              animationDelay={index * 0.1}
            />
          ))}
        </div>

        {/* VERSION DESKTOP : cartes 3D */}
        <div className="hidden md:block relative aspect-[4/3] max-w-4xl mx-auto">
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
            {[
              ['tchad', 'cameroun'],
              ['cameroun', 'guinee-equatoriale'],
              ['cameroun', 'gabon'],
              ['cameroun', 'congo'],
              ['gabon', 'congo'],
              ['guinee-equatoriale', 'gabon'],
            ].map(([from, to], idx) => {
              const fromPos = countryPositions[from];
              const toPos = countryPositions[to];
              if (!fromPos || !toPos) return null;
              return (
                <motion.line
                  key={`${from}-${to}`}
                  x1={`${fromPos.x}%`}
                  y1={`${fromPos.y}%`}
                  x2={`${toPos.x}%`}
                  y2={`${toPos.y}%`}
                  stroke="white"
                  strokeWidth="1.5"
                  strokeDasharray="6,6"
                  opacity="0.6"
                  initial={{ pathLength: 0, opacity: 0 }}
                  whileInView={{ pathLength: 1, opacity: 0.6 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.5, delay: 0.3 + idx * 0.1 }}
                />
              );
            })}
          </svg>

          {countriesWithAgencies.map((country, index) => {
            const pos = countryPositions[country.id];
            if (!pos) return null;
            return (
              <div
                key={country.id}
                className="absolute"
                style={{ left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, -50%)', zIndex: 10 }}
              >
                <Country3DMap
                  countryId={country.id}
                  countryName={country.displayName}
                  agencyCount={country.agencies.length}
                  onClick={() => setSelectedCountry({ id: country.id, name: country.displayName, agencies: country.agencies })}
                  animationDelay={index * 0.15}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Modale */}
      <AnimatePresence>
        {selectedCountry && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedCountry(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 25 }}
              className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#FF6600] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold">{selectedCountry.name}</h3>
                  <p className="text-sm opacity-90">
                    {selectedCountry.agencies.length} implantation{selectedCountry.agencies.length > 1 ? 's' : ''}
                  </p>
                </div>
                <button onClick={() => setSelectedCountry(null)} className="p-2 hover:bg-white/20 rounded-lg transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
                {selectedCountry.agencies.length === 0 ? (
                  <p className="text-muted text-center py-8">Aucune agence publiée pour ce pays pour le moment.</p>
                ) : (
                  Object.entries(groupByCity(selectedCountry.agencies)).map(([city, data]) => (
                    <div key={city} className="mb-8 last:mb-0">
                      <h4 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2 pb-2 border-b-2 border-[#FF6600]">
                        <MapPin className="w-5 h-5 text-[#FF6600]" />
                        {city}
                      </h4>

                      {data.agencies.length > 0 && (
                        <div className="mb-4">
                          <h5 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2 uppercase tracking-wide">
                            <Building2 className="w-4 h-4 text-[#FF6600]" />
                            Agences ({data.agencies.length})
                          </h5>
                          <div className="grid md:grid-cols-2 gap-3">
                            {data.agencies.map((agency) => (
                              <div key={agency.id} className="border-l-4 border-[#FF6600] bg-gray-50 rounded-r-lg p-4 hover:shadow-md transition-shadow">
                                <h6 className="font-bold text-gray-900 mb-2">{agency.name}</h6>
                                <p className="text-sm text-gray-600 mb-2 flex items-start gap-2">
                                  <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0 text-[#FF6600]" />
                                  {agency.address}
                                </p>
                                <div className="space-y-1 text-xs text-gray-600">
                                  {agency.phone && (
                                    <div className="flex items-center gap-2">
                                      <Phone className="w-3 h-3 text-[#FF6600]" />
                                      <a href={`tel:${agency.phone}`} className="hover:text-[#FF6600] font-medium">{agency.phone}</a>
                                    </div>
                                  )}
                                  {agency.email && (
                                    <div className="flex items-center gap-2">
                                      <Mail className="w-3 h-3 text-[#FF6600]" />
                                      <a href={`mailto:${agency.email}`} className="hover:text-[#FF6600] truncate">{agency.email}</a>
                                    </div>
                                  )}
                                  {agency.hours && (
                                    <div className="flex items-center gap-2">
                                      <Clock className="w-3 h-3 text-[#FF6600]" />
                                      <span>{agency.hours}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {data.depots.length > 0 && (
                        <div>
                          <h5 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2 uppercase tracking-wide">
                            <Warehouse className="w-4 h-4 text-[#FF6600]" />
                            Dépôts ({data.depots.length})
                          </h5>
                          <div className="grid md:grid-cols-2 gap-3">
                            {data.depots.map((depot) => (
                              <div key={depot.id} className="border-l-4 border-gray-600 bg-gray-50 rounded-r-lg p-4 hover:shadow-md transition-shadow">
                                <h6 className="font-bold text-gray-900 mb-2">{depot.name}</h6>
                                <p className="text-sm text-gray-600 mb-2 flex items-start gap-2">
                                  <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0 text-gray-600" />
                                  {depot.address}
                                </p>
                                <div className="space-y-1 text-xs text-gray-600">
                                  {depot.phone && (
                                    <div className="flex items-center gap-2">
                                      <Phone className="w-3 h-3 text-gray-600" />
                                      <a href={`tel:${depot.phone}`} className="hover:text-[#FF6600] font-medium">{depot.phone}</a>
                                    </div>
                                  )}
                                  {depot.hours && (
                                    <div className="flex items-center gap-2">
                                      <Clock className="w-3 h-3 text-gray-600" />
                                      <span>{depot.hours}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}