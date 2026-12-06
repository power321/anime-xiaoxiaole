(function (global) {
  'use strict';

  const XM = (global.XingMeng = global.XingMeng || {});
  const BGM_SRC = 'sound/882690__josefpres__piano-loops-008-efect-3-octave-long-loop-120-bpm.wav';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmEnabled = false;
      this.bgmAudio = null;

      // Rising combo pentatonic scale (iconic Anipop feeling!)
      this.comboNotes = [
        523.25, 587.33, 659.25, 783.99, 880.0,
        1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
      ];
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopBgm();
      } else if (this.bgmEnabled) {
        this.startBgm();
      }
      return this.muted;
    }

    toggleBgm() {
      this.bgmEnabled = !this.bgmEnabled;
      if (this.bgmEnabled && !this.muted) {
        this.ensureContext();
        this.startBgm();
      } else {
        this.stopBgm();
      }
      return this.bgmEnabled;
    }

    _ensureBgmAudio() {
      if (!this.bgmAudio && typeof Audio !== 'undefined') {
        const audio = new Audio(BGM_SRC);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0.38;
        this.bgmAudio = audio;
      }
      return this.bgmAudio;
    }

    startBgm() {
      if (this.muted || !this.bgmEnabled) return;
      const audio = this._ensureBgmAudio();
      if (!audio) return;
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    }

    stopBgm() {
      if (this.bgmAudio && !this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
    }

    _playTone(ctx, freq, type, vol, duration, attack = 0.008, slideTo = null) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playSelect() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 660, 'sine', 0.12, 0.09, 0.005, 880);
    }

    playSwap() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 420, 'triangle', 0.11, 0.11, 0.005, 620);
    }

    playInvalid() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 260, 'sawtooth', 0.06, 0.12, 0.005, 190);
      setTimeout(() => {
        if (!this.muted && this.ctx) {
          this._playTone(this.ctx, 200, 'sawtooth', 0.05, 0.12, 0.005, 160);
        }
      }, 95);
    }

    playMatch(comboIndex = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const idx = Math.min(Math.max(0, comboIndex - 1), this.comboNotes.length - 1);
      const base = this.comboNotes[idx];
      // Bright marimba bubble chord
      this._playTone(ctx, base, 'sine', 0.18, 0.22, 0.006, base * 1.03);
      this._playTone(ctx, base * 1.25, 'triangle', 0.1, 0.18, 0.01);
      this._playTone(ctx, base * 2, 'sine', 0.06, 0.14, 0.005);
    }

    playIceBreak() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      [1480, 1975, 2489].forEach((f, i) => {
        setTimeout(() => {
          if (!this.muted && this.ctx) {
            this._playTone(this.ctx, f, 'triangle', 0.09, 0.12, 0.003, f * 0.9);
          }
        }, i * 28);
      });
    }

    playSpecialCreate() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => {
          if (!this.muted && this.ctx) {
            this._playTone(this.ctx, f, 'sine', 0.13, 0.2, 0.005);
          }
        }, i * 45);
      });
    }

    playLaser() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 1320, 'sawtooth', 0.09, 0.28, 0.005, 320);
      this._playTone(ctx, 1760, 'sine', 0.13, 0.24, 0.005, 660);
    }

    playBomb() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 190, 'sawtooth', 0.18, 0.34, 0.005, 48);
      this._playTone(ctx, 320, 'triangle', 0.15, 0.28, 0.005, 85);
      this._playTone(ctx, 880, 'sine', 0.1, 0.16, 0.005, 1320);
    }

    playRainbow() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((f, i) => {
        setTimeout(() => {
          if (!this.muted && this.ctx) {
            this._playTone(this.ctx, f, 'sine', 0.14, 0.3, 0.006);
            this._playTone(this.ctx, f * 1.5, 'triangle', 0.06, 0.2, 0.006);
          }
        }, i * 52);
      });
    }

    playWin() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const fanfare = [
        [523.25, 0], [659.25, 110], [783.99, 220], [1046.5, 340],
        [880.0, 500], [1046.5, 620],
      ];
      fanfare.forEach(([f, delay]) => {
        setTimeout(() => {
          if (!this.muted && this.ctx) {
            this._playTone(this.ctx, f, 'sine', 0.17, 0.34, 0.008);
            this._playTone(this.ctx, f * 1.5, 'triangle', 0.08, 0.26, 0.01);
          }
        }, delay);
      });
    }

    playLose() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [
        [440, 0], [392, 160], [349.23, 320], [329.63, 490],
      ];
      notes.forEach(([f, delay]) => {
        setTimeout(() => {
          if (!this.muted && this.ctx) {
            this._playTone(this.ctx, f, 'triangle', 0.13, 0.28, 0.01);
          }
        }, delay);
      });
    }

    playButton() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this._playTone(ctx, 740, 'sine', 0.1, 0.08, 0.004, 920);
    }
  }

  XM.audio = new SoundEngine();
})(window);
