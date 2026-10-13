#!/usr/bin/env node
// Live check of the autorouter NOTAM access with the real credentials:
//   AR_EMAIL=… AR_PASSWORD=… node ar_check.js LSZH LSGG
// Logs in, tries the NOTAM endpoint on AR_API (default https://www.autorouter.aero/api) and, if
// that answers 404, on https://api.autorouter.aero/v1.0; prints the counts and the first NOTAMs in
// the rebuilt ICAO layout. Never prints the password or the token.
'use strict';
const icaos = process.argv.slice(2).map(s => s.toUpperCase()).filter(s => /^[A-Z]{4}$/.test(s));
if (!icaos.length) { console.error('usage: AR_EMAIL=… AR_PASSWORD=… node ar_check.js LSZH [LSGG …]'); process.exit(2); }
(async () => {
  const na = require('./notam-alternates');
  const bases = [process.env.AR_NOTAM_API, process.env.AR_API || 'https://www.autorouter.aero/api', 'https://api.autorouter.aero/v1.0'].filter(Boolean);
  for (const base of [...new Set(bases)]) {
    process.env.AR_NOTAM_API = base;
    // the module reads the base at load time, so reload it per attempt
    delete require.cache[require.resolve('./notam-alternates')];
    const mod = require('./notam-alternates');
    try {
      const r = await mod.fetchNotamsBatch(icaos);
      console.log(`NOTAM endpoint answered on ${base}`);
      for (const i of icaos) {
        const items = r[i] || [];
        const status = await mod.getAirportNotamStatus(i, items);
        console.log(`\n${i}: ${items.length} NOTAM(s) in force or starting within 48 h · flags R=${status.runwayClosed} I=${status.ilsUs} M=${status.minimaChanged} A=${status.missedApproachChanged} · ${status.items.length} categorised`);
        items.slice(0, 3).forEach(it => console.log('  ' + it.condition.slice(0, 220)));
      }
      console.log(`\nUse AR_NOTAM_API=${base} on Railway if it differs from AR_API.`);
      return;
    } catch (e) {
      console.log(`${base}: ${e.message}`);
    }
  }
  console.log('No endpoint answered. Check AR_EMAIL / AR_PASSWORD, or whether the account may use the NOTAM API.');
  process.exit(1);
})();
