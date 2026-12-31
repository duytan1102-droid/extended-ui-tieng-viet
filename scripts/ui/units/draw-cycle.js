const bars = require("extended-ui/ui/units/health-shield-bar");
const playerTracker = require("extended-ui/ui/units/player-tracker");
const logicTracker = require("extended-ui/ui/units/logic-tracker");

// Checking every unit with dozens of JS calls on every frame produced tens of MB of garbage per second
// (a memory sawtooth on iOS). All units are now checked about 10 times per second; the units that have
// a bar to show are drawn on every frame.
const scanIntervalMs = 100;
let lastScan = 0;
let barUnits = [];
let failed = false;

// numbers for the "Unit bar debug info" setting
let scanCount = 0;
let scanTotal = 0;
let scanDrawn = 0;
let betweenFrames = 0;
let betweenDrawn = 0;
let lastError = "";
let lastPath = "-";
let lastForce = false;
let debugLabel = null;
let lastDebugAt = 0;

Events.on(EventType.ClientLoadEvent, () => {
    debugLabel = new Label("");
    debugLabel.setFontScale(0.6);
    debugLabel.visibility = () => Core.settings.getBool("eui-UnitBarDebug", false) && Vars.state.isGame();
    Vars.ui.hudGroup.addChild(debugLabel);
});

function r1(v) {
    return Math.round(v * 10) / 10;
}

function updateDebug() {
    if (!debugLabel || !Core.settings.getBool("eui-UnitBarDebug", false)) return;
    const now = Date.now();
    if (now - lastDebugAt < 250) return;
    lastDebugAt = now;
    debugLabel.setText(
        "UB " + (failed ? "FAILED" : "ok") + " path=" + lastPath + " force=" + lastForce + "\n" +
        "scan#" + scanCount + " units=" + scanTotal + " drawn=" + scanDrawn + " | between frames=" + betweenFrames + " drawn=" + betweenDrawn + "\n" +
        "bar queued=" + bars.debug.queued + " exec=" + bars.debug.executed + " x=" + r1(bars.debug.x) + " y=" + r1(bars.debug.y) + " v=" + r1(bars.debug.value) + " hit=" + r1(bars.debug.hit) + " a=" + r1(bars.debug.alpha) + "\n" +
        "cam=" + r1(Core.camera.position.x) + "," + r1(Core.camera.position.y) + " " + r1(Core.camera.width) + "x" + r1(Core.camera.height) + "\n" +
        "err: " + lastError);
    debugLabel.setSize(debugLabel.getPrefWidth(), debugLabel.getPrefHeight());
    debugLabel.setPosition(4, Core.scene.getHeight() * 0.45);
}

Events.on(EventType.WorldLoadEvent, () => {
    barUnits = [];
    lastScan = 0;
});

// returns true when a bar was drawn for the unit
function drawBars(unit, force) {
    if (bars.drawUnitHealthBar(unit, force)) {
        bars.drawUnitShieldBar(unit, true, force);
        return true;
    }
    return bars.drawUnitShieldBar(unit, false, force) === true;
}

Events.run(Trigger.draw, () => {
    updateDebug();
    if (failed) return;

    const showUnitBar = Core.settings.getBool("eui-showUnitBar", true);
    // "always show": bars for every unit on screen, also at full health (useful to check that bars work at all)
    const force = Core.settings.getBool("eui-unitBarAlways", false);
    const trackPlayerCursor = Core.settings.getBool("eui-TrackPlayerCursor", false);
    const trackLogicControl = Core.settings.getBool("eui-TrackLogicControl", false);

    lastForce = force;
    if (!showUnitBar && !trackLogicControl && !trackPlayerCursor) {
        lastPath = "settings off";
        return;
    }

    try {
        if (trackPlayerCursor || trackLogicControl) {
            Groups.unit.each((unit) => {
                if (trackPlayerCursor) {
                    let player = unit.player;
                    if (player) {
                        playerTracker.drawCursor(player);
                    }
                }
                if (trackLogicControl) {
                    if (unit.controller() instanceof LogicAI) {
                        logicTracker.drawLogicLine(unit);
                    }
                }
            });
        }

        if (!showUnitBar) return;

        const now = Date.now();
        if (now - lastScan >= scanIntervalMs || now < lastScan) {
            lastScan = now;
            const next = [];
            var total = 0;
            Groups.unit.each((unit) => {
                total++;
                if (drawBars(unit, force)) next.push(unit);
            });
            barUnits = next;
            scanCount++;
            scanTotal = total;
            scanDrawn = next.length;
            lastPath = "scan";
            return;
        }

        var drawn = 0;
        for (var i = 0; i < barUnits.length; i++) {
            var unit = barUnits[i];
            if (unit.dead || !unit.isAdded()) continue;
            if (drawBars(unit, force)) drawn++;
        }
        betweenFrames++;
        betweenDrawn = drawn;
        lastPath = "between";
    } catch (e) {
        failed = true;
        lastError = String(e).substring(0, 120) + " @" + (e.fileName || e.sourceName || "?") + ":" + (e.lineNumber || "?");
        log("Extended UI: unit bars disabled: " + e);
    }
});
