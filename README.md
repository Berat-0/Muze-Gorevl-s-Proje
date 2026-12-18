# Müze Görevlisi — Pixel Art Güvenlik Oyunu

Link: https://berat-0.github.io/Muze-Gorevl-s-Proje/
Hazırlayan: Hasan Berat Kiriş

## Fikir
Tarayıcıda oynanan, gündüz–gece döngüsüne sahip 2D pixel art bir müze güvenlik oyunudur. Gündüz fazında ziyaretçilerin ihlallerini (esere yaklaşma, yiyecek/içecek döküntüsü), çantasıyla saldıran Yaşlı Teyze’yi ve Okul Gezisi günlerini yönetirken; hasarlı eserleri kademeli olarak tamir edersiniz. Gece fazında ise tek bir gece olayı seçiciyle belirlenen Normal (hırsızlar), Uzaylı veya Hayalet gecelerinde el feneri ve Özel Ruh Feneri ile müzeyi korursunuz.

Kısa oturumlarda hem refleks hem de zamanlama stratejisi arayan, retro arcade tarzını seven masaüstü ve mobil tarayıcı oyuncuları için tasarlandı. Onu benzer 2D güvenlik oyunlarından ayıran yönü; harici motor veya dosya gerektirmeden tamamen tarayıcıda çalışması ve gündüz–gece boyunca sürekli değişen risk–ödül kararlarını (tamir ederken sabit kalma riski, Yaşlı Teyze’den kaçma, çakışmasız özel gece olayları) tek bir akıcı döngüde birleştirmesidir.

## İmza etkileşimi
Ziyaretçinin en çok hatırlayacağı etkileşim, **çift fazlı fener ve müdahale** dinamiğidir:

- **Geceleri** karanlık müze salonlarında duvarlardan kesilen gerçek zamanlı raycast el fenerini fareyle gezdirir, karanlıktaki ses/yön ipuçlarını takip edersiniz. Hayalet Gecesinde `Q`/`Tab` tuşuyla **Özel Ruh Fenerine** geçip bir yandan koşarak kaçarken arkaya ışık tutarak hayaleti eserin içine geri soktuğunuz "kaç-ve-çek" döngüsü devreye girer.
- **Gündüzleri** tek aksiyon tuşuyla (`E` veya mobil buton) ihlalcileri uyarır, basılı tutarak döküntü temizler veya hasarlı eserleri kademeli tamir edersiniz; ancak tamir ederken sabit kaldığınız ve Yaşlı Teyze’yi doğru bile uyarsanız çanta saldırısından kaçmanız gerektiği için sürekli zamanlama kararı verirsiniz.

## Görsel dil
- **Tarz ve neden bu tarz:** `320×180` dahili çözünürlüğün pencereye en büyük tam sayı katıyla (`1x, 2x, 3x...`) ölçeklendiği (`image-rendering: pixelated`) retro pixel art tarzı kullanıldı. Konuşma balonları, uçan puanlar, `[E]` ipuçları ve menüler ise bulanıklığı önlemek için canvas üzerindeki yüksek çözünürlüklü DOM katmanında (`#speech-overlay`) çiziliyor. Bu tarzı seçmemin nedeni bu tarz oyunlarda pixel artı sevmem. Bu görünüşün 2D oyunlarla daha uyumlu olduğunu düşünüyorum.
- **Renkler ve yazı tipleri:**
  - `js/sprites.js` içinde tanımlı 30 renkli sınırlı paletten (`PALETTE`) ve `style.css` `:root` değişkenlerinden başlıca renkler:
    - Koyu / Arayüz: `#0b0a14` (`--bg-void`), `#1b182e` (`--bg-panel`), `#2e2a4a` (`--bg-panel-mid`), `#3f4b78` (`--navy`), `#5c75b0` (`--navy-light`), `#635f73` (`gray`)
    - Müze / Sıcak tonlar: `#e8dcc4` (`--parchment`), `#cfc0a4` (`--stone`), `#a69276` (`--stone-dark`), `#78624d` (`--wood`), `#a8794c` (`oak`), `#d99f5b` (`--gold-dark`), `#f5d26b` (`--gold`), `#f28c38` (`--orange`)
    - Durum / Özel olaylar: `#e05a47` (`--red`), `#9e2b2b` (`--crimson`), `#4b9e63` (`--green`), `#7ad17b` (`--lime`), `#2a5c46` (`forest`), `#8ab4e8` (`--cyan`), `#d8eef8` (`--ice`), `#47b5b0` (`--teal`), `#8a56a8` (`purple`), `#e884a4` (`pink`), `#ffffff` (`--white`)
    - Ten / saç tonları: `#f4c8a6`, `#d99b72`, `#9c6142`, `#5e3827`, `#c9542b`
  - **Yazı tipi:** `'Press Start 2P'` (Google Fonts), yedek olarak `'Courier New', monospace`.
- **Görsellerimi nasıl ürettim:**
  - Harici görsel dosyası (PNG/JPG/SVG dosyası) veya dış görsel üretim aracı kullanılmadı. Tüm karakterler, 8 müze eseri, özel NPC’ler, uzaylı, hayalet, UFO, okul otobüsü ve 38 pixel ikon matrisi `js/sprites.js` içinde `renderMatrix` ve `buildCharacterCanvas` fonksiyonlarıyla doğrudan offscreen `<canvas>` üzerine kodla çizilip `SpriteBank` içinde önbellekleniyor. `index.html` içinde ayrıca küçük bir inline SVG favicon (`data:image/svg+xml`) yer alıyor.
  - **Stil cümlem:** *"320×180 tam sayı ölçekli, 30 renkli sınırlı paletle üretilmiş, harici dosya gerektirmeyen 16-bit retro pixel art; yüksek kontrastlı okunabilir silüetler ve ortak uyarı dili."*
  - **Örnek prompt:** *"Hasar alan eser görsel olarak değişsin: 70 altı = küçük çatlak, 40 altı = belirgin çatlaklar/lekeler, 15 altı = kırık parçalar ve kırmızı uyarı işareti. Hepsi pixel stilinde, her eser için ayrı sprite yazmadan mevcut eser sprite'ının üstüne çizilen katmanlar olsun."*

## Teknolojiler ve kütüphaneler
Projede harici bir JavaScript çerçevesi veya üçüncü taraf kütüphane (`npm` paketi vb.) kullanılmamıştır; tamamı saf **HTML5, CSS3 ve ES6 Modülleri** ile tarayıcı API’leri üzerine kuruludur.

### Kullanılan tarayıcı API’leri ve dış kaynaklar
- **HTML5 Canvas 2D API:** `320×180` harita önbelleği, Y-sıralı sprite çizimi, ortak uyarı/yön oku göstergesi ve gece raycast fener maskelemesi.
- **Web Audio API (`js/audio.js`):** Harici ses dosyası olmadan tüm 8-bit ses efektlerini (uyarı, paspas, tamir çekici, çanta darbesi, otobüs kornası, ışınlanma, UFO ışını, hayalet uğultusu, ruh feneri vb.) osilatör ve gürültü tamponlarıyla sentezler.
- **Web Storage API (`localStorage`):** 5 bağımsız kayıt slotunu (`museum_slot_1..5`), sürüm kontrollü kayıt yapısını (`SAVE_VERSION = 6`) ve eski kayıtların migration işlemini saklar.
- **Google Fonts (`Press Start 2P`):** `index.html` üzerinden yüklenen tek dış kaynak; tüm arayüz ve konuşma balonu metinlerini çizer.

### Proje dosyaları
- `index.html`: `<main id="app">` yapısı, oyun canvas’ı, `#speech-overlay`, başlık/kayıt slotları/karakter seçimi/pause/özel olay/gün sonu ekranları, HUD ve mobil dokunmatik kontroller.
- `style.css`: Pixel art tema değişkenleri, tam ekran yerleşim, konuşma balonu stilleri, `touch-action: none` mobil kontrol kuralları ve olay temaları (`theme-school`, `theme-alien`, `theme-ghost`).
- `js/main.js`: Uygulama giriş noktası; `320×180` tam sayı ölçekleme (`resizeStage`), klavye/fare/dokunmatik girişleri, otomatik pause (`ESC`/`P`/`visibilitychange`) ve aktif kayıt slotu bağlantısı.
- `js/config.js`: Faz süreleri, hasar/dayanıklılık eşikleri, tamir ve Tamir Kiti ekonomisi, restorasyon, logaritmik zorluk eğrisi ve Yaşlı Teyze / Okul Gezisi / Uzaylı / Hayalet / Gece Seçici sabitleri.
- `js/sprites.js`: 30 renkli palet (`PALETTE`), kodla üretilen karakter/eser/ikon matrisleri ve `SpriteBank` önbelleği.
- `js/audio.js`: Web Audio API tabanlı 8-bit ses sentezleyici (`AudioManager`).
- `js/entities.js`: Müze haritası, çarpışma/görüş hattı, A* yol bulma ve varlık sınıfları (`Artifact`, `Spill`, `DroppedArtifact`, `Player`, `Visitor`, `Thief`, `Alien`, `Ghost`).
- `js/game.js`: Ana 60 FPS oyun döngüsü, gündüz/gün batımı/gece fazları, tek gece olayı seçici (`selectNightEventType`), tamir/temizlik/uyarı/fener mantığı, ortak uyarı çizimi ve DOM konuşma balonu yerleşimi.
- `js/screens.js`: 5 kayıt slotu yönetimi, `SAVE_VERSION = 6` migration, başlık/kayıt/pause/özel olay/gün sonu ekranları, HUD güncelleme ve gün sonu toplu Restorasyon paneli.

## Yapay zekâ ile nasıl çalıştım
- **Kullandığım araçlar:** Google Antigravity (kodlama ve test ajanı), Claude ile yapmak istediklerimi planlayıp prompt haline getirdim, yerel Python HTTP sunucusu ve Chrome Lighthouse.
- **En çok işe yarayan üç prompt:**
1. Eser tamir ve zorluk dengesi prompt’u: Önce mevcut dosyaları okuyup plan çıkarmasını, Müze Güvenliği barını eser dayanıklılık ortalamasına bağlamasını, kademeli tamir + Tamir Kiti + gün sonu Restorasyon eklemesini ve tüm sayısal değerleri js/config.js içinde toplamasını istemek.
2. Özel NPC ve Gece Olayları prompt’ları: Yaşlı Teyze, Okul Gezisi, Uzaylı Gecesi ve Hayalet Gecesi’ni net kabul kriterleriyle (minimum gün aralıkları, kayıt uyumluluğu, ortak işaret fonksiyonu ve pause davranışı) adım adım tanımlamak.
3. Erişilebilirlik iyileştirme prompt’u: viewport yakınlaştırma kısıtlarını kaldırıp dokunmatik engellemeyi CSS touch-action: none ile çözmesini, içeriği <main> içine almasını ve Lighthouse Accessibility 100 olana kadar kontrast/ARIA uyarılarını gidermesini istemek.
- **Ajanın yanlış yaptığı ve benim düzelttiğim bir şey:** Ajan ilk uygulamada Yaşlı Teyze’yi yalnızca yanlış uyarıldığında çantayla vuracak, doğru uyarıldığında ise özür dileyip sakinleşecek şekilde yapmıştı. Bunun yeterince zorlaştırıcı olmadığını görüp teyzeyi her uyarıda (doğru ya da yanlış) çantayla saldıran, ancak doğru uyarıda daha uzun kaçma süresi ve yüksek bonus veren bir risk–ödül NPC’sine dönüştürttüm. Ayrıca düşük kontrastlı butonlar ve user-scalable=no kısıtı Lighthouse’da uyarı verince bunları düzelttirdim.
- **İlk hâlden son hâle yaptığım en önemli tasarım değişikliği ve nedeni:** İlk sürümde 4. güne gelindiğinde hasarlar birikiyor, Müze Güvenliği yalnızca düşüyor ve oyuncunun toparlanma yolu kalmıyordu. Güvenliği tüm eserlerin dayanıklılık ortalamasına bağlayıp basılı tutarak kademeli tamir, Tamir Kiti ekonomisi ve gün sonu toplu Restorasyon ekleyerek oyunu tek yönlü zorluktan stratejik toparlanmaya açtım.
- **Yapay zekânın önerdiği ama kabul etmediğim bir şey ve nedeni:** Ajan ileri günlerde Uzaylı Gecesi’nde aynı anda hırsızların da spawn olmasını (MIXED_WITH_THIEVES_MIN_DAY) eklemişti. Aynı gecede farklı özel olayların karışması oynanışı karmaşık ve haksız hâle getireceği için bunu kaldırttım; yerine her gece yalnızca tek tür seçen Gece Olayı Seçici (normal / alien / ghost) ve Okul Gezisi gecesinde özel olay engeli koydurdum.

## Zorluklar ve öğrendiklerim
Safari & file:// CORS engeli: ES6 modülleri (<script type="module">) Safari’de doğrudan dosya olarak açıldığında CORS nedeniyle engellendi; yerel HTTP sunucusu (python3 -m http.server) ile çalıştırmanın hem modüller hem localStorage için zorunlu olduğunu gördüm.
Kayıt uyumluluğu: Yeni özellikler eklendikçe kayıt şeması 6 sürüme ulaştı (SAVE_VERSION = 6). Mevcut 4. gün kayıtlarını bozmamak için her sürümde geriye dönük migration yazmanın ve gece ortası durumlarını (gece türü, aktif hayaletler, fener enerjisi) serileştirmenin önemini öğrendim.
Erişilebilirlik ve okunabilirlik: Pixel oyunlarda bile WCAG AA renk kontrastı, <main> / role="dialog" semantiği ve yüksek çözünürlüklü konuşma balonu katmanıyla hem retro estetik hem de Lighthouse Accessibility 100 birlikte sağlanabiliyor.
Merkezi dengeleme: Tüm hız, süre, olasılık ve puan sabitlerini tek bir js/config.js dosyasında toplamak zorluk ayarını çok hızlandırdı.

## Kaynaklar ve lisanslar
- **Yazı tipi:** `Press Start 2P` (Cody "CodeMan38" Boisclair) — Google Fonts (`https://fonts.google.com/specimen/Press+Start+2P`), lisans: **SIL Open Font License, Version 1.1 (OFL-1.1)**.
- **İkonlar ve görseller:** Harici görsel/ikon paketi kullanılmadı; tüm sprite ve ikonlar `js/sprites.js` içinde kodla üretildi (favicon `index.html` içinde inline SVG).
- **Sesler:** Harici ses dosyası kullanılmadı; tüm efektler `js/audio.js` içinde Web Audio API ile anlık üretiliyor.
- **3B modeller:** Kullanılmadı.
