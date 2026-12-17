/**
 * js/audio.js
 * Harici ses dosyası kullanmadan WebAudio API ile 8-bit tarzı ses efektleri üretir.
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.paused = false;
  }

  /** İlk kullanıcı etkileşiminde AudioContext'i başlatır / uyandırır */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.paused) {
      this.ctx.resume().catch(() => {});
    }
  }

  /** Oyun duraklatıldığında tüm sesleri dondurur */
  pauseAll() {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /** Oyun devam ettirildiğinde sesleri açar */
  resumeAll() {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.paused) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.paused) {
        this.unlock();
        this.playClick();
      }
    }
    return this.muted;
  }

  /** Tekil 8-bit nota çalıcı (square, triangle, sawtooth) */
  _tone(freq, duration, {
    type = 'square',
    volume = 0.12,
    delay = 0,
    slideTo = null,
    pan = 0,
  } = {}) {
    if (this.muted || this.paused) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Stereo panning (gece hırsız ayak sesleri için yön hissi)
    if (typeof this.ctx.createStereoPanner === 'function' && pan !== 0) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(this.ctx.destination);
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Kısa gürültü (ayak sesi, çarpma vb.) */
  _noise(duration, { volume = 0.08, delay = 0, pan = 0 } = {}) {
    if (this.muted || this.paused) return;
    this.unlock();
    if (!this.ctx) return;

    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);

    if (typeof this.ctx.createStereoPanner === 'function' && pan !== 0) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      gain.connect(this.ctx.destination);
    }

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  /** UI tıklama sesi */
  playClick() {
    this._tone(660, 0.055, { type: 'square', volume: 0.08 });
    this._tone(880, 0.045, { type: 'square', volume: 0.06, delay: 0.03 });
  }

  /** Karakter kartı seçim sesi */
  playSelect() {
    this._tone(523.25, 0.06, { type: 'square', volume: 0.09 });
    this._tone(783.99, 0.08, { type: 'square', volume: 0.09, delay: 0.055 });
  }

  /** Görevli uyarı düdüğü / uyarısı */
  playWarn() {
    this._tone(920, 0.08, { type: 'square', volume: 0.11, slideTo: 1120 });
    this._tone(1120, 0.09, { type: 'square', volume: 0.1, delay: 0.085 });
  }

  /** Doğru uyarı ödül melodisi */
  playCorrect() {
    this._tone(587.33, 0.07, { type: 'square', volume: 0.1 });
    this._tone(783.99, 0.07, { type: 'square', volume: 0.1, delay: 0.07 });
    this._tone(1046.5, 0.14, { type: 'square', volume: 0.11, delay: 0.14 });
  }

  /** Yanlış uyarı ceza sesi */
  playWrong() {
    this._tone(220, 0.11, { type: 'sawtooth', volume: 0.12 });
    this._tone(155, 0.18, { type: 'sawtooth', volume: 0.12, delay: 0.1 });
  }

  /** Eser hasarı veya hırsızlık alarmı */
  playAlarm() {
    for (let i = 0; i < 3; i++) {
      this._tone(820, 0.11, { type: 'sawtooth', volume: 0.12, delay: i * 0.22 });
      this._tone(540, 0.11, { type: 'sawtooth', volume: 0.12, delay: i * 0.22 + 0.11 });
    }
  }

  /** Gece karanlıkta hırsız ayak sesi (stereo pan destekli) */
  playThiefStep(pan = 0) {
    this._noise(0.06, { volume: 0.07, pan });
    this._tone(120, 0.05, { type: 'triangle', volume: 0.07, pan, slideTo: 70 });
  }

  /** Hırsız fener ışığına yakalanınca kısa panik sesi */
  playSpotted() {
    this._tone(440, 0.06, { type: 'square', volume: 0.11, slideTo: 880 });
    this._tone(988, 0.09, { type: 'square', volume: 0.1, delay: 0.06 });
  }

  /** Hırsız yakalama fanfarı */
  playCatch() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, idx === 3 ? 0.24 : 0.08, {
        type: 'square',
        volume: 0.12,
        delay: idx * 0.075,
      });
    });
  }

  /** Fener aç/kapa tık sesi */
  playFlashlightToggle(on) {
    this._tone(on ? 720 : 420, 0.04, { type: 'triangle', volume: 0.08 });
  }

  /** Pil şarj sesi */
  playCharge() {
    this._tone(480, 0.06, { type: 'triangle', volume: 0.06, slideTo: 760 });
  }

  /** Gün batımı / geceye geçiş akoru */
  playSunsetTransition() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.22, { type: 'triangle', volume: 0.11, delay: i * 0.18 });
    });
  }

  /** Gün tamamlandı melodisi */
  playDayComplete() {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    const durs = [0.09, 0.09, 0.09, 0.09, 0.3];
    let t = 0;
    notes.forEach((n, i) => {
      this._tone(n, durs[i], { type: 'square', volume: 0.11, delay: t });
      t += durs[i] + 0.02;
    });
  }

  /** Oyun sonu (kaybetme) melodisi */
  playGameOver() {
    const notes = [392, 369.99, 349.23, 261.63];
    notes.forEach((n, i) => {
      this._tone(n, i === 3 ? 0.38 : 0.16, {
        type: 'sawtooth',
        volume: 0.1,
        delay: i * 0.18,
      });
    });
  }

  /** İçecek/yiyecek yere dökülme sesi */
  playSpill() {
    this._noise(0.14, { volume: 0.09 });
    this._tone(340, 0.14, { type: 'triangle', volume: 0.1, slideTo: 130 });
  }

  /** Ziyaretçi döküntüde kayıp düşme sesi */
  playSlip() {
    this._tone(680, 0.16, { type: 'square', volume: 0.1, slideTo: 190 });
    this._noise(0.08, { volume: 0.08, delay: 0.14 });
  }

  /** Paspas temizleme sesi (kısa periyodik) */
  playScrub() {
    this._noise(0.06, { volume: 0.05 });
    this._tone(320, 0.05, { type: 'triangle', volume: 0.04, slideTo: 420 });
  }

  /** Döküntü temizlendi 8-bit parıltı sesi */
  playCleanComplete() {
    this._tone(659.25, 0.07, { type: 'square', volume: 0.09 });
    this._tone(880, 0.07, { type: 'square', volume: 0.09, delay: 0.065 });
    this._tone(1318.5, 0.16, { type: 'square', volume: 0.1, delay: 0.13 });
  }

  /** Eser tamir çekiç/fırça tık sesi */
  playRepairTick() {
    this._tone(520, 0.045, { type: 'square', volume: 0.06, slideTo: 640 });
    this._noise(0.03, { volume: 0.04 });
  }

  /** Eser tamiri tamamlandı 8-bit melodi */
  playRepairComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, i === 3 ? 0.2 : 0.07, {
        type: 'square',
        volume: 0.1,
        delay: i * 0.065,
      });
    });
  }

  /** Tamir kiti kazanma sesi */
  playKitGain() {
    this._tone(740, 0.06, { type: 'triangle', volume: 0.1 });
    this._tone(987.77, 0.12, { type: 'square', volume: 0.09, delay: 0.06 });
  }

  /** Tamir kiti yok uyarı sesi */
  playNoKit() {
    this._tone(190, 0.09, { type: 'sawtooth', volume: 0.1 });
    this._tone(145, 0.12, { type: 'sawtooth', volume: 0.1, delay: 0.08 });
  }

  /** Çalınan eseri geri alma fanfarı */
  playRecover() {
    this._tone(587.33, 0.07, { type: 'square', volume: 0.1 });
    this._tone(880, 0.08, { type: 'square', volume: 0.1, delay: 0.07 });
    this._tone(1174.66, 0.18, { type: 'square', volume: 0.11, delay: 0.14 });
  }

  /** Yaşlı teyze çanta vuruşu ("pat!" efekti) */
  playPurseHit() {
    this._noise(0.11, { volume: 0.15 });
    this._tone(240, 0.14, { type: 'sawtooth', volume: 0.13, slideTo: 70 });
    this._tone(520, 0.08, { type: 'square', volume: 0.08, delay: 0.05, slideTo: 300 });
  }

  /** Okul gezisi sarı otobüs kornası */
  playBusHorn() {
    this._tone(311.13, 0.14, { type: 'sawtooth', volume: 0.1 });
    this._tone(392.0, 0.14, { type: 'sawtooth', volume: 0.09 });
    this._tone(311.13, 0.22, { type: 'sawtooth', volume: 0.1, delay: 0.2 });
    this._tone(392.0, 0.22, { type: 'sawtooth', volume: 0.09, delay: 0.2 });
  }

  /** Çocuk neşeli kahkahası / koşturması */
  playKidLaugh() {
    const notes = [680, 820, 740, 920];
    notes.forEach((n, i) => {
      this._tone(n, 0.055, { type: 'square', volume: 0.07, delay: i * 0.055 });
    });
  }

  /** Çocuk ağlama / küsme sesi */
  playKidCry() {
    this._tone(620, 0.12, { type: 'triangle', volume: 0.1, slideTo: 420 });
    this._tone(540, 0.16, { type: 'triangle', volume: 0.1, delay: 0.13, slideTo: 310 });
  }

  /** Uzaylı ışınlanma (elektrikli teleport) sesi */
  playTeleport() {
    this._tone(280, 0.18, { type: 'sawtooth', volume: 0.09, slideTo: 1280 });
    this._tone(960, 0.14, { type: 'square', volume: 0.07, delay: 0.08, slideTo: 360 });
    this._noise(0.08, { volume: 0.06, delay: 0.04 });
  }

  /** UFO çekme ışını (tractor beam) nabız sesi */
  playTractorBeam() {
    this._tone(220, 0.16, { type: 'triangle', volume: 0.08, slideTo: 440 });
    this._tone(440, 0.16, { type: 'triangle', volume: 0.07, delay: 0.14, slideTo: 260 });
  }

  /** Uzaylı gizli iken tuhaf stereo bip sesi */
  playAlienBeep(pan = 0) {
    this._tone(940, 0.06, { type: 'square', volume: 0.07, pan, slideTo: 1320 });
    this._tone(1180, 0.07, { type: 'triangle', volume: 0.07, delay: 0.065, pan, slideTo: 760 });
  }

  /** Uzaylı gecesi başlangıç alarmı */
  playAlienAlarm() {
    const notes = [440, 622.25, 880, 622.25, 1174.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.13, { type: 'sawtooth', volume: 0.09, delay: i * 0.11, slideTo: n * 1.12 });
    });
  }

  /** Hayalet gecesi başlangıç ürpertici akor / uğultu */
  playGhostNightAlarm() {
    this._tone(130.8, 0.55, { type: 'sine', volume: 0.12, slideTo: 98 });
    this._tone(311.1, 0.42, { type: 'triangle', volume: 0.08, delay: 0.1, slideTo: 277.2 });
    this._tone(466.2, 0.35, { type: 'sine', volume: 0.06, delay: 0.22, slideTo: 392 });
  }

  /** Hayalet gecesi düşük frekanslı ürpertici ambiyans nabzı */
  playGhostAmbience(pan = 0) {
    this._tone(86, 0.65, { type: 'sine', volume: 0.06, pan, slideTo: 72 });
    this._tone(174, 0.48, { type: 'triangle', volume: 0.035, delay: 0.12, pan, slideTo: 152 });
  }

  /** Hayalet eserden çıkarken uğultu sesi */
  playGhostEmerge(pan = 0) {
    this._tone(210, 0.36, { type: 'sine', volume: 0.1, pan, slideTo: 420 });
    this._tone(390, 0.3, { type: 'triangle', volume: 0.07, delay: 0.18, pan, slideTo: 240 });
    this._noise(0.16, { volume: 0.04, delay: 0.05 });
  }

  /** Normal fener <-> Özel Ruh Feneri geçiş tıkırtısı */
  playSpiritSwitch(isSpirit) {
    if (isSpirit) {
      this._tone(520, 0.06, { type: 'triangle', volume: 0.09, slideTo: 980 });
      this._tone(880, 0.08, { type: 'sine', volume: 0.07, delay: 0.05, slideTo: 1240 });
    } else {
      this._tone(480, 0.06, { type: 'square', volume: 0.08, slideTo: 320 });
    }
  }

  /** Ruh feneri aşırı ısınma uyarısı */
  playSpiritOverheat() {
    this._tone(340, 0.14, { type: 'sawtooth', volume: 0.09, slideTo: 140 });
    this._noise(0.12, { volume: 0.07, delay: 0.06 });
  }

  /** Hayalet ruh feneriyle emilirken titreşimli ses */
  playGhostSuckTick(progress = 0) {
    const freq = 340 + progress * 460;
    this._tone(freq, 0.08, { type: 'triangle', volume: 0.065, slideTo: freq + 90 });
  }

  /** Hayalet eserin içine geri sokulduğunda 8-bit spiral emilme sesi */
  playGhostBanish() {
    const notes = [440, 587.3, 784, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.085, { type: 'triangle', volume: 0.1, delay: i * 0.055, slideTo: n * 1.15 });
    });
  }

  /** Hayalet oyuncuya dokunduğunda korku vuruşu sesi */
  playGhostScare() {
    this._tone(160, 0.22, { type: 'sawtooth', volume: 0.14, slideTo: 72 });
    this._tone(620, 0.16, { type: 'square', volume: 0.08, delay: 0.04, slideTo: 220 });
    this._noise(0.14, { volume: 0.09, delay: 0.02 });
  }
}
