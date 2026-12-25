'use strict';
/* ---------- Depolama sayfası ----------
   #/depolama: toplam yer, kolay temizlik ve denetimler (büyükten küçüğe).
   #/depolama/ID: denetimin sekme, madde ve fotoğraf bazında dökümü. #/depolama/silinenler: son silinenlerin dökümü.
   Buradaki silmeler KALICIDIR (Son silinenler'e gitmez, çünkü orası da yer kaplar); her silmeden önce onay sorulur.
   Fotoğraflar tek tek ölçülür (bkz. BOYUT), hiçbir zaman hepsi birden belleğe alınmaz. */
const boyutYaz = b => { const [n, u] = b >= 1e9 ? [b / 1e9, 'GB'] : b >= 1e6 ? [b / 1e6, 'MB'] : [b / 1e3, 'KB']; return `${n.toLocaleString('tr-TR', { maximumFractionDigits: n < 10 && u !== 'KB' ? 1 : 0 })} ${u}`; };
const depTopla = l => l.reduce((t, x) => t + x.b, 0);
let dep = null;          // son ölçüm: { foto, cop, insps, copte, okunamayan }
let depTasiniyor = false; // yer açma (DB.yerAc) sürüyor
let depMesgul = false;   // silme sürerken ikinci silme başlamasın

/* ---------- Ölçme ---------- */
// Boyutu bilinmeyen kayıtları tek tek okuyup ölçer. gecerli() false olursa (başka sayfaya geçildi) null döner.
async function depOlc(gecerli, ilerleme) {
  const [fk, ck, eski] = await Promise.all([DB.keys('photos'), DB.keys('cop'), BOYUT.hepsi()]);
  const bilinen = new Map(eski.map(x => [x.id, x])), okunamayan = [];
  const isler = [...fk.map(id => ({ st: 'photos', id, k: id })), ...ck.map(id => ({ st: 'cop', id, k: 'cop:' + id }))];
  const eksik = isler.filter(x => !bilinen.has(x.k));
  let yeni = [];
  for (const [i, x] of eksik.entries()) {
    if (!gecerli()) { await BOYUT.yaz(yeni); return null; }
    if (i % 5 === 0) ilerleme(i, eksik.length);
    try {
      const v = await DB.get(x.st, x.id); if (!v) continue;
      const o = x.st === 'photos' ? fotoBoyut(v) : depCopBoyut(v);
      bilinen.set(x.k, o); yeni.push(o);
    } catch (e) { okunamayan.push(x.k); console.warn('ölçülemedi', x.k, e); }
    if (yeni.length >= 20) { await BOYUT.yaz(yeni); yeni = []; }
  }
  await BOYUT.yaz(yeni);
  const [insps, rapor] = await Promise.all([DB.all('inspections'), KUCUK.raporOlc()]);
  if (!gecerli()) return null;
  const al = l => l.map(k => bilinen.get(k)).filter(Boolean);
  const cop = al(ck.map(id => 'cop:' + id));
  // Silinmiş (30 gün bekleyen) denetimin fotoğrafları photos deposunda durur
  const copte = new Map(cop.filter(c => c.tur === 'denetim').map(c => [c.inspId, c]));
  return { foto: al(fk), cop, insps, copte, rapor, okunamayan };
}
const depCopBoyut = c => ({
  id: 'cop:' + c.id, tur: c.tur, ad: c.ad, silindi: c.silindi, inspId: c.tur === 'denetim' ? c.kayit.id : c.inspId || c.kayit.inspId,
  n: c.tur === 'foto' ? 1 : c.fotolar?.length || 0, b: c.tur === 'foto' ? fotoBayt(c.kayit) : (c.fotolar || []).reduce((t, p) => t + fotoBayt(p), 0)
});

/* ---------- Gruplama: fotoğraf hangi sekmenin hangi maddesinde? ---------- */
const depListeAd = (insp, l) => isEH(l) ? `Eksik husus: ${ehRef(ehOf(insp, l))}` : isOZ(l) ? ozAd(insp, l) : listInfo(l).ad;
function depGruplar(insp, fotolar) {
  const acik = inspLists(insp), yer = new Map();
  const koy = (l, s, kapali) => { for (const it of s.items) if (!yer.has(it.id)) yer.set(it.id, { l, kapali, no: isEH(l) || isOZ(l) ? it.no : noLabel(it.no), text: it.text, gizli: !kapali && !secVisible(insp, s) }); };
  for (const s of insp.sections) koy(secListOf(insp, s), s, false);
  for (const [l, ss] of Object.entries(insp.kapali || {})) for (const s of ss) koy(l, s, true);
  // Kapatılan hazır listelerin maddeleri denetimde durmaz, şablondan bulunur
  for (const c of CHECKLISTS) if (!acik.includes(c.id)) for (const s of buildSections(c)) koy(c.id, s, true);
  for (const [l, a] of Object.entries(insp.ilave || {})) a.forEach((x, i) => yer.set(x.id, { l, kapali: !acik.includes(l), no: `İlave ${i + 1}`, text: x.baslik || x.note || '' }));
  const g = new Map(), grup = (l, kapali) => { const k = l ?? '?'; if (!g.has(k)) g.set(k, { l, kapali, ad: l ? depListeAd(insp, l) : 'Listede yeri kalmayan fotoğraflar', b: 0, fotolar: [], maddeler: new Map() }); return g.get(k); };
  for (const l of acik) grup(l, false);
  for (const l of Object.keys(insp.kapali || {})) grup(l, true);
  for (const p of fotolar) {
    const y = yer.get(p.itemId), x = grup(y?.l, !!y?.kapali), k = y ? p.itemId : '?';
    if (!x.maddeler.has(k)) x.maddeler.set(k, { id: k, no: y?.no || '', text: y ? y.text : 'Maddesi denetimden çıkarılmış', gizli: y?.gizli, b: 0, fotolar: [] });
    const m = x.maddeler.get(k);
    m.fotolar.push(p); m.b += p.b; x.fotolar.push(p); x.b += p.b;
  }
  return [...g.values()].map(x => ({ ...x, maddeler: [...x.maddeler.values()].sort((a, b) => b.b - a.b) })).sort((a, b) => a.kapali - b.kapali || b.b - a.b);
}
const depFotolari = id => dep.foto.filter(p => p.inspId === id);
const depSahipsiz = d => { const v = new Set([...d.insps.map(i => i.id), ...d.copte.keys()]); return d.foto.filter(p => !v.has(p.inspId)); };

/* ---------- Sayfalar ---------- */
async function viewDepolama(alt, gecerli = depGecerli()) {
  setHeader('Depolama', alt ? '#/depolama' : '#/');
  $('#app').innerHTML = '<div class="card" id="depOlcum"><h3 class="dep-h">Kayıtlar ölçülüyor</h3><p></p><p class="muted small">İlk açılışta her fotoğraf bir kez ölçülür, çok fotoğrafta biraz sürebilir. Sonraki açılışlar hızlıdır.</p></div>';
  let d, est;
  try {
    d = await depOlc(gecerli, (k, n) => { const el = $('#depOlcum p'); if (el) el.textContent = `${k} / ${n}`; });
    if (d) est = await navigator.storage?.estimate?.().catch(() => null);
  } catch (e) { if (gecerli()) $('#app').innerHTML = `<div class="empty">Ölçüm yapılamadı: ${esc(e?.message || 'bilinmeyen hata')}</div>`; return; }
  if (!d || !gecerli()) return;
  dep = d;
  if (alt === 'silinenler') return depSilinenlerCiz();
  if (alt) { const i = dep.insps.find(x => x.id === alt); if (!i) { location.hash = '#/depolama'; return; } return depDenetimCiz(i); }
  depAnaCiz(est);
}
const depGecerli = () => { const no = rotaNo; return () => no === rotaNo; };
const depSatir = (ad, alt, b, dugme = '') => `<div class="dep-s"><span class="dep-a">${ad}${alt ? `<span class="small muted">${alt}</span>` : ''}</span><span class="dep-b">${boyutYaz(b)}</span>${dugme}</div>`;
const depDugme = (is, yazi = 'Sil', ek = '') => `<button type="button" class="btn sm danger" data-dep="${is}" ${ek}>${yazi}</button>`;
const depCopToplam = () => depTopla(dep.cop) + dep.foto.filter(p => dep.copte.has(p.inspId)).reduce((t, p) => t + p.b, 0);

function depAnaCiz(est) {
  const denetimler = dep.insps.map(i => { const f = depFotolari(i.id); return { i, n: f.length, b: depTopla(f), kapali: depGruplar(i, f).filter(g => g.kapali && g.fotolar.length) }; }).sort((a, b) => b.b - a.b);
  const kapali = denetimler.flatMap(d => d.kapali.map(g => ({ i: d.i, g }))).sort((a, b) => b.g.b - a.g.b);
  const sahipsiz = depSahipsiz(dep), cop = depCopToplam(), toplam = depTopla(dep.foto) + depTopla(dep.cop) + dep.rapor.b;
  const ham = dep.foto.reduce((t, p) => t + p.ham, 0), enb = denetimler[0]?.b || 1;
  const bos = est?.usage ? est.usage - toplam : 0;
  const temizlik = [
    ...kapali.map(({ i, g }) => depSatir(`<b>${esc(g.ad)}</b>`, `${esc(i.tesis.ad)} • kapattığınız sekme • ${g.fotolar.length} fotoğraf`, g.b, depDugme('sekme', 'Sil', `data-insp="${i.id}" data-l="${esc(g.l)}"`))),
    dep.cop.length ? depSatir('<b>Son silinenler</b>', `${dep.cop.length} kayıt • <a href="#/depolama/silinenler">ayrıntı</a>`, cop, depDugme('cop-hepsi')) : '',
    sahipsiz.length ? depSatir('<b>Denetimi kalmamış fotoğraflar</b>', `${sahipsiz.length} fotoğraf, hiçbir denetimde görünmüyor`, depTopla(sahipsiz), depDugme('sahipsiz')) : '',
    dep.rapor.n ? depSatir('<b>Rapor için hazırlanan kopyalar</b>', 'Silinince kayıp olmaz; rapor açılınca yeniden hazırlanır', dep.rapor.b, depDugme('rapor')) : ''
  ].join('');
  $('#app').innerHTML = `
    <div class="card">
      <div class="small muted">Kayıtlarınızın kapladığı yer (yaklaşık)</div>
      <div class="dep-top" id="depToplam">${boyutYaz(toplam)}</div>
      <div class="small muted">${dep.insps.length} denetim • ${dep.foto.length} fotoğraf${ham ? ` • ${boyutYaz(ham)} kadarı çizim yapılan fotoğrafların çizimsiz asılları` : ''}</div>
      ${est?.usage ? `<p class="small muted" style="margin:10px 0 0">Tarayıcının bu uygulama için bildirdiği yer: <b>${boyutYaz(est.usage)}</b>.</p>` : ''}
      ${dep.okunamayan.length ? `<p class="small muted" style="margin:10px 0 0">${dep.okunamayan.length} kayıt okunamadı, toplama katılmadı.</p>` : ''}
    </div>
    <div class="card"><h3 class="dep-h">Kolay temizlik</h3>
      ${temizlik || '<p class="small muted" style="margin:0">Temizlenecek kapalı sekme ya da silinmiş kayıt yok.</p>'}</div>
    <div class="card"><h3 class="dep-h">Boşalan yeri telefona geri ver</h3>
      <p class="small" style="margin:0 0 10px">Safari, silinen fotoğrafların yerini telefona kendiliğinden vermez, yeni fotoğraflar için ayrılmış tutar. Silme işiniz bitince bu düğmeye bir kez basın: kalan kayıtlar yeni bir dosyaya kopyalanıp kontrol edilir, sonra eski dosya silinir.</p>
      ${bos > 5e7 ? `<p class="small" style="margin:0 0 10px">Geri verilebilecek yer yaklaşık <b>${boyutYaz(bos)}</b>.</p>` : ''}
      <button type="button" class="btn primary block" data-dep="yer-ac">Boş yeri geri ver</button></div>
    <div class="card"><h3 class="dep-h">Denetimler</h3>
      <p class="small muted" style="margin:0 0 4px">Büyükten küçüğe. Sekmeleri, maddeleri ve fotoğrafları görmek için dokunun.</p>
      ${denetimler.map(({ i, n, b }) => `<a class="dep-s" href="#/depolama/${i.id}"><span class="dep-a"><b>${esc(i.tesis.ad)}</b><span class="small muted">${i.tarih ? fmtDate(i.tarih) + ' • ' : ''}${n} fotoğraf</span><span class="dep-cubuk"><i style="width:${Math.round(b / enb * 100)}%"></i></span></span><span class="dep-b">${boyutYaz(b)}</span><span class="prog-ok">›</span></a>`).join('') || '<p class="small muted">Kayıtlı denetim yok.</p>'}</div>
    <p class="small muted" style="margin:0 2px">Safari'nin telefonda gösterdiği toplam, ziyaret ettiğiniz başka siteleri de içerir; burada yalnız bu uygulama görünür. Uygulamayı hem Safari'de hem ana ekrandaki simgesinden kullandıysanız ikisinin kayıtları ayrıdır, bu sayfayı ikisinde de açın.</p>`;
}

const depYedekNotu = i => i.yedek ? `Son yedek: ${new Date(i.yedek).toLocaleDateString('tr-TR')}.${(i.degisti || 0) > i.yedek ? ' Sonrasında değişiklik yapılmış.' : ''}` : 'Bu denetimin yedeği alınmamış görünüyor.';
function depDenetimCiz(i) {
  const f = depFotolari(i.id), gruplar = depGruplar(i, f);
  setHeader(i.tesis.ad, '#/depolama');
  $('#app').innerHTML = `
    <div class="card">
      <div class="dep-top">${boyutYaz(depTopla(f))}</div>
      <div class="small muted">${i.tarih ? fmtDate(i.tarih) + ' • ' : ''}${f.length} fotoğraf</div>
      <p class="small" style="margin:10px 0">Buradan silinenler <b>kalıcı olarak</b> silinir, geri alınamaz. ${depYedekNotu(i)}</p>
      <div class="row"><button type="button" class="btn sm" data-export="${i.id}">Yedekle</button><a class="btn sm" href="#/d/${i.id}">Denetimi aç</a>${depDugme('denetim', 'Denetimi kalıcı sil', `data-insp="${i.id}"`)}</div>
    </div>
    ${gruplar.map(g => `<div class="card" data-grup="${esc(g.l ?? '?')}">
      <div class="dep-s" style="padding-top:0"><span class="dep-a"><b>${esc(g.ad)}</b><span class="small muted">${g.kapali ? 'Kapattığınız sekme • ' : ''}${g.fotolar.length} fotoğraf</span></span><span class="dep-b">${boyutYaz(g.b)}</span></div>
      ${g.maddeler.map(m => `<details class="dep-m" data-m="${esc(m.id)}"><summary><span class="dep-a"><b>${esc(m.no)}</b> ${esc(m.text.length > 110 ? m.text.slice(0, 109).trim() + '…' : m.text)}<span class="small muted">${m.fotolar.length} fotoğraf${m.gizli ? ' • seçilen sınıfın dışında, raporda görünmüyor' : ''}</span></span><span class="dep-b">${boyutYaz(m.b)}</span></summary>
        <div class="dep-f">${m.fotolar.map(p => `<figure><img data-dep-img="${p.id}" alt="Fotoğraf"><span class="small">${boyutYaz(p.b)}</span>${depDugme('foto', 'Sil', `data-pid="${p.id}"`)}</figure>`).join('')}</div>
        ${m.fotolar.length > 1 ? `<div style="padding-bottom:12px">${depDugme('madde', `Bu maddenin ${m.fotolar.length} fotoğrafını sil`)}</div>` : ''}</details>`).join('')}
      ${g.kapali ? `<div class="row" style="margin-top:10px">${depDugme('sekme', 'Bu sekmeyi kalıcı sil', `data-insp="${i.id}" data-l="${esc(g.l)}"`)}</div>`
        : g.fotolar.length ? `<div class="row" style="margin-top:10px">${depDugme('grup', g.l ? 'Bu sekmenin bütün fotoğraflarını sil' : 'Bu fotoğrafları sil')}</div>` : ''}
    </div>`).join('')}`;
  $('#app').dataset.dep = i.id;
}
function depSilinenlerCiz() {
  setHeader('Son silinenler: kapladığı yer', '#/depolama');
  const l = dep.cop.map(c => { const f = c.tur === 'denetim' ? depFotolari(c.inspId) : null; return { c, n: f ? f.length : c.n, b: c.b + (f ? depTopla(f) : 0) }; }).sort((a, b) => b.b - a.b);
  $('#app').innerHTML = `<div class="card">
      <div class="dep-top">${boyutYaz(depCopToplam())}</div>
      <p class="small muted" style="margin:6px 0 10px">Bu kayıtlar silindikten 30 gün sonra kendiliğinden kalkar. Geri almak için ana sayfadaki “Son silinenler”i kullanın.</p>
      ${l.map(({ c, n, b }) => depSatir(`<b>${esc(c.ad)}</b>`, `${{ denetim: 'Denetim', foto: 'Fotoğraf', ilave: 'İlave husus', madde: 'Madde' }[c.tur] || ''} • ${n} fotoğraf • ${new Date(c.silindi).toLocaleDateString('tr-TR')} tarihinde silindi`, b, depDugme('cop', 'Kalıcı sil', `data-cop="${esc(c.id.slice(4))}"`))).join('') || '<p class="small muted">Silinmiş kayıt yok.</p>'}
      ${l.length > 1 ? `<div class="row" style="margin-top:10px">${depDugme('cop-hepsi', 'Hepsini kalıcı sil')}</div>` : ''}</div>`;
}

// Madde açılınca küçük resimleri getirir; kopyası olmayanlar tek tek üretilir
async function depResimler(kutu) {
  const imgs = $$('img[data-dep-img]:not([src])', kutu), id = $('#app').dataset.dep; if (!imgs.length) return;
  const gecerli = depGecerli(), v = new Map((await KUCUK.hepsi(id)).map(k => [k.id, k.hafif]));
  for (const img of imgs) {
    if (!gecerli() || !img.isConnected) return;
    const pid = img.dataset.depImg; let h = v.get(pid);
    if (!h) { const p = await DB.get('photos', pid); if (p) h = await hafiflet(p); }
    if (h) img.src = h.kucuk;
  }
}

/* ---------- Kalıcı silme ---------- */
async function depFotoSil(fotolar) {
  let k = 0;
  for (const p of fotolar) { if (k++ % 10 === 0 && fotolar.length > 10) toast(`Siliniyor… ${k} / ${fotolar.length}`, 60000); await DB.del('photos', p.id); }
}
// Kapatılmış sekmeyi maddeleri, işaretlemeleri, notları ve fotoğraflarıyla siler. Açık sekmeye dokunmaz.
async function depSekmeSil(id, l) {
  const insp = await DB.get('inspections', id);
  if (!insp || inspLists(insp).includes(l)) throw new Error('Bu sekme şu anda açık.');
  const g = depGruplar(insp, depFotolari(id)).find(x => x.l === l && x.kapali);
  if (g) await depFotoSil(g.fotolar);
  const acik = new Set(insp.sections.flatMap(s => s.items.map(x => x.id)));
  const sablon = CHECKLISTS.find(c => c.id === l), bolumler = insp.kapali?.[l] || (sablon ? buildSections(sablon) : []);
  for (const it of bolumler.flatMap(s => s.items)) if (!acik.has(it.id)) { delete insp.answers[it.id]; if (insp.tutanak) delete insp.tutanak[it.id]; }
  for (const alan of ['kapali', 'ilave', 'ozel', 'ehDiger', 'secimler']) if (insp[alan]) delete insp[alan][l];
  if (l === EH) delete insp.eksikHusus;
  if (insp.aktifListe === l) delete insp.aktifListe;
  await DB.put('inspections', insp);
}
async function depCopSil(ids) { let k = 0; for (const id of ids) { toast(`Siliniyor… ${++k} / ${ids.length}`, 60000); const c = await DB.get('cop', id); if (c) await copSil(c); } }

async function depTikla(b) {
  if (depMesgul || !dep) return;
  const is = b.dataset.dep, id = b.dataset.insp || $('#app').dataset.dep, insp = dep.insps.find(i => i.id === id);
  const kalici = '\n\nKALICI olarak silinir, geri alınamaz.', fotoNot = '\n\nMaddenin işaretlemesi ve notu kalır, fotoğraflar rapordan da kalkar.';
  let soru, yap, yer;
  if (is === 'yer-ac') return depYerAc();
  if (is === 'rapor') { soru = 'Rapor için hazırlanan kopyalar silinsin mi?\n\nAsıl fotoğraflarınız kalır. Rapor ilk açılışta biraz daha geç hazırlanır.'; yer = dep.rapor.b; yap = () => KUCUK.raporTemizle(); }
  else if (is === 'cop-hepsi') { soru = `Son silinenlerdeki ${dep.cop.length} kayıt silinsin mi?${kalici}`; yer = depCopToplam(); yap = () => depCopSil(dep.cop.map(c => c.id.slice(4))); }
  else if (is === 'cop') { const c = dep.cop.find(x => x.id === 'cop:' + b.dataset.cop); if (!c) return; soru = `“${c.ad}” silinsin mi?${kalici}`; yer = c.b + (c.tur === 'denetim' ? depTopla(depFotolari(c.inspId)) : 0); yap = () => depCopSil([b.dataset.cop]); }
  else if (is === 'sahipsiz') {
    const f = depSahipsiz(dep); soru = `Hiçbir denetimde görünmeyen ${f.length} fotoğraf silinsin mi?${kalici}`; yer = depTopla(f);
    // Bu arada denetimi geri yüklenmiş olabilir: silmeden hemen önce yeniden bakılır
    yap = async () => { const v = new Set([...await DB.keys('inspections'), ...(await DB.keys('cop')).map(k => k.replace(/^d-/, ''))]); await depFotoSil(f.filter(p => !v.has(p.inspId))); };
  }
  else if (!insp) return;
  else if (is === 'denetim') { const f = depFotolari(id); soru = `“${insp.tesis.ad}” denetimi ${f.length} fotoğrafıyla silinsin mi?${kalici} “Son silinenler”e gitmez.\n\n${depYedekNotu(insp)}`; yer = depTopla(f); yap = async () => { await depFotoSil(f); await DB.del('inspections', id); }; }
  else {
    const gruplar = depGruplar(insp, depFotolari(id)), g = gruplar.find(x => (x.l ?? '?') === (b.dataset.l ?? b.closest('[data-grup]')?.dataset.grup)); if (!g) return;
    if (is === 'sekme') { soru = `“${insp.tesis.ad}” denetiminde kapattığınız “${g.ad}” sekmesi silinsin mi?\n\nMaddeleri, işaretlemeleri, notları ve ${g.fotolar.length} fotoğrafı KALICI olarak silinir, sekmeyi yeniden açınca geri gelmez.\n\n${depYedekNotu(insp)}`; yer = g.b; yap = () => depSekmeSil(id, g.l); }
    else {
      const m = g.maddeler.find(x => x.id === b.closest('[data-m]')?.dataset.m);
      const f = is === 'foto' ? g.fotolar.filter(p => p.id === b.dataset.pid) : is === 'madde' ? m?.fotolar : g.fotolar; if (!f?.length) return;
      soru = `${is === 'foto' ? 'Bu fotoğraf' : is === 'madde' ? `${m.no || 'Bu grup'} altındaki ${f.length} fotoğraf` : `“${g.ad}” altındaki ${f.length} fotoğraf`} silinsin mi?${kalici}${g.l ? fotoNot : ''}\n\n${depYedekNotu(insp)}`;
      yer = depTopla(f); yap = () => depFotoSil(f);
    }
  }
  if (!confirm(soru)) return;
  depMesgul = true; b.disabled = true;
  const gecerli = depGecerli(), y = window.scrollY, alt = location.hash.split('/')[2], acik = $$('.dep-m[open]').map(x => x.dataset.m);
  try { await yap(); toast(`${boyutYaz(yer)} silindi.`, 3500); }
  catch (e) { toast('Silme tamamlanamadı: ' + (e?.message || 'bilinmeyen hata'), 5000); }
  finally { depMesgul = false; }
  if (!gecerli()) return;
  if (is === 'denetim') { location.hash = '#/depolama'; return; }
  await viewDepolama(alt, gecerli);
  if (!gecerli()) return;
  for (const x of $$('.dep-m')) if (acik.includes(x.dataset.m)) x.open = true;
  window.scrollTo(0, y);
}
async function depYerAc() {
  const kalan = depTopla(dep.foto) + depTopla(dep.cop), est = await navigator.storage?.estimate?.().catch(() => null);
  if (est?.quota && est.quota - est.usage < kalan * 1.05) return alert(`Bu işlem için geçici olarak yaklaşık ${boyutYaz(kalan)} boş yer gerekiyor, tarayıcının izin verdiği yer yetmiyor. Önce biraz daha kayıt silin.`);
  if (!confirm(`Kalan kayıtlar (${boyutYaz(kalan)}) yeniden yazılacak, böylece silinenlerin yeri telefona geri verilecek.\n\n• Telefonda geçici olarak ${boyutYaz(kalan)} boş yer olmalı.\n• Bitene kadar uygulamadan çıkmayın, ekranı kapatmayın.\n• Yarıda kesilirse kayıtlarınız eski hâliyle kalır.\n\nÖnemli denetimlerin yedeğini önce almanız iyi olur. Başlansın mı?`)) return;
  depTasiniyor = depMesgul = true;
  const ekran = document.createElement('div'); ekran.className = 'dep-ekran';
  ekran.innerHTML = '<div class="card"><h3 class="dep-h">Yer açılıyor</h3><p class="dep-top">%0</p><p class="small muted">Uygulamadan çıkmayın, ekranı kapatmayın. Bitince sayfa kendiliğinden yenilenir.</p></div>';
  document.body.append(ekran);
  let uyanik; try { uyanik = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    await DB.yerAc((k, n) => { $('.dep-top', ekran).textContent = `%${Math.floor(k / n * 100)}`; });
    await KUCUK.yenile().catch(e => console.warn('küçük kopyalar yenilenemedi', e));
    ekran.innerHTML = '<div class="card"><h3 class="dep-h">Tamamlandı</h3><p>Kayıtlarınız kontrol edildi, boş yer telefona geri verildi.</p><button type="button" class="btn primary block">Tamam</button></div>';
    $('button', ekran).onclick = () => location.reload();
  } catch (e) {
    ekran.remove(); depTasiniyor = depMesgul = false;
    alert(`Yer açılamadı: ${e?.message || 'bilinmeyen hata'}\n\nKayıtlarınız olduğu gibi duruyor.`);
    route();
  } finally { uyanik?.release?.().catch(() => {}); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-dep]'); if (b?.matches('button')) depTikla(b); });
document.addEventListener('toggle', e => { if (e.target.matches?.('.dep-m') && e.target.open) depResimler(e.target); }, true);
