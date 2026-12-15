'use strict';

/**
 * Live end-to-end check against the real IPWho.org API, through Zapier's own runtime
 * (createAppTester). Not part of `npm test`: it uses real lookups (about 8 of a free
 * key's 2,000 a day).
 *
 *   IPWHO_API_KEY=... npm run test:live
 *   (or put the key in a file and set IPWHO_API_KEY_FILE=/path/to/file)
 *
 * The key is read here and handed to the app; it is never printed.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const zapier = require('zapier-platform-core');
const App = require('../index');

const keyFile = process.env.IPWHO_API_KEY_FILE;
const apiKey = (process.env.IPWHO_API_KEY || (keyFile && fs.readFileSync(keyFile, 'utf8'))).trim();
assert.ok(apiKey, 'Set IPWHO_API_KEY or IPWHO_API_KEY_FILE');

const appTester = zapier.createAppTester(App);
const bundle = (authData, inputData = {}) => ({ authData, inputData });
const good = bundle({ apiKey });
let checks = 0;
const ok = (label) => console.log(`ok  ${++checks}  ${label}`);

(async () => {
  // 1. Connection test with a good key
  assert.deepEqual(await appTester(App.authentication.test, good), { ok: true });
  ok('auth test passes with a valid key');

  // 2. Connection test with a bad key: readable message, key not echoed
  await assert.rejects(appTester(App.authentication.test, bundle({ apiKey: 'sk.not-a-real-key' })), (e) => {
    assert.match(e.message, /rejected your API key/);
    assert.ok(!e.message.includes('sk.not-a-real-key'));
    return true;
  });
  ok('auth test with a wrong key gives the "reconnect" message');

  // 3. Single IPv4
  const [one] = await appTester(App.searches.find_ip_location.operation.perform, bundle(good.authData, { ip: '8.8.8.8' }));
  assert.equal(one.ip, '8.8.8.8');
  assert.equal(one.geoLocation.countryCode, 'US');
  assert.ok('postal_Code' in one.geoLocation && 'flag_Icon' in one.flag && 'asn_number' in one.connection);
  assert.ok(['low', 'medium', 'high'].includes(one.security.isThreat));
  assert.ok(!('userAgent' in one));
  ok(`single IPv4: ${one.ip} -> ${one.geoLocation.country}, AS${one.connection.asn_number}, connection_type=${one.connection.connection_type}`);

  // 4. Single IPv6
  const [v6] = await appTester(App.searches.find_ip_location.operation.perform, bundle(good.authData, { ip: '2001:4860:4860::8888' }));
  assert.equal(v6.ip, '2001:4860:4860::8888');
  ok(`single IPv6: ${v6.ip} -> ${v6.geoLocation.country}`);

  // 5. Reserved address: nothing returned
  const none = await appTester(App.searches.find_ip_location.operation.perform, bundle(good.authData, { ip: '192.168.1.1' }));
  assert.deepEqual(none, []);
  ok('reserved address 192.168.1.1 -> empty result (Zap can stop or continue)');

  // 6. Bulk of 3 as a list, one of them a reserved address
  const b = await appTester(App.creates.lookup_ips.operation.perform, bundle(good.authData, { ips: ['8.8.8.8', '1.1.1.1', '10.0.0.1'] }));
  assert.equal(b.total, 3);
  assert.equal(b.found, 2);
  assert.equal(b.failed, 1);
  assert.deepEqual(b.results.map((r) => r.ip).sort(), ['1.1.1.1', '8.8.8.8']);
  assert.equal(b.failures[0].ip, '10.0.0.1');
  assert.ok(b.results.every((r) => !('userAgent' in r) && !('success' in r)));
  ok(`bulk (list): found ${b.found}, failed ${b.failed} (${b.failures[0].message})`);

  // 6b. Bulk with an IPv6 address (colons are URL-encoded in the path)
  const b6 = await appTester(App.creates.lookup_ips.operation.perform, bundle(good.authData, { ips: ['2001:4860:4860::8888', '8.8.8.8'] }));
  assert.equal(b6.found, 2, 'bulk IPv6 + IPv4 both found');
  assert.ok(b6.results.some((r) => r.ip === '2001:4860:4860::8888'));
  ok('bulk with an IPv6 address: 2 found');

  // 6c. Bulk where every address is reserved: 200 with all rows failed
  const allBad = await appTester(App.creates.lookup_ips.operation.perform, bundle(good.authData, { ips: ['10.0.0.1', '192.168.1.1'] }));
  assert.equal(allBad.found, 0);
  assert.equal(allBad.failed, 2);
  ok('bulk of only reserved addresses: 0 found, 2 failed (no crash)');

  // 7. Bulk from one text blob
  const t = await appTester(App.creates.lookup_ips.operation.perform, bundle(good.authData, { ips: '8.8.8.8, 1.1.1.1\n8.8.4.4' }));
  assert.equal(t.found, 3);
  ok('bulk (one text item with commas and a new line): 3 found');

  // 8. The sample data has the same keys the live API returns (minus userAgent)
  const liveKeys = Object.keys(one).sort();
  assert.deepEqual(Object.keys(App.searches.find_ip_location.operation.sample).sort(), liveKeys);
  for (const k of Object.keys(one)) {
    if (typeof one[k] === 'object') {
      assert.deepEqual(Object.keys(App.searches.find_ip_location.operation.sample[k]).sort(), Object.keys(one[k]).sort(), `sample.${k} keys`);
    }
  }
  ok('sample data has exactly the keys the live API returns');

  console.log(`\nLIVE OK: ${checks} checks passed`);
})().catch((err) => {
  console.error('LIVE FAILED:', String(err.message || err).replaceAll(apiKey, '[KEY]'));
  process.exit(1);
});
