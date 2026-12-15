'use strict';

const { callApi, isIpAddress, clip, toRecord } = require('../lib/ipwho');
const { sampleRecord, recordOutputFields } = require('../lib/fields');

const perform = async (z, bundle) => {
  const ip = String(bundle.inputData.ip || '').trim();
  if (!ip) {
    throw new z.errors.Error('Enter an IP address to look up.', 'InvalidInput', 400);
  }
  if (!isIpAddress(ip)) {
    throw new z.errors.Error(
      `"${clip(ip)}" is not a valid IPv4 or IPv6 address. Use a plain address such as 8.8.8.8, without a port or a /mask.`,
      'InvalidInput',
      400
    );
  }

  const { status, body } = await callApi(z, `/ip/${encodeURIComponent(ip)}`);

  // A valid address the API has no data for (for example a private or reserved range):
  // return nothing, so Zapier can stop or carry on as the Zap is set up.
  if (status === 404) return [];
  if (status !== 200 || !body || body.success === false || !body.data) {
    const detail = body && (body.error || body.message);
    throw new z.errors.Error(
      `IPWho.org could not look up ${clip(ip)} (HTTP ${status}${detail ? `: ${clip(detail)}` : ''}).`,
      'LookupFailed',
      status
    );
  }
  return [toRecord(body.data)];
};

module.exports = {
  key: 'find_ip_location',
  noun: 'IP address',
  display: {
    label: 'Find IP Address Details',
    description:
      'Looks up one IPv4 or IPv6 address with IPWho.org: location, timezone, currency, network (ASN, ISP) and basic VPN, Tor and threat signals.',
  },
  operation: {
    inputFields: [
      {
        key: 'ip',
        label: 'IP address',
        type: 'string',
        required: true,
        helpText:
          'The IPv4 or IPv6 address to look up, for example `8.8.8.8`. Each lookup counts against your IPWho.org daily quota.',
      },
    ],
    perform,
    sample: sampleRecord,
    outputFields: recordOutputFields('', ''),
  },
};
