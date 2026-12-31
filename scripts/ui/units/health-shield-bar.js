const SafeMap = require("extended-ui/utils/safe-map").SafeMap;
importPackage(Packages.arc.util.pooling);

const settings = require("extended-ui/settings");
const iterationTools = require("extended-ui/utils/iteration-tools");
const barBuilder = require("extended-ui/utils/draw/bar-builder");
const camera = require("extended-ui/utils/camera");

const unitBarSize = settings.unitBarSize;

const unitBarDisplayTime = settings.unitBarDisplayTime;
const unitBarFadeTime = settings.unitBarFadeTime;
const unitBarTotalDisplayTime = unitBarDisplayTime + unitBarFadeTime;

let damaged = new SafeMap();

// numbers for the "Unit bar debug info" setting: how many bars were queued / really drawn, and the last bar's values
const dbg = {queued: 0, executed: 0, x: 0, y: 0, value: 0, hit: 0, alpha: 0};
exports.debug = dbg;

// Rhino can hand back a method instead of a field when both share a name; accept both.
function read(unit, name) {
    const v = unit[name];
    return typeof v === "function" ? unit[name]() : v;
}

function healthFraction(unit) {
    if (typeof unit.healthf === "function") return unit.healthf();
    return read(unit, "health") / read(unit, "maxHealth");
}

Events.on(EventType.WorldLoadEvent, () => {
    damaged = new SafeMap();
});

exports.drawUnitShieldBar = function(unit, offset, force) {
    let prevStatus = damaged.get(unit.id);

    let maxShield = 0;
    if (prevStatus && prevStatus.maxShield) {
        maxShield = prevStatus.maxShield
    } else {
        const shieldFinder = (ability) => {
            if (ability.max > maxShield) {
                maxShield = ability.max;
            }
        }
        unit.abilities.forEach(shieldFinder);
        // iterationTools.iterateSeq(shieldFinder, unit.abilities.iterator());
        if (!maxShield) {
            maxShield = 40;
        }
    }

    let value = read(unit, "shield") / maxShield;
    if (value !== value) return; // NaN

    if (!prevStatus) {
        damaged.set(unit.id, {shield: value, maxShield: Math.max(unit.shield, maxShield), time: Date.now()});
    } else if (prevStatus.shield != value) {
        prevStatus.shield = value;
        prevStatus.time = Date.now();
    } 
    if (!prevStatus.maxShield) {
        prevStatus.maxShield = Math.max(unit.shield, maxShield);
    }

    const unitX = read(unit, "x");
    const unitY = offset ? read(unit, "y") + unitBarSize - 1 : read(unit, "y");

    if (!isBarNecessary(unitX, unitY, value, prevStatus, force)) return;
    const alpha = getBarAlpha(prevStatus, force);
    const hitSize = read(unit, "hitSize");

    // Drawn right away instead of inside Draw.draw(...): the bar builder sets Draw.z, and from inside the
    // delayed call that was lost on iOS (the bars only showed up now and then).
    dbg.queued++;
    barBuilder.draw(
        unitX, unitY+2, value, hitSize/6, unitBarSize, "", Pal.accent, alpha, Layer.overlayUI+0.01
    );
    dbg.executed++;

    return true;
}

exports.drawUnitHealthBar = function(unit, force) {
    let value = healthFraction(unit);
    if (value !== value) return; // NaN
    let prevStatus = damaged.get(unit.id);

    if (!prevStatus) {
        damaged.set(unit.id, {health: value, time: Date.now()});
    } else if (prevStatus.health != value) {
        prevStatus.health = value;
        prevStatus.time = Date.now();
    }

    const unitX = read(unit, "x");
    const unitY = read(unit, "y");

    if (!isBarNecessary(unitX, unitY, value, prevStatus, force)) return;
    const alpha = getBarAlpha(prevStatus, force);
    const hitSize = read(unit, "hitSize");

    dbg.queued++;
    dbg.x = unitX;
    dbg.y = unitY;
    dbg.value = value;
    dbg.hit = hitSize;
    dbg.alpha = alpha;

    // drawn right away, see the shield bar above
    barBuilder.draw(
        unitX, unitY+2, value, hitSize/6, unitBarSize, "", Color.scarlet, alpha, Layer.overlayUI+0.01
    );
    dbg.executed++;

    return true;
}

function isBarNecessary(x, y, value, prevStatus, force) {
    if (!camera.isIn(x, y)) return false;
    if (value <= 0) return false;
    if (force) return true;
    if (value >= 1) return false;
    if (!prevStatus) return true;

    if (Date.now() - prevStatus.time < unitBarTotalDisplayTime ) {
        return true;
    } else {
        return false;
    }
}

function getBarAlpha(prevStatus, force) {
    if (!prevStatus || force) return 1;

    return 1 - (Date.now() - prevStatus.time - unitBarDisplayTime)/unitBarFadeTime;
}
