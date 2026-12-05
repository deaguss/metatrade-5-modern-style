# InnaChart

![InnaChart](images/innachart-logo.svg)

A roomy, modern chart that sits on MetaTrader 5's chart area, with MetaTrader 5's own candles and
free drawing tools. MetaTrader 5 keeps running underneath: its menus, Market Watch and Toolbox stay
where they are.

![InnaChart on MetaTrader 5](images/innachart.png)

## How it works

- **InnaChart** is a small *service* inside MetaTrader 5. It sends the terminal's bars and prices
  (the same bars as MetaTrader 5's charts, in the broker's server time) to InnaChart.exe.
- **InnaChart.exe** runs in the taskbar corner, by the clock. When MetaTrader 5 opens, it opens the
  screen on MetaTrader 5's chart area; the screen moves, resizes, minimises and closes with it. Or,
  if you prefer, as a window of its own that you place anywhere (it still opens and closes with
  MetaTrader 5).
- Everything stays on your PC. The screen talks to MetaTrader 5 on the same PC only.
- Its **order ticket** goes through the ActionInna EA on a chart in MetaTrader 5: the EA works out
  every number and sends nothing until you press Confirm (see [Trading](#trading)).

## Set up (once)

1. Run `install.bat` (see the [README](../README.md#install-about-5-minutes-no-coding)). It asks
   whether InnaChart should start with Windows: answer **Y**, so it is there whenever
   MetaTrader 5 opens.
2. In MetaTrader 5's **Navigator** (`Ctrl+N`), right-click **Services** and choose **Refresh**. Then
   right-click **Services** again, choose **Add Service**, pick **InnaChart** and press **OK**.

From then on, opening MetaTrader 5 is enough: the service starts with it, and the screen appears.

3. To trade from InnaChart, keep the ActionInna EA on one chart in MetaTrader 5 (its input **Serve
   InnaChart's order ticket** is on by default). One chart is enough for every symbol.

## Using it

| What | How |
|---|---|
| Change the symbol | Click the symbol at the top left, or simply start typing on the chart |
| Change the timeframe | The buttons at the top, the arrow next to them for all of them, or type a number on the chart (`15`, `60`, `240`) and press Enter. A chart you were on a moment ago shows again at once |
| Indicators | The **Indicators** button at the top, or `/` on the chart. See [Indicators](#indicators) |
| Move the chart | Drag it. Dragging up or down moves the prices too (auto scale turns off) |
| Zoom | Mouse wheel, or drag the time scale at the bottom |
| Stretch the prices | Drag the price scale; double-click it for auto scale again (or the **A** button) |
| Go back to the newest bar | The button at the bottom right, or double-click the time scale |
| Watchlist | The list icon at the top right. It starts with MetaTrader 5's Market Watch and is then your own: **+** adds a symbol, the **x** on a row (or Delete, or a right-click) removes it, drag a row to move it, the **...** menu adds sections. Click a column's title to sort by it. Click a row, or use the arrow keys, to open its chart. Drag the panel's left edge to make it wider or narrower. It follows a change of broker: see [Another broker](#another-broker) |
| Orders | Under the watchlist: your open positions and pending orders. See [The orders panel](#the-orders-panel) |
| Hide the money | The eye on the ticket's top bar, or **Hide the money** in the chart's right-click menu. See [Hiding the money](#hiding-the-money) |
| Hide the screen (MetaTrader 5's charts show) | The **MT5** button at the top right; `Ctrl+Alt+M` or the tray icon shows it again |
| A window of its own (to move it to another monitor, or maximise it) | The window button next to **MT5**, or the tray menu's **Separate window**. The same button glues it onto MetaTrader 5 again. The choice is remembered |
| Hide MetaTrader 5 (it keeps running) | The tray menu's **Hide MetaTrader 5**: its window and taskbar button go, while its prices, the ActionInna EA and the InnaChart service keep running, and InnaChart becomes a window of its own. **Show MetaTrader 5** in the same menu brings it back, and so does quitting InnaChart. The choice is remembered |
| Clear the chart | The eraser at the top: the drawings on this chart, or on every chart on the screen. `Ctrl+Z` brings them back |
| Several charts at once | The layout button next to the chart type: one chart, two side by side, two one over the other, three (a big one and two beside it) or four (two by two). See [Several charts](#several-charts) |

### Several charts

Split the screen with the layout button next to the chart type at the top. Each chart has its own
symbol and timeframe; a chart added to the split shows the symbol of the one you work on, on the
next timeframe up (M15, then H1, H4, D1...), so a top-down look takes one click.

![Four charts of XAUUSD, H1 to W1, with the same drawings and the open trade on each](images/innachart-split.png)

- Right-click a symbol in the watchlist to open it on one of the charts on the screen, or in a new
  chart beside them (**Split view** in its menu).
- Click a chart to work on it: it gets a blue edge, and the symbol and timeframe buttons, the
  watchlist, the order ticket and the drawing tools work on it.
- Two charts of one symbol show the same drawings: a line drawn on the H1 shows on the D1 too.
- Every chart shows the open trades of its symbol; the ticket's preview shows on the charts of the
  ticket's symbol.
- A smaller split keeps the other charts' symbols and timeframes: they come back when you split it
  again. The layout is remembered.

### Indicators

The **Indicators** button at the top (or `/` on the chart) lists them by kind, with a search. A click
adds one to the active chart; the list stays open to add more, and Esc closes it.

| Kind | Indicators |
|---|---|
| Moving averages | Simple (SMA), exponential (EMA), weighted (WMA), smoothed (SMMA) |
| Bands and channels | Bollinger Bands, Keltner Channels, Donchian Channels, VWAP |
| Trend | Supertrend, Parabolic SAR, Ichimoku Cloud, ADX and DMI |
| Oscillators | RSI, MACD, Stochastic, Stochastic RSI, CCI, Williams %R, Momentum, ATR |
| Volume | Volume, On Balance Volume (OBV) |

- Those on the price draw over the bars. The others get a pane under the chart, on the same time
  scale and with its own scale; drag the line above a pane to make it taller or shorter.
- The legend (top left, or the top of a pane) shows each one's values at the bar under the mouse.
  With the mouse on its name: hide it (the eye), its settings (the gear) or remove it (x). Its
  settings are its inputs (lengths, the price it uses) and each line's colour, width and whether it
  shows; double-click the name, the line or the pane to open them.
- Right-click an indicator's name, its line or its pane for more: move a pane up or down, give it
  its usual height again, add another.
- Each chart keeps its own indicators, and they are remembered with the layout.

### Drawing

The tools are in a bar that floats over the chart: drag it by its dotted grip to put it anywhere (it
stays there), or press its last button to dock it on the left instead. They are lines (trend line,
ray, extended line, horizontal line and ray, vertical line, parallel channel), Fibonacci retracement,
shapes (rectangle, rotated rectangle, triangle, path, arrow), text, long and short positions, and
price and date ranges. The small arrow on a tool shows the others in its group.

- Click where the drawing starts and click where it ends, or press, drag and let go.
- A path takes one click per point; double-click or press Enter to end it.
- Click a drawing to select it. Drag it to move it, drag a round handle to reshape it. A drawing that
  covers an area over an order's line (a long position on your entry, a rectangle, a price range) is
  moved, not the order. Elsewhere the order's line is dragged, even with a line drawn along it, and an
  order's labels and buttons always come first. The pointer shows which one a press would take.
- The **floating toolbar** above a selected drawing changes its colours, line width and style, holds
  its templates and settings, locks it and removes it. Drag it by its dots to put it elsewhere.
- Right-click a drawing for more: clone, copy, bring to front, send to back, save as a template.
- After the tools: the **magnet** (points snap to the open, high, low or close), **keep drawing**
  with the same tool, **lock** and **hide** every drawing, and **remove** every drawing.

Drawings are kept per symbol and show on every timeframe. Undo and redo with `Ctrl+Z` and `Ctrl+Y`.

### Long and short positions

The **Long position** and **Short position** buttons sit side by side on the drawing toolbar. Click
one, then click where the entry is. The green zone is the target, the red zone the stop. Drag the handles on
the left to move the entry, the target or the stop, and the one on the right to change the width.

The box shows the distance, the % and the pips to the target and the stop, the money at each, the
risk : reward, and the **lots**: worked out from the risk (a % of the account size, or an amount of
money) with the symbol's own contract specification from MetaTrader 5, rounded down to the broker's
lot step. Open the settings (the gear on the floating toolbar) for the account size, the risk, the
prices, the colours and which numbers to show. **Use the account's equity** measures the risk on
your MetaTrader 5 account instead of a fixed size.

**How the trade went.** Put a position on a bar in the past and it plays the bars after it: from the
first bar that reached the entry, a dotted line runs to the price now (the trade is still open) or to
the bar where the target or the stop was reached (it ended there), and the part travelled is shaded
again in green or red. A bar that reached both counts as the stop; the entry bar's own high and low
do not count (an entry on a close comes after them). The box's right edge is where the trade stops
being played: the line ends there, at that bar's close, when neither level was reached before.
**Open P&L** shows a trade still running, **Closed P&L** one that ended; a position whose entry the
price never reached shows none.

### Templates

- **Right-click a tool** (or click its small arrow), then **Templates**: pick one, for example a long
  position's "150 150". From then on a click on that tool draws with it, until you pick another
  (or **No template**); the tool's tooltip says which one it uses.
- **Save the selected one as a template** is in the same menu while a drawing of that tool is
  selected. A template you save becomes the one its tool draws with.
- **Default style...** in the same menu sets what a tool's new drawings start from when no template is
  picked (for a position, its stop and target distances too: 0 takes them from the prices on the
  screen). **Use as the default style** in a drawing's menu takes them from that drawing, and
  **Back to the original** in the dialog undoes it.
- **Right-click a drawing**, then **Templates**, to apply one to that drawing.
- A **drawing template** keeps a drawing's settings: open the template menu on the floating toolbar
  and choose **Save as a template**. A position template also keeps the distances of its stop and
  target, so applying it puts them at the same distance from the entry.
- A **chart template** keeps the chart's look: **Chart settings** (the gear at the top right) >
  **Template** > **Save as a template**.
- **Import templates** and **Export templates** (in the same menu, or right-click the chart) read and
  write all templates as one file, to move them to another PC or keep a copy.

### Chart settings

The gear at the top right: the candles' colours (body, borders, wick), the chart type (candles,
hollow candles, bars, line, area), what the top-left line shows, the scales' text and size, the last
price line and the countdown to the bar's close, bid and ask lines, the margins, the background (a
colour or a gradient), the grid, the crosshair and a watermark.

### Network and speed

The indicator at the top right shows, in milliseconds, MetaTrader 5's ping to your broker's server
and the round trip from the screen to MetaTrader 5 and back. Its dot is green, amber or red. Click it
for more: the round trip to InnaChart.exe, the time from a tick's arrival to its frame on screen,
how long one frame takes to draw, the age of the last tick, and the ticks a second.

### Another broker

Brokers name the same market differently: XAUUSD, XAUUSDm, XAUUSD.r or GOLD. When MetaTrader 5 logs
in to another broker's account (or InnaChart opens with another broker's MetaTrader 5), the watchlist
takes that broker's name for each of your symbols, looked for in its Market Watch and then among all
its symbols, and keeps your sections and order. A symbol the broker does not have is left out, and a
message names it. Each broker keeps its own watchlist: going back to the first broker brings its list
back as you left it. The charts follow too, each symbol's drawings copied to its new name (unless that
name has drawings of its own). Following a login inside a running MetaTrader 5 needs the InnaChart
service from this version (run `install.bat` again).

## Trading

The **Trade** button at the top right shows the order ticket, a small window over the chart. Drag it
by its top bar to put it anywhere; double-click the top bar (or press its dock button) to put it at
the right edge. While you are not trading it folds to one row: SELL, your risk and lots, and BUY.
The **+** keeps it open.

1. **Pick the risk**: 1%, 1.5% or 2% (the EA's presets), or type your own in the box after them. The
   button inside that box switches it between %, lots and money. Under **Risk**, **of equity** says what the % counts
   from: press it to count from the balance instead (the ticket remembers your choice; until then
   it follows the EA's setting).
2. **Set the stop loss** in pips or as a price (**-** and **+** in the box move it by 5 pips; the
   button after the box changes the unit; **Last** brings back the one used before on the symbol,
   press again for older ones).
3. **Set the take profit**: R (2 is twice the stop), pips or a price.
4. Press **SELL** or **BUY** (the big buttons with the prices; the spread is between them).
   MetaTrader 5 works out the order and the lines appear on the chart: the entry, the stop loss and
   the take profit, with the money and pips at each. The ticket shows the lots, the risk, the reward,
   the risk : reward with the stop and target in pips, the pip value and the margin.
   Drag the lines to move them; the numbers follow.
5. Press **Confirm** (it says what it sends, for example "Confirm BUY 0.20 lots"). It works only on a
   fresh preview (a few seconds old at most); MetaTrader 5 checks everything again with the newest
   price before it sends. The **x** beside it, or `Esc`, closes the preview without sending anything.

**Pending orders.** Press **Limit / Stop** and set the entry, or drag the entry line. The order type
follows from where the entry is (a buy below the price is a Buy Limit, above it a Buy Stop).

**Open trades** of the chart's symbol show as dashed lines with their type, lots and profit, and the
money you lose at the stop loss and make at the take profit, over a faint red zone (entry to stop
loss) and a faint green one (entry to take profit), like a long or short position drawing. A
**pending order** shows its entry line and price; its label, stop loss and take profit show while
the mouse is on its line (a click on its label keeps them):

- drag a stop loss or take profit line (or a pending order's entry) to change it: a card shows the
  new levels and the money at each, from MetaTrader 5, and changes nothing until **Confirm change**;
- the **x** on a position closes it, all of it or the lots you type, after **Confirm close**; the **x**
  on a pending order removes it after you say yes.

**The order sound.** An order executed (a market order filled, or a pending order triggered) plays a
short chime and says "Order filled", wherever it was sent from: this ticket, the EA's panel or
MetaTrader 5. The speaker on the ticket's top bar turns it off and on; right-click it for the chime
only, the words only, or both. The words come from the voices of Windows: nothing is downloaded.

**Your own order sound.** Right-click the speaker, then **Your own sound file...**, and pick a short
sound on your PC (MP3, WAV, OGG or M4A, or a short MP4: its sound; 3 MB at most, the first 6 seconds
play). It is made a little cleaner as it is loaded: the silence before and after cut off, hum and
hiss filtered out, the noise between the sounds turned down, the level evened out, a soft start and
end. It plays on every fill from then on; **Remove your sound** in the same menu goes back to the
chime. The file is kept with the screen's saved files (`%APPDATA%\InnaChart\order-sound.json`)
and goes nowhere else.

The ticket shows **DEMO** or **REAL** for the account, and why it cannot send when something stops
it (Algo Trading off, MetaTrader 5 not connected). Every order, change and close is written to the
EA's log, `MQL5\Files\ActionInna\log.txt`.

### The orders panel

Under the watchlist, every open position and pending order of the account, whatever the charts show,
each on two lines: the symbol and its profit (or "pending"), then its side and lots and the price it
opened at (or its entry). With the money hidden and the right column narrow, the result shows its R
only; hold the mouse on it for the pips too. The title shows how many there are and, for the
positions, their profit together. Click a row to open its chart. Its **x** does what the **x** on
the chart does: it closes the position (all of it or the lots you type) after MetaTrader 5's preview
and **Confirm close**, or removes the order after you say yes. Click the title to fold the panel.

### Hiding the money

When chasing an amount makes trading harder, hide it: the eye on the ticket's top bar, or **Hide the
money** in the chart's right-click menu. Every amount in the account's currency goes, and what you
need to trade stays:

- the ticket shows the risk and the reward as a % of the account (**Risk -0.99%** at a 1% risk: the
  lots are rounded down, so it is never more than you chose), and hides the pip value and the margin;
- the open trades, on the chart and in the orders panel, show their result in pips and **R**: the
  result over what the stop would lose. -1R is the stop reached, +2R twice the risk; at a 1% risk,
  +2R is +2% of the account;
- the stop loss and take profit labels show their distance in pips, and the card that changes them
  the % of the account at each;
- the long and short positions show their P&L in R, without the amounts.

The money is still worked out from MetaTrader 5 underneath; only the screen hides it. It is
remembered until you show it again.

## Where things are kept

| What | Where |
|---|---|
| Drawings, templates, the layout, the watchlist (one for each broker) | `%APPDATA%\InnaChart` (a `.bak` copy of each file's previous version is kept) |
| The program | `%LOCALAPPDATA%\InnaChart\app` |
| Its log | `%LOCALAPPDATA%\InnaChart\host.log` |

The tray icon's menu opens the saved files folder.

## Troubleshooting

| What you see | What to do |
|---|---|
| The ticket says "put the ActionInna EA on a chart" | Drag Expert Advisors > ActionInna onto a chart (Algo Trading on, input **Serve InnaChart's order ticket** on) |
| "Waiting for MetaTrader 5" | Add the InnaChart service (Set up, step 2). In the Navigator, Services > InnaChart must not show as stopped |
| The screen does not open with MetaTrader 5 | Is the tray icon there? If not, start **InnaChart** from `%LOCALAPPDATA%\InnaChart\app`, and run `install.bat` again to let it start with Windows. Since 1.3 it starts as soon as you sign in (a task in Task Scheduler), not after the other startup programs |
| The screen was closed by mistake | Click the tray icon, or press `Ctrl+Alt+M` |
| MetaTrader 5's window is gone, but it still trades | **Hide MetaTrader 5** is on: the tray menu's **Show MetaTrader 5** brings it back (quitting InnaChart does too) |
| "Neither Microsoft Edge nor Google Chrome was found" | The screen is shown in an Edge (or Chrome) app window: install either |
| The broker ping is red | Your link to the broker is slow; the screen shows MetaTrader 5's own number |

## Remove it

`uninstall.bat` removes it with the rest (it asks first). Your drawings and templates stay in
`%APPDATA%\InnaChart` until you delete that folder.
