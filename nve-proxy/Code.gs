/**
 * Linge viltobs – henter snødata fra NVE (seNorge) og terrenghøyde for appen.
 *
 * Nettleseren får ikke lov å spørre NVE direkte fra en nettside, så appen spør
 * dette skriptet i stedet. Skriptet henter tallene og sender dem videre uendret.
 *
 * Oppsett (se README):
 *   1. Lim inn denne filen i et nytt prosjekt på script.google.com.
 *   2. Kjør funksjonen «test» én gang og godkjenn tilgang.
 *   3. Distribuer som nettapp: Kjør som «Meg», tilgang «Alle».
 *   4. Nettapp-adressen (slutter på /exec) legges inn i appen.
 */

var VERSJON = 1;
var NVE = 'https://gts.nve.no/api/GridTimeSeries/';

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    if (p.fn === 'sno') out = snoData(p);
    else out = { ok: true, tjeneste: 'Linge viltobs – NVE', versjon: VERSJON };
  } catch (err) {
    out = { ok: false, feil: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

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

/** Kjør denne én gang fra redigeringsvinduet for å godkjenne tilgang og sjekke at NVE svarer. */
function test() {
  var dag = Utilities.formatDate(new Date(Date.now() - 864e5), 'Europe/Oslo', 'yyyy-MM-dd');
  var r = snoData({ x: 98135, y: 6931658, lat: 62.299126, lon: 7.237897, dag: dag });
  var midt = r.celler[4];
  Logger.log('Dato: ' + dag + '   Terrenghøyde i punktet: ' + (r.hoyde === null ? 'ukjent' : Math.round(r.hoyde) + ' m'));
  if (midt.sd) {
    Logger.log('Snødybde fra NVE: ' + JSON.stringify(midt.sd.Data) + ' ' + midt.sd.Unit +
      '   (rutens høyde ' + midt.sd.Altitude + ' m)');
    Logger.log('Nysnø siste døgn: ' + (midt.ny ? JSON.stringify(midt.ny.Data) + ' ' + midt.ny.Unit : 'ukjent'));
    Logger.log('Alt i orden. Distribuer skriptet som nettapp.');
  } else {
    Logger.log('NVE svarte ikke: ' + midt.feil);
  }
}
