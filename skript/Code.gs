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
 *
 * Oppsett (se README i repoet):
 *   1. Lim inn denne filen i prosjektet på script.google.com og lagre.
 *   2. Prosjektinnstillinger → Skriptegenskaper: legg til KODE med den felles koden.
 *   3. Kjør funksjonen «oppsett» og godkjenn tilgang. Den lager regnearket.
 *   4. Implementer som nettapp: Kjør som «Meg», tilgang «Alle».
 *      Har du implementert før: Administrer implementeringer → blyanten → Ny versjon.
 */

var VERSJON = 4;
var NVE = 'https://gts.nve.no/api/GridTimeSeries/';
var REGNEARK_NAVN = 'Linge viltobs – data';

var KOL_OBS = ['ID', 'Tidspunkt', 'Art', 'Antall', 'Bukk', 'Kolle', 'Kalv', 'Ungdyr', 'Gikk mot', 'Vær', 'Vind fra',
  'Snø', 'Breddegrad', 'Lengdegrad', 'Observatør', 'Værdata', 'Snødata', 'Registrert', 'Endret', 'Slettet', 'Ekstra'];
var TALL_OBS = ['Antall', 'Bukk', 'Kolle', 'Kalv', 'Ungdyr', 'Breddegrad', 'Lengdegrad'];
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
    var o = flett(fane(ss, 'Observasjoner', KOL_OBS, TALL_OBS), KOL_OBS, obs, tilRadObs, fraRadObs);
    var s = flett(fane(ss, 'Stedsnavn', KOL_STED, TALL_STED), KOL_STED, steder, tilRadSted, fraRadSted);
    return { ok: true, versjon: VERSJON, obs: o, steder: s, besok: besokListe(PropertiesService.getScriptProperties().getProperties()), tid: new Date().toISOString() };
  } finally {
    lock.releaseLock();
  }
}

function flett(sh, kol, inn, tilRad, fraRad) {
  var n = sh.getLastRow() - 1;
  var rader = n > 0 ? sh.getRange(2, 1, n, kol.length).getValues() : [];
  var iEndret = kol.indexOf('Endret'), iSlettet = kol.indexOf('Slettet');
  var pos = {};
  rader.forEach(function (r, i) { if (r[0] !== '') pos[String(r[0])] = i; });
  var endret = false;
  inn.forEach(function (x) {
    if (!x || typeof x.id !== 'string' || !x.id || x.id.length > 80 || x.eksempel) return;
    var t = Number(x.endret) || 0;
    var i = pos[x.id];
    if (i !== undefined && Math.max(tidMs(rader[i][iEndret]), tidMs(rader[i][iSlettet])) > t) return;   // nyere versjon finnes
    var rad;
    if (x.slettet) {
      rad = i !== undefined ? rader[i].slice() : kol.map(function () { return ''; });
      rad[0] = x.id;
      rad[iEndret] = new Date(t).toISOString();
      rad[iSlettet] = new Date(t).toISOString();
    } else {
      rad = tilRad(x, t);
    }
    if (i !== undefined) rader[i] = rad;
    else { pos[x.id] = rader.length; rader.push(rad); }
    endret = true;
  });
  if (endret) {
    var mangler = rader.length + 1 - sh.getMaxRows();
    if (mangler > 0) sh.insertRowsAfter(sh.getMaxRows(), mangler + 100);
    sh.getRange(2, 1, rader.length, kol.length).setValues(rader);
  }
  var ut = [];
  rader.forEach(function (r) {
    if (r[0] === '' || r[iSlettet] !== '') return;
    var x = fraRad(r);
    if (x) ut.push(x);
  });
  return ut;
}

var KJENTE_OBS = ['id', 'tid', 'art', 'antall', 'kat', 'gikk', 'vaer', 'vind', 'sno', 'lat', 'lon', 'observator',
  'vaerdata', 'snodata', 'registrert', 'endret', 'slettet', 'eksempel'];

function tilRadObs(x, t) {
  var kat = x.kat && typeof x.kat === 'object' ? x.kat : null;
  return [x.id, tekst(x.tid, 20).replace('T', ' '), tekst(x.art, 30), tall(x.antall),
    kat ? tall(kat.bukk) : '', kat ? tall(kat.kolle) : '', kat ? tall(kat.kalv) : '', kat ? tall(kat.ungdyr) : '',
    tekst(x.gikk, 10), tekst(x.vaer, 40), tekst(x.vind, 10), tekst(x.sno, 20), tall(x.lat), tall(x.lon),
    tekst(x.observator, 40), tekst(x.vaerdata, 600), tekst(x.snodata, 600), tekst(x.registrert, 40),
    new Date(t).toISOString(), '', ekstra(x, KJENTE_OBS)];
}

function fraRadObs(r) {
  var lat = tallInn(r[12]), lon = tallInn(r[13]);
  if (lat === null || lon === null) return null;
  var harKat = [4, 5, 6, 7].some(function (i) { return r[i] !== ''; });
  var kat = harKat ? { bukk: tallInn(r[4]) || 0, kolle: tallInn(r[5]) || 0, kalv: tallInn(r[6]) || 0, ungdyr: tallInn(r[7]) || 0 } : null;
  var o = {
    id: String(r[0]), tid: tidTekst(r[1]), art: String(r[2]),
    antall: kat ? kat.bukk + kat.kolle + kat.kalv + kat.ungdyr : (tallInn(r[3]) || 0), kat: kat,
    gikk: String(r[8]), vaer: String(r[9]), vind: String(r[10]), sno: String(r[11]), lat: lat, lon: lon,
    observator: String(r[14]), vaerdata: String(r[15]), snodata: String(r[16]), registrert: String(r[17]),
    endret: tidMs(r[18]), fra: null
  };
  return flettEkstra(o, r[20]);
}

var KJENTE_STED = ['id', 'navn', 'lat', 'lon', 'registrert', 'endret', 'slettet'];

function tilRadSted(x, t) {
  return [x.id, tekst(x.navn, 60), tall(x.lat), tall(x.lon), tekst(x.registrert, 40),
    new Date(t).toISOString(), '', ekstra(x, KJENTE_STED)];
}

function fraRadSted(r) {
  var lat = tallInn(r[2]), lon = tallInn(r[3]);
  if (lat === null || lon === null || String(r[1]).trim() === '') return null;
  var s = { id: String(r[0]), navn: String(r[1]).trim(), lat: lat, lon: lon, registrert: String(r[4]), endret: tidMs(r[5]) };
  return flettEkstra(s, r[7]);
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

function fane(ss, navn, kol, tallKol) {
  var sh = ss.getSheetByName(navn);
  if (!sh) {
    var tom = ss.getSheets().filter(function (s) { return s.getLastRow() === 0 && /^(Ark|Sheet)\s?1$/.test(s.getName()); })[0];
    sh = tom ? tom.setName(navn) : ss.insertSheet(navn);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, kol.length).setValues([kol]).setFontWeight('bold');
    sh.setFrozenRows(1);
    // Tekstformat hindrer at regnearket gjør tidspunkt om til datoer
    kol.forEach(function (k, i) {
      sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(tallKol.indexOf(k) >= 0 ? '0.######' : '@');
    });
  }
  return sh;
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
