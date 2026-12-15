'use strict';

/**
 * Sample data and output fields for the IPWho.org Zapier app.
 *
 * The keys are the API's real wire keys, mixed case and all (postal_Code, flag_Icon,
 * asn_number, isThreat ...). Do not "fix" them. Zapier shows nested keys as
 * `geoLocation__country` in its field picker.
 *
 * Sample: a real response for 8.8.8.8 (24 Nov 2026 shape), without `userAgent` (it
 * describes the caller, not the IP) and `success`. Many fields can be null (region,
 * city, postal_Code, domain ...) and connection_type is Cable/DSL, Cellular, Corporate,
 * Satellite or null.
 */
const sampleRecord = {
  ip: '8.8.8.8',
  geoLocation: {
    continent: 'North America',
    continentCode: 'NA',
    country: 'United States',
    countryCode: 'US',
    capital: 'Washington',
    region: null,
    regionCode: null,
    city: null,
    postal_Code: null,
    dial_code: '+1',
    is_in_eu: false,
    latitude: 37.751,
    longitude: -97.822,
    accuracy_radius: 1000,
  },
  timezone: {
    time_zone: 'America/Chicago',
    abbr: 'CST',
    offset: -21600,
    is_dst: false,
    utc: '-06:00',
    current_time: '2026-12-15T06:50:59-06:00',
  },
  flag: {
    flag_Icon: '\u{1F1FA}\u{1F1F8}',
    flag_unicode: 'U+1F1FA U+1F1F8',
  },
  currency: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    name_plural: 'US dollars',
  },
  connection: {
    asn_number: 15169,
    asn_org: 'Google LLC',
    isp: 'Google',
    org: 'Google',
    domain: null,
    connection_type: 'Corporate',
  },
  security: {
    isVpn: false,
    isTor: false,
    isThreat: 'low',
  },
};

// [path, label, type]. Security labels say "basic": they are simple signals, nothing more.
const FIELDS = [
  ['ip', 'IP address'],
  ['geoLocation__continent', 'Continent'],
  ['geoLocation__continentCode', 'Continent code'],
  ['geoLocation__country', 'Country'],
  ['geoLocation__countryCode', 'Country code'],
  ['geoLocation__capital', 'Capital'],
  ['geoLocation__region', 'Region (can be empty)'],
  ['geoLocation__regionCode', 'Region code (can be empty)'],
  ['geoLocation__city', 'City (can be empty)'],
  ['geoLocation__postal_Code', 'Postal code (can be empty)'],
  ['geoLocation__dial_code', 'Dial code'],
  ['geoLocation__is_in_eu', 'In the EU', 'boolean'],
  ['geoLocation__latitude', 'Latitude', 'number'],
  ['geoLocation__longitude', 'Longitude', 'number'],
  ['geoLocation__accuracy_radius', 'Accuracy radius', 'number'],
  ['timezone__time_zone', 'Time zone'],
  ['timezone__abbr', 'Time zone abbreviation'],
  ['timezone__offset', 'UTC offset (seconds)', 'number'],
  ['timezone__is_dst', 'Daylight saving time now', 'boolean'],
  ['timezone__utc', 'UTC offset (text)'],
  ['timezone__current_time', 'Local time at the IP'],
  ['flag__flag_Icon', 'Flag emoji'],
  ['flag__flag_unicode', 'Flag Unicode'],
  ['currency__code', 'Currency code'],
  ['currency__symbol', 'Currency symbol'],
  ['currency__name', 'Currency name'],
  ['currency__name_plural', 'Currency name (plural)'],
  ['connection__asn_number', 'ASN number', 'number'],
  ['connection__asn_org', 'ASN organization'],
  ['connection__isp', 'ISP'],
  ['connection__org', 'Organization'],
  ['connection__domain', 'Domain (can be empty)'],
  ['connection__connection_type', 'Connection type (Cable/DSL, Cellular, Corporate or Satellite; can be empty)'],
  ['security__isVpn', 'VPN detected (basic signal)', 'boolean'],
  ['security__isTor', 'Tor exit node detected (basic signal)', 'boolean'],
  ['security__isThreat', 'Threat level: low, medium or high (basic signal)'],
];

/**
 * @param {string} keyPrefix  '' for a single record, 'results[]' for the bulk line items
 * @param {string} labelPrefix  text put in front of every label ('' or 'Result: ')
 */
const recordOutputFields = (keyPrefix, labelPrefix) =>
  FIELDS.map(([path, label, type]) => {
    const field = { key: `${keyPrefix}${path}`, label: `${labelPrefix}${label}` };
    if (type) field.type = type;
    return field;
  });

module.exports = { sampleRecord, recordOutputFields, FIELDS };
