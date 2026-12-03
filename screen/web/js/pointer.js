// What a press on the chart's plot grabs. The chart asks the same when the mouse only moves, so the
// pointer always shows what a press would do.
import { TOOLS } from './tools.js';

const hasArea = (it) => !!TOOLS[it.type].area;

// drawings: the chart's Drawings; layers: the order lines' layers (drawn over the drawings). Returns
// {kind, layer, item}, most particular first:
//   'create'  a drawing tool is picked: the press draws, whatever is under it
//   'handle'  a handle of the selected drawing (it was picked to be reshaped)
//   'chip'    an order's label or button (in layer)
//   'drawing' the drawing on top (item). Over an order's line, a drawing with an area (a long or
//             short position, a rectangle) under the press, so it stays easy to move
//   'line'    an order's line (in layer), where no drawing with an area covers it: a line drawn
//             along it (a horizontal line at the order's stop) leaves it to be grabbed
//   null      nothing: the chart pans
export function pressTarget(drawings, layers, c, x, y) {
  const at = (kind, layer = null, item = null) => ({ kind, layer, item });
  if (drawings.tool || drawings.pending) return at('create');
  if (drawings.hitHandle(c, x, y)) return at('handle', null, drawings.selectedItem);
  for (const L of layers) if (L.hitChip(x, y)) return at('chip', L);
  const it = drawings.hitItem(c, x, y);
  const line = layers.find((L) => L.hitLine(y));
  if (!line) return it ? at('drawing', null, it) : at(null);
  const box = it && hasArea(it) ? it : drawings.hitItem(c, x, y, hasArea);
  return box ? at('drawing', null, box) : at('line', line);
}
