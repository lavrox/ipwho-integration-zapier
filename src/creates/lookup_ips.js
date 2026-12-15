'use strict';

const {
  MAX_BULK_IPS,
  callApi,
  isIpAddress,
  clip,
  parseIpList,
  toRecord,
} = require('../lib/ipwho');
const { sampleRecord, recordOutputFields } = require('../lib/fields');

const perform = async (z, bundle) => {
  const ips = parseIpList(bundle.inputData.ips);
  if (ips.length === 0) {
    throw new z.errors.Error('Provide at least one IP address.', 'InvalidInput', 400);
  }
  if (ips.length > MAX_BULK_IPS) {
    throw new z.errors.Error(
      `Too many IP addresses: ${ips.length}. This step accepts up to ${MAX_BULK_IPS} per run; split the list into batches.`,
      'InvalidInput',
      400
    );
  }
  const bad = ips.filter((ip) => !isIpAddress(ip));
  if (bad.length) {
    const shown = bad.slice(0, 5).map((ip) => `"${clip(ip)}"`).join(', ');
    throw new z.errors.Error(
      `These are not valid IPv4 or IPv6 addresses: ${shown}${bad.length > 5 ? ` (and ${bad.length - 5} more)` : ''}. Nothing was looked up.`,
      'InvalidInput',
      400
    );
  }

  const { status, body } = await callApi(
    z,
    `/bulk/${ips.map(encodeURIComponent).join(',')}`
  );
  const rows = body && body.data && body.data.responseArray;
  if (status !== 200 || !Array.isArray(rows)) {
    const detail = body && (body.error || body.message);
    throw new z.errors.Error(
      `IPWho.org could not run the bulk lookup (HTTP ${status}${detail ? `: ${clip(detail)}` : ''}).`,
      'LookupFailed',
      status
    );
  }

  // The API answers 200 even when single addresses in the list fail; those rows carry
  // success: false and a message. Keep them apart so a Zap can still use the good ones.
  const results = [];
  const failures = [];
  for (const row of rows) {
    if (row && row.success === false) {
      failures.push({ ip: row.ip || '', message: row.message || 'Lookup failed' });
    } else if (row) {
      results.push(toRecord(row));
    }
  }
  return { total: ips.length, found: results.length, failed: failures.length, results, failures };
};

module.exports = {
  key: 'lookup_ips',
  noun: 'IP lookup',
  display: {
    label: 'Look Up Multiple IP Addresses',
    description:
      'Looks up up to 100 IPv4 or IPv6 addresses at once with IPWho.org and returns one result per address.',
  },
  operation: {
    inputFields: [
      {
        key: 'ips',
        label: 'IP addresses',
        type: 'string',
        list: true,
        required: true,
        helpText: `Up to ${MAX_BULK_IPS} IPv4 or IPv6 addresses. Add one per item, or map a list from an earlier step. A single item holding several addresses separated by commas or new lines also works. Repeats are removed. Each address counts as one lookup against your IPWho.org daily quota.`,
      },
    ],
    perform,
    sample: {
      total: 2,
      found: 2,
      failed: 0,
      results: [sampleRecord, { ...sampleRecord, ip: '1.1.1.1' }],
      failures: [],
    },
    outputFields: [
      { key: 'total', label: 'Addresses looked up', type: 'integer' },
      { key: 'found', label: 'Addresses with a result', type: 'integer' },
      { key: 'failed', label: 'Addresses that failed', type: 'integer' },
      ...recordOutputFields('results[]', 'Result: '),
      { key: 'failures[]ip', label: 'Failed: IP address' },
      { key: 'failures[]message', label: 'Failed: reason' },
    ],
  },
};
