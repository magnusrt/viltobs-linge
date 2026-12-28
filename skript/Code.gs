/**
 * Linge viltobs – skript for appen på GitHub Pages.
 *
 *  - Felles lagring: observasjoner og stedsnavn lagres i et Google-regneark.
 *    Appen må oppgi den felles koden (skriptegenskapen KODE) for å lese og skrive.
 *  - Snødata: henter snødybde fra NVE (seNorge) og terrenghøyde, som nettleseren
 *    ikke får hente selv.
 *  - Jegere: hver enhet sender posisjonen sin hvert minutt mens appen er åpen, og får
 *    tilbake dagens posisjoner for de andre, med spor for siste time.
 *  - Sist innom: når hver enhet sist var i kontakt, med navnet til brukeren.
 *  - Bilder: lagres i mappen «Linge viltobs – bilder» i Google Disk og hentes bare med koden.
 *
 * Kolonnene i regnearket finnes etter navn. Mangler en kolonne, legges den til bakerst,
 * og egne kolonner du legger til selv, blir stående urørt.
 *
 * Oppsett (se README i repoet):
 *   1. Lim inn denne filen i prosjektet på script.google.com og lagre.
 *   2. Prosjektinnstillinger → Skriptegenskaper: legg til KODE med den felles koden.
 *   3. Kjør funksjonen «oppsett» og godkjenn tilgang. Den lager regnearket.
 *   4. Implementer som nettapp: Kjør som «Meg», tilgang «Alle».
 *      Har du implementert før: Administrer implementeringer → blyanten → Ny versjon.
 */

var VERSJON = 7;
var NVE = 'https://gts.nve.no/api/GridTimeSeries/';
var REGNEARK_NAVN = 'Linge viltobs – data';

// Sette dyr: hjort som i «Sett hjort», elg som i «Sett elg» (kalver føres under Kalv, også kalver som følger ku),
// rådyr som bukk/geit/kje og villrein som ved telling (bukk, simle, ungdyr, kalv).
// Felte dyr som i skjemaene (hjort og elg), som i fellingsstatistikken (villrein) og med kjønn og kje/voksen (rådyr).
var HJORT_KAT = [['spissbukk', 'Spissbukk'], ['eldrebukk', 'Eldre bukk'], ['kolle', 'Kolle'], ['kalv', 'Kalv'], ['ukjent', 'Ukjent']];
var ELG_KAT = [['okse', 'Okse'], ['kuutenkalv', 'Ku uten kalv'], ['ku1kalv', 'Ku med 1 kalv'], ['ku2kalv', 'Ku med 2+ kalver'],
  ['kalv', 'Kalv'], ['ukjent', 'Ukjent']];
var RADYR_KAT = [['bukk', 'Bukk'], ['geit', 'Geit'], ['kje', 'Kje'], ['ukjent', 'Ukjent']];
var REIN_KAT = [['bukk', 'Bukk'], ['simle', 'Simle'], ['ungdyr', 'Ungdyr'], ['kalv', 'Kalv'], ['ukjent', 'Ukjent']];
var KAT_PER_ART = { 'hjort': HJORT_KAT, 'elg': ELG_KAT, 'rådyr': RADYR_KAT, 'villrein': REIN_KAT };
// Alle kategorikolonnene i arket. Samme kolonne (f.eks. Kalv, Bukk, Ukjent) deles av flere arter; kolonnen Art skiller dem.
var KAT_KOL = [HJORT_KAT, ELG_KAT, RADYR_KAT, REIN_KAT].reduce(function (a, l) { return a.concat(l); }, [])
  .map(function (k) { return k[1]; }).filter(function (l, i, a) { return a.indexOf(l) === i; });
// Kategoriene for en art, eller null for arter uten egne kolonner (da lagres kategoriene i kolonnen Ekstra)
function katListe(art) { return KAT_PER_ART[String(art || '').trim().toLowerCase()] || null; }
var SKUTT_KAT = {
  hannkalv: 'Hannkalv', hunnkalv: 'Hunnkalv', bukk15: 'Bukk 1½ år', kolle15: 'Kolle 1½ år',
  bukk25: 'Bukk 2½ år og eldre', kolle25: 'Kolle 2½ år og eldre',
  okse15: 'Okse 1½ år', kvige15: 'Kvige 1½ år', okse25: 'Okse 2½ år og eldre', ku25: 'Ku 2½ år og eldre',
  simle15: 'Simle 1½ år', simle25: 'Simle 2½ år og eldre',
  bukkekje: 'Bukkekje', geitekje: 'Geitekje', bukk: 'Bukk', geit: 'Geit'
};
var KOL_OBS = ['ID', 'Tidspunkt', 'Art', 'Antall'].concat(KAT_KOL, [
  'Gikk mot', 'Vær', 'Vind fra', 'Snø', 'Breddegrad', 'Lengdegrad', 'Observatør',
  'Skutt', 'Slaktevekt (kg)', 'Skuddavstand (m)', 'Skuddplass bredde', 'Skuddplass lengde', 'Bilder',
  'Værdata', 'Snødata', 'Registrert', 'Endret', 'Slettet', 'Ekstra']);
var TALL_OBS = ['Antall'].concat(KAT_KOL, [
  'Breddegrad', 'Lengdegrad', 'Slaktevekt (kg)', 'Skuddavstand (m)', 'Skuddplass bredde', 'Skuddplass lengde']);
var KOL_STED = ['ID', 'Navn', 'Breddegrad', 'Lengdegrad', 'Registrert', 'Endret', 'Slettet', 'Ekstra'];
var TALL_STED = ['Breddegrad', 'Lengdegrad'];

/* ================= Inngang ================= */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    if (p.fn === 'sno') out = snoData(p);
    else out = { ok: true, tjeneste: 'Linge viltobs', versjon: VERSJON };
  } catch (err) {
    out = { ok: false, feil: String((err && err.message) || err) };
  }
  return svar(out);
}

function doPost(e) {
  var out;
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.fn === 'synk') out = synk(d);
    else if (d.fn === 'pos') out = posisjon(d);
    else if (d.fn === 'bilde-opp') out = lastOppBilde(d);
    else if (d.fn === 'bilde') out = hentBilde(d);
    else if (d.fn === 'bilde-slett') out = slettBilde(d);
    else if (d.fn === 'snoruter') out = snoRuter(d);
    else out = { ok: false, feil: 'Ukjent forespørsel' };
  } catch (err) {
    out = { ok: false, feil: String((err && err.message) || err) };
  }
  return svar(out);
}

function svar(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ================= Felles lagring ================= */

/**
 * Tar imot endringer fra én enhet og sender tilbake alt som er lagret.
 * Hver post har «endret» (millisekunder). Er posten i regnearket nyere, beholdes den.
 * Slettede poster blir liggende i regnearket med tidspunkt i kolonnen «Slettet».
 */
function sjekkKode(d) {
  var kode = PropertiesService.getScriptProperties().getProperty('KODE');
  if (!kode) return { ok: false, grunn: 'ingen-kode', feil: 'Den felles koden er ikke satt opp i skriptet ennå.' };
  if (String(d.kode || '') !== kode) {
    Utilities.sleep(800);
    return { ok: false, grunn: 'feil-kode', feil: 'Feil kode.' };
  }
  return null;
}

function synk(d) {
  var avvist = sjekkKode(d);
  if (avvist) return avvist;
  registrerBesok(d);
  var obs = Array.isArray(d.obs) ? d.obs.slice(0, 2000) : [];
  var steder = Array.isArray(d.steder) ? d.steder.slice(0, 2000) : [];

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = regneark();
    var fo = fane(ss, 'Observasjoner', KOL_OBS, TALL_OBS), fs = fane(ss, 'Stedsnavn', KOL_STED, TALL_STED);
    var o = flett(fo.sh, fo, obs, tilRadObs, fraRadObs);
    var s = flett(fs.sh, fs, steder, tilRadSted, fraRadSted);
    return { ok: true, versjon: VERSJON, obs: o, steder: s, besok: besokListe(PropertiesService.getScriptProperties().getProperties()), tid: new Date().toISOString() };
  } finally {
    lock.releaseLock();
  }
}

function flett(sh, K, inn, tilRad, fraRad) {
  var n = sh.getLastRow() - 1;
  var rader = n > 0 ? sh.getRange(2, 1, n, K.n).getValues() : [];
  var iId = K.idx['ID'], iEndret = K.idx['Endret'], iSlettet = K.idx['Slettet'];
  var pos = {};
  rader.forEach(function (r, i) { if (r[iId] !== '') pos[String(r[iId])] = i; });
  var endret = false;
  inn.forEach(function (x) {
    if (!x || typeof x.id !== 'string' || !x.id || x.id.length > 80 || x.eksempel) return;
    var t = Number(x.endret) || 0;
    var i = pos[x.id];
    if (i !== undefined && Math.max(tidMs(rader[i][iEndret]), tidMs(rader[i][iSlettet])) > t) return;   // nyere versjon finnes
    // start med raden som finnes, så egne kolonner i arket blir stående
    var rad = i !== undefined ? rader[i].slice() : tomRad(K.n);
    if (x.slettet) {
      rad[iId] = x.id;
      rad[iEndret] = new Date(t).toISOString();
      rad[iSlettet] = new Date(t).toISOString();
    } else {
      var v = tilRad(x, t);
      Object.keys(v).forEach(function (k) { if (k in K.idx) rad[K.idx[k]] = v[k]; });
    }
    if (i !== undefined) rader[i] = rad;
    else { pos[x.id] = rader.length; rader.push(rad); }
    endret = true;
  });
  if (endret) {
    var mangler = rader.length + 1 - sh.getMaxRows();
    if (mangler > 0) sh.insertRowsAfter(sh.getMaxRows(), mangler + 100);
    sh.getRange(2, 1, rader.length, K.n).setValues(rader);
  }
  var ut = [];
  rader.forEach(function (r) {
    if (r[iId] === '' || r[iSlettet] !== '') return;
    var x = fraRad(function (k) { var c = K.idx[k]; return c === undefined || r[c] === undefined ? '' : r[c]; });
    if (x) ut.push(x);
  });
  return ut;
}

function tomRad(n) { var r = []; for (var i = 0; i < n; i++) r.push(''); return r; }

// «bilder» står ikke her: lista med bilde-ID-er lagres i Ekstra, mens kolonnen Bilder har lenker du kan klikke på
var KJENTE_OBS = ['id', 'tid', 'art', 'antall', 'kat', 'gikk', 'vaer', 'vind', 'sno', 'lat', 'lon', 'observator',
  'skudd', 'vaerdata', 'snodata', 'registrert', 'endret', 'slettet', 'eksempel'];
var KJENTE_UTEN_KAT = KJENTE_OBS.filter(function (k) { return k !== 'kat'; });   // arter uten egne kolonner: kategoriene i Ekstra

function tilRadObs(x, t) {
  var kat = x.kat && typeof x.kat === 'object' ? x.kat : null;
  var liste = katListe(x.art);
  var sk = x.skudd && typeof x.skudd === 'object' ? x.skudd : null;
  var v = {
    'ID': x.id, 'Tidspunkt': tekst(x.tid, 20).replace('T', ' '), 'Art': tekst(x.art, 30), 'Antall': tall(x.antall),
    'Gikk mot': tekst(x.gikk, 10), 'Vær': tekst(x.vaer, 40), 'Vind fra': tekst(x.vind, 10), 'Snø': tekst(x.sno, 20),
    'Breddegrad': tall(x.lat), 'Lengdegrad': tall(x.lon), 'Observatør': tekst(x.observator, 40),
    'Skutt': sk ? (SKUTT_KAT[sk.kat] || tekst(sk.kat, 40) || 'Ja') : '',
    'Slaktevekt (kg)': sk ? tall(sk.vekt) : '', 'Skuddavstand (m)': sk ? tall(sk.avstand) : '',
    'Skuddplass bredde': sk ? tall(sk.lat) : '', 'Skuddplass lengde': sk ? tall(sk.lon) : '',
    'Bilder': bildeLenker(x.bilder),
    'Værdata': tekst(x.vaerdata, 600), 'Snødata': tekst(x.snodata, 600), 'Registrert': tekst(x.registrert, 40),
    'Endret': new Date(t).toISOString(), 'Slettet': '', 'Ekstra': ekstra(x, liste ? KJENTE_OBS : KJENTE_UTEN_KAT)
  };
  KAT_KOL.forEach(function (l) { v[l] = ''; });
  if (kat && liste) liste.forEach(function (k) { v[k[1]] = tall(kat[k[0]]); });
  return v;
}

function fraRadObs(g) {
  var lat = tallInn(g('Breddegrad')), lon = tallInn(g('Lengdegrad'));
  if (lat === null || lon === null) return null;
  var liste = katListe(g('Art'));
  var harKat = !!liste && liste.some(function (k) { return g(k[1]) !== ''; });
  var kat = null, sum = 0;
  if (harKat) {
    kat = {};
    liste.forEach(function (k) { kat[k[0]] = tallInn(g(k[1])) || 0; sum += kat[k[0]]; });
  }
  var skuttTekst = String(g('Skutt')).trim(), skudd = null;
  if (skuttTekst) {
    var key = Object.keys(SKUTT_KAT).filter(function (k) { return SKUTT_KAT[k].toLowerCase() === skuttTekst.toLowerCase(); })[0];
    skudd = {
      kat: key || skuttTekst, vekt: tallInn(g('Slaktevekt (kg)')), avstand: tallInn(g('Skuddavstand (m)')),
      lat: tallInn(g('Skuddplass bredde')), lon: tallInn(g('Skuddplass lengde'))
    };
  }
  var o = {
    id: String(g('ID')), tid: tidTekst(g('Tidspunkt')), art: String(g('Art')),
    antall: kat ? sum : (tallInn(g('Antall')) || 0), kat: kat,
    gikk: String(g('Gikk mot')), vaer: String(g('Vær')), vind: String(g('Vind fra')), sno: String(g('Snø')), lat: lat, lon: lon,
    observator: String(g('Observatør')), skudd: skudd, vaerdata: String(g('Værdata')), snodata: String(g('Snødata')),
    registrert: String(g('Registrert')), endret: tidMs(g('Endret')), fra: null
  };
  return flettEkstra(o, g('Ekstra'));
}

function bildeLenker(b) {
  if (!Array.isArray(b)) return '';
  return b.filter(function (x) { return x && typeof x.id === 'string' && x.id; })
    .map(function (x) { return 'https://drive.google.com/file/d/' + x.id + '/view'; }).join('\n');
}

var KJENTE_STED = ['id', 'navn', 'lat', 'lon', 'registrert', 'endret', 'slettet'];

function tilRadSted(x, t) {
  return {
    'ID': x.id, 'Navn': tekst(x.navn, 60), 'Breddegrad': tall(x.lat), 'Lengdegrad': tall(x.lon),
    'Registrert': tekst(x.registrert, 40), 'Endret': new Date(t).toISOString(), 'Slettet': '', 'Ekstra': ekstra(x, KJENTE_STED)
  };
}

function fraRadSted(g) {
  var lat = tallInn(g('Breddegrad')), lon = tallInn(g('Lengdegrad'));
  if (lat === null || lon === null || String(g('Navn')).trim() === '') return null;
  var s = { id: String(g('ID')), navn: String(g('Navn')).trim(), lat: lat, lon: lon, registrert: String(g('Registrert')), endret: tidMs(g('Endret')) };
  return flettEkstra(s, g('Ekstra'));
}

/* ================= Jegernes posisjon ================= */

/**
 * Lagrer posisjonen til én enhet (skriptegenskap POS_<enhet>) med spor for siste time,
 * og sender tilbake dagens posisjoner for alle enheter. Posisjoner fra tidligere dager slettes.
 */
function posisjon(d) {
  var avvist = sjekkKode(d);
  if (avvist) return avvist;
  registrerBesok(d);
  var props = PropertiesService.getScriptProperties();
  var naa = Date.now(), timeSiden = Math.round(naa / 1000) - 3600;
  var enhet = String(d.enhet || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (enhet) {
    var key = 'POS_' + enhet;
    var lat = Number(d.lat), lon = Number(d.lon);
    if (d.slett) {
      props.deleteProperty(key);
    } else if (d.lat !== null && d.lat !== undefined && isFinite(lat) && isFinite(lon) && lat > 57 && lat < 72 && lon > 3 && lon < 33) {
      var gammel = null;
      try { gammel = JSON.parse(props.getProperty(key) || 'null'); } catch (e) { gammel = null; }
      var spor = gammel && Array.isArray(gammel.spor) ? gammel.spor : [];
      spor.push([rund(lat), rund(lon), Math.round(naa / 1000)]);
      spor = spor.filter(function (p) { return p[2] > timeSiden; }).slice(-120);
      props.setProperty(key, JSON.stringify({
        navn: tekst(d.navn, 40), lat: rund(lat), lon: rund(lon),
        acc: isFinite(Number(d.acc)) ? Math.round(Number(d.acc)) : null, t: naa, sim: !!d.sim, spor: spor
      }));
    }
  }
  var idag = Utilities.formatDate(new Date(naa), 'Europe/Oslo', 'yyyy-MM-dd');
  var alle = props.getProperties(), jegere = [];
  Object.keys(alle).forEach(function (k) {
    if (k.indexOf('POS_') !== 0) return;
    var p = null;
    try { p = JSON.parse(alle[k]); } catch (e) { p = null; }
    if (!p || Utilities.formatDate(new Date(p.t), 'Europe/Oslo', 'yyyy-MM-dd') !== idag) { props.deleteProperty(k); return; }
    jegere.push({
      enhet: k.slice(4), navn: p.navn, lat: p.lat, lon: p.lon, acc: p.acc, t: p.t, sim: !!p.sim,
      spor: (p.spor || []).filter(function (q) { return q[2] > timeSiden; })
    });
  });
  return { ok: true, versjon: VERSJON, naa: naa, jegere: jegere, besok: besokListe(alle) };
}

/* ================= Sist innom ================= */

/** Husker når enheten sist var i kontakt (skriptegenskap SETT_<enhet>). Skrives høyst hvert 5. minutt. */
function registrerBesok(d) {
  var enhet = String(d.enhet || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (!enhet || d.slett) return;
  var cache = CacheService.getScriptCache();
  var ck = 'sett_' + enhet + '_' + tekst(d.navn, 40);
  if (cache.get(ck)) return;
  PropertiesService.getScriptProperties().setProperty('SETT_' + enhet, JSON.stringify({ navn: tekst(d.navn, 40), t: Date.now() }));
  cache.put(ck, '1', 300);
}

function besokListe(alle) {
  var ut = [];
  Object.keys(alle).forEach(function (k) {
    if (k.indexOf('SETT_') !== 0) return;
    try {
      var b = JSON.parse(alle[k]);
      if (b && b.navn) ut.push({ enhet: k.slice(5), navn: b.navn, t: b.t });
    } catch (e) { /* hopp over */ }
  });
  return ut;
}

function rund(v) { return Math.round(v * 1e5) / 1e5; }

/* ================= Regnearket ================= */

function regneark() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('REGNEARK_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* slettet eller utilgjengelig: lag nytt */ }
  }
  var ss = SpreadsheetApp.create(REGNEARK_NAVN);
  props.setProperty('REGNEARK_ID', ss.getId());
  return ss;
}

/** Finner eller lager fanen og sørger for at alle kolonnene finnes. Gir { sh, idx: kolonnenavn → indeks, n }. */
function fane(ss, navn, kol, tallKol) {
  var sh = ss.getSheetByName(navn);
  if (!sh) {
    var tom = ss.getSheets().filter(function (s) { return s.getLastRow() === 0 && /^(Ark|Sheet)\s?1$/.test(s.getName()); })[0];
    sh = tom ? tom.setName(navn) : ss.insertSheet(navn);
  }
  var nc = sh.getLastColumn();
  var head = nc > 0 && sh.getLastRow() > 0
    ? sh.getRange(1, 1, 1, nc).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
  while (head.length && head[head.length - 1] === '') head.pop();
  var mangler = kol.filter(function (k) { return head.indexOf(k) < 0; });
  if (mangler.length) {
    var start = head.length + 1, slutt = head.length + mangler.length;
    if (slutt > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), slutt - sh.getMaxColumns());
    sh.getRange(1, start, 1, mangler.length).setValues([mangler]).setFontWeight('bold');
    // Tekstformat hindrer at regnearket gjør tidspunkt om til datoer
    mangler.forEach(function (k, i) {
      sh.getRange(2, start + i, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat(tallKol.indexOf(k) >= 0 ? '0.######' : '@');
    });
    head = head.concat(mangler);
    if (sh.getFrozenRows() < 1) sh.setFrozenRows(1);
  }
  var idx = {};
  head.forEach(function (h, i) { if (h && !(h in idx)) idx[h] = i; });
  return { sh: sh, idx: idx, n: head.length };
}

/* ================= Bilder ================= */

function bildeMappe() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('BILDEMAPPE_ID');
  if (id) {
    try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* lag ny */ }
  }
  var mappe = DriveApp.createFolder('Linge viltobs – bilder');
  props.setProperty('BILDEMAPPE_ID', mappe.getId());
  return mappe;
}

/** Bare filer i bildemappen kan hentes eller slettes, så koden ikke gir tilgang til resten av Disk. */
function iBildemappen(fil) {
  var mappeId = PropertiesService.getScriptProperties().getProperty('BILDEMAPPE_ID');
  if (!mappeId) return false;
  var it = fil.getParents();
  while (it.hasNext()) { if (it.next().getId() === mappeId) return true; }
  return false;
}

function base64Ok(s) { return typeof s === 'string' && s.length > 0 && s.length < 12e6 && /^[A-Za-z0-9+\/=]+$/.test(s); }

function lastOppBilde(d) {
  var avvist = sjekkKode(d);
  if (avvist) return avvist;
  if (!base64Ok(d.data) || (d.liten && !base64Ok(d.liten))) return { ok: false, feil: 'Ugyldig bilde' };
  registrerBesok(d);
  var mappe = bildeMappe();
  var navn = (String(d.obs || 'bilde').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'bilde') + '_' +
    Utilities.formatDate(new Date(), 'Europe/Oslo', 'yyyyMMdd_HHmmss') + '_' + Math.floor(Math.random() * 1e4);
  var full = mappe.createFile(Utilities.newBlob(Utilities.base64Decode(d.data), 'image/jpeg', navn + '.jpg'));
  full.setDescription('Observasjon ' + tekst(d.obs, 80) + (d.navn ? ', lagt inn av ' + tekst(d.navn, 40) : ''));
  var liten = d.liten ? mappe.createFile(Utilities.newBlob(Utilities.base64Decode(d.liten), 'image/jpeg', navn + '_liten.jpg')) : null;
  return { ok: true, id: full.getId(), liten: liten ? liten.getId() : null };
}

function hentBilde(d) {
  var avvist = sjekkKode(d);
  if (avvist) return avvist;
  var fil = DriveApp.getFileById(String(d.id || ''));
  if (!iBildemappen(fil) || fil.isTrashed()) return { ok: false, feil: 'Fant ikke bildet' };
  var b = fil.getBlob();
  return { ok: true, type: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

function slettBilde(d) {
  var avvist = sjekkKode(d);
  if (avvist) return avvist;
  [d.id, d.liten].forEach(function (id) {
    if (!id) return;
    try { var fil = DriveApp.getFileById(String(id)); if (iBildemappen(fil)) fil.setTrashed(true); } catch (e) { /* finnes ikke */ }
  });
  return { ok: true };
}

/* ================= Hjelpere ================= */

function tekst(v, maks) { return v === null || v === undefined ? '' : String(v).slice(0, maks); }
function tall(v) { var n = Number(v); return v === null || v === undefined || v === '' || !isFinite(n) ? '' : n; }
function tallInn(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(v); return isFinite(n) ? n : null; }

function tidMs(v) {
  if (v === '' || v === null || v === undefined) return 0;
  if (Object.prototype.toString.call(v) === '[object Date]') return v.getTime();
  var n = Date.parse(String(v));
  return isFinite(n) ? n : 0;
}

function tidTekst(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, 'Europe/Oslo', "yyyy-MM-dd'T'HH:mm");
  return String(v).trim().replace(' ', 'T').slice(0, 16);
}

function ekstra(x, kjente) {
  var e = {};
  Object.keys(x).forEach(function (k) {
    if (kjente.indexOf(k) < 0 && x[k] !== null && x[k] !== undefined) e[k] = x[k];
  });
  var s = Object.keys(e).length ? JSON.stringify(e) : '';
  return s.length > 5000 ? '' : s;
}

function flettEkstra(o, s) {
  if (!s) return o;
  try {
    var e = JSON.parse(s);
    Object.keys(e).forEach(function (k) { if (!(k in o) || o[k] === null) o[k] = e[k]; });
  } catch (err) { /* ugyldig tekst i kolonnen */ }
  return o;
}

/* ================= Snødata fra NVE ================= */

/**
 * Snødybde (sd) og nysnø siste døgn (sdfsw) for ruten punktet ligger i og de
 * åtte rutene rundt (1 km ruter), pluss terrenghøyden i punktet.
 * p.x / p.y: UTM sone 33 (EUREF89), p.lat / p.lon: grader, p.dag: ÅÅÅÅ-MM-DD.
 */
function snoData(p) {
  var x = Math.round(Number(p.x)), y = Math.round(Number(p.y));
  var lat = Number(p.lat), lon = Number(p.lon), dag = String(p.dag || '');
  if (!isFinite(x) || !isFinite(y) || x < -100000 || x > 1200000 || y < 6400000 || y > 8000000) {
    throw new Error('Ugyldig posisjon');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dag)) throw new Error('Ugyldig dato');

  var celler = [];
  [-1000, 0, 1000].forEach(function (dy) {
    [-1000, 0, 1000].forEach(function (dx) {
      celler.push({ dx: dx, dy: dy, x: x + dx, y: y + dy });
    });
  });

  var reqs = [];
  celler.forEach(function (c) {
    reqs.push(gtsReq(c.x, c.y, dag, 'sd'));
    reqs.push(gtsReq(c.x, c.y, dag, 'sdfsw'));
  });
  reqs.push({
    url: 'https://ws.geonorge.no/hoydedata/v1/punkt?nord=' + y + '&ost=' + x + '&koordsys=25833&geojson=false',
    muteHttpExceptions: true
  });
  var res = UrlFetchApp.fetchAll(reqs);

  celler.forEach(function (c, i) {
    var sd = les(res[2 * i]), ny = les(res[2 * i + 1]);
    c.sd = sd.json ? kort(sd.json) : null;
    c.ny = ny.json ? kort(ny.json) : null;
    if (!sd.json) c.feil = sd.feil;
  });

  var hoyde = null;
  var h = les(res[res.length - 1]);
  var pkt = h.json && h.json.punkter && h.json.punkter[0];
  if (pkt && pkt.z !== null && pkt.z !== undefined && isFinite(Number(pkt.z))) hoyde = Number(pkt.z);
  if (hoyde === null && isFinite(lat) && isFinite(lon)) {
    try {
      var om = les(UrlFetchApp.fetch('https://api.open-meteo.com/v1/elevation?latitude=' + lat.toFixed(5) +
        '&longitude=' + lon.toFixed(5), { muteHttpExceptions: true }));
      var z = om.json && om.json.elevation ? om.json.elevation[0] : null;
      if (z !== null && z !== undefined && isFinite(Number(z))) hoyde = Number(z);
    } catch (e) { /* uten høyde */ }
  }

  return { ok: true, versjon: VERSJON, dag: dag, hoyde: hoyde, celler: celler };
}

/**
 * Snødybde og nysnø for mange 1 km-ruter samme dag (varmekartet: snø i dag der dyrene er sett).
 * d.ruter: [[x, y], ...] i UTM 33. Svarene huskes i seks timer.
 */
function snoRuter(d) {
  var dag = String(d.dag || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dag)) throw new Error('Ugyldig dato');
  var ruter = (Array.isArray(d.ruter) ? d.ruter : []).slice(0, 80).map(function (r) {
    return [Math.round(Number(r[0])), Math.round(Number(r[1]))];
  }).filter(function (r) { return isFinite(r[0]) && isFinite(r[1]) && r[0] > -100000 && r[0] < 1200000 && r[1] > 6400000 && r[1] < 8000000; });
  var cache = CacheService.getScriptCache(), ut = [], hent = [];
  ruter.forEach(function (r) {
    var c = cache.get('sno_' + dag + '_' + r[0] + '_' + r[1]);
    if (c) ut.push(JSON.parse(c)); else hent.push(r);
  });
  if (hent.length) {
    var reqs = [];
    hent.forEach(function (r) { reqs.push(gtsReq(r[0], r[1], dag, 'sd')); reqs.push(gtsReq(r[0], r[1], dag, 'sdfsw')); });
    var res = UrlFetchApp.fetchAll(reqs);
    hent.forEach(function (r, i) {
      var sd = les(res[2 * i]), ny = les(res[2 * i + 1]);
      var x = { x: r[0], y: r[1], sd: sd.json ? kort(sd.json) : null, ny: ny.json ? kort(ny.json) : null };
      ut.push(x);
      if (x.sd) cache.put('sno_' + dag + '_' + r[0] + '_' + r[1], JSON.stringify(x), 21600);
    });
  }
  return { ok: true, dag: dag, ruter: ut };
}

function gtsReq(x, y, dag, tema) {
  return { url: NVE + x + '/' + y + '/' + dag + '/' + dag + '/' + tema + '.json', muteHttpExceptions: true };
}

function les(r) {
  var kode = r.getResponseCode();
  if (kode !== 200) return { feil: 'HTTP ' + kode };
  try { return { json: JSON.parse(r.getContentText()) }; }
  catch (e) { return { feil: 'Ugyldig svar fra tjenesten' }; }
}

function kort(j) {
  return { Data: j.Data, NoDataValue: j.NoDataValue, Unit: j.Unit, Altitude: j.Altitude };
}

/* ================= Kjør fra redigeringsvinduet ================= */

/** Kjør én gang etter at koden er lagt inn: godkjenner tilgang, lager regnearket og sjekker NVE. */
function oppsett() {
  var kode = PropertiesService.getScriptProperties().getProperty('KODE');
  if (!kode) {
    Logger.log('Mangler den felles koden. Gå til Prosjektinnstillinger (tannhjulet til venstre) → Skriptegenskaper → ' +
      'Legg til skriptegenskap. Egenskap: KODE, Verdi: koden dere skal bruke. Lagre, og kjør oppsett på nytt.');
    return;
  }
  var ss = regneark();
  fane(ss, 'Observasjoner', KOL_OBS, TALL_OBS);
  fane(ss, 'Stedsnavn', KOL_STED, TALL_STED);
  Logger.log('Felles kode er satt. Regnearket ligger i Google Disk: ' + ss.getUrl());
  Logger.log('Bildene lagres i mappen: ' + bildeMappe().getUrl());
  test();
}

/** Sjekker at NVE svarer. */
function test() {
  var dag = Utilities.formatDate(new Date(Date.now() - 864e5), 'Europe/Oslo', 'yyyy-MM-dd');
  var r = snoData({ x: 98135, y: 6931658, lat: 62.299126, lon: 7.237897, dag: dag });
  var midt = r.celler[4];
  Logger.log('Dato: ' + dag + '   Terrenghøyde i punktet: ' + (r.hoyde === null ? 'ukjent' : Math.round(r.hoyde) + ' m'));
  if (midt.sd) {
    Logger.log('Snødybde fra NVE: ' + JSON.stringify(midt.sd.Data) + ' ' + midt.sd.Unit +
      '   (rutens høyde ' + midt.sd.Altitude + ' m)');
    Logger.log('Nysnø siste døgn: ' + (midt.ny ? JSON.stringify(midt.ny.Data) + ' ' + midt.ny.Unit : 'ukjent'));
    Logger.log('Alt i orden. Implementer skriptet som nettapp (eller lag en ny versjon av implementeringen).');
  } else {
    Logger.log('NVE svarte ikke: ' + midt.feil);
  }
}
