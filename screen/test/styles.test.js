import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolStart, readTemplates, mergeTemplates, emptyTemplates } from '../web/js/templates.js';
import { TOOLS } from '../web/js/tools.js';

const red = { color: '#ff0000', width: 3, style: 'dashed' };

test('a tool\'s default style is what its new drawings start from, unless a template is picked', () => {
  const t = emptyTemplates();
  assert.deepEqual(toolStart(t, 'trend'), TOOLS.trend.defaults, 'nothing saved: the original style');
  t.styles.trend = { ...TOOLS.trend.defaults, line: red };
  assert.deepEqual(toolStart(t, 'trend').line, red, 'the saved default style');
  t.tools.trend = { Thin: { ...TOOLS.trend.defaults, line: { color: '#00ff00', width: 1, style: 'solid' } } };
  t.defaults.tools.trend = 'Thin';
  assert.equal(toolStart(t, 'trend').line.color, '#00ff00', 'a template picked for the tool wins');
  toolStart(t, 'trend').line.color = '#000000';
  assert.equal(t.tools.trend.Thin.line.color, '#00ff00', 'a new drawing gets a copy');
});

test('default styles are saved with the templates, checked when read, and come with an import', () => {
  const { templates } = readTemplates({ format: 'innachart-templates', chart: {}, tools: {}, defaults: { tools: {} },
    styles: { trend: { line: { color: '#123456' } }, nosuchtool: { a: 1 }, hline: 'bad' } });
  assert.equal(templates.styles.trend.line.color, '#123456');
  assert.equal(templates.styles.trend.line.width, TOOLS.trend.defaults.line.width, 'what the file leaves out: the original');
  assert.deepEqual(Object.keys(templates.styles), ['trend'], 'unknown tools and bad entries are left out');
  const mine = emptyTemplates();
  mine.styles.trend = { ...TOOLS.trend.defaults, line: red };
  mine.styles.rect = { ...TOOLS.rect.defaults };
  const merged = mergeTemplates(mine, templates);
  assert.equal(merged.styles.trend.line.color, '#123456', 'the imported one wins');
  assert.ok(merged.styles.rect, 'mine that the import does not have stays');
  assert.deepEqual(readTemplates({ format: 'innachart-templates' }).templates.styles, {}, 'an older file without them');
});
