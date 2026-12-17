/**
 * js/sprites.js
 * Sınırlı 30 renkli pixel art paleti ve kodla üretilen tüm sprite'lar.
 * Harici görsel dosyası kullanılmaz; tüm karakterler, ziyaretçiler, hırsızlar,
 * eserler ve ikonlar başlangıçta offscreen canvas'lara önbelleklenir.
 */

// 30 Renklik Sınırlı Pixel Art Paleti (≤32 renk kuralına tam uyumlu)
export const PALETTE = {
  black: '#0b0a14',      // 1  - Kontur / gece karanlığı
  indigo: '#1b182e',     // 2  - Koyu gölge / hırsız kıyafeti
  slate: '#2e2a4a',      // 3  - Koyu lacivert pantolon
  navy: '#3f4b78',       // 4  - Görevli üniforması ana renk
  navyLight: '#5c75b0',  // 5  - Üniforma parlaklık / cam
  cyan: '#8ab4e8',       // 6  - Açık mavi / elmas / vitrin camı
  ice: '#d8eef8',        // 7  - Cam parıltısı / mermer açık
  white: '#ffffff',      // 8  - Saf beyaz / kemik / göz akı
  parchment: '#e8dcc4',  // 9  - Sıcak mermer zemin açık
  stone: '#cfc0a4',      // 10 - Mermer zemin koyu / heykel
  stoneDark: '#a69276',  // 11 - Taş gölge / duvar gölgesi
  wood: '#78624d',       // 12 - Koyu ahşap / kahverengi saç
  oak: '#a8794c',        // 13 - Sıcak ahşap / çerçeve gölge
  goldDark: '#d99f5b',   // 14 - Pirinç / altın gölge / sarı saç
  gold: '#f5d26b',       // 15 - Parlak altın / rozet / ünlem
  red: '#e05a47',        // 16 - Kırmızı kadife / kordon / tehlike
  crimson: '#9e2b2b',    // 17 - Koyu kırmızı halı
  green: '#4b9e63',      // 18 - Zümrüt yeşil / bitki / şarj
  lime: '#7ad17b',       // 19 - Parlak yeşil / başarı
  forest: '#2a5c46',     // 20 - Koyu yaprak / zeytin üniforma
  skinLight: '#f4c8a6',  // 21 - Açık ten
  skinTan: '#d99b72',    // 22 - Buğday ten
  skinWarm: '#9c6142',   // 23 - Bronz/esmer ten
  skinDeep: '#5e3827',   // 24 - Koyu ten / koyu kahve saç
  ginger: '#c9542b',     // 25 - Kızıl saç / antik vazo
  purple: '#8a56a8',     // 26 - Mor aksesuar / saç / turist
  pink: '#e884a4',       // 27 - Pembe / çocuk tişört
  teal: '#47b5b0',       // 28 - Turkuaz üniforma detay / kapüşonlu
  orange: '#f28c38',     // 29 - Turuncu / gün batımı
  gray: '#635f73',       // 30 - Nötr gri / kaide / kemik gölge
};

/**
 * Karakter matrisi (string dizisi) -> offscreen pixel canvas dönüştürücü
 */
export function renderMatrix(rows, colorMap) {
  const height = rows.length;
  const width = rows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  for (let y = 0; y < height; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = colorMap[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/**
 * 6 Distinct Görevli Karakter Tanımı
 * Her biri görevli üniforması giyer; saç, ten, üniforma detayı ve aksesuarla ayırt edilir.
 */
export const GUARD_CHARACTERS = [
  {
    id: 'ali',
    name: 'ALİ',
    trait: 'Bıyık • Altın Kravat',
    skin: PALETTE.skinLight,
    hair: PALETTE.wood,
    uniform: PALETTE.navy,
    uniformLight: PALETTE.navyLight,
    trim: PALETTE.gold,
    cap: PALETTE.navy,
    capAccent: PALETTE.gold,
    pants: PALETTE.slate,
    accessory: 'mustache',
    hairStyle: 'short',
  },
  {
    id: 'selin',
    name: 'SELİN',
    trait: 'Gözlük • At Kuyruğu',
    skin: PALETTE.skinTan,
    hair: PALETTE.black,
    uniform: PALETTE.navy,
    uniformLight: PALETTE.teal,
    trim: PALETTE.teal,
    cap: PALETTE.slate,
    capAccent: PALETTE.cyan,
    pants: PALETTE.indigo,
    accessory: 'glasses',
    hairStyle: 'ponytail',
  },
  {
    id: 'kerem',
    name: 'KEREM',
    trait: 'Kızıl Saç • Telsiz',
    skin: PALETTE.skinLight,
    hair: PALETTE.ginger,
    uniform: PALETTE.forest,
    uniformLight: PALETTE.green,
    trim: PALETTE.gold,
    cap: PALETTE.forest,
    capAccent: PALETTE.gold,
    pants: PALETTE.slate,
    accessory: 'radio',
    hairStyle: 'curly',
  },
  {
    id: 'zeynep',
    name: 'ZEYNEP',
    trait: 'Kırmızı Fular • Küt',
    skin: PALETTE.skinTan,
    hair: PALETTE.skinDeep,
    uniform: PALETTE.navy,
    uniformLight: PALETTE.navyLight,
    trim: PALETTE.red,
    cap: PALETTE.navy,
    capAccent: PALETTE.white,
    pants: PALETTE.slate,
    accessory: 'scarf',
    hairStyle: 'bob',
  },
  {
    id: 'mert',
    name: 'MERT',
    trait: 'Güneş Gözlüğü • Sarı',
    skin: PALETTE.skinWarm,
    hair: PALETTE.gold,
    uniform: PALETTE.slate,
    uniformLight: PALETTE.navyLight,
    trim: PALETTE.orange,
    cap: PALETTE.indigo,
    capAccent: PALETTE.gold,
    pants: PALETTE.indigo,
    accessory: 'shades',
    hairStyle: 'spiky',
  },
  {
    id: 'ece',
    name: 'ECE',
    trait: 'Mor Saç • Düdük İpi',
    skin: PALETTE.skinLight,
    hair: PALETTE.purple,
    uniform: PALETTE.navy,
    uniformLight: PALETTE.cyan,
    trim: PALETTE.pink,
    cap: PALETTE.purple,
    capAccent: PALETTE.gold,
    pants: PALETTE.slate,
    accessory: 'whistle',
    hairStyle: 'side',
  },
];

/**
 * Prosedürel ama tam piksel kontrollü insan sprite çizici (16x18)
 * Görevli, ziyaretçi ve hırsızlar için 4 yön x 3 yürüyüş karesi + nefes/göz kırpma üretir.
 */
function buildCharacterCanvas(cfg, dir = 'down', frame = 0, options = {}) {
  const {
    blink = false,
    breath = false,
    panic = false,
    hasDrink = false,
    carryItem = null,
    slipping = false,
    purseRaised = false,
  } = options;
  const item = carryItem || (hasDrink ? 'drink' : null);
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 18;
  const ctx = c.getContext('2d');

  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  // Kayıp düşme animasyonu (yerde oturmuş / bacaklar havada)
  if (slipping) {
    px(2, 14, 'rgba(11,10,20,0.45)', 12, 3);
    // Bacaklar yana açılmış
    px(1, 12, cfg.pants, 4, 2);
    px(11, 12, cfg.pants, 4, 2);
    // Gövde yerde
    px(4, 10, PALETTE.black, 8, 5);
    px(5, 11, cfg.uniform, 6, 3);
    // Kafa yana yatık + yıldız
    px(5, 5, PALETTE.black, 7, 6);
    px(6, 6, cfg.skin, 5, 4);
    px(6, 6, cfg.hair, 5, 2);
    px(7, 8, PALETTE.black, 1, 1);
    px(9, 8, PALETTE.black, 1, 1);
    // Baş üstü küçük dönen yıldızlar
    px(frame % 2 === 0 ? 3 : 4, 3, PALETTE.gold, 2, 1);
    px(frame % 2 === 0 ? 11 : 10, 3, PALETTE.gold, 2, 1);
    return c;
  }

  // Nefes veya yürüyüş dikey salınımı (teyze hafif kambur yürür)
  const hunch = cfg.hunched ? 1 : 0;
  const bobY = (frame === 1 || frame === 2) ? 1 : (breath ? 1 : 0);
  const headY = 1 + bobY + hunch;
  const bodyY = 9 + bobY;
  const legY = 14;

  // Zemin gölgesi
  px(4, 16, 'rgba(11,10,20,0.45)', 8, 2);

  // --- BACAKLAR & AYAKKABILAR ---
  const stepL = frame === 1 ? -1 : (frame === 2 ? 1 : 0);
  const stepR = -stepL;
  if (dir === 'left' || dir === 'right') {
    px(6 + stepL, legY, cfg.pants, 3, 2);
    px(6 + stepL, legY + 2, PALETTE.black, 3, 1);
    px(7 + stepR, legY, cfg.pants, 3, 2);
    px(7 + stepR, legY + 2, PALETTE.black, 3, 1);
  } else {
    px(5, legY + (stepL > 0 ? 1 : 0), cfg.pants, 3, 2);
    px(5, legY + 2, PALETTE.black, 3, 1);
    px(8, legY + (stepR > 0 ? 1 : 0), cfg.pants, 3, 2);
    px(8, legY + 2, PALETTE.black, 3, 1);
  }

  // --- GÖVDE (Üniforma veya Kıyafet) ---
  px(4, bodyY, PALETTE.black, 8, 5); // dış kontur
  px(5, bodyY, cfg.uniform, 6, 4);
  // Omuz parlaklığı / apolet
  px(5, bodyY, cfg.uniformLight, 2, 1);
  px(9, bodyY, cfg.uniformLight, 2, 1);
  // Kemer
  px(5, bodyY + 4, PALETTE.black, 6, 1);
  if (cfg.isGuard) {
    px(7, bodyY + 4, PALETTE.gold, 2, 1); // kemer tokası
  }

  // Ön cephe detayları (rozet, kravat, fular, kamera vb.)
  if (dir === 'down') {
    if (cfg.isGuard) {
      px(7, bodyY + 1, cfg.trim, 2, 3); // kravat / şerit
      px(9, bodyY + 1, PALETTE.gold, 1, 1); // görevli rozeti
    } else if (cfg.shirtAccent) {
      px(6, bodyY + 1, cfg.shirtAccent, 4, 2);
    }
    if (cfg.accessory === 'scarf') {
      px(5, bodyY, PALETTE.red, 6, 1);
      px(9, bodyY + 1, PALETTE.red, 2, 2);
    }
    if (cfg.accessory === 'whistle') {
      px(6, bodyY + 1, PALETTE.pink, 1, 2);
      px(7, bodyY + 2, PALETTE.gold, 1, 1);
    }
    if (cfg.accessory === 'camera') {
      px(7, bodyY + 1, PALETTE.black, 3, 2);
      px(8, bodyY + 1, PALETTE.cyan, 1, 1);
    }
  } else if (dir === 'up') {
    // Sırt detayı (öğrenci sırt çantası veya görevli sırt şeridi)
    if (cfg.accessory === 'backpack') {
      px(5, bodyY + 1, cfg.backpackColor || PALETTE.orange, 6, 3);
      px(6, bodyY + 1, PALETTE.gold, 4, 1);
    } else if (cfg.isGuard) {
      px(6, bodyY + 1, cfg.trim, 4, 1);
    }
  }

  // --- KOLLAR ---
  if (panic) {
    // Panik animasyonu (kollar havada!)
    px(2, bodyY - 2, cfg.uniform, 2, 3);
    px(2, bodyY - 3, cfg.skin, 2, 1);
    px(12, bodyY - 2, cfg.uniform, 2, 3);
    px(12, bodyY - 3, cfg.skin, 2, 1);
  } else if (purseRaised) {
    // Teyze çantayı kafasının üstüne kaldırmış vurmaya hazırlanıyor!
    px(2, bodyY + 1, cfg.uniform, 2, 3);
    px(2, bodyY + 3, cfg.skin, 2, 1);
    px(11, bodyY - 4, cfg.uniform, 2, 4);
    px(11, bodyY - 5, cfg.skin, 2, 1);
    // Havada büyük çanta
    const pShift = frame % 2 === 0 ? 0 : -1;
    px(10, 0 + pShift, PALETTE.black, 6, 6);
    px(11, 1 + pShift, PALETTE.crimson, 4, 4);
    px(12, 2 + pShift, PALETTE.gold, 2, 1);
  } else {
    const armSwing = frame === 1 ? 1 : (frame === 2 ? -1 : 0);
    px(3, bodyY + 1 + (dir === 'down' || dir === 'up' ? armSwing : 0), cfg.uniform, 2, 3);
    px(3, bodyY + 3 + (dir === 'down' || dir === 'up' ? armSwing : 0), cfg.skin, 2, 1);
    px(11, bodyY + 1 - (dir === 'down' || dir === 'up' ? armSwing : 0), cfg.uniform, 2, 3);
    px(11, bodyY + 3 - (dir === 'down' || dir === 'up' ? armSwing : 0), cfg.skin, 2, 1);
    // Yaşlı teyzenin elindeki büyük çanta
    if (cfg.hasPurse) {
      const pxPos = dir === 'left' ? 0 : 11;
      const pyPos = bodyY + 2 - (dir === 'down' || dir === 'up' ? armSwing : 0);
      px(pxPos, pyPos, PALETTE.black, 5, 5);
      px(pxPos + 1, pyPos + 1, PALETTE.crimson, 3, 3);
      px(pxPos + 2, pyPos + 1, PALETTE.gold, 1, 1);
    }
  }

  // Elinde içecek bardağı veya yiyecek (sandviç/kurabiye)
  if (item === 'drink') {
    const dx = dir === 'left' ? 1 : 12;
    const dy = bodyY + 1;
    px(dx, dy, PALETTE.white, 3, 4);
    px(dx + 1, dy - 1, PALETTE.red, 1, 2); // pipet
    px(dx, dy + 1, PALETTE.cyan, 3, 2);    // içecek şeridi
  } else if (item === 'food') {
    const dx = dir === 'left' ? 1 : 11;
    const dy = bodyY + 1;
    px(dx, dy, PALETTE.goldDark, 4, 1);    // üst ekmek
    px(dx, dy + 1, PALETTE.lime, 4, 1);    // marul
    px(dx, dy + 2, PALETTE.red, 4, 1);     // domates/iç
    px(dx, dy + 3, PALETTE.goldDark, 4, 1);// alt ekmek
  }

  // --- KAFA ---
  px(4, headY + 1, PALETTE.black, 8, 7); // kafa konturu
  px(5, headY + 2, cfg.skin, 6, 5);      // yüz / kafa derisi

  // Saç stilleri (şapka altı veya şapkasız)
  if (dir === 'up') {
    px(5, headY + 2, cfg.hair, 6, 5);
  } else {
    px(5, headY + 2, cfg.hair, 6, 2);
    if (cfg.hairStyle === 'bob') {
      px(4, headY + 3, cfg.hair, 1, 4);
      px(11, headY + 3, cfg.hair, 1, 4);
    } else if (cfg.hairStyle === 'ponytail') {
      px(4, headY + 3, cfg.hair, 1, 3);
      px(11, headY + 3, cfg.hair, 2, 4); // yandan taşan at kuyruğu
    } else if (cfg.hairStyle === 'curly') {
      px(4, headY + 2, cfg.hair, 1, 3);
      px(11, headY + 2, cfg.hair, 1, 3);
      px(5, headY + 1, cfg.hair, 6, 1);
    } else if (cfg.hairStyle === 'spiky') {
      px(5, headY + 1, cfg.hair, 1, 2);
      px(8, headY + 1, cfg.hair, 2, 2);
      px(11, headY + 2, cfg.hair, 1, 2);
    } else if (cfg.hairStyle === 'side') {
      px(4, headY + 3, cfg.hair, 2, 3);
      px(10, headY + 2, cfg.hair, 2, 2);
    } else if (cfg.hairStyle === 'bun') {
      // Gri topuz saç (teyze)
      px(5, headY - 1, PALETTE.black, 6, 3);
      px(6, headY - 1, cfg.hair, 4, 2);
      px(4, headY + 2, cfg.hair, 1, 3);
      px(11, headY + 2, cfg.hair, 1, 3);
    }
  }
  if (dir === 'up' && cfg.hairStyle === 'bun') {
    px(5, headY - 1, PALETTE.black, 6, 3);
    px(6, headY - 1, cfg.hair, 4, 2);
  }

  // --- ŞAPKA / MASKELER ---
  if (cfg.isThief) {
    // Siyah kar maskesi
    px(4, headY + 1, PALETTE.indigo, 8, 7);
    px(5, headY + 1, PALETTE.black, 6, 1);
    if (dir !== 'up') {
      // Sadece göz açıklığı
      px(5, headY + 4, cfg.skin, 6, 2);
    }
  } else if (cfg.cap) {
    // Görevli kasketi veya turist şapkası
    px(4, headY, PALETTE.black, 8, 3);
    px(5, headY, cfg.cap, 6, 2);
    if (dir === 'down') {
      px(4, headY + 2, PALETTE.black, 8, 1); // şapka siperliği
      px(7, headY + 1, cfg.capAccent || PALETTE.gold, 2, 1); // şapka arması
    } else if (dir === 'left') {
      px(3, headY + 2, PALETTE.black, 6, 1);
      px(5, headY + 1, cfg.capAccent || PALETTE.gold, 1, 1);
    } else if (dir === 'right') {
      px(7, headY + 2, PALETTE.black, 6, 1);
      px(10, headY + 1, cfg.capAccent || PALETTE.gold, 1, 1);
    }
  }

  // --- YÜZ İFADELERİ & AKSESUARLAR ---
  if (dir === 'down') {
    if (!blink) {
      px(6, headY + 4, PALETTE.black, 1, 2);
      px(9, headY + 4, PALETTE.black, 1, 2);
      if (cfg.isThief) {
        px(6, headY + 4, PALETTE.white, 1, 1);
        px(9, headY + 4, PALETTE.white, 1, 1);
      }
    } else {
      // Göz kırpma çizgisi
      px(6, headY + 5, PALETTE.black, 1, 1);
      px(9, headY + 5, PALETTE.black, 1, 1);
    }

    if (cfg.accessory === 'glasses') {
      px(5, headY + 4, PALETTE.cyan, 3, 2);
      px(8, headY + 4, PALETTE.cyan, 3, 2);
      px(6, headY + 4, PALETTE.black, 1, 1);
      px(9, headY + 4, PALETTE.black, 1, 1);
    } else if (cfg.accessory === 'shades') {
      px(5, headY + 4, PALETTE.black, 6, 2);
      px(6, headY + 4, PALETTE.cyan, 1, 1);
      px(9, headY + 4, PALETTE.cyan, 1, 1);
    } else if (cfg.accessory === 'mustache') {
      px(6, headY + 6, cfg.hair, 4, 1);
    } else if (cfg.accessory === 'radio') {
      px(11, headY + 4, PALETTE.black, 1, 2);
      px(11, headY + 3, PALETTE.lime, 1, 1);
    }
  } else if (dir === 'left') {
    if (!blink) px(5, headY + 4, PALETTE.black, 1, 2);
    if (cfg.accessory === 'shades') px(4, headY + 4, PALETTE.black, 3, 2);
    if (cfg.accessory === 'glasses') px(4, headY + 4, PALETTE.cyan, 2, 2);
  } else if (dir === 'right') {
    if (!blink) px(10, headY + 4, PALETTE.black, 1, 2);
    if (cfg.accessory === 'shades') px(9, headY + 4, PALETTE.black, 3, 2);
    if (cfg.accessory === 'glasses') px(10, headY + 4, PALETTE.cyan, 2, 2);
  }

  return c;
}

/** Ziyaretçi Tipleri */
export const VISITOR_ARCHETYPES = [
  {
    id: 'child',
    label: 'Çocuk',
    skin: PALETTE.skinLight,
    hair: PALETTE.oak,
    uniform: PALETTE.pink,
    uniformLight: PALETTE.white,
    shirtAccent: PALETTE.gold,
    pants: PALETTE.navy,
    cap: PALETTE.red,
    capAccent: PALETTE.white,
    hairStyle: 'short',
    scale: 0.88,
  },
  {
    id: 'elder',
    label: 'Yaşlı Ziyaretçi',
    skin: PALETTE.skinLight,
    hair: PALETTE.ice,
    uniform: PALETTE.wood,
    uniformLight: PALETTE.oak,
    shirtAccent: PALETTE.parchment,
    pants: PALETTE.gray,
    cap: null,
    accessory: 'glasses',
    hairStyle: 'short',
    scale: 1,
  },
  {
    id: 'tourist',
    label: 'Turist',
    skin: PALETTE.skinTan,
    hair: PALETTE.goldDark,
    uniform: PALETTE.purple,
    uniformLight: PALETTE.pink,
    shirtAccent: PALETTE.gold,
    pants: PALETTE.stoneDark,
    cap: PALETTE.gold,
    capAccent: PALETTE.red,
    accessory: 'camera',
    hairStyle: 'short',
    scale: 1,
  },
  {
    id: 'student',
    label: 'Öğrenci',
    skin: PALETTE.skinWarm,
    hair: PALETTE.black,
    uniform: PALETTE.teal,
    uniformLight: PALETTE.cyan,
    shirtAccent: PALETTE.white,
    pants: PALETTE.slate,
    cap: null,
    accessory: 'backpack',
    hairStyle: 'curly',
    scale: 1,
  },
];

/** Özel Ziyaretçi Tipleri (Yaşlı Teyze, Okul Gezisi Çocukları, Öğretmen) */
export const SPECIAL_VISITOR_ARCHETYPES = [
  {
    id: 'granny',
    label: 'Yaşlı Teyze',
    skin: PALETTE.skinLight,
    hair: PALETTE.ice,
    uniform: PALETTE.purple,
    uniformLight: PALETTE.crimson,
    shirtAccent: PALETTE.pink,
    pants: PALETTE.indigo,
    cap: null,
    accessory: 'glasses',
    hairStyle: 'bun',
    hunched: true,
    hasPurse: true,
    scale: 1,
  },
  {
    id: 'teacher',
    label: 'Öğretmen',
    skin: PALETTE.skinTan,
    hair: PALETTE.wood,
    uniform: PALETTE.forest,
    uniformLight: PALETTE.green,
    shirtAccent: PALETTE.parchment,
    pants: PALETTE.slate,
    cap: null,
    accessory: 'glasses',
    hairStyle: 'bob',
    scale: 1.04,
  },
  {
    id: 'schoolkid_0',
    label: 'Öğrenci Çocuk',
    skin: PALETTE.skinLight,
    hair: PALETTE.wood,
    uniform: PALETTE.gold,
    uniformLight: PALETTE.white,
    shirtAccent: PALETTE.teal,
    pants: PALETTE.navy,
    cap: PALETTE.teal,
    capAccent: PALETTE.gold,
    accessory: 'backpack',
    backpackColor: PALETTE.red,
    hairStyle: 'short',
    scale: 0.84,
  },
  {
    id: 'schoolkid_1',
    label: 'Öğrenci Çocuk',
    skin: PALETTE.skinTan,
    hair: PALETTE.black,
    uniform: PALETTE.pink,
    uniformLight: PALETTE.white,
    shirtAccent: PALETTE.purple,
    pants: PALETTE.slate,
    cap: null,
    accessory: 'backpack',
    backpackColor: PALETTE.gold,
    hairStyle: 'ponytail',
    scale: 0.84,
  },
  {
    id: 'schoolkid_2',
    label: 'Öğrenci Çocuk',
    skin: PALETTE.skinWarm,
    hair: PALETTE.ginger,
    uniform: PALETTE.orange,
    uniformLight: PALETTE.gold,
    shirtAccent: PALETTE.white,
    pants: PALETTE.navy,
    cap: PALETTE.green,
    capAccent: PALETTE.white,
    accessory: 'backpack',
    backpackColor: PALETTE.cyan,
    hairStyle: 'spiky',
    scale: 0.84,
  },
];

/** Küçük Yeşil Pixel Uzaylı Sprite'ları (16x18, normal süzülme & fener altında şaşırma) */
function buildAlienSprite(frame = 0, dazed = false) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 18;
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  const bob = frame % 2 === 0 ? 0 : 1;

  // Hafif yeşil yer parıltısı
  px(3, 15, 'rgba(122, 209, 123, 0.38)', 10, 2);

  // Küçük bacaklar
  px(5, 13 + bob, PALETTE.green, 2, 2);
  px(9, 13 + bob, PALETTE.green, 2, 2);

  // İnce yeşil gövde
  px(5, 9 + bob, PALETTE.black, 6, 5);
  px(6, 10 + bob, PALETTE.green, 4, 3);
  px(7, 10 + bob, PALETTE.lime, 2, 2);

  // Kollar (şaşırmışsa havada)
  if (dazed) {
    px(3, 7 + bob, PALETTE.lime, 2, 3);
    px(11, 7 + bob, PALETTE.lime, 2, 3);
  } else {
    px(3, 10 + bob, PALETTE.green, 2, 2);
    px(11, 10 + bob, PALETTE.green, 2, 2);
  }

  // Büyük oval uzaylı kafası
  px(3, 1 + bob, PALETTE.black, 10, 8);
  px(4, 2 + bob, PALETTE.lime, 8, 6);
  px(5, 1 + bob, PALETTE.lime, 6, 1);
  px(5, 8 + bob, PALETTE.green, 6, 1);

  // Antenler
  px(4, 0 + bob, PALETTE.lime, 1, 2);
  px(11, 0 + bob, PALETTE.lime, 1, 2);

  // Kocaman siyah badem gözler
  px(4, 4 + bob, PALETTE.black, 3, 3);
  px(9, 4 + bob, PALETTE.black, 3, 3);
  px(5, 4 + bob, dazed ? PALETTE.gold : PALETTE.white, 1, 1);
  px(10, 4 + bob, dazed ? PALETTE.gold : PALETTE.white, 1, 1);

  return c;
}

/** Yarı Saydam Pixel Hayalet Sprite'ı (16x18, dalgalı alt kenar + parlayan gözler + ruh feneri yanma karesi) */
function buildGhostSprite(frame = 0, burning = false) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 18;
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  const bob = frame % 2 === 0 ? 0 : 1;
  const bodyOuter = burning ? PALETTE.white : PALETTE.cyan;
  const bodyInner = burning ? PALETTE.ice : PALETTE.white;
  const shade = burning ? PALETTE.cyan : PALETTE.ice;

  // Hafif soğuk alt gölge / süzülme halkası
  px(4, 16, 'rgba(91, 179, 209, 0.25)', 8, 2);

  // Yuvarlak hayalet başı ve gövdesi
  px(5, 1 + bob, bodyOuter, 6, 1);
  px(4, 2 + bob, bodyOuter, 8, 1);
  px(3, 3 + bob, bodyOuter, 10, 10);

  // İç parıltı katmanı
  px(5, 2 + bob, bodyInner, 6, 1);
  px(4, 3 + bob, bodyInner, 8, 9);
  px(5, 4 + bob, shade, 6, 2);

  // Dalgalı alt kenar (frame 0 ve 1 arasında dalgalanır)
  if (frame % 2 === 0) {
    px(3, 13 + bob, bodyOuter, 2, 2);
    px(6, 13 + bob, bodyInner, 4, 2);
    px(11, 13 + bob, bodyOuter, 2, 2);
    px(4, 15 + bob, shade, 1, 1);
    px(7, 15 + bob, shade, 2, 1);
    px(11, 15 + bob, shade, 1, 1);
  } else {
    px(4, 13 + bob, bodyOuter, 2, 2);
    px(7, 13 + bob, bodyInner, 2, 2);
    px(10, 13 + bob, bodyOuter, 2, 2);
    px(3, 14 + bob, shade, 1, 1);
    px(8, 15 + bob, shade, 1, 1);
    px(12, 14 + bob, shade, 1, 1);
  }

  // Parlayan gözler & hayalet ağzı
  px(5, 5 + bob, PALETTE.indigo, 2, 3);
  px(9, 5 + bob, PALETTE.indigo, 2, 3);
  px(5, 5 + bob, burning ? PALETTE.gold : PALETTE.white, 1, 1);
  px(9, 5 + bob, burning ? PALETTE.gold : PALETTE.white, 1, 1);
  if (burning) {
    // Ruh feneri altında acı/sönme kıvılcımları ve şaşkın ağız
    px(7, 9 + bob, PALETTE.indigo, 2, 2);
    px(2, 4 + bob, PALETTE.white, 1, 1);
    px(13, 6 + bob, PALETTE.cyan, 1, 1);
    px(2, 10 + bob, PALETTE.cyan, 1, 1);
  } else {
    px(7, 9 + bob, PALETTE.indigo, 2, 1);
  }

  return c;
}

const THIEF_CONFIG = {
  isThief: true,
  skin: PALETTE.skinTan,
  hair: PALETTE.black,
  uniform: PALETTE.indigo,
  uniformLight: PALETTE.slate,
  pants: PALETTE.black,
  cap: null,
};

/**
 * 6+ Farklı Müze Eseri Pixel Matrisleri
 */
function buildArtifactSprites() {
  const map = {
    k: PALETTE.black,
    i: PALETTE.indigo,
    s: PALETTE.slate,
    n: PALETTE.navy,
    b: PALETTE.cyan,
    l: PALETTE.ice,
    w: PALETTE.white,
    p: PALETTE.parchment,
    t: PALETTE.stone,
    d: PALETTE.stoneDark,
    o: PALETTE.oak,
    u: PALETTE.wood,
    g: PALETTE.goldDark,
    y: PALETTE.gold,
    r: PALETTE.red,
    c: PALETTE.crimson,
    e: PALETTE.green,
    f: PALETTE.forest,
    z: PALETTE.ginger,
    a: PALETTE.gray,
    m: PALETTE.orange,
  };

  // 1. Antik Heykel (16x22)
  const statue = renderMatrix([
    '......kkkk......',
    '.....kwwwtk.....',
    '.....kwtttk.....',
    '......kttk......',
    '....kkwttwkk....',
    '...kwttttttwk...',
    '...kwtwwwwtwk...',
    '....kttttttk....',
    '....kwtttttk....',
    '....kttddttk....',
    '.....kttttk.....',
    '.....kttdtk.....',
    '....kttttttk....',
    '...kddddddddk...',
    '..kppppppppppk..',
    '..kttttttttttk..',
    '..ktddddddddtk..',
    '..ktdttttttdtk..',
    '..ktddddddddtk..',
    '..kttttttttttk..',
    '..kddddddddddk..',
    '..kkkkkkkkkkkk..',
  ], map);

  // 2. Antik Vazo (16x20) — cam vitrin içinde pişmiş toprak amfora
  const vase = renderMatrix([
    '..kkkkkkkkkkkk..',
    '.kllllllllllllk.',
    '.klbbbbbbbbbbbk.',
    '.klb..kkkk..bbk.',
    '.klb.kzzzzk.bbk.',
    '.klb..kzzk..bbk.',
    '.klb.kzmmzk.bbk.',
    '.klbkzmyymzkbbk.',
    '.klbkzzzzzzkbbk.',
    '.klbkzmyymzkbbk.',
    '.klb.kzzzzk.bbk.',
    '.klb..kzzk..bbk.',
    '.klb.kzzzzk.bbk.',
    '.kllllllllllllk.',
    '.kooooooooooook.',
    '.kouuuuuuuuuuok.',
    '.kouooooooooook.',
    '.kouuuuuuuuuuok.',
    '.kooooooooooook.',
    '.kkkkkkkkkkkkkk.',
  ], map);

  // 3. Kraliyet Tablosu (20x16) — duvarda altın çerçeveli portre
  const painting = renderMatrix([
    'kkkkkkkkkkkkkkkkkkkk',
    'kyyyyyyyyyyyyyyyyyyk',
    'kyggggggggggggggggyk',
    'kygkkkkkkkkkkkkkkgyk',
    'kygkccrrccccrrcckgyk',
    'kygkcrr..yy..rrekgyk',
    'kygkc...yyyy...ckgyk',
    'kygkc..yppppy..ckgyk',
    'kygkc..ypkppk..ckgyk',
    'kygkc...pppp...ckgyk',
    'kygkc..rrrrrr..ckgyk',
    'kygkc.rryyyyrr.ckgyk',
    'kygkkkkkkkkkkkkkkgyk',
    'kyggggggggggggggggyk',
    'kyyyyyyyyyyyyyyyyyyk',
    'kkkkkkkkkkkkkkkkkkkk',
  ], map);

  // 4. Manzara Tablosu (20x16) — gün batımı manzarası
  const landscape = renderMatrix([
    'kkkkkkkkkkkkkkkkkkkk',
    'kyyyyyyyyyyyyyyyyyyk',
    'kyggggggggggggggggyk',
    'kygkkkkkkkkkkkkkkgyk',
    'kygkbbbbbbbbbbbbkgyk',
    'kygkbbmmmyymmmbbkgyk',
    'kygkmmyyyyyyyymmkgyk',
    'kygkmmmmmmmmmmmmkgyk',
    'kygkaaakmmykkaaakgyk',
    'kygkaaaaakkaaaaakgyk',
    'kygkfffeffffefffkgyk',
    'kygkeebbbeeebbeekgyk',
    'kygkkkkkkkkkkkkkkgyk',
    'kyggggggggggggggggyk',
    'kyyyyyyyyyyyyyyyyyyk',
    'kkkkkkkkkkkkkkkkkkkk',
  ], map);

  // 5. Mumya Vitrini (16x22) — Mısır altın lahti
  const mummy = renderMatrix([
    '..kkkkkkkkkkkk..',
    '.kllllllllllllk.',
    '.klb..kkkk..bbk.',
    '.klb.kyyyyk.bbk.',
    '.klbkybyybykbbk.',
    '.klbkyyggykkbbk.',
    '.klb.kyyyyk.bbk.',
    '.klbkybyybykbbk.',
    '.klbkyyyyyykbbk.',
    '.klbkybyybykbbk.',
    '.klbkyyyyyykbbk.',
    '.klbkybyybykbbk.',
    '.klb.kyyyyk.bbk.',
    '.klb..kyyk..bbk.',
    '.kllllllllllllk.',
    '.kddddddddddddk.',
    '.kdttttttttttdk.',
    '.kdtddddddddtdk.',
    '.kdttttttttttdk.',
    '.kddddddddddddk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ], map);

  // 6. Dinozor İskeleti (30x22) — Büyük Orta Salonun yıldızı!
  const dino = renderMatrix([
    '..................kkkkk.......',
    '.................kwwwwwk......',
    '................kwkwwwwwk.....',
    '................kwwwwwwwk.....',
    '................kwwkwwkk......',
    '...............kwwkk..........',
    '..............kwwk............',
    '.......kkkkkk.kwwk............',
    '.....kkwwwwwwkwwk.............',
    '...kkwwkwwkwwkwwk.............',
    '..kwwkkwwwwwwwkk..............',
    '.kwwk..kwwkwwk................',
    'kwwk...kwwkwwk................',
    'kkk....kwwk.kwwk..............',
    '.......kwwk..kwwk.............',
    '......kwwkk..kkwwk............',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '.kcccccccccccccccccccccccccck.',
    '.krrrrrrrrrrrrrrrrrrrrrrrrrrk.',
    '.kddddddddddddddddddddddddddk.',
    '.kaaaaaaaaaaaaaaaaaaaaaaaaaak.',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  ], map);

  // 7. Elmas Vitrin (16x20) — Dev mavi elmas
  const diamond = renderMatrix([
    '..kkkkkkkkkkkk..',
    '.kllllllllllllk.',
    '.klbbbbbbbbbbbk.',
    '.klb...kk...bbk.',
    '.klb..kwwk..bbk.',
    '.klb.kwllwk.bbk.',
    '.klbkwlbbllkbbk.',
    '.klb.kbbbbk.bbk.',
    '.klb..kbbk..bbk.',
    '.klb...kk...bbk.',
    '.klb.krrrrk.bbk.',
    '.klbkrrrrrrkbbk.',
    '.kllllllllllllk.',
    '.kggggggggggggk.',
    '.kgyyyyyyyyyygk.',
    '.kgyggggggggygk.',
    '.kgyyyyyyyyyygk.',
    '.kggggggggggggk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ], map);

  // 8. Antik Taç (16x20) — Altın ve yakut taç
  const crown = renderMatrix([
    '..kkkkkkkkkkkk..',
    '.kllllllllllllk.',
    '.klbbbbbbbbbbbk.',
    '.klb........bbk.',
    '.klb.k.kk.k.bbk.',
    '.klbkykyykykbbk.',
    '.klbkyyyyyykbbk.',
    '.klbkyryyrykbbk.',
    '.klbkyyyyyykbbk.',
    '.klb.kkkkkk.bbk.',
    '.klb.kcccck.bbk.',
    '.klbkcccccckbbk.',
    '.kllllllllllllk.',
    '.kooooooooooook.',
    '.kouuuuuuuuuuok.',
    '.kouooooooooook.',
    '.kouuuuuuuuuuok.',
    '.kooooooooooook.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ], map);

  // Hasarlı ve Çalınmış yer tutucular
  const stolenPedestal = renderMatrix([
    '..kkkkkkkkkkkk..',
    '.kddddddddddddk.',
    '.kdttttttttttdk.',
    '.kdtk..tt..ktdk.',
    '.kdt.kttttk.tdk.',
    '.kdt..kttk..tdk.',
    '.kdt.kttttk.tdk.',
    '.kdtk..tt..ktdk.',
    '.kdttttttttttdk.',
    '.kddddddddddddk.',
    '.kkkkkkkkkkkkkk.',
  ], map);

  return {
    statue,
    vase,
    painting,
    landscape,
    mummy,
    dino,
    diamond,
    crown,
    stolenPedestal,
  };
}

/** Dekor ve İkon Sprite'ları */
function buildPropsAndIcons() {
  const map = {
    k: PALETTE.black,
    w: PALETTE.white,
    y: PALETTE.gold,
    g: PALETTE.goldDark,
    r: PALETTE.red,
    c: PALETTE.crimson,
    b: PALETTE.cyan,
    l: PALETTE.ice,
    n: PALETTE.navy,
    s: PALETTE.slate,
    e: PALETTE.green,
    m: PALETTE.lime,
    f: PALETTE.forest,
    o: PALETTE.oak,
    u: PALETTE.wood,
    a: PALETTE.gray,
    d: PALETTE.stoneDark,
    p: PALETTE.purple,
  };

  // Emanet / Çöp Kutusu (içecek bırakma noktası)
  const bin = renderMatrix([
    '..kkkkkkkkkk..',
    '.kddddddddddk.',
    '.kdaaaaaaaadk.',
    '..keeeeeeeeek.',
    '..keffffffek..',
    '..kefwwwwfek..',
    '..kefwbbwfek..',
    '..kefwwwwfek..',
    '..keffffffek..',
    '..keeeeeeeeek.',
    '..kkkkkkkkkk..',
  ], map);

  // Fener Şarj İstasyonu (Gece fazı için)
  const charger = renderMatrix([
    '..kkkkkkkkkk..',
    '.kssssssssssk.',
    '.ksnnnnnnnnsk.',
    '.ksn..yy..nsk.',
    '.ksn.yyy..nsk.',
    '.ksn.yyyy.nsk.',
    '.ksn..yyy.nsk.',
    '.ksn..yy..nsk.',
    '.ksnmmmmmmnsk.',
    '.kssssssssssk.',
    '.kkkkkkkkkkkk.',
  ], map);

  // Saksı Bitkisi
  const plant = renderMatrix([
    '....kk..kk....',
    '..kkeekkeekk..',
    '.kefmmeemmefk.',
    '.keffmeemffek.',
    '..kfffeffffk..',
    '...kkkkkkkk...',
    '...kooooook...',
    '...kouuuuok...',
    '....koooook...',
    '....kouuuok...',
    '....kkkkkkk...',
  ], map);

  // Sarı Ünlem İkonu (Esere yaklaşma ihlali)
  const iconExclaim = renderMatrix([
    '..kkkkk..',
    '.kyyyyyk.',
    'kyyykyyyk',
    'kyyykyyyk',
    'kyyykyyyk',
    'kyyyyyyyk',
    'kyyykyyyk',
    '.kyyyyyk.',
    '..kkkkk..',
  ], map);

  // Kırmızı Acil Ünlem
  const iconDanger = renderMatrix([
    '..kkkkk..',
    '.krrrrrk.',
    'krrrkrrrk',
    'krrrkrrrk',
    'krrrkrrrk',
    'krrrrrrrk',
    'krrrkrrrk',
    '.krrrrrk.',
    '..kkkkk..',
  ], map);

  // İçecek İkonu (Ziyaretçi başında)
  const iconDrink = renderMatrix([
    '....kk...',
    '...krrk..',
    '.kkkkkkk.',
    '.kwwwwwk.',
    '..kbbbk..',
    '..kbbbk..',
    '..klllk..',
    '..kbbbk..',
    '...kkk...',
  ], map);

  // Küsme / Kızgın İkon (Yanlış uyarı sonrası)
  const iconAngry = renderMatrix([
    '..kkkkk..',
    '.krrrrrk.',
    'krkrrrkrk',
    'krrkrkrrk',
    'krrrrrrrk',
    'krkkkkkrk',
    '.krrrrrk.',
    '..kkkkk..',
  ], map);

  // Onay / Uyum İkonu
  const iconCheck = renderMatrix([
    '..kkkkk..',
    '.kmmmmmk.',
    'kmmmmmmmk',
    'kmmmmmkmk',
    'kmkmmkmmk',
    'kmmkkmmmk',
    '.kmmmmmk.',
    '..kkkkk..',
  ], map);

  // Ortak İhlal İşareti İçin Küçük 7x7 İkonlar (hırsız, yaklaşma, içecek, yiyecek, temizlik)
  const iconClose = renderMatrix([
    '..kk...',
    '.kyyk..',
    '.kyyk..',
    '.kyyk..',
    '..kk...',
    '.kyyk..',
    '..kk...',
  ], map);

  const iconDrinkSmall = renderMatrix([
    '...r...',
    '.wwrww.',
    '.wbbbw.',
    '.wbbbw.',
    '.wlllw.',
    '..bbb..',
    '..kkk..',
  ], map);

  const iconFood = renderMatrix([
    '.ggggg.',
    'gyyyygg',
    'mmmmmmm',
    'rrrrrrr',
    'gyyyygg',
    '.ggggg.',
    '.......',
  ], map);

  const iconClean = renderMatrix([
    '...u...',
    '...u...',
    '...u...',
    '..www..',
    '.wbbbw.',
    '.bbbbb.',
    '.......',
  ], map);

  const iconThief = renderMatrix([
    '.kkkkk.',
    'ksssssk',
    'kwkskwk',
    'ksssssk',
    '.kkkkk.',
    '..kyk..',
    '..kyk..',
  ], map);

  // İçecek Döküntüsü (Küçük 14x9 ve Yayılmış Büyük 22x13)
  const spillDrinkSmall = renderMatrix([
    '....bbbbbb....',
    '..bbllllllbb..',
    '.bllbbbbbbllb.',
    'bblbbwwwwbblbb',
    'bbbbbbbbbbbbbb',
    '.bbbbbbbbbbbb.',
    '..bbllbbbbbb..',
    '...bbbbbbbb...',
    '.....bbbb.....',
  ], map);

  const spillDrinkLarge = renderMatrix([
    '......bbbbbbbbbb......',
    '...bbbllllllllllbbb...',
    '..bllbbbbbbbbbbbbllb..',
    '.bblbbwwwwbbbbbbbbbll.',
    'bbbbbwwbbbbbbllbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbb',
    'bbllbbbbbbbbbbbbbbbbbb',
    '.bbbbbbbbbbllbbbbbbbb.',
    '..bbbbbbbbbbbbbbbbbb..',
    '...bbbllbbbbbbbbbbb...',
    '.....bbbbbbbbbbbb.....',
    '.......bbbbbbbb.......',
    '.........bbbb.........',
  ], map);

  // Yiyecek Döküntüsü / Kırıntı (Küçük 14x9 ve Yayılmış Büyük 22x13)
  const spillFoodSmall = renderMatrix([
    '...gg....oo...',
    '.ggyygg.o..g..',
    '..ggggooorr...',
    '.oo..ggmmgg.g.',
    '..g.ggyggygg..',
    '....ooorr.oo..',
    '..gg..gggg..g.',
    '....oo....gg..',
    '......gg......',
  ], map);

  const spillFoodLarge = renderMatrix([
    '.....gg......oo.......',
    '..ggyygg...ooyyoo..g..',
    '.g..gggg.ooorr..gg....',
    '..oo..ggmmgggg.o..gg..',
    '.gg..ggyggygggg..oo.g.',
    '...oo..ooorr.oo.ggyyg.',
    '..gg.gg..gggg..g..gg..',
    '.o..gggg.mm..ooorr....',
    '...gg..ggygg..gggg.o..',
    '.....oo..rr..gg..gg...',
    '.......gggg....oo.....',
    '....gg......gg........',
    '.........oo...........',
  ], map);

  // Paspas Sprite'ı (Temizleme animasyonu için)
  const mop = renderMatrix([
    '....oo....',
    '....oo....',
    '....oo....',
    '....oo....',
    '....oo....',
    '....oo....',
    '...kkkk...',
    '..kwwwwk..',
    '.kwbwwbwk.',
    'kbbbbbbbbk',
    'kllbbbbllk',
    '.kkkkkkkk.',
  ], map);

  // Tamir Gerekli İkonu (7x7 çekiç/anahtar — ortak ihlal işareti içinde)
  const iconRepair = renderMatrix([
    '.kk.kk.',
    'kyyyyk.',
    '.kkyyk.',
    '...oo..',
    '..oo...',
    '.oo....',
    '.......',
  ], map);

  // Düşen Çalınmış Eser İkonu (7x7 parlak sandık)
  const iconRecover = renderMatrix([
    '..kyk..',
    '.kyyyk.',
    'kyrrryk',
    'kyykyyk',
    'kyrrryk',
    '.kkkkk.',
    '.......',
  ], map);

  // Tamir Çekiç Animasyon Sprite'ı (10x10)
  const hammer = renderMatrix([
    '..kkkkkk..',
    '.kllllllk.',
    '.kaaaaaak.',
    '..kkkkkk..',
    '....oo....',
    '....oo....',
    '....oo....',
    '....uu....',
    '....uu....',
    '....kk....',
  ], map);

  // HUD Alet Kutusu İkonu (9x9)
  const toolbox = renderMatrix([
    '..kkkkk..',
    '..k...k..',
    'kkkkkkkkk',
    'krrrrrrrk',
    'krryyyrrk',
    'kccccccck',
    'kccyyycck',
    'kccccccck',
    'kkkkkkkkk',
  ], map);

  // Hırsızdan Düşen Çalınmış Eser Paketi (12x12)
  const droppedArtifact = renderMatrix([
    '....kkkk....',
    '..kkyyyykk..',
    '.kyyrrrrryyk',
    '.kyrwwwwryyk',
    'kyyrwbbwryyk',
    'kyyrwbbwryyk',
    'kyyrwwwwryyk',
    '.kyyrrrrryyk',
    '.kkyyyyyykk.',
    '..kcccccck..',
    '...kkkkkk...',
    '............',
  ], map);

  // Yaşlı Teyze Çantası Tanıma İkonu (7x7)
  const iconPurse = renderMatrix([
    '..kkk..',
    '.k...k.',
    'kkkkkkk',
    'kpppppK'.toLowerCase(),
    'kppcppk',
    'kpppppK'.toLowerCase(),
    'kkkkkkk',
  ], map);

  // Çocuk Ağlama İkonu (9x8)
  const iconCry = renderMatrix([
    '..kkkkk..',
    '.kbbbbbk.',
    'kbkbbkbkk',
    'kblbblbbk',
    'kbblblbbk',
    'kbkkkkkbk',
    '.kbbbbbk.',
    '..kkkkk..',
  ], map);

  // Uzaylı İkonu (7x7 — ortak işaret fonksiyonu için)
  const iconAlien = renderMatrix([
    '.k...k.',
    '.mmmmm.',
    'mmmmmme',
    'mkmmkme',
    'mmmmmmk',
    '.meeem.',
    '..kkk..',
  ], map);

  // Hayalet İkonu (7x7 — ortak işaret fonksiyonu için, mavi/beyaz)
  const iconGhost = renderMatrix([
    '..www..',
    '.wwlww.',
    'wwkwwkw',
    'wwwwwww',
    'wlwwwlw',
    'w.w.w.w',
    '..b.b..',
  ], map);

  // Sarı Okul Otobüsü (32x16 — Okul Gezisi uyarı ekranı için)
  const schoolBus = renderMatrix([
    '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '.kyyyyyyyyyyyyyyyyyyyyyyyyyyyyk.',
    'kyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyk',
    'kyykbbbbkykbbbbkykbbbbkykbbbbkyk',
    'kyykblbbkykblbbkykblbbkykblbbkyk',
    'kyykbbbbkykbbbbkykbbbbkykbbbbkyk',
    'kyykkkkkkkkkkkkkkkkkkkkkkkkkkkyk',
    'kyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyk',
    'kggggggggggggggggggggggggggggggk',
    'krryyyyyyyyyyyyyyyyyyyyyyyyyyyyk',
    'krryyyyyyyyyyyyyyyyyyyyyyyyyywwk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
    '....kkkkk..............kkkkk....',
    '...kkaaaak............kkaaaak...',
    '...kkaaaak............kkaaaak...',
    '....kkkkk..............kkkkk....',
  ], map);

  // Pixel UFO (26x12 — Uzaylı Alarmı ekranı ve gece pencere animasyonu için)
  const ufo = renderMatrix([
    '.........kkkkkkkk.........',
    '.......kkbbbbbbbbkk.......',
    '......kbbllbbbbbbbbk......',
    '.....kbbllbbbbbbbbbbk.....',
    '..kkkkkkkkkkkkkkkkkkkkkk..',
    '.kppppppppppppppppppppppk.',
    'kppmmpppmmpppmmpppmmpppmpk',
    'kppppppppppppppppppppppppk',
    '.kkkkkkkkkkkkkkkkkkkkkkkk.',
    '...kssmmmmmmmmmmmmmmssk...',
    '.....kkkkkkkkkkkkkkkk.....',
    '..........................',
  ], map);

  return {
    bin,
    charger,
    plant,
    iconExclaim,
    iconDanger,
    iconDrink,
    iconAngry,
    iconCheck,
    iconClose,
    iconDrinkSmall,
    iconFood,
    iconClean,
    iconThief,
    iconRepair,
    iconRecover,
    iconPurse,
    iconCry,
    iconAlien,
    iconGhost,
    spillDrinkSmall,
    spillDrinkLarge,
    spillFoodSmall,
    spillFoodLarge,
    mop,
    hammer,
    toolbox,
    droppedArtifact,
    schoolBus,
    ufo,
  };
}

/**
 * Tüm sprite önbelleğini bir kez oluşturup döndüren SpriteBank
 */
export class SpriteBank {
  constructor() {
    this.guards = {};
    this.visitors = {};
    this.thief = {};
    this.artifacts = buildArtifactSprites();
    this.props = buildPropsAndIcons();

    this._buildAllCharacters();
  }

  _buildAllCharacters() {
    const dirs = ['down', 'up', 'left', 'right'];

    // 6 Görevli karakteri (4 yön x 3 yürüyüş + idle nefes & göz kırpma)
    for (const def of GUARD_CHARACTERS) {
      const cfg = { ...def, isGuard: true };
      const set = { walk: {}, idle: [] };
      for (const dir of dirs) {
        set.walk[dir] = [
          buildCharacterCanvas(cfg, dir, 0),
          buildCharacterCanvas(cfg, dir, 1),
          buildCharacterCanvas(cfg, dir, 2),
        ];
      }
      // Kayıt ekranı için idle animasyon kareleri: normal, nefes, göz kırpma
      set.idle = [
        buildCharacterCanvas(cfg, 'down', 0, { breath: false, blink: false }),
        buildCharacterCanvas(cfg, 'down', 0, { breath: true, blink: false }),
        buildCharacterCanvas(cfg, 'down', 0, { breath: false, blink: true }),
      ];
      this.guards[def.id] = set;
    }

    // Ziyaretçiler + Özel Ziyaretçiler (teyze, öğretmen, okul çocukları — hepsi önbellekli!)
    const allVisitors = [...VISITOR_ARCHETYPES, ...SPECIAL_VISITOR_ARCHETYPES];
    for (const def of allVisitors) {
      const set = { normal: {}, drink: {}, food: {}, slip: [], windup: [] };
      for (const dir of dirs) {
        set.normal[dir] = [
          buildCharacterCanvas(def, dir, 0),
          buildCharacterCanvas(def, dir, 1),
          buildCharacterCanvas(def, dir, 2),
        ];
        set.drink[dir] = [
          buildCharacterCanvas(def, dir, 0, { carryItem: 'drink' }),
          buildCharacterCanvas(def, dir, 1, { carryItem: 'drink' }),
          buildCharacterCanvas(def, dir, 2, { carryItem: 'drink' }),
        ];
        set.food[dir] = [
          buildCharacterCanvas(def, dir, 0, { carryItem: 'food' }),
          buildCharacterCanvas(def, dir, 1, { carryItem: 'food' }),
          buildCharacterCanvas(def, dir, 2, { carryItem: 'food' }),
        ];
      }
      set.slip = [
        buildCharacterCanvas(def, 'down', 0, { slipping: true }),
        buildCharacterCanvas(def, 'down', 1, { slipping: true }),
      ];
      if (def.hasPurse) {
        set.windup = [
          buildCharacterCanvas(def, 'down', 0, { purseRaised: true }),
          buildCharacterCanvas(def, 'down', 1, { purseRaised: true }),
        ];
      }
      this.visitors[def.id] = set;
    }

    // Hırsız (4 yön + panik kareleri)
    this.thief = { walk: {}, panic: [] };
    for (const dir of dirs) {
      this.thief.walk[dir] = [
        buildCharacterCanvas(THIEF_CONFIG, dir, 0),
        buildCharacterCanvas(THIEF_CONFIG, dir, 1),
        buildCharacterCanvas(THIEF_CONFIG, dir, 2),
      ];
    }
    this.thief.panic = [
      buildCharacterCanvas(THIEF_CONFIG, 'down', 1, { panic: true }),
      buildCharacterCanvas(THIEF_CONFIG, 'down', 2, { panic: true }),
    ];

    // Uzaylı (süzülme + fener altında şaşırma kareleri)
    this.alien = {
      hover: [buildAlienSprite(0, false), buildAlienSprite(1, false)],
      dazed: [buildAlienSprite(0, true), buildAlienSprite(1, true)],
    };

    // Hayalet (yarı saydam süzülme + ruh feneri altında sönme/yanma kareleri)
    this.ghost = {
      float: [buildGhostSprite(0, false), buildGhostSprite(1, false)],
      burning: [buildGhostSprite(0, true), buildGhostSprite(1, true)],
    };
  }

  getGuardSprite(charId, dir, frame) {
    const set = this.guards[charId] || this.guards.ali;
    return set.walk[dir][frame % 3];
  }

  getGuardIdleFrame(charId, frameIndex) {
    const set = this.guards[charId] || this.guards.ali;
    return set.idle[frameIndex % set.idle.length];
  }

  getVisitorSprite(typeId, dir, frame, carryItemOrHasDrink, isSlipping = false, purseRaised = false) {
    const set = this.visitors[typeId] || this.visitors.tourist;
    if (isSlipping) {
      return set.slip[frame % 2];
    }
    if (purseRaised && set.windup && set.windup.length > 0) {
      return set.windup[frame % 2];
    }
    let group = set.normal;
    if (carryItemOrHasDrink === 'food') group = set.food;
    else if (carryItemOrHasDrink === 'drink' || carryItemOrHasDrink === true) group = set.drink;
    return group[dir][frame % 3];
  }

  getThiefSprite(dir, frame, isPanicking) {
    if (isPanicking) {
      return this.thief.panic[frame % 2];
    }
    return this.thief.walk[dir][frame % 3];
  }

  getAlienSprite(frame, isDazed) {
    return isDazed ? this.alien.dazed[frame % 2] : this.alien.hover[frame % 2];
  }

  getGhostSprite(frame, isBurning = false) {
    return isBurning ? this.ghost.burning[frame % 2] : this.ghost.float[frame % 2];
  }
}
