'use strict';
/* ---------- Kapasite karşılaştırma ----------
   Belge kapasitesi (Word'den, yapıştırarak ya da elle) ile denetimde bulunan uygulama kapasitesi yan yana.
   Veri: cur.kapasite = { satirlar: [{ id, belge, uyg }] }. Dolu satır varsa tablo raporda da çıkar.
   Fark kaydedilmez, her seferinde iki metinden hesaplanır.
   Ekran yardımcıları ($, esc, toast, cur, norm…) app.js'tedir; buradaki işlevler çalışırken onlara başvurur. */

const KAP = (() => {
  /* ---- Taranmış metni düzeltme ----
     Taramada I, İ, ı, i, l, | birbirine, O ile 0 birbirine karışıyor ("slNlF", "ARAÇL|K"). Önce sık geçen kapasite
     sözcüklerine bakılır; listede yoksa yalnız büyük harfli sözcüklerde ünlü uyumuyla ı / i seçilir. */
  const SOZLUK = ('oda odalı odası yatak yataklı suit süit apart daire dairesi villa kişi kişilik sınıf sınıfı alakart lokanta lokantası restoran kafeterya kafe pastane ' +
    'açık kapalı yemek alanı alan alanlı yüzme havuzu havuz havuzlu çocuk teras bar barı lobi kat bahçe snack disko diskotek gece kulübü araç araçlık otopark otoparkı garaj ' +
    'toplantı salonu salon çok amaçlı konferans kongre balo spor aletli jimnastik fitness spa sauna hamam türk hamamı buhar masaj odaları sağlıklı yaşam merkezi güzellik ' +
    'satış ünitesi üniteleri mağaza dükkan plaj iskele tenis kortu basketbol voleybol futbol sahası mini golf kulüp kulübü oyun bilardo masa tenisi su kaydırağı kaydırak ' +
    'yıldızlı pansiyon kamp karavan çadır marina yat bağlama kapasiteli kapasitesi adet ana tali ikinci birinci üçüncü lüks bedensel engelli odalar mutfak kahvaltı kiosk kır kahvesi ' +
    'dinlenme aktivite atölye sergi sinema tiyatro amfi animasyon bowling binicilik termal kür tedavi buz pisti kayak ve veya ile için personel').split(' ');
  const iskelet = s => Array.from(s, h => 'ıiIİl|!1'.includes(h) ? 'i' : 'oO0öÖ'.includes(h) ? 'o' : h.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('');
  const sozluk = new Map(); for (const s of SOZLUK) if (!sozluk.has(iskelet(s))) sozluk.set(iskelet(s), s);
  const ON = /[eiöüİEÖÜ]/, UNLU = /[aeıioöuüâîû]/;
  function sozcuk(s) {
    if (!/[a-zçğıöşüâîû]/i.test(s) && !/İ/.test(s)) return s;
    if (/^\d*[lI|]\d+$/.test(s)) return s.replace(/[lI|]/g, '1');          // "l8" → 18
    if (/^\d+[oO]+$/.test(s)) return s.replace(/[oO]/g, '0');               // "2O" → 20
    if (/^\d/.test(s)) return s.toLocaleLowerCase('tr');                     // "2Y", "100m2"
    const bilinen = sozluk.get(iskelet(s)); if (bilinen) return bilinen;
    const say = r => (s.match(r) || []).length;
    const buyuk = say(/[A-ZÇĞİÖŞÜ]/g), kucuk = say(/[a-zçğıöşü]/g) - say(/l/g);
    const karisik = buyuk && buyuk >= kucuk;                                  // büyük yazılmış, taramada bozulmuş
    let out = '';
    for (let k = 0; k < s.length; k++) {
      const h = s[k];
      if (!(h === '|' || (h === '!' && k < s.length - 1) || (h === 'I' && buyuk > 1) || (h === 'l' && karisik))) { out += h.toLocaleLowerCase('tr'); continue; }
      const onceki = [...out].reverse().find(x => UNLU.test(x)), sonraki = s.slice(k + 1).match(/[aeöüouEAİÖÜOUiı]/)?.[0];
      out += onceki ? (/[eiöüî]/.test(onceki) ? 'i' : 'ı') : sonraki && ON.test(sonraki) ? 'i' : 'ı';
    }
    return out;
  }
  const duzelt = s => s.replace(/[\s\u00a0]+/g, ' ').replace(/[\p{L}\d|!]+/gu, sozcuk).replace(/\s+([,;.)])/g, '$1').replace(/\)\s*([+–-])\s*/g, ') $1 ').trim();
  const kirp = s => s.replace(/^[\s,;+•·*–-]+|[\s,;+–-]+$/g, '').replace(/([^\d\s])\.$/, '$1').trim();

  /* Virgül satır ayırır: ayraç içindeki ve iki rakam arasındaki ("1,5") virgül ayırmaz.
     Satır sonu ayırmaz (taramada cümle ortasında bölünüyor); metinde hiç virgül yoksa her satır ayrı alınır. */
  function virgulBol(s) {
    const out = ['']; let d = 0;
    for (let k = 0; k < s.length; k++) {
      const h = s[k];
      if (h === '(') d++; else if (h === ')') d = Math.max(0, d - 1);
      const kapanir = !d || s.indexOf(')', k) < 0;                            // kapanmamış ayraç gerisini yutmasın
      if ((h === ',' || h === ';') && kapanir && !(/\d/.test(s[k - 1] || '') && /\d/.test(s[k + 1] || ''))) out.push(''); else out[out.length - 1] += h;
    }
    return out;
  }
  function ayir(metin) {
    let t = String(metin).replace(/\r/g, '').replace(/^\s*(?:belge(?:li)?\s+)?kapasite(?:si)?\s*[:：]\s*/i, '');
    t = t.replace(/(\p{L})[-\u00ad]\n\s*(?=\p{Ll})/gu, '$1');                 // satır sonunda tireyle bölünmüş sözcük
    const parca = /[,;]/.test(t) ? virgulBol(t.replace(/\n+/g, ' ')) : t.split('\n');
    return parca.map(p => kirp(duzelt(p))).filter(Boolean);
  }
  // "18 oda (2y) + 1 suit (2y) - 38 yatak" → üç parça. Yalnız ardından sayı gelen + ve - ayırır.
  const isaretBol = s => s.split(/\s*[+]\s*(?=\d)|(?:\s+[–-]\s*|\)\s*[–-]\s*)(?=\d)/).map((p, i, a) => i < a.length - 1 && (p.match(/\(/g) || []).length > (p.match(/\)/g) || []).length ? p + ')' : p).map(kirp).filter(Boolean);

  /* ---- Fark ----
     Metindeki "sayı + birim" çiftleri bulunur; "2. sınıf" gibi sıra sayıları ve ayraç içi ("2y") çift sayılmaz. */
  const SAYI = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?!\d)(?!\.\s*\p{L})\s*((?:\p{L}[\p{L}²³]*\d?)?)/gu;
  const parantezsiz = s => s.replace(/\([^)]*\)?/g, ' ');
  const ciftler = s => [...parantezsiz(s).matchAll(SAYI)].map(m => ({ n: +(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : '')), birim: m[3] }));
  const birimKok = b => iskelet(b).replace(/(?:iik|iuk)$/, '').replace(/^(yatak|oda)ii$/, '$1');
  const birimAd = b => { const k = b.toLocaleLowerCase('tr'); return k.replace(/^(.{2,}?)l[ıiuü]k$/, '$1') || 'adet'; };
  const sayiYaz = n => (Math.round(n * 100) / 100).toLocaleString('tr-TR');
  const BOS_SOZ = new Set(['adet', 'var', 'mevcut', 'olmus', 'toplam', 've', 'ayni', 'tane'].map(iskelet));
  const sozler = s => (s.split(/(\([^)]*\)?)/).map(p => p[0] === '(' ? p : p.replace(SAYI, ' $3 ')).join(' ').match(/[\p{L}\d]+/gu) || []).map(iskelet).filter(x => !BOS_SOZ.has(x));
  const KALK = /^0$|(?:^|\s)(?:yok|yoktur|kaldır\S*|iptal(?: edil\S*)?)$/;

  // Dönüş: [{ k: 'art' | 'az' | 'kal' | 'ilv' | 'ayni' | 'deg' | 'uyari', t }]; uyarılar rapora girmez
  function fark(belge, uyg) {
    const b = (belge || '').trim(), u = (uyg || '').trim(), kucuk = u.toLocaleLowerCase('tr').replace(/[.\s]+$/, '');
    if (!u) return [];
    if (!b) return KALK.test(kucuk) ? [] : [{ k: 'ilv', t: 'İlave' }];
    if (KALK.test(kucuk)) return [{ k: 'kal', t: 'Kaldırılmış' }];
    if (norm(b).replace(/\s+/g, '') === norm(u).replace(/\s+/g, '')) return [{ k: 'ayni', t: 'Aynı' }];
    const bc = ciftler(b), uc = ciftler(u), ortuk = !bc.length;                // "teras bar" = 1 adet
    if (ortuk && uc.length) bc.push({ n: 1, birim: '' });
    const out = [], kalan = [...bc]; let eslesmeyen = 0;
    for (const x of uc) {
      let i = kalan.findIndex(y => x.birim && birimKok(y.birim) === birimKok(x.birim));
      if (i < 0 && bc.length === 1 && kalan.length === 1 && (!x.birim || iskelet(x.birim) === 'adet' || (ortuk && sozler(b).includes(iskelet(x.birim))))) i = 0;
      if (i < 0) { if (!x.birim && bc.length > 1) return [{ k: 'uyari', t: 'Bu satırda birden çok sayı var; önce “Böl” ile ayırın' }]; eslesmeyen++; continue; }
      const y = kalan.splice(i, 1)[0], f = x.n - y.n, ad = ortuk ? 'adet' : birimAd(y.birim);
      if (!x.n && y.n) out.push({ k: 'kal', t: bc.length > 1 ? `${y.n} ${ad} kaldırılmış` : 'Kaldırılmış' });
      else if (f) out.push({ k: f > 0 ? 'art' : 'az', t: `${sayiYaz(Math.abs(f))} ${ad} ${f > 0 ? 'artmış' : 'azalmış'}` });
    }
    const bs = new Set(sozler(b)), yeni = sozler(u).some(x => !bs.has(x) && !bc.some(y => y.birim && birimKok(y.birim) === birimKok(x)));
    if ((eslesmeyen || yeni) && !out.some(x => x.k === 'kal')) out.push({ k: 'deg', t: 'Değişmiş' });
    if (out.length) return kalan.length && uc.length && !ortuk ? [...out, { k: 'uyari', t: 'Satırdaki öbür sayılar karşılaştırılmadı' }] : out;
    if (kalan.length && !ortuk && !/^(var|aynı|mevcut)$/.test(kucuk)) return [{ k: 'uyari', t: uc.length ? 'Satırdaki öbür sayılar karşılaştırılmadı' : 'Sayı yazılmadı' }];
    return [{ k: 'ayni', t: 'Aynı' }];
  }
  // Raporda yalnız "20" yazan hücreye belgedeki birim eklenir: "20 oda"
  function uygYaz(belge, uyg) {
    const u = (uyg || '').trim(), c = ciftler(belge || '');
    return /^[\d.]+$/.test(u) && +u !== 0 && c.length === 1 && c[0].birim ? `${u} ${c[0].birim}` : u;
  }

  /* Uzun Word dosyasından (tesisin bütün evrakı olabilir) kapasiteye benzeyen paragraflar */
  const IPUCU = /\b(oda|suit|yatak|kisilik|lokanta|restoran|havuz\w*|bar|otopark\w*|araclik|salon\w*|yemek alani)\b/g;
  const benzer = satirlar => satirlar.filter(s => new Set(norm(duzelt(s)).match(IPUCU) || []).size >= 2);

  return { ayir, isaretBol, fark, uygYaz, benzer, duzelt, kirp };
})();

/* ---------- Ekran ---------- */
const kapSatirlar = insp => insp?.kapasite?.satirlar || [];
const kapDolu = insp => kapSatirlar(insp).filter(r => r.belge.trim() || r.uyg.trim());
const kapFarkHTML = r => KAP.fark(r.belge, r.uyg).map(f => `<span class="kf kf-${f.k}">${esc(f.t)}</span>`).join('');
const kapAlt = r => kapFarkHTML(r) || (r.belge.trim() ? '<button type="button" class="tbtn" data-kap="ayni">= Aynı</button><button type="button" class="tbtn" data-kap="kaldir">Kaldırılmış</button>' : '');
const kapYeni = (belge = '', uyg = '') => ({ id: uid(), belge, uyg });

function viewKapasite(insp) {
  setHeader('Kapasite', `#/d/${insp.id}`);
  const n = kapSatirlar(insp).length;
  $('#app').innerHTML = `
    <div class="card eh-yukle" id="kapDrop">
      <b>${esc(insp.tesis.ad)}</b>
      <p class="small muted">Belge kapasitesini Word'den ya da kopyaladığınız metinden alın. Virgülle ayrılan her kapasite ayrı satır olur ve küçük harfe çevrilir.</p>
      <div class="row">
        <button type="button" class="btn sm ${n ? '' : 'primary'}" data-kap="yapistir">📋 Metni yapıştır</button>
        <label class="btn sm">📄 Word dosyası seç<input type="file" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" data-kap-file hidden></label>
      </div>
      <div id="kapYapistir" class="eh-yap" hidden>
        <p class="small muted" id="kapNot" hidden></p>
        <textarea id="kapMetin" rows="6" placeholder="ör. 18 ODA (2Y) + 1 SUIT (2Y) - 38 YATAK, 50 KİŞİLİK 2. SINIF LOKANTA, 20 ARAÇLIK OTOPARK" aria-label="Belge kapasitesi metni"></textarea>
        <button type="button" class="btn sm primary" data-kap="ayir">Satırlara ayır</button>
      </div>
    </div>
    <div id="kapListe"></div>`;
  kapCiz();
}
function kapCiz() {
  const box = $('#kapListe'); if (!box) return;
  const v = kapSatirlar(cur);
  box.innerHTML = `${v.length ? `<div class="kap">
      <div class="kap-h"><span>Belge kapasitesi</span><span>Uygulama kapasitesi</span></div>
      ${v.map((r, i) => `<div class="kap-s" data-kid="${r.id}">
        <textarea rows="1" data-kap-f="belge" placeholder="belgede yok" aria-label="Belge kapasitesi">${esc(r.belge)}</textarea>
        <textarea rows="1" data-kap-f="uyg" placeholder="ör. 20" aria-label="Uygulama kapasitesi">${esc(r.uyg)}</textarea>
        <div class="kap-b"><button type="button" class="tbtn" data-kap="bol">✂ Böl</button>${i ? '<button type="button" class="tbtn" data-kap="birlestir" aria-label="Üst satırla birleştir" title="Üst satırla birleştir">⤒</button>' : ''}<button type="button" class="tbtn" data-kap="sil" aria-label="Satırı sil" title="Satırı sil">🗑</button></div>
        <div class="kap-f">${kapAlt(r)}</div>
      </div>`).join('')}
    </div>` : ''}
    <div class="row kap-ek">
      <button type="button" class="btn sm" data-kap="ekle-belge">+ Belge satırı</button>
      <button type="button" class="btn sm" data-kap="ekle-ilave">+ İlave kapasite</button>
      ${v.length ? '<button type="button" class="btn sm danger" data-kap="temizle">Tümünü sil</button>' : ''}
    </div>
    ${v.length ? `<p class="small muted">Yalnız sayı yazmanız yeterli: belgede “18 oda” varsa “20” yazınca “2 oda artmış”, “0” yazınca “Kaldırılmış” görünür. “Böl”, satırı imlecin olduğu yerden ayırır; imleç metnin içinde değilse “+” ve “-” işaretlerinden böler. Bu tablo raporda da yer alır.</p>` : ''}`;
  $$('.kap textarea', box).forEach(kapBoy);
}
function kapBoy(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
function kapTazele(odak, alan = 'belge') {
  const y = window.scrollY; scheduleSave(); kapCiz(); window.scrollTo(0, y);
  if (odak) $(`.kap-s[data-kid="${odak}"] [data-kap-f="${alan}"]`)?.focus();
}
const kapVeri = () => (cur.kapasite ||= { satirlar: [] });
function kapGeriAl(eski) { const id = cur.id; return ['Geri al', () => { if (cur?.id !== id) return toast('Geri almak için bu denetimin kapasite sayfasını açın.'); cur.kapasite = eski; scheduleSave(); kapCiz(); }]; }
function kapEkle(metin) {
  const s = KAP.ayir(metin); if (!s.length) { toast('Metinde kapasite bulunamadı.'); return false; }
  const eski = structuredClone(cur.kapasite);
  kapVeri().satirlar.push(...s.map(x => kapYeni(x)));
  kapTazele(); toast(`${s.length} satır eklendi.`, 5000, kapGeriAl(eski));
  return true;
}
function kapKutu(metin, not) {
  $('#kapYapistir').hidden = false; $('#kapMetin').value = metin;
  $('#kapNot').textContent = not; $('#kapNot').hidden = !not;
}
async function kapDosya(f) {
  const id = cur.id;
  try {
    const satirlar = (await EKSIK.docxSatirlar(f)).map(s => s.trim()).filter(Boolean);
    if (cur?.id !== id || !$('#kapListe')) return;
    const tum = satirlar.join('\n'); if (!tum) throw new Error('içinde metin bulunamadı.');
    if (tum.length <= 600) { kapEkle(tum); return; }
    // Uzun dosyada kapasite metnin bir parçasıdır: neyin alınacağını denetçi görüp onaylar
    const b = KAP.benzer(satirlar);
    kapKutu((b.length ? b : satirlar).join('\n'), b.length ? 'Dosya uzun; yalnız kapasiteye benzeyen bölümler alındı. Kontrol edin, fazlasını silip “Satırlara ayır”a basın.' : 'Dosyada kapasiteye benzeyen bölüm bulunamadı, metnin tamamı alındı. Kapasite dışındaki yazıları silip “Satırlara ayır”a basın.');
  } catch (e) { alert('Dosya okunamadı: ' + e.message); }
}
function kapBol(r, t) {
  const p = t ? t.selectionStart : 0, on = KAP.kirp(r.belge.slice(0, p)), arka = KAP.kirp(r.belge.slice(p));
  const parca = on && arka ? [on, arka] : KAP.isaretBol(r.belge);
  if (parca.length < 2) { toast('Önce metnin içinde, bölmek istediğiniz yere dokunun; sonra “Böl”e basın.', 3500); return; }
  const v = kapVeri().satirlar, i = v.indexOf(r), ayni = r.uyg.trim() && r.uyg.trim() === r.belge.trim();
  const yeni = parca.map(x => kapYeni(x, ayni ? x : ''));
  yeni[0].id = r.id; if (!ayni) yeni[0].uyg = r.uyg;
  v.splice(i, 1, ...yeni); kapTazele();
}
function kapTikla(b) {
  const act = b.dataset.kap, s = b.closest('.kap-s'), v = kapSatirlar(cur), i = s ? v.findIndex(x => x.id === s.dataset.kid) : -1, r = v[i];
  if (act === 'yapistir') { const y = $('#kapYapistir'); y.hidden = !y.hidden; if (!y.hidden) $('#kapMetin').focus(); return; }
  if (act === 'ayir') { const m = $('#kapMetin'); if (!m.value.trim()) return toast('Önce metni yapıştırın.'); if (kapEkle(m.value)) { m.value = ''; $('#kapNot').hidden = $('#kapYapistir').hidden = true; } return; }
  if (act === 'ekle-belge' || act === 'ekle-ilave') { const y = kapYeni(); kapVeri().satirlar.push(y); return kapTazele(y.id, act === 'ekle-ilave' ? 'uyg' : 'belge'); }
  if (act === 'temizle') { const eski = structuredClone(cur.kapasite); if (!confirm('Kapasite satırlarının tümü silinsin mi?')) return; cur.kapasite.satirlar = []; kapTazele(); return toast('Kapasite satırları silindi.', 6000, kapGeriAl(eski)); }
  if (!r) return;
  if (act === 'ayni') { r.uyg = r.belge; return kapTazele(); }
  if (act === 'kaldir') { r.uyg = '0'; return kapTazele(); }
  if (act === 'bol') return kapBol(r, $('[data-kap-f="belge"]', s));
  const eski = structuredClone(cur.kapasite);
  if (act === 'sil') { v.splice(i, 1); kapTazele(); toast('Satır silindi.', 6000, kapGeriAl(eski)); }
  if (act === 'birlestir') { const u = v[i - 1]; for (const a of ['belge', 'uyg']) u[a] = [u[a], r[a]].map(x => x.trim()).filter(Boolean).join(' + '); v.splice(i, 1); kapTazele(); toast('Üst satırla birleştirildi.', 6000, kapGeriAl(eski)); }
}

// Rapor: 1. bölümdeki tesis bilgilerinin altında tablo
function kapRaporHTML(insp) {
  const v = kapDolu(insp); if (!v.length) return '';
  return `<h3>Kapasite karşılaştırması</h3>
    <table class="kapr"><tr><th>Belge kapasitesi</th><th>Uygulama kapasitesi</th><th>Fark</th></tr>
    ${v.map(r => `<tr><td>${esc(r.belge.trim()) || '—'}</td><td>${esc(KAP.uygYaz(r.belge, r.uyg)) || '—'}</td><td>${KAP.fark(r.belge, r.uyg).filter(f => f.k !== 'uyari').map(f => `<b class="kf-${f.k}">${esc(f.t)}</b>`).join('<br>') || '—'}</td></tr>`).join('')}</table>`;
}

document.addEventListener('click', e => { const b = e.target.closest('[data-kap]'); if (b && cur) kapTikla(b); });
document.addEventListener('input', e => {
  const t = e.target; if (!t.matches('[data-kap-f]') || !cur) return;
  const s = t.closest('.kap-s'), r = kapSatirlar(cur).find(x => x.id === s.dataset.kid); if (!r) return;
  if (t.value.includes('\n')) t.value = t.value.replace(/\n+/g, ' ');
  r[t.dataset.kapF] = t.value; scheduleSave(); kapBoy(t);
  $('.kap-f', s).innerHTML = kapAlt(r);
});
document.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Enter' || !t.matches?.('[data-kap-f]')) return;
  e.preventDefault();
  // Belge sütununda metnin ortasında Enter satırı böler; başka yerde klavyeyi kapatır
  const r = kapSatirlar(cur).find(x => x.id === t.closest('.kap-s').dataset.kid), p = t.selectionStart;
  if (t.dataset.kapF === 'belge' && r && KAP.kirp(t.value.slice(0, p)) && KAP.kirp(t.value.slice(p))) kapBol(r, t); else t.blur();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-kap-file]') && t.files.length) { kapDosya(t.files[0]); t.value = ''; }
});
document.addEventListener('dragover', e => { const z = e.target.closest?.('#kapDrop'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
document.addEventListener('dragleave', e => { e.target.closest?.('#kapDrop')?.classList.remove('drag'); });
document.addEventListener('drop', e => { const z = e.target.closest?.('#kapDrop'); if (!z) return; e.preventDefault(); z.classList.remove('drag'); if (e.dataTransfer?.files?.length) kapDosya(e.dataTransfer.files[0]); });
