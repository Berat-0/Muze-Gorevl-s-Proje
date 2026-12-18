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
const gameHud = document.getElementById('game-hud');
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
 * Masaüstünde 320x180'in en büyük TAM SAYI katıyla (3x, 4x...) büyütür;
 * mobil/küçük ekranlarda (<960x540) 16:9 oranını koruyarak ekranı verimli doldurur.
 */
function resizeStage() {
  const vw = Math.max(VIEW_W, Math.floor(window.visualViewport ? window.visualViewport.width : window.innerWidth));
  const vh = Math.max(VIEW_H, Math.floor(window.visualViewport ? window.visualViewport.height : window.innerHeight));

  if (vw >= VIEW_W * 3 && vh >= VIEW_H * 3) {
    const scaleX = Math.floor(vw / VIEW_W);
    const scaleY = Math.floor(vh / VIEW_H);
    const intScale = Math.max(1, Math.min(scaleX, scaleY));
    stageWrapper.style.width = `${VIEW_W * intScale}px`;
    stageWrapper.style.height = `${VIEW_H * intScale}px`;
  } else {
    const fitScale = Math.min(vw / VIEW_W, vh / VIEW_H);
    stageWrapper.style.width = `${Math.floor(VIEW_W * fitScale)}px`;
    stageWrapper.style.height = `${Math.floor(VIEW_H * fitScale)}px`;
  }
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
    if (gameHud) gameHud.classList.remove('touch-active');
    return;
  }
  const shouldShow = touchManualOverride !== null ? touchManualOverride : isTouchDevice();
  touchControls.classList.toggle('hidden', !shouldShow);
  if (gameHud) gameHud.classList.toggle('touch-active', shouldShow);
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

// Fare ile fener yönlendirme + sol tık aksiyon; dokunmatikte gece fener yönlendirme (yanlış uyarı tetiklemez!)
let aimPointerId = null;
let mouseActionDown = false;

function clientToCanvasPos(clientX, clientY) {
  const rect = gameCanvas.getBoundingClientRect();
  return {
    cx: ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W,
    cy: ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H,
  };
}

gameCanvas.addEventListener('pointermove', (e) => {
  if (!game.running || game.paused) return;
  if (e.pointerType === 'mouse' || aimPointerId === e.pointerId) {
    const { cx, cy } = clientToCanvasPos(e.clientX, e.clientY);
    game.setMouseCanvasPos(cx, cy);
  }
});

gameCanvas.addEventListener('pointerdown', (e) => {
  if (!game.running || game.paused) return;
  audio.unlock();
  const { cx, cy } = clientToCanvasPos(e.clientX, e.clientY);

  if (e.pointerType === 'mouse') {
    if (e.button !== 0) return;
    game.setMouseCanvasPos(cx, cy);
    mouseActionDown = true;
    game.setActionHeld(true);
    game.triggerAction();
  } else {
    // Dokunmatik: gece fazında ekrana dokunup sürükleyerek fener/ruh feneri yönünü çevir
    e.preventDefault();
    if (game.phase === 'NIGHT') {
      aimPointerId = e.pointerId;
      try { gameCanvas.setPointerCapture(e.pointerId); } catch { /* yoksay */ }
      game.setMouseCanvasPos(cx, cy);
    }
  }
});

const releaseCanvasPointer = (e) => {
  if (aimPointerId === e.pointerId) {
    aimPointerId = null;
  }
  if (e.pointerType === 'mouse' && mouseActionDown) {
    mouseActionDown = false;
    if (!game.keys.has('KeyE') && !game.keys.has('Space')) {
      game.setActionHeld(false);
    }
  }
};
window.addEventListener('pointerup', releaseCanvasPointer);
window.addEventListener('pointercancel', releaseCanvasPointer);

// =========================================================================
// SANAL DOKUNMATİK JOYSTICK VE BASILI TUTMA DESTEKLİ AKSİYON BUTONLARI
// =========================================================================
let joyPointerId = null;

function updateJoystickFromPoint(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const maxJoyDist = Math.max(24, Math.min(36, rect.width * 0.3));
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let dx = clientX - centerX;
  let dy = clientY - centerY;
  const dist = Math.hypot(dx, dy);

  if (dist > maxJoyDist) {
    dx = (dx / dist) * maxJoyDist;
    dy = (dy / dist) * maxJoyDist;
  }

  joystickKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
  game.setJoystick(dx / maxJoyDist, dy / maxJoyDist);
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
  try { joystickZone.setPointerCapture(e.pointerId); } catch { /* yoksay */ }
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

// Mobil aksiyon butonu: pointer capture ile parmak hafif kaysa bile tamir/temizlik kesilmez!
let actionPointerId = null;
btnTouchAction.addEventListener('pointerdown', (e) => {
  if (game.paused) return;
  e.preventDefault();
  audio.unlock();
  actionPointerId = e.pointerId;
  try { btnTouchAction.setPointerCapture(e.pointerId); } catch { /* yoksay */ }
  game.setActionHeld(true);
  game.triggerAction();
});

const releaseTouchAction = (e) => {
  if (actionPointerId !== null && e.pointerId !== actionPointerId) return;
  actionPointerId = null;
  game.setActionHeld(false);
};
btnTouchAction.addEventListener('pointerup', releaseTouchAction);
btnTouchAction.addEventListener('pointercancel', releaseTouchAction);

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
window.addEventListener('orientationchange', () => setTimeout(resizeStage, 120));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resizeStage);
}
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
