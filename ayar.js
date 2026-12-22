// Görünüm ayarları (boyut ve tema). Sayfa çizilmeden önce head'de uygulanır, böylece renk/boyut sıçraması olmaz.
// localStorage 'tdAyar' = { olcek: 50..100 (yüzde), yazi: 6..17 (madde metninin puntosu; varsayılan 15), pdfOlcek: 20..130 (yüzde, yalnız çıktı; %100 = eski ölçeğin %25'i, PDF_TABAN), pdfYazi: 5..12 (rapor metninin puntosu, yalnız çıktı; varsayılan 11), pdfFoto: 20..300 (yüzde; 100 = ~11 cm), tema: 'petrol' | ..., ustPanel: 'kucul' (kaydırınca küçülür) | 'sabit' }
(function () {
  const ANAHTAR = 'tdAyar';
  // brand/accent/zemin: Ayarlar'daki küçük önizleme ve telefonun üst çubuğu için (asıl renkler style.css'te html[data-tema])
  const TEMALAR = {
    petrol:   { ad: 'Petrol & kehribar', grup: 'Klasik', brand: '#0f4c5c', accent: '#f2a541', zemin: '#e9f0f0' },
    lacivert: { ad: 'Lacivert & mercan', grup: 'Klasik', brand: '#1e3a5f', accent: '#ff8a65', zemin: '#eceff4' },
    antrasit: { ad: 'Antrasit & turkuaz', grup: 'Klasik', brand: '#2d333b', accent: '#3cc1b4', zemin: '#eef0f2' },
    murdum:   { ad: 'Mürdüm & altın', grup: 'Klasik', brand: '#4a2c4f', accent: '#e0b44c', zemin: '#f1edf1' },
    orman:    { ad: 'Orman yeşili & bal', grup: 'Klasik', brand: '#24543a', accent: '#f0b84a', zemin: '#ecf1ec' },
    bordo:    { ad: 'Bordo & hardal', grup: 'Klasik', brand: '#6b1f2a', accent: '#e3b341', zemin: '#f3eeee' },
    adacayi:  { ad: 'Adaçayı & krem', grup: 'Yumuşak', brand: '#56705f', accent: '#eccf97', zemin: '#f3f3ea' },
    lavanta:  { ad: 'Lavanta & şeftali', grup: 'Yumuşak', brand: '#6b6391', accent: '#f4c3a5', zemin: '#f3f1f8' },
    pus:      { ad: 'Pus mavisi & buğday', grup: 'Yumuşak', brand: '#4d7087', accent: '#edd190', zemin: '#eef3f6' },
    gul:      { ad: 'Gül kurusu & pudra', grup: 'Yumuşak', brand: '#93606a', accent: '#f4cfb6', zemin: '#f8f1ef' },
    ege:      { ad: 'Ege avlusu', grup: 'Claude’un seçtikleri', aciklama: 'Kireç beyazı duvar, kobalt kapı, begonvil', brand: '#234b8c', accent: '#f79abf', zemin: '#f7f4ec' },
    kutup:    { ad: 'Kutup ışıkları', grup: 'Claude’un seçtikleri', aciklama: 'Koyu tema: gece gökyüzü ve yeşil ışık', brand: '#38418a', accent: '#7eecc0', zemin: '#0f1424' }
  };
  const VARSAYILAN = { olcek: 100, yazi: 15, pdfOlcek: 100, pdfYazi: 11, pdfFoto: 100, tema: 'petrol', ustPanel: 'kucul' };
  const PDF_TABAN = 0.25;   // kullanıcı isteği (sw v32): eski PDF ölçeğinin %25'i yeni %100 (varsayılan)
  const PDF_YAZI_TABAN = 11;   // baskıda rapor metni 11pt
  const YAZI_TABAN = 15;   // style.css'te madde metni 15px; diğer yazılar aynı oranda değişir
  const oku = () => { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(ANAHTAR)) }; } catch (e) { return { ...VARSAYILAN }; } };
  function uygula(a) {
    const kok = document.documentElement;
    const olcek = Math.min(100, Math.max(50, +a.olcek || 100));
    kok.style.setProperty('--olcek', olcek / 100);
    const yazi = Math.min(17, Math.max(6, Math.round(+a.yazi) || YAZI_TABAN));
    kok.style.setProperty('--yazi', yazi / YAZI_TABAN);
    kok.style.setProperty('--pdfyazi', Math.min(12, Math.max(5, Math.round(+a.pdfYazi) || PDF_YAZI_TABAN)) / PDF_YAZI_TABAN);
    kok.style.setProperty('--pdffoto', Math.min(300, Math.max(20, +a.pdfFoto || 100)) / 100);
    kok.style.setProperty('--pdf', PDF_TABAN * Math.min(130, Math.max(20, +a.pdfOlcek || 100)) / 100);
    const tema = TEMALAR[a.tema] ? a.tema : 'petrol';
    if (tema === 'petrol') delete kok.dataset.tema; else kok.dataset.tema = tema;
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = TEMALAR[tema].brand;
    // Küçük boyutta iPhone, yazı alanına dokununca sayfayı kendiliğinden büyütmesin
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp) vp.content = 'width=device-width, initial-scale=1, viewport-fit=cover' + (olcek < 100 || yazi < YAZI_TABAN ? ', maximum-scale=1' : '');
  }
  // v36'da %25'e kadar inilebiliyordu; kayıtlı değer %50'nin altındaysa %50 olarak kaydedilir (çubuk ve etiket doğru görünsün)
  try { const k = JSON.parse(localStorage.getItem(ANAHTAR)); if (k && +k.olcek < 50) { k.olcek = 50; localStorage.setItem(ANAHTAR, JSON.stringify(k)); } } catch (e) {}
  window.AYAR = {
    TEMALAR, VARSAYILAN, YAZI_TABAN, PDF_YAZI_TABAN,
    get: oku,
    set(degisen) { const a = { ...oku(), ...degisen }; try { localStorage.setItem(ANAHTAR, JSON.stringify(a)); } catch (e) {} uygula(a); return a; },
    sifirla() { try { localStorage.removeItem(ANAHTAR); } catch (e) {} uygula(VARSAYILAN); }
  };
  uygula(oku());
})();
