import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onDone: () => void;
  durationMs?: number;
}

export function LoadingScreen({ onDone, durationMs = 3000 }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setProgress(p);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setFading(true);
        window.setTimeout(onDone, 320);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, onDone]);

  const pct = Math.round(progress * 100);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 90% 80% at 50% 18%, #0e7ea8 0%, #063d61 48%, #031928 100%)',
      }}
      aria-label="Fish World yükleniyor"
    >
      {/* Subtle rising bubbles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-45">
        <span className="absolute left-[14%] bottom-[-20px] w-3 h-3 rounded-full bg-sky-200/70 animate-[ping_2.8s_infinite]" />
        <span className="absolute left-[28%] bottom-[12%] w-2 h-2 rounded-full bg-cyan-100/80 animate-[bounce_3.1s_infinite]" />
        <span className="absolute right-[22%] bottom-[18%] w-2.5 h-2.5 rounded-full bg-sky-100/75 animate-[bounce_2.5s_infinite]" />
        <span className="absolute right-[12%] top-[28%] w-3.5 h-3.5 rounded-full bg-cyan-200/60 animate-[pulse_2.2s_infinite]" />
      </div>

      {/* Animated Swimming Fish Emblem */}
      <div className="relative mb-5">
        <div
          className="absolute inset-0 rounded-full blur-2xl opacity-55"
          style={{ background: 'radial-gradient(circle, #38bdf8 0%, rgba(56,189,248,0) 70%)' }}
        />
        <svg
          width="116"
          height="78"
          viewBox="0 0 116 78"
          className="relative drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)] animate-[bounce_2.4s_ease-in-out_infinite]"
          aria-hidden="true"
        >
          <path d="M30 39 L6 20 L14 39 L6 58 Z" fill="#f59e0b" />
          <ellipse
            cx="62"
            cy="39"
            rx="34"
            ry="21"
            fill="url(#fwFishGrad)"
            stroke="#e0f2fe"
            strokeWidth="2.5"
          />
          <path d="M46 21 Q58 39 46 57" stroke="#ffffff" strokeWidth="6" fill="none" opacity="0.92" />
          <path d="M68 20 Q78 39 68 58" stroke="#fde047" strokeWidth="3.5" fill="none" opacity="0.88" />
          <circle cx="81" cy="34" r="4.2" fill="#041824" />
          <circle cx="82.4" cy="32.5" r="1.5" fill="#ffffff" />
          <circle cx="101" cy="18" r="3.4" fill="#bae6fd" opacity="0.9" />
          <circle cx="109" cy="29" r="2.2" fill="#e0f2fe" opacity="0.75" />
          <defs>
            <linearGradient id="fwFishGrad" x1="28" y1="18" x2="96" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Main Game Title */}
      <h1
        className="font-display font-extrabold text-4xl sm:text-6xl tracking-tight text-white text-center"
        style={{
          textShadow: '0 6px 26px rgba(56, 189, 248, 0.5), 0 2px 6px rgba(0, 0, 0, 0.6)',
        }}
      >
        Fish World
      </h1>

      {/* Owner Credit */}
      <div className="mt-2.5 px-4 py-1 rounded-full border border-[#fde047]/40 bg-[#041824]/55 text-xs sm:text-sm font-bold tracking-[0.22em] text-[#fde047] uppercase">
        BTbots
      </div>

      {/* Animated Progress Bar */}
      <div className="mt-9 w-64 sm:w-80">
        <div
          className="h-2.5 w-full rounded-full overflow-hidden border border-sky-200/25 p-[2px]"
          style={{ backgroundColor: 'rgba(3, 18, 30, 0.78)' }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #38bdf8 0%, #22d3ee 50%, #fde047 100%)',
              boxShadow: '0 0 14px rgba(56, 189, 248, 0.7)',
            }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono-num font-bold text-sky-200/80">
          <span>{pct < 100 ? 'Yükleniyor...' : 'Hazır!'}</span>
          <span className="text-[#fde047]">{pct}%</span>
        </div>
      </div>
    </div>
  );
}
