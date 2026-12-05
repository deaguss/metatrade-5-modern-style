# Changelog

All notable changes to MetaTrader 5 Modern Style are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Several charts at once.** The layout button splits InnaChart into two charts (side by side or
  one over the other), three or four, each with its own symbol and timeframe. Click a chart to work
  on it: the top bar, the watchlist, the ticket and the drawing tools follow it. Charts of one
  symbol share their drawings, every chart shows its symbol's trades, and the layout is remembered.
- **Trading from InnaChart.** An order ticket on the screen (BUY and SELL with the prices, risk
  presets or your own risk in %, money or lots, stop loss in pips or price, take profit in R, pips or
  price, market or pending, Last, the risk % of the equity or the balance) shows MetaTrader 5's
  preview on the chart, with lines you drag, and sends only on Confirm. Open trades show as lines
  with their profit and the money at their stop and target: drag them to change the stop, target or a
  pending entry, or press x to close or remove, each through a card with MetaTrader 5's preview and
  a Confirm. The ActionInna EA does it all (EA version 1.40, new input **Serve InnaChart's order
  ticket**), with the same checks as its chart panel.
- **Indicators.** The **Indicators** button at the top (or `/` on the chart) lists 22, by kind:
  moving averages (simple, exponential, weighted, smoothed), Bollinger Bands, Keltner and Donchian
  channels, VWAP, Supertrend, Parabolic SAR, Ichimoku, ADX and DMI, RSI, MACD, Stochastic,
  Stochastic RSI, CCI, Williams %R, Momentum, ATR, Volume and OBV. Those on the price draw over the
  bars; the others get a pane of their own under the chart, on the same time scale; drag the line
  above a pane to make it taller or shorter. The legend shows each one's values under the mouse, with
  buttons to hide it, open its settings (its inputs, each line's colour and width) or remove it;
  right-click it, or its pane, for more. Each chart keeps its own, and they are remembered. They are
  worked out in the page from the chart's bars, with the usual formulas.
- **A tool's default style.** Right-click a drawing tool (or click its small arrow), then **Default
  style...**: the settings its new drawings start from when no template is picked, a long or short
  position's stop and target distances included. **Use as the default style** in a drawing's menu
  takes them from that drawing; **Back to the original** in the dialog undoes it.
- **The orders panel.** Under the watchlist, every open position and pending order of the account,
  whatever the charts show: the symbol, the side and lots, the price, and the profit (or "pending").
  Click one to open its chart; its **x** closes the position or removes the order, through the same
  card with MetaTrader 5's preview and a Confirm as on the chart. Click the title to fold it.
- **Hide the money.** The eye on the ticket's top bar, or **Hide the money** in the chart's right-click
  menu, hides the amounts of your account's currency everywhere: the ticket shows the risk and reward
  as a % of the account, the open trades their result in pips and R (the result over what the stop
  would lose: -1R is the stop), the long and short positions their P&L in R. Prices, pips and %
  still show. It is remembered.
- **The watchlist and the charts follow a change of broker.** Log in to another broker's account (or
  open InnaChart with another broker's MetaTrader 5) and the watchlist takes that broker's names for
  your symbols (XAUUSD becomes XAUUSDm, XAUUSD.r or GOLD), its sections kept; symbols the broker does
  not have are left out and named. Each broker keeps its own list, so going back brings its list
  back. The charts follow too, with their drawings. Following a login inside a running MetaTrader 5
  needs the new InnaChart service (install again).
- **A long or short position shows how the trade went.** From the bar that reached the entry, a dotted
  line runs to the price now, or to where the target or the stop was reached, over the part travelled
  shaded again; **Open P&L** becomes **Closed P&L** once it ended. A position whose entry the price never
  reached shows no P&L.
- **Hide MetaTrader 5.** The tray menu's **Hide MetaTrader 5** takes MetaTrader 5's window and its
  taskbar button out of sight while it keeps running (prices, the ActionInna EA, the service);
  InnaChart is then a window of its own. **Show MetaTrader 5** in the same menu brings it back, and so
  does quitting InnaChart. It is remembered.

### Changed

- The Modern Screen is now **InnaChart**, with a logo of its own. The program is InnaChart.exe,
  the service in MetaTrader 5's Navigator is **InnaChart** (add it once in place of ModernScreen),
  and the saved files are in `%APPDATA%\InnaChart`; `install.bat` carries the old ones over.
- InnaChart's watchlist is your own list: add symbols, remove them, drag them into your
  order, sort by a column, group them in sections; Last, Chg and Chg% columns; arrow keys step
  through it; its panel can be made wider or narrower by dragging its edge.
- The drawing tools float over the chart in a bar you drag anywhere, as in the prototype (the chart
  gets the room the column on the left took); its last button docks them on the left again.
- Changing the timeframe or the symbol is much quicker. A chart you were on a moment ago shows again
  at once (its bars are kept in the page, and only the newest are asked of MetaTrader 5), the bars
  and the drawings are fetched together, and a timeframe button the mouse rests on starts loading
  before the click. With this version's InnaChart service, a timeframe MetaTrader 5 is still
  downloading shows what it has after a moment, and the screen asks again for the rest, instead of
  waiting up to 15 seconds for the download to end.

### Fixed

- A new order's lines come first: while you set up an order whose stop, target or entry sits on an
  open trade's line, a press takes the new order's line, and the open trades fade a little meanwhile.
  Before, the open trade's line was dragged.
- A long or short position drawn over an order's line moves when you press on it; before, the order's
  line took the press. The same goes for the other drawings that cover an area (rectangles, triangles,
  price ranges). An order's labels and buttons still come first, and its line is still dragged where
  no such drawing covers it, even with a line drawn along it.
- The mouse pointer shows what a press would do, everywhere on the chart: the hand over a drawing or
  an order's label, the up-down arrows over a line you can drag or a pane's edge, the cross while a
  tool is picked. It no longer keeps an old look after a drag, a zoom, a tool picked or the price
  moving under a still mouse, and a drawing no longer stays highlighted after the mouse leaves.
- Older bars at the very start of a symbol's history are answered at once by the InnaChart service,
  instead of after 15 seconds.
- Drawing and chart templates saved or exported before the rename to InnaChart are read again (they
  were left out, so a right-click on a tool showed no templates).
- The ticket and the drawing toolbar no longer jump by the width of the toolbar and the height of
  the top bar when you start dragging them.
- A tool group's button shows the tool it will draw with (the one picked last) from the start.
- A trade's labels on the chart move to the right of the ticket when there is no room on its left,
  instead of going off the chart.
- A pending order's entry, until you change it, follows the side you pick (a sell limit above the
  price, a buy limit under it); another symbol's entry or price levels are not kept.
- When the price crosses a pending entry and the order turns into the other type (a limit into a
  stop), the ticket says so and Confirm waits 2 seconds.
- InnaChart is glued on properly again when its window was once maximized (Edge opened it
  maximized, so the page showed cut, with its title bar and a grey area around it).
- The watchlist shows a price for a symbol with no tick yet (its last bar's close) and its change once
  MetaTrader 5 has loaded yesterday's bar, instead of "-".
- Open trades sit over a faint red zone (entry to stop loss) and a faint green one (entry to take
  profit), like a long or short position drawing.
- **The order sound**: a short chime and the words "Order filled" when an order is executed (a market
  order filled or a pending order triggered), from the ticket, the EA's panel or MetaTrader 5. The
  speaker on the ticket turns it off and on; a right-click picks the chime, the words or both.
  Nothing is downloaded: the chime is made in the page, the words come from the voices of Windows
  (a woman's English voice when there is one).
- **Your own order sound**: right-click the ticket's speaker, then **Your own sound file...**, and
  pick a short sound on your PC; it plays on every fill, made a little cleaner (silence cut off, hum
  and hiss filtered out, the level evened out). It is kept with the screen's saved files.
- **Long position** and **Short position** each have their own button. A tool's templates are in a
  **Templates** dropdown; the one picked (or the one just saved) is what the tool draws with from
  then on, so a "150 150" is one click away.
- The order ticket keeps its stop loss, take profit and risk **per symbol**: back on a symbol, they
  are as you left them there; a symbol never used on the ticket starts from the stop and target of
  your last trade on it.
- The pointer on the chart: a thin **cross** (the default), a **dot** or the **arrow**, picked from the
  cursor button's small arrow; the hand while you drag the chart or point at a drawing.
- Right-click a watchlist symbol for **Split view**: open it on one of the charts on the screen, or in
  a new chart beside them.
- A **Clear** button (the eraser at the top) removes the drawings on the chart, or on every chart on
  the screen; `Ctrl+Z` brings them back.
- A busy chart stays readable: a pending order shows its entry line and price only until the mouse is on
  it (or its label is clicked), and a long or short position drawing shows its stats while the mouse is
  on it or it is selected (or always, with its **Always show stats** setting).
- The watchlist drops the Chg column, then Chg%, as it gets narrower, so no column is cut off.
- The chart no longer flickers while a panel beside it is dragged, nor the glued screen while
  MetaTrader 5 is moved.
- InnaChart starts as soon as you sign in to Windows (a task in Task Scheduler made by `install.bat`),
  not after the other startup programs, which kept MetaTrader 5 without its screen for a minute or two.
- A pending order's lines (entry, stop loss, take profit) and prices always show; its labels and zone
  show while the mouse is on it.
- InnaChart as a window of its own stays maximized after a restart, if it was maximized.
- A second InnaChart started for tests (`--no-glue`) no longer closes the screen of the one already
  running, and the tray menu opens a closed screen again at the first click.
- InnaChart no longer closes its screen while MetaTrader 5 shows a login window or another window in
  front of its charts.
- InnaChart's icons are sharp at any display scale: the logo is drawn at the exact size of the tray,
  the window's title bar and its taskbar button, and InnaChart.exe carries it at every size.
- A watchlist or a second screen shows the prices at once, instead of "-" until each symbol's next
  tick.

## [1.2.0] - 2026-11-25

### Added

- **The Modern Screen** ([docs/innachart.md](docs/innachart.md)): a roomy, modern chart on MetaTrader 5's
  chart area, with MetaTrader 5's own candles.
  - The **ModernScreen service** sends the terminal's bars (`CopyRates`, in the broker's server time)
    and prices; **ModernScreen.exe** (a tray program, built with the C# compiler that comes with
    Windows) opens the screen when MetaTrader 5 opens, glued onto its chart area (it moves,
    resizes, minimises and closes with it), or as a window of its own. `Ctrl+Alt+M` hides and shows it.
  - Pan, zoom, a price scale that can be dragged, a crosshair, every timeframe, symbol search over
    the terminal's symbols, a watchlist of the Market Watch symbols.
  - Drawing tools: lines, rays, horizontal and vertical lines, a parallel channel, Fibonacci
    retracement, rectangles, triangles, paths, arrows, text, price and date ranges, and long and short
    positions that work out the lots from the risk with the symbol's own contract specification.
    A floating toolbar on the selected drawing, undo and redo, copy and paste, magnet, lock and hide.
    Right-click a tool to draw with one of its saved templates (a long position's "150 150", say),
    or right-click a drawing to apply one.
  - Chart settings (candles, background, grid, scales, crosshair, last price line with a countdown)
    and templates for the chart and for each drawing tool, with import and export.
  - A network indicator in milliseconds: MetaTrader 5's ping to the broker, the round trip to
    MetaTrader 5, the time from a tick to the screen.
  - Fast: while a screen is open the program wakes the service about every 2 ms; a round trip from
    the screen to MetaTrader 5 takes 8 to 15 ms. Lines and candles are drawn on the screen's own
    pixels, so they stay sharp at 125% display scale and the like.
  - Everything stays on the PC: 127.0.0.1 only, with a key made at each start.
- `install.bat` installs the service and the screen, and asks whether the screen starts with Windows.

## [1.1.0] - 2026-11-25

### Changed

- The ticket takes less of the chart. While you are not trading it is one row (SELL, risk, BUY);
  BUY or SELL opens the full ticket with the preview, and it folds again after Confirm or Cancel.
  The `+` button keeps it open. A new ticket floats at the top left instead of docking at the right,
  and an update starts there too.
- The chart is shifted only when something needs the room (a docked ticket, or price tags on the
  chart), so an idle chart keeps all of it. EA version 1.30.

## [1.0.1] - 2026-11-25

### Fixed

- The ticket stayed in its slim layout (SELL / risk / BUY) on a chart tall enough for the full
  ticket. Its first guess at its own height was too tall, and the slim layout never measured the
  full one again. The full ticket's height is now worked out from its rows, so it comes back as
  soon as it fits.

### Changed

- The full ticket is shorter (about 405 px at 100% display scale, the old panel was about 440 px),
  so it fits the charts the old panel fitted. EA version 1.21.

## [1.0.0] - 2026-11-25

First public release.

### Added

- **ActionInna order ticket** (Expert Advisor, version 1.20):
  - risk presets of 1% / 1.5% / 2% and a custom risk in %, money or fixed lots; the lot size is
    worked out from the stop loss;
  - stop loss in pips or price, take profit in pips, price or R, each with - and + beside it, and
    "Last" to recall the levels used before on the symbol;
  - a preview on the chart before anything is sent: entry, SL and TP lines with price tags showing
    pips, money and %; drag the lines and every number follows; nothing is sent before Confirm;
  - market and pending orders (Market | Limit / Stop), the pending type following from the price;
  - changing open trades by dragging their lines, with a card that waits for Confirm;
  - a modern look: near-black surfaces, rounded corners and a soft shadow, the lots in large type
    and risk, reward and risk : reward in tiles;
  - docked at the chart's right edge, or floating anywhere: it snaps to the edges and back to its
    docked place; it can be collapsed to one row;
  - hotkeys and Tab focus for every control; light and dark themes following the chart.
- **ModernStyle script**: gives a chart, or every open chart, the modern style (near-black
  background, white and blue candles, no grid, a blue Bid line, a price scale that can be dragged)
  and saves it as a template.
- `install.bat` and `uninstall.bat`: install into, and remove from, every MetaTrader 5 on the PC.
- A guide to a clean MetaTrader 5 window layout and its drawing tools (`docs/layout.md`).
- A browser prototype of the ticket and the chart style (`prototype/`).

[Unreleased]: https://github.com/deaguss/metatrade-5-modern-style/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/deaguss/metatrade-5-modern-style/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/deaguss/metatrade-5-modern-style/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/deaguss/metatrade-5-modern-style/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/deaguss/metatrade-5-modern-style/releases/tag/v1.0.0
