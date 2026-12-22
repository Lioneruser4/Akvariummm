import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Disc3, Gift, Send, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { WHEEL_SEGMENTS, formatCoins } from '../game/catalog';
import { LangCode, getText } from '../game/i18n';
import { openTelegramChannel } from '../game/telegram';
import { CoinSvg } from './FishPreviewIcon';

export interface WheelSpinTicket {
  segmentIndex: number;
  multiplier: number;
  winAmount: number;
  bet: number;
  bonusSpins?: number;
  usedFreeSpin?: boolean;
}

interface MoneyWheelModalProps {
  balance: number;
  lang: LangCode;
  cooldownLeftMs: number;
  freeSpins: number;
  freeSpinBet: number;
  btmusiqiClaimed: boolean;
  onClaimBtmusiqi: (bet: number) => void;
  onRequestSpin: (bet: number) => WheelSpinTicket | null;
  onRevealWin: (ticket: WheelSpinTicket) => void;
  onClose: () => void;
}

function formatCooldown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

const SLICE_COUNT = WHEEL_SEGMENTS.length; // 16
const SLICE_DEG = 360 / SLICE_COUNT; // 22.5°
const BET_PRESETS = [50, 100, 300, 500, 1000, 5000, 10000, 25000, 50000, 100000, 500000];

function formatPresetLabel(amt: number): string {
  if (amt >= 1000) return `${amt / 1000}k`;
  return String(amt);
}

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
  cooldownLeftMs,
  freeSpins,
  freeSpinBet,
  btmusiqiClaimed,
  onClaimBtmusiqi,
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
  const [channelStep, setChannelStep] = useState<'idle' | 'ready'>('idle');

  const rafRef = useRef<number>(0);
  const rotationRef = useRef(0);
  const lastSliceRef = useRef(-1);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const hasFreeSpin = freeSpins > 0;
  const onCooldown = !hasFreeSpin && cooldownLeftMs > 0;
  const safeBet = hasFreeSpin ? Math.max(10, freeSpinBet) : Math.max(0, Math.min(Math.round(bet), balance));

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
    if (spinning || onCooldown || (!hasFreeSpin && safeBet <= 0)) return;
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
          if ((ticket.bonusSpins ?? 0) > 0) {
            soundEngine.playBigWin();
          } else if (ticket.multiplier >= 50) {
            soundEngine.playJackpot();
          } else if (ticket.multiplier >= 5) {
            soundEngine.playBigWin();
          } else if (ticket.multiplier > 0) {
            soundEngine.playWheelWin();
          } else {
            soundEngine.playWheelLose();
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
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center px-3 sm:px-5 overflow-y-auto overscroll-contain touch-pan-y"
      style={{
        backgroundColor: 'rgba(2, 12, 22, 0.9)',
        paddingTop: 'max(18px, calc(env(safe-area-inset-top) + 12px))',
        paddingBottom: 'max(28px, calc(env(safe-area-inset-bottom) + 18px))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.wheelTitle}
    >
      <div
        className="my-auto w-full max-w-3xl max-h-full rounded-3xl border border-[#f5b727]/50 flex flex-col overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, rgba(10, 38, 60, 0.99) 0%, rgba(5, 20, 34, 0.99) 100%)',
          boxShadow: '0 26px 76px rgba(0,0,0,0.72), inset 0 1px 0 rgba(253, 224, 71, 0.25)',
        }}
      >
        {/* Header */}
        <div
          className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-sky-200/12"
          style={{ background: 'linear-gradient(90deg, rgba(245,183,39,0.12) 0%, rgba(14,165,233,0.06) 100%)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#f5b727]/18 border border-[#f5b727]/40 shrink-0">
              <Disc3 className={`w-5 h-5 text-[#fde047] ${spinning ? 'animate-spin' : ''}`} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base sm:text-lg text-white leading-tight truncate">
                {t.wheelTitle}
              </h2>
              <p className="text-[11px] sm:text-xs text-sky-200/80 truncate">{t.wheelSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2">
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#f5b727]/35"
              style={{ backgroundColor: 'rgba(6, 24, 38, 0.85)' }}
            >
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
              className="w-10 h-10 rounded-xl flex items-center justify-center text-sky-100/85 hover:text-white bg-white/8 hover:bg-white/15 border border-white/10 disabled:opacity-40 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: landscape side-by-side */}
        <div
          data-testid="wheel-modal-scroll"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y drawer-scroll p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-8"
        >
          {/* Wheel Canvas */}
          <div className="relative w-[258px] h-[258px] sm:w-[288px] sm:h-[288px] lg:w-[320px] lg:h-[320px] shrink-0 select-none">
            {/* Top Golden Pointer Arrow */}
            <div
              className="absolute left-1/2 -top-3 z-20 transition-transform duration-75 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
              style={{
                transform: `translateX(-50%) rotate(${pointerBounce ? -13 : 0}deg)`,
                transformOrigin: '50% 6px',
              }}
            >
              <svg width="36" height="40" viewBox="0 0 36 40">
                <path
                  d="M18 38 L3 9 Q18 0 33 9 Z"
                  fill="#fde047"
                  stroke="#78350f"
                  strokeWidth="2.8"
                />
                <circle cx="18" cy="12" r="4" fill="#92400e" />
                <circle cx="18" cy="11" r="1.4" fill="#fef08a" />
              </svg>
            </div>

            <svg viewBox="0 0 320 320" className="w-full h-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]">
              <defs>
                <radialGradient id="wheelSheen" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
                  <stop offset="55%" stopColor="rgba(255,255,255,0.03)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.22)" />
                </radialGradient>
              </defs>

              {/* Double Outer Gold Rim */}
              <circle cx="160" cy="160" r="157" fill="#451a03" stroke="#fde047" strokeWidth="3.2" />
              <circle cx="160" cy="160" r="150" fill="#78350f" stroke="#f5b727" strokeWidth="1.8" />
              <circle cx="160" cy="160" r="146" fill="#081f30" />

              {/* Rotating Wheel Group */}
              <g
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transformOrigin: '160px 160px',
                }}
              >
                {slices.map(({ seg, i, path, midA, labelPos }) => {
                  const isMythic = seg.multiplier >= 500;
                  const isJackpot = seg.multiplier >= 50;
                  const isOneX = seg.multiplier === 1;
                  const isZero = seg.multiplier === 0;
                  return (
                    <g key={i}>
                      <path
                        d={path}
                        fill={seg.color}
                        stroke={isMythic ? '#fef08a' : isJackpot ? '#fde047' : 'rgba(255,255,255,0.24)'}
                        strokeWidth={isMythic ? 3.2 : isJackpot ? 2.4 : 1.4}
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill={isMythic ? '#fef08a' : isJackpot ? '#fef9c3' : isOneX ? '#ccfbf1' : isZero ? '#cbd5e1' : '#ffffff'}
                        fontSize={seg.label.length >= 6 ? '10.8' : seg.label.length >= 5 ? '11.6' : '12.8'}
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midA - 90}, ${labelPos.x}, ${labelPos.y})`}
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}
                      >
                        {seg.label}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Soft Top Lighting Sheen */}
              <circle cx="160" cy="160" r="144" fill="url(#wheelSheen)" pointerEvents="none" />

              {/* Fixed Rim Lights */}
              {studs.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={i % 2 === 0 ? 3.8 : 2.4}
                  fill={i % 2 === 0 ? '#fef08a' : '#f59e0b'}
                  opacity={spinning ? (i % 2 === 0 ? 1 : 0.65) : 0.92}
                />
              ))}

              {/* Center Hub */}
              <circle cx="160" cy="160" r="27" fill="#f5b727" stroke="#78350f" strokeWidth="4" />
              <circle cx="160" cy="160" r="17" fill="#061f30" stroke="#fde047" strokeWidth="1.2" />
              <text
                x="160"
                y="166"
                fill="#fde047"
                fontSize="16"
                fontWeight="800"
                textAnchor="middle"
              >
                $
              </text>
            </svg>
          </div>

          {/* Right Controls Panel */}
          <div className="w-full max-w-xs flex flex-col gap-3.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80 mb-2">
                {t.wheelBet}
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {BET_PRESETS.map((amt) => {
                  const active = safeBet === amt;
                  const affordable = balance >= amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={spinning || hasFreeSpin || onCooldown || !affordable}
                      onClick={() => {
                        soundEngine.playTap();
                        setBet(amt);
                      }}
                      className="min-h-[40px] py-2 rounded-xl font-mono-num text-xs sm:text-[13px] font-bold border cursor-pointer disabled:opacity-35 transition-all active:scale-[0.97]"
                      style={{
                        background: active
                          ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)'
                          : 'linear-gradient(180deg, rgba(16,52,78,0.92) 0%, rgba(9,32,50,0.92) 100%)',
                        borderColor: active ? '#fef08a' : 'rgba(125,211,252,0.22)',
                        color: active ? '#041824' : '#e2f4ff',
                        boxShadow: active ? '0 6px 16px rgba(245,183,39,0.28)' : 'none',
                      }}
                    >
                      {formatPresetLabel(amt)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={spinning || hasFreeSpin || onCooldown || balance <= 0}
                  onClick={() => {
                    soundEngine.playTap();
                    setBet(balance);
                  }}
                  className="min-h-[40px] py-2 rounded-xl font-mono-num text-xs sm:text-[13px] font-bold border cursor-pointer disabled:opacity-35 transition-all active:scale-[0.97]"
                  style={{
                    background:
                      safeBet === balance && balance > 0
                        ? 'linear-gradient(180deg, #7dd3fc 0%, #0284c7 100%)'
                        : 'linear-gradient(180deg, rgba(16,52,78,0.92) 0%, rgba(9,32,50,0.92) 100%)',
                    borderColor: safeBet === balance && balance > 0 ? '#bae6fd' : 'rgba(125,211,252,0.22)',
                    color: safeBet === balance && balance > 0 ? '#041824' : '#e2f4ff',
                  }}
                >
                  MAX
                </button>
              </div>
            </div>

            {/* Selected Bet & Potential Max */}
            <div
              className="rounded-2xl p-3.5 border border-[#f5b727]/28 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs sm:text-sm font-mono-num"
              style={{ background: 'linear-gradient(90deg, rgba(12,42,64,0.75) 0%, rgba(245,183,39,0.12) 100%)' }}
            >
              <span className="text-sky-200/80 whitespace-nowrap">
                {t.wheelBet}: <strong className="text-white">{formatCoins(safeBet)}</strong>
              </span>
              <span className="text-[#fde047] font-extrabold whitespace-nowrap">100x★ = {formatCoins(safeBet * 100)}</span>
            </div>

            {/* Free Spin Banner when 5SPIN is active */}
            {hasFreeSpin && (
              <div
                className="rounded-2xl px-3.5 py-2.5 border border-emerald-400/60 text-center text-xs sm:text-sm font-extrabold text-emerald-200"
                style={{ background: 'linear-gradient(90deg, rgba(6,78,59,0.75) 0%, rgba(16,185,129,0.3) 100%)' }}
              >
                5SPIN AKTİF: {freeSpins} ücretsiz dönüş · Bahis {formatCoins(freeSpinBet)}
              </div>
            )}

            {/* Spin Action */}
            <button
              type="button"
              data-testid="wheel-spin-btn"
              onClick={() => {
                soundEngine.playTap();
                handleSpin();
              }}
              disabled={spinning || onCooldown || (!hasFreeSpin && safeBet <= 0)}
              className="w-full min-h-[54px] py-3.5 rounded-2xl font-display font-extrabold text-base sm:text-lg text-[#041824] border border-[#fef08a]/80 active:scale-[0.98] disabled:opacity-45 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
              style={{
                background: hasFreeSpin
                  ? 'linear-gradient(180deg, #4ade80 0%, #059669 100%)'
                  : onCooldown
                  ? 'linear-gradient(180deg, #334155 0%, #1e293b 100%)'
                  : 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)',
                color: onCooldown ? '#cbd5e1' : '#041824',
                boxShadow: hasFreeSpin
                  ? '0 10px 26px rgba(16,185,129,0.38)'
                  : onCooldown
                  ? 'none'
                  : '0 10px 26px rgba(245,183,39,0.34), inset 0 1px 0 rgba(255,255,255,0.55)',
              }}
            >
              <Sparkles className="w-5 h-5" />
              {spinning
                ? t.wheelSpinning
                : hasFreeSpin
                ? `ÜCRETSİZ DÖNDÜR (${freeSpins})`
                : onCooldown
                ? `Bekle · ${formatCooldown(cooldownLeftMs)}`
                : `${t.wheelSpin} · ${formatCoins(safeBet)}`}
            </button>

            {/* Result Banner */}
            {lastResult && (
              <div
                className="rounded-2xl px-4 py-3 border text-center reveal-pop"
                style={{
                  backgroundColor:
                    lastResult.multiplier >= 10
                      ? 'rgba(217, 119, 6, 0.28)'
                      : lastResult.multiplier >= 2
                      ? 'rgba(22, 163, 74, 0.25)'
                      : lastResult.multiplier === 1
                      ? 'rgba(13, 148, 136, 0.26)'
                      : 'rgba(127, 29, 29, 0.28)',
                  borderColor:
                    lastResult.multiplier >= 10
                      ? '#fde047'
                      : lastResult.multiplier >= 2
                      ? '#4ade80'
                      : lastResult.multiplier === 1
                      ? '#2dd4bf'
                      : '#ef4444',
                }}
              >
                <div
                  className="font-display font-extrabold text-base"
                  style={{
                    color:
                      lastResult.multiplier >= 10
                        ? '#fde047'
                        : lastResult.multiplier >= 2
                        ? '#86efac'
                        : lastResult.multiplier === 1
                        ? '#99f6e4'
                        : '#fca5a5',
                  }}
                >
                  {(lastResult.bonusSpins ?? 0) > 0
                    ? `5SPIN★! ${lastResult.bonusSpins} ücretsiz dönüş kazandın (${formatCoins(lastResult.bet)})!`
                    : lastResult.multiplier > 0
                    ? `${lastResult.multiplier}x · ${t.wheelWin} ${formatCoins(lastResult.winAmount)}`
                    : t.wheelLose}
                </div>
              </div>
            )}

            <p className="text-[11px] sm:text-xs text-sky-200/75 text-center leading-snug">
              {t.wheelRuleNote}
            </p>

            {/* One-Time Channel Bonus: t.me/btmusiqi -> 5 Free Spins */}
            {btmusiqiClaimed ? (
              <div className="rounded-2xl px-3.5 py-2.5 border border-emerald-400/35 bg-emerald-950/40 flex items-center justify-center gap-2 text-xs font-bold text-emerald-300">
                <Check className="w-4 h-4 shrink-0" />
                <span>@btmusiqi 5 bedava dönüş ödülü alındı</span>
              </div>
            ) : (
              <div
                className="rounded-2xl p-3 border border-[#38bdf8]/40 flex flex-col gap-2"
                style={{ background: 'linear-gradient(135deg, rgba(14,165,233,0.16) 0%, rgba(16,185,129,0.12) 100%)' }}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Gift className="w-4 h-4 text-[#fde047] shrink-0" />
                  <span>@btmusiqi kanalına katıl · <strong className="text-[#fde047]">5 Bedava Çark!</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      openTelegramChannel('https://t.me/btmusiqi');
                      setChannelStep('ready');
                    }}
                    className="flex-1 py-2 rounded-xl text-xs font-extrabold bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#041824] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    t.me/btmusiqi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClaimBtmusiqi(Math.max(100, safeBet));
                    }}
                    className="flex-1 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    style={{
                      background: channelStep === 'ready'
                        ? 'linear-gradient(180deg, #4ade80 0%, #059669 100%)'
                        : 'rgba(255,255,255,0.14)',
                      color: channelStep === 'ready' ? '#041824' : '#e2f4ff',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {channelStep === 'ready' ? '5 Spin Al' : 'Aboneyim'}
                  </button>
                </div>
                <div className="text-[10px] text-sky-200/70 text-center">
                  Kanalda zaten olanlar da alabilir · Sadece 1 kez verilir.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
