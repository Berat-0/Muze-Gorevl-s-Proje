/**
 * js/screens.js
 * Sabit 5 kayıt slotu (museum_slot_1..5) + eski kayıt migration + bozuk kayıt koruması,
 * Başlık ekranı, Kayıtlar ekranı, Görevli Kayıt ekranı, Pause menüsü, HUD ve Gün Sonu ekranları.
 */

import { PALETTE, GUARD_CHARACTERS } from './sprites.js';
import { CONFIG } from './config.js';

export const SLOT_COUNT = 5;
export const SLOT_PREFIX = 'museum_slot_';
export const BACKUP_PREFIX = 'museum_backup_';
export const SAVE_VERSION = 6;

const DEFAULT_ARTIFACT_IDS = ['statue', 'vase', 'painting', 'landscape', 'dino', 'diamond', 'mummy', 'crown'];

const LEGACY_PROFILE_KEY = 'muze_gorevlisi_profile_v1';
const LEGACY_HIGHSCORE_KEY = 'muze_gorevlisi_highscore_v1';

export function getSlotKey(slotNum) {
  return `${SLOT_PREFIX}${slotNum}`;
}

/**
 * Tek bir slotu güvenli (try/catch) şekilde okur.
 * Bozuk kayıt yalnızca kendi kartında "corrupt" olarak döner, diğer slotları etkilemez.
 */
export function readSlot(slotNum) {
  const key = getSlotKey(slotNum);
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return { slotNum, status: 'empty', data: null };
  }
  if (raw === null || raw === '') {
    return { slotNum, status: 'empty', data: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.name !== 'string' ||
      !parsed.name.trim() ||
      typeof parsed.characterId !== 'string' ||
      typeof parsed.day !== 'number' ||
      !Number.isFinite(parsed.day) ||
      typeof parsed.score !== 'number' ||
      !Number.isFinite(parsed.score)
    ) {
      return { slotNum, status: 'corrupt', data: null };
    }
    // Eski kayıt sürümleri (v1/v2) için geriye dönük migration:
    // eksik dayanıklılıkları Müze Güvenliği oranından doldur, tamir kitini 3 yap
    const migrated = migrateSlotDataToV3(parsed);
    if ((parsed.version || 0) < SAVE_VERSION) {
      try {
        localStorage.setItem(key, JSON.stringify(migrated));
      } catch { /* yoksay */ }
    }
    return { slotNum, status: 'valid', data: migrated };
  } catch {
    return { slotNum, status: 'corrupt', data: null };
  }
}

/** Eski v1/v2 kayıtlarını veri kaybetmeden v3 şemasına yükseltir */
export function migrateSlotDataToV3(data) {
  const sec = typeof data.security === 'number' && Number.isFinite(data.security)
    ? Math.max(0, Math.min(100, Math.round(data.security)))
    : 100;

  let artifacts = [];
  if (Array.isArray(data.artifacts) && data.artifacts.length > 0) {
    artifacts = data.artifacts.map((a) => {
      const state = ['intact', 'damaged', 'stolen'].includes(a.state) ? a.state : 'intact';
      let durability;
      if (typeof a.durability === 'number' && Number.isFinite(a.durability)) {
        durability = state === 'stolen' ? 0 : Math.max(0, Math.min(100, Math.round(a.durability)));
      } else if (state === 'stolen') {
        durability = 0;
      } else if (state === 'damaged') {
        durability = Math.max(20, Math.min(75, sec));
      } else {
        durability = sec;
      }
      return {
        id: a.id,
        state: state === 'stolen' ? 'stolen' : (durability < 100 ? 'damaged' : 'intact'),
        durability,
        theftProgress: typeof a.theftProgress === 'number' ? a.theftProgress : 0,
      };
    });
  } else if (sec < 100) {
    artifacts = DEFAULT_ARTIFACT_IDS.map((id) => ({
      id,
      state: 'damaged',
      durability: sec,
      theftProgress: 0,
    }));
  }

  return {
    ...data,
    version: SAVE_VERSION,
    security: sec,
    repairKits: typeof data.repairKits === 'number' && Number.isFinite(data.repairKits)
      ? Math.max(0, Math.min(CONFIG.KITS.MAX, Math.floor(data.repairKits)))
      : CONFIG.KITS.STARTING,
    warnStreak: typeof data.warnStreak === 'number' && Number.isFinite(data.warnStreak)
      ? Math.max(0, Math.floor(data.warnStreak))
      : 0,
    seenRepairHint: Boolean(data.seenRepairHint),
    seenGrannyHint: Boolean(data.seenGrannyHint),
    seenGhostHint: Boolean(data.seenGhostHint),
    lastSchoolTripDay: typeof data.lastSchoolTripDay === 'number' && Number.isFinite(data.lastSchoolTripDay)
      ? Math.floor(data.lastSchoolTripDay)
      : -99,
    lastAlienNightDay: typeof data.lastAlienNightDay === 'number' && Number.isFinite(data.lastAlienNightDay)
      ? Math.floor(data.lastAlienNightDay)
      : -99,
    lastGhostNightDay: typeof data.lastGhostNightDay === 'number' && Number.isFinite(data.lastGhostNightDay)
      ? Math.floor(data.lastGhostNightDay)
      : -99,
    nightEventType: Object.values(CONFIG.NIGHT_EVENTS.TYPES).includes(data.nightEventType)
      ? data.nightEventType
      : (data.isGhostNight ? CONFIG.NIGHT_EVENTS.TYPES.GHOST : (data.isAlienNight ? CONFIG.NIGHT_EVENTS.TYPES.ALIEN : CONFIG.NIGHT_EVENTS.TYPES.NORMAL)),
    lastNightEventType: Object.values(CONFIG.NIGHT_EVENTS.TYPES).includes(data.lastNightEventType)
      ? data.lastNightEventType
      : CONFIG.NIGHT_EVENTS.TYPES.NORMAL,
    grannyHitsTotal: typeof data.grannyHitsTotal === 'number' && Number.isFinite(data.grannyHitsTotal)
      ? Math.max(0, Math.floor(data.grannyHitsTotal))
      : 0,
    grannySpawnsToday: typeof data.grannySpawnsToday === 'number' && Number.isFinite(data.grannySpawnsToday)
      ? Math.max(0, Math.floor(data.grannySpawnsToday))
      : 0,
    isSchoolTripDay: Boolean(data.isSchoolTripDay),
    isAlienNight: Boolean(data.isAlienNight),
    isGhostNight: Boolean(data.isGhostNight),
    flashlightMode: data.flashlightMode === 'spirit' ? 'spirit' : 'normal',
    spiritEnergy: typeof data.spiritEnergy === 'number' && Number.isFinite(data.spiritEnergy)
      ? Math.max(0, Math.min(CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY, Math.round(data.spiritEnergy)))
      : CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY,
    spiritOverheatTimer: typeof data.spiritOverheatTimer === 'number' && Number.isFinite(data.spiritOverheatTimer)
      ? Math.max(0, data.spiritOverheatTimer)
      : 0,
    ghosts: Array.isArray(data.ghosts) ? data.ghosts : [],
    ghostWavesLeft: typeof data.ghostWavesLeft === 'number' && Number.isFinite(data.ghostWavesLeft)
      ? Math.max(0, Math.floor(data.ghostWavesLeft))
      : 0,
    ghostWaveTimer: typeof data.ghostWaveTimer === 'number' && Number.isFinite(data.ghostWaveTimer)
      ? Math.max(0, data.ghostWaveTimer)
      : 0,
    artifacts,
  };
}

/** Tüm 5 slotun durumunu dizi olarak döndürür */
export function readAllSlots() {
  const result = [];
  for (let i = 1; i <= SLOT_COUNT; i++) {
    result.push(readSlot(i));
  }
  return result;
}

/** Belirli slota (1..5) kayıt yazar; başka hiçbir slota dokunmaz */
export function writeSlot(slotNum, data) {
  if (slotNum < 1 || slotNum > SLOT_COUNT) return false;
  const payload = {
    version: SAVE_VERSION,
    name: String(data.name || 'GÖREVLİ').trim().slice(0, 12),
    characterId: data.characterId || 'ali',
    day: Math.max(1, Math.floor(data.day || 1)),
    score: Math.max(0, Math.floor(data.score || 0)),
    highScore: Math.max(Math.floor(data.highScore || 0), Math.floor(data.score || 0)),
    lastPlayed: data.lastPlayed || new Date().toISOString(),
    phase: data.phase || 'DAY',
    phaseTimer: typeof data.phaseTimer === 'number' ? data.phaseTimer : 0,
    security: typeof data.security === 'number' ? Math.max(0, Math.min(100, Math.round(data.security))) : 100,
    warningAllowance: typeof data.warningAllowance === 'number' ? data.warningAllowance : 3,
    battery: typeof data.battery === 'number' ? Math.max(0, Math.min(100, Math.round(data.battery))) : 100,
    repairKits: typeof data.repairKits === 'number'
      ? Math.max(0, Math.min(CONFIG.KITS.MAX, Math.floor(data.repairKits)))
      : CONFIG.KITS.STARTING,
    warnStreak: typeof data.warnStreak === 'number' ? Math.max(0, Math.floor(data.warnStreak)) : 0,
    seenRepairHint: Boolean(data.seenRepairHint),
    seenGrannyHint: Boolean(data.seenGrannyHint),
    seenGhostHint: Boolean(data.seenGhostHint),
    lastSchoolTripDay: typeof data.lastSchoolTripDay === 'number' ? Math.floor(data.lastSchoolTripDay) : -99,
    lastAlienNightDay: typeof data.lastAlienNightDay === 'number' ? Math.floor(data.lastAlienNightDay) : -99,
    lastGhostNightDay: typeof data.lastGhostNightDay === 'number' ? Math.floor(data.lastGhostNightDay) : -99,
    nightEventType: Object.values(CONFIG.NIGHT_EVENTS.TYPES).includes(data.nightEventType)
      ? data.nightEventType
      : CONFIG.NIGHT_EVENTS.TYPES.NORMAL,
    lastNightEventType: Object.values(CONFIG.NIGHT_EVENTS.TYPES).includes(data.lastNightEventType)
      ? data.lastNightEventType
      : CONFIG.NIGHT_EVENTS.TYPES.NORMAL,
    grannyHitsTotal: typeof data.grannyHitsTotal === 'number' ? Math.max(0, Math.floor(data.grannyHitsTotal)) : 0,
    grannySpawnsToday: typeof data.grannySpawnsToday === 'number' ? Math.max(0, Math.floor(data.grannySpawnsToday)) : 0,
    isSchoolTripDay: Boolean(data.isSchoolTripDay),
    isAlienNight: Boolean(data.isAlienNight),
    isGhostNight: Boolean(data.isGhostNight),
    flashlightMode: data.flashlightMode === 'spirit' ? 'spirit' : 'normal',
    spiritEnergy: typeof data.spiritEnergy === 'number'
      ? Math.max(0, Math.min(CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY, Math.round(data.spiritEnergy)))
      : CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY,
    spiritOverheatTimer: typeof data.spiritOverheatTimer === 'number' ? Math.max(0, data.spiritOverheatTimer) : 0,
    ghosts: Array.isArray(data.ghosts) ? data.ghosts : [],
    ghostWavesLeft: typeof data.ghostWavesLeft === 'number' ? Math.max(0, Math.floor(data.ghostWavesLeft)) : 0,
    ghostWaveTimer: typeof data.ghostWaveTimer === 'number' ? Math.max(0, data.ghostWaveTimer) : 0,
    artifacts: Array.isArray(data.artifacts) ? data.artifacts : [],
  };

  try {
    localStorage.setItem(getSlotKey(slotNum), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/** Belirli bir slotu siler */
export function deleteSlot(slotNum) {
  if (slotNum < 1 || slotNum > SLOT_COUNT) return;
  try {
    localStorage.removeItem(getSlotKey(slotNum));
  } catch {
    // yoksay
  }
}

/** Tüm geçerli slotlar + eski anahtar arasındaki en yüksek skoru döndürür */
export function loadHighScore() {
  let best = 0;
  try {
    const legacy = parseInt(localStorage.getItem(LEGACY_HIGHSCORE_KEY) || '0', 10);
    if (Number.isFinite(legacy)) best = Math.max(best, legacy);
  } catch {
    // yoksay
  }
  for (const s of readAllSlots()) {
    if (s.status === 'valid' && s.data) {
      best = Math.max(best, s.data.highScore || 0, s.data.score || 0);
    }
  }
  return best;
}

export function saveHighScore(score, activeSlotNum = null) {
  const best = Math.max(loadHighScore(), Math.floor(score || 0));
  try {
    localStorage.setItem(LEGACY_HIGHSCORE_KEY, String(best));
  } catch {
    // yoksay
  }
  if (activeSlotNum) {
    const slot = readSlot(activeSlotNum);
    if (slot.status === 'valid' && slot.data) {
      if ((slot.data.highScore || 0) < best) {
        writeSlot(activeSlotNum, { ...slot.data, highScore: best });
      }
    }
  }
  return best;
}

/**
 * Eski kayıt formatlarını (tek anahtarlı muze_gorevlisi_profile_v1 veya museum_save_<timestamp>)
 * ilk açılışta boş slotlara sırayla taşır; 5'ten fazlasını silmeden museum_backup_<id> olarak yedekler.
 */
export function migrateLegacySaves() {
  let keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) keys.push(k);
    }
  } catch {
    return;
  }

  const legacyEntries = [];
  let legacyHighScore = 0;
  try {
    const hs = parseInt(localStorage.getItem(LEGACY_HIGHSCORE_KEY) || '0', 10);
    if (Number.isFinite(hs)) legacyHighScore = hs;
  } catch {
    // yoksay
  }

  // 1. Eski tek anahtarlı profil (muze_gorevlisi_profile_v1)
  if (keys.includes(LEGACY_PROFILE_KEY)) {
    try {
      const raw = localStorage.getItem(LEGACY_PROFILE_KEY);
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string' && parsed.name.trim() && parsed.characterId) {
        legacyEntries.push({
          oldKey: LEGACY_PROFILE_KEY,
          sortTime: Date.parse(parsed.lastPlayed || '') || Date.now(),
          record: {
            version: SAVE_VERSION,
            name: parsed.name.trim().slice(0, 12),
            characterId: parsed.characterId,
            day: parsed.savedDay || parsed.day || 1,
            score: parsed.savedScore || parsed.score || 0,
            highScore: Math.max(legacyHighScore, parsed.highScore || parsed.savedScore || 0),
            lastPlayed: parsed.lastPlayed || new Date().toISOString(),
            phase: parsed.phase || 'DAY',
            phaseTimer: parsed.phaseTimer || 0,
            security: typeof parsed.security === 'number' ? parsed.security : 100,
            warningAllowance: typeof parsed.warningAllowance === 'number' ? parsed.warningAllowance : 3,
            battery: typeof parsed.battery === 'number' ? parsed.battery : 100,
            artifacts: Array.isArray(parsed.artifacts) ? parsed.artifacts : [],
          },
        });
      }
    } catch {
      // Bozuk eski veriyi yedekle
      try {
        const raw = localStorage.getItem(LEGACY_PROFILE_KEY);
        if (raw) localStorage.setItem(`${BACKUP_PREFIX}legacy_profile`, raw);
      } catch { /* yoksay */ }
    }
  }

  // 2. Eski zaman damgalı kayıtlar (museum_save_<timestamp> veya museum_save)
  for (const key of keys) {
    if (key === 'museum_save' || key.startsWith('museum_save_')) {
      try {
        const raw = localStorage.getItem(key);
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && (parsed.name || parsed.playerName)) {
          const suffix = key.replace(/^museum_save_?/, '');
          const tsFromKey = /^\d+$/.test(suffix) ? parseInt(suffix, 10) : 0;
          const sortTime = Date.parse(parsed.lastPlayed || '') || tsFromKey || Date.now();
          legacyEntries.push({
            oldKey: key,
            sortTime,
            record: {
              version: SAVE_VERSION,
              name: String(parsed.name || parsed.playerName).trim().slice(0, 12),
              characterId: parsed.characterId || parsed.character || 'ali',
              day: parsed.day || parsed.savedDay || 1,
              score: parsed.score || parsed.savedScore || 0,
              highScore: Math.max(legacyHighScore, parsed.highScore || parsed.score || 0),
              lastPlayed: parsed.lastPlayed || new Date(sortTime).toISOString(),
              phase: parsed.phase || 'DAY',
              phaseTimer: parsed.phaseTimer || 0,
              security: typeof parsed.security === 'number' ? parsed.security : 100,
              warningAllowance: typeof parsed.warningAllowance === 'number' ? parsed.warningAllowance : 3,
              battery: typeof parsed.battery === 'number' ? parsed.battery : 100,
              artifacts: Array.isArray(parsed.artifacts) ? parsed.artifacts : [],
            },
          });
        }
      } catch {
        // Bozuksa silme, yedekle
        try {
          const raw = localStorage.getItem(key);
          if (raw) localStorage.setItem(`${BACKUP_PREFIX}${key}`, raw);
        } catch { /* yoksay */ }
      }
    }
  }

  if (legacyEntries.length === 0) return;

  // En son oynananları öne al
  legacyEntries.sort((a, b) => b.sortTime - a.sortTime);

  // Boş slotları bul
  const emptySlots = [];
  for (let i = 1; i <= SLOT_COUNT; i++) {
    if (readSlot(i).status === 'empty') {
      emptySlots.push(i);
    }
  }

  let backupIndex = 1;
  for (const entry of legacyEntries) {
    if (emptySlots.length > 0) {
      const targetSlot = emptySlots.shift();
      writeSlot(targetSlot, entry.record);
    } else {
      // 5'ten fazla eski kayıt varsa SİLME, museum_backup_<id> olarak yedekle
      const backupId = `${Date.now()}_${backupIndex++}`;
      try {
        localStorage.setItem(`${BACKUP_PREFIX}${backupId}`, JSON.stringify(entry.record));
      } catch { /* yoksay */ }
    }
    // Taşınan/yedeklenen eski anahtarı temizle ki sonraki açılışta tekrar çoğalmasın
    try {
      localStorage.removeItem(entry.oldKey);
    } catch { /* yoksay */ }
  }
}

/** Tarihi kısa Türkçe biçimde gösterir (ör. 07.12.2026 09:05) */
function formatDateShort(isoStr) {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '—';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${d.getFullYear()} ${hh}:${min}`;
  } catch {
    return '—';
  }
}

export class ScreenManager {
  constructor({ sprites, audio, callbacks }) {
    this.sprites = sprites;
    this.audio = audio;
    this.callbacks = callbacks;

    // Ekranlar
    this.elTitle = document.getElementById('screen-title');
    this.elSlots = document.getElementById('screen-slots');
    this.elRegister = document.getElementById('screen-register');
    this.elPause = document.getElementById('screen-pause');
    this.elEvent = document.getElementById('screen-event');
    this.elSummary = document.getElementById('screen-summary');
    this.elHud = document.getElementById('game-hud');

    // Özel Olay Uyarı Ekranı (Okul Gezisi / Uzaylı Alarmı)
    this.elEventPanel = document.getElementById('event-panel');
    this.elEventTitle = document.getElementById('event-title');
    this.elEventArtCanvas = document.getElementById('event-art-canvas');
    this.elEventDesc = document.getElementById('event-desc');
    this.btnEventStart = document.getElementById('btn-event-start');

    // Başlık ekranı
    this.titleBgCanvas = document.getElementById('title-bg-canvas');
    this.titleBgCtx = this.titleBgCanvas.getContext('2d');
    this.btnSlots = document.getElementById('btn-slots');
    this.elProfileInfo = document.getElementById('title-profile-info');
    this.elTitleHighscore = document.getElementById('title-highscore');

    // Kayıt slotları ekranı
    this.elSlotsGrid = document.getElementById('slots-grid');
    this.elSlotsFullBanner = document.getElementById('slots-full-banner');
    this.btnSlotsBack = document.getElementById('btn-slots-back');
    this.elConfirmModal = document.getElementById('modal-confirm-delete');
    this.elConfirmText = document.getElementById('confirm-delete-text');
    this.btnConfirmCancel = document.getElementById('btn-confirm-cancel');
    this.btnConfirmYes = document.getElementById('btn-confirm-yes');

    // Kayıt ol ekranı
    this.elRegisterTitle = document.getElementById('register-title');
    this.inputName = document.getElementById('input-player-name');
    this.elNameCounter = document.getElementById('name-counter');
    this.elCharGrid = document.getElementById('character-grid');
    this.btnBackTitle = document.getElementById('btn-back-title');
    this.btnPlayGame = document.getElementById('btn-play-game');

    // Pause menüsü
    this.elPauseSlotInfo = document.getElementById('pause-slot-info');
    this.btnPauseResume = document.getElementById('btn-pause-resume');
    this.btnPauseAudio = document.getElementById('btn-pause-audio');
    this.btnPauseSaveMenu = document.getElementById('btn-pause-save-menu');

    // HUD
    this.hudDay = document.getElementById('hud-day');
    this.hudClock = document.getElementById('hud-clock');
    this.hudScore = document.getElementById('hud-score');
    this.hudSecurityFill = document.getElementById('hud-security-fill');
    this.hudSecurityText = document.getElementById('hud-security-text');
    this.hudWarnings = document.getElementById('hud-warnings');
    this.hudKitsWrap = document.getElementById('hud-kits-wrap');
    this.hudKits = document.getElementById('hud-kits');
    this.hudKitIcon = document.getElementById('hud-kit-icon');
    this.hudBatteryWrap = document.getElementById('hud-battery-wrap');
    this.hudBatteryFill = document.getElementById('hud-battery-fill');
    this.hudSpiritWrap = document.getElementById('hud-spirit-wrap');
    this.hudLightMode = document.getElementById('hud-light-mode');
    this.hudSpiritFill = document.getElementById('hud-spirit-fill');
    this.hudHint = document.getElementById('hud-hint');

    // Mobil aksiyon butonları
    this.btnTouchAction = document.getElementById('btn-touch-action');
    this.btnTouchLight = document.getElementById('btn-touch-light');
    this.btnTouchSwitch = document.getElementById('btn-touch-switch');

    // Gün sonu / oyun sonu
    this.summaryTitle = document.getElementById('summary-title');
    this.summarySubtitle = document.getElementById('summary-subtitle');
    this.statNightType = document.getElementById('stat-night-type');
    this.statScore = document.getElementById('stat-score');
    this.statHighscore = document.getElementById('stat-highscore');
    this.statCorrect = document.getElementById('stat-correct-warnings');
    this.statWrong = document.getElementById('stat-wrong-warnings');
    this.statCaught = document.getElementById('stat-thieves-caught');
    this.statAliensCaught = document.getElementById('stat-aliens-caught');
    this.statGhostsBanished = document.getElementById('stat-ghosts-banished');
    this.statSpillsCleaned = document.getElementById('stat-spills-cleaned');
    this.statRepaired = document.getElementById('stat-repaired');
    this.statDamaged = document.getElementById('stat-damaged');
    this.statStolen = document.getElementById('stat-stolen');
    this.elRestorationBox = document.getElementById('restoration-box');
    this.elRestorationMeta = document.getElementById('restoration-meta');
    this.elRestorationList = document.getElementById('restoration-list');
    this.btnRestoreAll = document.getElementById('btn-restore-all');
    this.btnNextDay = document.getElementById('btn-next-day');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnSummaryMenu = document.getElementById('btn-summary-menu');

    // Durum
    this.selectedCharId = null;
    this.pendingSlotNum = null;
    this.pendingDeleteSlotNum = null;
    this.charCards = [];

    this.titleAnimId = null;
    this.registerAnimId = null;
    this.titleStars = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 41 + 17) % 316,
      y: (i * 19 + 7) % 86,
      phase: i * 0.7,
    }));

    this._buildCharacterCards();
    this._drawHudKitIcon();
    this._bindEvents();
  }

  _drawHudKitIcon() {
    if (!this.hudKitIcon || !this.sprites.props.toolbox) return;
    const ctx = this.hudKitIcon.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.hudKitIcon.width, this.hudKitIcon.height);
    ctx.drawImage(this.sprites.props.toolbox, 0, 0);
  }

  _buildCharacterCards() {
    this.elCharGrid.innerHTML = '';
    this.charCards = [];

    for (const ch of GUARD_CHARACTERS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-card';
      card.dataset.charId = ch.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', 'false');

      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 18;
      canvas.className = 'char-preview';

      const nameEl = document.createElement('span');
      nameEl.className = 'char-name';
      nameEl.textContent = ch.name;

      const traitEl = document.createElement('span');
      traitEl.className = 'char-trait';
      traitEl.textContent = ch.trait;

      card.append(canvas, nameEl, traitEl);

      card.addEventListener('click', () => {
        this.audio.playSelect();
        this.selectCharacter(ch.id);
      });

      this.elCharGrid.appendChild(card);
      this.charCards.push({
        id: ch.id,
        card,
        canvas,
        ctx: canvas.getContext('2d'),
      });
    }

    this._renderRegisterPreviews(0);
  }

  selectCharacter(charId) {
    this.selectedCharId = charId;
    for (const item of this.charCards) {
      const active = item.id === charId;
      item.card.classList.toggle('selected', active);
      item.card.setAttribute('aria-checked', active ? 'true' : 'false');
    }
    this._validateRegistration();
  }

  _validateRegistration() {
    const trimmed = this.inputName.value.trim();
    this.elNameCounter.textContent = `${this.inputName.value.length}/12`;
    const valid = trimmed.length >= 1 && trimmed.length <= 12 && Boolean(this.selectedCharId);
    this.btnPlayGame.disabled = !valid;
  }

  _bindEvents() {
    // Başlık -> Kayıtlar ekranı
    this.btnSlots.addEventListener('click', () => {
      this.audio.playClick();
      this.showSlots();
    });

    // Kayıtlar -> Ana menü
    this.btnSlotsBack.addEventListener('click', () => {
      this.audio.playClick();
      this.showTitle();
    });

    // Silme onay modalı
    this.btnConfirmCancel.addEventListener('click', () => {
      this.audio.playClick();
      this._closeDeleteConfirm();
    });

    this.btnConfirmYes.addEventListener('click', () => {
      this.audio.playClick();
      if (this.pendingDeleteSlotNum !== null) {
        deleteSlot(this.pendingDeleteSlotNum);
        this.pendingDeleteSlotNum = null;
      }
      this._closeDeleteConfirm();
      this._renderSlotsList();
    });

    // Kayıt ol ekranı
    this.inputName.addEventListener('input', () => {
      if (this.inputName.value.length > 12) {
        this.inputName.value = this.inputName.value.slice(0, 12);
      }
      this._validateRegistration();
    });

    this.inputName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !this.btnPlayGame.disabled) {
        this.btnPlayGame.click();
      }
    });

    this.btnBackTitle.addEventListener('click', () => {
      this.audio.playClick();
      this.showSlots();
    });

    this.btnPlayGame.addEventListener('click', () => {
      const name = this.inputName.value.trim().slice(0, 12);
      if (!name || !this.selectedCharId || !this.pendingSlotNum) return;

      // Güvenlik: Dolu slota asla üzerine yazma!
      const check = readSlot(this.pendingSlotNum);
      if (check.status !== 'empty') {
        this.showSlots();
        return;
      }

      this.audio.playSelect();
      const slotData = {
        version: SAVE_VERSION,
        name,
        characterId: this.selectedCharId,
        day: 1,
        score: 0,
        highScore: 0,
        lastPlayed: new Date().toISOString(),
        phase: 'DAY',
        phaseTimer: 0,
        security: 100,
        warningAllowance: 3,
        battery: 100,
        artifacts: [],
      };
      writeSlot(this.pendingSlotNum, slotData);
      this.callbacks.onStartSlot(this.pendingSlotNum, slotData, true);
    });

    // Pause menüsü butonları
    this.btnPauseResume.addEventListener('click', () => {
      this.callbacks.onResumeGame();
    });

    this.btnPauseAudio.addEventListener('click', () => {
      this.callbacks.onToggleAudioFromPause();
    });

    this.btnPauseSaveMenu.addEventListener('click', () => {
      this.callbacks.onSaveAndReturnMenu();
    });

    // Özel olay uyarı ekranı BAŞLA butonu
    if (this.btnEventStart) {
      this.btnEventStart.addEventListener('click', () => {
        this.audio.playSelect();
        if (this.callbacks.onEventConfirm) {
          this.callbacks.onEventConfirm();
        }
      });
    }

    // Gün sonu / Oyun sonu butonları
    if (this.btnRestoreAll) {
      this.btnRestoreAll.addEventListener('click', () => {
        if (this.callbacks.onRestoreAll) {
          this.callbacks.onRestoreAll();
        }
      });
    }

    this.btnNextDay.addEventListener('click', () => {
      this.audio.playClick();
      this.callbacks.onNextDay();
    });

    this.btnRetry.addEventListener('click', () => {
      this.audio.playClick();
      this.callbacks.onRetry();
    });

    this.btnSummaryMenu.addEventListener('click', () => {
      this.audio.playClick();
      this.callbacks.onReturnTitle();
    });
  }

  _hideAllOverlays() {
    this.elTitle.classList.remove('active');
    this.elSlots.classList.remove('active');
    this.elRegister.classList.remove('active');
    this.elPause.classList.remove('active');
    if (this.elEvent) this.elEvent.classList.remove('active');
    this.elSummary.classList.remove('active');
    this._closeDeleteConfirm();
    this._stopTitleAnim();
    this._stopRegisterAnim();
  }

  // =========================================================================
  // 1. BAŞLIK EKRANI
  // =========================================================================
  showTitle() {
    this._hideAllOverlays();
    this.elHud.classList.add('hidden');
    this.elTitle.classList.add('active');

    const slots = readAllSlots();
    const validSlots = slots.filter((s) => s.status === 'valid');
    const highScore = loadHighScore();
    this.elTitleHighscore.textContent = `EN YÜKSEK SKOR: ${highScore}`;

    if (validSlots.length > 0) {
      this.elProfileInfo.classList.remove('hidden');
      this.elProfileInfo.textContent = `KAYITLI OYUN: ${validSlots.length}/${SLOT_COUNT} SLOT DOLU`;
    } else {
      this.elProfileInfo.classList.add('hidden');
    }

    this._startTitleAnim();
  }

  _startTitleAnim() {
    this._stopTitleAnim();
    const draw = (now) => {
      this._renderTitleBackdrop(now / 1000);
      this.titleAnimId = requestAnimationFrame(draw);
    };
    this.titleAnimId = requestAnimationFrame(draw);
  }

  _stopTitleAnim() {
    if (this.titleAnimId !== null) {
      cancelAnimationFrame(this.titleAnimId);
      this.titleAnimId = null;
    }
  }

  /** Başlık ekranı için hafifçe hareket eden pixel art müze silueti */
  _renderTitleBackdrop(t) {
    const ctx = this.titleBgCtx;
    const W = 320;
    const H = 180;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, W, 42);
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(0, 42, W, 48);
    ctx.fillStyle = PALETTE.slate;
    ctx.fillRect(0, 90, W, 36);
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(0, 126, W, 24);

    // Ay
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(268, 16, 16, 16);
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(274, 14, 12, 12);

    // Yıldızlar
    for (const s of this.titleStars) {
      const blink = Math.sin(t * 2.4 + s.phase) > 0.25;
      ctx.fillStyle = blink ? PALETTE.gold : PALETTE.cyan;
      ctx.fillRect(s.x, s.y, 1, 1);
    }

    // Bulutlar
    ctx.fillStyle = PALETTE.slate;
    const c1 = Math.floor((t * 6) % (W + 60)) - 50;
    const c2 = Math.floor((t * 4 + 170) % (W + 60)) - 50;
    ctx.fillRect(c1, 28, 34, 6);
    ctx.fillRect(c1 + 6, 24, 20, 4);
    ctx.fillRect(c2, 46, 28, 5);
    ctx.fillRect(c2 + 4, 42, 16, 4);

    // Müze silueti
    const sway = Math.round(Math.sin(t * 0.9) * 2);
    const baseY = 148;
    const mx = 52 + sway;

    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(mx, baseY - 38, 216, 40);
    ctx.fillRect(mx + 48, baseY - 56, 120, 58);
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(mx + 46 + i * 4, baseY - 56 - i, 124 - i * 8, 2);
    }
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(mx + 86, baseY - 78, 44, 14);
    ctx.fillRect(mx + 96, baseY - 84, 24, 6);
    ctx.fillStyle = PALETTE.goldDark;
    ctx.fillRect(mx + 107, baseY - 90, 2, 6);

    ctx.fillStyle = PALETTE.slate;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(mx + 58 + i * 19, baseY - 46, 6, 42);
    }

    const glow = Math.sin(t * 2) > 0 ? PALETTE.gold : PALETTE.goldDark;
    ctx.fillStyle = glow;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(mx + 10 + i * 12, baseY - 28, 7, 14);
      ctx.fillRect(mx + 178 + i * 12, baseY - 28, 7, 14);
    }
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(mx + 99, baseY - 24, 18, 24);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(mx + 102, baseY - 21, 12, 21);

    const flagWave = Math.round(Math.sin(t * 4) * 1.5);
    ctx.fillStyle = PALETTE.crimson;
    ctx.fillRect(mx + 50, baseY - 44, 6, 16);
    ctx.fillRect(mx + 50 + flagWave, baseY - 30, 6, 4);
    ctx.fillRect(mx + 160, baseY - 44, 6, 16);
    ctx.fillRect(mx + 160 + flagWave, baseY - 30, 6, 4);

    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(0, baseY, W, H - baseY);
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.fillRect(mx + 40, baseY, 136, 4);
    ctx.fillRect(mx + 32, baseY + 4, 152, 4);

    const guardX = Math.round(160 + Math.sin(t * 0.65) * 95);
    const guardDir = Math.cos(t * 0.65) >= 0 ? 'right' : 'left';
    const frame = Math.floor(t * 6) % 2 + 1;
    const spr = this.sprites.getGuardSprite('ali', guardDir, frame);

    ctx.save();
    ctx.fillStyle = 'rgba(245, 210, 107, 0.22)';
    ctx.beginPath();
    ctx.moveTo(guardX, baseY + 8);
    if (guardDir === 'right') {
      ctx.lineTo(guardX + 44, baseY - 4);
      ctx.lineTo(guardX + 44, baseY + 20);
    } else {
      ctx.lineTo(guardX - 44, baseY - 4);
      ctx.lineTo(guardX - 44, baseY + 20);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.drawImage(spr, guardX - 8, baseY - 2);
  }

  // =========================================================================
  // 1B. KAYIT SLOTLARI EKRANI (SABİT 5 SLOT)
  // =========================================================================
  showSlots() {
    this._hideAllOverlays();
    this.elHud.classList.add('hidden');
    this.elSlots.classList.add('active');
    this._renderSlotsList();
  }

  _openDeleteConfirm(slotNum, label) {
    this.pendingDeleteSlotNum = slotNum;
    this.elConfirmText.textContent = label
      ? `"${label}" (Slot ${slotNum}) silinecek, emin misin?`
      : `Bu kayıt (Slot ${slotNum}) silinecek, emin misin?`;
    this.elConfirmModal.classList.remove('hidden');
  }

  _closeDeleteConfirm() {
    this.pendingDeleteSlotNum = null;
    this.elConfirmModal.classList.add('hidden');
  }

  _renderSlotsList() {
    const slots = readAllSlots();
    this.elSlotsGrid.innerHTML = '';

    const hasEmptySlot = slots.some((s) => s.status === 'empty');
    this.elSlotsFullBanner.classList.toggle('hidden', hasEmptySlot);

    for (const slot of slots) {
      const card = document.createElement('div');
      card.className = `slot-card ${slot.status === 'valid' ? 'filled' : slot.status}`;
      card.dataset.slot = String(slot.slotNum);

      if (slot.status === 'valid') {
        const d = slot.data;
        const main = document.createElement('button');
        main.type = 'button';
        main.className = 'slot-main-btn';
        main.setAttribute('aria-label', `Slot ${slot.slotNum}: ${d.name}, Gün ${d.day}, Skor ${d.score} — Devam Et`);

        const avatar = document.createElement('canvas');
        avatar.width = 16;
        avatar.height = 18;
        avatar.className = 'slot-avatar';
        avatar.setAttribute('aria-hidden', 'true');
        const actx = avatar.getContext('2d');
        actx.imageSmoothingEnabled = false;
        actx.drawImage(this.sprites.getGuardIdleFrame(d.characterId, 0), 0, 0);

        const info = document.createElement('div');
        info.className = 'slot-info';

        const tag = document.createElement('span');
        tag.className = 'slot-tag';
        const phaseTxt = d.phase === 'NIGHT' ? 'GECE' : 'GÜNDÜZ';
        tag.textContent = `SLOT ${slot.slotNum} • ${phaseTxt}`;

        const nameEl = document.createElement('span');
        nameEl.className = 'slot-name';
        nameEl.textContent = d.name.toUpperCase();

        const metaEl = document.createElement('span');
        metaEl.className = 'slot-meta';
        metaEl.textContent = `Gün ${d.day} • Skor: ${d.score}`;

        const dateEl = document.createElement('span');
        dateEl.className = 'slot-date';
        dateEl.textContent = formatDateShort(d.lastPlayed);

        info.append(tag, nameEl, metaEl, dateEl);
        main.append(avatar, info);

        const actions = document.createElement('div');
        actions.className = 'slot-actions';

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'pixel-btn danger mini';
        btnDel.textContent = 'SİL';
        btnDel.setAttribute('aria-label', `Slot ${slot.slotNum} kaydını sil`);
        btnDel.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio.playClick();
          this._openDeleteConfirm(slot.slotNum, d.name);
        });

        actions.append(btnDel);
        card.append(main, actions);

        // Karta / slot butonuna tıklayınca o slotu yükle ve kaldığı yerden devam et
        main.addEventListener('click', () => {
          this.audio.playSelect();
          this.callbacks.onStartSlot(slot.slotNum, d, false);
        });
      } else if (slot.status === 'corrupt') {
        const info = document.createElement('div');
        info.className = 'slot-info';

        const tag = document.createElement('span');
        tag.className = 'slot-tag';
        tag.textContent = `SLOT ${slot.slotNum}`;

        const err = document.createElement('span');
        err.className = 'slot-corrupt-label';
        err.textContent = 'BOZUK KAYIT (sil)';

        info.append(tag, err);

        const actions = document.createElement('div');
        actions.className = 'slot-actions';

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'pixel-btn danger mini';
        btnDel.textContent = 'SİL';
        btnDel.addEventListener('click', () => {
          this.audio.playClick();
          this._openDeleteConfirm(slot.slotNum, 'BOZUK KAYIT');
        });

        actions.append(btnDel);
        card.append(info, actions);
      } else {
        // BOŞ SLOT
        const info = document.createElement('div');
        info.className = 'slot-info';

        const tag = document.createElement('span');
        tag.className = 'slot-tag';
        tag.textContent = `SLOT ${slot.slotNum}`;

        const emptyLbl = document.createElement('span');
        emptyLbl.className = 'slot-meta';
        emptyLbl.textContent = 'BOŞ SLOT';

        info.append(tag, emptyLbl);

        const actions = document.createElement('div');
        actions.className = 'slot-actions';

        const btnNew = document.createElement('button');
        btnNew.type = 'button';
        btnNew.className = 'pixel-btn success mini';
        btnNew.textContent = '+ YENİ OYUN';
        btnNew.addEventListener('click', () => {
          this.audio.playClick();
          this.showRegister(slot.slotNum);
        });

        actions.append(btnNew);
        card.append(info, actions);
      }

      this.elSlotsGrid.appendChild(card);
    }
  }

  // =========================================================================
  // 2. KAYIT OL EKRANI (BELİRLİ BOŞ SLOT İÇİN)
  // =========================================================================
  showRegister(targetSlotNum) {
    // Dolu slota asla kayıt ekranı açma
    const slot = readSlot(targetSlotNum);
    if (!targetSlotNum || slot.status !== 'empty') {
      this.showSlots();
      return;
    }

    this._hideAllOverlays();
    this.elHud.classList.add('hidden');
    this.elRegister.classList.add('active');

    this.pendingSlotNum = targetSlotNum;
    this.elRegisterTitle.textContent = `GÖREVLİ KAYDI — SLOT ${targetSlotNum}`;

    this.inputName.value = '';
    this.selectedCharId = null;
    for (const item of this.charCards) {
      item.card.classList.remove('selected');
      item.card.setAttribute('aria-checked', 'false');
    }
    this._validateRegistration();
    this._startRegisterAnim();
    setTimeout(() => this.inputName.focus(), 60);
  }

  _startRegisterAnim() {
    this._stopRegisterAnim();
    const tick = (now) => {
      this._renderRegisterPreviews(now / 1000);
      this.registerAnimId = requestAnimationFrame(tick);
    };
    this.registerAnimId = requestAnimationFrame(tick);
  }

  _stopRegisterAnim() {
    if (this.registerAnimId !== null) {
      cancelAnimationFrame(this.registerAnimId);
      this.registerAnimId = null;
    }
  }

  _renderRegisterPreviews(t) {
    for (const item of this.charCards) {
      const ctx = item.ctx;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, item.canvas.width, item.canvas.height);

      let frameIdx = 0;
      if (item.id === this.selectedCharId) {
        const cycle = t % 3.2;
        if (cycle > 2.85 && cycle < 3.05) frameIdx = 2;
        else if (Math.sin(t * 4.2) > 0) frameIdx = 1;
        else frameIdx = 0;
      }

      const spr = this.sprites.getGuardIdleFrame(item.id, frameIdx);
      ctx.drawImage(spr, 0, 0);
    }
  }

  // =========================================================================
  // 3. OYUN EKRANI, PAUSE MENÜSÜ & HUD
  // =========================================================================
  showGame() {
    this._hideAllOverlays();
    this.elHud.classList.remove('hidden');
  }

  showPause(slotNum, playerName, isMuted) {
    this.elPause.classList.add('active');
    this.elPauseSlotInfo.textContent = slotNum
      ? `SLOT ${slotNum} • ${(playerName || 'GÖREVLİ').toUpperCase()}`
      : '';
    this.updatePauseAudioLabel(isMuted);
  }

  hidePause() {
    this.elPause.classList.remove('active');
  }

  /** Özel Olay Ekranı: Okul Gezisi Günü, Uzaylı Alarmı veya Hayalet Gecesi */
  showEventAlert(eventType) {
    if (!this.elEvent) return;
    this.elEvent.classList.add('active');
    this.elEventPanel.classList.remove('theme-school', 'theme-alien', 'theme-ghost');

    const ctx = this.elEventArtCanvas ? this.elEventArtCanvas.getContext('2d') : null;
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, this.elEventArtCanvas.width, this.elEventArtCanvas.height);
    }

    if (eventType === 'school_trip') {
      this.elEventPanel.classList.add('theme-school');
      this.elEventTitle.textContent = 'OKUL GEZİSİ GÜNÜ!';
      this.elEventDesc.textContent =
        'Bugün çocuklar geliyor: daha hareketli, daha dikkatsiz! Yüksek puan ve ekstra Tamir Kiti kazanabilirsin.';
      if (ctx) {
        // Sarı otobüs + 3 öğrenci çocuk sprite'ı çiz
        ctx.fillStyle = PALETTE.navy;
        ctx.fillRect(0, 0, 96, 22);
        ctx.fillStyle = PALETTE.stoneDark;
        ctx.fillRect(0, 22, 96, 10);
        const bus = this.sprites.props.schoolBus;
        ctx.drawImage(bus, 8, 9);
        ctx.drawImage(this.sprites.getVisitorSprite('schoolkid_0', 'down', 1, null), 48, 11, 13, 15);
        ctx.drawImage(this.sprites.getVisitorSprite('schoolkid_1', 'down', 2, 'drink'), 63, 11, 13, 15);
        ctx.drawImage(this.sprites.getVisitorSprite('schoolkid_2', 'down', 1, 'food'), 78, 11, 13, 15);
      }
    } else if (eventType === 'alien_night') {
      this.elEventPanel.classList.add('theme-alien');
      this.elEventTitle.textContent = 'UZAYLI ALARMI!';
      this.elEventDesc.textContent =
        'Uzaylılar ışınlanarak geliyor ve UFO ışınıyla eser çalıyor! Fener ışığı onları yavaşlatır — ışığa alıp [E] ile yakala!';
      if (ctx) {
        ctx.fillStyle = PALETTE.indigo;
        ctx.fillRect(0, 0, 96, 32);
        ctx.fillStyle = PALETTE.lime;
        ctx.fillRect(10, 4, 1, 1);
        ctx.fillRect(82, 6, 1, 1);
        ctx.fillRect(22, 12, 1, 1);
        // UFO + yeşil ışın + pixel uzaylı çiz
        ctx.fillStyle = 'rgba(122, 209, 123, 0.25)';
        ctx.beginPath();
        ctx.moveTo(42, 12);
        ctx.lineTo(54, 12);
        ctx.lineTo(66, 32);
        ctx.lineTo(30, 32);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(this.sprites.props.ufo, 35, 2);
        ctx.drawImage(this.sprites.getAlienSprite(0, false), 14, 12);
        ctx.drawImage(this.sprites.getAlienSprite(1, true), 66, 12);
      }
    } else if (eventType === 'ghost_night') {
      this.elEventPanel.classList.add('theme-ghost');
      this.elEventTitle.textContent = 'HAYALET GECESİ!';
      this.elEventDesc.textContent =
        'Eserlerden hayaletler çıkıyor! Kaç ve özel fenerle (Q/Tab) eserlerine geri sok!';
      if (ctx) {
        ctx.fillStyle = '#0d132b';
        ctx.fillRect(0, 0, 96, 32);
        // Soluk sis şeritleri + eser + 2 hayalet sprite'ı
        ctx.fillStyle = 'rgba(181, 214, 224, 0.18)';
        ctx.fillRect(6, 24, 28, 3);
        ctx.fillRect(58, 22, 30, 3);
        ctx.fillStyle = 'rgba(91, 179, 209, 0.28)';
        ctx.beginPath();
        ctx.arc(48, 17, 13, 0, Math.PI * 2);
        ctx.fill();
        if (this.sprites.artifacts.vase) {
          ctx.drawImage(this.sprites.artifacts.vase, 40, 10);
        }
        ctx.drawImage(this.sprites.getGhostSprite(0, false), 16, 8);
        ctx.drawImage(this.sprites.getGhostSprite(1, true), 64, 7);
      }
    }
  }

  hideEventAlert() {
    if (this.elEvent) this.elEvent.classList.remove('active');
  }

  updatePauseAudioLabel(isMuted) {
    this.btnPauseAudio.textContent = isMuted
      ? 'AYARLAR • SES: KAPALI 🔇'
      : 'AYARLAR • SES: AÇIK 🔊';
  }

  updateHud(data) {
    this.hudDay.textContent = `GÜN ${data.day}`;
    this.hudClock.textContent = data.clock;
    this.hudClock.classList.remove('phase-day', 'phase-sunset', 'phase-night');
    if (data.phase === 'DAY') this.hudClock.classList.add('phase-day');
    else if (data.phase === 'SUNSET') this.hudClock.classList.add('phase-sunset');
    else this.hudClock.classList.add('phase-night');

    this.hudScore.textContent = `SKOR: ${data.score}`;

    this.hudSecurityFill.style.width = `${data.security}%`;
    this.hudSecurityText.textContent = `${data.security}%`;
    this.hudSecurityFill.classList.remove('warn', 'danger');
    if (data.security <= 30) this.hudSecurityFill.classList.add('danger');
    else if (data.security <= 60) this.hudSecurityFill.classList.add('warn');

    if (data.warningAllowance > 0) {
      this.hudWarnings.textContent = `UYARI: ${'❤'.repeat(data.warningAllowance)}`;
    } else {
      this.hudWarnings.textContent = 'UYARI: 0!';
    }

    if (this.hudKits && typeof data.repairKits === 'number') {
      const maxK = data.maxRepairKits || CONFIG.KITS.MAX;
      this.hudKits.textContent = `${data.repairKits}/${maxK}`;
      if (this.hudKitsWrap) {
        this.hudKitsWrap.classList.toggle('empty', data.repairKits <= 0);
      }
    }

    const isNight = data.phase === 'NIGHT';
    this.hudBatteryWrap.classList.toggle('hidden', !isNight);
    if (isNight) {
      this.hudBatteryFill.style.width = `${data.battery}%`;
      this.hudBatteryFill.classList.toggle('danger', data.battery <= 20);
    }

    if (this.hudSpiritWrap) {
      this.hudSpiritWrap.classList.toggle('hidden', !isNight);
      if (isNight) {
        const isSpirit = data.flashlightMode === 'spirit';
        const overheated = Boolean(data.spiritOverheated);
        const maxE = data.spiritMaxEnergy || CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY;
        const pct = Math.max(0, Math.min(100, Math.round(((data.spiritEnergy ?? maxE) / maxE) * 100)));
        this.hudSpiritWrap.classList.toggle('active-spirit', isSpirit && !overheated);
        this.hudSpiritWrap.classList.toggle('overheated', overheated);
        if (this.hudLightMode) {
          this.hudLightMode.textContent = overheated
            ? '🔥 ISINDI'
            : (isSpirit ? '👻 RUH [Q]' : '🔦 NORM [Q]');
        }
        if (this.hudSpiritFill) {
          this.hudSpiritFill.style.width = `${pct}%`;
          this.hudSpiritFill.classList.toggle('overheated', overheated);
        }
      }
    }

    if (this.btnTouchSwitch) {
      this.btnTouchSwitch.classList.toggle('hidden', !isNight);
      if (isNight) {
        const isSpirit = data.flashlightMode === 'spirit';
        this.btnTouchSwitch.classList.toggle('active', isSpirit);
        this.btnTouchSwitch.innerHTML = isSpirit ? 'NORM<br><span>(Q)</span>' : 'RUH<br><span>(Q)</span>';
      }
    }

    if (this.btnTouchAction) {
      if (data.nearDropped) {
        this.btnTouchAction.innerHTML = 'AL<br><span>(E)</span>';
      } else if (isNight) {
        this.btnTouchAction.innerHTML = data.nearRepair
          ? 'TAMİR<br><span>BASILI</span>'
          : 'YAKALA<br><span>(E)</span>';
      } else if (data.nearSpill) {
        this.btnTouchAction.innerHTML = 'TEMİZLE<br><span>BASILI</span>';
      } else if (data.nearRepair) {
        this.btnTouchAction.innerHTML = 'TAMİR<br><span>BASILI</span>';
      } else {
        this.btnTouchAction.innerHTML = 'UYAR<br><span>(E)</span>';
      }
    }
    if (this.btnTouchLight) {
      this.btnTouchLight.classList.toggle('hidden', !isNight);
    }

    if (data.hint) {
      this.hudHint.textContent = data.hint;
      this.hudHint.classList.remove('hidden');
    } else {
      this.hudHint.classList.add('hidden');
    }
  }

  // =========================================================================
  // 4. GÜN SONU / OYUN SONU EKRANI & RESTORASYON BONUSU
  // =========================================================================
  showSummary({
    isGameOver,
    day,
    score,
    stats,
    reason,
    activeSlotNum = null,
    artifacts = [],
    restorationsUsed = 0,
  }) {
    this._hideAllOverlays();
    this.elHud.classList.add('hidden');
    this.elSummary.classList.add('active');

    const highScore = saveHighScore(score, activeSlotNum);

    if (isGameOver) {
      this.summaryTitle.textContent = 'OYUN BİTTİ!';
      this.summarySubtitle.textContent = reason || 'Müze güvenliği kritik seviyeye düştü.';
      this.btnNextDay.classList.add('hidden');
      this.btnRetry.classList.remove('hidden');
      if (this.elRestorationBox) this.elRestorationBox.classList.add('hidden');
    } else {
      this.summaryTitle.textContent = stats.schoolTripCompleted
        ? `GÜN ${day} — OKUL GEZİSİ TAMAMLANDI!`
        : `GÜN ${day} TAMAMLANDI!`;
      if (stats.schoolTripCompleted) {
        this.summarySubtitle.textContent = stats.schoolTripBonusKit
          ? `Tebrikler! +${CONFIG.SCHOOL_TRIP.COMPLETION_SCORE_BONUS} Okul Gezisi bonusu ve +1 ekstra Tamir Kiti kazandın!`
          : `Okul Gezisi tamamlandı! +${CONFIG.SCHOOL_TRIP.COMPLETION_SCORE_BONUS} bonus puan kazandın!`;
      } else if (stats.ghostNightAllBanished) {
        this.summarySubtitle.textContent =
          `Tüm hayaletler eserlere geri sokuldu! +${CONFIG.GHOST_NIGHT.ALL_BANISHED_SCORE_BONUS} bonus puan ve ekstra +1 Tamir Kiti!`;
      } else {
        this.summarySubtitle.textContent =
          stats.stolenArtifacts === 0 && stats.damagedArtifacts === 0
            ? 'Kusursuz nöbet! +1 Tamir Kiti kazandın.'
            : 'Nöbet tamamlandı (+1 Tamir Kiti). Aşağıdan toplu restorasyon yapabilirsin!';
      }
      this.btnNextDay.classList.remove('hidden');
      this.btnRetry.classList.add('hidden');
      this.updateRestorationView({ score, artifacts, restorationsUsed });
    }

    if (this.statNightType) {
      const nt = stats.nightEventType || CONFIG.NIGHT_EVENTS.TYPES.NORMAL;
      this.statNightType.textContent =
        nt === CONFIG.NIGHT_EVENTS.TYPES.GHOST
          ? 'Hayalet Gecesi'
          : nt === CONFIG.NIGHT_EVENTS.TYPES.ALIEN
            ? 'Uzaylı Gecesi'
            : 'Normal Gece';
    }
    this.statScore.textContent = String(score);
    this.statHighscore.textContent = String(highScore);
    this.statCorrect.textContent = String(stats.correctWarnings);
    this.statWrong.textContent = String(stats.wrongWarnings);
    this.statCaught.textContent = String(stats.thievesCaught);
    if (this.statAliensCaught) {
      this.statAliensCaught.textContent = String(stats.aliensCaught || 0);
    }
    if (this.statGhostsBanished) {
      this.statGhostsBanished.textContent = String(stats.ghostsBanished || 0);
    }
    if (this.statSpillsCleaned) {
      this.statSpillsCleaned.textContent = String(stats.spillsCleaned || 0);
    }
    if (this.statRepaired) {
      this.statRepaired.textContent = String(stats.artifactsRepaired || 0);
    }
    this.statDamaged.textContent = String(stats.damagedArtifacts);
    this.statStolen.textContent = String(stats.stolenArtifacts);
  }

  /** Gün sonu Restorasyon panelini (eser dayanıklılık çubukları, puan, buton durumu) günceller */
  updateRestorationView({ score, artifacts = [], restorationsUsed = 0 }) {
    if (!this.elRestorationBox) return;
    this.elRestorationBox.classList.remove('hidden');

    const maxUses = CONFIG.RESTORATION.MAX_PER_DAY;
    const remaining = Math.max(0, maxUses - restorationsUsed);
    const cost = CONFIG.RESTORATION.COST_SCORE;
    const healAmt = CONFIG.RESTORATION.HEAL_AMOUNT;

    this.statScore.textContent = String(score);
    this.elRestorationMeta.textContent = `SKOR: ${score} • HAK: ${remaining}/${maxUses}`;

    this.elRestorationList.innerHTML = '';
    let hasHealable = false;

    for (const art of artifacts) {
      const item = document.createElement('div');
      item.className = 'restore-item';

      const head = document.createElement('div');
      head.className = 'restore-item-head';

      const nameEl = document.createElement('span');
      nameEl.textContent = art.name;

      const valEl = document.createElement('span');
      const isStolen = art.state === 'stolen';
      const dur = isStolen ? 0 : Math.round(art.durability);
      if (isStolen) {
        valEl.className = 'val-stolen';
        valEl.textContent = 'ÇALINDI';
      } else {
        valEl.textContent = `${dur}%`;
        if (dur < 100) hasHealable = true;
      }

      head.append(nameEl, valEl);

      const bar = document.createElement('div');
      bar.className = 'restore-bar';
      const fill = document.createElement('div');
      fill.className = 'restore-bar-fill';
      fill.style.width = `${dur}%`;
      if (dur < CONFIG.ARTIFACT.CRACK_HEAVY_BELOW) fill.classList.add('danger');
      else if (dur < CONFIG.ARTIFACT.CRACK_LIGHT_BELOW) fill.classList.add('warn');
      bar.appendChild(fill);

      item.append(head, bar);
      this.elRestorationList.appendChild(item);
    }

    if (this.btnRestoreAll) {
      this.btnRestoreAll.textContent = `RESTORE ET (-${cost} SKOR → +${healAmt}%)`;
      this.btnRestoreAll.disabled = remaining <= 0 || score < cost || !hasHealable;
    }
  }
}
