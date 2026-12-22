import {
  ArrowUpCircle,
  Box,
  ChevronDown,
  ChevronUp,
  Disc3,
  Fish,
  Home,
  Maximize2,
  Moon,
  Move,
  Pause,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  User,
  Utensils,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CASE_CATALOG,
  CASE_ONLY_FISH_CATALOG,
  DECOR_CATALOG,
  FOOD_CATALOG,
  RARITIES,
  SHOP_FISH_CATALOG,
  TANK_UPGRADES,
  TEMPERAMENT_LABELS,
  formatCoins,
  getFoodById,
  getSpeciesById,
  getTankTier,
} from '../game/catalog';
import { LangCode, getText, rarityLabel, temperamentLabel } from '../game/i18n';
import { getCaseDropStats, getCaseMinReturnValue, getFishSellValue } from '../game/rules';
import { DockTab, GameSaveData, OwnedFish } from '../game/types';
import { soundEngine } from '../game/audio';
import { CaseSvg, CoinSvg, DecorPreviewIcon, EggSvg, FishPreviewIcon } from './FishPreviewIcon';

interface HudAndDockProps {
  save: GameSaveData;
  lang: LangCode;
  activeTab: DockTab;
  dockHidden: boolean;
  feedMode: boolean;
  lightMode: 'day' | 'reef' | 'night';
  selectedFish: OwnedFish | null;
  onSelectTab: (tab: DockTab) => void;
  onToggleFeedMode: () => void;
  onCycleLightMode: () => void;
  onOpenWheel: () => void;
  onRescueStarterFish: () => void;
  onUpgradeTank: () => void;
  onToggleDockHidden: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onSelectFood: (foodId: string) => void;
  onBuyFood: (foodId: string) => void;
  onFeedSingleFish: (fishUid: string) => void;
  onBuyFish: (speciesId: string) => void;
  onSellFish: (fishUid: string) => void;
  onBuyDecor: (decorId: string) => void;
  onToggleDecor: (decorId: string) => void;
  onMoveDecor: (decorId?: string) => void;
  onOpenCase: (caseId: string) => void;
  onSellEgg: (eggUid: string) => void;
  onSellAllEggs: () => void;
  onHatchEgg: (eggUid: string) => void;
  onDiscardCarcass: (carcassUid: string) => void;
  onCloseSelectedFish: () => void;
}

function getHungerColor(hunger: number): string {
  if (hunger >= 60) return '#4ade80';
  if (hunger >= 30) return '#fbbf24';
  return '#f87171';
}

export function HudAndDock({
  save,
  lang,
  activeTab,
  dockHidden,
  feedMode,
  lightMode,
  selectedFish,
  onSelectTab,
  onToggleFeedMode,
  onCycleLightMode,
  onOpenWheel,
  onRescueStarterFish,
  onUpgradeTank,
  onToggleDockHidden,
  onToggleMute,
  onPause,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onSelectFood,
  onBuyFood,
  onFeedSingleFish,
  onBuyFish,
  onSellFish,
  onBuyDecor,
  onToggleDecor,
  onMoveDecor,
  onOpenCase,
  onSellEgg,
  onSellAllEggs,
  onHatchEgg,
  onDiscardCarcass,
  onCloseSelectedFish,
}: HudAndDockProps) {
  const t = getText(lang);
  const tankTier = getTankTier(save.tankLevel);
  const nextTankTier = TANK_UPGRADES.find((tier) => tier.level === tankTier.level + 1) ?? null;
  const activeSpecies = selectedFish ? getSpeciesById(selectedFish.speciesId) : null;
  const activeFood = getFoodById(save.selectedFoodId);
  const activeFoodCount = save.foodInventory[activeFood.id] ?? 0;
  const totalEggValue = save.eggs.reduce((sum, e) => sum + e.value, 0);
  const hungryCount = save.fish.filter((f) => f.hunger < 35).length;

  return (
    <div className="hud-safe-shell fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top Compact Perimeter HUD */}
      <div className="shrink-0 flex items-start justify-between px-1 sm:px-3 pb-2 gap-2">
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-2.5 sm:gap-3.5 px-3.5 py-2 rounded-2xl border border-sky-200/22"
          style={{
            background: 'linear-gradient(180deg, rgba(10, 40, 62, 0.94) 0%, rgba(5, 22, 36, 0.94) 100%)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.38), inset 0 1px 0 rgba(186,230,253,0.18)',
          }}
        >
          <div className="flex items-center gap-2">
            <CoinSvg className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <div className="leading-none">
              <div className="text-[9px] font-bold tracking-wider text-sky-200/75">{t.balance}</div>
              <div className="font-mono-num font-extrabold text-sm sm:text-base text-[#fde047]" data-testid="hud-balance">
                {formatCoins(save.balance)}
              </div>
            </div>
          </div>

          <div className="w-px h-7 bg-sky-200/18" />

          <div className="leading-none">
            <div className="text-[9px] font-bold tracking-wider text-sky-200/75">{t.fish}</div>
            <div className="font-mono-num font-extrabold text-sm sm:text-base text-white flex items-center gap-1" data-testid="hud-fish-count">
              <span>{save.fish.length}/{tankTier.maxFish}</span>
              {hungryCount > 0 && (
                <span className="text-[10px] font-bold text-[#fca5a5]">({hungryCount} {t.hungry})</span>
              )}
            </div>
          </div>

          <div className="w-px h-7 bg-sky-200/18 hidden sm:block" />

          <div className="hidden sm:flex items-center gap-1.5">
            <EggSvg color="#7dd3fc" className="w-4 h-4" />
            <div className="leading-none">
              <div className="text-[9px] font-bold tracking-wider text-sky-200/75">{t.eggs}</div>
              <div className="font-mono-num font-extrabold text-sm sm:text-base text-sky-200">
                {save.eggs.length}
              </div>
            </div>
          </div>

          {save.carcasses.length > 0 && (
            <>
              <div className="w-px h-7 bg-sky-200/18" />
              <div className="leading-none flex items-center gap-1 text-[#fca5a5] text-xs font-extrabold">
                <Trash2 className="w-3.5 h-3.5" />
                <span>{save.carcasses.length}</span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right Active Food Indicator + Player Name + Audio + Menu */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onSelectTab(activeTab === 'foods' ? 'none' : 'foods');
            }}
            className="h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-[0.96] transition-transform"
            style={{
              background: 'linear-gradient(180deg, rgba(10, 40, 62, 0.94) 0%, rgba(5, 22, 36, 0.94) 100%)',
              borderColor: RARITIES[activeFood.rarity].borderTint,
              color: '#f0f9ff',
              boxShadow: '0 8px 20px rgba(0,0,0,0.34), inset 0 1px 0 rgba(186,230,253,0.16)',
            }}
            title="Ekrana dokunduğunda bu yem atılır"
          >
            <span
              className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/25"
              style={{ backgroundColor: activeFood.color }}
            />
            <span className="hidden md:inline">{activeFood.name}</span>
            <span className="font-mono-num text-[#fde047]">x{activeFoodCount}</span>
          </button>

          {save.profile && (
            <div
              className="hidden sm:flex items-center gap-1.5 h-11 px-3 rounded-2xl border border-sky-200/22 text-xs font-bold text-sky-100"
              style={{
                background: 'linear-gradient(180deg, rgba(10, 40, 62, 0.94) 0%, rgba(5, 22, 36, 0.94) 100%)',
                boxShadow: '0 8px 20px rgba(0,0,0,0.34), inset 0 1px 0 rgba(186,230,253,0.14)',
              }}
            >
              <User className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span className="max-w-[110px] truncate">{save.profile.name}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.muted ? 'Sesi aç' : 'Sesi kapat'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-[#d2eefc] border border-sky-200/24 hover:border-[#38bdf8]/55 cursor-pointer active:scale-[0.95] transition-transform"
            style={{
              background: 'linear-gradient(180deg, rgba(10, 40, 62, 0.94) 0%, rgba(5, 22, 36, 0.94) 100%)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.34), inset 0 1px 0 rgba(186,230,253,0.16)',
            }}
          >
            {save.muted ? <VolumeX className="w-[18px] h-[18px] text-[#fca5a5]" /> : <Volume2 className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onPause();
            }}
            aria-label="Menü"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-[#fde047] border border-[#f5b727]/40 hover:border-[#fde047]/70 cursor-pointer active:scale-[0.95] transition-transform"
            style={{
              background: 'linear-gradient(180deg, rgba(24, 48, 70, 0.96) 0%, rgba(8, 24, 38, 0.96) 100%)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.38), inset 0 1px 0 rgba(253,224,71,0.2)',
            }}
          >
            <Pause className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>

      {/* Selected Fish Card */}
      {selectedFish && activeSpecies && !dockHidden && activeTab === 'none' && (
        <div
          className="pointer-events-auto self-start ml-3 sm:ml-4 mb-auto mt-1 w-72 rounded-xl p-3 border"
          style={{
            backgroundColor: 'rgba(6, 26, 40, 0.94)',
            borderColor: RARITIES[activeSpecies.rarity].borderTint,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold flex items-center gap-1.5">
                <span style={{ color: RARITIES[activeSpecies.rarity].color }}>
                  {rarityLabel(activeSpecies.rarity, lang)}
                </span>
                <span className="text-white/30">·</span>
                <span style={{ color: TEMPERAMENT_LABELS[activeSpecies.temperament].color }}>
                  {temperamentLabel(activeSpecies.temperament, lang)}
                </span>
              </div>
              <div className="font-display font-bold text-base text-white leading-tight mt-0.5">
                {activeSpecies.name}
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseSelectedFish}
              className="p-1 rounded text-sky-200/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 my-2">
            <div className="w-20 h-13 rounded-lg bg-[#082235]/80 flex items-center justify-center shrink-0">
              <FishPreviewIcon species={activeSpecies} className="w-20 h-13" />
            </div>
            <div className="text-[11px] text-sky-100/85 space-y-0.5 font-mono-num flex-1">
              <div>{t.size}: <span className="text-[#38bdf8] font-bold">{selectedFish.growth.toFixed(2)}x</span></div>
              <div>{t.value}: <span className="text-[#4ade80] font-semibold">{formatCoins(getFishSellValue(selectedFish))}</span></div>
              <div>{t.hp}: {Math.round(selectedFish.hp)}/{activeSpecies.maxHp}</div>
            </div>
          </div>

          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
              <span className="text-sky-200/80">{t.hunger}</span>
              <span className="font-mono-num" style={{ color: getHungerColor(selectedFish.hunger) }}>
                %{Math.round(selectedFish.hunger)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(2, Math.min(100, selectedFish.hunger))}%`,
                  backgroundColor: getHungerColor(selectedFish.hunger),
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onFeedSingleFish(selectedFish.uid)}
              className="py-2 rounded-lg text-xs font-bold text-[#041824] bg-[#38bdf8] hover:bg-[#7dd3fc] cursor-pointer"
            >
              {t.feed} (x{activeFoodCount})
            </button>
            <button
              type="button"
              onClick={() => onSellFish(selectedFish.uid)}
              className="py-2 rounded-lg text-xs font-bold text-[#052113] bg-[#4ade80] hover:bg-[#86efac] cursor-pointer"
            >
              {t.sell} ({formatCoins(getFishSellValue(selectedFish))})
            </button>
          </div>
        </div>
      )}

      {/* Always-available Free 5 Starter Fish Rescue Banner when tank is completely empty */}
      {save.fish.length === 0 && activeTab === 'none' && (
        <div
          className="pointer-events-auto self-center my-auto max-w-sm rounded-2xl p-5 border border-[#4ade80]/55 text-center shadow-2xl reveal-pop"
          style={{ backgroundColor: 'rgba(6, 26, 40, 0.95)' }}
        >
          <Fish className="w-9 h-9 text-[#4ade80] mx-auto mb-2" />
          <div className="font-display font-extrabold text-lg text-white">{t.rescueTitle}</div>
          <p className="text-xs text-sky-200/80 mt-1 mb-4">{t.rescueDesc}</p>
          <button
            type="button"
            data-testid="rescue-fish-btn"
            onClick={onRescueStarterFish}
            className="w-full py-3 rounded-xl font-display font-bold text-sm text-[#041824] bg-[#4ade80] hover:bg-[#86efac] cursor-pointer shadow-lg"
          >
            {t.rescueBtn}
          </button>
        </div>
      )}

      {/* Compact Horizontal Action & Camera Mini-Bar (leaves maximum aquarium glass unobstructed!) */}
      {activeTab === 'none' && (
        <div
          className={`fixed right-2.5 sm:right-4 z-10 pointer-events-auto flex flex-row items-center gap-1.5 p-1 rounded-2xl border border-sky-200/20 ${
            dockHidden ? 'zoom-controls-dock-hidden' : 'zoom-controls-dock'
          }`}
          style={{
            backgroundColor: 'rgba(6, 24, 38, 0.86)',
            boxShadow: '0 6px 18px rgba(0,0,0,0.36)',
          }}
        >
          <button
            type="button"
            onClick={onCycleLightMode}
            data-testid="light-mode-toggle-btn"
            aria-label="Akvaryum ışığı"
            title={
              lightMode === 'day'
                ? 'Akvaryum Işığı: Günışığı'
                : lightMode === 'reef'
                ? 'Akvaryum Işığı: Resif Mavisi LED'
                : 'Akvaryum Işığı: Gece LED'
            }
            className="w-9 h-9 rounded-xl flex items-center justify-center border active:scale-[0.94] transition-all cursor-pointer"
            style={{
              background:
                lightMode === 'reef'
                  ? 'linear-gradient(180deg, #38bdf8 0%, #4f46e5 100%)'
                  : lightMode === 'night'
                  ? 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)'
                  : 'linear-gradient(180deg, rgba(253,224,71,0.22) 0%, rgba(245,158,11,0.16) 100%)',
              borderColor:
                lightMode === 'reef'
                  ? '#7dd3fc'
                  : lightMode === 'night'
                  ? '#818cf8'
                  : 'rgba(253,224,71,0.55)',
              color: lightMode === 'reef' ? '#ffffff' : lightMode === 'night' ? '#c7d2fe' : '#fde047',
            }}
          >
            {lightMode === 'day' ? (
              <Sun className="w-[17px] h-[17px]" />
            ) : lightMode === 'reef' ? (
              <Sparkles className="w-[17px] h-[17px]" />
            ) : (
              <Moon className="w-[17px] h-[17px]" />
            )}
          </button>

          {save.activeDecorIds.length > 0 && (
            <button
              type="button"
              onClick={() => onMoveDecor(save.activeDecorIds[0])}
              data-testid="quick-move-decor-btn"
              aria-label={t.moveDecor}
              title={t.moveDecor}
              className="w-9 h-9 rounded-xl flex items-center justify-center border border-[#38bdf8]/55 text-[#7dd3fc] active:scale-[0.94] transition-all cursor-pointer"
              style={{ backgroundColor: 'rgba(12, 52, 82, 0.92)' }}
            >
              <Move className="w-[16px] h-[16px]" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFeedMode}
            data-testid="feed-mode-toggle-btn"
            aria-label={feedMode ? 'Yem modunu kapat' : 'Yem modunu aç'}
            title={feedMode ? 'Yem modu açık — kapatmak için tekrar dokun' : 'Yem atmak için dokun'}
            className="w-9 h-9 rounded-xl flex items-center justify-center border active:scale-[0.94] transition-all cursor-pointer"
            style={{
              background: feedMode
                ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)'
                : 'rgba(14, 48, 72, 0.92)',
              borderColor: feedMode ? '#fef08a' : 'rgba(253,224,71,0.45)',
              color: feedMode ? '#041824' : '#fde047',
              boxShadow: feedMode ? '0 0 16px rgba(245, 183, 39, 0.55)' : 'none',
            }}
          >
            <Utensils className="w-[16px] h-[16px]" />
          </button>

          <div className="w-px h-5 bg-sky-200/18 mx-0.5" />

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onZoomIn();
            }}
            aria-label="Yakınlaştır"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-100 hover:bg-white/10 active:scale-[0.94] transition-transform cursor-pointer"
          >
            <ZoomIn className="w-[16px] h-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onZoomOut();
            }}
            aria-label="Uzaklaştır"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-100 hover:bg-white/10 active:scale-[0.94] transition-transform cursor-pointer"
          >
            <ZoomOut className="w-[16px] h-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onResetZoom();
            }}
            aria-label="Tüm akvaryumu göster"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-100 hover:bg-white/10 active:scale-[0.94] transition-transform cursor-pointer"
          >
            <Maximize2 className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {feedMode && activeTab === 'none' && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full text-xs font-extrabold text-[#041824] border border-[#fef08a] pointer-events-none whitespace-nowrap"
          style={{
            bottom: dockHidden
              ? 'max(64px, calc(env(safe-area-inset-bottom) + 56px))'
              : 'max(106px, calc(env(safe-area-inset-bottom) + 96px))',
            background: 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)',
            boxShadow: '0 8px 22px rgba(245, 183, 39, 0.45)',
          }}
        >
          Yemlemek için suya dokun · ({activeFood.name} x{activeFoodCount})
        </div>
      )}

      {/* Bottom Dock + Expandable Drawer */}
      <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-end px-1 sm:px-3 overflow-hidden">
        {!dockHidden && activeTab !== 'none' && (
          <div
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            className="pointer-events-auto mb-2.5 w-full max-w-[1060px] max-h-full min-h-0 rounded-3xl border border-sky-200/24 flex flex-col overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, rgba(9, 34, 54, 0.97) 0%, rgba(4, 18, 30, 0.98) 100%)',
              boxShadow: '0 22px 58px rgba(2,10,18,0.74), inset 0 1px 0 rgba(186,230,253,0.18)',
            }}
          >
            <div
              className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-sky-200/12"
              style={{ background: 'linear-gradient(90deg, rgba(56,189,248,0.1) 0%, rgba(245,183,39,0.06) 100%)' }}
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#f5b727]/16 border border-[#f5b727]/35 flex items-center justify-center shrink-0">
                  {activeTab === 'shop' && <ShoppingBag className="w-4 h-4 text-[#fde047]" />}
                  {activeTab === 'foods' && <Utensils className="w-4 h-4 text-[#fde047]" />}
                  {activeTab === 'decor' && <Home className="w-4 h-4 text-[#fde047]" />}
                  {activeTab === 'cases' && <Box className="w-4 h-4 text-[#fde047]" />}
                  {activeTab === 'eggs' && <Sparkles className="w-4 h-4 text-[#fde047]" />}
                  {activeTab === 'inventory' && <Fish className="w-4 h-4 text-[#fde047]" />}
                </span>
                <h2 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                  {activeTab === 'shop' && `${t.shopTitle} (${SHOP_FISH_CATALOG.length})`}
                  {activeTab === 'foods' && t.foodsTitle}
                  {activeTab === 'decor' && t.decorTitle}
                  {activeTab === 'cases' && t.casesTitle}
                  {activeTab === 'eggs' && `${t.eggsTitle} (${save.eggs.length})`}
                  {activeTab === 'inventory' && `${t.tankTitle} (${save.fish.length}/${tankTier.maxFish})`}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeTab === 'eggs' && save.eggs.length > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllEggs}
                    className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-[#062113] bg-[#4ade80] hover:bg-[#86efac] active:scale-[0.96] transition-transform cursor-pointer whitespace-nowrap"
                  >
                    {t.sellAll} ({formatCoins(totalEggValue)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    onSelectTab('none');
                  }}
                  aria-label={t.close}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-sky-100/85 hover:text-white bg-white/8 hover:bg-white/15 border border-white/10 active:scale-[0.94] transition-transform cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              data-testid="drawer-scroll-panel"
              className="flex-1 min-h-0 p-3.5 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y drawer-scroll"
            >
              {/* FISH SHOP TAB — Case-exclusive fish are NOT sold here! */}
              {activeTab === 'shop' && (
                <div className="space-y-3">
                  <div className="rounded-xl p-2.5 border border-[#f5b727]/40 bg-[#f5b727]/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#fde047] flex items-center gap-1.5">
                        <Box className="w-3.5 h-3.5" />
                        {t.caseOnlyBadge} ({CASE_ONLY_FISH_CATALOG.length})
                      </div>
                      <div className="text-[11px] text-sky-100/80">{t.shopCaseNote}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        onSelectTab('cases');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#041824] bg-[#f5b727] hover:bg-[#fbcc50] cursor-pointer whitespace-nowrap"
                    >
                      {t.tabCases} →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {SHOP_FISH_CATALOG.map((species) => {
                      const r = RARITIES[species.rarity];
                      const temp = TEMPERAMENT_LABELS[species.temperament];
                      const canAfford = save.balance >= species.buyPrice;
                      return (
                        <div
                          key={species.id}
                          className="rounded-xl p-2.5 border flex flex-col justify-between gap-2"
                          style={{ backgroundColor: 'rgba(11, 36, 54, 0.92)', borderColor: r.borderTint }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-semibold flex flex-wrap items-center gap-x-1.5">
                                <span style={{ color: r.color }}>{rarityLabel(species.rarity, lang)}</span>
                                <span className="text-white/30">·</span>
                                <span style={{ color: temp.color }}>{temperamentLabel(species.temperament, lang)}</span>
                              </div>
                              <div className="font-display font-bold text-sm text-white truncate">
                                {species.name}
                              </div>
                              <div className="text-[10px] text-sky-200/65 line-clamp-1">
                                {species.description}
                              </div>
                            </div>
                            <FishPreviewIcon species={species} className="w-20 h-13 shrink-0" />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-sky-100/80 font-mono-num">
                            <span>{t.sell}: <strong className="text-[#4ade80]">{formatCoins(species.sellPrice)}</strong></span>
                            <span className="text-white/30">·</span>
                            <span>{t.eggValue}: <strong className="text-sky-200">{formatCoins(species.eggValue)}</strong></span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onBuyFish(species.id)}
                            className="w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity"
                            style={{
                              backgroundColor: canAfford ? '#f5b727' : 'rgba(148, 163, 184, 0.25)',
                              color: canAfford ? '#041824' : '#cbd5e1',
                            }}
                          >
                            {t.buy} · {formatCoins(species.buyPrice)}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Case-Exclusive Ultra-Rare Fish Showcase (Shown in market, NOT purchasable!) */}
                  <div className="pt-2 space-y-2.5">
                    <div className="flex items-center justify-between border-t border-sky-200/15 pt-3">
                      <div className="text-xs font-display font-extrabold text-[#fde047] flex items-center gap-1.5">
                        <Box className="w-3.5 h-3.5" />
                        Sadece Kasalardan Çıkan Özel Balıklar ({CASE_ONLY_FISH_CATALOG.length})
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {CASE_ONLY_FISH_CATALOG.map((species) => {
                        const r = RARITIES[species.rarity];
                        const temp = TEMPERAMENT_LABELS[species.temperament];
                        const exCase = species.exclusiveCaseId
                          ? CASE_CATALOG.find((c) => c.id === species.exclusiveCaseId)
                          : null;
                        const labelText = exCase ? `Sadece ${exCase.name}` : 'Sadece Kasada';
                        return (
                          <div
                            key={species.id}
                            className="rounded-xl p-2.5 border flex flex-col justify-between gap-2"
                            style={{
                              background: exCase
                                ? 'linear-gradient(160deg, rgba(66,46,6,0.52) 0%, rgba(11,36,54,0.95) 100%)'
                                : 'rgba(11, 36, 54, 0.88)',
                              borderColor: exCase ? '#facc15' : r.borderTint,
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[10px] font-semibold flex flex-wrap items-center gap-x-1.5">
                                  <span style={{ color: r.color }}>{rarityLabel(species.rarity, lang)}</span>
                                  <span className="text-white/30">·</span>
                                  <span style={{ color: temp.color }}>{temperamentLabel(species.temperament, lang)}</span>
                                </div>
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {species.name}
                                </div>
                                <div className="text-[10px] text-sky-200/70 line-clamp-1">
                                  {species.description}
                                </div>
                              </div>
                              <FishPreviewIcon species={species} className="w-20 h-13 shrink-0" />
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-sky-100/80 font-mono-num">
                              <span>{t.sell}: <strong className="text-[#4ade80]">{formatCoins(species.sellPrice)}</strong></span>
                              <span className="text-white/30">·</span>
                              <span>{t.eggValue}: <strong className="text-sky-200">{formatCoins(species.eggValue)}</strong></span>
                            </div>

                            <button
                              type="button"
                              disabled
                              className="w-full py-1.5 rounded-lg text-[11px] font-bold border cursor-not-allowed truncate px-2"
                              style={{
                                backgroundColor: exCase ? 'rgba(250, 204, 21, 0.14)' : 'rgba(148, 163, 184, 0.15)',
                                borderColor: exCase ? 'rgba(250, 204, 21, 0.5)' : 'rgba(148, 163, 184, 0.3)',
                                color: exCase ? '#fde047' : '#cbd5e1',
                              }}
                            >
                              {labelText}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* FOODS TAB */}
              {activeTab === 'foods' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {FOOD_CATALOG.map((food) => {
                    const r = RARITIES[food.rarity];
                    const owned = save.foodInventory[food.id] ?? 0;
                    const selected = save.selectedFoodId === food.id;
                    const canAfford = save.balance >= food.packPrice;
                    return (
                      <div
                        key={food.id}
                        className="rounded-xl p-3 border flex flex-col justify-between gap-2.5"
                        style={{
                          backgroundColor: selected ? 'rgba(20, 56, 82, 0.96)' : 'rgba(11, 36, 54, 0.92)',
                          borderColor: selected ? '#f5b727' : r.borderTint,
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center"
                            style={{
                              background: `radial-gradient(circle at 35% 32%, #ffffffaa 0%, ${food.color} 55%, #09131c 100%)`,
                              boxShadow: `0 0 14px ${food.emissiveColor ?? food.color}77`,
                            }}
                          >
                            <Utensils className="w-4 h-4 text-white" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-semibold" style={{ color: r.color }}>
                              {r.label} · Stok: <span className="text-white font-mono-num">x{owned}</span>
                            </div>
                            <div className="font-display font-bold text-sm text-white truncate">{food.name}</div>
                            <div className="text-[10px] text-sky-200/70 line-clamp-1">{food.description}</div>
                          </div>
                        </div>

                        <div className="text-[10px] font-mono-num text-sky-100/85 flex items-center gap-2">
                          <span className="text-[#4ade80]">+{food.hungerRestore} Tokluk</span>
                          <span className="text-white/30">·</span>
                          <span className="text-[#fde047]">+{Math.round(food.growthGain * 100)}% Büyüme</span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectFood(food.id)}
                            disabled={owned <= 0}
                            className="py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: selected ? '#38bdf8' : 'rgba(255,255,255,0.12)',
                              color: selected ? '#041824' : '#e2f4ff',
                            }}
                          >
                            {selected ? 'Seçili' : 'Seç'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onBuyFood(food.id)}
                            className="py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            style={{
                              backgroundColor: canAfford ? '#f5b727' : 'rgba(148,163,184,0.25)',
                              color: canAfford ? '#041824' : '#cbd5e1',
                            }}
                          >
                            +{food.packQty} · {formatCoins(food.packPrice)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DECORATIONS + TANK SIZE UPGRADE TAB (with Real 3D Preview Images!) */}
              {activeTab === 'decor' && (
                <div className="space-y-3">
                  {/* Paid Aquarium Size Upgrade Banner */}
                  <div
                    className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-3"
                    style={{
                      background: 'linear-gradient(90deg, rgba(14, 52, 82, 0.96) 0%, rgba(9, 36, 56, 0.96) 100%)',
                      borderColor: '#38bdf8',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#38bdf8]/20 border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
                        <ArrowUpCircle className="w-5 h-5 text-[#38bdf8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-white">
                          {t.tankUpgradeTitle}: {tankTier.name[lang]} ({t.tankLevel} {tankTier.level}/{TANK_UPGRADES.length})
                        </div>
                        <div className="text-[11px] font-mono-num text-sky-200/80">
                          {t.capacity}: <strong className="text-[#4ade80]">{tankTier.maxFish}</strong>
                          {nextTankTier && (
                            <> → <strong className="text-[#fde047]">{nextTankTier.maxFish}</strong> ({nextTankTier.name[lang]})</>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {save.activeDecorIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onMoveDecor(save.activeDecorIds[0])}
                          className="px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 border border-[#38bdf8]/50 text-[#e0f2fe] bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/35"
                        >
                          <Move className="w-3.5 h-3.5 text-[#38bdf8]" />
                          Eşyaları Taşı
                        </button>
                      )}
                      {nextTankTier ? (
                        <button
                          type="button"
                          data-testid="upgrade-tank-btn"
                          onClick={onUpgradeTank}
                          className="px-4 py-2 rounded-xl text-xs font-display font-bold cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor: save.balance >= nextTankTier.price ? '#38bdf8' : 'rgba(148,163,184,0.28)',
                            color: save.balance >= nextTankTier.price ? '#041824' : '#cbd5e1',
                          }}
                        >
                          {t.tankUpgradeBtn} · {formatCoins(nextTankTier.price)}
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#fde047] bg-[#f5b727]/15 border border-[#f5b727]/35">
                          {t.tankMax}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {[...DECOR_CATALOG].sort((a, b) => a.price - b.price).map((d) => {
                      const r = RARITIES[d.rarity];
                      const owned = save.ownedDecorIds.includes(d.id);
                      const active = save.activeDecorIds.includes(d.id);
                      const canAfford = save.balance >= d.price;
                      return (
                        <div
                          key={d.id}
                          className="rounded-xl p-2.5 border flex flex-col justify-between gap-2"
                          style={{ backgroundColor: 'rgba(11, 36, 54, 0.92)', borderColor: r.borderTint }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                                <span style={{ color: r.color }}>{rarityLabel(d.rarity, lang)}</span>
                                <span className="text-white/30">·</span>
                                <span className={d.isLit ? 'text-[#fde047]' : 'text-sky-200/70'}>
                                  {d.isLit ? t.lit : t.plain}
                                </span>
                              </div>
                              <div className="font-display font-bold text-sm text-white mt-0.5 leading-snug">{d.name}</div>
                              <div className="text-[10px] text-sky-200/70 mt-0.5 line-clamp-2">{d.description}</div>
                            </div>
                            <div className="rounded-lg bg-[#082235]/85 p-0.5 border border-white/10 shrink-0">
                              <DecorPreviewIcon decor={d} className="w-20 h-14" />
                            </div>
                          </div>

                          {owned ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleDecor(d.id)}
                                className="flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                                style={{
                                  backgroundColor: active ? '#4ade80' : 'rgba(255,255,255,0.14)',
                                  color: active ? '#041824' : '#e2f4ff',
                                }}
                              >
                                {active ? t.ownedInTank : t.placeInTank}
                              </button>
                              {active && (
                                <button
                                  type="button"
                                  onClick={() => onMoveDecor(d.id)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1 border border-[#38bdf8]/45 text-[#7dd3fc] bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/35 shrink-0"
                                >
                                  <Move className="w-3.5 h-3.5" />
                                  Taşı
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onBuyDecor(d.id)}
                              className="w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                              style={{
                                backgroundColor: canAfford ? '#f5b727' : 'rgba(148, 163, 184, 0.25)',
                                color: canAfford ? '#041824' : '#cbd5e1',
                              }}
                            >
                              {t.buy} · {formatCoins(d.price)}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CASES TAB (Fish + Food Cases) */}
              {activeTab === 'cases' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[...CASE_CATALOG].sort((a, b) => a.price - b.price).map((caseDef) => {
                    const stats = getCaseDropStats(caseDef.id);
                    const canAfford = save.balance >= caseDef.price;
                    return (
                      <div
                        key={caseDef.id}
                        className="rounded-xl p-3.5 border flex flex-col justify-between gap-2.5"
                        style={{
                          background: 'linear-gradient(180deg, rgba(12, 39, 58, 0.96) 0%, rgba(7, 25, 40, 0.96) 100%)',
                          borderColor: caseDef.accentColor,
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <CaseSvg accent={caseDef.accentColor} className="w-11 h-9" />
                            <div className="text-right">
                              <div className="text-[9px] text-sky-200/70">
                                {caseDef.kind === 'food' ? t.caseFoodTag : t.caseFishTag}
                              </div>
                              <div className="font-mono-num font-bold text-sm text-[#fde047]">
                                {formatCoins(caseDef.price)}
                              </div>
                            </div>
                          </div>
                          <div className="font-display font-bold text-sm text-white">{caseDef.name}</div>
                          <div className="text-[11px] text-sky-200/70">{caseDef.subtitle}</div>
                          <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono-num font-bold text-emerald-300 border border-emerald-400/35 bg-emerald-950/50">
                            Min. {formatCoins(getCaseMinReturnValue(caseDef))} (%{Math.round((caseDef.minValueRatio ?? 0.5) * 100)}+)
                          </div>
                          <div className="mt-2 space-y-0.5 text-[10px] font-mono-num">
                            {stats.map((row) => (
                              <div key={row.rarity} className="flex items-center justify-between">
                                <span style={{ color: RARITIES[row.rarity].color }}>
                                  {RARITIES[row.rarity].label}
                                </span>
                                <span className="text-sky-100/85">%{row.percent}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenCase(caseDef.id)}
                          className="w-full py-2 rounded-lg text-xs font-display font-bold cursor-pointer"
                          style={{
                            backgroundColor: canAfford ? caseDef.accentColor : 'rgba(148,163,184,0.28)',
                            color: canAfford ? '#041824' : '#cbd5e1',
                          }}
                        >
                          {t.openCase} · {formatCoins(caseDef.price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* EGGS TAB */}
              {activeTab === 'eggs' && (
                save.eggs.length === 0 ? (
                  <div className="py-8 text-center text-sky-200/75 text-sm">
                    Henüz yumurta yok. Balıklar beslendikçe zamanla yumurta bırakır.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {save.eggs.map((egg) => {
                      const species = getSpeciesById(egg.speciesId);
                      const r = RARITIES[species.rarity];
                      return (
                        <div
                          key={egg.uid}
                          className="rounded-xl p-2.5 border flex flex-col gap-2"
                          style={{ backgroundColor: 'rgba(11, 36, 54, 0.92)', borderColor: r.borderTint }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <EggSvg color={species.primaryColor} className="w-8 h-8 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-display font-bold text-sm text-white truncate">{species.name}</div>
                                <div className="text-[10px] font-mono-num" style={{ color: r.color }}>
                                  {r.label} · {formatCoins(egg.value)}
                                </div>
                              </div>
                            </div>
                            <FishPreviewIcon species={species} className="w-14 h-9 shrink-0" />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => onHatchEgg(egg.uid)}
                              className="py-1.5 rounded-lg text-xs font-bold text-[#041824] bg-[#38bdf8] cursor-pointer"
                            >
                              Çatlat
                            </button>
                            <button
                              type="button"
                              onClick={() => onSellEgg(egg.uid)}
                              className="py-1.5 rounded-lg text-xs font-bold text-[#052113] bg-[#4ade80] cursor-pointer"
                            >
                              Sat ({formatCoins(egg.value)})
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {/* INVENTORY + CARCASSES + FREE RESCUE TAB */}
              {activeTab === 'inventory' && (
                <div className="space-y-3">
                  {save.fish.length === 0 && (
                    <div className="rounded-xl p-4 border border-[#4ade80]/50 bg-[#14532d]/30 text-center">
                      <div className="font-display font-bold text-base text-white">{t.rescueTitle}</div>
                      <p className="text-xs text-sky-100/80 mt-1 mb-3">{t.rescueDesc}</p>
                      <button
                        type="button"
                        onClick={onRescueStarterFish}
                        className="px-5 py-2.5 rounded-xl text-xs font-display font-bold text-[#041824] bg-[#4ade80] hover:bg-[#86efac] cursor-pointer"
                      >
                        {t.rescueBtn}
                      </button>
                    </div>
                  )}

                  {save.carcasses.length > 0 && (
                    <div className="rounded-xl p-2.5 border border-red-500/40 bg-red-950/35">
                      <div className="text-xs font-bold text-red-200 mb-2 flex items-center gap-1.5">
                        <Trash2 className="w-3.5 h-3.5" />
                        {t.cleanupTitle} ({save.carcasses.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {save.carcasses.map((c) => {
                          const sp = getSpeciesById(c.speciesId);
                          return (
                            <button
                              key={c.uid}
                              type="button"
                              onClick={() => onDiscardCarcass(c.uid)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-red-100 bg-red-900/60 hover:bg-red-700/70 border border-red-400/35 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              {sp.name} ({c.cause === 'shark' ? t.trashEaten : t.trashStarved}) · {t.discardTrash}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {save.fish.map((fish) => {
                      const species = getSpeciesById(fish.speciesId);
                      const r = RARITIES[species.rarity];
                      const t = TEMPERAMENT_LABELS[species.temperament];
                      const sellVal = getFishSellValue(fish);
                      return (
                        <div
                          key={fish.uid}
                          className="rounded-xl p-2.5 border flex flex-col gap-1.5"
                          style={{ backgroundColor: 'rgba(11, 36, 54, 0.92)', borderColor: r.borderTint }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FishPreviewIcon species={species} className="w-16 h-11 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="font-display font-bold text-sm text-white truncate">{species.name}</div>
                              <div className="text-[10px] font-mono-num flex items-center gap-1 flex-wrap">
                                <span style={{ color: t.color }}>{t.label}</span>
                                <span className="text-white/30">·</span>
                                <span className="text-[#38bdf8]">{fish.growth.toFixed(2)}x</span>
                                <span className="text-white/30">·</span>
                                <span className="text-[#4ade80]">{formatCoins(sellVal)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-white/12 overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.max(2, Math.min(100, fish.hunger))}%`,
                                  backgroundColor: getHungerColor(fish.hunger),
                                }}
                              />
                            </div>
                            <span
                              className="text-[10px] font-mono-num font-semibold w-9 text-right"
                              style={{ color: getHungerColor(fish.hunger) }}
                            >
                              %{Math.round(fish.hunger)}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => onFeedSingleFish(fish.uid)}
                              className="py-1.5 rounded-lg text-xs font-bold text-[#041824] bg-[#38bdf8] cursor-pointer"
                            >
                              Besle
                            </button>
                            <button
                              type="button"
                              onClick={() => onSellFish(fish.uid)}
                              className="py-1.5 rounded-lg text-xs font-bold text-[#052113] bg-[#4ade80] cursor-pointer"
                            >
                              Sat ({formatCoins(sellVal)})
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Unified Bottom Dock — raised safely above mobile home gesture bar with roomy non-scrolling grid */}
        <div className="shrink-0 pointer-events-auto w-full flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onToggleDockHidden();
            }}
            className="mb-1 px-4 py-1.5 min-h-[30px] rounded-t-xl text-[11px] font-bold text-sky-100/90 hover:text-white border border-b-0 border-sky-200/24 inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-transform"
            style={{
              background: 'linear-gradient(180deg, rgba(13, 48, 74, 0.94) 0%, rgba(6, 26, 40, 0.94) 100%)',
              boxShadow: '0 -4px 12px rgba(0,0,0,0.22)',
            }}
          >
            {dockHidden ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-[#fde047]" />
                {t.show}
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-sky-300" />
                {t.hide}
              </>
            )}
          </button>

          {!dockHidden && (
            <nav
              aria-label="Akvaryum araçları"
              className="dock-nav-bar p-2 rounded-[22px] border border-sky-200/25"
              style={{
                background: 'linear-gradient(180deg, rgba(10, 38, 58, 0.96) 0%, rgba(4, 18, 30, 0.97) 100%)',
                boxShadow: '0 14px 36px rgba(0,0,0,0.52), inset 0 1px 0 rgba(186,230,253,0.2)',
              }}
            >
              {(
                [
                  { id: 'shop' as const, label: t.tabShop, Icon: ShoppingBag, badge: 0 },
                  { id: 'foods' as const, label: t.tabFoods, Icon: Utensils, badge: 0 },
                  { id: 'decor' as const, label: t.tabDecor, Icon: Home, badge: 0 },
                  { id: 'cases' as const, label: t.tabCases, Icon: Box, badge: 0 },
                  { id: 'eggs' as const, label: t.tabEggs, Icon: Sparkles, badge: save.eggs.length },
                  { id: 'inventory' as const, label: t.tabTank, Icon: Fish, badge: save.fish.length },
                ]
              ).map(({ id, label, Icon, badge }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      onSelectTab(active ? 'none' : id);
                    }}
                    className="relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 min-h-[54px] sm:min-h-[46px] px-1.5 sm:px-3.5 py-2 sm:py-2.5 rounded-2xl text-[11px] sm:text-sm font-display font-bold cursor-pointer whitespace-nowrap active:scale-[0.95] transition-all border"
                    style={{
                      background: active
                        ? 'linear-gradient(180deg, #fde047 0%, #f59e0b 100%)'
                        : 'linear-gradient(180deg, rgba(19, 58, 86, 0.65) 0%, rgba(10, 34, 52, 0.65) 100%)',
                      borderColor: active ? '#fef08a' : 'rgba(186, 230, 253, 0.14)',
                      color: active ? '#041824' : '#e4f4ff',
                      boxShadow: active ? '0 6px 18px rgba(245, 183, 39, 0.34)' : 'none',
                    }}
                  >
                    <Icon className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] shrink-0" />
                    <span className="leading-none">{label}</span>
                    {badge > 0 && (
                      <span
                        className="absolute -top-1 -right-1 sm:static sm:ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-num font-extrabold flex items-center justify-center leading-none"
                        style={{
                          backgroundColor: active ? '#041824' : id === 'eggs' ? '#38bdf8' : '#f5b727',
                          color: active ? '#fde047' : '#041824',
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="dock-wheel-btn"
                onClick={() => {
                  soundEngine.playTap();
                  onSelectTab('none');
                  onOpenWheel();
                }}
                className="dock-wheel-span flex flex-row items-center justify-center gap-2 min-h-[54px] sm:min-h-[46px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs sm:text-sm font-display font-extrabold cursor-pointer whitespace-nowrap text-[#fffbeb] border border-[#fef08a]/65 active:scale-[0.95] transition-transform"
                style={{
                  background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                  boxShadow: '0 6px 18px rgba(245, 158, 11, 0.38), inset 0 1px 0 rgba(254, 240, 138, 0.45)',
                }}
              >
                <Disc3 className="w-5 h-5 shrink-0" />
                <span>{t.tabWheel}</span>
              </button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
