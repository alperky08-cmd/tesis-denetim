// Giriş şifresi: şifre koda düz yazılmaz, yalnızca PBKDF2-SHA256 özeti (tuzlu) karşılaştırılır.
// Doğru şifre bir kez girilince bu cihazda hatırlanır; şifre değişirse yeniden sorulur.
// Not: Kod herkese açık olduğundan bu, meraklıları uzak tutan hafif bir kilittir.
(function () {
  const TUZ = 'tesis-denetim-2026';
  const TUR = 150000;
  const OZET = 'd20c19492b1104ebce376d01f19906bfbbb432f97a3cdb444198eccff01b416a';
  const ANAHTAR = 'tdKilit';
  const kok = document.documentElement;

  try { if (localStorage.getItem(ANAHTAR) === OZET) return; } catch (e) {}
  kok.classList.add('kilitli');

  async function ozet(sifre) {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', enc.encode(sifre), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(TUZ), iterations: TUR }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  function kur() {
    const d = document.createElement('div');
    d.className = 'kilit';
    d.innerHTML = '<form class="kilit-kutu" autocomplete="on">' +
      '<img src="icon-192.png" alt="" class="kilit-simge">' +
      '<h1>Tesis Denetim</h1>' +
      '<p class="muted">Devam etmek için şifreyi girin.</p>' +
      '<input type="text" name="username" value="tesis-denetim" autocomplete="username" hidden>' +
      '<input type="password" id="kilitSifre" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Şifre" required>' +
      '<button type="submit" class="btn primary">Giriş</button>' +
      '<p class="kilit-hata" hidden></p></form>';
    document.body.appendChild(d);
    const inp = d.querySelector('#kilitSifre'), hata = d.querySelector('.kilit-hata'), btn = d.querySelector('button');
    setTimeout(() => inp.focus(), 50);
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      hata.hidden = true;
      if (!window.crypto || !crypto.subtle) { hata.textContent = 'Bu tarayıcı şifre kontrolünü desteklemiyor.'; hata.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'Kontrol ediliyor…';
      const h = await ozet(inp.value);
      btn.disabled = false; btn.textContent = 'Giriş';
      if (h === OZET) {
        try { localStorage.setItem(ANAHTAR, OZET); } catch (e) {}
        kok.classList.remove('kilitli');
        d.remove();
      } else {
        hata.textContent = 'Şifre yanlış.'; hata.hidden = false;
        inp.select();
      }
    });
  }
  if (document.body) kur(); else document.addEventListener('DOMContentLoaded', kur);
})();
