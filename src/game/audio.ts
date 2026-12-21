import { assetUrl } from './paths';
import { RarityId } from './types';

type SoundKey =
  | 'tap'
  | 'click'
  | 'wheel_tick'
  | 'wheel_stop'
  | 'case_tick'
  | 'case_open'
  | 'reveal_common'
  | 'reveal_rare'
  | 'reveal_epic'
  | 'reveal_gold'
  | 'coin'
  | 'coins_big'
  | 'bubble'
  | 'feed_plop'
  | 'egg_collect'
  | 'hatch'
  | 'bite'
  | 'lose'
  | 'jackpot';

const SOUND_FILES: Record<SoundKey, string> = {
  tap: 'audio/tap.mp3',
  click: 'audio/click.mp3',
  wheel_tick: 'audio/wheel_tick.mp3',
  wheel_stop: 'audio/wheel_stop.mp3',
  case_tick: 'audio/case_tick.mp3',
  case_open: 'audio/case_open.mp3',
  reveal_common: 'audio/reveal_common.mp3',
  reveal_rare: 'audio/reveal_rare.mp3',
  reveal_epic: 'audio/reveal_epic.mp3',
  reveal_gold: 'audio/reveal_gold.mp3',
  coin: 'audio/coin.mp3',
  coins_big: 'audio/coins_big.mp3',
  bubble: 'audio/bubble.mp3',
  feed_plop: 'audio/feed_plop.mp3',
  egg_collect: 'audio/egg_collect.mp3',
  hatch: 'audio/hatch.mp3',
  bite: 'audio/bite.mp3',
  lose: 'audio/lose.mp3',
  jackpot: 'audio/jackpot.mp3',
};

class AquariumAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loading = new Map<SoundKey, Promise<AudioBuffer | null>>();
  private preloaded = false;
  private lastTickMs = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.preloaded) {
      this.preloaded = true;
      void this.preloadAll();
    }
  }

  public preloadAll(): void {
    if (typeof window === 'undefined') return;
    (Object.keys(SOUND_FILES) as SoundKey[]).forEach((key) => {
      void this.loadBuffer(key);
    });
  }

  private loadBuffer(key: SoundKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const p = fetch(assetUrl(SOUND_FILES[key]))
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return null;
        const ctx = this.ensureContext();
        if (!ctx) return null;
        return ctx.decodeAudioData(arr);
      })
      .then((decoded) => {
        if (decoded) this.buffers.set(key, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.loading.delete(key);
      });

    this.loading.set(key, p);
    return p;
  }

  private playBuffer(key: SoundKey, volume = 0.6, playbackRate = 1): void {
    if (this.muted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const buf = this.buffers.get(key);
    if (!buf) {
      void this.loadBuffer(key).then((loaded) => {
        if (loaded && !this.muted && this.ctx && this.ctx.state === 'running') {
          this.triggerNode(this.ctx, loaded, volume, playbackRate);
        }
      });
      return;
    }
    this.triggerNode(ctx, buf, volume, playbackRate);
  }

  private triggerNode(ctx: AudioContext, buf: AudioBuffer, volume: number, playbackRate: number): void {
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.5, Math.min(2.0, playbackRate));
      gain.gain.value = Math.max(0.01, Math.min(1.0, volume));
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore playback race errors gracefully
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTap(): void {
    this.playBuffer('tap', 0.42, 0.98 + Math.random() * 0.08);
  }

  public playClick(): void {
    this.playBuffer('click', 0.48, 0.96 + Math.random() * 0.08);
  }

  public playBubble(pitchScale = 1): void {
    this.playBuffer('bubble', 0.45, Math.max(0.7, Math.min(1.45, pitchScale * (0.94 + Math.random() * 0.12))));
  }

  public playFeedPlop(): void {
    this.playBuffer('feed_plop', 0.52, 0.92 + Math.random() * 0.18);
  }

  public playCoin(): void {
    this.playBuffer('coin', 0.55, 0.98 + Math.random() * 0.06);
  }

  public playBigWin(): void {
    this.playBuffer('reveal_gold', 0.58, 1.0);
    window.setTimeout(() => this.playBuffer('coins_big', 0.52, 1.0), 180);
  }

  public playJackpot(): void {
    this.playBuffer('jackpot', 0.78, 1.0);
  }

  public playLose(): void {
    this.playBuffer('lose', 0.44, 0.98);
  }

  public playEggLay(): void {
    this.playBuffer('bubble', 0.34, 0.85);
  }

  public playEggCollect(): void {
    this.playBuffer('egg_collect', 0.52, 1.0);
  }

  public playHatch(): void {
    this.playBuffer('hatch', 0.46, 1.0);
  }

  public playWheelTick(speedRatio = 1): void {
    const now = performance.now();
    if (now - this.lastTickMs < 28) return;
    this.lastTickMs = now;
    const rate = 0.86 + (1 - Math.min(1, Math.max(0, speedRatio))) * 0.28;
    this.playBuffer('wheel_tick', 0.62, rate);
  }

  public playWheelStop(): void {
    this.playBuffer('wheel_stop', 0.65, 1.0);
  }

  public playCaseOpen(): void {
    this.playBuffer('case_open', 0.72, 1.0);
  }

  public playCaseTick(speedRatio = 1): void {
    const now = performance.now();
    if (now - this.lastTickMs < 26) return;
    this.lastTickMs = now;
    const rate = 0.9 + (1 - Math.min(1, Math.max(0, speedRatio))) * 0.26;
    this.playBuffer('case_tick', 0.65, rate);
  }

  public playCaseReveal(rarity: RarityId, itemValue = 0): void {
    // 1-second max jackpot ding ONLY for 20.000₺+ ultra-rare drops!
    if (itemValue >= 20000) {
      this.playBuffer('jackpot', 0.85, 1.0);
      return;
    }
    if (rarity === 'gold') {
      this.playBuffer('reveal_gold', 0.65, 1.0);
      return;
    }
    if (rarity === 'legendary') {
      this.playBuffer('reveal_gold', 0.56, 1.08);
      return;
    }
    if (rarity === 'epic') {
      this.playBuffer('reveal_epic', 0.56, 1.0);
      return;
    }
    if (rarity === 'rare') {
      this.playBuffer('reveal_rare', 0.52, 1.0);
      return;
    }
    this.playBuffer('reveal_common', 0.48, 1.0);
  }

  public playBite(): void {
    this.playBuffer('bite', 0.56, 0.9 + Math.random() * 0.16);
  }

  public playFishDied(): void {
    this.playBuffer('lose', 0.42, 0.88);
  }
}

export const soundEngine = new AquariumAudio();
