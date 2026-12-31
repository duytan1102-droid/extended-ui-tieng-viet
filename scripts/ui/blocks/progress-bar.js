const settings = require("extended-ui/settings");
const barBuilder = require("extended-ui/utils/draw/bar-builder");
const camera = require("extended-ui/utils/camera");
const blockScan = require("extended-ui/utils/block-scan");

const factoryProgressBarSize = settings.factoryProgressBarSize;

// Drawn from a draw event instead of replacing block.buildType with extend(...):
// iOS cannot create Java subclasses from JS, which crashed the game when a save was loaded.
const scan = blockScan.createScanner((block) => {
    return block instanceof UnitFactory || block instanceof Reconstructor;
}, 1000);

let failed = false;

Events.on(EventType.WorldLoadEvent, () => {
    scan.reset();
});

Events.run(Trigger.draw, () => {
    if (failed) return;
    if (!Core.settings.getBool("eui-showFactoryProgress", true)) return;

    try {
        const builds = scan();
        for (let i = 0; i < builds.length; i++) {
            const build = builds[i];
            if (!build.isValid()) continue;
            if (!camera.isIn(build.x, build.y)) continue;
            if (build.currentPlan == -1) continue;

            let progress = 0;
            if (build.block instanceof UnitFactory) {
                progress = build.progress / build.block.plans.get(build.currentPlan).time;
            } else {
                progress = build.progress / build.block.constructTime;
            }

            const x = build.x;
            const y = build.y;
            const size = build.block.size;
            const color = build.team.color;
            const text = barBuilder.buildPercentLabel(progress);

            Draw.draw(Layer.overlayUI + 0.01, () => {
                barBuilder.draw(x, y, progress, size, factoryProgressBarSize, text, color, 1);
            });
        }
    } catch (e) {
        failed = true;
        log("Extended UI: factory progress bar disabled: " + e);
    }
});
