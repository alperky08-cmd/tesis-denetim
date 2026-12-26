'use strict';
/* ---------- Toplu alma: programdaki her tesis için AYRI yedek, Word ya da PDF ----------
   iPhone paylaşmadan önce dosyaları belleğe aldığı için hepsi tek seferde verilemez (bkz. yedek.js). Dosyalar sırayla
   hazırlanır, toplamı YEDEK_PARCA'yı aşmayan gruplar hâlinde kaydedilir; menü açılmazsa grup küçülür. Kaydedilen tesis
   hemen işaretlenir (insp.yedek, insp.alindi.word, insp.alindi.pdf): yarıda kalırsa listede yalnız kalanlar seçili gelir.
   Bilgisayarda menü açılmaz, dosyalar art arda indirilir. */
const TOPLU_TUR = { yedek: 'Yedek', word: 'Word', pdf: 'PDF' }, TOPLU_GRUP = 10;   // bir menüde en çok dosya
let topluTur = 'pdf', topluSuruyor = false, topluListe = [];   // topluListe: { insp, foto, not, sec }

const topluAlindi = (i, tur) => (tur === 'yedek' ? i.yedek : i.alindi?.[tur]) || 0;
const topluGuncel = (i, tur) => topluAlindi(i, tur) > (i.degisti || i.created || 0);
const dokunmatik = () => matchMedia('(pointer:coarse)').matches;

async function viewToplu(pr) {
  const no = rotaNo, list = (await DB.all('inspections')).filter(i => pr ? i.programId === pr.id : !progOfInsp(i)).sort(inspSort);
  const olcu = await BOYUT.hepsi(), l = [];
  for (const insp of list) {
    const ids = await DB.photoIdsOf(insp.id), b = olcu.filter(x => x.inspId === insp.id), fotolu = new Set(b.map(x => x.itemId));
    const girmez = allItems(insp).filter(i => !insp.answers[i.id]?.status && (insp.answers[i.id]?.note?.trim() || fotolu.has(i.id))).length
      + ilvAll(insp).filter(x => !x.status && (x.note?.trim() || fotolu.has(x.id))).length;
    l.push({ insp, foto: ids.length, mb: b.length === ids.length ? b.reduce((t, x) => t + x.b, 0) : 0, girmez, bos: !stats(insp).done && !ilvAll(insp).some(x => x.status) });
  }
  if (no !== rotaNo) return;
  topluListe = l;
  setHeader('Toplu al', '#/', '', pr ? `<div class="small" style="padding:0 12px 8px">${esc(pr.ad)}</div>` : '');
  topluSec();
}
// Seçili gelenler: bu türde hiç alınmamış ya da alındıktan sonra değişmiş olanlar
function topluSec() { for (const x of topluListe) x.sec = !topluGuncel(x.insp, topluTur); topluCiz(); }
function topluCiz() {
  const ad = TOPLU_TUR[topluTur], n = topluListe.filter(x => x.sec).length, hepsi = n === topluListe.length;
  const satir = x => {
    const i = x.insp, t = topluAlindi(i, topluTur), guncel = topluGuncel(i, topluTur), not = [];
    if (i.yukleme) not.push(`Geri yüklemesi tamamlanmamış: ${i.yukleme.kalan.length} fotoğraf eksik.`);
    if (topluTur !== 'yedek') {
      if (x.bos) not.push('İşaretlenmiş madde yok, rapor boş olur.');
      if (x.girmez) not.push(`${x.girmez} maddede not ya da fotoğraf var ama durum seçilmemiş; rapora girmez.`);
    }
    return `<label class="tp-s"><input type="checkbox" data-tp-sec="${i.id}"${x.sec ? ' checked' : ''}><span class="tp-a"><b>${esc(i.tesis.ad || 'Adsız tesis')}</b>
      <span class="small muted">${[fmtDate(i.tarih), `${x.foto} fotoğraf`, topluTur === 'yedek' && x.mb ? mb(x.mb) : ''].filter(Boolean).join(' • ')}</span>
      ${t ? `<span class="small ${guncel ? 'tp-ok' : 'tp-uy'}">${guncel ? '✓' : '⚠'} ${new Date(t).toLocaleDateString('tr-TR')} tarihinde alındı${guncel ? '' : ', sonra değişti'}</span>` : ''}
      ${not.map(m => `<span class="small tp-uy">${m}</span>`).join('')}</span></label>`;
  };
  $('#app').innerHTML = `
    <div class="tp-tur" role="group" aria-label="Ne alınacak">${Object.entries(TOPLU_TUR).map(([k, v]) => `<button type="button" class="btn${k === topluTur ? ' primary' : ''}" data-tp-tur="${k}" aria-pressed="${k === topluTur}">${v}</button>`).join('')}</div>
    <p class="small muted">Her tesis ayrı dosya olur. ${dokunmatik() ? 'Telefon hepsini tek seferde alamadığı için dosyalar küçük gruplar hâlinde gelir: bir grubu kaydedince sıradaki hazırlanır, hepsi bitene kadar sürer. ' : 'Dosyalar art arda indirilir; tarayıcı birden çok dosya için izin isterse “İzin ver”i seçin. '}Yarım bırakırsanız kaldığınız yerden devam edebilirsiniz.</p>
    <button type="button" class="btn primary block" data-tp-basla${n ? '' : ' disabled'}>${n ? `${n} tesisin ${ad} dosyasını al` : `Hepsinin ${ad} dosyası alındı`}</button>
    <div class="card tp-liste"><label class="tp-s"><input type="checkbox" data-tp-hepsi${hepsi ? ' checked' : ''}><span class="tp-a"><b>Hepsini seç</b></span></label>${topluListe.map(satir).join('')}</div>`;
}

// Aynı adlı tesisler birbirinin dosyasını ezmesin; adlar bütün listeye göre verilir ki sonraki denemede de aynı kalsın
function topluAdlar(tur) {
  const say = {}, out = new Map();
  for (const { insp } of topluListe) {
    const ad = tur === 'yedek' ? yedekAdi(insp) : raporAdi(insp), k = ad.toLocaleLowerCase('tr'), n = say[k] = (say[k] || 0) + 1;
    out.set(insp.id, n > 1 ? `${ad} (${n})` : ad);
  }
  return out;
}
// Ekranda açık olmayan denetimin raporunu kurar. Rapor işlevleri açık denetimi okur; çağrı süresince o denetim açıkmış gibi yapılır.
// template: içindeki resimler yüklenmez, bellek harcamaz.
function raporBelgesi(insp, fotolar) {
  const e = cur, f = curPhotos, t = document.createElement('template');
  try { cur = insp; curPhotos = fotolar; t.innerHTML = raporHTML().html; } finally { cur = e; curPhotos = f; }
  return t.content.querySelector('.report');
}
async function topluRapor(tur, id, ad, ekran, ilerleme) {
  const insp = await DB.get('inspections', id);
  const fotolar = await loadPhotos(id, () => !ekran.iptal, (k, n) => ilerleme(k / n * 0.3)); if (!fotolar) return null;
  const rapor = raporBelgesi(insp, fotolar), n = rapor.querySelectorAll('.rfoto img').length, a = AYAR.get();
  const sinirla = (v, az, cok, vars) => Math.min(cok, Math.max(az, +v || vars)), foto = sinirla(a.pdfFoto, 20, 300, 100) / 100;
  let hata = 0;
  const ortak = { ilerleme: k => ilerleme(0.3 + 0.7 * k / n), fotoAl: async pid => {
    if (ekran.iptal) throw new Error('durduruldu');
    try {
      const b = await raporFoto(pid);
      if (!WORD.jpegOlcu(new Uint8Array(await b.arrayBuffer()))) throw new Error('fotoğraf okunamadı');
      return b;
    } catch (e) { hata++; throw e; }
  } };
  const file = tur === 'word' ? await WORD.olustur(rapor, { ...ortak, ad: ad + '.docx', fotoOran: foto })
    : await RAPOR_PDF.olustur(rapor, { ...ortak, ad, ayar: { yazi: sinirla(Math.round(a.pdfYazi), 5, 12, AYAR.VARSAYILAN.pdfYazi) / AYAR.PDF_YAZI_TABAN, aralik: AYAR.PDF_TABAN * sinirla(a.pdfOlcek, 20, 130, 100) / 100, foto } });
  return ekran.iptal ? null : { file, hata };
}
async function topluIsaretle(id, tur, zaman) {
  const i = await DB.get('inspections', id); if (!i) return;
  if (tur === 'yedek') i.yedek = zaman; else i.alindi = { ...i.alindi, [tur]: zaman };
  await DB.put('inspections', i);
  const x = topluListe.find(x => x.insp.id === id); if (x) { x.insp = i; x.sec = false; }
}

async function topluAl(tur) {
  if (topluSuruyor || yedekSuruyor) return;
  const secili = topluListe.filter(x => x.sec); if (!secili.length) return;
  topluSuruyor = true;
  const ekran = dosyaEkrani('Hazırlanıyor'), adlar = topluAdlar(tur), menusuz = !dokunmatik(), tesisSay = secili.length;
  // Kuyruk: her öğe bir dosya. Büyük yedek sırası gelince parçalara bölünür. d: tesis { id, ad, no, set, kayitli, zaman }
  let kuyruk = secili.map((x, k) => ({ d: { id: x.insp.id, tesis: x.insp.tesis.ad || 'Adsız tesis', ad: adlar.get(x.insp.id), no: k + 1, set: uid(), kayitli: 0 } }));
  let sinir = YEDEK_PARCA, biten = 0, dosya = 0, grupNo = 1, uyanik;
  const hatalar = [], eksikler = [];
  const parcaNo = d => kuyruk.filter(i => i.d === d).forEach((i, k, l) => { i.no = d.kayitli + k + 1; i.toplam = d.kayitli + l.length; });
  async function hazirla(is) {
    const d = is.d;
    d.zaman ||= Date.now();
    const durum = biten ? ` Kaydedilen: ${biten} / ${tesisSay} tesis.` : '';
    ekran.hazirlaniyor(`${d.no}. tesis hazırlanıyor (toplam ${tesisSay})`, `${d.tesis}.${durum}`);
    if (tur !== 'yedek') {
      const s = await topluRapor(tur, d.id, d.ad, ekran, o => ekran.yuzde(o)); if (!s) return;
      if (s.hata) eksikler.push(`${d.tesis}: ${s.hata} fotoğraf`);
      is.file = s.file; return;
    }
    if (!is.fotolar) {
      d.fotolar = await yedekBoyutlari(d.id, ekran); if (ekran.iptal) return;
      const p = yedekBol(d.fotolar, menusuz ? Infinity : sinir);
      kuyruk.splice(kuyruk.indexOf(is), 1, ...p.map((f, k) => k ? { d, fotolar: f } : Object.assign(is, { fotolar: f })));
      parcaNo(d);
    }
    const cok = is.toplam > 1, bas = await yedekBasi(d.id, d.fotolar);
    if (cok) ekran.hazirlaniyor(`${d.no}. tesis hazırlanıyor (toplam ${tesisSay})`, `${d.tesis}, parça ${is.no} / ${is.toplam}.${durum}`);
    is.file = await yedekDosyasi(cok ? { ...bas, parca: { set: d.set, no: is.no } } : bas, is.fotolar, d.ad + (cok ? `-parca${is.no}` : '') + '.json', ekran) || undefined;
  }
  try {
    navigator.wakeLock?.request('screen').then(k => (uyanik = k)).catch(() => {});
    while (kuyruk.length && !ekran.iptal) {
      // Sınıra sığdığı kadar dosya hazırlanır; sığmayan son dosya elde kalır, sonraki gruba girer
      const grup = []; let b = 0;
      while (grup.length < Math.min(kuyruk.length, menusuz ? 1 : TOPLU_GRUP)) {
        const is = kuyruk[grup.length];
        if (!is.file) {
          try { await hazirla(is); }
          catch (e) { console.warn('toplu alma', is.d.id, e); hatalar.push(`${is.d.tesis}: ${e?.message || 'bilinmeyen hata'}`); kuyruk = kuyruk.filter(i => i.d !== is.d); for (let k = grup.length; k--;) if (grup[k].d === is.d) { b -= grup[k].file.size; grup.splice(k, 1); } continue; }
          if (ekran.iptal) break;
        }
        if (grup.length && b + is.file.size > sinir) break;
        grup.push(is); b += is.file.size;
      }
      if (ekran.iptal || !grup.length) continue;
      const tesisler = new Set(grup.map(i => i.d)), ilk = grup[0], bolunurIs = tur === 'yedek' && ilk.fotolar.length > 1 && sinir > YEDEK_EN_AZ;
      const parcaYazi = grup.length === 1 && ilk.toplam > 1 ? `, parça ${ilk.no} / ${ilk.toplam}` : '', sonGrup = kuyruk.length === grup.length;
      const sonuc = await dosyaVer(ekran, grup.map(i => i.file), {
        menusuz, bolunur: grup.length > 1 || bolunurIs, bolYazi: grup.length > 1 ? 'Daha az dosyayla dene' : undefined,
        devam: true, kapatYazi: sonGrup ? 'Kapat' : 'Burada bırak, sonra devam et',
        baslik: `${grupNo}. grup hazır: ${grup.length} dosya`,
        not: `${[...tesisler].map(d => d.tesis).join(', ')}${parcaYazi}. Kaydedilen: ${biten} / ${tesisSay} tesis. ${sonGrup ? 'Bu son grup.' : 'Bunları kaydedince sıradaki grup kendiliğinden hazırlanır.'}`
      });
      if (sonuc === 'iptal') break;
      if (sonuc === 'bol') {
        sinir = Math.min(sinir, b) / 2;
        if (grup.length === 1) {   // tek yedek dosyası da büyük geldi: fotoğrafları iki dosyaya bölünür, bu tesisin kalanı yeniden numaralanır
          sinir = Math.max(YEDEK_EN_AZ, sinir);
          const p = yedekBol(ilk.fotolar, Math.max(1, ilk.fotolar.reduce((t, f) => t + f.b, 0) / 2));
          kuyruk.splice(0, 1, ...p.map(f => ({ d: ilk.d, fotolar: f })));
          for (const i of kuyruk) if (i.d === ilk.d) i.file = undefined;
          parcaNo(ilk.d);
        }
        continue;
      }
      kuyruk.splice(0, grup.length); dosya += grup.length; grupNo++;
      for (const i of grup) i.d.kayitli++;
      for (const d of tesisler) if (!kuyruk.some(i => i.d === d)) { await topluIsaretle(d.id, tur, d.zaman); biten++; }
      if (menusuz) await new Promise(r => setTimeout(r, 700));   // tarayıcı art arda inen dosyaları atlamasın
    }
  } catch (e) { hatalar.push(e?.message || 'bilinmeyen hata'); }
  finally { topluSuruyor = false; ekran.kapat(); uyanik?.release?.().catch(() => {}); }
  if (location.hash.endsWith('/toplu')) topluCiz();
  const ad = TOPLU_TUR[tur];
  toast(biten === tesisSay ? `Tamam: ${tesisSay} tesisin ${ad} dosyası ${menusuz ? 'indirildi' : 'kaydedildi'}${dosya > tesisSay ? ` (${dosya} dosya)` : ''}.` : `${tesisSay} tesisten ${biten} tanesi kaydedildi. Kalanlar seçili duruyor, kaldığınız yerden devam edebilirsiniz.`, 6000);
  if (hatalar.length || eksikler.length) alert([hatalar.length ? `Hazırlanamayanlar:\n${hatalar.join('\n')}` : '', eksikler.length ? `Dosyada yeri boş kalan (okunamayan) fotoğraflar:\n${eksikler.join('\n')}` : ''].filter(Boolean).join('\n\n'));
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-tp-tur]');
  if (t) { topluTur = t.dataset.tpTur; topluSec(); }
  else if (e.target.closest('[data-tp-basla]')) topluAl(topluTur);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-tp-hepsi]')) for (const x of topluListe) x.sec = t.checked;
  else if (t.matches('[data-tp-sec]')) topluListe.find(x => x.insp.id === t.dataset.tpSec).sec = t.checked;
  else return;
  const y = window.scrollY; topluCiz(); window.scrollTo(0, y);
});
