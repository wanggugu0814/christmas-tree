import { BUILTIN_SONGS } from '../data/songs';
import type { AudioMetrics, BuiltinSongId, TrackRecord } from '../types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface AudioPlaybackFeedback {
  isPlaying: boolean;
  reason?: 'blocked' | 'error';
}

export interface AudioEngineCallbacks {
  onPlaybackFeedback?: (feedback: AudioPlaybackFeedback) => void;
}

/**
 * Decoupled Web Audio Engine:
 * - Warm procedural celesta / music-box synthesizer for 3 built-in Christmas songs
 * - Reused <audio> element connected once to MediaElementAudioSourceNode for custom uploads
 * - Zero-GC 3-band AnalyserNode metrics for 3D visual reactivity
 */
export class AudioEngine {
  private callbacks: AudioEngineCallbacks;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(128);

  private currentTrack: TrackRecord | null = null;
  private currentBlobUrl: string | null = null;
  private isPlaying = false;
  private volume = 0.72;
  private reactiveEnabled = true;
  private playRequestToken = 0;

  constructor(callbacks: AudioEngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  // Built-in music box scheduler state
  private schedulerTimer: number | null = null;
  private currentSongId: BuiltinSongId = 'silent-night';
  private loopStartTime = 0;
  private lastScheduledBeat = -0.01;
  private synthBeatPulse = 0;

  // Smoothed metrics (mutated in-place every frame for zero GC)
  private readonly metrics: AudioMetrics = {
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    beatPulse: 0,
    isPlaying: false,
  };
  private avgBass = 0.12;
  private beatCooldown = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Subtle warm delay shimmer bus for celesta/music-box resonance
      this.synthBus = this.ctx.createGain();
      this.synthBus.gain.value = 0.88;

      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.24;
      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2600;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.3;

      this.synthBus.connect(this.analyser);
      this.synthBus.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(delay);
      wetFilter.connect(wetGain);
      wetGain.connect(this.analyser);

      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Recover from iOS Safari 'interrupted' state when returning from background
      this.ctx.addEventListener('statechange', () => {
        if (this.ctx && this.ctx.state === 'suspended' && this.isPlaying) {
          void this.ctx.resume();
        }
      });
    }
    return this.ctx;
  }

  private ensureAudioElement(ctx: AudioContext): HTMLAudioElement {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.preload = 'auto';
      this.audioEl.setAttribute('playsinline', '');
      this.audioEl.setAttribute('webkit-playsinline', '');

      // Must only call createMediaElementSource ONCE per <audio> element
      this.mediaSource = ctx.createMediaElementSource(this.audioEl);
      if (this.analyser) {
        this.mediaSource.connect(this.analyser);
      }
    }
    return this.audioEl;
  }

  private startCustomAudioPlayback(audioEl: HTMLAudioElement, token: number): void {
    const playPromise = audioEl.play();
    if (!playPromise) return;

    void playPromise.catch((err: unknown) => {
      if (token !== this.playRequestToken) return;
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'AbortError') return;

      this.isPlaying = false;
      this.metrics.isPlaying = false;
      const reason = errName === 'NotAllowedError' ? 'blocked' : 'error';
      this.callbacks.onPlaybackFeedback?.({ isPlaying: false, reason });
    });
  }

  /**
   * Must be called synchronously inside a user click / touch event handler
   * to unlock AudioContext cleanly on Chrome & iOS Safari.
   */
  public unlockSync(): void {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setReactiveEnabled(enabled: boolean): void {
    this.reactiveEnabled = enabled;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public playTrack(track: TrackRecord): void {
    this.unlockSync();
    const ctx = this.ensureContext();
    this.stopInternal(false);
    const token = ++this.playRequestToken;

    this.currentTrack = track;
    this.isPlaying = true;
    this.metrics.isPlaying = true;

    if (track.source === 'builtin') {
      this.currentSongId = track.builtinId ?? 'silent-night';
      this.startMusicBox(ctx);
    } else if (track.blob) {
      const audioEl = this.ensureAudioElement(ctx);
      if (this.currentBlobUrl) {
        URL.revokeObjectURL(this.currentBlobUrl);
      }
      this.currentBlobUrl = URL.createObjectURL(track.blob);
      audioEl.src = this.currentBlobUrl;
      audioEl.currentTime = 0;
      this.startCustomAudioPlayback(audioEl, token);
    } else {
      this.isPlaying = false;
      this.metrics.isPlaying = false;
      this.callbacks.onPlaybackFeedback?.({ isPlaying: false, reason: 'error' });
    }
  }

  public pause(): void {
    this.playRequestToken++;
    this.stopInternal(true);
  }

  public resume(fallbackTrack?: TrackRecord): void {
    this.unlockSync();
    const track = this.currentTrack ?? fallbackTrack;
    if (!track) return;

    if (track.source === 'custom' && this.audioEl && this.currentTrack?.id === track.id) {
      const token = ++this.playRequestToken;
      this.isPlaying = true;
      this.metrics.isPlaying = true;
      this.startCustomAudioPlayback(this.audioEl, token);
      return;
    }

    this.playTrack(track);
  }

  private stopInternal(clearPlayingFlag: boolean): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    if (clearPlayingFlag) {
      this.isPlaying = false;
      this.metrics.isPlaying = false;
    }
  }

  private startMusicBox(ctx: AudioContext): void {
    this.loopStartTime = ctx.currentTime + 0.05;
    this.lastScheduledBeat = -0.01;
    this.scheduleNotes();
    this.schedulerTimer = window.setInterval(() => this.scheduleNotes(), 80);
  }

  private scheduleNotes(): void {
    if (!this.ctx || !this.synthBus || !this.isPlaying) return;
    const song = BUILTIN_SONGS[this.currentSongId];
    const secPerBeat = 60 / song.bpm;
    const lookAheadSec = 0.24;

    let elapsedBeats = (this.ctx.currentTime - this.loopStartTime) / secPerBeat;
    const horizonBeats = elapsedBeats + lookAheadSec / secPerBeat;

    if (elapsedBeats >= song.loopBeats) {
      const loops = Math.floor(elapsedBeats / song.loopBeats);
      this.loopStartTime += loops * song.loopBeats * secPerBeat;
      elapsedBeats -= loops * song.loopBeats;
      this.lastScheduledBeat = -0.01;
    }

    for (const note of song.notes) {
      if (note.beat > this.lastScheduledBeat && note.beat <= horizonBeats) {
        const when = this.loopStartTime + note.beat * secPerBeat;
        this.triggerCelestaNote(this.ctx, this.synthBus, note.midi, when, note.duration * secPerBeat, note.velocity);
      }
    }

    this.lastScheduledBeat = Math.min(horizonBeats, song.loopBeats);
  }

  private triggerCelestaNote(
    ctx: AudioContext,
    destination: AudioNode,
    midi: number,
    startTime: number,
    durationSec: number,
    velocity: number
  ): void {
    const freq = midiToFreq(midi);
    const now = Math.max(ctx.currentTime, startTime);
    const decay = Math.min(2.2, Math.max(0.55, durationSec * 1.15));

    // Warm fundamental sine
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Delicate bell-like 2nd harmonic triangle
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    // Gentle sparkle 3rd harmonic
    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    const noteGain = ctx.createGain();

    g1.gain.value = 0.72;
    g2.gain.value = 0.14;
    g3.gain.value = 0.045;

    const peak = velocity * 0.22;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(noteGain);
    g2.connect(noteGain);
    g3.connect(noteGain);
    noteGain.connect(destination);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    const stopAt = now + decay + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    if (midi >= 60 && velocity >= 0.7) {
      this.synthBeatPulse = Math.min(1, this.synthBeatPulse + 0.52);
    }
  }

  /**
   * Called once per animation frame inside Three.js render loop.
   * Returns a reused metrics object (zero heap allocation).
   */
  public sample(elapsedSec: number): AudioMetrics {
    this.synthBeatPulse *= 0.9;

    if (!this.isPlaying || !this.reactiveEnabled || !this.analyser) {
      // Gentle serene organic breathing fallback when paused or reactivity disabled
      const breath = 0.18 + 0.1 * Math.sin(elapsedSec * 1.15);
      this.metrics.bass += (breath * 0.65 - this.metrics.bass) * 0.08;
      this.metrics.mid += (breath * 0.8 - this.metrics.mid) * 0.08;
      this.metrics.treble += ((0.14 + 0.08 * Math.cos(elapsedSec * 1.6)) - this.metrics.treble) * 0.08;
      this.metrics.energy = (this.metrics.bass + this.metrics.mid + this.metrics.treble) / 3;
      this.metrics.beatPulse *= 0.88;
      this.metrics.isPlaying = this.isPlaying;
      return this.metrics;
    }

    this.analyser.getByteFrequencyData(this.freqData);

    let bassSum = 0;
    for (let i = 0; i < 7; i++) bassSum += this.freqData[i];
    const rawBass = bassSum / (7 * 255);

    let midSum = 0;
    for (let i = 7; i < 34; i++) midSum += this.freqData[i];
    const rawMid = midSum / (27 * 255);

    let trebleSum = 0;
    for (let i = 34; i < 84; i++) trebleSum += this.freqData[i];
    const rawTreble = trebleSum / (50 * 255);

    // Subtle lift so delicate celesta melodies also visibly breathe the lights
    const targetBass = Math.min(1, rawBass * 1.5 + this.synthBeatPulse * 0.25);
    const targetMid = Math.min(1, rawMid * 1.9 + this.synthBeatPulse * 0.18);
    const targetTreble = Math.min(1, rawTreble * 2.2);

    this.metrics.bass += (targetBass - this.metrics.bass) * 0.18;
    this.metrics.mid += (targetMid - this.metrics.mid) * 0.18;
    this.metrics.treble += (targetTreble - this.metrics.treble) * 0.22;
    this.metrics.energy =
      this.metrics.bass * 0.45 + this.metrics.mid * 0.35 + this.metrics.treble * 0.2;

    this.avgBass = this.avgBass * 0.96 + targetBass * 0.04;
    if (this.beatCooldown > 0) {
      this.beatCooldown--;
    } else if (targetBass > Math.max(0.16, this.avgBass * 1.18)) {
      this.metrics.beatPulse = Math.min(1, this.metrics.beatPulse + 0.65);
      this.beatCooldown = 12;
    }
    this.metrics.beatPulse = Math.max(this.metrics.beatPulse * 0.9, this.synthBeatPulse * 0.7);
    this.metrics.isPlaying = true;
    return this.metrics;
  }

  public dispose(): void {
    this.playRequestToken++;
    this.stopInternal(true);
    if (this.audioEl) {
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
      this.audioEl = null;
    }
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
