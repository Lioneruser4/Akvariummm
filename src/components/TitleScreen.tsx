import { useState } from 'react';
import { Play, User } from 'lucide-react';
import { LangCode, getText } from '../game/i18n';
import { PlayerProfile } from '../game/types';

interface TitleScreenProps {
  profile: PlayerProfile | null;
  needsLogin: boolean;
  lang: LangCode;
  onSetLang: (lang: LangCode) => void;
  onLogin: (name: string) => void;
  onStart: () => void;
}

const LANG_OPTIONS: { code: LangCode; label: string }[] = [
  { code: 'tr', label: 'TR' },
  { code: 'az', label: 'AZ' },
  { code: 'en', label: 'EN' },
];

export function TitleScreen({ profile, needsLogin, lang, onSetLang, onLogin, onStart }: TitleScreenProps) {
  const [nameInput, setNameInput] = useState('');
  const t = getText(lang);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    onLogin(cleaned);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-12">
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 24% 38%, rgba(4, 24, 40, 0.72) 0%, rgba(4, 24, 40, 0.22) 60%, rgba(4, 24, 40, 0) 100%)',
        }}
      />

      {/* Compact TR / AZ / EN Switcher */}
      <div className="fixed top-4 right-4 z-30 pointer-events-auto flex items-center gap-1 p-1 rounded-xl border border-sky-200/20" style={{ backgroundColor: 'rgba(6, 26, 40, 0.88)' }}>
        {LANG_OPTIONS.map((opt) => (
          <button
            key={opt.code}
            type="button"
            onClick={() => onSetLang(opt.code)}
            className="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors"
            style={{
              backgroundColor: lang === opt.code ? '#f5b727' : 'transparent',
              color: lang === opt.code ? '#041824' : '#cfe9f8',
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="max-w-xl mt-2 md:mt-8">
        <svg
          viewBox="0 0 460 128"
          className="w-[260px] sm:w-[360px] md:w-[420px] h-auto"
          role="img"
          aria-label="Derin Resif 3D Akvaryum"
        >
          <g transform="translate(8, 12)">
            <path d="M22 22 L4 10 L10 22 L4 34 Z" fill="#f5b727" />
            <ellipse cx="36" cy="22" rx="18" ry="10.5" fill="#38bdf8" stroke="#041827" strokeWidth="2.5" />
            <path d="M28 13 Q36 22 28 31" stroke="#eef7fc" strokeWidth="3.5" fill="none" />
            <circle cx="45" cy="20" r="2.2" fill="#041827" />
            <circle cx="45.8" cy="19.2" r="0.8" fill="#ffffff" />
            <circle cx="62" cy="8" r="3" fill="#bae6fd" opacity="0.85" />
            <circle cx="70" cy="16" r="1.8" fill="#e0f2fe" opacity="0.7" />
          </g>
          <text
            x="6"
            y="96"
            fill="#f4fbff"
            fontFamily="Outfit, system-ui, sans-serif"
            fontWeight="800"
            fontSize="60"
            letterSpacing="-1.5"
            style={{ paintOrder: 'stroke fill', stroke: 'rgba(3, 18, 30, 0.78)', strokeWidth: '6px' }}
          >
            Derin Resif
          </text>
          <text
            x="8"
            y="120"
            fill="#9ae4ff"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="600"
            fontSize="16"
            letterSpacing="3.5"
          >
            {t.tagline}
          </text>
        </svg>

        {needsLogin ? (
          <form
            onSubmit={handleSubmit}
            className="mt-5 pointer-events-auto max-w-sm rounded-2xl p-4 border border-sky-200/25 flex flex-col gap-3"
            style={{ backgroundColor: 'rgba(6, 26, 40, 0.92)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
              <User className="w-4 h-4 text-[#f5b727]" />
              {t.loginTitle}
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t.loginPlaceholder}
              maxLength={24}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white placeholder-sky-200/45 bg-white/10 border border-sky-200/25 focus:outline-none focus:border-[#f5b727]"
            />
            <button
              type="submit"
              data-start="true"
              disabled={!nameInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-display font-bold text-base text-[#062030] bg-[#f5b727] hover:bg-[#fbcc50] disabled:opacity-45 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {t.loginBtn}
            </button>
            <p className="text-[11px] text-sky-200/70 leading-snug">
              {t.loginHint}
            </p>
          </form>
        ) : (
          <div className="mt-6 pointer-events-auto flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl font-display font-bold text-lg tracking-wide text-[#062030] bg-[#f5b727] hover:bg-[#fbcc50] active:scale-[0.98] transition-all cursor-pointer shadow-[0_8px_28px_rgba(245,183,39,0.34)] whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              {t.play}
            </button>
            {profile && (
              <div
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-sky-200/20 text-xs font-semibold text-sky-100"
                style={{ backgroundColor: 'rgba(6, 26, 40, 0.85)' }}
              >
                <User className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>{profile.name}</span>
                {profile.source === 'telegram' && (
                  <span className="text-[#38bdf8]">· Telegram</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className="fixed inset-x-0 bottom-0 h-20 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(4, 24, 40, 0.56) 0%, rgba(4, 24, 40, 0) 100%)',
        }}
      />

      <div className="text-xs sm:text-sm font-medium text-[#e6f7ff] hud-text-shadow flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span>{t.hintFeed}</span>
        <span aria-hidden="true">·</span>
        <span>{t.hintZoom}</span>
        <span aria-hidden="true">·</span>
        <span>{t.hintEgg}</span>
        <span aria-hidden="true">·</span>
        <span>{t.hintTrash}</span>
      </div>
    </div>
  );
}
