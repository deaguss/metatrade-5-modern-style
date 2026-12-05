import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultText, levelText } from '../web/js/ticketcore.js';

// With the money hidden, a trade's result and its stop and target show as pips (and R, the result
// over what the stop would lose), never as an amount.

test('an open buy in profit: pips from its entry, and R when it has a stop', () => {
  const tr = { side: 1, open: 2000, profit: 50, slMoney: -100 };
  assert.equal(resultText(tr, 2005, 0.1), '+50 pips · +0.50R');
});

test('an open sell without a stop: pips only', () => {
  const tr = { side: -1, open: 2000, profit: 30, slMoney: NaN };
  assert.equal(resultText(tr, 1990, 0.1), '+100 pips');
});

test('a trade at a loss reads minus', () => {
  const tr = { side: 1, open: 1.1, profit: -12.5, slMoney: -50 };
  assert.equal(resultText(tr, 1.09975, 0.0001), '-2.5 pips · -0.25R');
});

test('no price or pip size yet: a dash, not a number', () => {
  assert.equal(resultText({ side: 1, open: 2000, profit: 0, slMoney: NaN }, NaN, 0.1), '-');
});

test('a stop and a target as pips from the entry: the stop minus, the target plus', () => {
  const buy = { side: 1, open: 2000 };
  assert.equal(levelText(buy, 1997, 0.1), '-30 pips');
  assert.equal(levelText(buy, 2006, 0.1), '+60 pips');
  const sell = { side: -1, open: 2000 };
  assert.equal(levelText(sell, 2003, 0.1), '-30 pips');
  assert.equal(levelText(sell, 2001.5, 0.1), '-15 pips', 'a stop on the losing side, whatever its distance');
});

test('a result that rounds to nothing has no sign', () => {
  const tr = { side: 1, open: 2000, profit: -0.2, slMoney: -100 };
  assert.equal(resultText(tr, 1999.998, 0.1), '0 pips · 0.00R');
});
