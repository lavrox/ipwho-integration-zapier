'use strict';

/**
 * Repo checks that `npm test` does not cover (run in CI as `npm run check`):
 *  1. No API key shaped strings or keys-in-URL anywhere in tracked text files.
 *  2. The product is always called "IPWho.org" in app text (never bare "IPWho").
 *  3. No fraud-score, risk-score or datacenter claims in app or listing text
 *     (the API's security fields are basic signals, see lavrox-seo-os capability contract).
 *  4. The app uses header authentication only.
 */

const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const tracked = execSync('git ls-files -co --exclude-standard', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((f) => !/\.(png|ico|svg)$/.test(f) && f !== 'package-lock.json');

const problems = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);

// Text people read in Zapier: the app source and the listing copy.
const appText = (f) => /^(src|index\.js|docs\/LISTING|listing\/)/.test(f) && !f.endsWith('.png');

for (const file of tracked) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');

  if (file !== 'scripts/check.js' && /\bsk\.[A-Za-z0-9_-]{16,}/.test(text)) fail(file, 'looks like an API key');
  if (/[?&]apiKey=/i.test(text) && !/^(README\.md|docs\/|test\/|scripts\/)/.test(file)) {
    fail(file, 'puts apiKey in a URL (use the X-API-Key header)');
  }
  if (file.startsWith('src/') && /apiKey=|params:\s*{[^}]*apiKey/.test(text)) fail(file, 'sends the key as a query parameter');

  if (appText(file) || file === 'README.md' || file.startsWith('docs/')) {
    // "IPWho" not followed by ".org", and not inside a lowercase repo/package name.
    const bare = text.match(/IPWho(?!\.org)/g);
    if (bare) fail(file, `${bare.length} use(s) of bare "IPWho" (write "IPWho.org")`);
  }
  if (appText(file)) {
    const claim = text.match(/fraud[ -]?(scor|detect|prevent)|risk[ -]?scor|datacenter|data center|hosting detection/gi);
    if (claim) fail(file, `forbidden claim wording: ${[...new Set(claim.map((c) => c.toLowerCase()))].join(', ')}`);
  }
}

const index = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
if (!/X-API-Key/.test(index)) fail('index.js', 'must send the key in the X-API-Key header');

if (problems.length) {
  console.error(`check failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check ok (${tracked.length} files)`);
