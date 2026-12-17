/**
 * js/main.js
 * Uygulama giriş noktası:
 * - Eski kayıt migration + sabit 5 kayıt slotu (activeSlotNum takibi)
 * - ESC / P / || butonu / sekme değişimi (visibilitychange) ile tam duraklatma
 * - 320x180 kesin tam sayı katlı (1x, 2x, 3x, 4x...) ölçekleme
 * - document.fonts.ready sonrası başlatma
 * - Klavye, fare ve mobil dokunmatik joystick + basılı tutma destekli aksiyon butonu
 */

import { AudioManager } from './audio.js';
import { SpriteBank } from './sprites.js';
import { CONFIG } from './config.js';
import { Game, VIEW_W, VIEW_H } from './game.js';
import {
  ScreenManager,
  migrateLegacySaves,
  readSlot,
  writeSlot,
} from './screens.js';

const stageWrapper = document.getElementById('stage-wrapper');
const gameCanvas = document.getElementById('game-canvas');
const speechOverlay = document.getElementById('speech-overlay');
const touchControls = document.getElementById('touch-controls');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnTouchAction = document.getElementById('btn-touch-action');
const btnTouchLight = document.getElementById('btn-touch-light');
const btnTouchSwitch = document.getElementById('btn-touch-switch');
const btnMuteTitle = document.getElementById('btn-mute-title');
const btnMuteHud = document.getElementById('btn-mute-hud');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnPauseHud = document.getElementById('btn-pause-hud');

// Açılışta eski formatlı kayıtları veri kaybı olmadan 5 slota taşı
migrateLegacySaves();

const audio = new AudioManager();
const sprites = new SpriteBank();

// Aktif kayıt slotu numarası (1..5) yalnızca bellekte tutulur; tüm kayıtlar bu slota yazılır
let activeSlotNum = null;
let touchManualOverride = null;

/**
 * 320x180 dahili çözünürlüğü pencereye sığan en büyük TAM SAYI katıyla (1x, 2x, 3x, 4x...) büyütür.
 * Kesirli ölçek asla kullanılmaz; kalan alan siyah bırakılır.
 */
function resizeStage() {
  const vw = Math.max(VIEW_W, window.innerWidth);
  const vh = Math.max(VIEW_H, window.innerHeight);

  const scaleX = Math.floor(vw / VIEW_W);
  const scaleY = Math.floor(vh / VIEW_H);
  const intScale = Math.max(1, Math.min(scaleX, scaleY));

  stageWrapper.style.width = `${VIEW_W * intScale}px`;
  stageWrapper.style.height = `${VIEW_H * intScale}px`;
}

function isTouchDevice() {
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function updateTouchControlsVisibility(inGame) {
  if (!inGame) {
    touchControls.classList.add('hidden');
    return;
  }
  const shouldShow = touchManualOverride !== null ? touchManualOverride : isTouchDevice();
  touchControls.classList.toggle('hidden', !shouldShow);
}

function updateMuteButtons() {
  const icon = audio.muted ? '🔇' : '🔊';
  btnMuteTitle.textContent = icon;
  btnMuteHud.textContent = icon;
  if (screens) screens.updatePauseAudioLabel(audio.muted);
}

/** Aktif slota mevcut oyun durumunu kaydeder (başka slota asla dokunmaz) */
function saveCurrentGameToActiveSlot(overrides = {}) {
  if (!activeSlotNum) return;
  const existing = readSlot(activeSlotNum);
  const prevHigh = existing.status === 'valid' && existing.data ? (existing.data.highScore || 0) : 0;
  const snapshot = {
    ...game.exportSaveState(prevHigh),
    ...overrides,
  };
  writeSlot(activeSlotNum, snapshot);
}

function openPauseMenu() {
  if (!game.running || game.paused || game.awaitingEventConfirm) return;
  game.pause();
  updateTouchControlsVisibility(false);
  screens.showPause(activeSlotNum, game.player.name, audio.muted);
}

function closePauseMenuAndResume() {
  if (!game.running || !game.paused || game.awaitingEventConfirm) return;
  screens.hidePause();
  updateTouchControlsVisibility(true);
  game.resume();
}

function togglePause() {
  if (!game.running || game.awaitingEventConfirm) return;
  if (game.paused) closePauseMenuAndResume();
  else openPauseMenu();
}

// Ekran Yöneticisi ve Oyun Motoru bağlantısı
let screens;
const game = new Game({
  canvas: gameCanvas,
  speechOverlay,
  sprites,
  audio,
  onHudUpdate: (data) => {
    screens.updateHud(data);
  },
  onEventAlert: (eventType) => {
    updateTouchControlsVisibility(false);
    // Son okul gezisi / uzaylı gecesi gününü hemen aktif slota işle
    saveCurrentGameToActiveSlot();
    screens.showEventAlert(eventType);
  },
  onDayEnd: (result) => {
    updateTouchControlsVisibility(false);
    // Gün sonunda otomatik kayıt: yalnızca aktif slota sonraki gün + mevcut eser dayanıklılıkları + kitleri kaydet
    saveCurrentGameToActiveSlot({
      day: result.day + 1,
      score: result.score,
      phase: 'DAY',
      phaseTimer: 0,
      security: result.security,
      warningAllowance: 3,
      battery: 100,
      repairKits: result.repairKits,
    });
    screens.showSummary({
      isGameOver: false,
      day: result.day,
      score: result.score,
      stats: result.stats,
      activeSlotNum,
      artifacts: result.artifacts,
      restorationsUsed: 0,
    });
  },
  onGameOver: (result) => {
    updateTouchControlsVisibility(false);
    saveCurrentGameToActiveSlot({
      day: result.day,
      score: result.score,
      phase: 'DAY',
      phaseTimer: 0,
      security: 100,
      repairKits: CONFIG.KITS.STARTING,
      artifacts: [],
    });
    screens.showSummary({
      isGameOver: true,
      day: result.day,
      score: result.score,
      stats: result.stats,
      reason: result.reason,
      activeSlotNum,
    });
  },
});

screens = new ScreenManager({
  sprites,
  audio,
  callbacks: {
    onStartSlot: (slotNum, slotData, isNew) => {
      activeSlotNum = slotNum;
      screens.showGame();
      updateTouchControlsVisibility(true);
      if (isNew) {
        game.loadFromSlotData({
          ...slotData,
          day: 1,
          score: 0,
          phase: 'DAY',
          phaseTimer: 0,
          repairKits: CONFIG.KITS.STARTING,
          artifacts: [],
        });
      } else {
        game.loadFromSlotData(slotData);
      }
      saveCurrentGameToActiveSlot();
    },
    onResumeGame: () => {
      closePauseMenuAndResume();
    },
    onToggleAudioFromPause: () => {
      audio.toggleMute();
      updateMuteButtons();
    },
    onSaveAndReturnMenu: () => {
      saveCurrentGameToActiveSlot();
      game.stop();
      updateTouchControlsVisibility(false);
      screens.showTitle();
    },
    onEventConfirm: () => {
      screens.hideEventAlert();
      updateTouchControlsVisibility(true);
      game.confirmEventStart();
      saveCurrentGameToActiveSlot();
    },
    onRestoreAll: () => {
      const res = game.applyRestoration();
      if (!res.ok) return;
      screens.updateRestorationView({
        score: res.score,
        artifacts: res.artifacts,
        restorationsUsed: res.restorationsUsed,
      });
      // Restorasyon sonrası güncel dayanıklılık ve skoru aktif slota hemen kaydet
      saveCurrentGameToActiveSlot({
        day: game.day + 1,
        score: res.score,
        phase: 'DAY',
        phaseTimer: 0,
        security: res.security,
        warningAllowance: 3,
        battery: 100,
      });
    },
    onNextDay: () => {
      const nextDay = game.day + 1;
      screens.showGame();
      updateTouchControlsVisibility(true);
      game.startDay(nextDay, false);
      saveCurrentGameToActiveSlot();
    },
    onRetry: () => {
      const slot = activeSlotNum ? readSlot(activeSlotNum) : null;
      const baseData = slot && slot.status === 'valid' && slot.data
        ? slot.data
        : { name: game.player.name, characterId: game.player.charId, highScore: game.score };
      screens.showGame();
      updateTouchControlsVisibility(true);
      game.loadFromSlotData({
        ...baseData,
        day: 1,
        score: 0,
        security: 100,
        warningAllowance: 3,
        repairKits: CONFIG.KITS.STARTING,
        warnStreak: 0,
        phase: 'DAY',
        phaseTimer: 0,
        battery: 100,
        artifacts: [],
      });
      saveCurrentGameToActiveSlot();
    },
    onReturnTitle: () => {
      game.stop();
      updateTouchControlsVisibility(false);
      screens.showTitle();
    },
  },
});

// =========================================================================
// SES, DOKUNMATİK VE PAUSE BUTONLARI
// =========================================================================
const handleMuteClick = () => {
  audio.toggleMute();
  updateMuteButtons();
};
btnMuteTitle.addEventListener('click', handleMuteClick);
btnMuteHud.addEventListener('click', handleMuteClick);

btnTouchToggle.addEventListener('click', () => {
  audio.playClick();
  const currentlyVisible = !touchControls.classList.contains('hidden');
  touchManualOverride = !currentlyVisible;
  updateTouchControlsVisibility(game.running && !game.paused);
});

btnPauseHud.addEventListener('click', () => {
  togglePause();
});

// Sekme arka plana geçince oyunu otomatik duraklat
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.running && !game.paused) {
    openPauseMenu();
  }
});

// =========================================================================
// KLAVYE VE FARE KONTROLLERİ
// =========================================================================
window.addEventListener('keydown', (e) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    return;
  }

  // ESC veya P tuşu ile duraklat / devam ettir
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && game.running) {
    e.preventDefault();
    togglePause();
    return;
  }

  if (!game.running || game.paused) return;
  audio.unlock();

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }
  game.setKey(e.code, true);
});

window.addEventListener('keyup', (e) => {
  game.setKey(e.code, false);
});

window.addEventListener('blur', () => {
  game.keys.clear();
  game.setActionHeld(false);
  game.setJoystick(0, 0);
});

// Fare ile fener yönlendirme ve tıklama/basılı tutma ile uyar/temizle/yakala
gameCanvas.addEventListener('mousemove', (e) => {
  if (!game.running || game.paused) return;
  const rect = gameCanvas.getBoundingClientRect();
  const cx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  const cy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  game.setMouseCanvasPos(cx, cy);
});

gameCanvas.addEventListener('mousedown', (e) => {
  if (!game.running || game.paused || e.button !== 0) return;
  audio.unlock();
  const rect = gameCanvas.getBoundingClientRect();
  const cx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  const cy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  game.setMouseCanvasPos(cx, cy);
  game.setActionHeld(true);
  game.triggerAction();
});

window.addEventListener('mouseup', () => {
  if (!game.keys.has('KeyE') && !game.keys.has('Space')) {
    game.setActionHeld(false);
  }
});

// =========================================================================
// SANAL DOKUNMATİK JOYSTICK VE BASILI TUTMA DESTEKLİ AKSİYON BUTONLARI
// =========================================================================
let joyPointerId = null;
const MAX_JOY_DIST = 30;

function updateJoystickFromPoint(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let dx = clientX - centerX;
  let dy = clientY - centerY;
  const dist = Math.hypot(dx, dy);

  if (dist > MAX_JOY_DIST) {
    dx = (dx / dist) * MAX_JOY_DIST;
    dy = (dy / dist) * MAX_JOY_DIST;
  }

  joystickKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
  game.setJoystick(dx / MAX_JOY_DIST, dy / MAX_JOY_DIST);
}

function resetJoystick() {
  joyPointerId = null;
  joystickKnob.style.transform = 'translate(0px, 0px)';
  game.setJoystick(0, 0);
}

joystickZone.addEventListener('pointerdown', (e) => {
  if (game.paused) return;
  e.preventDefault();
  audio.unlock();
  joyPointerId = e.pointerId;
  joystickZone.setPointerCapture(e.pointerId);
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (joyPointerId !== e.pointerId || game.paused) return;
  e.preventDefault();
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointerup', (e) => {
  if (joyPointerId !== e.pointerId) return;
  resetJoystick();
});

joystickZone.addEventListener('pointercancel', (e) => {
  if (joyPointerId !== e.pointerId) return;
  resetJoystick();
});

// Mobil aksiyon butonu: dokununca uyar/yakala, basılı tutunca döküntü temizle!
btnTouchAction.addEventListener('pointerdown', (e) => {
  if (game.paused) return;
  e.preventDefault();
  audio.unlock();
  game.setActionHeld(true);
  game.triggerAction();
});

const releaseTouchAction = () => {
  game.setActionHeld(false);
};
btnTouchAction.addEventListener('pointerup', releaseTouchAction);
btnTouchAction.addEventListener('pointercancel', releaseTouchAction);
btnTouchAction.addEventListener('pointerleave', releaseTouchAction);

btnTouchLight.addEventListener('pointerdown', (e) => {
  if (game.paused) return;
  e.preventDefault();
  audio.unlock();
  game.toggleFlashlight();
});

if (btnTouchSwitch) {
  btnTouchSwitch.addEventListener('pointerdown', (e) => {
    if (game.paused) return;
    e.preventDefault();
    audio.unlock();
    game.toggleFlashlightMode();
  });
}

// =========================================================================
// FONT YÜKLENDİKTEN SONRA BAŞLATMA (document.fonts.ready)
// =========================================================================
window.addEventListener('resize', resizeStage);
resizeStage();
updateMuteButtons();

const boot = () => {
  screens.showTitle();
};

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(boot).catch(boot);
} else {
  boot();
}

window.__museumApp = {
  game,
  screens,
  audio,
  getActiveSlot: () => activeSlotNum,
  togglePause,
};
