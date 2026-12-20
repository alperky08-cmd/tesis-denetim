// Görünüm ayarları (boyut ve tema). Sayfa çizilmeden önce head'de uygulanır, böylece renk/boyut sıçraması olmaz.
// localStorage 'tdAyar' = { olcek: 80..100 (yüzde), tema: 'petrol' | ... }
(function () {
  const ANAHTAR = 'tdAyar';
  const TEMALAR = {
    petrol:   { ad: 'Petrol & kehribar', brand: '#0f4c5c' },
    lacivert: { ad: 'Lacivert & mercan', brand: '#1e3a5f' },
    antrasit: { ad: 'Antrasit & turkuaz', brand: '#2d333b' },
    murdum:   { ad: 'Mürdüm & altın', brand: '#4a2c4f' },
    orman:    { ad: 'Orman yeşili & bal', brand: '#24543a' },
    bordo:    { ad: 'Bordo & hardal', brand: '#6b1f2a' }
  };
  const VARSAYILAN = { olcek: 100, tema: 'petrol' };
  const oku = () => { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(ANAHTAR)) }; } catch (e) { return { ...VARSAYILAN }; } };
  function uygula(a) {
    const kok = document.documentElement;
    const olcek = Math.min(100, Math.max(80, +a.olcek || 100));
    kok.style.setProperty('--olcek', olcek / 100);
    const tema = TEMALAR[a.tema] ? a.tema : 'petrol';
    if (tema === 'petrol') delete kok.dataset.tema; else kok.dataset.tema = tema;
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = TEMALAR[tema].brand;
    // Küçük boyutta iPhone, yazı alanına dokununca sayfayı kendiliğinden büyütmesin
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp) vp.content = 'width=device-width, initial-scale=1, viewport-fit=cover' + (olcek < 100 ? ', maximum-scale=1' : '');
  }
  window.AYAR = {
    TEMALAR, VARSAYILAN,
    get: oku,
    set(degisen) { const a = { ...oku(), ...degisen }; try { localStorage.setItem(ANAHTAR, JSON.stringify(a)); } catch (e) {} uygula(a); return a; },
    sifirla() { try { localStorage.removeItem(ANAHTAR); } catch (e) {} uygula(VARSAYILAN); }
  };
  uygula(oku());
})();
