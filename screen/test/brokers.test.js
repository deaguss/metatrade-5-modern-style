import { test } from 'node:test';
import assert from 'node:assert/strict';
import { symbolCore, matchSymbol, followItems, readWatchlist, brokerKey, searchWords } from '../web/js/brokers.js';

test('brokers\' names for one market share a core', () => {
  for (const n of ['XAUUSD', 'XAUUSDm', 'XAUUSD.r', 'XAUUSD-ECN', 'xauusd_i', '#XAUUSD', 'XAUUSD+', 'XAUUSDpro', 'XAUUSDPRO', 'GOLD', 'Gold', 'GOLD.cash']) {
    assert.equal(symbolCore(n), 'XAUUSD', n);
  }
  assert.equal(symbolCore('US30Cash'), 'US30');
  assert.equal(symbolCore('DJ30'), 'US30');
  assert.equal(symbolCore('USTEC'), 'US100');
  assert.equal(symbolCore('EURUSDc'), 'EURUSD');
  assert.notEqual(symbolCore('XAUEUR'), symbolCore('XAUUSD'));
  assert.notEqual(symbolCore('EURUSD'), symbolCore('EURGBP'));
});

test('the same name wins, then one with the same core, Market Watch and the shortest first', () => {
  const c = [{ name: 'XAUUSDm', mw: false }, { name: 'XAUUSD.raw', mw: true }, { name: 'XAUUSD', mw: false }, { name: 'EURUSDm', mw: true }];
  assert.equal(matchSymbol('XAUUSD', c), 'XAUUSD');
  assert.equal(matchSymbol('GOLD', c), 'XAUUSD.raw');
  assert.equal(matchSymbol('EURUSD.r', c), 'EURUSDm');
  assert.equal(matchSymbol('GBPUSD', c), null);
});

test('a watchlist moves onto the new names; names without one are left out, sections stay', () => {
  const items = [
    { type: 'section', name: 'Metals', closed: false },
    { type: 'symbol', name: 'XAUUSD' },
    { type: 'symbol', name: 'XAGUSD' },
    { type: 'section', name: 'FX', closed: true },
    { type: 'symbol', name: 'EURUSD' },
    { type: 'symbol', name: 'EURUSD.r' },
  ];
  const map = new Map([['XAUUSD', 'GOLD'], ['EURUSD', 'EURUSDm'], ['EURUSD.r', 'EURUSDm']]);
  assert.deepEqual(followItems(items, map), {
    items: [
      { type: 'section', name: 'Metals', closed: false },
      { type: 'symbol', name: 'GOLD' },
      { type: 'section', name: 'FX', closed: true },
      { type: 'symbol', name: 'EURUSDm' },
    ],
    missing: ['XAGUSD'],
  });
});

test('the saved watchlist: a list of its own for each broker, and the first file still reads', () => {
  assert.deepEqual(readWatchlist({ version: 1, items: [{ type: 'symbol', name: 'XAUUSD' }] }),
    { broker: '', items: [{ type: 'symbol', name: 'XAUUSD' }], others: {} });
  const v2 = { version: 2, broker: 'A Ltd', items: [{ type: 'symbol', name: 'GOLD' }],
    others: { 'B Ltd': [{ type: 'symbol', name: 'XAUUSD' }, { type: 'bogus' }], '': 'nonsense' } };
  assert.deepEqual(readWatchlist(v2), { broker: 'A Ltd', items: [{ type: 'symbol', name: 'GOLD' }], others: { 'B Ltd': [{ type: 'symbol', name: 'XAUUSD' }] } });
  assert.equal(readWatchlist(null), null);
});

test('a broker is known by its company, else its server', () => {
  assert.equal(brokerKey({ company: 'A Ltd', server: 'A-Live3' }), 'A Ltd');
  assert.equal(brokerKey({ company: '', server: 'A-Live3' }), 'A-Live3');
  assert.equal(brokerKey(null), '');
});

test('a name not in Market Watch is looked for by its core and its other names', () => {
  assert.deepEqual(searchWords('XAUUSD.r'), ['xauusd', 'gold']);
  assert.deepEqual(searchWords('EURUSDm'), ['eurusd']);
});
