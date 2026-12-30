import { getApiBaseUrl } from '../services/online';
import type { AmbientMixState, AudioEffects, Track } from '../types/music';
import { EQ_FREQUENCIES } from './tapeTracks';

export interface EngineCallbacks {
  onTimeUpdate: (currentSec: number, durationSec: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
  onBufferingChange?: (buffering: boolean) => void;
  onEnded: () => void;
  onError: (message: string) => void;
  onEmbedBlocked?: (track: Track) => void;
}

interface YTPlayerInstance {
  loadVideoById: (id: string, startSeconds?: number) => void;
  cueVideoById: (id: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted?: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          width: string | number;
          height: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Gagal memuat YouTube Player API.'));
      };
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

function createRoomImpulse(ctx: AudioContext, duration = 2.1, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      channelData[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

function createVinylCrackleBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    let pop = 0;
    if (Math.random() > 0.9993) {
      pop = (Math.random() * 0.7 + 0.15) * (Math.random() > 0.5 ? 1 : -1);
    }
    data[i] = last * 0.18 + pop * 0.45;
  }
  return buffer;
}

export class AlunAudioEngine {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement;
  private mediaSource: MediaElementAudioSourceNode | null = null;

  private preGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private warmthFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private crackleGain: GainNode | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private humGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private ambientMix: AmbientMixState = { rain: 0, roomHum: 0, vinylCrackle: 0 };

  private ytHostEl: HTMLDivElement | null = null;
  private ytPlayer: YTPlayerInstance | null = null;
  private ytReady = false;
  private ytInitPromise: Promise<void> | null = null;
  private ytPollTimer: number | null = null;
  private pendingYtLoad: { videoId: string; autoplay: boolean } | null = null;
  private playbackMode: 'audio-element' | 'yt-iframe' = 'audio-element';
  private ytFallbackAttempted = false;
  private desiredAutoplay = false;
  private exactStreamRetried = false;
  private disposed = false;
  private loadGen = 0;

  private activeTrack: Track | null = null;
  private isPlayingState = false;
  private volume = 0.85;
  private muted = false;
  private effects: AudioEffects = {
    eqBands: new Array(10).fill(0),
    vinylWarmth: 0.18,
    vinylCrackle: 0,
    stereoWidth: 0.28,
    playbackRate: 1,
    crossfadeSec: 2,
    normalize: true,
  };

  private objectUrlToRevoke: string | null = null;
  private freqBuffer = new Uint8Array(128);
  private waveBuffer = new Uint8Array(256);
  private callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.preload = 'metadata';

    this.audioEl.addEventListener('waiting', () => {
      if (this.activeTrack && this.playbackMode === 'audio-element') {
        this.callbacks.onBufferingChange?.(true);
      }
    });

    this.audioEl.addEventListener('canplay', () => {
      if (this.activeTrack && this.playbackMode === 'audio-element') {
        this.callbacks.onBufferingChange?.(false);
      }
    });

    this.audioEl.addEventListener('playing', () => {
      if (this.activeTrack && this.playbackMode === 'audio-element') {
        this.isPlayingState = true;
        this.callbacks.onBufferingChange?.(false);
        this.callbacks.onPlayStateChange?.(true);
      }
    });

    this.audioEl.addEventListener('pause', () => {
      if (this.playbackMode === 'audio-element') {
        this.callbacks.onBufferingChange?.(false);
      }
    });

    this.audioEl.addEventListener('timeupdate', () => {
      if (this.activeTrack && this.playbackMode === 'audio-element') {
        const dur =
          Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
            ? this.audioEl.duration
            : this.activeTrack.durationSec;
        this.callbacks.onTimeUpdate(this.audioEl.currentTime, dur);
      }
    });

    this.audioEl.addEventListener('ended', () => {
      if (this.activeTrack && this.playbackMode === 'audio-element') {
        this.isPlayingState = false;
        this.callbacks.onBufferingChange?.(false);
        this.callbacks.onEnded();
      }
    });

    this.audioEl.addEventListener('error', () => {
      this.callbacks.onBufferingChange?.(false);
      if (!this.activeTrack || this.playbackMode !== 'audio-element' || !this.audioEl.getAttribute('src')) return;
      if (this.activeTrack.source === 'youtube' && !this.exactStreamRetried) {
        this.exactStreamRetried = true;
        const vid = this.activeTrack.youtubeId ?? this.activeTrack.id.replace(/^yt-/, '');
        const base = getApiBaseUrl();
        this.audioEl.src = `${base}/api/yt/stream?id=${encodeURIComponent(vid)}&refresh=1`;
        this.audioEl.load();
        if (this.desiredAutoplay) void this.play(this.loadGen);
        return;
      }
      if (this.activeTrack.source === 'youtube' && !this.ytFallbackAttempted) {
        void this.fallbackToYtIframe(this.activeTrack, this.desiredAutoplay);
        return;
      }
      if (this.activeTrack.source !== 'youtube') {
        this.isPlayingState = false;
        this.callbacks.onError('Berkas audio tidak dapat diputar oleh dek.');
      }
    });
  }

  private async fallbackToYtIframe(track: Track, shouldAutoplay: boolean) {
    if (this.disposed || this.ytFallbackAttempted || this.activeTrack?.id !== track.id) {
      return;
    }
    this.ytFallbackAttempted = true;
    this.playbackMode = 'yt-iframe';
    this.ensureCrackleRunning(false);
    if (this.ytHostEl) {
      this.ytHostEl.style.visibility = 'visible';
    }
    const videoId = track.youtubeId ?? track.id.replace(/^yt-/, '');
    try {
      await this.ensureYtPlayer(videoId, shouldAutoplay);
      if (shouldAutoplay && !this.disposed && this.activeTrack?.id === track.id) {
        this.isPlayingState = true;
        this.startYtPoller();
      }
    } catch {
      this.isPlayingState = false;
      this.callbacks.onError('Sumber stream lagu ini sedang tidak tersedia. Coba pilih lagu lain.');
    }
  }

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.preGain = ctx.createGain();
    this.preGain.gain.value = 0.9;

    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      filter.type =
        idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.15;
      filter.gain.value = this.effects.eqBands[idx] ?? 0;
      return filter;
    });

    this.warmthFilter = ctx.createBiquadFilter();
    this.warmthFilter.type = 'lowpass';
    this.warmthFilter.frequency.value = this.computeWarmthCutoff(this.effects.vinylWarmth);
    this.warmthFilter.Q.value = 0.55;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = this.effects.normalize ? -18 : 0;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = this.effects.normalize ? 3.5 : 1;
    this.compressor.attack.value = 0.012;
    this.compressor.release.value = 0.22;

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = createRoomImpulse(ctx);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqBuffer = new Uint8Array(this.analyser.frequencyBinCount);
    this.waveBuffer = new Uint8Array(this.analyser.fftSize);

    let cursor: AudioNode = this.preGain;
    for (const f of this.eqFilters) {
      cursor.connect(f);
      cursor = f;
    }
    cursor.connect(this.warmthFilter);
    this.warmthFilter.connect(this.compressor);

    this.compressor.connect(this.dryGain);
    this.compressor.connect(this.convolver);
    this.convolver.connect(this.wetGain);

    this.dryGain.connect(this.masterGain);
    this.wetGain.connect(this.masterGain);

    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0;
    this.crackleGain.connect(this.masterGain);

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainGain.connect(this.masterGain);

    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humGain.connect(this.masterGain);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    if (typeof ctx.createMediaStreamDestination === 'function') {
      this.recordDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }

    this.mediaSource = ctx.createMediaElementSource(this.audioEl);
    this.mediaSource.connect(this.preGain);

    this.applyEffects(this.effects);
    return ctx;
  }

  getRecordStream(): MediaStream | null {
    try {
      this.ensureContext();
      return this.recordDest?.stream ?? null;
    } catch {
      return null;
    }
  }

  private applyYtAudioSettings() {
    if (!this.ytPlayer || !this.ytReady) return;
    try {
      this.ytPlayer.setVolume(Math.round(this.volume * 100));
      if (this.muted || this.volume === 0) {
        this.ytPlayer.mute();
      } else {
        this.ytPlayer.unMute();
      }
      this.ytPlayer.setPlaybackRate(this.effects.playbackRate);
    } catch {
      // Ignore YT iframe timing warnings
    }
  }

  private async ensureYtPlayer(initialVideoId: string, autoplay: boolean): Promise<void> {
    if (this.disposed) return;

    this.pendingYtLoad = { videoId: initialVideoId, autoplay };

    if (this.ytPlayer && this.ytReady) {
      this.applyYtAudioSettings();
      if (autoplay) {
        this.ytPlayer.loadVideoById(initialVideoId, 0);
        this.ytPlayer.playVideo();
      } else {
        this.ytPlayer.cueVideoById(initialVideoId, 0);
      }
      return;
    }

    if (this.ytInitPromise) {
      await this.ytInitPromise;
      if (this.disposed || !this.ytPlayer || !this.ytReady) return;
      this.applyYtAudioSettings();
      if (autoplay) {
        this.ytPlayer.loadVideoById(initialVideoId, 0);
        this.ytPlayer.playVideo();
      }
      return;
    }

    const base = getApiBaseUrl();
    const useHttpBridge = Boolean(base) && window.location.protocol === 'file:';

    this.ytInitPromise = (async () => {
      if (!useHttpBridge) {
        await loadYouTubeIframeApi();
        if (this.disposed || !window.YT?.Player) return;
      }

      // Remove any stale stray YT hosts left over from strict-mode unmount
      document.querySelectorAll('[data-alun-yt-host="1"]').forEach((el) => el.remove());

      const host = document.createElement('div');
      host.setAttribute('data-alun-yt-host', '1');
      // Keep the player visible-in-layer (non-occluded, above app-shell) with subtle
      // 0.01 opacity so Chromium and Android WebView never mute or suspend iframe audio.
      host.style.position = 'fixed';
      host.style.width = '1px';
      host.style.height = '1px';
      host.style.right = '0px';
      host.style.bottom = '0px';
      host.style.opacity = '0.001';
      host.style.clipPath = 'inset(50%)';
      host.style.overflow = 'hidden';
      host.style.pointerEvents = 'none';
      host.style.zIndex = '1';
      host.setAttribute('aria-hidden', 'true');
      const mount = document.createElement('div');
      host.appendChild(mount);
      document.body.appendChild(host);
      this.ytHostEl = host;

      const handleYtState = (state: number) => {
        if (this.disposed || this.activeTrack?.source !== 'youtube') return;
        if (state === 1) {
          this.isPlayingState = true;
          this.callbacks.onPlayStateChange?.(true);
          this.applyYtAudioSettings();
          if (!useHttpBridge) this.startYtPoller();
        } else if (state === 2) {
          this.isPlayingState = false;
          this.callbacks.onPlayStateChange?.(false);
          this.stopYtPoller();
        } else if (state === 0) {
          this.isPlayingState = false;
          this.callbacks.onPlayStateChange?.(false);
          this.stopYtPoller();
          this.callbacks.onEnded();
        }
      };

      const handleYtError = (code: number) => {
        if (this.disposed || this.activeTrack?.source !== 'youtube') return;
        this.isPlayingState = false;
        this.callbacks.onPlayStateChange?.(false);
        this.stopYtPoller();
        if ((code === 101 || code === 150 || code === 153) && this.callbacks.onEmbedBlocked) {
          this.callbacks.onEmbedBlocked(this.activeTrack);
          return;
        }
        this.callbacks.onError('Sumber stream lagu ini sedang tidak tersedia. Coba pilih lagu lain.');
      };

      if (useHttpBridge) {
        await new Promise<void>((resolve, reject) => {
          const iframe = document.createElement('iframe');
          iframe.width = '120';
          iframe.height = '68';
          iframe.allow = 'autoplay; encrypted-media';
          iframe.style.border = '0';
          const vId = this.pendingYtLoad?.videoId ?? initialVideoId;
          const auto = this.pendingYtLoad?.autoplay ? '1' : '0';
          iframe.src = `${base}/api/yt/player?v=${encodeURIComponent(vId)}&autoplay=${auto}`;
          mount.appendChild(iframe);

          let settled = false;
          let bridgeTime = 0;
          let bridgeDur = 0;
          const postCmd = (msg: Record<string, unknown>) => {
            try {
              iframe.contentWindow?.postMessage({ target: 'alun-yt-bridge', ...msg }, '*');
            } catch {
              // Ignore
            }
          };

          const timeoutId = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              reject(new Error('Pemutar stream HTTP bridge timeout.'));
            }
          }, 10000);

          const onMessage = (ev: MessageEvent) => {
            const d = ev.data as {
              source?: string;
              event?: string;
              state?: number;
              currentTime?: number;
              duration?: number;
              code?: number;
            };
            if (!d || d.source !== 'alun-yt-bridge') return;
            if (d.event === 'ready') {
              this.ytReady = true;
              this.applyYtAudioSettings();
              const pending = this.pendingYtLoad;
              this.pendingYtLoad = null;
              if (pending && this.activeTrack?.youtubeId === pending.videoId) {
                postCmd({ cmd: 'load', videoId: pending.videoId, autoplay: pending.autoplay });
              }
              if (!settled) {
                settled = true;
                window.clearTimeout(timeoutId);
                resolve();
              }
            } else if (d.event === 'state' && typeof d.state === 'number') {
              handleYtState(d.state);
            } else if (d.event === 'time') {
              bridgeTime = Number(d.currentTime || 0);
              bridgeDur = Number(d.duration || 0);
              if (this.activeTrack?.source === 'youtube') {
                this.callbacks.onTimeUpdate(
                  bridgeTime,
                  bridgeDur > 0 ? bridgeDur : this.activeTrack.durationSec
                );
              }
            } else if (d.event === 'error') {
              if (!settled) {
                settled = true;
                window.clearTimeout(timeoutId);
                resolve();
              }
              handleYtError(Number(d.code || 150));
            }
          };

          window.addEventListener('message', onMessage);

          let curVol = Math.round(this.volume * 100);
          let curMuted = this.muted;
          let curRate = this.effects.playbackRate;
          this.ytPlayer = {
            loadVideoById: (id: string) => postCmd({ cmd: 'load', videoId: id, autoplay: true }),
            cueVideoById: (id: string) => postCmd({ cmd: 'load', videoId: id, autoplay: false }),
            playVideo: () => postCmd({ cmd: 'play' }),
            pauseVideo: () => postCmd({ cmd: 'pause' }),
            stopVideo: () => postCmd({ cmd: 'pause' }),
            seekTo: (seconds: number) => postCmd({ cmd: 'seek', seconds }),
            setVolume: (volume: number) => {
              curVol = volume;
              postCmd({ cmd: 'audio', volume: curVol, muted: curMuted, rate: curRate });
            },
            mute: () => {
              curMuted = true;
              postCmd({ cmd: 'audio', volume: curVol, muted: curMuted, rate: curRate });
            },
            unMute: () => {
              curMuted = false;
              postCmd({ cmd: 'audio', volume: curVol, muted: curMuted, rate: curRate });
            },
            setPlaybackRate: (rate: number) => {
              curRate = rate;
              postCmd({ cmd: 'audio', volume: curVol, muted: curMuted, rate: curRate });
            },
            getCurrentTime: () => bridgeTime,
            getDuration: () => bridgeDur,
            getPlayerState: () => (this.isPlayingState ? 1 : 2),
            destroy: () => {
              window.clearTimeout(timeoutId);
              window.removeEventListener('message', onMessage);
              iframe.remove();
            },
          };
        });
        return;
      }

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const timeoutId = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('YouTube IFrame API tidak merespons.'));
          }
        }, 10000);

        this.ytPlayer = new window.YT!.Player(mount, {
          width: 96,
          height: 54,
          videoId: this.pendingYtLoad?.videoId ?? initialVideoId,
          playerVars: {
            autoplay: this.pendingYtLoad?.autoplay ? 1 : 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (this.disposed) {
                if (!settled) {
                  settled = true;
                  window.clearTimeout(timeoutId);
                  resolve();
                }
                return;
              }
              this.ytReady = true;
              this.applyYtAudioSettings();
              const pending = this.pendingYtLoad;
              this.pendingYtLoad = null;
              if (pending && this.activeTrack?.youtubeId === pending.videoId) {
                if (pending.autoplay) {
                  this.ytPlayer?.loadVideoById(pending.videoId, 0);
                  this.ytPlayer?.playVideo();
                } else {
                  this.ytPlayer?.cueVideoById(pending.videoId, 0);
                }
              }
              if (!settled) {
                settled = true;
                window.clearTimeout(timeoutId);
                resolve();
              }
            },
            onStateChange: (ev) => handleYtState(ev.data),
            onError: (ev) => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timeoutId);
                resolve();
              }
              handleYtError(ev.data);
            },
          },
        });
      });
    })();

    try {
      await this.ytInitPromise;
    } finally {
      this.ytInitPromise = null;
    }
  }

  private startYtPoller() {
    this.stopYtPoller();
    this.ytPollTimer = window.setInterval(() => {
      if (!this.ytPlayer || !this.ytReady || this.activeTrack?.source !== 'youtube') return;
      const cur = this.ytPlayer.getCurrentTime?.() ?? 0;
      const dur = this.ytPlayer.getDuration?.() ?? this.activeTrack.durationSec;
      this.callbacks.onTimeUpdate(cur, dur > 0 ? dur : this.activeTrack.durationSec);
    }, 250);
  }

  private stopYtPoller() {
    if (this.ytPollTimer !== null) {
      window.clearInterval(this.ytPollTimer);
      this.ytPollTimer = null;
    }
  }

  private computeWarmthCutoff(amount: number): number {
    const clamped = Math.max(0, Math.min(1, amount));
    return 19000 * Math.pow(2400 / 19000, clamped);
  }

  private ensureCrackleRunning(active: boolean) {
    if (!this.ctx || !this.crackleGain) return;
    if (active && this.effects.vinylCrackle > 0.01 && this.playbackMode === 'audio-element') {
      if (!this.crackleSource) {
        const src = this.ctx.createBufferSource();
        src.buffer = createVinylCrackleBuffer(this.ctx);
        src.loop = true;
        src.connect(this.crackleGain);
        src.start();
        this.crackleSource = src;
      }
      this.crackleGain.gain.setTargetAtTime(
        this.effects.vinylCrackle * 0.14,
        this.ctx.currentTime,
        0.08
      );
    } else {
      this.crackleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  applyEffects(next: AudioEffects) {
    this.effects = {
      ...next,
      eqBands: [...next.eqBands],
    };
    this.audioEl.playbackRate = next.playbackRate;
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setPlaybackRate(next.playbackRate);
      } catch {
        // Ignore unsupported rate
      }
    }

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.eqFilters.forEach((filter, idx) => {
      filter.gain.setTargetAtTime(next.eqBands[idx] ?? 0, now, 0.03);
    });
    this.warmthFilter?.frequency.setTargetAtTime(
      this.computeWarmthCutoff(next.vinylWarmth),
      now,
      0.04
    );
    this.dryGain?.gain.setTargetAtTime(1 - next.stereoWidth * 0.35, now, 0.04);
    this.wetGain?.gain.setTargetAtTime(next.stereoWidth * 0.62, now, 0.04);

    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(next.normalize ? -18 : 0, now, 0.05);
      this.compressor.ratio.setTargetAtTime(next.normalize ? 3.5 : 1, now, 0.05);
    }

    this.ensureCrackleRunning(this.isPlayingState);
    this.syncAmbientNodes();
  }

  setAmbientMix(next: AmbientMixState) {
    this.ambientMix = {
      rain: Math.max(0, Math.min(1, next.rain)),
      roomHum: Math.max(0, Math.min(1, next.roomHum)),
      vinylCrackle: Math.max(0, Math.min(1, next.vinylCrackle)),
    };
    const anyActive =
      this.ambientMix.rain > 0 ||
      this.ambientMix.roomHum > 0 ||
      this.ambientMix.vinylCrackle > 0;
    if (anyActive && !this.ctx) {
      this.ensureContext();
    }
    if (this.ctx?.state === 'suspended' && anyActive) {
      void this.ctx.resume();
    }
    this.syncAmbientNodes();
  }

  private syncAmbientNodes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const rainAmt = this.ambientMix.rain;
    const humAmt = this.ambientMix.roomHum;
    const vinylAmt = Math.max(
      this.ambientMix.vinylCrackle,
      this.isPlayingState ? this.effects.vinylCrackle : 0
    );

    if (this.crackleGain) {
      if (vinylAmt > 0 && !this.crackleSource) {
        const src = this.ctx.createBufferSource();
        src.buffer = createVinylCrackleBuffer(this.ctx);
        src.loop = true;
        src.connect(this.crackleGain);
        src.start();
        this.crackleSource = src;
      }
      this.crackleGain.gain.setTargetAtTime(vinylAmt * 0.16, now, 0.08);
    }

    if (this.rainGain) {
      if (rainAmt > 0 && !this.rainSource) {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < data.length; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2) * 0.35;
        }
        const rainFilter = this.ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1150;
        rainFilter.Q.value = 0.65;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(rainFilter);
        rainFilter.connect(this.rainGain);
        src.start();
        this.rainSource = src;
      }
      this.rainGain.gain.setTargetAtTime(rainAmt * 0.24, now, 0.1);
    }

    if (this.humGain) {
      if (humAmt > 0 && !this.humOsc) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 58;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 140;
        osc.connect(lp);
        lp.connect(this.humGain);
        osc.start();
        this.humOsc = osc;
      }
      this.humGain.gain.setTargetAtTime(humAmt * 0.055, now, 0.1);
    }
  }

  setVolume(volume: number, muted = this.muted) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.audioEl.volume = this.muted ? 0 : this.volume;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.025
      );
    }
    this.applyYtAudioSettings();
  }

  async loadTrack(track: Track | null, resolvedUrl?: string, autoplay = true) {
    const gen = ++this.loadGen;
    this.stopYtPoller();
    this.audioEl.pause();
    // Abort any in-flight HTTP stream download immediately so stale tracks stop consuming bandwidth
    if (this.audioEl.getAttribute('src')) {
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    this.callbacks.onBufferingChange?.(false);

    if (this.ytPlayer && this.ytReady && track?.source !== 'youtube') {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }

    if (this.objectUrlToRevoke) {
      URL.revokeObjectURL(this.objectUrlToRevoke);
      this.objectUrlToRevoke = null;
    }

    if (this.ytHostEl) {
      this.ytHostEl.style.visibility = track?.source === 'youtube' ? 'visible' : 'hidden';
    }
    this.activeTrack = track;
    this.ytFallbackAttempted = false;
    this.exactStreamRetried = false;
    this.desiredAutoplay = autoplay;
    if (!track) {
      this.playbackMode = 'audio-element';
      this.isPlayingState = false;
      this.callbacks.onTimeUpdate(0, 0);
      return;
    }

    const apiBase = getApiBaseUrl();
    const resolvedYoutubeStreamUrl =
      track.source === 'youtube'
        ? track.streamUrl && track.streamUrl.startsWith('http')
          ? track.streamUrl
          : track.streamUrl && track.streamUrl.startsWith('/')
            ? `${apiBase}${track.streamUrl}`
            : track.youtubeId || track.id.startsWith('yt-')
              ? `${apiBase}/api/yt/stream?id=${encodeURIComponent(
                  track.youtubeId ?? track.id.replace(/^yt-/, '')
                )}`
              : undefined
        : undefined;

    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' ||
        window.location.hostname === 'localhost' ||
        window.location.protocol === 'file:');

    const preferDirectStream =
      track.source === 'youtube' &&
      Boolean(resolvedYoutubeStreamUrl) &&
      (isLocalHost ||
        Boolean((window as unknown as { alunDesktop?: { isDesktop?: boolean } }).alunDesktop?.isDesktop));

    if (track.source === 'youtube' && !preferDirectStream) {
      this.playbackMode = 'yt-iframe';
      const videoId = track.youtubeId ?? track.id.replace(/^yt-/, '');
      this.callbacks.onTimeUpdate(0, track.durationSec);
      this.callbacks.onBufferingChange?.(autoplay);
      try {
        await this.ensureYtPlayer(videoId, autoplay);
        if (gen !== this.loadGen || this.disposed) return;
        this.callbacks.onBufferingChange?.(false);
        if (autoplay) {
          this.isPlayingState = true;
          this.callbacks.onPlayStateChange?.(true);
          this.startYtPoller();
        }
      } catch (err) {
        if (gen !== this.loadGen || this.disposed) return;
        this.callbacks.onBufferingChange?.(false);
        this.isPlayingState = false;
        this.callbacks.onPlayStateChange?.(false);
        this.callbacks.onError(
          err instanceof Error ? err.message : 'Gagal memuat dek pemutar stream.'
        );
      }
      return;
    }

    this.playbackMode = 'audio-element';
    const src = resolvedUrl ?? resolvedYoutubeStreamUrl ?? track.streamUrl;
    if (!src) {
      this.callbacks.onError('Alamat berkas audio tidak tersedia.');
      return;
    }
    if (resolvedUrl && resolvedUrl.startsWith('blob:')) {
      this.objectUrlToRevoke = resolvedUrl;
    }

    this.audioEl.src = src;
    this.audioEl.preload = autoplay ? 'auto' : 'metadata';
    this.audioEl.playbackRate = this.effects.playbackRate;
    this.audioEl.load();
    this.callbacks.onTimeUpdate(0, track.durationSec);

    if (autoplay) {
      this.callbacks.onBufferingChange?.(true);
      await this.play(gen);
    } else {
      this.isPlayingState = false;
      this.ensureCrackleRunning(false);
    }
  }

  async play(expectedGen = this.loadGen) {
    if (!this.activeTrack || expectedGen !== this.loadGen) return;
    this.desiredAutoplay = true;

    if (this.playbackMode === 'yt-iframe') {
      const videoId = this.activeTrack.youtubeId ?? this.activeTrack.id.replace(/^yt-/, '');
      await this.ensureYtPlayer(videoId, true);
      if (expectedGen !== this.loadGen || this.disposed) return;
      this.applyYtAudioSettings();
      this.ytPlayer?.playVideo();
      this.isPlayingState = true;
      this.callbacks.onBufferingChange?.(false);
      this.startYtPoller();
      return;
    }

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (expectedGen !== this.loadGen || this.disposed) return;

    if (this.masterGain && this.effects.crossfadeSec > 0.2) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setValueAtTime(Math.max(0.001, target * 0.25), ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(
        target,
        ctx.currentTime + Math.min(0.65, this.effects.crossfadeSec * 0.25)
      );
    }

    try {
      await this.audioEl.play();
      if (expectedGen !== this.loadGen || this.disposed) return;
      this.isPlayingState = true;
      this.callbacks.onBufferingChange?.(false);
      this.ensureCrackleRunning(true);
    } catch (err) {
      if (expectedGen !== this.loadGen || this.disposed) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      this.callbacks.onBufferingChange?.(false);
      if (this.activeTrack.source === 'youtube') {
        await this.fallbackToYtIframe(this.activeTrack, true);
        return;
      }
      this.isPlayingState = false;
      this.callbacks.onError('Browser memblokir pemutaran otomatis. Tekan Putar sekali lagi.');
    }
  }

  playSwitchClick(kind: 'press' | 'release' | 'eject' = 'press') {
    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;

      // Tactile plastic/metal plunger transient + damped mechanical body thud
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'triangle';
      const startFreq = kind === 'eject' ? 195 : kind === 'press' ? 155 : 120;
      thudOsc.frequency.setValueAtTime(startFreq, now);
      thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
      thudGain.gain.setValueAtTime(0.24, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(now);
      thudOsc.stop(now + 0.07);

      // Crisp micro-latch click burst
      const clickLen = Math.floor(ctx.sampleRate * 0.024);
      const clickBuf = ctx.createBuffer(1, clickLen, ctx.sampleRate);
      const data = clickBuf.getChannelData(0);
      for (let i = 0; i < clickLen; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.22));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = clickBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = kind === 'eject' ? 2400 : 1850;
      bp.Q.value = 1.6;
      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.28, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
      noise.connect(bp);
      bp.connect(clickGain);
      clickGain.connect(ctx.destination);
      noise.start(now);
    } catch {
      // Audio playback blocked before user gesture; ignore gracefully
    }
  }

  pause() {
    this.desiredAutoplay = false;
    this.isPlayingState = false;
    this.stopYtPoller();
    this.audioEl.pause();
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
    this.ensureCrackleRunning(false);
  }

  seek(seconds: number) {
    if (!this.activeTrack) return;
    const clamped = Math.max(0, Math.min(this.activeTrack.durationSec, seconds));
    if (this.playbackMode === 'yt-iframe') {
      this.ytPlayer?.seekTo(clamped, true);
      this.callbacks.onTimeUpdate(clamped, this.activeTrack.durationSec);
      return;
    }
    this.audioEl.currentTime = clamped;
    this.callbacks.onTimeUpdate(clamped, this.activeTrack.durationSec);
  }

  getVisualizerData(): { freq: Uint8Array; wave: Uint8Array; peak: number } {
    if (!this.isPlayingState || !this.activeTrack) {
      this.freqBuffer.fill(0);
      this.waveBuffer.fill(128);
      return { freq: this.freqBuffer, wave: this.waveBuffer, peak: 0 };
    }

    if (this.playbackMode === 'yt-iframe') {
      const t = performance.now() / 1000;
      for (let i = 0; i < this.freqBuffer.length; i += 1) {
        const v = Math.max(
          16,
          Math.min(
            230,
            Math.round((Math.sin(t * 5.2 + i * 0.28) * 0.5 + 0.5) * 165 * Math.exp(-i * 0.018))
          )
        );
        this.freqBuffer[i] = v;
      }
      for (let i = 0; i < this.waveBuffer.length; i += 1) {
        this.waveBuffer[i] = Math.round(128 + Math.sin(t * 9 + i * 0.14) * 42);
      }
      return {
        freq: this.freqBuffer,
        wave: this.waveBuffer,
        peak: 0.35 + Math.abs(Math.sin(t * 3.1)) * 0.35,
      };
    }

    if (!this.analyser) {
      this.freqBuffer.fill(0);
      this.waveBuffer.fill(128);
      return { freq: this.freqBuffer, wave: this.waveBuffer, peak: 0 };
    }

    this.analyser.getByteFrequencyData(this.freqBuffer);
    this.analyser.getByteTimeDomainData(this.waveBuffer);
    let maxDev = 0;
    for (let i = 0; i < this.waveBuffer.length; i += 1) {
      const dev = Math.abs(this.waveBuffer[i] - 128) / 128;
      if (dev > maxDev) maxDev = dev;
    }
    return { freq: this.freqBuffer, wave: this.waveBuffer, peak: Math.min(1, maxDev * 2.2) };
  }

  dispose() {
    this.disposed = true;
    this.stopYtPoller();
    this.audioEl.pause();
    this.crackleSource?.stop();
    this.rainSource?.stop();
    this.humOsc?.stop();
    if (this.ytPlayer) {
      try {
        this.ytPlayer.destroy();
      } catch {
        // Ignore teardown error
      }
    }
    this.ytHostEl?.remove();
    if (this.objectUrlToRevoke) {
      URL.revokeObjectURL(this.objectUrlToRevoke);
    }
    void this.ctx?.close();
  }
}
