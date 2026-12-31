// Resource alerts (ported from the desktop Extended UI v8 jar):
// - "You're draining <items>" when an item drops faster than the chosen rate per second
// - "<items> below N%" when an item falls under N% of the core capacity
// - "<silicon> SILIGONE" when silicon reaches 0
// Shown as a box in the middle of the screen or as a top toast. Written with var (not const/let) on purpose:
// block scoped variables in loops are unreliable on iOS 160.7.

var checkEveryMs = 500;
var graceMs = 8000;            // quiet time after a world loads
var sampleEveryMs = 200;       // item amounts are sampled this often (not while paused)
var sampleCount = 6;           // 6 samples 200 ms apart = a window of about 1 second

var samples = [];              // [{t: ms, a: [amount per item id]}]
var seen = [];                 // item ids that had something in the core since the world loaded
var lastSample = 0;
var lastCheck = 0;
var graceUntil = 0;
var started = [];
var drainState = null;
var lowState = null;
var zeroState = null;
var box = null;

function itemList() {
    return Vars.content.items();
}

function itemCount() {
    var items = itemList();
    var n = items.size;
    if (typeof n === "function") n = items.size();
    return n;
}

function resetAll() {
    samples = [];
    seen = [];
    started = [];
    drainState = null;
    lowState = null;
    zeroState = null;
    graceUntil = Date.now() + graceMs;
}

function newState(n) {
    var st = {on: [], last: []};
    for (var i = 0; i < n; i++) {
        st.on.push(false);
        st.last.push(0);
    }
    return st;
}

// true once when cond turns on (not while quiet, and not again before the cooldown has passed)
function edge(st, i, cond, quiet, now, cooldown) {
    var fire = false;
    if (cond && !st.on[i] && !quiet && now - st.last[i] >= cooldown) {
        fire = true;
        st.last[i] = now;
    }
    st.on[i] = cond;
    return fire;
}

function sample(core, now) {
    if (now - lastSample < sampleEveryMs) return;
    lastSample = now;
    var items = itemList();
    var n = itemCount();
    var a = [];
    for (var i = 0; i < n; i++) {
        var amount = core.items.get(items.get(i));
        a.push(amount);
        if (amount > 0) seen[i] = true;
    }
    samples.push({t: now, a: a});
    while (samples.length > sampleCount) samples.shift();
}

// change per second of item i over the sampled window
function rate(i) {
    if (samples.length < 2) return 0;
    var first = samples[0];
    var last = samples[samples.length - 1];
    var seconds = (last.t - first.t) / 1000;
    if (seconds <= 0) return 0;
    return (last.a[i] - first.a[i]) / seconds;
}

function names(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) out.push(list[i].emoji() + list[i].localizedName);
    return out.join(", ");
}

function check(now) {
    var items = itemList();
    var n = itemCount();
    var core = Vars.player.team().core();
    if (core == null) return;

    if (drainState == null || started.length != n) {
        started = [];
        for (var s = 0; s < n; s++) started.push(false);
        drainState = newState(n);
        lowState = newState(n);
        zeroState = newState(n);
    }

    var limit = -Core.settings.getInt("eui-ResourceAlertRate", 30);
    var percent = Core.settings.getInt("eui-ResourceAlertPercent", 20);
    var cooldown = Core.settings.getInt("eui-ResourceAlertCooldown", 30) * 1000;
    var grace = now < graceUntil;
    var lowLimit = core.storageCapacity * percent / 100;

    var drain = [];
    var low = [];
    var zeroItem = null;

    for (var i = 0; i < n; i++) {
        if (!seen[i]) continue;
        var item = items.get(i);
        var amount = core.items.get(item);
        var quiet = grace || !started[i];
        started[i] = true;
        var siliconZero = item == Items.silicon && amount <= 0;
        var draining = amount > 0 && Math.round(rate(i)) <= limit;
        var isLow = amount < lowLimit;

        if (edge(drainState, i, draining, quiet, now, cooldown)) drain.push(item);
        if (edge(lowState, i, isLow, quiet || siliconZero, now, cooldown)) low.push(item);
        if (edge(zeroState, i, siliconZero, quiet, now, cooldown)) zeroItem = item;
    }

    var lines = [];
    if (drain.length > 0) lines.push(Core.bundle.format("eui.alert-drain", names(drain)));
    if (low.length > 0) lines.push(Core.bundle.format("eui.alert-low", names(low), percent));
    if (zeroItem != null) lines.push(Core.bundle.format("eui.alert-silicon", zeroItem.emoji()));
    if (lines.length > 0) show(lines.join("\n"));
}

function show(text) {
    if (!Vars.ui.hudfrag.shown) return;
    if (Core.settings.getInt("eui-ResourceAlertStyle", 1) == 2) {
        Vars.ui.hudfrag.showToast(Icon.warning, text);
    } else {
        showBox(text);
    }
}

function showBox(text) {
    if (box != null) box.remove();

    var t = new Table(Styles.black8);
    t.touchable = Touchable.disabled;
    t.margin(8);
    t.image(Icon.warning).size(24).color(Color.scarlet).padRight(6);
    var label = t.add(text).wrap().width(240).get();
    label.setAlignment(Align.center, Align.center);
    t.pack();

    var holder = Core.scene.table();
    holder.touchable = Touchable.disabled;
    holder.center();
    holder.add(t).padTop(200);
    holder.color.a = 0;
    holder.actions(Actions.fadeIn(0.2), Actions.delay(3), Actions.fadeOut(0.5), Actions.remove());
    box = holder;
}

Events.on(EventType.WorldLoadEvent, () => {
    resetAll();
});

Events.on(EventType.ResetEvent, () => {
    resetAll();
});

Events.run(Trigger.update, () => {
    try {
        if (!Core.settings.getBool("eui-ResourceAlert", true)) return;
        if (!Vars.state.isGame()) return;
        var core = Vars.player.team().core();
        if (core == null) return;
        var now = Date.now();
        if (!Vars.state.isPaused()) sample(core, now);
        if (now - lastCheck < checkEveryMs) return;
        lastCheck = now;
        check(now);
    } catch (e) {
        log("Extended UI resource alert: " + e + " in " + e.fileName + "#" + e.lineNumber);
    }
});

resetAll();
