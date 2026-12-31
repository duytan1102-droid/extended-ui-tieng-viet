// Resource table for iOS / mobile.
// The game has no core items bar on mobile, so this builds its own table in the HUD:
// icon, amount and change per second for every item, with options for size, columns, refresh rate,
// averaging time, compact mode and a button to drag the table around.
var powerUI = require("extended-ui/ui/other/power-ui");

// ---------- constants (UI units at 100% size) ----------
var iconUnits = 16;          // icon size, the same for every item
var iconPadRight = 2;        // icon -> amount
var tableMargin = 2;
var fullColor = "[#F3E5A0]"; // amount colour when the core storage is full
var zeroHideDelayMs = 1000;   // an item at 0 disappears after this time
var sampleIntervalMs = 200;
var moveButtonSize = 48;
var units = [[1000000000, "b"], [1000000, "m"], [1000, "k"]];

// ---------- number formatting ----------
// floor(n / size) with `decimals` decimals, without trailing zeros (size is a power of ten)
function cut(n, size, decimals) {
    var f = Math.pow(10, decimals);
    var scaled = Math.floor(n / (size / f));
    if (decimals == 0) return String(scaled);
    var whole = Math.floor(scaled / f);
    var frac = scaled - whole * f;
    if (frac == 0) return String(whole);
    var fracText = String(frac);
    while (fracText.length < decimals) fracText = "0" + fracText;
    return whole + "." + fracText.replace(/0+$/, "");
}

// amounts: at most 4 characters (not counting the dot): 1234, 12.3k, 123k, 1.23m
function formatAmount(value) {
    var n = Math.floor(value);
    if (!(n > 0)) return "0";
    if (n < 10000) return String(n);
    for (var i = 0; i < units.length; i++) {
        var size = units[i][0];
        if (n >= size) {
            var v = n / size;
            if (v >= 1000) return "999" + units[i][1];
            return cut(n, size, v >= 100 ? 0 : (v >= 10 ? 1 : 2)) + units[i][1];
        }
    }
    return String(n);
}

// compact mode: 3 characters (not counting the dot): 123, 1.2k, 12k, (exception) 123k
function formatCompact(value) {
    var n = Math.floor(value);
    if (!(n > 0)) return "0";
    if (n < 1000) return String(n);
    for (var i = 0; i < units.length; i++) {
        var size = units[i][0];
        if (n >= size) {
            var v = n / size;
            if (v >= 1000) return "999" + units[i][1];
            return cut(n, size, v >= 10 ? 0 : 1) + units[i][1];
        }
    }
    return String(n);
}

// change per second: +999, +9.9k, +99k at most; null when it rounds to 0
function formatDifference(value) {
    var r = Math.round(value);
    if (!r) return null;
    var abs = Math.abs(r);
    var body;
    if (abs < 1000) body = String(abs);
    else if (abs < 10000) body = cut(abs, 1000, 1) + "k";
    else body = Math.min(Math.floor(abs / 1000), 99) + "k";
    return {text: (r > 0 ? "+" : "-") + body, positive: r > 0};
}

exports.formatAmount = formatAmount;
exports.formatCompact = formatCompact;
exports.formatDifference = formatDifference;

// ---------- text width ----------
// Measured with a real Label, so the width is exactly what the table draws (same font, same layout).
var probeLabel = null;
function textWidth(text) {
    if (!probeLabel) {
        probeLabel = new Label("");
        probeLabel.setFontScale(1);
    }
    probeLabel.setText(text.replace(/\[[^\]]*\]/g, ""));
    // a Label measures in screen pixels, a table cell multiplies its width by Scl.scl: measure in cell units
    return probeLabel.getPrefWidth() / Scl.scl(1);
}

var widestDigit = null;
function widestDigitChar() {
    if (widestDigit === null) {
        var best = 0, bestWidth = 0;
        for (var d = 0; d <= 9; d++) {
            var w = textWidth(String(d));
            if (w > bestWidth) { bestWidth = w; best = d; }
        }
        widestDigit = String(best);
    }
    return widestDigit;
}

// width (at 100%) of one character: the widest digit
function charWidth() {
    return textWidth(widestDigitChar());
}

function widestOf(patterns) {
    var digit = widestDigitChar();
    var max = 0;
    for (var i = 0; i < patterns.length; i++) {
        max = Math.max(max, textWidth(patterns[i].replace(/8/g, digit)));
    }
    return max;
}

// widths (at 100%) of the widest text that is expected to show up
function standardAmountWidth(compact) {
    return compact ? widestOf(["888", "8.8k", "88k", "888k"]) : widestOf(["8888", "88.8k", "888k"]);
}
function standardDifferenceWidth() {
    return widestOf(["+888", "-888", "+8.8k", "-8.8k", "+88k", "-88k"]);
}

// ---------- settings ----------
var clampInt = (v, min, max) => Math.max(min, Math.min(max, Math.round(v)));

function readConfig() {
    var s = Core.settings;
    return {
        // own column count for portrait and for landscape (the old single setting is only the first default)
        columns: clampInt(s.getInt(sceneSize().w > sceneSize().h ? "eui-ResourceRateColumnsLand" : "eui-ResourceRateColumnsPort", s.getInt("eui-ResourceRateColumns", 4)), 1, 8),
        scale: clampInt(s.getInt("eui-ResourceRateScale", 100), 25, 200) / 100,
        gapInner: clampInt(s.getInt("eui-ResourceRateGapInner", 1), 1, 5),   // characters: amount -> change
        gapOuter: clampInt(s.getInt("eui-ResourceRateGapOuter", 1), 1, 5),   // characters: change -> next item
        dynamic: s.getBool("eui-ResourceRateDynamic", true),
        shrinkMs: clampInt(s.getInt("eui-ResourceRateShrinkTime", 3), 1, 10) * 1000,
        windowMs: clampInt(s.getInt("eui-ResourceRateWindow", 1), 1, 15) * 1000,
        refresh: clampInt(s.getInt("eui-ResourceRateRefresh", 10), 5, 30),
        compact: s.getBool("eui-ResourceRateCompact", false),
        move: s.getBool("eui-ResourceRateMove", false),
    };
}

function visible() {
    return Core.settings.getBool("eui-ShowResourceRate", true) && Vars.state.isGame() && Vars.ui.hudfrag.shown;
}

// ---------- tracked items ----------
var tracked = {};          // item id -> entry
var maxAmountWidth = 0;    // widths at 100%; they only grow (until the next world load)
var maxDifferenceWidth = 0;
var widthMode = null;
var amountAt = 0;          // last time the amount column was needed at its current width
var diffAt = 0;
var signature = "";

function resetState() {
    tracked = {};
    maxAmountWidth = 0;
    maxDifferenceWidth = 0;
    widthMode = null;
    signature = "";
}

Events.on(EventType.WorldLoadEvent, () => {
    resetState();
});

function addSample(entry, now, amount, windowMs) {
    var s = entry.samples;
    if (s.length == 0 || now - s[s.length - 1][0] >= sampleIntervalMs) s.push([now, amount]);
    // keep one sample from before the start of the window so that the whole window is covered
    while (s.length > 2 && s[1][0] <= now - windowMs) s.shift();
}

function ratePerSecond(entry, now) {
    var first = entry.samples[0];
    var dt = now - first[0];
    if (dt < 400) return 0; // not enough data yet
    return (entry.amount - first[1]) * 1000 / dt;
}

function storageCapacity() {
    var core = Vars.player.team().core();
    if (!core) return 0;
    var raw = core.storageCapacity;
    return Number(typeof raw === "function" ? core.storageCapacity() : raw) || 0;
}

// ---------- the table ----------
var contentTable = null;
var debugLabel = null;     // small text line with the measured widths, shown by the "Resource rate debug info" setting
var panel = null;
var moveButton = null;
var failed = false;
var lastRefresh = 0;

function refresh(now, cfg) {
    var team = Vars.player.team();
    var capacity = storageCapacity();
    var seen = {};

    var teamItems = team.items();
    var order = 0;
    Vars.content.items().each(item => {
        order++;
        var amount = teamItems.get(item);
        if (!(amount > 0)) return;
        var key = String(item.name);
        seen[key] = true;
        var entry = tracked[key];
        if (!entry) {
            entry = {icon: item.uiIcon, id: key, order: order, samples: [], amount: amount, lastNonZero: now,
                     amountLabel: null, diffLabel: null, amountText: "", diffText: "", amountW: 0, diffW: 0};
            tracked[key] = entry;
        }
        entry.amount = amount;
        entry.lastNonZero = now;
        addSample(entry, now, amount, cfg.windowMs);
    });

    for (var id in tracked) {
        if (seen[id]) continue;
        var entry = tracked[id];
        entry.amount = 0;
        if (now - entry.lastNonZero >= zeroHideDelayMs) {
            delete tracked[id];
        } else {
            addSample(entry, now, 0, cfg.windowMs);
        }
    }

    var entries = Object.keys(tracked).map(key => tracked[key]).sort((a, b) => a.order - b.order);
    var ids = entries.map(e => e.id);

    // when compact / dynamic changes, forget old widths and texts so everything is measured again
    var modeKey = (cfg.compact ? "c" : "n") + (cfg.dynamic ? "d" : "f");
    if (widthMode !== modeKey) {
        widthMode = modeKey;
        maxAmountWidth = 0;
        maxDifferenceWidth = 0;
        amountAt = now;
        diffAt = now;
        for (var tid in tracked) {
            tracked[tid].amountText = "";
            tracked[tid].diffText = "";
        }
    }

    var changed = [];
    var needAmount = 0;
    var needDiff = 0;
    for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var amountText = cfg.compact ? formatCompact(e.amount) : formatAmount(e.amount);
        var shownAmount = capacity > 0 && e.amount >= capacity ? fullColor + amountText + "[white]" : amountText;
        if (shownAmount !== e.amountText) {
            e.amountText = shownAmount;
            e.amountW = textWidth(amountText);
            changed.push(e);
        }
        if (!cfg.compact) {
            var d = formatDifference(ratePerSecond(e, now));
            var shownDiff = d ? (d.positive ? "[green]" : "[red]") + d.text + "[white]" : "";
            if (shownDiff !== e.diffText) {
                e.diffText = shownDiff;
                e.diffW = d ? textWidth(d.text) : 0;
                if (changed.indexOf(e) < 0) changed.push(e);
            }
            needDiff = Math.max(needDiff, e.diffW);
        }
        needAmount = Math.max(needAmount, e.amountW);
    }

    if (cfg.dynamic) {
        // wider at once, narrower only after it has been smaller for the whole shrink time
        if (needAmount >= maxAmountWidth || now - amountAt >= cfg.shrinkMs) {
            maxAmountWidth = needAmount;
            amountAt = now;
        }
        if (needDiff >= maxDifferenceWidth || now - diffAt >= cfg.shrinkMs) {
            maxDifferenceWidth = needDiff;
            diffAt = now;
        }
    } else {
        // fixed: room for the widest text that can show up
        maxAmountWidth = Math.max(maxAmountWidth, standardAmountWidth(cfg.compact), needAmount);
        maxDifferenceWidth = cfg.compact ? 0 : Math.max(maxDifferenceWidth, standardDifferenceWidth(), needDiff);
    }

    var oneChar = charWidth();
    cfg.innerUnits = cfg.gapInner * oneChar;
    cfg.outerUnits = cfg.gapOuter * oneChar;
    cfg.showDiff = !cfg.compact && maxDifferenceWidth > 0;
    cfg.columnUnits = iconUnits + iconPadRight + maxAmountWidth + (cfg.showDiff ? cfg.innerUnits + maxDifferenceWidth : 0);
    var room = (sceneSize().w - (Core.scene.marginLeft || 0) - (Core.scene.marginRight || 0)) / Scl.scl(1) - 2 * tableMargin * cfg.scale;
    var fit = Math.floor((room / cfg.scale + cfg.outerUnits) / (cfg.columnUnits + cfg.outerUnits));
    cfg.columnsUsed = Math.max(1, Math.min(cfg.columns, fit));

    if (debugLabel && Core.settings.getBool("eui-ResourceRateDebug", false)) {
        var r = v => Math.round(v * 10) / 10;
        debugLabel.setText(
            "ch=" + r(oneChar) + " amt=" + r(maxAmountWidth) + " dif=" + r(maxDifferenceWidth) + " needA=" + r(needAmount) + " needD=" + r(needDiff) + "\n" +
            "stdA=" + r(standardAmountWidth(false)) + " stdD=" + r(standardDifferenceWidth()) + " w2000=" + r(textWidth("2000")) + " w88.8k=" + r(textWidth("88.8k")) + "\n" +
            "tbl=" + Math.round(contentTable.getWidth()) + "/" + Math.round(contentTable.getPrefWidth()) + " pnl=" + Math.round(panel.getWidth()) +
            " s=" + cfg.scale + " k=" + r(Scl.scl(1)) + " dyn=" + cfg.dynamic + " cmp=" + cfg.compact + " col=" + cfg.columnsUsed);
        debugLabel.setSize(debugLabel.getPrefWidth(), debugLabel.getPrefHeight());
    }

    var sig = [cfg.columnsUsed, cfg.scale, cfg.gapInner, cfg.gapOuter, cfg.compact, cfg.showDiff, Math.round(maxAmountWidth * 10), Math.round(maxDifferenceWidth * 10), ids.join(",")].join("|");
    if (sig !== signature) {
        signature = sig;
        buildStructure(cfg, entries);
    } else {
        for (var i = 0; i < changed.length; i++) {
            var e = changed[i];
            if (e.amountLabel) e.amountLabel.setText(e.amountText);
            if (e.diffLabel) e.diffLabel.setText(e.diffText);
        }
    }
}

function buildStructure(cfg, entries) {
    var s = cfg.scale;
    contentTable.clearChildren();
    contentTable.margin(tableMargin * s);

    for (var k = 0; k < entries.length; k++) {
        var e = entries[k];
        var lastColumn = (k % cfg.columnsUsed) == cfg.columnsUsed - 1;

        contentTable.image(e.icon).size(iconUnits * s).left().padRight(iconPadRight * s);

        e.amountLabel = new Label(e.amountText);
        e.amountLabel.setFontScale(s);
        var amountCell = contentTable.add(e.amountLabel).left().width(maxAmountWidth * s);

        if (cfg.showDiff) {
            amountCell.padRight(cfg.innerUnits * s);
            e.diffLabel = new Label(e.diffText);
            e.diffLabel.setFontScale(s);
            var diffCell = contentTable.add(e.diffLabel).left().width(maxDifferenceWidth * s);
            if (!lastColumn) diffCell.padRight(cfg.outerUnits * s);
        } else {
            e.diffLabel = null;
            if (!lastColumn) amountCell.padRight(cfg.outerUnits * s);
        }

        if (lastColumn) contentTable.row();
    }
    var shownColumns = Math.max(1, Math.min(cfg.columnsUsed, entries.length));
    powerUI.setScale(s, (shownColumns * cfg.columnUnits + (shownColumns - 1) * cfg.outerUnits + 2 * tableMargin) * s);
    panel.pack();
}

// ---------- position and dragging ----------
var posKey = null;      // "land" or "port"
var posLeft = null;     // null = not moved yet: centred at the top
var posTop = null;
var curLeft = 0;
var curTop = 0;

var settingName = (key, axis) => "eui-rr-" + key + "-" + axis;

function readFraction(name) {
    var text = Core.settings.getString(name, "");
    if (!text) return null;
    var v = parseFloat(text);
    return isNaN(v) ? null : v;
}

function sceneSize() {
    var w = Core.scene.getWidth();
    var h = Core.scene.getHeight();
    if (!(w > 0)) w = Core.graphics.getWidth();
    if (!(h > 0)) h = Core.graphics.getHeight();
    return {w: w, h: h};
}

var clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function layoutPanel() {
    var size = sceneSize();
    var W = size.w, H = size.h;
    var key = W > H ? "land" : "port";

    if (panel.getPrefWidth() !== panel.getWidth() || panel.getPrefHeight() !== panel.getHeight()) panel.pack();

    if (key !== posKey) {
        posKey = key;
        var fx = readFraction(settingName(key, "x"));
        var fy = readFraction(settingName(key, "y"));
        if (fx !== null && fy !== null) { posLeft = fx * W; posTop = fy * H; }
        else { posLeft = null; posTop = null; }
    }

    var mL = Core.scene.marginLeft || 0, mR = Core.scene.marginRight || 0;
    var mT = Core.scene.marginTop || 0, mB = Core.scene.marginBottom || 0;
    var w = panel.getWidth(), h = panel.getHeight();

    var left = posLeft === null ? (W - w) / 2 : posLeft;
    var top = posTop === null ? mT : posTop;
    left = clamp(left, mL, Math.max(mL, W - mR - w));
    top = clamp(top, mT, Math.max(mT, H - mB - h));
    curLeft = left;
    curTop = top;

    panel.setPosition(left, H - top - h);
    if (debugLabel) debugLabel.setPosition(left, H - top - h - debugLabel.getHeight());
    moveButton.setPosition(left + (w - moveButtonSize) / 2, H - top - h + (h - moveButtonSize) / 2);
}

function savePosition() {
    var size = sceneSize();
    var key = size.w > size.h ? "land" : "port";
    Core.settings.put(settingName(key, "x"), String(curLeft / size.w));
    Core.settings.put(settingName(key, "y"), String(curTop / size.h));
}

function resetPosition() {
    Core.settings.remove(settingName("land", "x"));
    Core.settings.remove(settingName("land", "y"));
    Core.settings.remove(settingName("port", "x"));
    Core.settings.remove(settingName("port", "y"));
    posKey = null;
    posLeft = null;
    posTop = null;
}

// event fields can be a field or a method, depending on the platform
function read(obj, name) {
    var v = obj[name];
    return typeof v === "function" ? obj[name]() : v;
}

var drag = null;
function onMoveButtonEvent(evt) {
    var x = read(evt, "stageX");
    var y = read(evt, "stageY");
    if (typeof x !== "number" || typeof y !== "number") return false;
    var type = String(read(evt, "type"));
    var pointer = read(evt, "pointer");

    if (type == "touchDown") {
        drag = {pointer: pointer, x: x, y: y};
        return true;
    }
    if (!drag || drag.pointer !== pointer) return false;

    if (type == "touchDragged") {
        posLeft = curLeft + (x - drag.x);
        posTop = curTop - (y - drag.y);   // stage y points up, the table is positioned from the top
        drag.x = x;
        drag.y = y;
        layoutPanel();
        return true;
    }
    if (type == "touchUp") {
        drag = null;
        savePosition();
        return true;
    }
    return false;
}

// ---------- setup ----------
function pickMoveIcon() {
    var names = ["move", "resize", "upDown", "list"];
    for (var i = 0; i < names.length; i++) {
        if (Icon[names[i]]) return Icon[names[i]];
    }
    return null;
}

Events.on(ClientLoadEvent, () => {
    contentTable = new Table(Styles.black6);
    contentTable.pack();

    panel = powerUI.createTableWithBarFrom(contentTable);
    if (typeof Touchable !== "undefined") panel.touchable = Touchable.disabled; // never blocks taps on the map
    panel.visibility = () => visible();
    Vars.ui.hudGroup.addChild(panel);
    debugLabel = new Label("");
    debugLabel.setFontScale(0.6);
    debugLabel.visibility = () => visible() && Core.settings.getBool("eui-ResourceRateDebug", false);
    Vars.ui.hudGroup.addChild(debugLabel);

    moveButton = new ImageButton(pickMoveIcon(), Styles.defaulti);
    moveButton.setSize(moveButtonSize, moveButtonSize);
    moveButton.visibility = () => visible() && Core.settings.getBool("eui-ResourceRateMove", false);
    moveButton.addListener(onMoveButtonEvent);
    Vars.ui.hudGroup.addChild(moveButton);
});

Events.run(Trigger.update, () => {
    if (!panel || failed) return;

    try {
        if (Core.settings.getBool("eui-ResourceRateResetPosition", false)) {
            Core.settings.put("eui-ResourceRateResetPosition", false);
            resetPosition();
        }
        if (!visible()) return;

        var now = Date.now();
        var cfg = readConfig();
        if (now - lastRefresh >= 1000 / cfg.refresh || now < lastRefresh) {
            lastRefresh = now;
            refresh(now, cfg);
        }
        layoutPanel();
    } catch (e) {
        failed = true;
        log("Extended UI: resource table disabled: " + e);
    }
});
