/* Tiny test runner. Loads the game scripts into one sandbox and runs tests/*.test.js */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const context = {
  console: console,
  Math: Math,
  Date: Date,
  JSON: JSON,
  Map: Map,
  Set: Set,
  Number: Number,
  String: String,
  Array: Array,
  Object: Object,
  Error: Error,
  isFinite: isFinite,
  Buffer: Buffer,
  parseInt: parseInt,
  encodeURIComponent: encodeURIComponent,
  decodeURIComponent: decodeURIComponent
};
context.globalThis = context;
context.window = context;
vm.createContext(context);

const libs = [
  'js/format.js',
  'js/registry/icons.js',
  'js/registry/boards.js',
  'js/registry/local.js',
  'js/registry/global.js',
  'js/registry/prestige.js',
  'js/registry/achievements.js',
  'js/registry/lore.js',
  'js/balance.js',
  'js/lore.js',
  'js/engine.js',
  'js/storage.js'
];
for (const file of libs) {
  const code = fs.readFileSync(path.join(root, file), 'utf8');
  vm.runInContext(code, context, { filename: file });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

context.mulberry32 = mulberry32;
context.assert = function (cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
};
context.assertEqual = function (actual, expected, msg) {
  if (actual !== expected) {
    throw new Error((msg ? msg + ': ' : '') + 'expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
  }
};
context.assertClose = function (actual, expected, eps, msg) {
  if (Math.abs(actual - expected) > (eps || 1e-6)) {
    throw new Error((msg ? msg + ': ' : '') + 'expected ' + expected + ' got ' + actual);
  }
};

const tests = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0;
for (const file of tests) {
  try {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context, { filename: file });
    console.log('ok  ' + file);
  } catch (err) {
    failed += 1;
    console.error('FAIL ' + file);
    console.error(err && err.stack ? err.stack : err);
  }
}
if (failed) {
  console.error(failed + ' test file(s) failed');
  process.exit(1);
}
console.log('all tests passed');
