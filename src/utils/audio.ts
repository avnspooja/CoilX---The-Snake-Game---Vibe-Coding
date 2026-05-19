class AudioManager {
  ctx: AudioContext | null = null;
  sfxVolume: number = 0.5;
  musicVolume: number = 0.3;
  muted: boolean = false;

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  playTone(freq: number, type: OscillatorType, duration: number, volMultiplier: number = 1, slideFreq?: number) {
    if (this.muted || this.sfxVolume === 0) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideFreq, this.ctx.currentTime + duration);
    }
    
    gain.gain.setValueAtTime(this.sfxVolume * volMultiplier, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playEat() {
    this.playTone(800, 'square', 0.1, 0.1, 1200);   
  }
  
  playPowerUp() {
    this.playTone(400, 'sine', 0.1, 0.2, 800);
    setTimeout(() => this.playTone(600, 'sine', 0.1, 0.2, 1200), 100);
    setTimeout(() => this.playTone(800, 'sine', 0.2, 0.2, 1600), 200);
  }

  playGameOver() {
    this.playTone(300, 'sawtooth', 0.3, 0.2, 100);
    setTimeout(() => this.playTone(200, 'sawtooth', 0.4, 0.2, 50), 200);
  }

  playClick() {
    this.playTone(1000, 'triangle', 0.05, 0.05);
  }

  playMilestone() {
    this.playTone(440, 'square', 0.15, 0.1, 880);
    setTimeout(() => this.playTone(554, 'square', 0.15, 0.1, 1108), 100);
    setTimeout(() => this.playTone(659, 'square', 0.3, 0.1, 1318), 200);
    setTimeout(() => this.playTone(880, 'square', 0.4, 0.1, 1760), 300);
  }
}

export const audioManager = new AudioManager();
