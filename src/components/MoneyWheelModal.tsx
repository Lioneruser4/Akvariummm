import { useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { WHEEL_SEGMENTS, formatCoins } from '../game/catalog';
import { LangCode, getText } from '../game/i18n';
import { CoinSvg } from './FishPreviewIcon';

export interface WheelSpinTicket {
  segmentIndex: number;
  multiplier: number;
  winAmount: number;
  bet: number;
}

interface MoneyWheelModalProps {
  balance: number;
  lang: LangCode;
  onRequestSpin: (bet: number) => WheelSpinTicket | null;
  onRevealWin: (ticket: WheelSpinTicket) => void;
  onClose: () => void;
}

const SLICE_COUNT = WHEEL_SEGMENTS.length; // 15
const SLICE_DEG = 360 / SLICE_COUNT; // 24°
const BET_PRESETS = [50, 100, 250, 500, 1000];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function MoneyWheelModal({
  balance,
  lang,
  onRequestSpin,
  onRevealWin,
  onClose,
}: MoneyWheelModalProps) {
  const t = getText(lang);
  const [bet, setBet] = useState<number>(() => Math.min(100, Math.max(10, balance)));
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [pointerBounce, setPointerBounce] = useState(false);
  const [lastResult, setLastResult] = useState<WheelSpinTicket | null>(null);

  const rafRef = useRef<number>(0);
  const rotationRef = useRef(0);
  const lastSliceRef = useRef(-1);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const safeBet = Math.max(0, Math.min(Math.round(bet), balance));

  const slices = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 144;
    return WHEEL_SEGMENTS.map((seg, i) => {
      const startA = i * SLICE_DEG;
      const endA = (i + 1) * SLICE_DEG;
      const midA = startA + SLICE_DEG / 2;
      const labelPos = polarToCartesian(cx, cy, r * 0.7, midA);
      return {
        seg,
        i,
        path: describeSlicePath(cx, cy, r, startA, endA),
        midA,
        labelPos,
      };
    });
  }, []);

  const studs = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 152;
    return Array.from({ length: SLICE_COUNT * 2 }, (_, i) =>
      polarToCartesian(cx, cy, r, i * (360 / (SLICE_COUNT * 2)))
    );
  }, []);

  const handleSpin = () => {
    if (spinning || safeBet <= 0) return;
    const ticket = onRequestSpin(safeBet);
    if (!ticket) return;

    setSpinning(true);
    setLastResult(null);

    const startRot = rotationRef.current;
    const currentMod = ((startRot % 360) + 360) % 360;
    const sliceCenter = ticket.segmentIndex * SLICE_DEG + SLICE_DEG / 2;
    const jitter = (Math.random() - 0.5) * SLICE_DEG * 0.55;
    const desiredMod = ((360 - (sliceCenter + jitter)) % 360 + 360) % 360;
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += 360;
    const fullSpins = 6 * 360;
    const endRot = startRot + fullSpins + delta;

    const durationMs = 4100;
    const startedAt = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3.6);
      const cur = startRot + (endRot - startRot) * eased;
      rotationRef.current = cur;
      setRotationDeg(cur);

      const pointerAngle = ((360 - (cur % 360)) % 360 + 360) % 360;
      const crossed = Math.floor(pointerAngle / SLICE_DEG);
      if (crossed !== lastSliceRef.current) {
        lastSliceRef.current = crossed;
        soundEngine.playWheelTick(1 - p);
        setPointerBounce(true);
        window.setTimeout(() => setPointerBounce(false), 60);
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setSpinning(false);
        setLastResult(ticket);
        onRevealWin(ticket);
        soundEngine.playWheelStop();
        window.setTimeout(() => {
          if (ticket.multiplier >= 5) {
            soundEngine.playBigWin();
          } else if (ticket.multiplier > 0) {
            soundEngine.playCoin();
          } else {
            soundEngine.playLose();
          }
        }, 90);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <div
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain touch-pan-y"
      style={{ backgroundColor: 'rgba(3, 14, 24, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.wheelTitle}
    >
      <div
        className="my-auto w-full max-w-3xl max-h-[94dvh] rounded-2xl border border-[#f5b727]/45 flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'rgba(6, 24, 38, 0.98)',
          boxShadow: '0 24px 70px rgba(0,0,0,0.68)',
        }}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Disc3 className={`w-5 h-5 text-[#f5b727] ${spinning ? 'animate-spin' : ''}`} />
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-white leading-tight">
                {t.wheelTitle}
              </h2>
              <p className="text-[11px] text-sky-200/75">{t.wheelSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 border border-white/10">
              <CoinSvg className="w-4 h-4" />
              <span className="font-mono-num font-bold text-xs sm:text-sm text-[#fde047]">
                {formatCoins(balance)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onClose();
              }}
              disabled={spinning}
              aria-label={t.close}
              className="p-1.5 rounded-lg text-sky-200/80 hover:text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: landscape side-by-side */}
        <div
          data-testid="wheel-modal-scroll"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y drawer-scroll p-3.5 sm:p-5 flex flex-col sm:flex-row items-center sm:items-start justify-center gap-4 sm:gap-7"
        >
          {/* Wheel Canvas */}
          <div className="relative w-[250px] h-[250px] sm:w-[276px] sm:h-[276px] lg:w-[310px] lg:h-[310px] shrink-0 select-none">
            {/* Top Golden Pointer Arrow */}
            <div
              className="absolute left-1/2 -top-2.5 z-20 transition-transform duration-75"
              style={{
                transform: `translateX(-50%) rotate(${pointerBounce ? -12 : 0}deg)`,
                transformOrigin: '50% 6px',
              }}
            >
              <svg width="32" height="36" viewBox="0 0 32 36">
                <path
                  d="M16 34 L3 8 Q16 0 29 8 Z"
                  fill="#fde047"
                  stroke="#78350f"
                  strokeWidth="2.6"
                />
                <circle cx="16" cy="11" r="3.5" fill="#92400e" />
              </svg>
            </div>

            <svg viewBox="0 0 320 320" className="w-full h-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]">
              {/* Outer Gold Rim */}
              <circle cx="160" cy="160" r="156" fill="#78350f" stroke="#f5b727" strokeWidth="4" />
              <circle cx="160" cy="160" r="147" fill="#081f30" />

              {/* Rotating Wheel Group */}
              <g
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transformOrigin: '160px 160px',
                }}
              >
                {slices.map(({ seg, i, path, midA, labelPos }) => {
                  const isJackpot = seg.multiplier === 100;
                  const isZero = seg.multiplier === 0;
                  return (
                    <g key={i}>
                      <path
                        d={path}
                        fill={seg.color}
                        stroke={isJackpot ? '#fde047' : 'rgba(255,255,255,0.22)'}
                        strokeWidth={isJackpot ? 2.6 : 1.4}
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill={isJackpot ? '#fef9c3' : isZero ? '#94a3b8' : '#ffffff'}
                        fontSize={isJackpot ? '12.5' : '12'}
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midA}, ${labelPos.x}, ${labelPos.y})`}
                      >
                        {seg.label}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Fixed Rim Lights */}
              {studs.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={i % 2 === 0 ? 3.2 : 2.1}
                  fill={i % 2 === 0 ? '#fde047' : '#fbbf24'}
                  opacity={spinning ? (i % 2 === 0 ? 1 : 0.65) : 0.9}
                />
              ))}

              {/* Center Hub */}
              <circle cx="160" cy="160" r="24" fill="#f5b727" stroke="#78350f" strokeWidth="4" />
              <circle cx="160" cy="160" r="14" fill="#061f30" />
              <text
                x="160"
                y="165"
                fill="#fde047"
                fontSize="14"
                fontWeight="800"
                textAnchor="middle"
              >
                ₺
              </text>
            </svg>
          </div>

          {/* Right Controls Panel */}
          <div className="w-full max-w-xs flex flex-col gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/75 mb-1.5">
                {t.wheelBet}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BET_PRESETS.map((amt) => {
                  const active = safeBet === amt;
                  const affordable = balance >= amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={spinning || !affordable}
                      onClick={() => {
                        soundEngine.playTap();
                        setBet(amt);
                      }}
                      className="py-2 rounded-lg font-mono-num text-xs font-bold border cursor-pointer disabled:opacity-35 transition-colors"
                      style={{
                        backgroundColor: active ? '#f5b727' : 'rgba(13, 42, 64, 0.9)',
                        borderColor: active ? '#fde047' : 'rgba(125,211,252,0.2)',
                        color: active ? '#041824' : '#e2f4ff',
                      }}
                    >
                      {formatCoins(amt)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={spinning || balance <= 0}
                  onClick={() => {
                    soundEngine.playTap();
                    setBet(balance);
                  }}
                  className="py-2 rounded-lg font-mono-num text-xs font-bold border cursor-pointer disabled:opacity-35"
                  style={{
                    backgroundColor: safeBet === balance && balance > 0 ? '#38bdf8' : 'rgba(13, 42, 64, 0.9)',
                    borderColor: safeBet === balance && balance > 0 ? '#bae6fd' : 'rgba(125,211,252,0.2)',
                    color: safeBet === balance && balance > 0 ? '#041824' : '#e2f4ff',
                  }}
                >
                  MAX
                </button>
              </div>
            </div>

            {/* Selected Bet & Potential Max */}
            <div className="rounded-xl p-3 border border-sky-200/18 bg-white/5 flex items-center justify-between text-xs font-mono-num">
              <span className="text-sky-200/75">{t.wheelBet}: <strong className="text-white">{formatCoins(safeBet)}</strong></span>
              <span className="text-[#fde047] font-bold">100x★ = {formatCoins(safeBet * 100)}</span>
            </div>

            {/* Spin Action */}
            <button
              type="button"
              data-testid="wheel-spin-btn"
              onClick={() => {
                soundEngine.playTap();
                handleSpin();
              }}
              disabled={spinning || safeBet <= 0}
              className="w-full py-3.5 rounded-xl font-display font-extrabold text-base text-[#041824] bg-[#f5b727] hover:bg-[#fbcc50] active:scale-[0.98] disabled:opacity-45 transition-all cursor-pointer shadow-[0_8px_24px_rgba(245,183,39,0.3)] inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {spinning ? t.wheelSpinning : `${t.wheelSpin} · ${formatCoins(safeBet)}`}
            </button>

            {/* Result Banner */}
            {lastResult && (
              <div
                className="rounded-xl px-3.5 py-2.5 border text-center reveal-pop"
                style={{
                  backgroundColor:
                    lastResult.multiplier >= 10
                      ? 'rgba(217, 119, 6, 0.25)'
                      : lastResult.multiplier > 0
                      ? 'rgba(22, 163, 74, 0.22)'
                      : 'rgba(127, 29, 29, 0.25)',
                  borderColor:
                    lastResult.multiplier >= 10
                      ? '#f5b727'
                      : lastResult.multiplier > 0
                      ? '#4ade80'
                      : '#ef4444',
                }}
              >
                <div
                  className="font-display font-extrabold text-base"
                  style={{
                    color:
                      lastResult.multiplier >= 10
                        ? '#fde047'
                        : lastResult.multiplier > 0
                        ? '#86efac'
                        : '#fca5a5',
                  }}
                >
                  {lastResult.multiplier > 0
                    ? `${lastResult.multiplier}x · ${t.wheelWin} ${formatCoins(lastResult.winAmount)}`
                    : t.wheelLose}
                </div>
              </div>
            )}

            <p className="text-[11px] text-sky-200/70 text-center leading-snug">
              {t.wheelRuleNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
