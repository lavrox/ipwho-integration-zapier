'use strict';

/**
 * Shared helpers for the IPWho.org Zapier app.
 *
 * Contract: lavrox/lavrox-ipwho-website public/openapi.yaml and https://www.ipwho.org/docs.
 * The API key is ALWAYS sent in the X-API-Key header (see the beforeRequest middleware in
 * index.js), never in the URL, and is never put in an error message.
 */

const API_BASE = 'https://api.ipwho.org';

/** Max IPs per bulk step. A safety cap chosen by this app (the same one the IPWho.org MCP server uses), not an API limit. */
const MAX_BULK_IPS = 100;

const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** True for a syntactically valid IPv4 or IPv6 address (no ports, no CIDR, no zone IDs). */
const isIpAddress = (value) => {
  if (typeof value !== 'string') return false;
  if (IPV4.test(value)) return true;
  if (!value.includes(':') || !/^[0-9A-Fa-f:.]+$/.test(value)) return false;
  try {
    // The WHATWG URL parser validates IPv6 literals.
    new URL(`http://[${value}]/`);
    return true;
  } catch (err) {
    return false;
  }
};

/** Shorten user- or API-supplied text before it goes into an error message. */
const clip = (s) => {
  const str = String(s);
  return str.length > 60 ? `${str.slice(0, 57)}...` : str;
};

/**
 * Turn whatever the Zap passes for the IP list into a clean array.
 * Accepts an array (one IP per item), a string, or an array whose items hold several
 * IPs separated by commas, spaces or new lines. Blank entries are dropped and repeats
 * are removed (each IP counts as one lookup against the daily quota).
 */
const parseIpList = (input) => {
  const items = Array.isArray(input) ? input : [input];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (item === undefined || item === null) continue;
    for (const part of String(item).split(/[\s,;]+/)) {
      const ip = part.trim();
      if (!ip) continue;
      const key = ip.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(ip);
    }
  }
  return out;
};

/**
 * One looked-up address as Zapier gets it: the API's own `data` object with the real
 * wire keys (postal_Code, flag_Icon, asn_number, ...). `userAgent` is left out: it
 * describes the machine that made the request (Zapier's server), not the IP address
 * that was looked up.
 */
const toRecord = (data) => {
  const record = { ...data };
  delete record.userAgent;
  delete record.success;
  return record;
};

const throttled = (z, suffix = '', delay) =>
  new z.errors.ThrottledError(
    `Your IPWho.org plan's rate limit or daily quota was reached${suffix}. Zapier will retry the step; if it keeps failing, wait for the quota to reset or upgrade your plan.`,
    delay || 60
  );

/**
 * Call the IPWho.org API and return { status, body }. Throws a readable error for
 * authentication, rate-limit and server problems. 404 (reserved or invalid address)
 * and other 4xx are returned to the caller, which decides what they mean.
 */
const callApi = async (z, path) => {
  let response;
  try {
    response = await z.request({
      url: `${API_BASE}${path}`,
      method: 'GET',
      skipThrowForStatus: true,
    });
  } catch (err) {
    // Zapier turns HTTP 429 into a ThrottledError itself, before our status checks run.
    // Keep its retry behaviour but say what it means for IPWho.org.
    if (err && err.name === 'ThrottledError') throw throttled(z, '', err.delay);
    throw err;
  }
  const status = response.status;
  let body = response.data;
  if (body === undefined || body === null || typeof body === 'string') {
    try {
      body = JSON.parse(response.content);
    } catch (err) {
      body = undefined;
    }
  }
  const detail = body && (body.error || body.message);
  const suffix = detail ? ` (${clip(detail)})` : '';

  if (status === 401) {
    const message = `IPWho.org rejected your API key${suffix}. Check the key in your IPWho.org dashboard, then connect IPWho.org in Zapier again with it.`;
    // Only a key the API says is invalid marks the connection as expired. Any other 401
    // (for example a missing key, or a problem on the API side) is an ordinary error, so one
    // API incident does not flag every user's connection.
    if (body && body.error === 'invalid_api_key') throw new z.errors.ExpiredAuthError(message);
    throw new z.errors.Error(message, 'Unauthorized', 401);
  }
  if (status === 403) {
    throw new z.errors.Error(
      `IPWho.org refused the request (HTTP 403${suffix}). Check that your API key is active and that your plan allows this lookup.`,
      'Forbidden',
      403
    );
  }
  if (status === 429) throw throttled(z, suffix);
  if (status >= 500) {
    throw new z.errors.Error(
      `The IPWho.org API returned a server error (HTTP ${status})${suffix}. Try again shortly.`,
      'ServerError',
      status
    );
  }
  return { status, body };
};

module.exports = {
  API_BASE,
  MAX_BULK_IPS,
  isIpAddress,
  clip,
  parseIpList,
  toRecord,
  callApi,
};
