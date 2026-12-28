'use client';

import { useEffect, useRef } from 'react';
import { motion, animate, useInView } from 'framer-motion';

/* ============================================================
   COMPTEUR ANIMÉ (count-up) — se rejoue à chaque actualisation
   ============================================================ */
function CountUp({
  to,
  suffix = '',
  duration = 1.8,
  delay = 0,
}: {
  to: number;
  suffix?: string;
  duration?: number;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    el.textContent = `0${suffix}`;

    const controls = animate(0, to, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = `${Math.round(v)}${suffix}`;
      },
    });

    return () => controls.stop();
  }, [inView, to, suffix, duration, delay]);

  return <span ref={ref}>0{suffix}</span>;
}

/* Chiffre + suffixe séparés pour l'animation */
const stats = [
  { to: 35, suffix: '+',     label: "ANNÉES D'EXPÉRIENCE" },
  { to: 5,  suffix: '',      label: 'Pays' },
  { to: 15, suffix: '+',     label: 'Provinces' },
  { to: 40, suffix: '+',     label: 'Agences' },
  { to: 10, suffix: 'Mrds+', label: 'Pièces nettoyées' },
];

/* ============================================================
   SILHOUETTE AFRIQUE (inchangée)
   ============================================================ */
const AFRICA_PATH =
  'M27,7 C31,5 36,5 40,6 C44,5 48,4 52,5 C56,6 60,7 63,9 C66,10 69,11 71,13 ' +
  'L74,10 L77,11 L76,15 L72,16 C74,20 77,24 80,28 C83,32 86,35 89,38 L93,41 ' +
  'C91,45 88,47 85,49 C82,52 80,55 78,59 C77,63 76,67 75,71 C74,76 73,81 71,86 ' +
  'C69,91 66,95 62,98 C58,101 54,102 51,100 C48,98 46,95 45,91 C44,87 43,83 42,79 ' +
  'C41,75 40,71 39,68 C38,65 37,63 36,61 C34,60 32,60 30,59 C28,58 26,57 25,55 ' +
  'C24,53 23,52 22,51 C21,50 20,49 19,48 C18,47 17,46 16,45 C15,44 14,43 14,41 ' +
  'L11,40 C12,37 13,34 14,31 C15,27 16,23 17,19 C19,15 22,11 25,9 C26,8 26,8 27,7 Z';

const MADAGASCAR_PATH =
  'M84,72 C87,70 89,73 89,78 C89,84 87,90 84,92 C82,93 81,90 81,85 C81,79 82,74 84,72 Z';

const ISLANDS: [number, number, number][] = [
  [13, 13, 0.9], [6, 38, 0.8], [33, 60, 0.7], [79, 77, 0.8], [92, 88, 0.7], [95, 30, 0.6],
];

const BORDERS = [
  'M18,18 C26,20 36,18 46,19 C54,20 62,22 70,24',
  'M14,38 C22,40 30,39 38,42 C46,45 54,44 62,46',
  'M19,50 C27,52 35,50 43,54 C51,58 59,56 67,58',
  'M43,54 C45,64 43,74 41,84',
  'M62,46 C64,56 66,66 68,76 C70,86 72,94 74,100',
  'M36,84 C44,86 52,84 60,88 C66,91 70,95 74,98',
  'M51,100 C56,92 60,90 66,88',
];

const ORANGE_EXTRUSION = [
  { z: -22, color: '#4a1e00' },
  { z: -17, color: '#6b2c00' },
  { z: -12, color: '#8f3c00' },
  { z: -7,  color: '#b84e00' },
  { z: -3,  color: '#e05f00' },
];

/* ============================================================
   CARTE 3D AFRIQUE (inchangée)
   ============================================================ */
function Africa3D() {
  return (
    <div className="scene-3d" style={{ width: 270, height: 310 }}>
      <div className="map-3d-globe animate-float relative w-full h-full">

        <div className="layer-3d shadow-ground-3d pointer-events-none" style={{ opacity: 0.28 }}>
          <svg viewBox="0 0 100 115" className="w-full h-full">
            <path d={AFRICA_PATH} fill="rgba(0,0,0,0.5)" />
            <path d={MADAGASCAR_PATH} fill="rgba(0,0,0,0.5)" />
          </svg>
        </div>

        {ORANGE_EXTRUSION.map((l, i) => (
          <div key={i} className="layer-3d" style={{ transform: `translateZ(${l.z}px)` }}>
            <svg viewBox="0 0 100 115" className="w-full h-full">
              <path d={AFRICA_PATH} fill={l.color} />
              <path d={MADAGASCAR_PATH} fill={l.color} />
            </svg>
          </div>
        ))}

        <div className="layer-3d top-layer-3d orange-glow">
          <svg viewBox="0 0 100 115" className="w-full h-full">
            <defs>
              <clipPath id="africa-clip">
                <path d={AFRICA_PATH} />
                <path d={MADAGASCAR_PATH} />
              </clipPath>
              <linearGradient id="orangeBase" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#FFB347" />
                <stop offset="30%" stopColor="#FF8C1A" />
                <stop offset="60%" stopColor="#FF6600" />
                <stop offset="100%" stopColor="#D14E00" />
              </linearGradient>
              <filter id="crumple" x="-10%" y="-10%" width="120%" height="120%">
                <feTurbulence type="fractalNoise" baseFrequency="0.028 0.045" numOctaves="5" seed="12" result="n" />
                <feSpecularLighting in="n" surfaceScale="5" specularConstant="0.8" specularExponent="20" lightingColor="#FFE0B0" result="s">
                  <feDistantLight azimuth="230" elevation="40" />
                </feSpecularLighting>
                <feComposite in="s" in2="SourceAlpha" operator="in" result="sIn" />
                <feMerge>
                  <feMergeNode in="SourceGraphic" />
                  <feMergeNode in="sIn" />
                </feMerge>
              </filter>
              <linearGradient id="africaShine" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.30)" />
                <stop offset="45%" stopColor="rgba(255,255,255,0.05)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.20)" />
              </linearGradient>
            </defs>

            <g clipPath="url(#africa-clip)">
              <rect x="0" y="0" width="100" height="115" fill="url(#orangeBase)" />
              <rect x="0" y="0" width="100" height="115" fill="url(#orangeBase)" filter="url(#crumple)" opacity="0.85" />
              <g stroke="rgba(80,30,0,0.5)" strokeWidth="0.55" fill="none">
                {BORDERS.map((d, i) => <path key={i} d={d} />)}
              </g>
              <rect x="0" y="0" width="100" height="115" fill="url(#africaShine)" />
            </g>

            <path d={AFRICA_PATH} fill="none" stroke="rgba(255,220,150,0.9)" strokeWidth="0.7" />
            <path d={MADAGASCAR_PATH} fill="none" stroke="rgba(255,220,150,0.9)" strokeWidth="0.7" />
            <g fill="#FF8C1A">
              {ISLANDS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   COMPOSANT PRINCIPAL
   ============================================================ */
export function AfricaGlobe() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="relative z-10 w-full mt-12 bg-white"   /* ← overflow-hidden retiré pour le full-bleed */
    >
      {/* ===== Globe ===== */}
      <div className="relative w-full flex justify-center pt-8">
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="xMidYMid meet"
          className="w-full max-w-[760px] h-auto"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="oceanGrad" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#f2f7fc" />
              <stop offset="100%" stopColor="#d6e6f6" />
            </radialGradient>
            <radialGradient id="shadeGrad" cx="50%" cy="42%" r="62%">
              <stop offset="70%" stopColor="rgba(0,0,0,0)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.12)" />
            </radialGradient>
            <clipPath id="globeClip">
              <circle cx="500" cy="500" r="460" />
            </clipPath>
          </defs>

          <circle cx="500" cy="500" r="460" fill="url(#oceanGrad)" />

          <g clipPath="url(#globeClip)">
            <g stroke="#c2d6ec" fill="none" strokeWidth="0.9" opacity="0.5">
              <line x1="40" y1="500" x2="960" y2="500" />
              <ellipse cx="500" cy="500" rx="460" ry="150" />
              <ellipse cx="500" cy="500" rx="460" ry="320" />
              <ellipse cx="500" cy="500" rx="150" ry="460" />
              <ellipse cx="500" cy="500" rx="320" ry="460" />
            </g>

            <g fill="#eef2f6" stroke="#dde5ee" strokeWidth="0.6">
              <path d="M440,150 L540,140 L565,190 L540,235 L475,240 L445,200 Z" />
              <g stroke="#dde5ee" strokeWidth="0.6" fill="none" opacity="0.9">
                <path d="M455,165 C480,175 505,170 530,180" />
                <path d="M450,195 C478,205 505,200 535,212" />
                <path d="M465,222 C490,230 510,225 532,232" />
              </g>
              <path d="M575,180 L720,200 L760,320 L660,370 L585,320 L565,250 Z" />
              <g stroke="#dde5ee" strokeWidth="0.6" fill="none" opacity="0.9">
                <path d="M600,210 C645,225 690,220 730,240" />
                <path d="M610,255 C650,270 695,265 735,285" />
                <path d="M620,300 C655,312 690,308 720,320" />
              </g>
              <path d="M120,430 L200,420 L225,510 L195,620 L135,665 L105,570 L110,490 Z" />
              <g stroke="#dde5ee" strokeWidth="0.6" fill="none" opacity="0.9">
                <path d="M140,450 C165,465 185,460 210,475" />
                <path d="M135,505 C160,520 185,515 215,530" />
                <path d="M130,560 C155,575 175,570 200,585" />
              </g>
              <path d="M420,300 L560,295 L600,370 L580,470 L605,555 L525,625 L455,595 L425,500 L418,400 Z" />
            </g>
          </g>

          <circle cx="500" cy="500" r="460" fill="url(#shadeGrad)" />
          <circle cx="500" cy="500" r="460" fill="none" stroke="#c7d8e8" strokeWidth="1.2" />
        </svg>

        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="absolute left-1/2 top-[47%] -translate-x-1/2 -translate-y-1/2"
          style={{ zIndex: 5 }}
        >
          <Africa3D />
        </motion.div>
      </div>

      {/* ===== Barre NOIRE pleine largeur (bord à bord) ===== */}
      <div
        className="relative z-20 bg-[#141414]"
        style={{ width: '100vw', marginLeft: 'calc(50% - 50vw)' }}
      >
        <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 text-center">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
            >
              <div className="text-2xl md:text-3xl font-extrabold text-[#FF6600] leading-tight tabular-nums">
                <CountUp to={s.to} suffix={s.suffix} delay={i * 0.08} />
              </div>
              <div className="text-[11px] md:text-xs text-gray-300 uppercase tracking-wide mt-1">
                {s.label}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}