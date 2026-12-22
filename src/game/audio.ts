import { assetUrl } from './paths';
import { RarityId } from './types';

type SoundKey =
  | 'wheel_tick'
  | 'wheel_stop'
  | 'case_tick'
  | 'case_open'
  | 'feed_plop'
  | 'lose';

const SOUND_FILES: Record<SoundKey, string> = {
  wheel_tick: 'audio/wheel_tick.mp3',
  wheel_stop: 'audio/wheel_stop.mp3',
  case_tick: 'audio/case_tick.mp3',
  case_open: 'audio/case_open.mp3',
  feed_plop: 'audio/feed_plop.mp3',
  lose: 'audio/lose.mp3',
};

/**
 * Clean audio engine:
 * - Only wheel, case, and feed sounds play (all UI/menu sounds stay silent).
 * - Old long jackpot sound is removed completely.
 * - Case & wheel reveal sounds are crisp ~0.4–0.55s rarity-tiered synth hits
 *   inspired by tactical crate openings (distinct tone per rarity, instant playback).
 */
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

  /**
   * Short crisp ~0.4–0.55s synthesized rarity reveal hit (crate-opening style).
   */
  private playTone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = 'triangle',
    endFreq?: number
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = ctx.currentTime + startOffset;
    const tEnd = t0 + duration;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), tEnd);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(tEnd + 0.02);
  }

  private playRarityRevealSynth(rarity: RarityId): void {
    if (this.muted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (rarity === 'common') {
        // Crisp tactical snap + soft blue-tier lock chime (~0.32s)
        this.playTone(ctx, 210, 0, 0.08, 0.16, 'triangle', 120);
        this.playTone(ctx, 523.25, 0.02, 0.28, 0.16, 'sine');
      } else if (rarity === 'rare') {
        // Clean two-note purple-tier chime (~0.40s)
        this.playTone(ctx, 180, 0, 0.09, 0.16, 'triangle', 95);
        this.playTone(ctx, 587.33, 0.0, 0.22, 0.16, 'triangle');
        this.playTone(ctx, 783.99, 0.08, 0.32, 0.19, 'sine');
      } else if (rarity === 'epic') {
        // Bright harmonic pink-tier drop ping (~0.46s)
        this.playTone(ctx, 140, 0, 0.12, 0.2, 'sawtooth', 75);
        this.playTone(ctx, 659.25, 0.0, 0.26, 0.15, 'triangle');
        this.playTone(ctx, 880.0, 0.07, 0.34, 0.18, 'triangle');
        this.playTone(ctx, 1318.5, 0.11, 0.35, 0.12, 'sine');
      } else if (rarity === 'legendary') {
        // Punchy crimson-tier tactical rising chord (~0.52s)
        this.playTone(ctx, 125, 0, 0.16, 0.24, 'triangle', 62);
        this.playTone(ctx, 523.25, 0.0, 0.42, 0.14, 'sawtooth');
        this.playTone(ctx, 783.99, 0.06, 0.42, 0.16, 'triangle');
        this.playTone(ctx, 1046.5, 0.12, 0.40, 0.2, 'sine');
        this.playTone(ctx, 1567.98, 0.15, 0.36, 0.11, 'sine');
      } else {
        // Gold ★: razor-sharp crystal metallic hit + bright high shimmer (~0.55s)
        this.playTone(ctx, 110, 0, 0.18, 0.28, 'triangle', 54);
        this.playTone(ctx, 587.33, 0.0, 0.45, 0.15, 'triangle');
        this.playTone(ctx, 880.0, 0.04, 0.46, 0.17, 'triangle');
        this.playTone(ctx, 1174.66, 0.09, 0.44, 0.18, 'sine');
        this.playTone(ctx, 1760.0, 0.12, 0.42, 0.14, 'sine');
        this.playTone(ctx, 2349.32, 0.16, 0.38, 0.09, 'sine');
      }
    } catch {
      // ignore audio context races
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Menu / UI / ambient sounds disabled (only wheel, case, and feed sounds play!)
  public playTap(): void {}

  public playClick(): void {}

  public playBubble(_pitchScale = 1): void {}

  public playFeedPlop(): void {
    this.playBuffer('feed_plop', 0.54, 0.92 + Math.random() * 0.18);
  }

  public playCoin(): void {}

  public playBigWin(): void {
    this.playRarityRevealSynth('legendary');
  }

  // Replaced old jackpot siren with crisp ~0.55s gold rarity reveal sound
  public playJackpot(): void {
    this.playRarityRevealSynth('gold');
  }

  public playLose(): void {}

  public playWheelWin(rarity: RarityId = 'rare'): void {
    this.playRarityRevealSynth(rarity);
  }

  public playWheelLose(): void {
    this.playBuffer('lose', 0.42, 1.0);
  }

  public playEggLay(): void {}

  public playEggCollect(): void {}

  public playHatch(): void {}

  public playWheelTick(speedRatio = 1): void {
    const now = performance.now();
    if (now - this.lastTickMs < 28) return;
    this.lastTickMs = now;
    const rate = 0.86 + (1 - Math.min(1, Math.max(0, speedRatio))) * 0.28;
    this.playBuffer('wheel_tick', 0.62, rate);
  }

  public playWheelStop(): void {
    this.playBuffer('wheel_stop', 0.52, 1.0);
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

  public playCaseReveal(rarity: RarityId, _itemValue = 0): void {
    this.playRarityRevealSynth(rarity);
  }

  public playBite(): void {}

  public playFishDied(): void {}
}

export const soundEngine = new AquariumAudio();
