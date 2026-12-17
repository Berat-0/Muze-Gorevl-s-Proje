/**
 * js/game.js
 * Ana oyun motoru: 320x180 pixel art Canvas çizimi, 60 FPS döngü,
 * Tam duraklatma (Pause), 5-slot kaydetme/yükleme desteği,
 * Ortak gri/kırmızı ihlal işareti (hırsız + ziyaretçi + döküntü),
 * Yiyecek/içecek dökülme ve basılı tutarak temizleme mekaniği,
 * Yüksek çözünürlüklü net konuşma balonu & metin overlay'i.
 */

import { PALETTE } from './sprites.js';
import { CONFIG } from './config.js';
import {
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  createMuseumMap,
  createArtifacts,
  renderMapToCanvas,
  Player,
  Visitor,
  Spill,
  DroppedArtifact,
  Thief,
  Alien,
  Ghost,
  hasLineOfSight,
} from './entities.js';

export const VIEW_W = 320;
export const VIEW_H = 180;

const DAY_DURATION = CONFIG.PHASES.DAY_DURATION;
const SUNSET_DURATION = CONFIG.PHASES.SUNSET_DURATION;
const NIGHT_DURATION = CONFIG.PHASES.NIGHT_DURATION;
const MAX_SPILLS = CONFIG.SPILL.MAX_ACTIVE;
const CLEAN_DURATION = CONFIG.SPILL.CLEAN_DURATION;

const WARN_PHRASES_CLOSE = [
  'Lütfen geri çekilin!',
  'Eserlere dokunmayın!',
  'Kordonu geçmeyin!',
];

const WARN_PHRASES_DRINK = [
  'İçecekle giremezsiniz!',
  'İçeceği emanete bırakın!',
  'Salonda içecek yasak!',
];

const WARN_PHRASES_FOOD = [
  'Yiyecekle giremezsiniz!',
  'Yiyeceği emanete bırakın!',
  'Salonda yemek yasak!',
];

export class Game {
  constructor({
    canvas,
    speechOverlay = null,
    sprites,
    audio,
    onHudUpdate,
    onDayEnd,
    onGameOver,
    onEventAlert = null,
  }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.speechOverlay = speechOverlay;

    this.sprites = sprites;
    this.audio = audio;
    this.onHudUpdate = onHudUpdate;
    this.onDayEnd = onDayEnd;
    this.onGameOver = onGameOver;
    this.onEventAlert = onEventAlert;

    // Gece feneri karanlık katmanı (320x180 offscreen canvas)
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = VIEW_W;
    this.lightCanvas.height = VIEW_H;
    this.lightCtx = this.lightCanvas.getContext('2d');

    // Harita & sabit zemin önbelleği
    this.mapData = createMuseumMap();
    this.mapCanvas = renderMapToCanvas(this.mapData);

    // Girdi durumu
    this.keys = new Set();
    this.actionHeld = false;
    this.joyVec = { x: 0, y: 0 };
    this.mouseScreen = { x: VIEW_W / 2, y: VIEW_H / 2 };
    this.mouseIdleTime = 999; // Saf delta time ile fare hareketsizlik süresi

    // Oyun ve duraklatma durumu
    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsedTotal = 0;

    this.day = 1;
    this.phase = 'DAY'; // 'DAY' | 'SUNSET' | 'NIGHT' | 'ENDED'
    this.phaseTimer = 0;
    this.nightClearTimer = 0;

    this.score = 0;
    this.security = 100;
    this.warningAllowance = 3;
    this.repairKits = CONFIG.KITS.STARTING;
    this.warnStreak = 0;
    this.seenRepairHint = false;
    this.seenGrannyHint = false;
    this.seenGhostHint = false;
    this.restorationsUsedToday = 0;

    // Özel olaylar (A: Teyze, B: Okul Gezisi, C: Uzaylı, D: Hayalet, E: Gece Seçici)
    this.lastSchoolTripDay = -99;
    this.lastAlienNightDay = -99;
    this.lastGhostNightDay = -99;
    this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.NORMAL; // 'normal' | 'alien' | 'ghost'
    this.lastNightEventType = CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
    this.isSchoolTripDay = false;
    this.isAlienNight = false;
    this.isGhostNight = false;
    this.grannySpawnsToday = 0;
    this.grannyHitsTotal = 0;
    this.awaitingEventConfirm = false;

    this.stats = this._emptyDayStats();

    this.player = new Player('ali', 'GÖREVLİ');
    this.artifacts = createArtifacts();
    this.visitors = [];
    this.spills = [];
    this.droppedArtifacts = [];
    this.thieves = [];
    this.aliens = [];
    this.ghosts = [];
    this.thievesToSpawn = 0;
    this.thiefSpawnTimer = 0;
    this.aliensToSpawn = 0;
    this.alienSpawnTimer = 0;
    this.ghostWavesLeft = 0;
    this.ghostWaveTimer = 0;
    this.ghostAmbienceTimer = 0;
    this.ghostMist = [];
    this.ghostFlickerTimer = 0;
    this.ghostLightFlicker = 1;
    this.visitorSpawnTimer = 0;
    this.scrubSoundTimer = 0;
    this.repairSoundTimer = 0;
    this.noKitCooldown = 0;

    // Görsel efektler
    this.camera = { x: 0, y: 0 };
    this.shakeTimer = 0;
    this.flashOverlay = { color: null, alpha: 0 };
    this.floatingTexts = []; // { x, y, text, color, life, maxLife }
    this.sparkles = [];      // Temizlik & tamir parıltı parçacıkları
    this.soundCues = [];     // Gece ayak sesi / uzaylı bip dalgaları
    this.teleportEffects = []; // Uzaylı ışınlanma yeşil halka efektleri
    this.ufoSkyPass = [];      // Uzaylı gecesi üst pencere UFO geçişleri
    this.bannerText = '';
    this.bannerTimer = 0;

    // Öğretici ipucu & HUD
    this.hintText = '';
    this.seenFirstViolation = false;
    this.hudSyncAccum = 0;
    this.lastInteractPrompt = null; // { worldX, worldY, text }
    this.nearSpillFlag = false;
    this.nearRepairFlag = false;
    this.nearDroppedFlag = false;
  }

  _emptyDayStats() {
    return {
      correctWarnings: 0,
      wrongWarnings: 0,
      thievesCaught: 0,
      aliensCaught: 0,
      ghostsBanished: 0,
      spillsCleaned: 0,
      artifactsRepaired: 0,
      damagedArtifacts: 0,
      stolenArtifacts: 0,
      schoolTripCompleted: false,
      schoolTripBonusKit: false,
      ghostNightAllBanished: false,
      nightEventType: CONFIG.NIGHT_EVENTS.TYPES.NORMAL,
    };
  }

  /** Müze Güvenliğini doğrudan tüm eserlerin dayanıklılık ortalamasından hesaplar (çalınan = 0) */
  recalculateSecurity(triggerGameOverCheck = true) {
    if (!this.artifacts || this.artifacts.length === 0) {
      this.security = 100;
      return this.security;
    }
    let total = 0;
    for (const art of this.artifacts) {
      total += art.state === 'stolen' ? 0 : Math.max(0, Math.min(100, art.durability));
    }
    this.security = Math.max(0, Math.min(100, Math.round(total / this.artifacts.length)));

    if (triggerGameOverCheck && this.security <= 0 && this.running && this.phase !== 'ENDED') {
      this.phase = 'ENDED';
      this.stop();
      this.audio.playGameOver();
      this.onGameOver({
        day: this.day,
        score: this.score,
        stats: { ...this.stats },
        reason: 'Müze Güvenliği sıfırlandı! Tüm eserler hasar gördü veya çalındı.',
      });
    }
    return this.security;
  }

  /** Oyuncuya tamir kiti ekler (en fazla CONFIG.KITS.MAX) */
  addRepairKit(amount = 1, label = null) {
    if (amount <= 0) return false;
    const before = this.repairKits;
    this.repairKits = Math.min(CONFIG.KITS.MAX, this.repairKits + amount);
    if (this.repairKits > before) {
      if (this.running) {
        this.audio.playKitGain();
        this.addFloatingText(
          this.player.x,
          this.player.y - 24,
          label || `+${this.repairKits - before} TAMİR KİTİ!`,
          PALETTE.cyan
        );
      }
      return true;
    }
    return false;
  }

  /** Gün sonu Restorasyon bonusu: skor harcayarak tüm mevcut eserlere +10 dayanıklılık */
  applyRestoration() {
    if (this.restorationsUsedToday >= CONFIG.RESTORATION.MAX_PER_DAY) {
      return { ok: false, reason: 'limit' };
    }
    if (this.score < CONFIG.RESTORATION.COST_SCORE) {
      return { ok: false, reason: 'score' };
    }
    const healable = this.artifacts.filter((a) => a.isDamaged());
    if (healable.length === 0) {
      return { ok: false, reason: 'full' };
    }

    this.score -= CONFIG.RESTORATION.COST_SCORE;
    for (const art of healable) {
      art.heal(CONFIG.RESTORATION.HEAL_AMOUNT);
    }
    this.restorationsUsedToday++;
    this.recalculateSecurity(false);
    this.audio.playRepairComplete();

    return {
      ok: true,
      score: this.score,
      security: this.security,
      restorationsUsed: this.restorationsUsedToday,
      artifacts: this.getArtifactsSnapshot(),
    };
  }

  getArtifactsSnapshot() {
    return this.artifacts.map((a) => ({
      id: a.id,
      name: a.name,
      state: a.state,
      durability: Math.round(a.state === 'stolen' ? 0 : a.durability),
      theftProgress: Math.round((a.theftProgress || 0) * 100) / 100,
    }));
  }

  /** Aktif oyun durumunu slot kaydı için dışa aktarır (v3: dayanıklılık + tamir kiti + ipucu bayrağı) */
  exportSaveState(existingHighScore = 0) {
    this.recalculateSecurity(false);
    return {
      name: this.player.name,
      characterId: this.player.charId,
      day: this.day,
      score: this.score,
      highScore: Math.max(existingHighScore, this.score),
      lastPlayed: new Date().toISOString(),
      phase: this.phase === 'ENDED' ? 'DAY' : this.phase,
      phaseTimer: this.phase === 'ENDED' ? 0 : Math.round(this.phaseTimer * 10) / 10,
      security: Math.round(this.security),
      warningAllowance: this.warningAllowance,
      battery: Math.round(this.player.battery),
      flashlightMode: this.player.flashlightMode,
      spiritEnergy: Math.round(this.player.spiritEnergy),
      spiritOverheatTimer: Math.round(this.player.spiritOverheatTimer * 10) / 10,
      repairKits: this.repairKits,
      warnStreak: this.warnStreak,
      seenRepairHint: this.seenRepairHint,
      seenGrannyHint: this.seenGrannyHint,
      seenGhostHint: this.seenGhostHint,
      lastSchoolTripDay: this.lastSchoolTripDay,
      lastAlienNightDay: this.lastAlienNightDay,
      lastGhostNightDay: this.lastGhostNightDay,
      nightEventType: this.phase === 'NIGHT' ? this.nightEventType : CONFIG.NIGHT_EVENTS.TYPES.NORMAL,
      lastNightEventType: this.lastNightEventType,
      grannyHitsTotal: this.grannyHitsTotal,
      grannySpawnsToday: this.phase === 'ENDED' ? 0 : this.grannySpawnsToday,
      isSchoolTripDay: this.phase === 'ENDED' ? false : this.isSchoolTripDay,
      isAlienNight: this.phase === 'NIGHT' && this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.ALIEN,
      isGhostNight: this.phase === 'NIGHT' && this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.GHOST,
      ghosts: this.phase === 'NIGHT' && this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.GHOST
        ? this.ghosts.map((g) => g.serialize())
        : [],
      ghostWavesLeft: this.phase === 'NIGHT' ? this.ghostWavesLeft : 0,
      ghostWaveTimer: this.phase === 'NIGHT' ? Math.round(this.ghostWaveTimer * 10) / 10 : 0,
      artifacts: this.artifacts.map((a) => ({
        id: a.id,
        state: a.state,
        durability: Math.round(a.state === 'stolen' ? 0 : a.durability),
        theftProgress: Math.round((a.theftProgress || 0) * 100) / 100,
      })),
    };
  }

  /** Kayıtlı slot verisinden oyunu kaldığı gün/faz/durumdan yükler (v2 eski kayıtlarla tam uyumlu) */
  loadFromSlotData(slotData) {
    this.stop();
    this.paused = false;

    this.player = new Player(slotData.characterId || 'ali', slotData.name || 'GÖREVLİ');
    this.day = Math.max(1, slotData.day || 1);
    this.score = Math.max(0, slotData.score || 0);
    this.warningAllowance = typeof slotData.warningAllowance === 'number' ? slotData.warningAllowance : 3;
    this.repairKits = typeof slotData.repairKits === 'number'
      ? Math.max(0, Math.min(CONFIG.KITS.MAX, Math.floor(slotData.repairKits)))
      : CONFIG.KITS.STARTING;
    this.warnStreak = typeof slotData.warnStreak === 'number' ? Math.max(0, slotData.warnStreak) : 0;
    this.seenRepairHint = Boolean(slotData.seenRepairHint);
    this.seenGrannyHint = Boolean(slotData.seenGrannyHint);
    this.seenGhostHint = Boolean(slotData.seenGhostHint);
    this.lastSchoolTripDay = typeof slotData.lastSchoolTripDay === 'number' ? slotData.lastSchoolTripDay : -99;
    this.lastAlienNightDay = typeof slotData.lastAlienNightDay === 'number' ? slotData.lastAlienNightDay : -99;
    this.lastGhostNightDay = typeof slotData.lastGhostNightDay === 'number' ? slotData.lastGhostNightDay : -99;
    this.lastNightEventType = Object.values(CONFIG.NIGHT_EVENTS.TYPES).includes(slotData.lastNightEventType)
      ? slotData.lastNightEventType
      : CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
    this.grannyHitsTotal = typeof slotData.grannyHitsTotal === 'number' ? Math.max(0, slotData.grannyHitsTotal) : 0;
    this.isSchoolTripDay = Boolean(slotData.isSchoolTripDay);

    // Kaydedilmiş gece türünü birebir koru (eski v4/v5 kayıtlardaki isAlienNight ile geriye dönük uyumlu)
    const validNightTypes = Object.values(CONFIG.NIGHT_EVENTS.TYPES);
    if (validNightTypes.includes(slotData.nightEventType)) {
      this.nightEventType = slotData.nightEventType;
    } else if (slotData.isGhostNight) {
      this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.GHOST;
    } else if (slotData.isAlienNight) {
      this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.ALIEN;
    } else {
      this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
    }
    this.isAlienNight = this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.ALIEN;
    this.isGhostNight = this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.GHOST;
    this.grannySpawnsToday = typeof slotData.grannySpawnsToday === 'number' ? Math.max(0, slotData.grannySpawnsToday) : 0;
    this.awaitingEventConfirm = false;
    this.seenFirstViolation = this.day > 1;
    this.restorationsUsedToday = 0;
    this.stats = this._emptyDayStats();

    const fallbackSec = typeof slotData.security === 'number'
      ? Math.max(10, Math.min(100, slotData.security))
      : 100;

    this.artifacts = createArtifacts();
    if (Array.isArray(slotData.artifacts) && slotData.artifacts.length > 0) {
      const stateMap = new Map(slotData.artifacts.map((a) => [a.id, a]));
      for (const art of this.artifacts) {
        const saved = stateMap.get(art.id);
        if (saved) {
          if (['intact', 'damaged', 'stolen'].includes(saved.state)) {
            art.state = saved.state;
          }
          if (typeof saved.durability === 'number' && Number.isFinite(saved.durability)) {
            art.durability = art.state === 'stolen'
              ? 0
              : Math.max(0, Math.min(100, saved.durability));
            if (art.state !== 'stolen') {
              art.state = art.durability < 100 ? 'damaged' : 'intact';
            }
          } else {
            // Eski kayıtta dayanıklılık alanı yoksa mevcut Müze Güvenliği oranından doldur
            if (art.state === 'stolen') {
              art.durability = 0;
            } else if (art.state === 'damaged') {
              art.durability = Math.max(20, Math.min(75, fallbackSec));
            } else {
              art.durability = fallbackSec;
              if (art.durability < 100) art.state = 'damaged';
            }
          }
          if (typeof saved.theftProgress === 'number') {
            art.theftProgress = Math.max(0, Math.min(0.95, saved.theftProgress));
          }
        } else if (fallbackSec < 100) {
          art.durability = fallbackSec;
          art.state = 'damaged';
        }
      }
    } else if (fallbackSec < 100) {
      // Eski kayıtta artifacts dizisi boşsa güvenlik oranına göre dayanıklılıkları doldur
      for (const art of this.artifacts) {
        art.durability = fallbackSec;
        art.state = 'damaged';
      }
    }

    this.recalculateSecurity(false);

    const savedPhase = slotData.phase || 'DAY';
    this.visitors = [];
    this.spills = [];
    this.droppedArtifacts = [];
    this.thieves = [];
    this.aliens = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.sparkles = [];
    this.soundCues = [];
    this.teleportEffects = [];
    this.ufoSkyPass = [];
    this.ghostMist = [];

    const diff = CONFIG.getDayDifficulty(this.day);

    if (savedPhase === 'NIGHT') {
      this.phase = 'NIGHT';
      this.phaseTimer = Math.max(0, Math.min(NIGHT_DURATION - 5, slotData.phaseTimer || 0));
      this.nightClearTimer = 0;
      this.player.resetForPhase(true);
      this.player.battery = typeof slotData.battery === 'number' ? slotData.battery : 100;
      this.player.flashlightMode = slotData.flashlightMode === 'spirit' ? 'spirit' : 'normal';
      this.player.spiritEnergy = typeof slotData.spiritEnergy === 'number'
        ? Math.max(0, Math.min(CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY, slotData.spiritEnergy))
        : CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY;
      this.player.spiritOverheatTimer = typeof slotData.spiritOverheatTimer === 'number'
        ? Math.max(0, slotData.spiritOverheatTimer)
        : 0;

      // Gece ortasında kapatıp açılınca kaydedilmiş gece türü birebir yüklenir (asla çakışma/değişme olmaz)
      if (this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.GHOST) {
        this._setupGhostNightSpawns(
          Array.isArray(slotData.ghosts) ? slotData.ghosts : null,
          typeof slotData.ghostWavesLeft === 'number' ? slotData.ghostWavesLeft : null,
          typeof slotData.ghostWaveTimer === 'number' ? slotData.ghostWaveTimer : null
        );
        this.showBanner(`GÜN ${this.day} — HAYALET GECESİ DEVAM`, 2.4);
        this.hintText = 'Q ile özel fenere geç, hayaleti ışıkta tutarak esere geri sok!';
      } else if (this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.ALIEN) {
        this._setupAlienNightSpawns();
        this.showBanner(`GÜN ${this.day} — UZAYLI GECESİ DEVAM`, 2.4);
        this.hintText = 'Uzaylılar ışıktan korkar! Fenerde tutup yavaşlat, yaklaşıp [E] ile yakala!';
      } else {
        this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
        this.isAlienNight = false;
        this.isGhostNight = false;
        this.thievesToSpawn = diff.thiefCount;
        this.thiefSpawnTimer = 1.5;
        this.aliensToSpawn = 0;
        this.ghostWavesLeft = 0;
        this.showBanner(`GÜN ${this.day} — GECE NÖBETİ DEVAM`, 2.4);
        this.hintText = 'Fenerle hırsızları yakala! Işık altındaki hasarlı eserleri [E] basılı tutarak tamir edebilirsin.';
      }
    } else if (savedPhase === 'SUNSET') {
      this.phase = 'SUNSET';
      this.phaseTimer = Math.max(0, Math.min(SUNSET_DURATION - 0.5, slotData.phaseTimer || 0));
      this.player.resetForPhase(false);
      this.showBanner('GÜN BATIMI — GECE NÖBETİ BAŞLIYOR...', 2.4);
      this.hintText = 'Gece nöbetine hazırlan!';
    } else {
      this.phase = 'DAY';
      this.phaseTimer = Math.max(0, Math.min(DAY_DURATION - 5, slotData.phaseTimer || 0));
      this.player.resetForPhase(false);
      // Eğer yeni günün başıysa (phaseTimer === 0) Okul Gezisi kontrolü yap
      if (this.phaseTimer === 0 && !this.isSchoolTripDay && this._rollSchoolTripForDay(this.day)) {
        this.isSchoolTripDay = true;
        this.lastSchoolTripDay = this.day;
      }
      this._populateInitialDayVisitors();
      if (this.isSchoolTripDay && this.phaseTimer === 0 && this.onEventAlert) {
        this._centerCameraImmediate();
        this._emitHud();
        this.render();
        this._triggerEventIntro('school_trip');
        return;
      }
    }

    this._centerCameraImmediate();
    this._emitHud();
    this._startLoop();
  }

  /** Okul Gezisi olasılık & en az 5 gün aralık kuralı */
  _rollSchoolTripForDay(day) {
    if (day < CONFIG.SCHOOL_TRIP.MIN_DAY) return false;
    if (day - this.lastSchoolTripDay < CONFIG.SCHOOL_TRIP.SCHOOL_TRIP_MIN_GAP) return false;
    return Math.random() < CONFIG.SCHOOL_TRIP.DAILY_CHANCE;
  }

  /**
   * E) TEK GECE OLAYI SEÇİCİ (Çakışma Koruması)
   * Her gece için TAM OLARAK BİR tür seçer: 'normal' | 'alien' | 'ghost'.
   * - Okul gezisi gününün gecesi her zaman NORMAL olur (config bayrağıyla).
   * - Her özel tür kendi başlama günü, minimum gün aralığı ve art arda gelmeme kuralına uyar.
   * - Tek rastgele zarla seçildiği için aynı gece birden fazla özel olay asla çakışmaz.
   */
  selectNightEventType(day) {
    const TYPES = CONFIG.NIGHT_EVENTS.TYPES;

    if (this.isSchoolTripDay && CONFIG.NIGHT_EVENTS.BLOCK_SPECIAL_ON_SCHOOL_TRIP) {
      return TYPES.NORMAL;
    }

    const candidates = [];

    const alienEligible =
      day >= CONFIG.ALIEN_NIGHT.MIN_DAY &&
      day - this.lastAlienNightDay >= CONFIG.ALIEN_NIGHT.MIN_GAP &&
      (!CONFIG.NIGHT_EVENTS.PREVENT_CONSECUTIVE_SAME_SPECIAL || this.lastNightEventType !== TYPES.ALIEN);
    if (alienEligible) {
      candidates.push({ type: TYPES.ALIEN, chance: CONFIG.ALIEN_NIGHT.ALIEN_NIGHT_CHANCE });
    }

    const ghostEligible =
      day >= CONFIG.GHOST_NIGHT.MIN_DAY &&
      day - this.lastGhostNightDay >= CONFIG.GHOST_NIGHT.MIN_GAP &&
      (!CONFIG.NIGHT_EVENTS.PREVENT_CONSECUTIVE_SAME_SPECIAL || this.lastNightEventType !== TYPES.GHOST);
    if (ghostEligible) {
      candidates.push({ type: TYPES.GHOST, chance: CONFIG.GHOST_NIGHT.GHOST_NIGHT_CHANCE });
    }

    if (candidates.length === 0) return TYPES.NORMAL;

    const roll = Math.random();
    let acc = 0;
    for (const c of candidates) {
      acc += c.chance;
      if (roll < acc) return c.type;
    }
    return TYPES.NORMAL;
  }

  /** Geriye dönük uyumluluk yardımcısı (Uzaylı Gecesi uygunluk kontrolü) */
  _rollAlienNightForDay(day) {
    if (this.isSchoolTripDay && (CONFIG.NIGHT_EVENTS.BLOCK_SPECIAL_ON_SCHOOL_TRIP || !CONFIG.ALIEN_NIGHT.ALLOW_ON_SCHOOL_TRIP)) {
      return false;
    }
    if (day < CONFIG.ALIEN_NIGHT.MIN_DAY) return false;
    if (day - this.lastAlienNightDay < CONFIG.ALIEN_NIGHT.MIN_GAP) return false;
    if (CONFIG.NIGHT_EVENTS.PREVENT_CONSECUTIVE_SAME_SPECIAL && this.lastNightEventType === CONFIG.NIGHT_EVENTS.TYPES.ALIEN) {
      return false;
    }
    return Math.random() < CONFIG.ALIEN_NIGHT.ALIEN_NIGHT_CHANCE;
  }

  _populateInitialDayVisitors() {
    this.visitorSpawnTimer = 0.6;
    if (this.isSchoolTripDay) {
      // Önce öğretmen ve ilk çocuk grubu gelsin
      this._spawnSpecialVisitor('teacher');
      for (let i = 0; i < 4; i++) {
        this._spawnSpecialVisitor('schoolkid');
      }
      this.showBanner(`GÜN ${this.day} — OKUL GEZİSİ GÜNÜ!`, 3.0);
      this.hintText = 'Okul Gezisi! Çocuklar hızlı ve dikkatsiz. Öğretmeni uyarmak yakındaki çocukları yatıştırır!';
    } else {
      const initialCount = Math.min(4, 1 + Math.ceil(Math.log2(this.day + 1)));
      for (let i = 0; i < initialCount; i++) {
        this._spawnVisitor(i === 0 && this.day === 1 ? null : undefined);
      }
      this.showBanner(`GÜN ${this.day} — GÜNDÜZ NÖBETİ`, 2.6);
      this.hintText = this.day === 1
        ? 'WASD/Ok ile yürü. İhlalciyi [E] ile uyar, döküntüyü [E] basılı tutarak temizle!'
        : `Gün ${this.day}: Hasarlı eserleri [E] basılı tutarak tamir edebilirsin!`;
    }
  }

  _triggerEventIntro(eventType) {
    this.running = true;
    this.paused = true;
    this.awaitingEventConfirm = true;
    if (eventType === 'school_trip') {
      this.audio.playBusHorn();
    } else if (eventType === 'alien_night') {
      this.audio.playAlienAlarm();
    } else if (eventType === 'ghost_night') {
      this.audio.playGhostNightAlarm();
    }
    if (this.onEventAlert) {
      this.onEventAlert(eventType, { day: this.day });
    }
  }

  /** Özel olay uyarı ekranında "BAŞLA"ya basılınca çağrılır */
  confirmEventStart() {
    if (!this.awaitingEventConfirm) return;
    this.awaitingEventConfirm = false;
    this.paused = false;
    this.audio.resumeAll();
    this.lastTime = performance.now();
    this._emitHud();
    this._scheduleNextFrame();
  }

  /** Geriye dönük uyumluluk: yeni oturum başlatıcı */
  startNewSession(profile, startDay = 1, startScore = 0) {
    this.loadFromSlotData({
      name: profile.name,
      characterId: profile.characterId,
      day: startDay,
      score: startScore,
      security: 100,
      warningAllowance: 3,
      repairKits: CONFIG.KITS.STARTING,
      lastSchoolTripDay: -99,
      lastAlienNightDay: -99,
      grannyHitsTotal: 0,
      phase: 'DAY',
      phaseTimer: 0,
      artifacts: [],
    });
  }

  /** Belirli bir günü başlatır — mevcut eser dayanıklılıklarını korur (restorasyon bonusu dahil) */
  startDay(dayNum, resetArtifacts = false, options = {}) {
    this.stop();
    this.paused = false;
    this.awaitingEventConfirm = false;
    this.day = dayNum;
    this.phase = 'DAY';
    this.phaseTimer = 0;
    this.nightClearTimer = 0;
    this.warningAllowance = 3;
    this.restorationsUsedToday = 0;
    this.grannySpawnsToday = 0;
    this.nightEventType = CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
    this.isAlienNight = false;
    this.isGhostNight = false;
    this.stats = this._emptyDayStats();

    // Okul Gezisi günü kontrolü
    if (options.forceSchoolTrip === true) {
      this.isSchoolTripDay = true;
      this.lastSchoolTripDay = dayNum;
    } else if (options.forceSchoolTrip === false) {
      this.isSchoolTripDay = false;
    } else {
      this.isSchoolTripDay = this._rollSchoolTripForDay(dayNum);
      if (this.isSchoolTripDay) {
        this.lastSchoolTripDay = dayNum;
      }
    }

    if (resetArtifacts || !this.artifacts || this.artifacts.length === 0) {
      this.artifacts = createArtifacts();
    } else {
      for (const art of this.artifacts) {
        art.theftProgress = 0;
        art.damageFlash = 0;
        if (art.state === 'stolen') {
          art.state = 'damaged';
          art.durability = CONFIG.ARTIFACT.INSURANCE_NEXT_DAY_DURABILITY;
          art.repairSessionKitPaid = false;
          art.repairSessionHealed = 0;
        }
      }
    }
    this.recalculateSecurity(false);

    this.visitors = [];
    this.spills = [];
    this.droppedArtifacts = [];
    this.thieves = [];
    this.aliens = [];
    this.ghosts = [];
    this.ghostWavesLeft = 0;
    this.ghostWaveTimer = 0;
    this.ghostMist = [];
    this.floatingTexts = [];
    this.sparkles = [];
    this.soundCues = [];
    this.teleportEffects = [];
    this.ufoSkyPass = [];
    this.player.resetForPhase(false);

    this._populateInitialDayVisitors();
    this._centerCameraImmediate();
    this._emitHud();

    if (this.isSchoolTripDay && this.onEventAlert && !options.skipEventAlert) {
      this.render();
      this._triggerEventIntro('school_trip');
      return;
    }
    this._startLoop();
  }

  // =========================================================================
  // DURAKLATMA (PAUSE) VE DÖNGÜ KONTROLÜ
  // =========================================================================
  pause() {
    if (!this.running || this.paused) return false;
    this.paused = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
    this.actionHeld = false;
    this.player.cleaning = false;
    this.player.repairing = false;
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.audio.pauseAll();
    // Son donmuş kareyi koru
    this.render();
    return true;
  }

  resume() {
    if (!this.running || !this.paused) return false;
    this.paused = false;
    this.audio.resumeAll();
    this.lastTime = performance.now();
    this._scheduleNextFrame();
    return true;
  }

  stop() {
    this.running = false;
    this.paused = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
    this.actionHeld = false;
    this.player.cleaning = false;
    this.player.repairing = false;
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.audio.resumeAll();
    this._clearSpeechOverlay();
  }

  _startLoop() {
    if (this.running && !this.paused) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this._scheduleNextFrame();
  }

  _scheduleNextFrame() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const tick = (now) => {
      if (!this.running || this.paused) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.render();
      if (this.running && !this.paused) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  showBanner(text, duration = 2.4) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  addFloatingText(x, y, text, color = PALETTE.gold) {
    this.floatingTexts.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
  }

  addSparkleBurst(x, y) {
    const colors = [PALETTE.gold, PALETTE.ice, PALETTE.lime, PALETTE.white];
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
      const spd = 16 + Math.random() * 22;
      this.sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 6,
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  triggerShake(duration = 0.25, flashColor = null) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    if (flashColor) {
      this.flashOverlay = { color: flashColor, alpha: 0.35 };
    }
  }

  // =========================================================================
  // GİRDİ İŞLEME
  // =========================================================================
  setKey(code, pressed) {
    if (this.paused) return;
    if (pressed) {
      const wasHeld = this.keys.has(code);
      this.keys.add(code);
      if (code === 'KeyE' || code === 'Space') {
        this.actionHeld = true;
        if (!wasHeld) this.triggerAction();
      } else if (code === 'KeyF' && !wasHeld) {
        this.toggleFlashlight();
      } else if ((code === 'KeyQ' || code === 'Tab') && !wasHeld) {
        this.toggleFlashlightMode();
      }
    } else {
      this.keys.delete(code);
      if (code === 'KeyE' || code === 'Space') {
        if (!this.keys.has('KeyE') && !this.keys.has('Space')) {
          this.actionHeld = false;
        }
      }
    }
  }

  /** Mobil aksiyon butonu basılı tutma (döküntü temizleme) için */
  setActionHeld(held) {
    if (this.paused) {
      this.actionHeld = false;
      return;
    }
    this.actionHeld = held;
  }

  setJoystick(x, y) {
    if (this.paused) return;
    this.joyVec.x = x;
    this.joyVec.y = y;
  }

  setMouseCanvasPos(cx, cy) {
    if (this.paused) return;
    this.mouseScreen.x = cx;
    this.mouseScreen.y = cy;
    this.mouseIdleTime = 0;
  }

  toggleFlashlight() {
    if (!this.running || this.paused || this.phase !== 'NIGHT') return;
    this.player.flashlightOn = !this.player.flashlightOn;
    this.audio.playFlashlightToggle(this.player.flashlightOn);
    this._emitHud();
  }

  /** Q / Tab / Mobil buton: Normal Fener <-> Özel Ruh Feneri geçişi */
  toggleFlashlightMode() {
    if (!this.running || this.paused || this.phase !== 'NIGHT') return;
    if (this.player.flashlightMode === 'normal') {
      if (this.player.spiritOverheatTimer > 0 || this.player.spiritEnergy <= 1) {
        this.audio.playSpiritOverheat();
        this.addFloatingText(this.player.x, this.player.y - 20, 'RUH FENERİ ISINDI!', PALETTE.cyan);
        return;
      }
      this.player.flashlightMode = 'spirit';
      this.player.flashlightOn = true;
      this.audio.playSpiritSwitch(true);
      this.addFloatingText(this.player.x, this.player.y - 20, 'RUH FENERİ AÇIK', PALETTE.cyan);
    } else {
      this.player.flashlightMode = 'normal';
      this.audio.playSpiritSwitch(false);
      this.addFloatingText(this.player.x, this.player.y - 20, 'NORMAL FENER', PALETTE.gold);
    }
    this._emitHud();
  }

  /** E tuşu / dokunmatik buton ilk basış: Gündüz UYAR / AL / TEMİZLE / TAMİR, Gece YAKALA / AL / TAMİR */
  triggerAction() {
    if (!this.running || this.paused || this.player.actionCooldown > 0 || this.player.stunTimer > 0) return;

    // 1. Öncelik: Yere düşen çalınmış eseri alıp yerine koyma (Gündüz & Gece)
    const dropped = this._findNearestDroppedArtifact(CONFIG.REPAIR.RECOVER_RANGE);
    if (dropped) {
      this._recoverDroppedArtifact(dropped);
      return;
    }

    if (this.phase === 'DAY') {
      const nearSpill = this._findNearestSpill(CONFIG.SPILL.CLEAN_RANGE);
      const nearViolator = this._findNearestViolator(36);
      const nearRepair = this._findNearestRepairableArtifact(CONFIG.REPAIR.RANGE);

      // Eğer daha yakın bir döküntü veya hasarlı eser varsa basılı tutarak temizleme/tamire odaklan (yanlış uyarı tetikleme!)
      const dViol = nearViolator ? Math.hypot(nearViolator.x - this.player.x, nearViolator.y - this.player.y) : Infinity;
      const dSpill = nearSpill ? Math.hypot(nearSpill.x - this.player.x, nearSpill.y - this.player.y) : Infinity;
      const dRepair = nearRepair ? Math.hypot(nearRepair.x - this.player.x, nearRepair.y - this.player.y) : Infinity;

      if (nearSpill && dSpill < dViol) return;
      if (nearRepair && dRepair < dViol) return;

      this._handleDayWarn();
    } else if (this.phase === 'NIGHT') {
      // Gece önce ışık altındaki hırsızı yakalamayı dene, yoksa yakındaki ışıklı hasarlı eser tamirine bırak
      const caught = this._handleNightCatch();
      if (!caught && this._findNearestRepairableArtifact(CONFIG.REPAIR.RANGE)) {
        return;
      }
    }
  }

  _findNearestSpill(maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const sp of this.spills) {
      const d = Math.hypot(sp.x - this.player.x, sp.y - this.player.y);
      if (d <= bestD) {
        bestD = d;
        best = sp;
      }
    }
    return best;
  }

  _findNearestViolator(maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const v of this.visitors) {
      if (v.removed || !v.hasActiveViolation()) continue;
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d <= bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  /** Yakındaki tamir edilebilir hasarlı eseri bulur (çalınanlar hariç; gece yalnızca fener ışığı altındakiler) */
  _findNearestRepairableArtifact(maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const art of this.artifacts) {
      if (!art.isDamaged()) continue;
      if (this.phase === 'NIGHT') {
        if (!this.player.flashlightOn || !this._isPointInFlashlight(art.x, art.y)) {
          continue;
        }
      }
      const d = Math.hypot(art.x - this.player.x, art.y - this.player.y);
      if (d <= bestD) {
        bestD = d;
        best = art;
      }
    }
    return best;
  }

  _findNearestDroppedArtifact(maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const da of this.droppedArtifacts) {
      const d = Math.hypot(da.x - this.player.x, da.y - this.player.y);
      if (d <= bestD) {
        bestD = d;
        best = da;
      }
    }
    return best;
  }

  _recoverDroppedArtifact(dropped) {
    const idx = this.droppedArtifacts.indexOf(dropped);
    if (idx !== -1) this.droppedArtifacts.splice(idx, 1);

    this.player.actionCooldown = 0.25;
    dropped.artifact.recoverFromThief();
    this.score += CONFIG.REPAIR.RECOVER_SCORE;
    this.audio.playRecover();
    this.addSparkleBurst(dropped.x, dropped.y);
    this.addFloatingText(
      dropped.x,
      dropped.y - 14,
      `${dropped.artifact.name} GERİ KONDU! +${CONFIG.REPAIR.RECOVER_SCORE}`,
      PALETTE.lime
    );
    this.player.say('Eseri yerine koydum!');
    this.recalculateSecurity(false);
    this._emitHud();
  }

  _handleDayWarn() {
    if (this.player.stunTimer > 0) return;

    const RANGE = 36;
    let bestViolator = null;
    let bestViolatorDist = Infinity;
    let bestTeacher = null;
    let bestTeacherDist = Infinity;
    let bestInnocent = null;
    let bestInnocentDist = Infinity;

    for (const v of this.visitors) {
      if (
        v.removed ||
        v.state === 'complying_bin' ||
        v.state === 'complying_retreat' ||
        v.state === 'slipping' ||
        v.state === 'granny_windup' ||
        v.state === 'granny_chase'
      ) continue;
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d > RANGE) continue;

      if (v.hasActiveViolation()) {
        if (d < bestViolatorDist) {
          bestViolatorDist = d;
          bestViolator = v;
        }
      } else if (v.role === 'teacher') {
        if (d < bestTeacherDist) {
          bestTeacherDist = d;
          bestTeacher = v;
        }
      } else if (v.state !== 'sulking') {
        if (d < bestInnocentDist) {
          bestInnocentDist = d;
          bestInnocent = v;
        }
      }
    }

    // Bonus mekanik: Öğretmeni uyarmak yakındaki ihlalci çocukları topluca yatıştırır!
    if (!bestViolator && bestTeacher) {
      const nearbyViolKids = this.visitors.filter(
        (v) => !v.removed && v.role === 'schoolkid' && v.hasActiveViolation() && Math.hypot(v.x - bestTeacher.x, v.y - bestTeacher.y) <= 95
      );
      if (nearbyViolKids.length > 0) {
        this.player.actionCooldown = 0.3;
        this.player.say('Hocam, öğrencilere dikkat!');
        bestTeacher.say('Çocuklar, sıraya geçin!');
        bestTeacher.emote = 'check';
        bestTeacher.emoteTimer = 1.6;
        let calmed = 0;
        for (const kid of nearbyViolKids.slice(0, 3)) {
          kid.comply(this.mapData.bins);
          calmed++;
        }
        const pts = calmed * CONFIG.SCHOOL_TRIP.KID_WARN_SCORE;
        this.score += pts;
        this.stats.correctWarnings += calmed;
        this.warnStreak += calmed;
        this.audio.playWarn();
        this.audio.playCorrect();
        this.addFloatingText(bestTeacher.x, bestTeacher.y - 16, `ÖĞRETMEN YATIŞTIRDI! +${pts}`, PALETTE.lime);
        const streakGoal = this.isSchoolTripDay ? CONFIG.SCHOOL_TRIP.WARN_STREAK_FOR_KIT : CONFIG.KITS.WARN_STREAK_REWARD;
        if (this.warnStreak >= streakGoal && (this.warnStreak % streakGoal) < calmed) {
          this.addRepairKit(1, '+1 TAMİR KİTİ!');
        }
        this._emitHud();
        return;
      }
    }

    if (bestViolator) {
      this.player.actionCooldown = 0.25;
      const kind = bestViolator.getActiveViolationKind();
      let phrases = WARN_PHRASES_CLOSE;
      let pts = CONFIG.SCORE.WARN_CLOSE;
      if (kind === 'drink') {
        phrases = WARN_PHRASES_DRINK;
        pts = CONFIG.SCORE.WARN_CARRY;
      } else if (kind === 'food') {
        phrases = WARN_PHRASES_FOOD;
        pts = CONFIG.SCORE.WARN_CARRY;
      }

      // Yaşlı Teyze ve Okul Gezisi çocukları doğru uyarıda yüksek puan verir
      if (bestViolator.role === 'granny') {
        pts = CONFIG.GRANNY.GRANNY_CORRECT_BONUS;
      } else if (bestViolator.role === 'schoolkid') {
        pts = CONFIG.SCHOOL_TRIP.KID_WARN_SCORE;
      }

      this.player.say(phrases[Math.floor(Math.random() * phrases.length)]);

      if (bestViolator.role === 'granny') {
        // Doğru uyarıda da ihlal düzelir AMA teyze yine çantayla saldırır (daha uzun kaçma penceresi!)
        bestViolator.triggerGrannyRetaliation(this.player, 'correct');
      } else {
        bestViolator.comply(this.mapData.bins);
      }
      this.score += pts;
      this.stats.correctWarnings++;
      this.warnStreak++;
      this.audio.playWarn();
      this.audio.playCorrect();
      this.addFloatingText(
        bestViolator.x,
        bestViolator.y - 16,
        bestViolator.role === 'granny' ? `+${pts} KAÇ!` : `+${pts}`,
        bestViolator.role === 'granny' ? PALETTE.gold : PALETTE.lime
      );

      const streakGoal = this.isSchoolTripDay
        ? CONFIG.SCHOOL_TRIP.WARN_STREAK_FOR_KIT
        : CONFIG.KITS.WARN_STREAK_REWARD;
      if (this.warnStreak > 0 && this.warnStreak % streakGoal === 0) {
        this.addRepairKit(1, `${streakGoal}x SERİ! +1 KİT`);
      }

      if (this.day === 1 && bestViolator.role !== 'granny') {
        this.hintText = 'Harika! Doğru uyarı puan kazandırdı. 5 doğru uyarı serisinde +1 Tamir Kiti kazanırsın!';
      }
      this._emitHud();
    } else if (bestInnocent) {
      this.player.actionCooldown = 0.35;
      this.warnStreak = 0;
      this.stats.wrongWarnings++;

      // A) Suçsuz Yaşlı Teyze uyarılırsa ceza puanı + daha hızlı/sert çanta saldırısı!
      if (bestInnocent.role === 'granny') {
        this.player.say('Şey, teyze dikkat...');
        bestInnocent.triggerGrannyRetaliation(this.player, 'wrong');
        const wrongPenalty = CONFIG.SCORE.WRONG_WARN;
        this.score = Math.max(0, this.score - wrongPenalty);
        this.audio.playWrong();
        this.addFloatingText(bestInnocent.x, bestInnocent.y - 18, `-${wrongPenalty} KAÇ! HIZLI ÇANTA!`, PALETTE.red);
        this.triggerShake(0.16);
        if (this.warningAllowance > 0) {
          this.warningAllowance--;
        }
        this._emitHud();
        return;
      }

      this.player.say('Hey, dikkatli olun!');
      bestInnocent.sulk();
      const penalty = bestInnocent.role === 'schoolkid'
        ? CONFIG.SCHOOL_TRIP.KID_WRONG_WARN_PENALTY
        : CONFIG.SCORE.WRONG_WARN;
      this.score = Math.max(0, this.score - penalty);
      if (bestInnocent.role === 'schoolkid') {
        this.audio.playKidCry();
      } else {
        this.audio.playWrong();
      }
      this.addFloatingText(bestInnocent.x, bestInnocent.y - 16, `-${penalty} YANLIŞ!`, PALETTE.red);
      this.triggerShake(0.18);

      if (this.warningAllowance > 0) {
        this.warningAllowance--;
      } else {
        let nearest = null;
        let minD = Infinity;
        for (const a of this.artifacts) {
          if (a.state === 'stolen') continue;
          const dist = Math.hypot(a.x - this.player.x, a.y - this.player.y);
          if (dist < minD) { minD = dist; nearest = a; }
        }
        if (nearest) {
          nearest.takeDamage(CONFIG.DAMAGE.WRONG_WARNING_NO_STRIKE);
          this.recalculateSecurity(true);
        }
      }
      this._emitHud();
    } else {
      this.player.actionCooldown = 0.2;
      this.player.say('Burada ihlal yok...', 1.1);
      this.audio.playClick();
    }
  }

  _handleGrannyHit(granny, attackKind = 'wrong') {
    const isWrong = attackKind === 'wrong';
    const stunDuration = CONFIG.GRANNY.GRANNY_HIT_STUN_TIME + (isWrong ? CONFIG.GRANNY.GRANNY_WRONG_STUN_BONUS : 0);
    const penalty = CONFIG.GRANNY.HIT_SCORE_PENALTY + (isWrong ? CONFIG.GRANNY.GRANNY_WRONG_EXTRA_PENALTY : 0);

    // Tamir/temizlik yarıda kesilir ama o ana kadarki ilerleme (dayanıklılık / cleanProgress) korunur
    this.player.repairing = false;
    this.player.cleaning = false;
    this.player.stun(stunDuration);
    this.score = Math.max(0, this.score - penalty);
    this.grannyHitsTotal++;
    this.audio.playPurseHit();
    this.triggerShake(isWrong ? 0.38 : 0.3, PALETTE.orange);
    this.player.say('Ah! Başım döndü!', 1.6);
    this.addFloatingText(this.player.x, this.player.y - 22, `PAT! -${penalty}`, PALETTE.red);
    this._emitHud();
  }

  _handleNightCatch() {
    const CATCH_RANGE = 38;
    let targetThief = null;
    let bestThiefD = Infinity;
    let targetAlien = null;
    let bestAlienD = Infinity;

    for (const t of this.thieves) {
      if (t.state === 'caught' || !t.lit) continue;
      const d = Math.hypot(t.x - this.player.x, t.y - this.player.y);
      if (d <= CATCH_RANGE && d < bestThiefD) {
        bestThiefD = d;
        targetThief = t;
      }
    }

    for (const al of this.aliens) {
      if (al.state === 'caught' || al.state === 'teleporting_in' || !al.lit) continue;
      const d = Math.hypot(al.x - this.player.x, al.y - this.player.y);
      if (d <= CATCH_RANGE && d < bestAlienD) {
        bestAlienD = d;
        targetAlien = al;
      }
    }

    // Daha yakın olan ışıklı hedefi (Uzaylı veya Hırsız) yakala
    if (targetAlien && bestAlienD <= bestThiefD) {
      this.player.actionCooldown = 0.3;
      targetAlien.state = 'caught';
      if (targetAlien.targetArtifact) {
        targetAlien.targetArtifact.theftProgress = 0;
      }
      this.score += CONFIG.ALIEN_NIGHT.CATCH_SCORE;
      this.stats.aliensCaught++;
      this.player.say('UZAYLI YAKALANDI!');
      this.audio.playCatch();
      this.addSparkleBurst(targetAlien.x, targetAlien.y);
      this.addFloatingText(targetAlien.x, targetAlien.y - 14, `UZAYLI YAKALANDI! +${CONFIG.ALIEN_NIGHT.CATCH_SCORE}`, PALETTE.lime);
      this.triggerShake(0.18, PALETTE.lime);
      this.addRepairKit(CONFIG.ALIEN_NIGHT.CATCH_KIT_REWARD, '+1 TAMİR KİTİ!');

      if (targetAlien.stolenArtifacts && targetAlien.stolenArtifacts.length > 0) {
        targetAlien.stolenArtifacts.forEach((stolenArt, idx) => {
          this.droppedArtifacts.push(new DroppedArtifact(targetAlien.x + idx * 8, targetAlien.y + 4, stolenArt));
        });
        targetAlien.stolenArtifacts = [];
        this.showBanner('UZAYLI ESERİ BIRAKTI! [E] İLE ALIP YERİNE KOY!', 3.0);
        this.hintText = 'Yerdeki esere yaklaşıp [E] ile yerine koy (%50 dayanıklılıkla döner)!';
      }

      this._emitHud();
      return true;
    }

    if (targetThief) {
      this.player.actionCooldown = 0.3;
      targetThief.state = 'caught';
      if (targetThief.targetArtifact) {
        targetThief.targetArtifact.theftProgress = 0;
      }
      this.score += CONFIG.SCORE.THIEF_CATCH;
      this.stats.thievesCaught++;
      this.player.say('YAKALANDIN!');
      this.audio.playCatch();
      this.addFloatingText(targetThief.x, targetThief.y - 14, `YAKALANDI! +${CONFIG.SCORE.THIEF_CATCH}`, PALETTE.gold);
      this.triggerShake(0.15, PALETTE.gold);

      this.addRepairKit(CONFIG.KITS.THIEF_CATCH_REWARD, '+1 TAMİR KİTİ!');

      if (targetThief.stolenArtifacts && targetThief.stolenArtifacts.length > 0) {
        targetThief.stolenArtifacts.forEach((stolenArt, idx) => {
          const da = new DroppedArtifact(targetThief.x + idx * 8, targetThief.y + 4, stolenArt);
          this.droppedArtifacts.push(da);
        });
        targetThief.stolenArtifacts = [];
        this.showBanner('ESER YERE DÜŞTÜ! [E] İLE ALIP YERİNE KOY!', 3.0);
        this.hintText = 'Hırsızın düşürdüğü esere yaklaşıp [E] ile yerine koy (%50 dayanıklılıkla döner)!';
      }

      this._emitHud();
      return true;
    }

    this.player.actionCooldown = 0.2;
    this.audio.playClick();
    return false;
  }

  // =========================================================================
  // GÜNCELLEME DÖNGÜSÜ (SAF DELTA TIME — DURAKLATINCA HİÇBİR ŞEY İLERLEMEZ)
  // =========================================================================
  update(dt) {
    if (this.paused) return;

    this.elapsedTotal += dt;
    this.mouseIdleTime += dt;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.noKitCooldown > 0) this.noKitCooldown = Math.max(0, this.noKitCooldown - dt);
    if (this.flashOverlay.alpha > 0) {
      this.flashOverlay.alpha = Math.max(0, this.flashOverlay.alpha - dt * 1.1);
    }

    // Eser parıltı ve hasar flaşı
    for (const art of this.artifacts) {
      art.sparkleTimer += dt;
      if (art.damageFlash > 0) art.damageFlash = Math.max(0, art.damageFlash - dt * 2.5);
    }

    // Yere düşen çalınmış eserlerin salınımı
    for (const da of this.droppedArtifacts) {
      da.bobTimer += dt;
    }

    // Uçan puan yazıları
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y -= 14 * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Temizlik & tamir parıltı parçacıkları
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const p = this.sparkles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 26 * dt;
      if (p.life <= 0) this.sparkles.splice(i, 1);
    }

    // Gece ayak sesi / uzaylı bip dalgaları
    for (let i = this.soundCues.length - 1; i >= 0; i--) {
      const sc = this.soundCues[i];
      sc.life -= dt;
      if (sc.life <= 0) this.soundCues.splice(i, 1);
    }

    // Uzaylı ışınlanma halka efektleri
    for (let i = this.teleportEffects.length - 1; i >= 0; i--) {
      const te = this.teleportEffects[i];
      te.life -= dt;
      if (te.life <= 0) this.teleportEffects.splice(i, 1);
    }

    // Uzaylı gecesi üst pencere UFO geçiş animasyonu
    for (const u of this.ufoSkyPass) {
      u.x += u.vx * dt;
      if (u.x > WORLD_W + 40) u.x = -40;
      if (u.x < -40) u.x = WORLD_W + 40;
    }

    // Yakınlık bayrakları (mobil buton ve ipucu için)
    const cleanTarget = this.phase === 'DAY' ? this._findNearestSpill(CONFIG.SPILL.CLEAN_RANGE) : null;
    const repairTarget = (this.phase === 'DAY' || this.phase === 'NIGHT')
      ? this._findNearestRepairableArtifact(CONFIG.REPAIR.RANGE)
      : null;
    const droppedTarget = this._findNearestDroppedArtifact(CONFIG.REPAIR.RECOVER_RANGE);
    this.nearSpillFlag = Boolean(cleanTarget);
    this.nearRepairFlag = Boolean(repairTarget);
    this.nearDroppedFlag = Boolean(droppedTarget);

    // Döküntü temizleme VEYA Eser tamiri (sersemlemişken yapılamaz)
    const dClean = cleanTarget ? Math.hypot(cleanTarget.x - this.player.x, cleanTarget.y - this.player.y) : Infinity;
    const dRepair = repairTarget ? Math.hypot(repairTarget.x - this.player.x, repairTarget.y - this.player.y) : Infinity;

    this.player.cleaning = false;
    this.player.repairing = false;

    if (this.player.stunTimer <= 0 && this.actionHeld && cleanTarget && dClean <= dRepair) {
      this.player.cleaning = true;
      this.player.mopAnimTimer += dt;
      cleanTarget.cleanProgress += dt / CLEAN_DURATION;
      this.scrubSoundTimer -= dt;
      if (this.scrubSoundTimer <= 0) {
        this.scrubSoundTimer = 0.28;
        this.audio.playScrub();
      }
      if (cleanTarget.cleanProgress >= 1) {
        this._completeSpillClean(cleanTarget);
      }
    } else if (this.player.stunTimer <= 0 && this.actionHeld && repairTarget && !droppedTarget) {
      this._processArtifactRepair(repairTarget, dt);
    } else {
      this.scrubSoundTimer = 0;
      this.repairSoundTimer = 0;
      // Sersemleme sırasında kesilen temizlik ilerlemesi kaybolmasın
      if (this.player.stunTimer <= 0) {
        for (const sp of this.spills) {
          if (sp.cleanProgress > 0) {
            sp.cleanProgress = Math.max(0, sp.cleanProgress - dt * 0.25);
          }
        }
      }
    }

    // Oyuncu hareketi (tamir sırasında yerinde durur, temizlikte yavaşlar)
    let mx = this.joyVec.x;
    let my = this.joyVec.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    if (this.player.repairing) {
      mx *= CONFIG.REPAIR.MOVE_SPEED_MULTIPLIER;
      my *= CONFIG.REPAIR.MOVE_SPEED_MULTIPLIER;
    } else if (this.player.cleaning) {
      mx *= 0.25;
      my *= 0.25;
    }

    this.player.update(dt, mx, my, this.mapData.grid, this.artifacts);

    // Fener / bakış açısı güncelleme
    const mouseActive = this.mouseIdleTime < 2.2;
    if (this.phase === 'NIGHT' && mouseActive) {
      const pScreenX = this.player.x - this.camera.x;
      const pScreenY = this.player.y - this.camera.y - 6;
      const angle = Math.atan2(this.mouseScreen.y - pScreenY, this.mouseScreen.x - pScreenX);
      this.player.setAimAngle(angle);
    } else if (this.player.moving) {
      this.player.aimAngle = Math.atan2(my, mx);
    }

    // Döküntüleri güncelle (yayılma + yakın esere hasar riski)
    for (const sp of this.spills) {
      sp.update(dt, this.artifacts, (art, kind) => {
        this._handleArtifactDamaged(art, kind);
      });
    }

    // Kamera yumuşak takip
    this._updateCamera(dt);

    // Faz mantığı
    if (this.phase === 'DAY') {
      this._updateDayPhase(dt);
    } else if (this.phase === 'SUNSET') {
      this._updateSunsetPhase(dt);
    } else if (this.phase === 'NIGHT') {
      this._updateNightPhase(dt);
    }

    // HUD periyodik senkronizasyon (~10 Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this._emitHud();
    }
  }

  /** Eseri kademeli olarak tamir eder; E bırakılırsa ilerleme asla kaybolmaz */
  _processArtifactRepair(art, dt) {
    if (!art || !art.isDamaged()) return;

    const missing = CONFIG.ARTIFACT.MAX_DURABILITY - art.durability;
    // Küçük tamirler (<20 puan) ücretsizdir; büyük tamirler seans başına 1 Tamir Kiti harcar
    const needsKit =
      !art.repairSessionKitPaid &&
      (missing >= CONFIG.REPAIR.SMALL_REPAIR_FREE_LIMIT ||
        art.repairSessionHealed >= CONFIG.REPAIR.SMALL_REPAIR_FREE_LIMIT);

    if (needsKit) {
      if (this.repairKits <= 0) {
        if (this.noKitCooldown <= 0) {
          this.noKitCooldown = 1.4;
          this.player.say('Kit yok!');
          this.audio.playNoKit();
          this.addFloatingText(this.player.x, this.player.y - 20, 'TAMİR KİTİ YOK!', PALETTE.red);
        }
        return;
      }
      this.repairKits--;
      art.repairSessionKitPaid = true;
      this.addFloatingText(this.player.x, this.player.y - 20, '-1 KİT', PALETTE.gold);
      this._emitHud();
    }

    this.player.repairing = true;
    this.player.repairAnimTimer += dt;

    // Her 10 dayanıklılık puanı için SECONDS_PER_10_POINTS (0.5 sn -> 20 puan/sn)
    const pointsPerSec = 10 / CONFIG.REPAIR.SECONDS_PER_10_POINTS;
    const gained = art.heal(pointsPerSec * dt);
    art.repairSessionHealed += gained;

    this.recalculateSecurity(false);

    this.repairSoundTimer -= dt;
    if (this.repairSoundTimer <= 0) {
      this.repairSoundTimer = CONFIG.REPAIR.TICK_SOUND_INTERVAL;
      this.audio.playRepairTick();
    }

    // Tamir %100'e ulaştı!
    if (!art.isDamaged()) {
      this.player.repairing = false;
      this.stats.artifactsRepaired++;
      this.score += CONFIG.REPAIR.COMPLETE_SCORE;
      this.audio.playRepairComplete();
      this.addSparkleBurst(art.x, art.y);
      this.addFloatingText(art.x, art.y - 16, `TAMİR TAMAM! +${CONFIG.REPAIR.COMPLETE_SCORE}`, PALETTE.lime);
      this.player.say('Eser onarıldı!', 1.6);
      this.recalculateSecurity(false);
      this._emitHud();
    }
  }

  _completeSpillClean(spill) {
    const idx = this.spills.indexOf(spill);
    if (idx !== -1) this.spills.splice(idx, 1);
    this.player.cleaning = false;
    this.stats.spillsCleaned++;
    this.score += CONFIG.SPILL.CLEAN_SCORE;
    this.audio.playCleanComplete();
    this.addSparkleBurst(spill.x, spill.y);
    this.addFloatingText(spill.x, spill.y - 12, `TEMİZLENDİ! +${CONFIG.SPILL.CLEAN_SCORE}`, PALETTE.lime);
    this.player.say('Tertemiz oldu!', 1.5);
    this._emitHud();
  }

  _spawnSpill(x, y, kind) {
    if (this.spills.length >= MAX_SPILLS) {
      return null;
    }
    const spill = new Spill(x, y, kind);
    this.spills.push(spill);
    this.audio.playSpill();
    this.addFloatingText(x, y - 12, kind === 'food' ? 'YİYECEK DÖKÜLDÜ!' : 'İÇECEK DÖKÜLDÜ!', PALETTE.orange);
    if (this.day === 1) {
      this.hintText = 'DÖKÜNTÜ OLUŞTU! Üzerine gidip [E] tuşunu BASILI TUTARAK temizle!';
    }
    return spill;
  }

  _updateDayPhase(dt) {
    this.phaseTimer += dt;

    const diff = CONFIG.getDayDifficulty(this.day);
    const maxVisitors = this.isSchoolTripDay
      ? CONFIG.SCHOOL_TRIP.SCHOOL_TRIP_MAX_KIDS + 1 // +1 öğretmen
      : diff.maxVisitors;
    const spawnGap = this.isSchoolTripDay ? 2.4 : diff.spawnInterval;

    this.visitorSpawnTimer -= dt;
    if (this.visitorSpawnTimer <= 0 && this.visitors.length < maxVisitors) {
      if (this.isSchoolTripDay) {
        const hasTeacher = this.visitors.some((v) => !v.removed && v.role === 'teacher');
        if (!hasTeacher) {
          this._spawnSpecialVisitor('teacher');
        } else {
          // Grup halinde 1-2 çocuk getir (üst sınırı aşmadan)
          const roomLeft = maxVisitors - this.visitors.length;
          const groupSize = Math.min(roomLeft, Math.random() < 0.45 ? 2 : 1);
          for (let g = 0; g < groupSize; g++) {
            this._spawnSpecialVisitor('schoolkid');
          }
          if (Math.random() < 0.35) this.audio.playKidLaugh();
        }
      } else {
        this._spawnVisitor();
      }
      this.visitorSpawnTimer = spawnGap * (0.78 + Math.random() * 0.44);
    }

    // Öğretmen konumlarını önbellekle (performans + sakinleştirme alanı)
    const teachers = this.visitors.filter((v) => !v.removed && v.role === 'teacher');

    let anyViolating = false;
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      let calmFactor = 1;
      if (v.role === 'schoolkid' && teachers.length > 0) {
        for (const tch of teachers) {
          if (Math.hypot(v.x - tch.x, v.y - tch.y) <= CONFIG.SCHOOL_TRIP.TEACHER_CALM_RADIUS) {
            calmFactor = 1 - CONFIG.SCHOOL_TRIP.TEACHER_CALM_REDUCTION;
            break;
          }
        }
      }

      v.update(
        dt,
        this.mapData.grid,
        this.artifacts,
        this.mapData.bins,
        (art, reason) => {
          this._handleArtifactDamaged(art, reason);
        },
        (visitor, droppedKind) => {
          this._spawnSpill(visitor.x, visitor.y, droppedKind);
        },
        {
          player: this.player,
          calmFactor,
          onGrannyHit: (granny, attackKind) => this._handleGrannyHit(granny, attackKind),
        }
      );

      // Temizlenmeyen döküntüden geçen ziyaretçiler kayıp düşer!
      if (!v.removed && v.state !== 'slipping' && v.state !== 'leaving' && v.state !== 'granny_windup' && v.state !== 'granny_chase') {
        for (const sp of this.spills) {
          if (v.slippedOnIds.has(sp.id)) continue;
          if (Math.hypot(v.x - sp.x, v.y - sp.y) < sp.radius + 3) {
            v.slip(sp.id);
            this.score = Math.max(0, this.score - CONFIG.SPILL.SLIP_PENALTY);
            this.audio.playSlip();
            this.addFloatingText(v.x, v.y - 16, `-${CONFIG.SPILL.SLIP_PENALTY} KAYDI!`, PALETTE.red);
            this.triggerShake(0.14);
            this._emitHud();
            break;
          }
        }
      }

      if (v.hasActiveViolation()) anyViolating = true;
      if (v.removed) this.visitors.splice(i, 1);
    }

    if (this.day === 1 && anyViolating && !this.seenFirstViolation) {
      this.seenFirstViolation = true;
      this.hintText = 'İHLAL! İşaretli ziyaretçiye yaklaşıp [E] ile uyar!';
    }

    if (this.phaseTimer >= DAY_DURATION) {
      this._beginSunset();
    }
  }

  _spawnSpecialVisitor(role) {
    if (role === 'granny') {
      let carryItem = null;
      if (Math.random() < CONFIG.GRANNY.CARRY_ITEM_CHANCE) {
        carryItem = Math.random() < 0.5 ? 'food' : 'drink';
      }
      const v = new Visitor({
        role: 'granny',
        carryItem,
        violationTendency: CONFIG.GRANNY.VIOLATION_TENDENCY,
        violationLimit: 12,
      });
      v.pickNextExhibit(this.artifacts);
      this.visitors.push(v);
      this.grannySpawnsToday++;
      if (!this.seenGrannyHint) {
        this.seenGrannyHint = true;
        this.hintText = 'Teyzeyi uyarırsan çantayla vurur, uyardıktan sonra kaç!';
        this.showBanner('YAŞLI TEYZE GELDİ! UYARIRSAN ÇANTADAN KAÇ!', 2.6);
        this._emitHud();
      }
      return v;
    }

    if (role === 'teacher') {
      const v = new Visitor({ role: 'teacher', carryItem: null, violationTendency: 0, violationLimit: 99 });
      v.pickNextExhibit(this.artifacts);
      this.visitors.push(v);
      return v;
    }

    if (role === 'schoolkid') {
      let carryItem = null;
      if (Math.random() < CONFIG.SCHOOL_TRIP.KID_CARRY_CHANCE) {
        carryItem = Math.random() < 0.5 ? 'drink' : 'food';
      }
      const v = new Visitor({
        role: 'schoolkid',
        carryItem,
        violationTendency: CONFIG.SCHOOL_TRIP.KID_VIOLATION_TENDENCY,
        violationLimit: CONFIG.SCHOOL_TRIP.KID_VIOLATION_LIMIT,
      });
      v.pickNextExhibit(this.artifacts);
      this.visitors.push(v);
      return v;
    }
    return null;
  }

  _spawnVisitor(forceCarry) {
    // Nadir Yaşlı Teyze kontrolü (günde en fazla MAX_PER_DAY kez, sadece normal rastgele spawn'da)
    const activeGranny = this.visitors.some((v) => !v.removed && v.role === 'granny');
    if (
      forceCarry === undefined &&
      !activeGranny &&
      this.grannySpawnsToday < CONFIG.GRANNY.MAX_PER_DAY &&
      Math.random() < CONFIG.GRANNY.GRANNY_SPAWN_CHANCE
    ) {
      return this._spawnSpecialVisitor('granny');
    }

    const diff = CONFIG.getDayDifficulty(this.day);

    let carryItem = null;
    if (forceCarry !== undefined) {
      carryItem = forceCarry;
    } else if (Math.random() < diff.carryChance) {
      carryItem = Math.random() < 0.5 ? 'drink' : 'food';
    }

    const v = new Visitor({
      carryItem,
      violationTendency: diff.closeTendency,
      violationLimit: diff.violationLimit,
    });
    v.pickNextExhibit(this.artifacts);
    this.visitors.push(v);
    return v;
  }

  _handleArtifactDamaged(art, reason) {
    if (!art || art.state === 'stolen') return;
    const rawDmg = reason === 'drink'
      ? CONFIG.DAMAGE.SPILL_DRINK
      : reason === 'food'
        ? CONFIG.DAMAGE.SPILL_FOOD
        : CONFIG.DAMAGE.CLOSE_VIOLATION;

    const dealt = art.takeDamage(rawDmg);
    this.stats.damagedArtifacts++;
    this.score = Math.max(0, this.score - CONFIG.SCORE.ARTIFACT_DAMAGE_PENALTY);
    this.audio.playAlarm();
    this.triggerShake(0.28, PALETTE.red);

    const msg = reason === 'drink'
      ? `DÖKÜNTÜ HASARI! -${dealt}`
      : reason === 'food'
        ? `LEKE HASARI! -${dealt}`
        : `ESER HASAR GÖRDÜ! -${dealt}`;
    this.addFloatingText(art.x, art.y - 16, msg, PALETTE.red);
    this.showBanner(`DİKKAT: ${art.name.toUpperCase()} DAYANIKLILIK %${Math.round(art.durability)}`, 2.2);

    // İlk kez eser hasar aldığında tek seferlik tamir ipucu (kayıtta işaretlenir)
    if (!this.seenRepairHint) {
      this.seenRepairHint = true;
      this.hintText = "Hasarlı eseri E'ye basılı tutarak tamir et";
    }

    this.recalculateSecurity(true);
    this._emitHud();
  }

  _beginSunset() {
    this.phase = 'SUNSET';
    this.phaseTimer = 0;
    this.audio.playSunsetTransition();
    this.showBanner('GÜN BATIMI — MÜZE KAPANIYOR...', 3.6);
    this.hintText = 'Ziyaretçiler ayrılıyor. Gece hırsız nöbetine hazırlan!';
    for (const v of this.visitors) {
      v.violationType = null;
      v.state = 'leaving';
    }
    this._emitHud();
  }

  _updateSunsetPhase(dt) {
    this.phaseTimer += dt;
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.y += 45 * dt;
      if (v.y > WORLD_H - 12) this.visitors.splice(i, 1);
    }

    if (this.phaseTimer >= SUNSET_DURATION) {
      this._beginNight();
    }
  }

  _setupAlienNightSpawns() {
    this.thieves = [];
    this.ghosts = [];
    this.thievesToSpawn = 0;
    this.ghostWavesLeft = 0;
    this.aliens = [];
    this.aliensToSpawn = Math.min(CONFIG.ALIEN_NIGHT.MAX_ALIENS, this.day >= 8 ? 3 : 2);
    this.alienSpawnTimer = 1.6;
    this.ufoSkyPass = [
      { x: 40, y: 8, vx: 24 },
      { x: 340, y: 10, vx: -18 },
    ];
  }

  _setupGhostNightSpawns(savedGhosts = null, savedWavesLeft = null, savedWaveTimer = null) {
    this.thieves = [];
    this.aliens = [];
    this.thievesToSpawn = 0;
    this.aliensToSpawn = 0;
    this.ghosts = [];
    this.ghostAmbienceTimer = 2.5;
    this.ghostFlickerTimer = 4.0;
    this.ghostLightFlicker = 1;

    // Hafif pixel sis parçacıkları (60 FPS önbellek)
    this.ghostMist = Array.from({ length: 22 }, (_, i) => ({
      x: (i * 29) % WORLD_W,
      y: (i * 23 + 32) % WORLD_H,
      vx: 4 + (i % 3) * 3,
      w: 6 + (i % 4) * 3,
      alpha: 0.08 + (i % 3) * 0.04,
    }));

    const maxForDay = Math.min(
      CONFIG.GHOST_NIGHT.GHOST_MAX_ALIVE,
      this.day >= 7 ? 4 : (this.day >= 5 ? 3 : CONFIG.GHOST_NIGHT.BASE_WAVE_COUNT)
    );

    if (Array.isArray(savedGhosts) && savedGhosts.length > 0) {
      for (const sg of savedGhosts) {
        const g = Ghost.fromSaved(sg, this.artifacts);
        if (g) this.ghosts.push(g);
      }
      this.ghostWavesLeft = typeof savedWavesLeft === 'number'
        ? Math.max(0, savedWavesLeft)
        : Math.max(0, maxForDay - this.ghosts.length);
      this.ghostWaveTimer = typeof savedWaveTimer === 'number'
        ? Math.max(0.5, savedWaveTimer)
        : CONFIG.GHOST_NIGHT.WAVE_INTERVAL;
    } else {
      this.ghostWavesLeft = maxForDay;
      this.ghostWaveTimer = CONFIG.GHOST_NIGHT.FIRST_WAVE_DELAY;
    }
  }

  _spawnNextGhostWave() {
    if (this.ghosts.length >= CONFIG.GHOST_NIGHT.GHOST_MAX_ALIVE) return null;
    const occupiedIds = new Set(this.ghosts.map((g) => g.artifactId));
    const available = this.artifacts.filter((a) => a.state !== 'stolen' && !occupiedIds.has(a.id));
    if (available.length === 0) return null;

    const chosen = available[Math.floor(Math.random() * available.length)];
    const ghost = new Ghost(chosen);
    this.ghosts.push(ghost);
    const pan = Math.max(-1, Math.min(1, (chosen.x - this.player.x) / 180));
    this.audio.playGhostEmerge(pan);
    this.addFloatingText(chosen.x, chosen.y - 18, 'ESER TİTRİYOR!', PALETTE.cyan);
    return ghost;
  }

  _beginNight(options = {}) {
    const TYPES = CONFIG.NIGHT_EVENTS.TYPES;
    this.phase = 'NIGHT';
    this.phaseTimer = 0;
    this.nightClearTimer = 0;
    this.visitors = [];
    this.spills = [];
    this.droppedArtifacts = [];
    this.thieves = [];
    this.aliens = [];
    this.ghosts = [];
    this.soundCues = [];
    this.teleportEffects = [];
    this.ufoSkyPass = [];
    this.ghostMist = [];
    this.thievesToSpawn = 0;
    this.aliensToSpawn = 0;
    this.ghostWavesLeft = 0;

    this.player.resetForPhase(true);

    // E) TEK GECE OLAYI SEÇİCİ: tam olarak BİR olay türü seçilir ('normal' | 'alien' | 'ghost')
    let chosenType = TYPES.NORMAL;
    if (options.forceNightType && Object.values(TYPES).includes(options.forceNightType)) {
      chosenType = options.forceNightType;
    } else if (options.forceAlienNight === true) {
      chosenType = TYPES.ALIEN;
    } else if (options.forceAlienNight === false) {
      chosenType = TYPES.NORMAL;
    } else {
      chosenType = this.selectNightEventType(this.day);
    }

    this.nightEventType = chosenType;
    this.isAlienNight = chosenType === TYPES.ALIEN;
    this.isGhostNight = chosenType === TYPES.GHOST;
    this.stats.nightEventType = chosenType;

    if (chosenType === TYPES.GHOST) {
      this.lastGhostNightDay = this.day;
      this._setupGhostNightSpawns();
      this.showBanner(`GÜN ${this.day} — HAYALET GECESİ!`, 3.0);
      if (!this.seenGhostHint) {
        this.seenGhostHint = true;
        this.hintText = 'Q ile özel fenere geç, hayaleti ışıkta tut!';
      } else {
        this.hintText = 'Q ile Ruh Fenerine geç! Hayaleti ışıkta tutup eserine geri sok!';
      }
      this._emitHud();
      if (this.onEventAlert && !options.skipEventAlert) {
        this.render();
        this._triggerEventIntro('ghost_night');
      }
      return;
    }

    if (chosenType === TYPES.ALIEN) {
      this.lastAlienNightDay = this.day;
      this._setupAlienNightSpawns();
      this.showBanner(`GÜN ${this.day} — UZAYLI ALARMI! (${this.aliensToSpawn} UZAYLI)`, 3.0);
      this.hintText = 'Uzaylılar ışıktan korkar! Fenerle ışığa alıp yavaşlat, yaklaşıp [E] ile yakala!';
      this._emitHud();
      if (this.onEventAlert && !options.skipEventAlert) {
        this.render();
        this._triggerEventIntro('alien_night');
      }
      return;
    }

    // NORMAL GECE (yalnızca hırsızlar)
    const diff = CONFIG.getDayDifficulty(this.day);
    this.thievesToSpawn = diff.thiefCount;
    this.thiefSpawnTimer = 1.5;

    this.showBanner(`GÜN ${this.day} — GECE NÖBETİ (${this.thievesToSpawn} HIRSIZ)`, 2.8);
    this.hintText = 'Fare ile feneri gezdir! Hırsızı [E] ile yakala. Işıktaki hasarlı eserleri [E] basılı tutarak tamir edebilirsin.';
    this._emitHud();
  }

  _updateNightPhase(dt) {
    const TYPES = CONFIG.NIGHT_EVENTS.TYPES;
    this.phaseTimer += dt;

    let nearCharger = false;
    for (const ch of this.mapData.chargers) {
      if (Math.hypot(this.player.x - ch.x, this.player.y - ch.y) < 22) {
        nearCharger = true;
        break;
      }
    }

    const usingSpirit =
      this.player.flashlightOn &&
      this.player.flashlightMode === 'spirit' &&
      this.player.spiritOverheatTimer <= 0;

    // Normal fener pili & şarj noktası (hem pil hem ruh enerjisi şarj olur)
    if (nearCharger && (this.player.battery < 100 || this.player.spiritEnergy < CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY)) {
      this.player.charging = true;
      this.player.battery = Math.min(100, this.player.battery + 36 * dt);
      if (!usingSpirit) {
        this.player.spiritEnergy = Math.min(
          CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY,
          this.player.spiritEnergy + CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_CHARGER_REGEN * dt
        );
      }
      if (Math.random() < dt * 4) this.audio.playCharge();
    } else {
      this.player.charging = false;
      if (this.player.flashlightOn && !usingSpirit) {
        this.player.battery = Math.max(0, this.player.battery - 2.1 * dt);
      }
    }

    // Özel Ruh Feneri enerji tüketimi, aşırı ısınma ve pasif dolum
    if (usingSpirit) {
      this.player.spiritEnergy = Math.max(
        0,
        this.player.spiritEnergy - CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_DRAIN_PER_SEC * dt
      );
      if (this.player.spiritEnergy <= 0) {
        this.player.spiritOverheatTimer = CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_OVERHEAT_TIME;
        this.player.flashlightMode = 'normal';
        this.audio.playSpiritOverheat();
        this.addFloatingText(this.player.x, this.player.y - 22, 'RUH FENERİ AŞIRI ISINDI!', PALETTE.orange);
        this._emitHud();
      }
    } else if (!nearCharger) {
      this.player.spiritEnergy = Math.min(
        CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY,
        this.player.spiritEnergy + CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_REGEN_PER_SEC * dt
      );
    }

    const diff = CONFIG.getDayDifficulty(this.day);

    // 1) NORMAL GECE — yalnızca Hırsızlar spawn olur
    if (this.nightEventType === TYPES.NORMAL && this.thievesToSpawn > 0) {
      this.thiefSpawnTimer -= dt;
      if (this.thiefSpawnTimer <= 0) {
        this.thieves.push(new Thief(this.artifacts, this.day));
        this.thievesToSpawn--;
        this.thiefSpawnTimer = diff.thiefSpawnGap;
      }
    }

    // 2) UZAYLI GECESİ — yalnızca Uzaylılar spawn olur
    if (this.nightEventType === TYPES.ALIEN && this.aliensToSpawn > 0) {
      this.alienSpawnTimer -= dt;
      if (this.alienSpawnTimer <= 0) {
        const al = new Alien(this.artifacts, this.player);
        this.aliens.push(al);
        this.aliensToSpawn--;
        this.alienSpawnTimer = 7.5;
        this.teleportEffects.push({ x: al.x, y: al.y, life: 0.9, maxLife: 0.9 });
        this.audio.playTeleport();
      }
    }

    // 3) HAYALET GECESİ — yalnızca Hayaletler dalgalar halinde eserlerden çıkar
    if (this.nightEventType === TYPES.GHOST) {
      // Hafif pixel sis sürüklenmesi
      for (const m of this.ghostMist) {
        m.x += m.vx * dt;
        if (m.x > WORLD_W + 12) m.x = -12;
      }
      // Ürpertici ambiyans uğultusu
      this.ghostAmbienceTimer -= dt;
      if (this.ghostAmbienceTimer <= 0) {
        this.ghostAmbienceTimer = 6.5 + Math.random() * 3.5;
        this.audio.playGhostAmbience((Math.random() - 0.5) * 0.8);
      }
      // Ara sıra fenerin hafif titremesi
      this.ghostFlickerTimer -= dt;
      if (this.ghostFlickerTimer <= 0) {
        this.ghostFlickerTimer = 5.5 + Math.random() * 4.5;
        this.ghostLightFlicker = 0.35;
      } else if (this.ghostLightFlicker < 1) {
        this.ghostLightFlicker = Math.min(1, this.ghostLightFlicker + dt * 3.2);
      }

      if (this.ghostWavesLeft > 0) {
        this.ghostWaveTimer -= dt;
        if (this.ghostWaveTimer <= 0) {
          this._spawnNextGhostWave();
          this.ghostWavesLeft--;
          this.ghostWaveTimer = CONFIG.GHOST_NIGHT.WAVE_INTERVAL;
        }
      }

      for (const g of this.ghosts) {
        g.lit = g.state !== 'sealed' && this._isPointInFlashlight(g.x, g.y - 6);
        g.spiritLit = g.state === 'haunting' && this._isPointInSpiritLight(g.x, g.y - 6);
        g.update(dt, this.mapData.grid, this.artifacts, this.player, {
          onEmerged: (ghost) => {
            const pan = Math.max(-1, Math.min(1, (ghost.x - this.player.x) / 180));
            this.audio.playGhostEmerge(pan);
            this.addFloatingText(ghost.x, ghost.y - 16, 'HAYALET ÇIKTI!', PALETTE.cyan);
            this.soundCues.push({
              x: ghost.x,
              y: ghost.y,
              isStealing: false,
              isAlien: false,
              isGhost: true,
              life: 1.5,
              maxLife: 1.5,
            });
          },
          onReemergeWarn: (ghost) => {
            const pan = Math.max(-1, Math.min(1, (ghost.x - this.player.x) / 180));
            this.audio.playGhostEmerge(pan);
            this.addFloatingText(ghost.x, ghost.y - 16, 'HAYALET UYANIYOR!', PALETTE.cyan);
          },
          onArtifactDrain: () => {
            this.recalculateSecurity(true);
            this._emitHud();
          },
          onSuckTick: (ghost) => {
            this.audio.playGhostSuckTick(ghost.suckProgress);
          },
          onBanishStart: (ghost) => {
            this.audio.playGhostBanish();
            this.addSparkleBurst(ghost.x, ghost.y - 6);
          },
          onBanished: (ghost) => {
            this.score += CONFIG.GHOST_NIGHT.GHOST_BANISH_SCORE;
            this.stats.ghostsBanished++;
            if (ghost.artifact) {
              this.addSparkleBurst(ghost.artifact.x, ghost.artifact.y);
            }
            this.addFloatingText(
              ghost.x,
              ghost.y - 18,
              `ESERE GİRDİ! +${CONFIG.GHOST_NIGHT.GHOST_BANISH_SCORE}`,
              PALETTE.cyan
            );
            this.player.say('Eserin içine geri girdi!', 1.5);
            this._emitHud();
          },
          onTouchPlayer: () => {
            this.player.scare();
            this.player.battery = Math.max(0, this.player.battery - CONFIG.GHOST_NIGHT.GHOST_TOUCH_BATTERY_COST);
            this.score = Math.max(0, this.score - CONFIG.GHOST_NIGHT.GHOST_TOUCH_SCORE_PENALTY);
            this.audio.playGhostScare();
            this.triggerShake(0.36, PALETTE.cyan);
            this.player.say('Brrr! Kaçmalıyım!', 1.5);
            this.addFloatingText(
              this.player.x,
              this.player.y - 22,
              `KORKU! -${CONFIG.GHOST_NIGHT.GHOST_TOUCH_SCORE_PENALTY}`,
              PALETTE.cyan
            );
            this._emitHud();
          },
        });
      }
    }

    let activeThieves = 0;
    for (const t of this.thieves) {
      if (t.state === 'caught') continue;
      activeThieves++;

      t.lit = this._isPointInFlashlight(t.x, t.y - 4);
      t.update(
        dt,
        this.mapData.grid,
        this.artifacts,
        this.player,
        (thief) => {
          const dx = thief.x - this.player.x;
          const pan = Math.max(-1, Math.min(1, dx / 180));
          this.audio.playThiefStep(pan);
          this.soundCues.push({
            x: thief.x,
            y: thief.y,
            isStealing: thief.state === 'stealing',
            isAlien: false,
            life: 1.25,
            maxLife: 1.25,
          });
        },
        (art) => {
          this.stats.stolenArtifacts++;
          this.score = Math.max(0, this.score - CONFIG.SCORE.ARTIFACT_STOLEN_PENALTY);
          this.audio.playAlarm();
          this.triggerShake(0.4, PALETTE.red);
          this.showBanner(`ALARM! ${art.name.toUpperCase()} ÇALINDI! HIRSIZI YAKALA!`, 2.8);
          this.addFloatingText(art.x, art.y - 16, `ÇALINDI! -${CONFIG.SCORE.ARTIFACT_STOLEN_PENALTY}`, PALETTE.red);
          this.recalculateSecurity(true);
          this._emitHud();
        },
        (thief) => {
          this.audio.playSpotted();
          this.addFloatingText(thief.x, thief.y - 16, '!', PALETTE.gold);
        }
      );
    }

    let activeAliens = 0;
    for (const al of this.aliens) {
      if (al.state === 'caught') continue;
      activeAliens++;

      al.lit = al.state !== 'teleporting_in' && this._isPointInFlashlight(al.x, al.y - 4);
      al.update(dt, this.mapData.grid, this.artifacts, this.player, {
        onTeleport: (alien, oldX, oldY, materialized = false) => {
          this.teleportEffects.push({ x: oldX, y: oldY, life: 0.7, maxLife: 0.7 });
          if (!materialized) {
            this.teleportEffects.push({ x: alien.x, y: alien.y, life: 0.9, maxLife: 0.9 });
            this.audio.playTeleport();
          }
        },
        onBeepCue: (alien) => {
          const dx = alien.x - this.player.x;
          const pan = Math.max(-1, Math.min(1, dx / 180));
          this.audio.playAlienBeep(pan);
          this.soundCues.push({
            x: alien.x,
            y: alien.y,
            isStealing: alien.state === 'beaming',
            isAlien: true,
            life: 1.3,
            maxLife: 1.3,
          });
        },
        onBeamTick: () => {
          this.audio.playTractorBeam();
        },
        onSpotted: (alien) => {
          this.audio.playSpotted();
          this.addFloatingText(alien.x, alien.y - 16, 'IŞIK!', PALETTE.lime);
        },
        onStolen: (art) => {
          this.stats.stolenArtifacts++;
          this.score = Math.max(0, this.score - CONFIG.ALIEN_NIGHT.STOLEN_SCORE_PENALTY);
          // Uzaylı ışınlaması normal hırsızlıktan biraz daha fazla güvenlik düşürsün (komşu esere şok)
          const other = this.artifacts.find((a) => a.id !== art.id && a.state !== 'stolen' && a.durability > 15);
          if (other) other.takeDamage(CONFIG.ALIEN_NIGHT.EXTRA_SECURITY_SHOCK);
          this.audio.playAlarm();
          this.triggerShake(0.45, PALETTE.lime);
          this.showBanner(`UFO ALARM! ${art.name.toUpperCase()} IŞINLANDI! UZAYLIYI YAKALA!`, 3.0);
          this.addFloatingText(art.x, art.y - 16, `IŞINLANDI! -${CONFIG.ALIEN_NIGHT.STOLEN_SCORE_PENALTY}`, PALETTE.red);
          this.recalculateSecurity(true);
          this._emitHud();
        },
      });
    }

    // Tüm hırsız/uzaylılar yakalandı ve yerde alınmamış eser kalmadıysa geceyi erken bitir (Hayalet Gecesi sabaha kadar sürer)
    if (
      this.nightEventType !== TYPES.GHOST &&
      this.thievesToSpawn === 0 &&
      activeThieves === 0 &&
      this.aliensToSpawn === 0 &&
      activeAliens === 0 &&
      this.droppedArtifacts.length === 0
    ) {
      if (this.nightClearTimer === 0) {
        this.score += CONFIG.SCORE.ALL_THIEVES_BONUS;
        const msg = this.isAlienNight
          ? `TÜM UZAYLILAR YAKALANDI! +${CONFIG.SCORE.ALL_THIEVES_BONUS} BONUS`
          : `TÜM HIRSIZLAR YAKALANDI! +${CONFIG.SCORE.ALL_THIEVES_BONUS} BONUS`;
        this.showBanner(msg, 2.4);
      }
      this.nightClearTimer += dt;
      if (this.nightClearTimer >= 2.2) {
        this._finishDay();
        return;
      }
    }

    if (this.phaseTimer >= NIGHT_DURATION) {
      this._finishDay();
    }
  }

  _isPointInFlashlight(wx, wy) {
    const px = this.player.x;
    const py = this.player.y - 6;
    const dx = wx - px;
    const dy = wy - py;
    const dist = Math.hypot(dx, dy);

    if (dist < 18) return true;
    if (!this.player.flashlightOn) return false;

    const lowBattery = this.player.battery <= 0;
    const maxDist = lowBattery ? 56 : 112;
    const halfCone = lowBattery ? 0.32 : 0.5;

    if (dist > maxDist) return false;

    const angleToPt = Math.atan2(dy, dx);
    let diff = angleToPt - this.player.aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) > halfCone) return false;
    return hasLineOfSight(px, py, wx, wy, this.mapData.grid);
  }

  /** Noktanın Özel Ruh Feneri konisi içinde olup olmadığını kontrol eder (oyuncu hayalete dönük kalmalıdır) */
  _isPointInSpiritLight(wx, wy) {
    if (
      !this.player.flashlightOn ||
      this.player.flashlightMode !== 'spirit' ||
      this.player.spiritOverheatTimer > 0 ||
      this.player.spiritEnergy <= 0
    ) {
      return false;
    }
    const px = this.player.x;
    const py = this.player.y - 6;
    const dx = wx - px;
    const dy = wy - py;
    const dist = Math.hypot(dx, dy);
    if (dist > CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_RANGE) return false;
    if (dist < 10) return true;

    const angleToPt = Math.atan2(dy, dx);
    let diff = angleToPt - this.player.aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_HALF_CONE) return false;

    return hasLineOfSight(px, py, wx, wy, this.mapData.grid);
  }

  _changeSecurity(delta) {
    this.security = Math.max(0, Math.min(100, this.security + delta));
    this._emitHud();
    if (this.security <= 0 && this.phase !== 'ENDED') {
      this.phase = 'ENDED';
      this.stop();
      this.audio.playGameOver();
      this.onGameOver({
        day: this.day,
        score: this.score,
        stats: { ...this.stats },
        reason: 'Müze Güvenliği tükendi! Çok fazla eser hasar gördü veya çalındı.',
      });
    }
  }

  _finishDay() {
    if (this.phase === 'ENDED') return;
    this.phase = 'ENDED';
    this.stop();

    // Gece türünü kaydet (sonraki gece art arda aynı özel tür gelmesini önler + gün sonu ekranında gösterilir)
    this.lastNightEventType = this.nightEventType;
    this.stats.nightEventType = this.nightEventType;

    // Hayalet Gecesi sabah değerlendirmesi: dışarıda kalan hayaletler esere ek hasar verir, hepsi sokulduysa bonus!
    if (this.nightEventType === CONFIG.NIGHT_EVENTS.TYPES.GHOST) {
      const outsideGhosts = this.ghosts.filter((g) => g.isActiveOutside());
      if (outsideGhosts.length > 0) {
        for (const g of outsideGhosts) {
          if (g.artifact && g.artifact.state !== 'stolen') {
            g.artifact.takeDamage(CONFIG.GHOST_NIGHT.SURVIVING_GHOST_DAWN_DAMAGE);
            this.stats.damagedArtifacts++;
          }
        }
      } else if (this.ghosts.length > 0 || this.stats.ghostsBanished > 0) {
        this.stats.ghostNightAllBanished = true;
        this.score += CONFIG.GHOST_NIGHT.ALL_BANISHED_SCORE_BONUS;
        this.repairKits = Math.min(CONFIG.KITS.MAX, this.repairKits + CONFIG.GHOST_NIGHT.ALL_BANISHED_KIT_BONUS);
      }
    }

    this.recalculateSecurity(false);

    // Gün sonu ödülü: +1 Tamir Kiti (max 5)
    this.repairKits = Math.min(CONFIG.KITS.MAX, this.repairKits + CONFIG.KITS.DAY_END_REWARD);

    // Okul Gezisi Tamamlandı bonusu
    if (this.isSchoolTripDay) {
      this.stats.schoolTripCompleted = true;
      this.score += CONFIG.SCHOOL_TRIP.COMPLETION_SCORE_BONUS;
      if (this.security >= CONFIG.SCHOOL_TRIP.COMPLETION_MIN_SECURITY_FOR_KIT) {
        this.repairKits = Math.min(CONFIG.KITS.MAX, this.repairKits + CONFIG.SCHOOL_TRIP.COMPLETION_KIT_BONUS);
        this.stats.schoolTripBonusKit = true;
      }
    }

    this.restorationsUsedToday = 0;
    this.audio.playDayComplete();
    this.onDayEnd({
      day: this.day,
      score: this.score,
      security: this.security,
      repairKits: this.repairKits,
      isSchoolTripDay: this.isSchoolTripDay,
      isAlienNight: this.isAlienNight,
      isGhostNight: this.isGhostNight,
      nightEventType: this.nightEventType,
      artifacts: this.getArtifactsSnapshot(),
      stats: { ...this.stats },
    });
  }

  _centerCameraImmediate() {
    this.camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, Math.round(this.player.x - VIEW_W / 2)));
    this.camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, Math.round(this.player.y - VIEW_H / 2)));
  }

  _updateCamera(dt) {
    const targetX = Math.max(0, Math.min(WORLD_W - VIEW_W, this.player.x - VIEW_W / 2));
    const targetY = Math.max(0, Math.min(WORLD_H - VIEW_H, this.player.y - VIEW_H / 2));
    const lerp = Math.min(1, dt * 8);
    this.camera.x += (targetX - this.camera.x) * lerp;
    this.camera.y += (targetY - this.camera.y) * lerp;
  }

  _emitHud() {
    let clockStr = '09:00';
    let phaseLabel = 'DAY';

    if (this.phase === 'DAY') {
      const progress = Math.min(1, this.phaseTimer / DAY_DURATION);
      const totalMins = Math.floor(9 * 60 + progress * 9 * 60);
      const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
      const mm = String(totalMins % 60).padStart(2, '0');
      clockStr = `☀ ${hh}:${mm}`;
      phaseLabel = 'DAY';
    } else if (this.phase === 'SUNSET') {
      clockStr = '🌇 19:30';
      phaseLabel = 'SUNSET';
    } else if (this.phase === 'NIGHT') {
      const progress = Math.min(1, this.phaseTimer / NIGHT_DURATION);
      const totalMins = Math.floor((22 * 60 + progress * 8 * 60) % (24 * 60));
      const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
      const mm = String(totalMins % 60).padStart(2, '0');
      clockStr = `☾ ${hh}:${mm}`;
      phaseLabel = 'NIGHT';
    }

    this.onHudUpdate({
      day: this.day,
      clock: clockStr,
      phase: phaseLabel,
      score: this.score,
      security: Math.round(this.security),
      warningAllowance: this.warningAllowance,
      repairKits: this.repairKits,
      maxRepairKits: CONFIG.KITS.MAX,
      battery: Math.round(this.player.battery),
      flashlightOn: this.player.flashlightOn,
      flashlightMode: this.player.flashlightMode,
      spiritEnergy: Math.round(this.player.spiritEnergy),
      spiritMaxEnergy: CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY,
      spiritOverheated: this.player.spiritOverheatTimer > 0,
      nightEventType: this.nightEventType,
      nearSpill: this.nearSpillFlag,
      nearRepair: this.nearRepairFlag,
      nearDropped: this.nearDroppedFlag,
      hint: this.hintText,
    });
  }

  // =========================================================================
  // 320x180 PIXEL ART ÇİZİMİ + ORTAK İHLAL İŞARETİ + YÜKSEK ÇÖZÜNÜRLÜKLÜ METİN
  // =========================================================================
  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const shakeX = (!this.paused && this.shakeTimer > 0) ? Math.round((Math.random() - 0.5) * 4) : 0;
    const shakeY = (!this.paused && this.shakeTimer > 0) ? Math.round((Math.random() - 0.5) * 4) : 0;
    const camX = Math.round(this.camera.x) + shakeX;
    const camY = Math.round(this.camera.y) + shakeY;

    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Harita zemin ve duvarları
    ctx.drawImage(this.mapCanvas, 0, 0);

    // 2. Eserlerin güvenli mesafe kordon şeritleri
    this._drawCordons(ctx);

    // 3. Zemin döküntüleri ve yere düşen çalınmış eserler
    for (const sp of this.spills) {
      this._drawSpill(ctx, sp);
    }
    for (const da of this.droppedArtifacts) {
      this._drawDroppedArtifact(ctx, da);
    }

    // 4. Emanet kutuları, şarj istasyonları, bitkiler
    for (const b of this.mapData.bins) {
      const spr = this.sprites.props.bin;
      ctx.drawImage(spr, Math.round(b.x - spr.width / 2), Math.round(b.y - spr.height / 2));
    }
    for (const ch of this.mapData.chargers) {
      const spr = this.sprites.props.charger;
      ctx.drawImage(spr, Math.round(ch.x - spr.width / 2), Math.round(ch.y - spr.height / 2));
    }
    for (const p of this.mapData.plants) {
      const spr = this.sprites.props.plant;
      ctx.drawImage(spr, Math.round(p.x - spr.width / 2), Math.round(p.y - spr.height / 2));
    }

    // 5. Duvar tabloları
    for (const art of this.artifacts) {
      if (art.isWall) this._drawArtifact(ctx, art);
    }

    // 6. Y-sıralı dinamik nesneler
    const drawList = [];
    for (const art of this.artifacts) {
      if (!art.isWall) {
        drawList.push({ y: art.y + 6, draw: () => this._drawArtifact(ctx, art) });
      }
    }
    for (const v of this.visitors) {
      drawList.push({ y: v.y, draw: () => this._drawVisitor(ctx, v) });
    }
    for (const t of this.thieves) {
      if (t.state === 'caught') continue;
      if (t.lit) {
        drawList.push({ y: t.y, draw: () => this._drawThief(ctx, t) });
      }
    }
    for (const al of this.aliens) {
      if (al.state === 'caught') continue;
      if (al.state === 'teleporting_in') {
        drawList.push({ y: al.y, draw: () => this._drawAlienTeleportWarn(ctx, al) });
      } else if (al.lit) {
        drawList.push({ y: al.y, draw: () => this._drawAlien(ctx, al) });
      }
    }
    for (const g of this.ghosts) {
      if (g.state === 'sealed') continue;
      if (g.state === 'emerging' || g.state === 'banishing' || g.lit || g.spiritLit) {
        drawList.push({ y: g.y, draw: () => this._drawGhost(ctx, g) });
      }
    }
    drawList.push({ y: this.player.y, draw: () => this._drawPlayer(ctx) });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 6B. Uzaylı UFO çekme ışını (tractor beam) & ışınlanma halka efektleri
    this._drawAlienBeamsAndTeleports(ctx);

    // 7. Temizlik parıltı parçacıkları
    for (const p of this.sparkles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }

    ctx.restore();

    // 8. Atmosfer katmanı: Gün batımı VEYA Gece karanlığı + fener
    if (this.phase === 'SUNSET') {
      const t = Math.min(1, this.phaseTimer / SUNSET_DURATION);
      if (t < 0.5) {
        ctx.fillStyle = `rgba(242, 140, 56, ${(t * 2 * 0.42).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      } else {
        const k = (t - 0.5) * 2;
        ctx.fillStyle = `rgba(242, 140, 56, ${(0.42 * (1 - k)).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.fillStyle = `rgba(14, 11, 34, ${(k * 0.88).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    } else if (this.phase === 'NIGHT') {
      this._renderNightLighting(ctx, camX, camY);
      // Uzaylı Gecesi: karanlıkta bile üst pencere UFO geçişleri ve 1 sn ışınlanma uyarı halkaları hafif parlar
      if (this.isAlienNight) {
        this._drawAlienNightAtmosphere(ctx, camX, camY);
      }
      // Hayalet Gecesi: hafif pixel sis, karanlıkta çok soluk hayalet silüetleri ve eser çıkışı ışığı
      if (this.isGhostNight) {
        this._drawGhostNightAtmosphere(ctx, camX, camY);
      }
    }

    // 9. ORTAK İHLAL / HIRSIZ / DÖKÜNTÜ / TAMİR İŞARETLERİ (tek ortak fonksiyon)
    this._renderAllAlertIndicators(ctx, camX, camY);

    // 9B. Düşük Müze Güvenliği (<25) hafif kenar uyarı efekti
    if (this.security < CONFIG.DAMAGE.LOW_SECURITY_WARN_BELOW && this.security > 0) {
      this._drawLowSecurityWarning(ctx);
    }

    // 10. Ekran flaşı
    if (this.flashOverlay.alpha > 0 && this.flashOverlay.color) {
      ctx.save();
      ctx.globalAlpha = this.flashOverlay.alpha;
      ctx.fillStyle = this.flashOverlay.color;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    // 11. Yüksek çözünürlüklü DOM metin katmanı (konuşma balonları, puanlar, [E] ipucu, faz bandı)
    this._computeInteractPrompt();
    this._renderSpeechOverlay(camX, camY);
  }

  /**
   * ORTAK İŞARET ÇİZİM FONKSİYONU (Madde 3 & 4)
   * Hırsızlar, ihlalci ziyaretçiler ve döküntüler aynı gri çerçeveli yanıp sönen görsel dili
   * ve ekran dışı yön okunu paylaşır. Süre dolup hasar/tehlike oluşursa kırmızıya döner.
   */
  drawAlertIndicator(ctx, {
    worldX,
    worldY,
    icon,
    urgent = false,
    tint = 'default', // 'default' (gri) | 'green' (uzaylı neon yeşili)
    camX,
    camY,
    pulseRing = false,
    ringAlpha = 1,
    progress = 0,
  }) {
    const sx = Math.round(worldX - camX);
    const sy = Math.round(worldY - camY);
    const blinkOn = Math.sin(this.elapsedTotal * 7.5) > -0.35;

    // Gri ton (normal), Yeşil ton (uzaylı) veya Kırmızı ton (acil / hasar / çalma)
    let frameBorder = PALETTE.indigo;
    let frameFill = PALETTE.gray;
    let frameInner = PALETTE.ice;
    let ringColor = PALETTE.gray;
    let arrowInner = PALETTE.ice;

    if (urgent) {
      frameBorder = PALETTE.crimson;
      frameFill = PALETTE.red;
      frameInner = PALETTE.gold;
      ringColor = PALETTE.red;
      arrowInner = PALETTE.red;
    } else if (tint === 'green') {
      frameBorder = PALETTE.forest;
      frameFill = PALETTE.green;
      frameInner = PALETTE.lime;
      ringColor = PALETTE.lime;
      arrowInner = PALETTE.lime;
    } else if (tint === 'blue') {
      frameBorder = PALETTE.navy;
      frameFill = PALETTE.cyan;
      frameInner = PALETTE.white;
      ringColor = PALETTE.cyan;
      arrowInner = PALETTE.ice;
    }

    const onScreen = sx > 10 && sx < VIEW_W - 10 && sy > 18 && sy < VIEW_H - 10;

    if (onScreen) {
      ctx.save();
      if (pulseRing) {
        const rad = Math.round(4 + (1 - ringAlpha) * 11);
        ctx.globalAlpha = Math.max(0.15, ringAlpha * 0.9);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.stroke();

        const bx = sx - 5;
        const by = sy - 14;
        ctx.fillStyle = frameBorder;
        ctx.fillRect(bx - 1, by - 1, 12, 12);
        ctx.fillStyle = frameFill;
        ctx.fillRect(bx, by, 10, 10);
        if (icon) ctx.drawImage(icon, bx + 1, by + 1);
        ctx.restore();
        return;
      }

      const bounce = Math.round(Math.sin(this.elapsedTotal * 6) * 1);
      const bx = sx - 5;
      const by = sy - 27 + bounce;

      ctx.globalAlpha = blinkOn ? 0.96 : 0.62;
      ctx.fillStyle = frameBorder;
      ctx.fillRect(bx - 1, by - 1, 13, 13);
      ctx.fillStyle = frameFill;
      ctx.fillRect(bx, by, 11, 11);
      ctx.strokeStyle = frameInner;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, 10, 10);

      if (icon) {
        ctx.drawImage(icon, bx + 2, by + 2);
      }

      if (progress > 0) {
        this._drawMiniBar(ctx, sx, by + 13, progress, urgent ? PALETTE.red : (tint === 'green' ? PALETTE.lime : PALETTE.gold));
      }
      ctx.restore();
    } else {
      const angle = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
      const padX = 14;
      const padYTop = 26;
      const padYBot = 14;
      const edgeX = Math.round(Math.max(padX, Math.min(VIEW_W - padX, VIEW_W / 2 + Math.cos(angle) * (VIEW_W / 2 - padX))));
      const edgeY = Math.round(Math.max(padYTop, Math.min(VIEW_H - padYBot, VIEW_H / 2 + Math.sin(angle) * (VIEW_H / 2 - 22))));

      ctx.save();
      ctx.globalAlpha = blinkOn ? 0.95 : 0.6;

      ctx.save();
      ctx.translate(edgeX, edgeY);
      ctx.rotate(angle);
      ctx.fillStyle = frameBorder;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(3, -5);
      ctx.lineTo(3, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = arrowInner;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(4, -3);
      ctx.lineTo(4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const bx = edgeX - 5;
      const by = edgeY - 5;
      ctx.fillStyle = frameBorder;
      ctx.fillRect(bx - 1, by - 1, 11, 11);
      ctx.fillStyle = frameFill;
      ctx.fillRect(bx, by, 9, 9);
      if (icon) {
        ctx.drawImage(icon, bx + 1, by + 1);
      }
      ctx.restore();
    }
  }

  /** Tüm aktif ziyaretçi ihlalleri, döküntüler ve hırsızlar için ortak işaret çizimi */
  _renderAllAlertIndicators(ctx, camX, camY) {
    // 1. Ziyaretçi ihlalleri (kordon yaklaşma, içecek, yiyecek veya hasar kırmızı uyarısı)
    if (this.phase === 'DAY') {
      for (const v of this.visitors) {
        if (v.removed) continue;

        // Hasar sonrası kısa kırmızı uyarı işareti
        if (v.damageAlertTimer > 0) {
          const icon = v.lastDamageKind === 'food'
            ? this.sprites.props.iconFood
            : v.lastDamageKind === 'drink'
              ? this.sprites.props.iconDrinkSmall
              : this.sprites.props.iconClose;
          this.drawAlertIndicator(ctx, {
            worldX: v.x,
            worldY: v.y,
            icon,
            urgent: true,
            camX,
            camY,
          });
          continue;
        }

        const kind = v.getActiveViolationKind();
        if (!kind) continue;
        const ratio = v.violationTimer / v.violationLimit;
        const icon = kind === 'food'
          ? this.sprites.props.iconFood
          : kind === 'drink'
            ? this.sprites.props.iconDrinkSmall
            : this.sprites.props.iconClose;
        this.drawAlertIndicator(ctx, {
          worldX: v.x,
          worldY: v.y,
          icon,
          urgent: ratio > 0.72,
          camX,
          camY,
          progress: v.violationTimer > 0 ? ratio : 0,
        });
      }

      // 2. Döküntüler (temizlik ikonu ile ortak işaret)
      for (const sp of this.spills) {
        this.drawAlertIndicator(ctx, {
          worldX: sp.x,
          worldY: sp.y + 8,
          icon: this.sprites.props.iconClean,
          urgent: sp.urgent,
          camX,
          camY,
          progress: sp.cleanProgress > 0 ? sp.cleanProgress : 0,
        });
      }

      // 2B. Hasarlı eserler (ortak tamir gerekli işareti + ekran dışı yön oku)
      for (const art of this.artifacts) {
        if (!art.isDamaged()) continue;
        const critical = art.durability < CONFIG.ARTIFACT.CRACK_CRITICAL_BELOW;
        this.drawAlertIndicator(ctx, {
          worldX: art.x,
          worldY: art.y + 4,
          icon: this.sprites.props.iconRepair,
          urgent: critical,
          camX,
          camY,
        });
      }
    }

    // 3. Gece Hırsız, Uzaylı ve ışıklı hasarlı eser işaretleri
    if (this.phase === 'NIGHT') {
      for (const sc of this.soundCues) {
        const alpha = Math.max(0, sc.life / sc.maxLife);
        const cueIcon = sc.isGhost
          ? this.sprites.props.iconGhost
          : sc.isAlien
            ? this.sprites.props.iconAlien
            : this.sprites.props.iconThief;
        const cueTint = sc.isGhost ? 'blue' : sc.isAlien ? 'green' : 'default';
        this.drawAlertIndicator(ctx, {
          worldX: sc.x,
          worldY: sc.y,
          icon: cueIcon,
          urgent: sc.isStealing,
          tint: cueTint,
          camX,
          camY,
          pulseRing: true,
          ringAlpha: alpha,
        });
      }
      for (const t of this.thieves) {
        if (t.state === 'caught' || !t.lit) continue;
        this.drawAlertIndicator(ctx, {
          worldX: t.x,
          worldY: t.y,
          icon: this.sprites.props.iconThief,
          urgent: t.state === 'stealing' || t.panicTimer > 0,
          camX,
          camY,
        });
      }
      for (const al of this.aliens) {
        if (al.state === 'caught') continue;
        if (!al.lit && al.state !== 'teleporting_in') continue;
        this.drawAlertIndicator(ctx, {
          worldX: al.x,
          worldY: al.y,
          icon: this.sprites.props.iconAlien,
          urgent: al.state === 'beaming',
          tint: 'green',
          camX,
          camY,
          progress: al.lit ? Math.min(1, al.teleportTimer / al.teleportInterval) : 0,
        });
      }
      // Hayalet Gecesi: uyanan/lanetli eserler ve aktif hayaletler için mavi hayalet işaretleri
      for (const g of this.ghosts) {
        if (g.state === 'sealed' || g.state === 'banishing') continue;
        if (g.state === 'emerging' && g.artifact) {
          this.drawAlertIndicator(ctx, {
            worldX: g.artifact.x,
            worldY: g.artifact.y,
            icon: this.sprites.props.iconGhost,
            urgent: false,
            tint: 'blue',
            camX,
            camY,
            progress: Math.max(0, 1 - g.emergeTimer / CONFIG.GHOST_NIGHT.EMERGE_WARN_TIME),
          });
        } else if (g.state === 'haunting') {
          // Bağlı lanetli eserin üstünde mavi işaret kalsın (dayanıklılık azalıyor)
          if (g.artifact) {
            this.drawAlertIndicator(ctx, {
              worldX: g.artifact.x,
              worldY: g.artifact.y + 4,
              icon: this.sprites.props.iconGhost,
              urgent: g.artifact.durability < CONFIG.ARTIFACT.CRACK_HEAVY_BELOW,
              tint: 'blue',
              camX,
              camY,
            });
          }
          // Işık altındaki hayaletin üstünde emilme ilerlemesiyle işaret
          if (g.lit || g.spiritLit) {
            this.drawAlertIndicator(ctx, {
              worldX: g.x,
              worldY: g.y,
              icon: this.sprites.props.iconGhost,
              urgent: false,
              tint: 'blue',
              camX,
              camY,
              progress: g.suckProgress,
            });
          }
        }
      }
      // Gece ışık altındaki veya kritik hasarlı eserler için tamir işareti
      for (const art of this.artifacts) {
        if (!art.isDamaged()) continue;
        const lit = this.player.flashlightOn && this._isPointInFlashlight(art.x, art.y);
        const critical = art.durability < CONFIG.ARTIFACT.CRACK_CRITICAL_BELOW;
        if (!lit && !critical) continue;
        this.drawAlertIndicator(ctx, {
          worldX: art.x,
          worldY: art.y + 4,
          icon: this.sprites.props.iconRepair,
          urgent: critical,
          camX,
          camY,
        });
      }
    }

    // 4. Yere düşen çalınmış eserler (hem gündüz hem gece parlak geri alma işareti)
    for (const da of this.droppedArtifacts) {
      this.drawAlertIndicator(ctx, {
        worldX: da.x,
        worldY: da.y + 6,
        icon: this.sprites.props.iconRecover,
        urgent: true,
        camX,
        camY,
      });
    }
  }

  _drawLowSecurityWarning(ctx) {
    const pulse = 0.2 + 0.18 * Math.abs(Math.sin(this.elapsedTotal * 3.8));
    ctx.save();
    ctx.strokeStyle = `rgba(224, 90, 71, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, VIEW_W - 4, VIEW_H - 4);
    ctx.strokeStyle = `rgba(158, 43, 43, ${(pulse * 0.6).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
    ctx.restore();
  }

  _drawDroppedArtifact(ctx, da) {
    const spr = this.sprites.props.droppedArtifact;
    const bob = Math.round(Math.sin(da.bobTimer * 5) * 1.5);
    const dx = Math.round(da.x - spr.width / 2);
    const dy = Math.round(da.y - spr.height / 2 + bob);
    // Zemin parıltısı
    ctx.fillStyle = 'rgba(245, 210, 107, 0.35)';
    ctx.fillRect(Math.round(da.x - 6), Math.round(da.y + 2), 12, 3);
    ctx.drawImage(spr, dx, dy);
  }

  _drawSpill(ctx, sp) {
    const spr = sp.kind === 'food'
      ? (sp.stage === 1 ? this.sprites.props.spillFoodLarge : this.sprites.props.spillFoodSmall)
      : (sp.stage === 1 ? this.sprites.props.spillDrinkLarge : this.sprites.props.spillDrinkSmall);
    const dx = Math.round(sp.x - spr.width / 2);
    const dy = Math.round(sp.y - spr.height / 2);
    ctx.drawImage(spr, dx, dy);

    // Temizlenirken paspas ilerleme çubuğu
    if (sp.cleanProgress > 0) {
      this._drawMiniBar(ctx, sp.x, dy - 4, sp.cleanProgress, PALETTE.lime);
    }
  }

  _drawCordons(ctx) {
    for (const art of this.artifacts) {
      if (art.state === 'stolen') continue;
      const r = art.cordonRadius;
      ctx.save();
      ctx.strokeStyle = art.damageFlash > 0 ? PALETTE.red : 'rgba(224, 90, 71, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      if (art.isWall) {
        ctx.arc(Math.round(art.x), Math.round(art.y + 6), r, 0, Math.PI);
      } else {
        ctx.arc(Math.round(art.x), Math.round(art.y + 3), r, 0, Math.PI * 2);
      }
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.goldDark;
      if (art.isWall) {
        ctx.fillRect(Math.round(art.x - r) - 1, Math.round(art.y + 6), 2, 3);
        ctx.fillRect(Math.round(art.x + r) - 1, Math.round(art.y + 6), 2, 3);
      } else {
        ctx.fillRect(Math.round(art.x - r) - 1, Math.round(art.y + 2), 2, 3);
        ctx.fillRect(Math.round(art.x + r) - 1, Math.round(art.y + 2), 2, 3);
      }
      ctx.restore();
    }
  }

  _drawArtifact(ctx, art) {
    const spr = art.state === 'stolen'
      ? this.sprites.artifacts.stolenPedestal
      : this.sprites.artifacts[art.spriteKey];

    // Uzaylı UFO çekme ışını altındayken eser havaya yükselir!
    const beingBeamed = this.isAlienNight && art.state !== 'stolen' && art.theftProgress > 0 &&
      this.aliens.some((al) => al.state === 'beaming' && al.targetArtifact === art);
    const liftY = beingBeamed ? Math.round(art.theftProgress * 10 + Math.sin(this.elapsedTotal * 10) * 1) : 0;

    // Hayalet Gecesi: uyanık/lanetli eserde soluk mavi aura ve çıkışta hafif titreme
    const hauntingGhost = this.isGhostNight
      ? this.ghosts.find((g) => g.artifact === art && (g.state === 'emerging' || g.state === 'haunting'))
      : null;
    const shiverX = hauntingGhost && hauntingGhost.state === 'emerging'
      ? Math.round(Math.sin(this.elapsedTotal * 34) * 1.2)
      : 0;

    const dx = Math.round(art.x - spr.width / 2) + shiverX;
    const dy = Math.round(art.y - spr.height / 2) - liftY;
    if (hauntingGhost) {
      const auraA = 0.22 + 0.14 * Math.sin(this.elapsedTotal * 5);
      ctx.save();
      ctx.fillStyle = `rgba(91, 179, 209, ${auraA.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(Math.round(art.x), Math.round(art.y), 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.drawImage(spr, dx, dy);

    if (art.state === 'intact' && (art.spriteKey === 'diamond' || art.spriteKey === 'crown')) {
      if (Math.floor(art.sparkleTimer * 3) % 4 === 0) {
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(dx + 6, dy + 4, 2, 1);
        ctx.fillRect(dx + 7, dy + 3, 1, 3);
      }
    }

    // Eser dayanıklılığına göre üstten çizilen pixel çatlak / leke / kırık katmanları
    if (art.state !== 'stolen' && art.durability < CONFIG.ARTIFACT.CRACK_LIGHT_BELOW) {
      const dur = art.durability;
      // 70 altı: küçük çatlak
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(dx + 5, dy + 5, 1, 2);
      ctx.fillRect(dx + 6, dy + 7, 1, 2);
      ctx.fillRect(dx + 5, dy + 9, 1, 2);
      ctx.fillStyle = PALETTE.ice;
      ctx.fillRect(dx + 6, dy + 6, 1, 1);

      // 40 altı: belirgin çatlaklar ve lekeler
      if (dur < CONFIG.ARTIFACT.CRACK_HEAVY_BELOW) {
        ctx.fillStyle = PALETTE.black;
        ctx.fillRect(dx + spr.width - 6, dy + 4, 1, 2);
        ctx.fillRect(dx + spr.width - 7, dy + 6, 2, 1);
        ctx.fillRect(dx + spr.width - 6, dy + 7, 1, 3);
        // Leke katmanı
        ctx.fillStyle = PALETTE.wood;
        ctx.fillRect(dx + 4, dy + 10, 3, 2);
        ctx.fillRect(dx + spr.width - 8, dy + 8, 2, 2);
      }

      // 15 altı: kırık parçalar ve kırmızı uyarı flaşı
      if (dur < CONFIG.ARTIFACT.CRACK_CRITICAL_BELOW) {
        ctx.fillStyle = PALETTE.stoneDark;
        ctx.fillRect(dx + 1, dy + spr.height - 2, 2, 2);
        ctx.fillRect(dx + spr.width - 3, dy + spr.height - 1, 2, 2);
        ctx.fillRect(dx + Math.floor(spr.width / 2), dy + spr.height, 2, 1);
        ctx.fillStyle = PALETTE.red;
        if (Math.sin(this.elapsedTotal * 10) > 0) {
          ctx.fillRect(dx + 2, dy + 2, 2, 2);
          ctx.fillRect(dx + spr.width - 4, dy + 2, 2, 2);
        }
      }
    }

    // Hasarlı veya tamir edilen eserlerde dayanıklılık mini çubuğu
    if (art.isDamaged()) {
      const ratio = art.durability / CONFIG.ARTIFACT.MAX_DURABILITY;
      const barCol = art.durability < CONFIG.ARTIFACT.CRACK_CRITICAL_BELOW
        ? PALETTE.red
        : art.durability < CONFIG.ARTIFACT.CRACK_HEAVY_BELOW
          ? PALETTE.orange
          : PALETTE.gold;
      this._drawMiniBar(ctx, art.x, dy + spr.height + 2, ratio, barCol);
    }

    if (art.theftProgress > 0 && art.state !== 'stolen') {
      const bw = 20;
      const bx = Math.round(art.x - bw / 2);
      const by = dy - 6;
      ctx.fillStyle = PALETTE.black;
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = PALETTE.red;
      ctx.fillRect(bx, by, Math.round(bw * art.theftProgress), 3);
    }
  }

  _drawPlayer(ctx) {
    const spr = this.sprites.getGuardSprite(this.player.charId, this.player.dir, this.player.frame);
    const dx = Math.round(this.player.x - spr.width / 2);
    const dy = Math.round(this.player.y - spr.height + 2);
    ctx.drawImage(spr, dx, dy);

    // Paspas animasyonu (temizlik yaparken)
    if (this.player.cleaning) {
      const mop = this.sprites.props.mop;
      const swing = Math.round(Math.sin(this.player.mopAnimTimer * 18) * 3);
      const mx = Math.round(this.player.x + (this.player.dir === 'left' ? -11 : 3) + swing);
      const my = Math.round(this.player.y - 9);
      ctx.drawImage(mop, mx, my);
    }

    // Çekiç animasyonu (eser tamir ederken yukarı-aşağı vurur)
    if (this.player.repairing) {
      const hammer = this.sprites.props.hammer;
      const tap = Math.round(Math.sin(this.player.repairAnimTimer * 22) * 2.5);
      const hx = Math.round(this.player.x + (this.player.dir === 'left' ? -11 : 4));
      const hy = Math.round(this.player.y - 12 + tap);
      ctx.drawImage(hammer, hx, hy);
    }

    if (this.player.charging) {
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(Math.round(this.player.x - 1), dy - 6, 3, 4);
    }

    // Yaşlı teyze çanta darbesi sersemleme yıldız efekti
    if (this.player.stunTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = this.player.stunAnimTimer * 7 + (i * Math.PI * 2) / 3;
        const sx = Math.round(this.player.x + Math.cos(ang) * 7);
        const sy = Math.round(dy - 2 + Math.sin(ang) * 2.5);
        ctx.fillStyle = i % 2 === 0 ? PALETTE.gold : PALETTE.white;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }

  _drawVisitor(ctx, v) {
    const isSlipping = v.state === 'slipping';
    const purseRaised = v.role === 'granny' && (v.state === 'granny_windup' || v.state === 'granny_chase');
    const spr = this.sprites.getVisitorSprite(v.typeId, v.dir, v.frame, v.carryItem, isSlipping, purseRaised);
    const w = Math.round(spr.width * v.scale);
    const h = Math.round(spr.height * v.scale);
    const dx = Math.round(v.x - w / 2);
    const dy = Math.round(v.y - h + 2);
    ctx.drawImage(spr, dx, dy, w, h);

    // Yaşlı Teyze tanıma işareti (küçük çanta ikonu — ihlal/kızgınlık yoksa üstünde durur)
    if (v.role === 'granny' && !v.hasActiveViolation() && !(v.emoteTimer > 0)) {
      const purseIcon = this.sprites.props.iconPurse;
      ctx.drawImage(purseIcon, Math.round(v.x - purseIcon.width / 2), dy - 9);
    }

    // Uyum / kızgın / ağlayan çocuk ifade ikonu
    if (v.emoteTimer > 0 && v.emote) {
      let icon = this.sprites.props.iconAngry;
      if (v.emote === 'check') icon = this.sprites.props.iconCheck;
      else if (v.emote === 'cry') icon = this.sprites.props.iconCry;
      ctx.drawImage(icon, Math.round(v.x - icon.width / 2), dy - 11);
    }
  }

  _drawAlien(ctx, al) {
    const spr = this.sprites.getAlienSprite(al.frame, al.lit);
    const dx = Math.round(al.x - spr.width / 2);
    const dy = Math.round(al.y - spr.height + 2);
    // Hafif yeşil uzaylı parıltısı
    ctx.save();
    ctx.fillStyle = 'rgba(122, 209, 123, 0.24)';
    ctx.beginPath();
    ctx.arc(Math.round(al.x), Math.round(al.y - 6), 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(spr, dx, dy);
  }

  _drawAlienTeleportWarn(ctx, al) {
    const r = Math.round(5 + Math.abs(Math.sin(this.elapsedTotal * 12)) * 5);
    ctx.save();
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(Math.round(al.x), Math.round(al.y), r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(122, 209, 123, 0.35)';
    ctx.fillRect(Math.round(al.x - 2), Math.round(al.y - 24), 4, 24);
    ctx.restore();
  }

  _drawAlienBeamsAndTeleports(ctx) {
    // UFO Tractor Beam (uzaylı eseri çalarken üstten inen yeşil ışık konisi)
    for (const al of this.aliens) {
      if (al.state === 'beaming' && al.targetArtifact && al.targetArtifact.state !== 'stolen') {
        const ax = Math.round(al.targetArtifact.x);
        const ay = Math.round(al.targetArtifact.y);
        const pulse = 0.22 + 0.12 * Math.sin(this.elapsedTotal * 14);
        ctx.save();
        ctx.fillStyle = `rgba(122, 209, 123, ${pulse.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(ax - 4, ay - 46);
        ctx.lineTo(ax + 4, ay - 46);
        ctx.lineTo(ax + 15, ay + 6);
        ctx.lineTo(ax - 15, ay + 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PALETTE.lime;
        ctx.lineWidth = 1;
        ctx.strokeRect(ax - 11, ay - 16, 22, 20);
        ctx.restore();
      }
    }

    // Işınlanma parıltı halkaları
    for (const te of this.teleportEffects) {
      const a = Math.max(0, te.life / te.maxLife);
      const rad = Math.round(4 + (1 - a) * 14);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(Math.round(te.x), Math.round(te.y - 4), rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(Math.round(te.x - 1), Math.round(te.y - 18), 2, 16);
      ctx.restore();
    }
  }

  /** Karanlık katmanı üstünde görünen Uzaylı Gecesi pencere UFO'ları ve ışınlanma yer uyarıları */
  _drawAlienNightAtmosphere(ctx, camX, camY) {
    const ufoSpr = this.sprites.props.ufo;
    ctx.save();
    // Üst pencere/tavan çizgisinde süzülen pixel UFO'lar
    ctx.globalAlpha = 0.72;
    for (const u of this.ufoSkyPass) {
      const ux = Math.round(u.x - camX);
      const uy = Math.round(u.y + Math.sin(this.elapsedTotal * 3 + u.x * 0.05) * 2);
      if (ux > -32 && ux < VIEW_W + 32) {
        ctx.drawImage(ufoSpr, ux, uy);
      }
    }
    // 1 saniyelik ışınlanma belirme uyarısı karanlıkta da parlar
    ctx.globalAlpha = 0.85;
    for (const al of this.aliens) {
      if (al.state === 'teleporting_in') {
        const sx = Math.round(al.x - camX);
        const sy = Math.round(al.y - camY);
        if (sx > -16 && sx < VIEW_W + 16 && sy > -16 && sy < VIEW_H + 16) {
          const r = Math.round(6 + Math.abs(Math.sin(this.elapsedTotal * 12)) * 5);
          ctx.strokeStyle = PALETTE.lime;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _drawGhost(ctx, g) {
    if (g.state === 'emerging') {
      const ratio = Math.max(0, 1 - g.emergeTimer / CONFIG.GHOST_NIGHT.EMERGE_WARN_TIME);
      ctx.save();
      ctx.globalAlpha = 0.35 + ratio * 0.45;
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 1;
      const rad = Math.round(5 + Math.abs(Math.sin(this.elapsedTotal * 10)) * 5);
      ctx.beginPath();
      ctx.arc(Math.round(g.x), Math.round(g.y - 6), rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(181, 214, 224, 0.35)';
      ctx.fillRect(Math.round(g.x - 3), Math.round(g.y - 16 - ratio * 8), 6, Math.round(10 + ratio * 8));
      ctx.restore();
      return;
    }

    // Hayalet kuyruk / iz efekti
    ctx.save();
    for (let i = 0; i < g.trail.length; i++) {
      const pt = g.trail[i];
      const frac = (i + 1) / (g.trail.length + 1);
      ctx.globalAlpha = frac * (g.spiritLit ? 0.35 : 0.2);
      ctx.fillStyle = PALETTE.ice;
      ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 8), 4, 4);
    }

    const spr = this.sprites.getGhostSprite(g.frame, g.spiritLit);
    let scale = 1;
    if (g.state === 'banishing') {
      scale = Math.max(0.25, g.banishTimer / CONFIG.GHOST_NIGHT.GHOST_BANISH_ANIM_TIME);
    }
    const w = Math.max(4, Math.round(spr.width * scale));
    const h = Math.max(4, Math.round(spr.height * scale));
    const dx = Math.round(g.x - w / 2);
    const dy = Math.round(g.y - h + 2);

    ctx.globalAlpha = g.spiritLit ? 0.96 : g.lit ? 0.85 : 0.25;
    ctx.drawImage(spr, dx, dy, w, h);

    // Ruh feneri altında sönme / emilme ışınları & ilerleme çubuğu
    if (g.spiritLit) {
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = PALETTE.white;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(this.player.x), Math.round(this.player.y - 6));
      ctx.lineTo(Math.round(g.x), Math.round(g.y - 7));
      ctx.stroke();
    }
    ctx.restore();

    if (g.suckProgress > 0 && g.state === 'haunting') {
      this._drawMiniBar(ctx, g.x, dy - 5, g.suckProgress, PALETTE.cyan);
    }
  }

  /** Hayalet Gecesi karanlık üstü atmosfer: hafif sis parçacıkları + karanlıkta çok soluk hayaletler */
  _drawGhostNightAtmosphere(ctx, camX, camY) {
    ctx.save();
    // 1. Hafif pixel sis parçacıkları
    ctx.fillStyle = PALETTE.ice;
    for (const m of this.ghostMist) {
      const mx = Math.round(m.x - camX);
      const my = Math.round(m.y - camY);
      if (mx < -16 || mx > VIEW_W + 16 || my < -8 || my > VIEW_H + 8) continue;
      ctx.globalAlpha = m.alpha;
      ctx.fillRect(mx, my, m.w, 2);
    }

    // 2. Işık dışındaki hayaletler çok soluk silüet olarak sezilir; ışıkta belirginleşir
    for (const g of this.ghosts) {
      if (g.state !== 'haunting' || g.lit || g.spiritLit) continue;
      const gx = Math.round(g.x - camX);
      const gy = Math.round(g.y - camY);
      if (gx < -16 || gx > VIEW_W + 16 || gy < -16 || gy > VIEW_H + 16) continue;
      const spr = this.sprites.getGhostSprite(g.frame, false);
      ctx.globalAlpha = 0.2;
      ctx.drawImage(spr, gx - Math.floor(spr.width / 2), gy - spr.height + 2);
    }

    // 3. Eserden çıkış uyarısı karanlıkta hafif soluk mavi halka olarak parlar
    for (const g of this.ghosts) {
      if (g.state !== 'emerging') continue;
      const sx = Math.round(g.x - camX);
      const sy = Math.round(g.y - camY - 6);
      if (sx < -16 || sx > VIEW_W + 16 || sy < -16 || sy > VIEW_H + 16) continue;
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 1;
      const r = Math.round(6 + Math.abs(Math.sin(this.elapsedTotal * 10)) * 5);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Oyuncu korkmuşsa soğuk mavi ekran kenarı titremesi
    if (this.player.scareSlowTimer > 0) {
      const a = 0.22 + 0.16 * Math.abs(Math.sin(this.elapsedTotal * 18));
      ctx.globalAlpha = a;
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, VIEW_W - 4, VIEW_H - 4);
    }
    ctx.restore();
  }

  _drawThief(ctx, t) {
    const isPanic = t.panicTimer > 0;
    const spr = this.sprites.getThiefSprite(t.dir, t.frame, isPanic);
    const dx = Math.round(t.x - spr.width / 2);
    const dy = Math.round(t.y - spr.height + 2);
    ctx.drawImage(spr, dx, dy);

    if (isPanic) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(dx + 13, dy + 2, 2, 3);
    }
  }

  _drawMiniBar(ctx, cx, y, ratio, color) {
    const w = 14;
    const x = Math.round(cx - w / 2);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(x - 1, Math.round(y) - 1, w + 2, 4);
    ctx.fillStyle = color;
    ctx.fillRect(x, Math.round(y), Math.max(1, Math.round(w * Math.min(1, ratio))), 2);
  }

  _computeInteractPrompt() {
    this.lastInteractPrompt = null;

    // 1. Yere düşen çalınmış eser her zaman öncelikli
    const dropped = this._findNearestDroppedArtifact(CONFIG.REPAIR.RECOVER_RANGE);
    if (dropped) {
      this.lastInteractPrompt = {
        worldX: dropped.x,
        worldY: dropped.y + 8,
        text: '[E] ESERİ YERİNE KOY',
      };
      return;
    }

    if (this.phase === 'DAY') {
      const spill = this._findNearestSpill(CONFIG.SPILL.CLEAN_RANGE);
      const violator = this._findNearestViolator(36);
      const repairArt = this._findNearestRepairableArtifact(CONFIG.REPAIR.RANGE);

      const dSpill = spill ? Math.hypot(spill.x - this.player.x, spill.y - this.player.y) : Infinity;
      const dViol = violator ? Math.hypot(violator.x - this.player.x, violator.y - this.player.y) : Infinity;
      const dRepair = repairArt ? Math.hypot(repairArt.x - this.player.x, repairArt.y - this.player.y) : Infinity;

      if (spill && dSpill <= dViol && dSpill <= dRepair) {
        this.lastInteractPrompt = {
          worldX: spill.x,
          worldY: spill.y + 10,
          text: this.player.cleaning ? 'TEMİZLENİYOR...' : '[E BASILI TUT] TEMİZLE',
        };
      } else if (violator && dViol <= dRepair) {
        this.lastInteractPrompt = {
          worldX: violator.x,
          worldY: violator.y + 8,
          text: '[E] UYAR',
        };
      } else if (repairArt) {
        const missing = CONFIG.ARTIFACT.MAX_DURABILITY - repairArt.durability;
        const free = repairArt.repairSessionKitPaid || missing < CONFIG.REPAIR.SMALL_REPAIR_FREE_LIMIT;
        let label = this.player.repairing
          ? `TAMİR %${Math.round(repairArt.durability)}`
          : (free ? '[E BASILI TUT] TAMİR ET' : '[E BASILI TUT] TAMİR (1 KİT)');
        if (!free && this.repairKits <= 0) {
          label = 'TAMİR KİTİ YOK!';
        }
        this.lastInteractPrompt = {
          worldX: repairArt.x,
          worldY: repairArt.y + 14,
          text: label,
        };
      }
    } else if (this.phase === 'NIGHT') {
      let best = null;
      let bestD = 38;
      for (const t of this.thieves) {
        if (t.state === 'caught' || !t.lit) continue;
        const d = Math.hypot(t.x - this.player.x, t.y - this.player.y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      for (const al of this.aliens) {
        if (al.state === 'caught' || al.state === 'teleporting_in' || !al.lit) continue;
        const d = Math.hypot(al.x - this.player.x, al.y - this.player.y);
        if (d < bestD) {
          bestD = d;
          best = al;
        }
      }
      if (best) {
        this.lastInteractPrompt = {
          worldX: best.x,
          worldY: best.y + 8,
          text: '[E] YAKALA',
        };
      } else {
        const repairArt = this._findNearestRepairableArtifact(CONFIG.REPAIR.RANGE);
        if (repairArt) {
          this.lastInteractPrompt = {
            worldX: repairArt.x,
            worldY: repairArt.y + 14,
            text: this.player.repairing
              ? `TAMİR %${Math.round(repairArt.durability)}`
              : '[E BASILI TUT] TAMİR ET',
          };
        }
      }
    }
  }

  /**
   * YÜKSEK ÇÖZÜNÜRLÜKLÜ KONUŞMA BALONU & METİN OVERLAY'İ (Madde 5)
   * Oyun canvas'ının üstünde net DOM elemanları olarak çizilir.
   * Koordinatlar Math.round ile tam piksele yuvarlanır, balonlar ekran dışına taşmaz
   * ve üst üste binen balonlar dikey olarak otomatik kaydırılır.
   */
  _clearSpeechOverlay() {
    if (this.speechOverlay) {
      this.speechOverlay.innerHTML = '';
    }
  }

  _renderSpeechOverlay(camX, camY) {
    const overlay = this.speechOverlay;
    if (!overlay) return;

    const hasPlayerSpeech = this.player.speechTimer > 0 && Boolean(this.player.speechText);
    const hasBanner = this.bannerTimer > 0 && Boolean(this.bannerText);
    const hasVisitorsSpeech = this.visitors.some((v) => v.replyTimer > 0 && v.replyText);

    // Hiç metin yoksa gereksiz DOM işlemi yapma (60 FPS optimizasyonu)
    if (!hasPlayerSpeech && !hasVisitorsSpeech && this.floatingTexts.length === 0 && !this.lastInteractPrompt && !hasBanner) {
      if (overlay.innerHTML !== '') overlay.innerHTML = '';
      return;
    }

    const ow = overlay.clientWidth || (overlay.getBoundingClientRect ? overlay.getBoundingClientRect().width : 960) || 960;
    const oh = overlay.clientHeight || (overlay.getBoundingClientRect ? overlay.getBoundingClientRect().height : 540) || 540;
    const scaleX = ow / VIEW_W;
    const scaleY = oh / VIEW_H;

    overlay.innerHTML = '';

    // 1. Konuşma balonları (üst üste binmeyi önlemek için yerleştirme listesi)
    const bubbles = [];
    if (hasPlayerSpeech) {
      bubbles.push({
        worldX: this.player.x,
        worldY: this.player.y - 22,
        text: this.player.speechText,
        isGuard: true,
      });
    }
    for (const v of this.visitors) {
      if (v.replyTimer > 0 && v.replyText) {
        bubbles.push({
          worldX: v.x,
          worldY: v.y - 22,
          text: v.replyText,
          isGuard: false,
        });
      }
    }

    const placedBoxes = [];
    for (const b of bubbles) {
      const anchorX = Math.round((b.worldX - camX) * scaleX);
      const anchorY = Math.round((b.worldY - camY) * scaleY);
      if (anchorX < -40 || anchorX > ow + 40 || anchorY < -20 || anchorY > oh + 40) continue;

      // Press Start 2P 8px sabit genişlikli (8px/karakter) olduğundan reflow tetiklemeden kesin boyut hesaplanır
      const maxCharsPerLine = 24;
      const lines = Math.max(1, Math.ceil(b.text.length / maxCharsPerLine));
      const bw = Math.min(210, Math.min(maxCharsPerLine, b.text.length) * 8 + 20);
      const bh = lines * 12 + 16;

      let left = Math.round(anchorX - bw / 2);
      let top = Math.round(anchorY - bh - 10);

      // Ekran dışına taşmayı engelle
      const margin = 8;
      left = Math.max(margin, Math.min(Math.round(ow - bw - margin), left));
      top = Math.max(36, Math.min(Math.round(oh - bh - margin), top));

      // Üst üste binen balonları yukarı kaydır
      for (let tries = 0; tries < 6; tries++) {
        let overlaps = false;
        for (const prev of placedBoxes) {
          if (
            left < prev.right + 4 &&
            left + bw + 4 > prev.left &&
            top < prev.bottom + 6 &&
            top + bh + 6 > prev.top
          ) {
            top = Math.max(36, Math.round(prev.top - bh - 8));
            overlaps = true;
            break;
          }
        }
        if (!overlaps) break;
      }

      const el = document.createElement('div');
      el.className = b.isGuard ? 'speech-bubble guard' : 'speech-bubble';
      el.textContent = b.text;
      const tailPct = Math.max(12, Math.min(88, Math.round(((anchorX - left) / Math.max(1, bw)) * 100)));
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.setProperty('--tail-x', `${tailPct}%`);
      overlay.appendChild(el);

      placedBoxes.push({ left, top, right: left + bw, bottom: top + bh });
    }

    // 2. Uçan puan / durum metinleri
    for (const f of this.floatingTexts) {
      const fx = Math.round((f.x - camX) * scaleX);
      const fy = Math.round((f.y - camY) * scaleY);
      if (fx < 0 || fx > ow || fy < 0 || fy > oh) continue;
      const el = document.createElement('div');
      el.className = 'floating-pop';
      el.textContent = f.text;
      el.style.color = f.color;
      el.style.opacity = String(Math.min(1, (f.life / f.maxLife) * 1.4).toFixed(2));
      const approxW = f.text.length * 8;
      el.style.left = `${Math.max(8, Math.min(Math.round(ow - approxW - 8), Math.round(fx - approxW / 2)))}px`;
      el.style.top = `${Math.max(34, Math.min(Math.round(oh - 18), fy))}px`;
      overlay.appendChild(el);
    }

    // 3. Yakın etkileşim [E] ipucu
    if (this.lastInteractPrompt) {
      const ix = Math.round((this.lastInteractPrompt.worldX - camX) * scaleX);
      const iy = Math.round((this.lastInteractPrompt.worldY - camY) * scaleY);
      const iw = this.lastInteractPrompt.text.length * 8 + 16;
      const ih = 20;
      const el = document.createElement('div');
      el.className = 'interact-chip';
      el.textContent = this.lastInteractPrompt.text;
      el.style.left = `${Math.max(8, Math.min(Math.round(ow - iw - 8), Math.round(ix - iw / 2)))}px`;
      el.style.top = `${Math.max(36, Math.min(Math.round(oh - ih - 8), iy))}px`;
      overlay.appendChild(el);
    }

    // 4. Faz duyuru bandı
    if (hasBanner) {
      const banner = document.createElement('div');
      banner.className = 'phase-banner-dom';
      banner.textContent = this.bannerText;
      overlay.appendChild(banner);
    }
  }

  _renderNightLighting(ctx, camX, camY) {
    const lctx = this.lightCtx;
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);

    lctx.globalCompositeOperation = 'source-over';
    // Hayalet Gecesinde daha soğuk mavi/mor karanlık atmosferi
    lctx.fillStyle = this.isGhostNight ? 'rgba(8, 12, 34, 0.94)' : 'rgba(7, 6, 20, 0.96)';
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const px = Math.round(this.player.x - camX);
    const py = Math.round(this.player.y - camY - 6);

    lctx.globalCompositeOperation = 'destination-out';

    const rings = [
      { r: 24, alpha: 0.35 },
      { r: 17, alpha: 0.65 },
      { r: 11, alpha: 1.0 },
    ];
    for (const ring of rings) {
      lctx.fillStyle = `rgba(0, 0, 0, ${ring.alpha})`;
      lctx.beginPath();
      lctx.arc(px, py, ring.r, 0, Math.PI * 2);
      lctx.fill();
    }

    for (const ch of this.mapData.chargers) {
      const cx = Math.round(ch.x - camX);
      const cy = Math.round(ch.y - camY);
      lctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      lctx.beginPath();
      lctx.arc(cx, cy, 13, 0, Math.PI * 2);
      lctx.fill();
    }

    const isSpiritActive =
      this.player.flashlightOn &&
      this.player.flashlightMode === 'spirit' &&
      this.player.spiritOverheatTimer <= 0 &&
      this.player.spiritEnergy > 0;

    if (this.player.flashlightOn) {
      const lowBat = !isSpiritActive && this.player.battery <= 0;
      const ghostFlickerOk = !this.isGhostNight || this.ghostLightFlicker > 0.5 || Math.sin(this.elapsedTotal * 45) > 0;
      const flicker = ghostFlickerOk && (lowBat ? (Math.sin(this.elapsedTotal * 35) > -0.3) : true);

      if (flicker) {
        const angle = this.player.aimAngle;
        const maxDist = isSpiritActive
          ? CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_RANGE
          : (lowBat ? 58 : 114);
        const halfSpread = isSpiritActive
          ? CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_HALF_CONE
          : (lowBat ? 0.32 : 0.5);

        const bands = [
          { dist: maxDist, spread: halfSpread, alpha: 0.38 },
          { dist: Math.round(maxDist * 0.78), spread: halfSpread * 0.84, alpha: 0.68 },
          { dist: Math.round(maxDist * 0.55), spread: halfSpread * 0.68, alpha: 1.0 },
        ];

        for (const b of bands) {
          lctx.fillStyle = `rgba(0, 0, 0, ${b.alpha})`;
          lctx.beginPath();
          lctx.moveTo(px, py);
          const rays = 10;
          for (let i = 0; i <= rays; i++) {
            const a = angle - b.spread + (b.spread * 2 * i) / rays;
            const hitDist = this._castLightRay(this.player.x, this.player.y - 6, a, b.dist);
            lctx.lineTo(
              Math.round(px + Math.cos(a) * hitDist),
              Math.round(py + Math.sin(a) * hitDist)
            );
          }
          lctx.closePath();
          lctx.fill();
        }
      }
    }

    ctx.drawImage(this.lightCanvas, 0, 0);

    if (isSpiritActive) {
      // Özel Ruh Feneri: mavi/beyaz titreşimli pixel ışık konisi
      const shimmer = 0.14 + 0.05 * Math.sin(this.elapsedTotal * 22);
      const spread = CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_HALF_CONE * 0.92;
      const range = CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_RANGE - 8;
      ctx.save();
      ctx.fillStyle = `rgba(91, 179, 209, ${shimmer.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, range, this.player.aimAngle - spread, this.player.aimAngle + spread);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(244, 240, 232, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(
        Math.round(px + Math.cos(this.player.aimAngle) * (range * 0.85)),
        Math.round(py + Math.sin(this.player.aimAngle) * (range * 0.85))
      );
      ctx.stroke();
      ctx.restore();
    } else if (this.player.flashlightOn && this.player.battery > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 210, 107, 0.08)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 92, this.player.aimAngle - 0.42, this.player.aimAngle + 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _castLightRay(ox, oy, angle, maxDist) {
    const step = 4;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let d = 6; d <= maxDist; d += step) {
      const c = Math.floor((ox + cos * d) / TILE_SIZE);
      const r = Math.floor((oy + sin * d) / TILE_SIZE);
      if (r < 0 || r >= this.mapData.grid.length || c < 0 || c >= this.mapData.grid[0].length) {
        return d;
      }
      if (this.mapData.grid[r][c] === 4) {
        return d + 3;
      }
    }
    return maxDist;
  }
}
