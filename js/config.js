/**
 * js/config.js
 * Oyunun tüm denge, hasar, tamir, kit, restorasyon ve zorluk sabitleri.
 * Tek noktadan kolayca ayarlanabilir.
 */

export const CONFIG = {
  // Faz süreleri (saniye)
  PHASES: {
    DAY_DURATION: 180,   // Gündüz fazı: 3 dakika
    SUNSET_DURATION: 4,  // Gün batımı geçişi
    NIGHT_DURATION: 120, // Gece fazı: 2 dakika
  },

  // Eser dayanıklılık eşikleri (0-100)
  ARTIFACT: {
    MAX_DURABILITY: 100,
    CRACK_LIGHT_BELOW: 70,     // 70 altı: küçük çatlak
    CRACK_HEAVY_BELOW: 40,     // 40 altı: belirgin çatlak ve lekeler
    CRACK_CRITICAL_BELOW: 15,  // 15 altı: kırık parçalar ve kırmızı uyarı
    RECOVERED_DURABILITY: 50,  // Hırsızdan geri alınan eser başlangıç dayanıklılığı
    INSURANCE_NEXT_DAY_DURABILITY: 50, // Gece kaçırılan eserin ertesi gün yedek kopya dayanıklılığı
  },

  // Hasar değerleri (yumuşatılmış ve tek seferlik üst sınırlı)
  DAMAGE: {
    MAX_SINGLE_DAMAGE: 20,       // Tek bir ihlal bir seferde en fazla 20 dayanıklılık düşürür
    CLOSE_VIOLATION: 16,         // Esere fazla yaklaşma hasarı
    SPILL_DRINK: 14,             // İçecek döküntüsü yakın eser hasarı
    SPILL_FOOD: 12,              // Yiyecek döküntüsü yakın eser hasarı
    SPILL_RISK_INTERVAL: 12.5,   // Döküntünün yakın esere hasar verme süresi (sn) — yumuşatılmış
    WRONG_WARNING_NO_STRIKE: 6,  // Uyarı hakkı bitince yanlış uyarının en yakın esere verdiği küçük ceza
    LOW_SECURITY_WARN_BELOW: 25, // Müze Güvenliği bu değerin altına inince kenar uyarısı
  },

  // Tamir mekaniği
  REPAIR: {
    SECONDS_PER_10_POINTS: 0.5,  // Her 10 dayanıklılık puanı için 0.5 sn (20 puan/sn)
    RANGE: 34,                   // Eseri tamir etme mesafesi (px)
    RECOVER_RANGE: 32,           // Yere düşen çalınmış eseri alma mesafesi (px)
    MOVE_SPEED_MULTIPLIER: 0,    // Tamir sırasında oyuncu yerinde durur (risk/ödül dengesi)
    SMALL_REPAIR_FREE_LIMIT: 20, // 20 puandan az küçük tamirler kit harcamaz
    TICK_SOUND_INTERVAL: 0.3,    // Çekiç ses aralığı (sn)
    COMPLETE_SCORE: 65,          // Tamir tamamlama puanı
    RECOVER_SCORE: 100,          // Çalınan eseri geri koyma puanı
  },

  // Tamir Kiti ekonomisi
  KITS: {
    STARTING: 3,                 // Başlangıç tamir kiti
    MAX: 5,                      // Maksimum taşınabilir tamir kiti
    WARN_STREAK_REWARD: 5,       // Her 5 doğru uyarı serisinde +1 kit
    THIEF_CATCH_REWARD: 1,       // Hırsız yakalayınca +1 kit
    DAY_END_REWARD: 1,           // Gün sonu ödülü +1 kit
  },

  // Gün sonu toplu Restorasyon bonusu
  RESTORATION: {
    COST_SCORE: 50,              // Tek seferlik restorasyon bedeli (puan)
    HEAL_AMOUNT: 10,             // Tüm eserlere eklenen dayanıklılık
    MAX_PER_DAY: 2,              // Gün başına en fazla kullanım
  },

  // Döküntü & temizlik
  SPILL: {
    MAX_ACTIVE: 5,               // Aynı anda en fazla döküntü
    CLEAN_DURATION: 1.5,         // Basılı tutarak temizleme süresi (sn)
    CLEAN_RANGE: 28,
    CLEAN_SCORE: 45,
    SLIP_PENALTY: 15,
    SPREAD_AGE: 12,              // Küçükten büyüğe yayılma süresi (sn)
  },

  // Puanlama
  SCORE: {
    WARN_CLOSE: 50,
    WARN_CARRY: 60,
    WRONG_WARN: 25,
    THIEF_CATCH: 150,
    ALL_THIEVES_BONUS: 100,
    ARTIFACT_DAMAGE_PENALTY: 30,
    ARTIFACT_STOLEN_PENALTY: 80,
  },

  // A) Yaşlı Teyze (Zorlaştırıcı Özel NPC — her uyarıda çanta saldırısı)
  GRANNY: {
    GRANNY_SPAWN_CHANCE: 0.14,      // Gündüz nadir çıkma olasılığı
    MAX_PER_DAY: 2,                 // Günde en fazla 1-2 kez
    SPEED: 22,                      // Yavaş, kambur yürüme hızı
    CHASE_SPEED: 48,                // Çantayla kısa hamle hızı (oyuncu 82 — mobilde de kaçılabilir)
    GRANNY_WINDUP_TIME: 1.0,        // Temel hazırlık süresi (sn)
    GRANNY_WINDUP_CORRECT: 1.2,     // Doğru uyarıda daha uzun kaçma penceresi (sn)
    GRANNY_WINDUP_WRONG: 0.7,       // Yanlış uyarıda daha hızlı/sert saldırı hazırlığı (sn)
    CHASE_MAX_TIME: 1.4,            // Kısa hamle süresi (sn)
    HIT_RANGE: 17,                  // Net çanta vuruş hitbox mesafesi (px)
    GRANNY_HIT_STUN_TIME: 1.5,      // Temel sersemleme süresi (sn)
    GRANNY_WRONG_STUN_BONUS: 0.6,   // Yanlış uyarı vuruşunda ek sersemleme (sn -> toplam 2.1 sn)
    STUN_SPEED_MULTIPLIER: 0.15,    // Sersemken çok yavaş hareket
    HIT_SCORE_PENALTY: 40,          // Çanta darbesi temel puan kaybı
    GRANNY_WRONG_EXTRA_PENALTY: 30, // Yanlış uyarı vuruşunda ek puan kaybı
    GRANNY_CORRECT_BONUS: 105,      // Doğru uyarı yüksek risk/ödül puanı
    VIOLATION_TENDENCY: 0.38,       // Bazen kordon ihlali yapar, bazen suçsuzdur
    CARRY_ITEM_CHANCE: 0.30,        // Bazen yiyecek veya içecekle gelir
  },

  // B) Okul Gezisi Günleri
  SCHOOL_TRIP: {
    MIN_DAY: 4,                     // En erken 3. günden sonra (4. gün ve sonrası)
    SCHOOL_TRIP_MIN_GAP: 5,         // İki okul gezisi arası en az 5 gün
    DAILY_CHANCE: 0.35,             // Aralık dolduktan sonra günlük olasılık (%35)
    SCHOOL_TRIP_MAX_KIDS: 13,       // Performans için eşzamanlı çocuk üst sınırı (12-15)
    KID_SPEED_MIN: 48,              // Hızlı, çevik çocuklar
    KID_SPEED_MAX: 62,
    KID_VIOLATION_TENDENCY: 0.68,   // Eserlere koşarak yaklaşma eğilimi
    KID_CARRY_CHANCE: 0.48,         // Sık yiyecek/içecek taşıma
    KID_VIOLATION_LIMIT: 8.6,       // Daha hızlı ihlal / dökülme
    KID_WARN_SCORE: 80,             // Zor gün -> normalden yüksek puan
    KID_WRONG_WARN_PENALTY: 35,     // Suçsuz çocuk uyarısı cezası (normal 25'ten biraz fazla)
    WARN_STREAK_FOR_KIT: 4,         // Okul gezisinde 4 doğru uyarıda +1 tamir kiti
    TEACHER_CALM_RADIUS: 68,        // Öğretmen etki alanı (px)
    TEACHER_CALM_REDUCTION: 0.45,   // Öğretmen yanındayken ihlal hızı %45 azalır
    COMPLETION_SCORE_BONUS: 200,    // Gün sonu "Okul Gezisi Tamamlandı" bonusu
    COMPLETION_MIN_SECURITY_FOR_KIT: 60, // Güvenlik >= 60 ise ekstra +1 kit
    COMPLETION_KIT_BONUS: 1,
  },

  // C) Uzaylı Gecesi
  ALIEN_NIGHT: {
    MIN_DAY: 6,                     // En erken 5. günden sonra (6. gün ve sonrası)
    MIN_GAP: 3,                     // İki uzaylı gecesi arası en az 3 gün
    ALIEN_NIGHT_CHANCE: 0.25,       // Gecelik olasılık (%25)
    ALLOW_ON_SCHOOL_TRIP: false,    // Denge kuralı: Okul Gezisi gecesinde uzaylı gelmez
    MAX_ALIENS: 3,                  // Aynı gece en fazla 2-3 uzaylı
    TELEPORT_WARN_TIME: 1.0,        // Belirmeden önce yeşil ışınlanma işareti (sn)
    ALIEN_STEAL_TIME: 4.4,          // UFO ışınıyla çalma süresi (hırsızdan kısa!)
    ALIEN_TELEPORT_INTERVAL: 3.6,   // Başka yere ışınlanma aralığı (sn)
    LIGHT_SLOW_FACTOR: 0.28,        // Fener altında ışınlanma sayacı %72 yavaşlar
    LIGHT_MOVE_SLOW_FACTOR: 0.45,   // Fener altında hareket yavaşlar/şaşırır
    CATCH_SCORE: 250,               // Hırsızdan (150) yüksek yakalama puanı
    CATCH_KIT_REWARD: 1,            // Yakalamada +1 tamir kiti
    STOLEN_SCORE_PENALTY: 120,      // Uzaylı çalarsa normalden fazla puan cezası
    EXTRA_SECURITY_SHOCK: 5,        // Uzaylı ışınlaması komşu eserlere hafif şok verir
  },

  // E) Gece Olayları Çakışma Koruması (tek seçici kuralları)
  NIGHT_EVENTS: {
    TYPES: {
      NORMAL: 'normal',
      ALIEN: 'alien',
      GHOST: 'ghost',
    },
    BLOCK_SPECIAL_ON_SCHOOL_TRIP: true,      // Okul Gezisi gecesinde özel olay (uzaylı/hayalet) gelmez
    PREVENT_CONSECUTIVE_SAME_SPECIAL: true,  // Aynı özel olay türü art arda iki gece gelmez
  },

  // D) Hayalet Gecesi & Özel Fener (Ruh Feneri)
  GHOST_NIGHT: {
    MIN_DAY: 4,                     // En erken 3. günden sonra (4. gün ve sonrası)
    MIN_GAP: 3,                     // İki hayalet gecesi arası en az 3 gün
    GHOST_NIGHT_CHANCE: 0.22,       // Gecelik olasılık (~%20-22)
    GHOST_MAX_ALIVE: 4,             // Aynı gece en fazla 3-4 hayalet (günle kademeli artar)
    BASE_WAVE_COUNT: 2,             // İlk hayalet gecelerinde dalga tabanı
    WAVE_INTERVAL: 16,              // Yeni hayalet dalga aralığı (sn, 15-20 sn)
    FIRST_WAVE_DELAY: 2.0,          // İlk hayalet çıkış gecikmesi (sn)
    EMERGE_WARN_TIME: 1.5,          // Eserden çıkmadan önce titreme/ışık uyarısı (sn)
    GHOST_SPEED: 56,                // Hayalet hızı (oyuncu 82 — koşarak kaçılabilir)
    GHOST_SURGE_SPEED: 70,          // Kısa hamle salınımı hızı
    GHOST_SLOW_SPEED: 30,           // Salınım yavaşlama anı hızı
    GHOST_LIGHT_SLOW_FACTOR: 0.42,  // Özel fener altında hayalet yavaşlaması
    GHOST_ARTIFACT_DRAIN: 1.35,     // Hayalet dışarıdayken bağlı eserin sn başına dayanıklılık düşüşü
    GHOST_TOUCH_RANGE: 14,          // Hayalet dokunma mesafesi (px)
    GHOST_TOUCH_SLOW_TIME: 1.0,     // Dokunulunca oyuncunun korku yavaşlaması (sn)
    GHOST_TOUCH_SLOW_MULT: 0.48,    // Korku sırasında hareket çarpanı
    GHOST_TOUCH_BATTERY_COST: 18,   // Hayalet dokununca normal fener pili kaybı
    GHOST_TOUCH_SCORE_PENALTY: 45,  // Hayalet dokunma puan kaybı
    GHOST_TOUCH_IMMUNITY: 1.8,      // Peş peşe vurmayı önleyen kısa dokunulmazlık (sn)
    GHOST_SUCK_TIME: 2.0,           // Özel fenerle hayaleti esere geri çekme süresi (sn)
    GHOST_SUCK_DECAY_RATE: 0.22,    // Işıktan çıkınca emilme çubuğunun yavaş geri düşme hızı (/sn)
    GHOST_BANISH_ANIM_TIME: 0.55,   // Spiral emilme animasyonu süresi (sn)
    GHOST_BANISH_SCORE: 140,        // Hayaleti esere geri sokma puanı
    GHOST_RESPAWN_DELAY: 28,        // Geri sokulan hayaletin tekrar uyanma süresi (sn)
    SURVIVING_GHOST_DAWN_DAMAGE: 10,// Sabah olduğunda dışarıda kalan her hayalet için eser hasarı
    ALL_BANISHED_SCORE_BONUS: 180,  // Tüm hayaletler geri sokulduysa gece sonu bonusu
    ALL_BANISHED_KIT_BONUS: 1,      // Tüm hayaletler geri sokulduysa ekstra Tamir Kiti
    SPIRIT_LIGHT_MAX_ENERGY: 100,   // Özel fener (Ruh Feneri) maksimum enerjisi
    SPIRIT_LIGHT_DRAIN_PER_SEC: 18, // Özel fener aktifken sn başına enerji tüketimi
    SPIRIT_LIGHT_REGEN_PER_SEC: 11, // Kullanılmazken (normal fener veya kapalı) enerji dolumu
    SPIRIT_LIGHT_CHARGER_REGEN: 42, // Şarj noktasında hızlı ruh enerjisi dolumu
    SPIRIT_LIGHT_OVERHEAT_TIME: 2.4,// Enerji bitince kısa aşırı ısınma kapanma süresi (sn)
    SPIRIT_LIGHT_RANGE: 106,        // Ruh feneri menzili (px)
    SPIRIT_LIGHT_HALF_CONE: 0.44,   // Ruh feneri koni yarım açısı (rad)
  },

  // Logaritmik / yumuşak gün zorluk eğrisi (4. gün ve sonrası sert zıplamaz)
  getDayDifficulty(day) {
    const d = Math.max(1, day);
    const logFactor = Math.log2(d); // Gün 1=0, Gün 2=1, Gün 3=1.58, Gün 4=2, Gün 5=2.32, Gün 8=3
    return {
      maxVisitors: Math.min(11, Math.round(5 + logFactor * 2.3)),
      spawnInterval: Math.max(3.4, 6.4 - logFactor * 1.1),
      carryChance: Math.min(0.42, 0.24 + logFactor * 0.065),
      closeTendency: Math.min(0.62, 0.34 + logFactor * 0.105),
      violationLimit: Math.max(9.2, 13.8 - logFactor * 1.45),
      thiefCount: Math.min(4, Math.floor(1 + logFactor * 1.05)),
      thiefBaseSpeed: 38 + Math.min(14, logFactor * 4.8),
      thiefFleeSpeed: 55 + Math.min(10, logFactor * 3.4),
      thiefStealDuration: Math.max(5.8, 8.4 - logFactor * 0.85),
      thiefSpawnGap: Math.max(6.5, 11.5 - logFactor * 1.6),
    };
  },
};
