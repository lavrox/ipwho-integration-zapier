'use strict';

const { version } = require('./package.json');
const authentication = require('./src/authentication');
const findIpLocation = require('./src/searches/find_ip_location');
const lookupIps = require('./src/creates/lookup_ips');

// Send the API key in a header, never in the URL, and identify this app. (The IPWho.org API
// refuses some default library user agents, for example Python-urllib, with a 403.)
const addAuthAndAgent = (request, z, bundle) => {
  const apiKey = bundle.authData && bundle.authData.apiKey;
  request.headers = request.headers || {};
  if (apiKey) request.headers['X-API-Key'] = apiKey;
  request.headers['User-Agent'] =
    `IPWho.org-Zapier/${version} (+https://github.com/lavrox/ipwho-integration-zapier)`;
  request.headers.Accept = 'application/json';
  return request;
};

module.exports = {
  version,
  platformVersion: require('zapier-platform-core').version,
  authentication,
  // Send input exactly as the user entered it; the app trims and validates it itself.
  flags: { cleanInputData: false },
  beforeRequest: [addAuthAndAgent],
  searches: {
    [findIpLocation.key]: findIpLocation,
  },
  creates: {
    [lookupIps.key]: lookupIps,
  },
};
