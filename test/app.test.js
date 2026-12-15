'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const nock = require('nock');
const zapier = require('zapier-platform-core');

const App = require('../index');
const { parseIpList, isIpAddress, MAX_BULK_IPS } = require('../src/lib/ipwho');
const { sampleRecord } = require('../src/lib/fields');

const appTester = zapier.createAppTester(App);
const API = 'https://api.ipwho.org';
const KEY = 'test_key_not_real_0001';
const bundle = (inputData = {}) => ({ authData: { apiKey: KEY }, inputData });

// What the live API returns for one address (data object), with the caller's userAgent included.
const liveData = (ip) => ({
  ip,
  geoLocation: { ...sampleRecord.geoLocation },
  timezone: { ...sampleRecord.timezone },
  flag: { ...sampleRecord.flag },
  currency: { ...sampleRecord.currency },
  connection: { ...sampleRecord.connection },
  security: { ...sampleRecord.security },
  userAgent: { browser: { name: 'Other', version: 'Unknown' }, os: { name: 'Linux', version: 'Unknown' } },
});

test.before(() => nock.disableNetConnect());
test.afterEach(() => {
  assert.deepEqual(nock.pendingMocks(), [], 'every mocked request was used');
  nock.cleanAll();
});
test.after(() => nock.enableNetConnect());

// ---- helpers -------------------------------------------------------------------

test('parseIpList accepts arrays, commas, spaces and new lines, drops blanks and repeats', () => {
  assert.deepEqual(parseIpList(['8.8.8.8', ' 1.1.1.1,9.9.9.9\n8.8.8.8 ', '', null]), [
    '8.8.8.8',
    '1.1.1.1',
    '9.9.9.9',
  ]);
  assert.deepEqual(parseIpList('8.8.8.8, 2001:4860:4860::8888'), ['8.8.8.8', '2001:4860:4860::8888']);
  assert.deepEqual(parseIpList(undefined), []);
});

test('isIpAddress', () => {
  for (const ok of ['8.8.8.8', '255.255.255.255', '2001:4860:4860::8888', '::1']) assert.ok(isIpAddress(ok), ok);
  for (const bad of ['', '999.1.1.1', '1.1.1', '8.8.8.8:80', '8.8.8.0/24', 'example.com', 'fe80::1%eth0', 'a:b'])
    assert.ok(!isIpAddress(bad), bad);
});

// ---- authentication ------------------------------------------------------------

test('auth test sends the key in the X-API-Key header, never in the URL', async () => {
  let seenUrl;
  nock(API)
    .get('/ip/8.8.8.8')
    .reply(function (uri) {
      seenUrl = uri;
      assert.equal(this.req.headers['x-api-key'], KEY);
      assert.match(this.req.headers['user-agent'], /IPWho\.org-Zapier\/\d/);
      return [200, { success: true, data: liveData('8.8.8.8') }];
    });
  const out = await appTester(App.authentication.test, bundle());
  assert.deepEqual(out, { ok: true });
  assert.ok(!/apiKey|test_key_not_real/i.test(seenUrl), `no key in URL: ${seenUrl}`);
});

test('auth test with a rejected key asks the user to reconnect, without echoing the key', async () => {
  nock(API).get('/ip/8.8.8.8').reply(401, { error: 'invalid_api_key' });
  await assert.rejects(appTester(App.authentication.test, bundle()), (err) => {
    assert.match(err.message, /rejected your API key/);
    assert.match(err.message, /invalid_api_key/);
    assert.ok(!err.message.includes(KEY));
    return true;
  });
});

test('a 401 that is not "invalid_api_key" is an ordinary error, not an expired connection', async () => {
  nock(API).get('/ip/8.8.8.8').reply(401, { error: 'missing_api_key' });
  await assert.rejects(appTester(App.authentication.test, bundle()), (err) => {
    assert.equal(err.name, 'AppError');
    assert.match(err.message, /rejected your API key/);
    return true;
  });
  nock(API).get('/ip/8.8.8.8').reply(401, { error: 'invalid_api_key' });
  await assert.rejects(appTester(App.authentication.test, bundle()), (err) => {
    assert.equal(err.name, 'ExpiredAuthError');
    return true;
  });
});

test('403 gives a readable error', async () => {
  nock(API).get('/ip/8.8.8.8').reply(403, 'Forbidden');
  await assert.rejects(appTester(App.authentication.test, bundle()), /refused the request \(HTTP 403/);
});

// ---- single lookup -------------------------------------------------------------

const single = App.searches.find_ip_location.operation.perform;

test('single lookup returns the API data with real keys and without userAgent', async () => {
  nock(API).get('/ip/8.8.8.8').reply(200, { success: true, data: liveData('8.8.8.8') });
  const out = await appTester(single, bundle({ ip: ' 8.8.8.8 ' }));
  assert.equal(out.length, 1);
  assert.equal(out[0].ip, '8.8.8.8');
  assert.equal(out[0].geoLocation.postal_Code, null);
  assert.equal(out[0].flag.flag_Icon, sampleRecord.flag.flag_Icon);
  assert.equal(out[0].connection.asn_number, 15169);
  assert.equal(out[0].connection.connection_type, 'Corporate');
  assert.equal(out[0].security.isThreat, 'low');
  assert.ok(!('userAgent' in out[0]));
  assert.ok(!('success' in out[0]));
});

test('single lookup encodes IPv6 addresses in the path', async () => {
  nock(API).get('/ip/2001%3A4860%3A4860%3A%3A8888').reply(200, { success: true, data: liveData('2001:4860:4860::8888') });
  const out = await appTester(single, bundle({ ip: '2001:4860:4860::8888' }));
  assert.equal(out[0].ip, '2001:4860:4860::8888');
});

test('single lookup rejects a malformed address without calling the API', async () => {
  await assert.rejects(appTester(single, bundle({ ip: '8.8.8.8/24' })), /not a valid IPv4 or IPv6 address/);
  await assert.rejects(appTester(single, bundle({ ip: '' })), /Enter an IP address/);
});

test('single lookup of a reserved address (API 404) returns nothing', async () => {
  nock(API).get('/ip/192.168.1.1').reply(404, { success: false, message: 'Reserved range/Invalid IP address' });
  assert.deepEqual(await appTester(single, bundle({ ip: '192.168.1.1' })), []);
});

test('single lookup: 429 is a throttle error, 500 a server error, 401 asks to reconnect', async () => {
  nock(API).get('/ip/1.1.1.1').reply(429, { error: 'rate_limited' });
  await assert.rejects(appTester(single, bundle({ ip: '1.1.1.1' })), /rate limit or daily quota/);
  nock(API).get('/ip/1.1.1.1').reply(503, 'Service Unavailable');
  await assert.rejects(appTester(single, bundle({ ip: '1.1.1.1' })), /server error \(HTTP 503\)/);
  nock(API).get('/ip/1.1.1.1').reply(401, { error: 'missing_api_key' });
  await assert.rejects(appTester(single, bundle({ ip: '1.1.1.1' })), /rejected your API key/);
});

// ---- bulk lookup ---------------------------------------------------------------

const bulk = App.creates.lookup_ips.operation.perform;

test('bulk lookup returns one result per address and keeps failed rows apart', async () => {
  nock(API)
    .get('/bulk/8.8.8.8,999.1.1.1,1.1.1.1')
    .reply(200, {
      success: true,
      data: {
        responseArray: [
          { ...liveData('8.8.8.8'), success: true },
          { ip: '999.1.1.1', success: false, message: 'Reserved range/Invalid IP address' },
          { ...liveData('1.1.1.1'), success: true },
        ],
      },
    });
  // 999.1.1.1 is not a valid address, so the app refuses before calling the API:
  await assert.rejects(appTester(bulk, bundle({ ips: ['8.8.8.8', '999.1.1.1', '1.1.1.1'] })), /not valid IPv4 or IPv6/);
  nock.cleanAll();

  // A reserved (but well-formed) address makes the API fail that one row.
  nock(API)
    .get('/bulk/8.8.8.8,10.0.0.1,1.1.1.1')
    .reply(200, {
      success: true,
      data: {
        responseArray: [
          { ...liveData('8.8.8.8'), success: true },
          { ip: '10.0.0.1', success: false, message: 'Reserved range/Invalid IP address' },
          { ...liveData('1.1.1.1'), success: true },
        ],
      },
    });
  const out = await appTester(bulk, bundle({ ips: ['8.8.8.8', '10.0.0.1', '1.1.1.1'] }));
  assert.equal(out.total, 3);
  assert.equal(out.found, 2);
  assert.equal(out.failed, 1);
  assert.deepEqual(out.results.map((r) => r.ip), ['8.8.8.8', '1.1.1.1']);
  assert.ok(out.results.every((r) => !('userAgent' in r) && !('success' in r)));
  assert.deepEqual(out.failures, [{ ip: '10.0.0.1', message: 'Reserved range/Invalid IP address' }]);
});

test('bulk lookup accepts one text item with commas and new lines, and removes repeats', async () => {
  nock(API)
    .get('/bulk/8.8.8.8,1.1.1.1')
    .reply(200, { success: true, data: { responseArray: [{ ...liveData('8.8.8.8'), success: true }, { ...liveData('1.1.1.1'), success: true }] } });
  const out = await appTester(bulk, bundle({ ips: '8.8.8.8,\n1.1.1.1\n8.8.8.8' }));
  assert.equal(out.total, 2);
  assert.equal(out.found, 2);
});

test('bulk lookup refuses more than 100 addresses, empty input and malformed entries before calling the API', async () => {
  const many = Array.from({ length: MAX_BULK_IPS + 1 }, (_, i) => `10.0.${Math.floor(i / 250)}.${(i % 250) + 1}`);
  await assert.rejects(appTester(bulk, bundle({ ips: many })), /Too many IP addresses: 101.*up to 100/);
  await assert.rejects(appTester(bulk, bundle({ ips: [] })), /at least one IP address/);
  await assert.rejects(appTester(bulk, bundle({ ips: ['8.8.8.8', 'example.com', '1.2.3'] })), /example\.com.*1\.2\.3.*Nothing was looked up/);
});

test('bulk lookup accepts exactly 100 addresses', async () => {
  const ips = Array.from({ length: MAX_BULK_IPS }, (_, i) => `10.0.0.${i + 1}`);
  nock(API)
    .get(`/bulk/${ips.join(',')}`)
    .reply(200, { success: true, data: { responseArray: ips.map((ip) => ({ ...liveData(ip), success: true })) } });
  const out = await appTester(bulk, bundle({ ips }));
  assert.equal(out.total, 100);
  assert.equal(out.found, 100);
});

test('bulk lookup: API errors give readable messages', async () => {
  nock(API).get('/bulk/8.8.8.8').reply(401, { error: 'invalid_api_key' });
  await assert.rejects(appTester(bulk, bundle({ ips: ['8.8.8.8'] })), /rejected your API key/);
  nock(API).get('/bulk/8.8.8.8').reply(429, { error: 'quota' });
  await assert.rejects(appTester(bulk, bundle({ ips: ['8.8.8.8'] })), /rate limit or daily quota/);
  nock(API).get('/bulk/8.8.8.8').reply(200, { success: true, data: {} });
  await assert.rejects(appTester(bulk, bundle({ ips: ['8.8.8.8'] })), /could not run the bulk lookup/);
});

// ---- definition ----------------------------------------------------------------

test('sample data matches the output fields and keeps the real wire keys', () => {
  const flat = {};
  const walk = (o, p = '') =>
    Object.entries(o).forEach(([k, v]) =>
      v && typeof v === 'object' ? walk(v, `${p}${k}__`) : (flat[`${p}${k}`] = v));
  walk(App.searches.find_ip_location.operation.sample);
  const keys = App.searches.find_ip_location.operation.outputFields.map((f) => f.key);
  assert.deepEqual(keys.sort(), Object.keys(flat).sort());
  for (const real of ['geoLocation__postal_Code', 'flag__flag_Icon', 'connection__asn_number', 'security__isThreat'])
    assert.ok(keys.includes(real), real);
});
