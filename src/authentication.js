'use strict';

const { callApi } = require('./lib/ipwho');

// The connection test is one real lookup (it counts as 1 lookup against the daily quota).
// 8.8.8.8 is a public address the API answers for on every plan.
const test = async (z) => {
  const { status, body } = await callApi(z, '/ip/8.8.8.8');
  if (status !== 200 || !body || body.success === false) {
    throw new z.errors.Error(
      `IPWho.org could not confirm your API key (HTTP ${status}). Check the key and try again.`,
      'AuthTestFailed',
      status
    );
  }
  return { ok: true };
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API key',
      type: 'password',
      required: true,
      helpText:
        'Your IPWho.org API key. Get a free one (2,000 lookups a day, no credit card) at https://www.ipwho.org/free-plan, or find your key in your IPWho.org dashboard. Zapier sends it in a request header, never in the URL.',
    },
  ],
  test,
  // A fixed label: nothing from the key goes into the connection name (Zapier check D003).
  // Zapier's check D003 also suggests a variable in the label; it is a warning, not a block.
  connectionLabel: 'IPWho.org API key',
};
