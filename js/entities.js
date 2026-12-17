/**
 * js/entities.js
 * Müze haritası, odalar, eserler, oyuncu, ziyaretçiler, hırsızlar ve
 * akıllı oda-koridor yön bulma (waypoint) sistemi.
 */

import { PALETTE, VISITOR_ARCHETYPES } from './sprites.js';
import { CONFIG } from './config.js';

export const TILE_SIZE = 16;
export const MAP_COLS = 34;
export const MAP_ROWS = 22;
export const WORLD_W = MAP_COLS * TILE_SIZE; // 544px
export const WORLD_H = MAP_ROWS * TILE_SIZE; // 352px

// Harita karo tipleri
export const TILE = {
  FLOOR_MARBLE: 0,
  FLOOR_WOOD: 1,
  FLOOR_CARPET: 2,
  FLOOR_LOBBY: 3,
  WALL: 4,
  ENTRANCE: 5,
};

/**
 * 34x22 Üstten Bakış Müze Haritası:
 * - Batı Salonu (Antik Salon): cols 1..8, rows 1..14
 * - Büyük Orta Salon: cols 10..23, rows 6..14
 * - Kuzey Galeri (Tablo Galerisi): cols 10..23, rows 1..4
 * - Doğu Salonu (Tarih Salonu): cols 25..32, rows 1..14
 * - Güney Giriş Holü & Koridor: cols 1..32, rows 16..20
 */
export function createMuseumMap() {
  const grid = Array.from({ length: MAP_ROWS }, () =>
    Array(MAP_COLS).fill(TILE.FLOOR_MARBLE)
  );

  // Zemin kaplamaları
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      // Dış duvarlar
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        grid[r][c] = TILE.WALL;
        continue;
      }
      // Güney Lobi zemini
      if (r >= 16) {
        grid[r][c] = TILE.FLOOR_LOBBY;
      } else if (c <= 8 || c >= 25) {
        // Batı ve Doğu salonları sıcak ahşap parke
        grid[r][c] = TILE.FLOOR_WOOD;
      } else if (r <= 4) {
        // Kuzey tablo galerisi
        grid[r][c] = TILE.FLOOR_WOOD;
      } else {
        // Orta büyük salon mermer + kırmızı halı şeridi
        if ((c >= 15 && c <= 18) || (r >= 8 && r <= 10 && c >= 11 && c <= 22)) {
          grid[r][c] = TILE.FLOOR_CARPET;
        } else {
          grid[r][c] = TILE.FLOOR_MARBLE;
        }
      }
    }
  }

  // İç bölme duvarları
  // Batı duvarı (col 9, rows 1..15) — Orta salona geniş geçit rows 7..10
  for (let r = 1; r <= 15; r++) {
    if (r >= 7 && r <= 10) continue;
    grid[r][9] = TILE.WALL;
  }

  // Doğu duvarı (col 24, rows 1..15) — Orta salona geniş geçit rows 7..10
  for (let r = 1; r <= 15; r++) {
    if (r >= 7 && r <= 10) continue;
    grid[r][24] = TILE.WALL;
  }

  // Kuzey Galeri duvarı (row 5, cols 10..23) — Geniş orta kemer cols 14..19
  for (let c = 10; c <= 23; c++) {
    if (c >= 14 && c <= 19) continue;
    grid[5][c] = TILE.WALL;
  }

  // Güney Lobi ayırıcı duvarı (row 15, cols 1..32) — 3 geniş geçiş: Batı(4..6), Orta(14..19), Doğu(27..29)
  for (let c = 1; c <= 32; c++) {
    if ((c >= 4 && c <= 6) || (c >= 14 && c <= 19) || (c >= 27 && c <= 29)) {
      continue;
    }
    grid[15][c] = TILE.WALL;
  }

  // Giriş paspası (Güney orta)
  for (let c = 15; c <= 18; c++) {
    grid[20][c] = TILE.ENTRANCE;
  }

  // Sabit dekorlar (emanet kutuları, şarj istasyonları, bitkiler)
  const bins = [
    { x: 12 * TILE_SIZE + 8, y: 18 * TILE_SIZE + 8 },
    { x: 21 * TILE_SIZE + 8, y: 18 * TILE_SIZE + 8 },
  ];

  const chargers = [
    { x: 9 * TILE_SIZE + 8, y: 17 * TILE_SIZE + 8 },
    { x: 24 * TILE_SIZE + 8, y: 17 * TILE_SIZE + 8 },
  ];

  const plants = [
    { x: 1.5 * TILE_SIZE, y: 1.5 * TILE_SIZE },
    { x: 32.5 * TILE_SIZE, y: 1.5 * TILE_SIZE },
    { x: 1.5 * TILE_SIZE, y: 19.5 * TILE_SIZE },
    { x: 32.5 * TILE_SIZE, y: 19.5 * TILE_SIZE },
    { x: 10.5 * TILE_SIZE, y: 14.2 * TILE_SIZE },
    { x: 23.5 * TILE_SIZE, y: 14.2 * TILE_SIZE },
  ];

  // Oda etiketleri (zemin üzerinde çok hafif görünür)
  const roomLabels = [
    { text: 'ANTİK SALON', x: 5 * TILE_SIZE, y: 8 * TILE_SIZE },
    { text: 'BÜYÜK SALON', x: 17 * TILE_SIZE, y: 14.2 * TILE_SIZE },
    { text: 'TABLO GALERİSİ', x: 17 * TILE_SIZE, y: 3.8 * TILE_SIZE },
    { text: 'TARİH SALONU', x: 29 * TILE_SIZE, y: 8 * TILE_SIZE },
    { text: 'GİRİŞ & EMANET', x: 17 * TILE_SIZE, y: 19.2 * TILE_SIZE },
  ];

  return { grid, bins, chargers, plants, roomLabels };
}

/**
 * Oda ve geçit waypoint grafı — NPC'lerin duvarlara takılmadan müzeyi dolaşması için
 */
const NAV_NODES = {
  entrance:   { x: 17 * 16, y: 19.5 * 16, links: ['lobbyMid'] },
  lobbyMid:   { x: 17 * 16, y: 17.5 * 16, links: ['entrance', 'lobbyWest', 'lobbyEast', 'hallDoorS'] },
  lobbyWest:  { x: 5.5 * 16, y: 17.5 * 16, links: ['lobbyMid', 'westDoorS'] },
  lobbyEast:  { x: 28.5 * 16, y: 17.5 * 16, links: ['lobbyMid', 'eastDoorS'] },

  hallDoorS:  { x: 17 * 16, y: 14.5 * 16, links: ['lobbyMid', 'hallCenter'] },
  hallCenter: { x: 17 * 16, y: 12.2 * 16, links: ['hallDoorS', 'hallNorth', 'hallDoorW', 'hallDoorE'] },
  hallNorth:  { x: 17 * 16, y: 7.2 * 16, links: ['hallCenter', 'galleryDoor', 'hallDoorW', 'hallDoorE'] },
  hallDoorW:  { x: 9.5 * 16, y: 8.8 * 16, links: ['hallCenter', 'hallNorth', 'westMid'] },
  hallDoorE:  { x: 24.5 * 16, y: 8.8 * 16, links: ['hallCenter', 'hallNorth', 'eastMid'] },

  galleryDoor:{ x: 17 * 16, y: 4.5 * 16, links: ['hallNorth', 'galleryW', 'galleryE'] },
  galleryW:   { x: 12.5 * 16, y: 3.3 * 16, links: ['galleryDoor'] },
  galleryE:   { x: 21.5 * 16, y: 3.3 * 16, links: ['galleryDoor'] },

  westDoorS:  { x: 5.5 * 16, y: 14.5 * 16, links: ['lobbyWest', 'westMid'] },
  westMid:    { x: 5.5 * 16, y: 8.8 * 16, links: ['westDoorS', 'hallDoorW', 'westNorth'] },
  westNorth:  { x: 5.5 * 16, y: 4.5 * 16, links: ['westMid'] },

  eastDoorS:  { x: 28.5 * 16, y: 14.5 * 16, links: ['lobbyEast', 'eastMid'] },
  eastMid:    { x: 28.5 * 16, y: 8.8 * 16, links: ['eastDoorS', 'hallDoorE', 'eastNorth'] },
  eastNorth:  { x: 28.5 * 16, y: 4.5 * 16, links: ['eastMid'] },
};

function nearestNavNode(x, y) {
  let best = 'lobbyMid';
  let bestDist = Infinity;
  for (const [id, node] of Object.entries(NAV_NODES)) {
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

/** BFS ile iki nokta arası geçiş noktaları listesi döndürür */
export function computePath(fromX, fromY, toX, toY) {
  const start = nearestNavNode(fromX, fromY);
  const goal = nearestNavNode(toX, toY);

  if (start === goal) {
    return [{ x: toX, y: toY }];
  }

  const queue = [[start]];
  const visited = new Set([start]);

  while (queue.length > 0) {
    const path = queue.shift();
    const cur = path[path.length - 1];
    if (cur === goal) {
      const pts = path.slice(1).map((id) => ({ x: NAV_NODES[id].x, y: NAV_NODES[id].y }));
      pts.push({ x: toX, y: toY });
      return pts;
    }
    for (const next of NAV_NODES[cur].links) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [{ x: toX, y: toY }];
}

/**
 * 8 Farklı Müze Eseri Yerleşimi (6+ zorunlu çeşidi fazlasıyla karşılar)
 */
export function createArtifacts() {
  return [
    new Artifact({
      id: 'statue',
      name: 'Antik Heykel',
      spriteKey: 'statue',
      x: 4.5 * TILE_SIZE,
      y: 4.2 * TILE_SIZE,
      cordonRadius: 27,
      viewX: 6.5 * TILE_SIZE,
      viewY: 5.5 * TILE_SIZE,
    }),
    new Artifact({
      id: 'vase',
      name: 'Antik Vazo',
      spriteKey: 'vase',
      x: 4.5 * TILE_SIZE,
      y: 11.8 * TILE_SIZE,
      cordonRadius: 26,
      viewX: 6.5 * TILE_SIZE,
      viewY: 11.8 * TILE_SIZE,
    }),
    new Artifact({
      id: 'painting',
      name: 'Kraliyet Tablosu',
      spriteKey: 'painting',
      x: 12.5 * TILE_SIZE,
      y: 1.55 * TILE_SIZE,
      cordonRadius: 26,
      isWall: true,
      viewX: 12.5 * TILE_SIZE,
      viewY: 3.6 * TILE_SIZE,
    }),
    new Artifact({
      id: 'landscape',
      name: 'Manzara Tablosu',
      spriteKey: 'landscape',
      x: 21.5 * TILE_SIZE,
      y: 1.55 * TILE_SIZE,
      cordonRadius: 26,
      isWall: true,
      viewX: 21.5 * TILE_SIZE,
      viewY: 3.6 * TILE_SIZE,
    }),
    new Artifact({
      id: 'dino',
      name: 'Dinozor İskeleti',
      spriteKey: 'dino',
      x: 14.3 * TILE_SIZE,
      y: 9.8 * TILE_SIZE,
      cordonRadius: 31,
      solidHalfW: 13,
      solidHalfH: 8,
      viewX: 14.3 * TILE_SIZE,
      viewY: 12.2 * TILE_SIZE,
    }),
    new Artifact({
      id: 'diamond',
      name: 'Elmas Vitrin',
      spriteKey: 'diamond',
      x: 20.2 * TILE_SIZE,
      y: 9.8 * TILE_SIZE,
      cordonRadius: 27,
      viewX: 20.2 * TILE_SIZE,
      viewY: 12.2 * TILE_SIZE,
    }),
    new Artifact({
      id: 'mummy',
      name: 'Mumya Vitrini',
      spriteKey: 'mummy',
      x: 29.2 * TILE_SIZE,
      y: 4.2 * TILE_SIZE,
      cordonRadius: 27,
      viewX: 27.2 * TILE_SIZE,
      viewY: 5.5 * TILE_SIZE,
    }),
    new Artifact({
      id: 'crown',
      name: 'Antik Taç',
      spriteKey: 'crown',
      x: 29.2 * TILE_SIZE,
      y: 11.8 * TILE_SIZE,
      cordonRadius: 26,
      viewX: 27.2 * TILE_SIZE,
      viewY: 11.8 * TILE_SIZE,
    }),
  ];
}

export class Artifact {
  constructor({
    id,
    name,
    spriteKey,
    x,
    y,
    cordonRadius = 26,
    isWall = false,
    solidHalfW = 7,
    solidHalfH = 6,
    viewX,
    viewY,
  }) {
    this.id = id;
    this.name = name;
    this.spriteKey = spriteKey;
    this.x = x;
    this.y = y;
    this.cordonRadius = cordonRadius;
    this.isWall = isWall;
    this.solidHalfW = solidHalfW;
    this.solidHalfH = solidHalfH;
    this.viewX = viewX ?? x;
    this.viewY = viewY ?? (y + 26);

    this.state = 'intact'; // 'intact' | 'damaged' | 'stolen'
    this.durability = CONFIG.ARTIFACT.MAX_DURABILITY; // 0..100
    this.repairSessionKitPaid = false;
    this.repairSessionHealed = 0;
    this.damageFlash = 0;
    this.theftProgress = 0; // 0..1
    this.sparkleTimer = Math.random() * 4;
  }

  isDamaged() {
    return this.state !== 'stolen' && this.durability < CONFIG.ARTIFACT.MAX_DURABILITY;
  }

  /** Tek seferde en fazla MAX_SINGLE_DAMAGE kadar hasar uygular */
  takeDamage(rawAmount) {
    if (this.state === 'stolen') return 0;
    const dmg = Math.min(CONFIG.DAMAGE.MAX_SINGLE_DAMAGE, Math.max(1, rawAmount));
    const before = this.durability;
    this.durability = Math.max(0, this.durability - dmg);
    this.state = this.durability < CONFIG.ARTIFACT.MAX_DURABILITY ? 'damaged' : 'intact';
    this.damageFlash = 1;
    return before - this.durability;
  }

  /** Eseri belirli puan kadar tamir / restore eder */
  heal(amount) {
    if (this.state === 'stolen') return 0;
    const before = this.durability;
    this.durability = Math.min(CONFIG.ARTIFACT.MAX_DURABILITY, this.durability + amount);
    if (this.durability >= CONFIG.ARTIFACT.MAX_DURABILITY) {
      this.durability = CONFIG.ARTIFACT.MAX_DURABILITY;
      this.state = 'intact';
      this.repairSessionKitPaid = false;
      this.repairSessionHealed = 0;
    } else {
      this.state = 'damaged';
    }
    return this.durability - before;
  }

  markStolen() {
    this.state = 'stolen';
    this.durability = 0;
    this.theftProgress = 0;
    this.repairSessionKitPaid = false;
    this.repairSessionHealed = 0;
  }

  /** Hırsız yakalanıp eser yerine konduğunda %50 dayanıklılıkla geri gelir */
  recoverFromThief() {
    this.state = 'damaged';
    this.durability = CONFIG.ARTIFACT.RECOVERED_DURABILITY;
    this.theftProgress = 0;
    this.repairSessionKitPaid = false;
    this.repairSessionHealed = 0;
    this.damageFlash = 0.6;
  }

  /** Eserin taban çarpışma dikdörtgeni */
  getSolidRect() {
    if (this.isWall) return null;
    return {
      x: this.x - this.solidHalfW,
      y: this.y - this.solidHalfH + 3,
      w: this.solidHalfW * 2,
      h: this.solidHalfH * 2,
    };
  }
}

/**
 * Duvar ve eser kaidesi çarpışma kontrolü (AABB)
 */
export function isBlocked(x, y, radius, mapGrid, artifacts, ignoreArtifacts = false) {
  const minC = Math.floor((x - radius) / TILE_SIZE);
  const maxC = Math.floor((x + radius) / TILE_SIZE);
  const minR = Math.floor((y - radius) / TILE_SIZE);
  const maxR = Math.floor((y + radius) / TILE_SIZE);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) return true;
      if (mapGrid[r][c] === TILE.WALL) return true;
    }
  }

  if (!ignoreArtifacts && artifacts) {
    for (const art of artifacts) {
      const box = art.getSolidRect();
      if (!box) continue;
      if (
        x + radius > box.x &&
        x - radius < box.x + box.w &&
        y + radius > box.y &&
        y - radius < box.y + box.h
      ) {
        return true;
      }
    }
  }
  return false;
}

/** Kayarak hareket (duvar köşelerinde takılmamak için X ve Y ayrı çözülür) */
export function moveWithSlide(entity, dx, dy, mapGrid, artifacts) {
  const r = entity.radius || 5;
  if (dx !== 0 && !isBlocked(entity.x + dx, entity.y, r, mapGrid, artifacts)) {
    entity.x += dx;
  }
  if (dy !== 0 && !isBlocked(entity.x, entity.y + dy, r, mapGrid, artifacts)) {
    entity.y += dy;
  }
}

/** Metin uzunluğuna göre konuşma balonu süresini hesaplar */
export function computeBubbleDuration(text) {
  if (!text) return 0;
  return Math.max(1.8, Math.min(4.5, 1.15 + text.length * 0.085));
}

/**
 * Oyuncu (Müze Görevlisi)
 */
export class Player {
  constructor(charId, name) {
    this.charId = charId || 'ali';
    this.name = name || 'GÖREVLİ';
    this.x = 17 * TILE_SIZE;
    this.y = 16.6 * TILE_SIZE;
    this.radius = 5;
    this.speed = 82;
    this.dir = 'down';
    this.aimAngle = Math.PI / 2;
    this.animTimer = 0;
    this.frame = 0;
    this.moving = false;

    // Gece feneri & Özel Ruh Feneri (Hayalet Gecesi)
    this.flashlightOn = true;
    this.flashlightMode = 'normal'; // 'normal' | 'spirit'
    this.battery = 100; // 0..100
    this.spiritEnergy = CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY;
    this.spiritOverheatTimer = 0;
    this.charging = false;

    // Temizlik (paspas) ve tamir (çekiç) durumu
    this.cleaning = false;
    this.mopAnimTimer = 0;
    this.repairing = false;
    this.repairAnimTimer = 0;

    // Teyze çanta vuruşu sersemleme & Hayalet dokunma korku durumu
    this.stunTimer = 0;
    this.stunAnimTimer = 0;
    this.scareSlowTimer = 0;
    this.ghostTouchImmunity = 0;

    // Uyarı konuşma baloncuğu
    this.speechText = '';
    this.speechTimer = 0;
    this.actionCooldown = 0;
  }

  say(text, duration = null) {
    this.speechText = text;
    this.speechTimer = duration !== null ? duration : computeBubbleDuration(text);
  }

  stun(duration = CONFIG.GRANNY.GRANNY_HIT_STUN_TIME) {
    this.stunTimer = Math.max(this.stunTimer, duration);
    this.cleaning = false;
    this.repairing = false;
  }

  scare(
    slowDuration = CONFIG.GHOST_NIGHT.GHOST_TOUCH_SLOW_TIME,
    immunityDuration = CONFIG.GHOST_NIGHT.GHOST_TOUCH_IMMUNITY
  ) {
    this.scareSlowTimer = Math.max(this.scareSlowTimer, slowDuration);
    this.ghostTouchImmunity = Math.max(this.ghostTouchImmunity, immunityDuration);
    this.repairing = false;
  }

  resetForPhase(isNight) {
    this.x = 17 * TILE_SIZE;
    this.y = isNight ? 13.5 * TILE_SIZE : 16.6 * TILE_SIZE;
    this.dir = 'up';
    this.aimAngle = -Math.PI / 2;
    this.flashlightOn = true;
    this.flashlightMode = 'normal';
    this.battery = 100;
    this.spiritEnergy = CONFIG.GHOST_NIGHT.SPIRIT_LIGHT_MAX_ENERGY;
    this.spiritOverheatTimer = 0;
    this.stunTimer = 0;
    this.scareSlowTimer = 0;
    this.ghostTouchImmunity = 0;
    this.speechTimer = 0;
  }

  update(dt, moveX, moveY, mapGrid, artifacts) {
    if (this.speechTimer > 0) this.speechTimer = Math.max(0, this.speechTimer - dt);
    if (this.actionCooldown > 0) this.actionCooldown = Math.max(0, this.actionCooldown - dt);
    if (this.ghostTouchImmunity > 0) this.ghostTouchImmunity = Math.max(0, this.ghostTouchImmunity - dt);
    if (this.spiritOverheatTimer > 0) this.spiritOverheatTimer = Math.max(0, this.spiritOverheatTimer - dt);
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.stunAnimTimer += dt;
      moveX *= CONFIG.GRANNY.STUN_SPEED_MULTIPLIER;
      moveY *= CONFIG.GRANNY.STUN_SPEED_MULTIPLIER;
    } else if (this.scareSlowTimer > 0) {
      this.scareSlowTimer = Math.max(0, this.scareSlowTimer - dt);
      moveX *= CONFIG.GHOST_NIGHT.GHOST_TOUCH_SLOW_MULT;
      moveY *= CONFIG.GHOST_NIGHT.GHOST_TOUCH_SLOW_MULT;
    }

    const len = Math.hypot(moveX, moveY);
    this.moving = len > 0.08;

    if (this.moving) {
      const nx = moveX / Math.max(1, len);
      const ny = moveY / Math.max(1, len);
      moveWithSlide(this, nx * this.speed * dt, ny * this.speed * dt, mapGrid, artifacts);

      // Yön belirleme
      if (Math.abs(nx) > Math.abs(ny)) {
        this.dir = nx > 0 ? 'right' : 'left';
      } else {
        this.dir = ny > 0 ? 'down' : 'up';
      }

      this.animTimer += dt;
      if (this.animTimer >= 0.14) {
        this.animTimer = 0;
        this.frame = this.frame === 1 ? 2 : 1;
      }
    } else {
      this.frame = 0;
      this.animTimer = 0;
    }
  }

  /** Fare hareket ettiğinde fener ve bakış yönünü günceller */
  setAimAngle(angle) {
    this.aimAngle = angle;
    const deg = ((angle * 180) / Math.PI + 360) % 360;
    if (deg >= 45 && deg < 135) this.dir = 'down';
    else if (deg >= 135 && deg < 225) this.dir = 'left';
    else if (deg >= 225 && deg < 315) this.dir = 'up';
    else this.dir = 'right';
  }
}

/**
 * Gündüz Ziyaretçisi NPC
 */
let nextVisitorId = 1;

export class Visitor {
  constructor({
    hasDrink = false,
    carryItem = null,
    violationTendency = 0.35,
    violationLimit = 10,
    role = 'normal', // 'normal' | 'granny' | 'schoolkid' | 'teacher'
  }) {
    this.id = nextVisitorId++;
    this.role = role;

    if (role === 'granny') {
      this.typeId = 'granny';
      this.scale = 1;
      this.speed = CONFIG.GRANNY.SPEED;
    } else if (role === 'teacher') {
      this.typeId = 'teacher';
      this.scale = 1.04;
      this.speed = 34;
    } else if (role === 'schoolkid') {
      const idx = Math.floor(Math.random() * 3);
      this.typeId = `schoolkid_${idx}`;
      this.scale = 0.84;
      this.speed = CONFIG.SCHOOL_TRIP.KID_SPEED_MIN +
        Math.random() * (CONFIG.SCHOOL_TRIP.KID_SPEED_MAX - CONFIG.SCHOOL_TRIP.KID_SPEED_MIN);
    } else {
      const arch = VISITOR_ARCHETYPES[Math.floor(Math.random() * VISITOR_ARCHETYPES.length)];
      this.typeId = arch.id;
      this.scale = arch.scale || 1;
      this.speed = 32 + Math.random() * 14;
    }

    // Giriş kapısından başla
    this.x = (15.5 + Math.random() * 3) * TILE_SIZE;
    this.y = 19.6 * TILE_SIZE;
    this.radius = 4.5;
    this.dir = 'up';
    this.frame = 0;
    this.animTimer = 0;

    // İçecek veya yiyecek taşıma ('drink' | 'food' | null) — öğretmen asla taşımaz
    this.carryItem = role === 'teacher' ? null : (carryItem || (hasDrink ? 'drink' : null));
    this.violationTendency = role === 'teacher' ? 0 : violationTendency;
    this.violationLimit = violationLimit;

    // Durum makinesi
    this.state = 'roaming'; // roaming | admiring | violating_close | complying_bin | complying_retreat | sulking | slipping | granny_windup | granny_chase | leaving
    this.path = [];
    this.targetArtifact = null;
    this.waitTimer = 0;
    this.visitsLeft = role === 'schoolkid' ? (3 + Math.floor(Math.random() * 3)) : (2 + Math.floor(Math.random() * 3));

    // Yaşlı Teyze çanta vuruşu zamanlayıcıları
    this.grannyTimer = 0;
    this.grannyAttackKind = 'wrong'; // 'correct' | 'wrong'

    // İhlal durumu
    this.violationType = null; // null | 'close' | 'drink' | 'food'
    this.violationTimer = 0;
    this.damageAlertTimer = 0; // İhlal hasara dönünce kırmızı uyarı flaşı
    this.slipTimer = 0;
    this.slippedOnIds = new Set();

    this.emote = null; // 'check' | 'angry' | 'cry'
    this.emoteTimer = 0;
    this.replyText = '';
    this.replyTimer = 0;
    this.removed = false;
  }

  get hasDrink() {
    return this.carryItem === 'drink';
  }

  set hasDrink(val) {
    if (val) this.carryItem = 'drink';
    else if (this.carryItem === 'drink') this.carryItem = null;
  }

  say(text, duration = null) {
    this.replyText = text;
    this.replyTimer = duration !== null ? duration : computeBubbleDuration(text);
  }

  /** Ziyaretçinin şu an uyarılabilir geçerli bir ihlali var mı? */
  hasActiveViolation() {
    if (
      this.state === 'complying_bin' ||
      this.state === 'complying_retreat' ||
      this.state === 'leaving' ||
      this.state === 'slipping' ||
      this.state === 'granny_windup' ||
      this.state === 'granny_chase'
    ) {
      return false;
    }
    if (this.violationType === 'close') return true;
    // Elinde içecek veya yiyecek varsa ve eser salonuna doğru ilerlediyse (y < 17.6 * 16) ihlaldir
    if (this.carryItem && this.y < 17.6 * TILE_SIZE) return true;
    return false;
  }

  /** Aktif ihlal türünü döndürür ('close' | 'drink' | 'food' | null) */
  getActiveViolationKind() {
    if (!this.hasActiveViolation()) return null;
    if (this.violationType === 'close') return 'close';
    if (this.carryItem) return this.carryItem;
    return null;
  }

  /** Yeni hedef eser seç */
  pickNextExhibit(artifacts) {
    const candidates = artifacts.filter((a) => a.state !== 'stolen');
    if (candidates.length === 0 || this.visitsLeft <= 0) {
      this.state = 'leaving';
      this.targetArtifact = null;
      this.path = computePath(this.x, this.y, 17 * TILE_SIZE, 20.1 * TILE_SIZE);
      return;
    }

    const art = candidates[Math.floor(Math.random() * candidates.length)];
    this.targetArtifact = art;
    this.visitsLeft--;

    // İhlal eğilimine göre kordonu aşma veya güvenli mesafede durma kararı
    const willStepClose = !this.carryItem && Math.random() < this.violationTendency;
    let destX = art.viewX + (Math.random() - 0.5) * 14;
    let destY = art.viewY + (Math.random() - 0.5) * 10;

    if (willStepClose) {
      // Kordonun içine yaklaş
      const angle = Math.atan2(art.viewY - art.y, art.viewX - art.x);
      const closeDist = Math.max(13, art.cordonRadius - 10);
      destX = art.x + Math.cos(angle) * closeDist;
      destY = art.y + Math.sin(angle) * closeDist;
      this.pendingCloseViolation = true;
    } else {
      this.pendingCloseViolation = false;
    }

    this.state = 'roaming';
    this.path = computePath(this.x, this.y, destX, destY);
  }

  /** Görevli doğru uyardığında çağrılır */
  comply(bins) {
    this.violationTimer = 0;
    this.damageAlertTimer = 0;
    this.emote = 'check';
    this.emoteTimer = 1.6;

    if (this.carryItem) {
      // En yakın emanet / çöp kutusuna gidip yiyeceği/içeceği bırakır
      this.violationType = null;
      this.state = 'complying_bin';
      let nearest = bins[0];
      let bestD = Infinity;
      for (const b of bins) {
        const d = Math.hypot(b.x - this.x, b.y - this.y);
        if (d < bestD) {
          bestD = d;
          nearest = b;
        }
      }
      this.path = computePath(this.x, this.y, nearest.x, nearest.y - 10);
      if (this.role === 'granny') {
        this.say('Kusura bakma çocuğum, hemen bırakayım!');
      } else {
        this.say(this.carryItem === 'food' ? 'Özür, yiyeceği bırakıyorum!' : 'Özür, içeceği bırakıyorum!');
      }
    } else {
      // Eserden geri çekilir
      this.violationType = null;
      this.pendingCloseViolation = false;
      this.state = 'complying_retreat';
      const art = this.targetArtifact;
      if (art) {
        const angle = Math.atan2(this.y - art.y, this.x - art.x);
        const safeDist = art.cordonRadius + 14;
        const rx = Math.max(24, Math.min(WORLD_W - 24, art.x + Math.cos(angle) * safeDist));
        const ry = Math.max(24, Math.min(WORLD_H - 24, art.y + Math.sin(angle) * safeDist));
        this.path = [{ x: rx, y: ry }];
      } else {
        this.path = [];
      }
      if (this.role === 'granny') {
        this.say('Kusura bakma çocuğum!');
      } else if (this.role === 'schoolkid') {
        this.say('Tamam abi, çekiliyorum!');
      } else {
        this.say('Pardon, geri çekiliyorum!');
      }
    }
  }

  /** Suçsuz ziyaretçiye yanlış uyarı yapıldığında küser / çocuksa ağlar / teyzeyse çantayı kaldırır */
  sulk() {
    if (this.role === 'schoolkid') {
      this.cry();
      return;
    }
    this.emote = 'angry';
    this.emoteTimer = 2.2;
    this.say('Bir şey yapmadım!');
    this.state = 'sulking';
    this.waitTimer = 1.6;
  }

  /** Suçsuz çocuk uyarılırsa ağlar/küser */
  cry() {
    this.emote = 'cry';
    this.emoteTimer = 2.4;
    this.say('Öğretmeniiim! Bir şey yapmadım!');
    this.state = 'sulking';
    this.waitTimer = 1.8;
  }

  /** Yaşlı Teyze uyarıldığında (doğru ya da yanlış) çantasını kaldırır ve saldırıya geçer */
  triggerGrannyRetaliation(player, kind = 'wrong') {
    this.grannyAttackKind = kind === 'correct' ? 'correct' : 'wrong';
    // Doğru uyarıda ihlal temizlenir (yiyecek/içecek bırakılır, kordon ihlali biter)
    if (this.grannyAttackKind === 'correct') {
      this.carryItem = null;
      this.violationType = null;
      this.violationTimer = 0;
      this.damageAlertTimer = 0;
      this.pendingCloseViolation = false;
      this.path = [];
    }
    this.state = 'granny_windup';
    this.grannyTimer = this.grannyAttackKind === 'correct'
      ? CONFIG.GRANNY.GRANNY_WINDUP_CORRECT
      : CONFIG.GRANNY.GRANNY_WINDUP_WRONG;
    this.emote = 'angry';
    this.emoteTimer = 2.6;
    this.say('Ne münasebet evladım!');
    if (player) this._faceTarget(player.x, player.y);
  }

  /** Döküntüde kayıp düşme animasyonu */
  slip(spillId) {
    this.slippedOnIds.add(spillId);
    this.prevStateBeforeSlip = this.state;
    this.state = 'slipping';
    this.slipTimer = 1.25;
    this.emote = 'angry';
    this.emoteTimer = 1.4;
    this.say('Ay! Yer çok kaygan!');
  }

  update(dt, mapGrid, artifacts, bins, onViolationDamage, onSpill, opts = {}) {
    const { player = null, calmFactor = 1, onGrannyHit = null } = opts;

    if (this.emoteTimer > 0) this.emoteTimer = Math.max(0, this.emoteTimer - dt);
    if (this.replyTimer > 0) this.replyTimer = Math.max(0, this.replyTimer - dt);
    if (this.damageAlertTimer > 0) this.damageAlertTimer = Math.max(0, this.damageAlertTimer - dt);

    // Yaşlı Teyze: 1) Çanta kaldırma hazırlığı (oyuncu kaçabilir!)
    if (this.state === 'granny_windup') {
      this.grannyTimer -= dt;
      this.animTimer += dt;
      if (this.animTimer >= 0.14) {
        this.animTimer = 0;
        this.frame = (this.frame + 1) % 2;
      }
      if (player) this._faceTarget(player.x, player.y);
      if (this.grannyTimer <= 0) {
        this.state = 'granny_chase';
        this.grannyTimer = CONFIG.GRANNY.CHASE_MAX_TIME;
      }
      return;
    }

    // Yaşlı Teyze: 2) Oyuncuya kısa hamle yapıp çantayla vurma (net hitbox)
    if (this.state === 'granny_chase') {
      this.grannyTimer -= dt;
      if (!player || this.grannyTimer <= 0) {
        this.state = 'roaming';
        this.emote = null;
        this.say('Hıh!');
        this.pickNextExhibit(artifacts);
        return;
      }
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= CONFIG.GRANNY.HIT_RANGE) {
        // Çanta darbesi isabet etti!
        if (onGrannyHit) onGrannyHit(this, this.grannyAttackKind);
        this.state = 'roaming';
        this.emote = null;
        this.say('Al sana! Terbiyesiz!');
        this.pickNextExhibit(artifacts);
        return;
      }

      // Oyuncu yeterince uzağa kaçtıysa teyze ıska geçer ve sakinleşir
      if (dist > 82) {
        this.state = 'roaming';
        this.emote = null;
        this.say('Hıh!');
        this.pickNextExhibit(artifacts);
        return;
      }

      moveWithSlide(
        this,
        (dx / dist) * CONFIG.GRANNY.CHASE_SPEED * dt,
        (dy / dist) * CONFIG.GRANNY.CHASE_SPEED * dt,
        mapGrid,
        artifacts
      );
      this._faceTarget(player.x, player.y);
      this.animTimer += dt;
      if (this.animTimer >= 0.12) {
        this.animTimer = 0;
        this.frame = (this.frame + 1) % 2;
      }
      return;
    }

    // Kayıp düşme animasyonu
    if (this.state === 'slipping') {
      this.slipTimer -= dt;
      this.animTimer += dt;
      if (this.animTimer >= 0.16) {
        this.animTimer = 0;
        this.frame = (this.frame + 1) % 2;
      }
      if (this.slipTimer <= 0) {
        this.state = this.prevStateBeforeSlip || 'roaming';
        if (this.state === 'slipping') this.state = 'roaming';
      }
      return;
    }

    // İçecek / yiyecek ihlali sayacı (öğretmen yakındaysa daha yavaş işler)
    if (this.carryItem && this.state !== 'complying_bin' && this.state !== 'leaving') {
      if (this.y < 15.2 * TILE_SIZE) {
        this.violationType = this.carryItem;
        this.violationTimer += dt * calmFactor;
        if (this.violationTimer >= this.violationLimit) {
          const droppedKind = this.carryItem;
          this.carryItem = null;
          this.violationType = null;
          this.violationTimer = 0;
          this.damageAlertTimer = 1.8;
          this.lastDamageKind = droppedKind;
          if (onSpill) {
            onSpill(this, droppedKind);
          }
          this.state = 'leaving';
          this.path = computePath(this.x, this.y, 17 * TILE_SIZE, 20.1 * TILE_SIZE);
          this.say(droppedKind === 'food' ? 'Eyvah, yiyeceğim döküldü!' : 'Eyvah, içeceğim döküldü!');
          return;
        }
      }
    }

    // Kordon yaklaşma ihlali sayacı
    if (this.state === 'violating_close') {
      this.violationType = 'close';
      this.violationTimer += dt * calmFactor;
      this.frame = 0;
      if (this.violationTimer >= this.violationLimit) {
        onViolationDamage(this.targetArtifact, 'close', this);
        this.violationType = null;
        this.violationTimer = 0;
        this.damageAlertTimer = 1.8;
        this.lastDamageKind = 'close';
        this.state = 'leaving';
        this.path = computePath(this.x, this.y, 17 * TILE_SIZE, 20.1 * TILE_SIZE);
        this.say('Aman, esere çarptım!');
      }
      return;
    }

    // Bekleme halleri (hayranlıkla izleme veya küsme)
    if (this.state === 'admiring' || this.state === 'sulking') {
      this.frame = 0;
      this.waitTimer -= dt;
      if (this.waitTimer <= 0) {
        if (this.state === 'sulking') {
          this.state = 'leaving';
          this.path = computePath(this.x, this.y, 17 * TILE_SIZE, 20.1 * TILE_SIZE);
        } else {
          this.pickNextExhibit(artifacts);
        }
      }
      return;
    }

    // Yol takibi
    if (this.path.length === 0) {
      if (this.state === 'leaving') {
        this.removed = true;
        return;
      }
      if (this.state === 'complying_bin') {
        // İçeceği / yiyeceği bıraktı!
        this.carryItem = null;
        this.emote = 'check';
        this.emoteTimer = 1.2;
        this.pickNextExhibit(artifacts);
        return;
      }
      if (this.state === 'complying_retreat') {
        this.waitTimer = 1.2;
        this.state = 'admiring';
        return;
      }
      if (this.state === 'roaming') {
        if (!this.targetArtifact) {
          this.pickNextExhibit(artifacts);
          return;
        }
        // Hedef esere ulaştı
        if (this.pendingCloseViolation && this.targetArtifact.state !== 'stolen') {
          this.state = 'violating_close';
          this.violationType = 'close';
          this.violationTimer = 0;
          // Esere doğru dön
          this._faceTarget(this.targetArtifact.x, this.targetArtifact.y);
        } else {
          this.state = 'admiring';
          this.waitTimer = 2.5 + Math.random() * 2.5;
          this._faceTarget(this.targetArtifact.x, this.targetArtifact.y);
        }
        return;
      }
    }

    const wp = this.path[0];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      this.path.shift();
      return;
    }

    const moveSpeed = this.state === 'complying_bin' || this.state === 'complying_retreat'
      ? this.speed * 1.35
      : this.speed;

    const vx = (dx / dist) * moveSpeed * dt;
    const vy = (dy / dist) * moveSpeed * dt;
    const prevX = this.x;
    const prevY = this.y;
    moveWithSlide(this, vx, vy, mapGrid, artifacts);

    // Eğer takıldıysa sıradaki waypoint'e atla
    if (Math.hypot(this.x - prevX, this.y - prevY) < 0.05) {
      this.path.shift();
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      this.dir = dx > 0 ? 'right' : 'left';
    } else {
      this.dir = dy > 0 ? 'down' : 'up';
    }

    this.animTimer += dt;
    if (this.animTimer >= 0.18) {
      this.animTimer = 0;
      this.frame = this.frame === 1 ? 2 : 1;
    }
  }

  _faceTarget(tx, ty) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.dir = dx > 0 ? 'right' : 'left';
    } else {
      this.dir = dy > 0 ? 'down' : 'up';
    }
  }
}

/**
 * Döküntü (İçecek lekesi veya yiyecek kırıntısı)
 * Temizlenmezse zamanla yayılır, ziyaretçileri kaydırır ve yakın esere zarar riski oluşturur.
 */
let nextSpillId = 1;

export class Spill {
  constructor(x, y, kind = 'drink') {
    this.id = nextSpillId++;
    this.x = x;
    this.y = y;
    this.kind = kind; // 'drink' | 'food'
    this.age = 0;
    this.stage = 0;   // 0: küçük, 1: yayılmış büyük
    this.radius = 8;
    this.cleanProgress = 0; // 0..1 (1.5 sn basılı tutarak temizlenir)
    this.artifactRiskTimer = 0;
    this.nearArtifact = null;
    this.urgent = false;
  }

  update(dt, artifacts, onArtifactRiskDamage) {
    this.age += dt;
    // Zamanla yayılıp büyür
    this.radius = Math.min(14, 8 + this.age * 0.4);
    this.stage = this.age >= CONFIG.SPILL.SPREAD_AGE ? 1 : 0;

    // Yakınında eser varsa hasar riski işler (yumuşatılmış süre)
    let closest = null;
    let bestD = Infinity;
    for (const art of artifacts) {
      if (art.state === 'stolen') continue;
      const d = Math.hypot(art.x - this.x, art.y - this.y);
      if (d < art.cordonRadius + this.radius + 10 && d < bestD) {
        bestD = d;
        closest = art;
      }
    }
    this.nearArtifact = closest;
    this.urgent = this.stage === 1 || (closest !== null && this.artifactRiskTimer > CONFIG.DAMAGE.SPILL_RISK_INTERVAL * 0.5);

    if (closest) {
      this.artifactRiskTimer += dt;
      if (this.artifactRiskTimer >= CONFIG.DAMAGE.SPILL_RISK_INTERVAL) {
        this.artifactRiskTimer = 0;
        if (onArtifactRiskDamage) {
          onArtifactRiskDamage(closest, this.kind);
        }
      }
    } else {
      this.artifactRiskTimer = Math.max(0, this.artifactRiskTimer - dt * 0.5);
    }
  }
}

/**
 * Hırsız yakalandığında yere düşen çalınmış eser paketi
 * Oyuncu yaklaşıp E tuşuna basınca eseri %50 dayanıklılıkla yerine koyar.
 */
let nextDroppedId = 1;

export class DroppedArtifact {
  constructor(x, y, artifact) {
    this.id = nextDroppedId++;
    this.x = x;
    this.y = y;
    this.artifact = artifact;
    this.bobTimer = 0;
  }
}

/**
 * Gece Fazı Hırsızı
 */
let nextThiefId = 1;

export class Thief {
  constructor(artifacts, day = 1) {
    this.id = nextThiefId++;
    const diff = CONFIG.getDayDifficulty(day);
    // Müzenin karanlık giriş noktalarından birinden sızar
    const spawns = [
      { x: 5.5 * TILE_SIZE, y: 18.5 * TILE_SIZE },
      { x: 28.5 * TILE_SIZE, y: 18.5 * TILE_SIZE },
      { x: 17 * TILE_SIZE, y: 19.3 * TILE_SIZE },
      { x: 5.5 * TILE_SIZE, y: 14.2 * TILE_SIZE },
      { x: 28.5 * TILE_SIZE, y: 14.2 * TILE_SIZE },
    ];
    const sp = spawns[Math.floor(Math.random() * spawns.length)];
    this.x = sp.x;
    this.y = sp.y;
    this.radius = 5;
    this.baseSpeed = diff.thiefBaseSpeed;
    this.fleeSpeed = diff.thiefFleeSpeed;
    this.stealDuration = diff.thiefStealDuration;

    this.dir = 'up';
    this.frame = 0;
    this.animTimer = 0;
    this.stealAnimTimer = 0;

    this.state = 'sneaking'; // sneaking | stealing | panicking | caught
    this.targetArtifact = null;
    this.stolenArtifacts = []; // Bu hırsızın çaldığı eserler (yakalanınca yere düşürür)
    this.path = [];
    this.lit = false;
    this.wasLit = false;
    this.panicTimer = 0;
    this.stepHintTimer = 0.8 + Math.random() * 0.6;
    this.rippleTimer = 0;

    this.pickTarget(artifacts);
  }

  pickTarget(artifacts) {
    const available = artifacts.filter((a) => a.state !== 'stolen');
    if (available.length === 0) return;
    this.targetArtifact = available[Math.floor(Math.random() * available.length)];
    const tx = this.targetArtifact.viewX;
    const ty = this.targetArtifact.viewY - 6;
    this.path = computePath(this.x, this.y, tx, ty);
    this.state = 'sneaking';
  }

  update(dt, mapGrid, artifacts, player, onStepCue, onStolen, onSpotted) {
    if (this.state === 'caught') return;

    // Fener ışığı altına yeni girdiyse panikle!
    if (this.lit) {
      if (!this.wasLit) {
        onSpotted(this);
      }
      this.panicTimer = 1.1; // Işıktan çıksa bile 1.1 sn panikle kaçmaya devam eder
      if (this.targetArtifact && this.state === 'stealing') {
        // Çalma yarıda kesilir ama kısmen geriler
        this.targetArtifact.theftProgress = Math.max(0, this.targetArtifact.theftProgress - 0.15);
      }
      this.state = 'panicking';
    }
    this.wasLit = this.lit;

    // Panik kaçışı
    if (this.panicTimer > 0) {
      this.panicTimer -= dt;
      // Oyuncudan uzaklaş
      const dx = this.x - player.x;
      const dy = this.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      const vx = (dx / dist) * this.fleeSpeed * dt;
      const vy = (dy / dist) * this.fleeSpeed * dt;

      const prevX = this.x;
      const prevY = this.y;
      moveWithSlide(this, vx, vy, mapGrid, artifacts);
      // Köşeye sıkıştıysa yan yöne kaçmayı dene
      if (Math.hypot(this.x - prevX, this.y - prevY) < 0.2) {
        moveWithSlide(this, -vy, vx, mapGrid, artifacts);
      }

      this.animTimer += dt;
      if (this.animTimer >= 0.1) {
        this.animTimer = 0;
        this.frame = (this.frame + 1) % 2;
      }

      if (this.panicTimer <= 0 && !this.lit) {
        this.pickTarget(artifacts);
      }
      return;
    }

    // Karanlıkta ayak sesi & yön ipucu üret
    if (!this.lit) {
      this.stepHintTimer -= dt;
      if (this.stepHintTimer <= 0) {
        this.stepHintTimer = this.state === 'stealing' ? 0.95 : 1.35;
        onStepCue(this);
      }
    }

    // Eser çalma durumu
    if (this.state === 'stealing') {
      if (!this.targetArtifact || this.targetArtifact.state === 'stolen') {
        this.pickTarget(artifacts);
        return;
      }
      this.targetArtifact.theftProgress += dt / this.stealDuration;
      this.stealAnimTimer += dt;
      this.frame = Math.floor(this.stealAnimTimer / 0.22) % 2;

      if (this.targetArtifact.theftProgress >= 1) {
        const stolenArt = this.targetArtifact;
        stolenArt.markStolen();
        this.stolenArtifacts.push(stolenArt);
        onStolen(stolenArt, this);
        this.pickTarget(artifacts);
      }
      return;
    }

    // Gizlice esere sızma
    if (!this.targetArtifact || this.targetArtifact.state === 'stolen') {
      this.pickTarget(artifacts);
      return;
    }

    if (this.path.length === 0) {
      this.state = 'stealing';
      return;
    }

    const wp = this.path[0];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      this.path.shift();
      return;
    }

    const prevX = this.x;
    const prevY = this.y;
    moveWithSlide(this, (dx / dist) * this.baseSpeed * dt, (dy / dist) * this.baseSpeed * dt, mapGrid, artifacts);
    if (Math.hypot(this.x - prevX, this.y - prevY) < 0.05) {
      this.path.shift();
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      this.dir = dx > 0 ? 'right' : 'left';
    } else {
      this.dir = dy > 0 ? 'down' : 'up';
    }

    this.animTimer += dt;
    if (this.animTimer >= 0.16) {
      this.animTimer = 0;
      this.frame = this.frame === 1 ? 2 : 1;
    }
  }
}

/**
 * Gece Fazı Uzaylısı (C: Uzaylı Gecesi)
 * Işınlanarak belirir (1 sn yer uyarısı), UFO çekme ışınıyla eseri havalandırıp çalar,
 * belirli aralıklarla başka noktaya ışınlanır; fener ışığı altında yavaşlar ve ışınlanması gecikir.
 */
let nextAlienId = 1;

const ALIEN_TELEPORT_SPOTS = [
  { x: 6.2 * TILE_SIZE, y: 6.0 * TILE_SIZE },
  { x: 6.2 * TILE_SIZE, y: 12.2 * TILE_SIZE },
  { x: 12.5 * TILE_SIZE, y: 3.4 * TILE_SIZE },
  { x: 21.5 * TILE_SIZE, y: 3.4 * TILE_SIZE },
  { x: 14.3 * TILE_SIZE, y: 12.2 * TILE_SIZE },
  { x: 20.2 * TILE_SIZE, y: 12.2 * TILE_SIZE },
  { x: 27.2 * TILE_SIZE, y: 6.0 * TILE_SIZE },
  { x: 27.2 * TILE_SIZE, y: 12.2 * TILE_SIZE },
  { x: 17.0 * TILE_SIZE, y: 17.5 * TILE_SIZE },
];

export class Alien {
  constructor(artifacts, player = null) {
    this.id = nextAlienId++;
    this.radius = 5;
    this.baseSpeed = 46;
    this.stealDuration = CONFIG.ALIEN_NIGHT.ALIEN_STEAL_TIME;
    this.teleportInterval = CONFIG.ALIEN_NIGHT.ALIEN_TELEPORT_INTERVAL;

    this.state = 'teleporting_in'; // teleporting_in | active | beaming | caught
    this.warnTimer = CONFIG.ALIEN_NIGHT.TELEPORT_WARN_TIME;
    this.teleportTimer = 0;
    this.beepTimer = 0.9 + Math.random() * 0.5;
    this.beamSoundTimer = 0;
    this.animTimer = 0;
    this.frame = 0;

    this.lit = false;
    this.wasLit = false;
    this.targetArtifact = null;
    this.stolenArtifacts = [];
    this.path = [];

    const spot = this._pickTeleportSpot(player);
    this.x = spot.x;
    this.y = spot.y;
    this.pickTarget(artifacts);
  }

  _pickTeleportSpot(player) {
    let candidates = ALIEN_TELEPORT_SPOTS;
    if (player) {
      const far = ALIEN_TELEPORT_SPOTS.filter((p) => Math.hypot(p.x - player.x, p.y - player.y) > 70);
      if (far.length > 0) candidates = far;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    return {
      x: chosen.x + (Math.random() - 0.5) * 10,
      y: chosen.y + (Math.random() - 0.5) * 10,
    };
  }

  pickTarget(artifacts) {
    const available = artifacts.filter((a) => a.state !== 'stolen');
    if (available.length === 0) {
      this.targetArtifact = null;
      return;
    }
    // En yakın 2 eserden birini hedefle
    const sorted = [...available].sort(
      (a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y)
    );
    const pool = sorted.slice(0, Math.min(2, sorted.length));
    this.targetArtifact = pool[Math.floor(Math.random() * pool.length)];
    this.path = computePath(this.x, this.y, this.targetArtifact.viewX, this.targetArtifact.viewY - 4);
  }

  triggerTeleport(artifacts, player, onTeleport) {
    if (this.targetArtifact && this.state === 'beaming') {
      this.targetArtifact.theftProgress = Math.max(0, this.targetArtifact.theftProgress - 0.25);
    }
    const oldX = this.x;
    const oldY = this.y;
    const spot = this._pickTeleportSpot(player);
    this.x = spot.x;
    this.y = spot.y;
    this.state = 'teleporting_in';
    this.warnTimer = CONFIG.ALIEN_NIGHT.TELEPORT_WARN_TIME;
    this.teleportTimer = 0;
    this.pickTarget(artifacts);
    if (onTeleport) onTeleport(this, oldX, oldY);
  }

  update(dt, mapGrid, artifacts, player, callbacks) {
    if (this.state === 'caught') return;
    const { onTeleport, onBeepCue, onStolen, onSpotted, onBeamTick } = callbacks;

    this.animTimer += dt;
    if (this.animTimer >= 0.2) {
      this.animTimer = 0;
      this.frame = (this.frame + 1) % 2;
    }

    // 1. Işınlanma öncesi yer uyarısı (1 sn yeşil halka)
    if (this.state === 'teleporting_in') {
      this.warnTimer -= dt;
      if (this.warnTimer <= 0) {
        this.state = 'active';
        if (onTeleport) onTeleport(this, this.x, this.y, true);
      }
      return;
    }

    // Fener ışığına yeni girdi -> şaşkınlık sesi & uyarısı
    if (this.lit && !this.wasLit) {
      if (onSpotted) onSpotted(this);
    }
    this.wasLit = this.lit;

    // Işık altındaysa ışınlanma sayacı çok yavaş dolar (%72 yavaşlama) — yakalama şansı!
    const teleportRate = this.lit ? CONFIG.ALIEN_NIGHT.LIGHT_SLOW_FACTOR : 1.0;
    // Eser çalarken (beaming) ışınlanma sayacı yalnızca ışık altındaysa işler (kaçma denemesi)
    if (this.state !== 'beaming' || this.lit) {
      this.teleportTimer += dt * teleportRate;
      if (this.teleportTimer >= this.teleportInterval) {
        this.triggerTeleport(artifacts, player, onTeleport);
        return;
      }
    }

    // Karanlıkta gizli iken tuhaf bip sesi + yön oku ipucu
    if (!this.lit) {
      this.beepTimer -= dt;
      if (this.beepTimer <= 0) {
        this.beepTimer = this.state === 'beaming' ? 0.85 : 1.3;
        if (onBeepCue) onBeepCue(this);
      }
    }

    // 2. UFO ışınıyla eser çalma (tractor beam)
    if (this.state === 'beaming') {
      if (!this.targetArtifact || this.targetArtifact.state === 'stolen') {
        this.state = 'active';
        this.pickTarget(artifacts);
        return;
      }
      // Fener ışığı altındaysa çekme ışını da belirgin yavaşlar!
      const beamRate = this.lit ? 0.35 : 1.0;
      this.targetArtifact.theftProgress += (dt * beamRate) / this.stealDuration;

      this.beamSoundTimer -= dt;
      if (this.beamSoundTimer <= 0) {
        this.beamSoundTimer = 0.65;
        if (onBeamTick) onBeamTick(this);
      }

      if (this.targetArtifact.theftProgress >= 1) {
        const stolenArt = this.targetArtifact;
        stolenArt.markStolen();
        this.stolenArtifacts.push(stolenArt);
        if (onStolen) onStolen(stolenArt, this);
        // Çaldıktan sonra hemen başka noktaya ışınlan!
        this.triggerTeleport(artifacts, player, onTeleport);
      }
      return;
    }

    // 3. Hedef esere süzülme (fener altındaysa yavaşlayarak geri çekilir/şaşırır)
    if (this.lit && player) {
      const dx = this.x - player.x;
      const dy = this.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = this.baseSpeed * CONFIG.ALIEN_NIGHT.LIGHT_MOVE_SLOW_FACTOR;
      moveWithSlide(this, (dx / dist) * spd * dt, (dy / dist) * spd * dt, mapGrid, artifacts);
      return;
    }

    if (!this.targetArtifact || this.targetArtifact.state === 'stolen') {
      this.pickTarget(artifacts);
      return;
    }

    if (this.path.length === 0) {
      this.state = 'beaming';
      this.beamSoundTimer = 0;
      return;
    }

    const wp = this.path[0];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 7) {
      this.path.shift();
      return;
    }

    const prevX = this.x;
    const prevY = this.y;
    moveWithSlide(this, (dx / dist) * this.baseSpeed * dt, (dy / dist) * this.baseSpeed * dt, mapGrid, artifacts);
    if (Math.hypot(this.x - prevX, this.y - prevY) < 0.05) {
      this.path.shift();
    }
  }
}

/**
 * Hayalet Gecesi NPC:
 * - Rastgele bir eserin içinden 1.5 sn titreme/ışık uyarısıyla çıkar
 * - Dışarıdayken bağlı eserin dayanıklılığını yavaşça düşürür (eseri çalmaz)
 * - Duvarlardan geçmeden yavaş-hızlı salınımla oyuncuyu kovalar
 * - Yalnızca Özel Ruh Feneri konisi altında emilme çubuğu dolar; dolunca esere geri çekilir
 */
export class Ghost {
  constructor(artifact) {
    this.artifact = artifact;
    this.artifactId = artifact ? artifact.id : null;
    this.x = artifact ? artifact.viewX : 17 * TILE_SIZE;
    this.y = artifact ? artifact.viewY : 10 * TILE_SIZE;
    this.radius = 5;

    this.state = 'emerging'; // 'emerging' | 'haunting' | 'banishing' | 'sealed'
    this.emergeTimer = CONFIG.GHOST_NIGHT.EMERGE_WARN_TIME;
    this.suckProgress = 0; // 0..1
    this.banishTimer = 0;
    this.banishStartX = this.x;
    this.banishStartY = this.y;
    this.respawnTimer = 0;

    this.lit = false;       // Normal veya özel fenerle görünür mü?
    this.spiritLit = false; // Özel ruh feneri konisi altında mı?

    this.pulsePhase = Math.random() * Math.PI * 2;
    this.animTimer = 0;
    this.frame = 0;
    this.suckSoundTimer = 0;
    this.trail = [];
    this.trailTimer = 0;
    this.path = [];
    this.repathTimer = 0;
    this.drainAccum = 0;
  }

  isActiveOutside() {
    return this.state === 'haunting' || this.state === 'emerging';
  }

  serialize() {
    return {
      artifactId: this.artifactId,
      x: Math.round(this.x * 10) / 10,
      y: Math.round(this.y * 10) / 10,
      state: this.state,
      emergeTimer: Math.round(this.emergeTimer * 100) / 100,
      suckProgress: Math.round(this.suckProgress * 100) / 100,
      respawnTimer: Math.round(this.respawnTimer * 10) / 10,
    };
  }

  static fromSaved(saved, artifacts) {
    if (!saved || !saved.artifactId) return null;
    const art = artifacts.find((a) => a.id === saved.artifactId);
    if (!art || art.state === 'stolen') return null;
    const g = new Ghost(art);
    if (typeof saved.x === 'number' && Number.isFinite(saved.x)) g.x = saved.x;
    if (typeof saved.y === 'number' && Number.isFinite(saved.y)) g.y = saved.y;
    if (['emerging', 'haunting', 'sealed'].includes(saved.state)) {
      g.state = saved.state;
    } else if (saved.state === 'banishing') {
      g.state = 'sealed';
      g.respawnTimer = CONFIG.GHOST_NIGHT.GHOST_RESPAWN_DELAY;
    }
    if (typeof saved.emergeTimer === 'number') g.emergeTimer = Math.max(0, saved.emergeTimer);
    if (typeof saved.suckProgress === 'number') g.suckProgress = Math.max(0, Math.min(0.95, saved.suckProgress));
    if (typeof saved.respawnTimer === 'number') g.respawnTimer = Math.max(0, saved.respawnTimer);
    return g;
  }

  update(dt, mapGrid, artifacts, player, callbacks = {}) {
    const {
      onEmerged,
      onReemergeWarn,
      onArtifactDrain,
      onSuckTick,
      onBanishStart,
      onBanished,
      onTouchPlayer,
    } = callbacks;

    this.animTimer += dt;
    if (this.animTimer >= 0.22) {
      this.animTimer = 0;
      this.frame = (this.frame + 1) % 2;
    }
    this.pulsePhase += dt * 2.6;

    // 1) Eserden çıkış uyarısı (1.5 sn titreme + soluk ışık)
    if (this.state === 'emerging') {
      this.emergeTimer -= dt;
      if (this.artifact) {
        this.x = this.artifact.viewX;
        this.y = this.artifact.viewY;
      }
      if (this.emergeTimer <= 0) {
        this.state = 'haunting';
        this.repathTimer = 0;
        if (onEmerged) onEmerged(this);
      }
      return;
    }

    // 2) Spiral animasyonla eserin içine geri çekilme
    if (this.state === 'banishing') {
      this.banishTimer -= dt;
      const total = CONFIG.GHOST_NIGHT.GHOST_BANISH_ANIM_TIME;
      const t = Math.max(0, Math.min(1, 1 - this.banishTimer / total));
      const tx = this.artifact ? this.artifact.x : this.banishStartX;
      const ty = this.artifact ? this.artifact.y : this.banishStartY;
      const spiralR = (1 - t) * 14;
      const ang = t * Math.PI * 4.5;
      this.x = this.banishStartX + (tx - this.banishStartX) * t + Math.cos(ang) * spiralR;
      this.y = this.banishStartY + (ty - this.banishStartY) * t + Math.sin(ang) * spiralR;

      if (this.banishTimer <= 0) {
        this.state = 'sealed';
        this.suckProgress = 0;
        this.trail = [];
        this.respawnTimer = CONFIG.GHOST_NIGHT.GHOST_RESPAWN_DELAY;
        if (this.artifact) {
          this.x = this.artifact.viewX;
          this.y = this.artifact.viewY;
        }
        if (onBanished) onBanished(this);
      }
      return;
    }

    // 3) Eserin içinde sakin bekliyor — bir süre sonra tekrar çıkabilir
    if (this.state === 'sealed') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0 && this.artifact && this.artifact.state !== 'stolen') {
        this.state = 'emerging';
        this.emergeTimer = CONFIG.GHOST_NIGHT.EMERGE_WARN_TIME;
        this.suckProgress = 0;
        this.x = this.artifact.viewX;
        this.y = this.artifact.viewY;
        if (onReemergeWarn) onReemergeWarn(this);
      }
      return;
    }

    // 4) Aktif kovalama & bağlı eseri zayıflatma ('haunting')
    if (this.artifact && this.artifact.state !== 'stolen' && this.artifact.durability > 1) {
      const drain = CONFIG.GHOST_NIGHT.GHOST_ARTIFACT_DRAIN * dt;
      this.artifact.durability = Math.max(1, this.artifact.durability - drain);
      if (this.artifact.durability < CONFIG.ARTIFACT.MAX_DURABILITY) {
        this.artifact.state = 'damaged';
      }
      this.drainAccum += drain;
      if (this.drainAccum >= 1) {
        this.drainAccum = 0;
        if (onArtifactDrain) onArtifactDrain(this.artifact);
      }
    }

    // Özel Ruh Feneri emilme çubuğu (yalnızca spiritLit iken dolar, çıkınca yavaş düşer)
    if (this.spiritLit) {
      this.suckProgress = Math.min(1, this.suckProgress + dt / CONFIG.GHOST_NIGHT.GHOST_SUCK_TIME);
      this.suckSoundTimer -= dt;
      if (this.suckSoundTimer <= 0) {
        this.suckSoundTimer = 0.22;
        if (onSuckTick) onSuckTick(this);
      }
      if (this.suckProgress >= 1) {
        this.state = 'banishing';
        this.banishTimer = CONFIG.GHOST_NIGHT.GHOST_BANISH_ANIM_TIME;
        this.banishStartX = this.x;
        this.banishStartY = this.y;
        this.path = [];
        if (onBanishStart) onBanishStart(this);
        return;
      }
    } else if (this.suckProgress > 0) {
      this.suckSoundTimer = 0;
      this.suckProgress = Math.max(0, this.suckProgress - CONFIG.GHOST_NIGHT.GHOST_SUCK_DECAY_RATE * dt);
    }

    // Yavaş-hızlı salınımlı kovalama (duvarlardan geçmez — computePath + moveWithSlide)
    if (player) {
      const osc = 0.5 + 0.5 * Math.sin(this.pulsePhase);
      let spd = CONFIG.GHOST_NIGHT.GHOST_SLOW_SPEED +
        osc * (CONFIG.GHOST_NIGHT.GHOST_SURGE_SPEED - CONFIG.GHOST_NIGHT.GHOST_SLOW_SPEED);
      if (this.spiritLit) {
        spd *= CONFIG.GHOST_NIGHT.GHOST_LIGHT_SLOW_FACTOR;
      }

      const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
      this.repathTimer -= dt;
      if (this.repathTimer <= 0) {
        this.repathTimer = 0.65;
        if (hasLineOfSight(this.x, this.y, player.x, player.y, mapGrid)) {
          this.path = [{ x: player.x, y: player.y }];
        } else {
          this.path = computePath(this.x, this.y, player.x, player.y);
        }
      }

      let targetX = player.x;
      let targetY = player.y;
      if (this.path.length > 0) {
        const wp = this.path[0];
        if (Math.hypot(wp.x - this.x, wp.y - this.y) < 8) {
          this.path.shift();
        }
        if (this.path.length > 0) {
          targetX = this.path[0].x;
          targetY = this.path[0].y;
        }
      }

      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        moveWithSlide(this, (dx / d) * spd * dt, (dy / d) * spd * dt, mapGrid, artifacts);
      }

      // Kuyruk/iz noktaları
      this.trailTimer += dt;
      if (this.trailTimer >= 0.09) {
        this.trailTimer = 0;
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 5) this.trail.shift();
      }

      // Oyuncuya dokunma kontrolü
      if (distToPlayer <= CONFIG.GHOST_NIGHT.GHOST_TOUCH_RANGE && player.ghostTouchImmunity <= 0) {
        if (onTouchPlayer) onTouchPlayer(this);
      }
    }
  }
}

/**
 * İki nokta arasında duvar engel olup olmadığını kontrol eder (fener ışığı için kısa raycast)
 */
export function hasLineOfSight(x0, y0, x1, y1, mapGrid) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 6));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const cx = Math.floor((x0 + (x1 - x0) * t) / TILE_SIZE);
    const cy = Math.floor((y0 + (y1 - y0) * t) / TILE_SIZE);
    if (cy < 0 || cy >= MAP_ROWS || cx < 0 || cx >= MAP_COLS) return false;
    if (mapGrid[cy][cx] === TILE.WALL) return false;
  }
  return true;
}

/** Müze haritası zemin ve duvarlarını tek bir offscreen canvas'a önbellekler (60 FPS için çok hızlı) */
export function renderMapToCanvas(mapData) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d');
  const { grid } = mapData;

  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const t = grid[r][c];

      if (t === TILE.WALL) {
        // Üst duvar kapağı + alt süpürgelik derinliği
        ctx.fillStyle = PALETTE.indigo;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.slate;
        ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 5);
        // Eğer güneyde zemin varsa ön cephe duvarı çiz
        if (r + 1 < MAP_ROWS && grid[r + 1][c] !== TILE.WALL) {
          ctx.fillStyle = PALETTE.stoneDark;
          ctx.fillRect(x, y + 8, TILE_SIZE, 6);
          ctx.fillStyle = PALETTE.wood;
          ctx.fillRect(x, y + 14, TILE_SIZE, 2);
          ctx.fillStyle = PALETTE.goldDark;
          ctx.fillRect(x, y + 7, TILE_SIZE, 1);
        }
      } else if (t === TILE.FLOOR_MARBLE) {
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = alt ? PALETTE.parchment : PALETTE.stone;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.stoneDark;
        ctx.fillRect(x, y + TILE_SIZE - 1, TILE_SIZE, 1);
        ctx.fillRect(x + TILE_SIZE - 1, y, 1, TILE_SIZE);
      } else if (t === TILE.FLOOR_WOOD) {
        ctx.fillStyle = PALETTE.oak;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.wood;
        ctx.fillRect(x, y + 4, TILE_SIZE, 1);
        ctx.fillRect(x, y + 12, TILE_SIZE, 1);
        ctx.fillRect(x + ((r % 2) * 8), y, 1, TILE_SIZE);
      } else if (t === TILE.FLOOR_CARPET) {
        ctx.fillStyle = PALETTE.crimson;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.red;
        ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = PALETTE.goldDark;
          ctx.fillRect(x + 7, y + 7, 2, 2);
        }
      } else if (t === TILE.FLOOR_LOBBY) {
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = alt ? PALETTE.stone : PALETTE.stoneDark;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.parchment;
        ctx.fillRect(x + 1, y + 1, 2, 2);
      } else if (t === TILE.ENTRANCE) {
        ctx.fillStyle = PALETTE.navy;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(x, y + 2, TILE_SIZE, 2);
        ctx.fillRect(x, y + 12, TILE_SIZE, 2);
      }
    }
  }

  return canvas;
}
