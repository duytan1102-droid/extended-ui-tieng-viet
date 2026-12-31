const barBuilder = require("extended-ui/utils/draw/bar-builder");
const camera = require("extended-ui/utils/camera");
const blockScan = require("extended-ui/utils/block-scan");
const SafeMap = require("extended-ui/utils/safe-map").SafeMap;

let storage = new SafeMap();

Events.on(EventType.WorldLoadEvent, () => {
    storage = new SafeMap();
    scan.reset();
});

// Each check is separate so a class missing in this game version cannot break the others.
const blockChecks = [
    (b) => b instanceof Fracker,
    (b) => b instanceof SolidPump,
    (b) => b instanceof Separator,
    (b) => b instanceof HeatProducer,
    (b) => b instanceof HeatCrafter,
    (b) => b instanceof AttributeCrafter,
    (b) => b instanceof GenericCrafter,
    (b) => b instanceof BurstDrill,
    (b) => b instanceof BeamDrill,
    (b) => b instanceof Drill,
    (b) => b instanceof ImpactReactor,
    (b) => b instanceof NuclearReactor,
];

const scan = blockScan.createScanner((block) => {
    for (let i = 0; i < blockChecks.length; i++) {
        try {
            if (blockChecks[i](block)) return true;
        } catch (e) {}
    }
    return false;
}, 1000);

let failed = false;
const maxViewArea = 100 * 60 * 64; // khoang 100 x 60 o

// Drawn from a draw event instead of replacing block.buildType with extend(...):
// iOS cannot create Java subclasses from JS, which crashed the game when a save was loaded.
Events.run(Trigger.draw, () => {
    if (failed) return;
    if (!Core.settings.getBool("eui-ShowEfficiency", true)) return;

    try {
        const builds = scan();
        // Thu nho nhin ca can cu thi so % vua khong doc duoc vua nang may: bo qua, phong to lai se hien.
        if (Core.camera.width * Core.camera.height > maxViewArea) return;
        for (let i = 0; i < builds.length; i++) {
            const build = builds[i];
            if (!build.isValid()) continue;
            if (!camera.isIn(build.x, build.y)) continue;

            const text = barBuilder.buildPercentLabel(countEfficiency(build));
            const x = build.x;
            const y = build.y;

            Draw.draw(Layer.overlayUI + 0.01, () => {
                barBuilder.drawLabel(text, x, y, Color.white, true);
                Draw.reset();
            });
        }
    } catch (e) {
        failed = true;
        log("Extended UI: efficiency label disabled: " + e);
    }
});

//TODO does not work correctly for liquid
function countEfficiency(build) {
    const state = storage.get(build.id);
    const points = build.status().toString() == "active" ? 0.001 : 0;
    const currentTime = Time.time / 60 * 1000; // convert to milliseconds
    const timer = Core.settings.getInt("eui-EfficiencyTimer", 15);
    const millisecondTimer = timer * 1000;


    if (!state) {
        storage.set(build.id, {
            prevValue: 0,
            value: 0,
            time: currentTime,
            startTime: currentTime,
        });
        return 0;
    } else {
        const passed_time = currentTime - state.time;
        const startTime = state.startTime;
        
        if (currentTime - startTime > millisecondTimer) {
            state.prevValue = state.value;
            state.value = 0;
            state.startTime = currentTime;
            state.time = currentTime;
            return state.prevValue / timer;
        } else {
            const measurement = (currentTime - startTime) / millisecondTimer;

            state.value += passed_time * points;
            state.time = currentTime;

            let countedValue = state.value*measurement / (timer*measurement);
            let countedPrevValue = state.prevValue*(1 - measurement) / timer;
            return countedValue + countedPrevValue;
        }
    }
}
