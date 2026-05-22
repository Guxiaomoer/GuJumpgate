const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const source = fs.readFileSync('background/steps/create-plus-checkout.js', 'utf8');

test('plus checkout create broadcasts generated payment link through sidepanel data update channel', () => {
  assert.doesNotMatch(source, /type:\s*['"]DATA_UPDATE['"]/);
  assert.match(source, /broadcastDataUpdate\(\{\s*plusCheckoutUrl:\s*targetCheckoutUrl/s);
});
