const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');

test('charge la version courante du script malgré le cache du navigateur', () => {
  const hash = crypto.createHash('sha256').update(fs.readFileSync('app.js')).digest('hex').slice(0, 12);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('src="app.js?v=' + hash + '"'));
});
