global.eui = {} // global mod object for fast access to important mod functions from console
global.eui.relativeValue = require("extended-ui/utils/relative-value");
global.eui.drawTasks = require("extended-ui/utils/draw/draw-tasks");

const output = require("extended-ui/utils/output-wrapper");

// Nguoi dang dung ban cu da luu san cac gia tri cu, nen bat cac muc nay dung mot lan khi len ban tieng Viet.
if (!Core.settings.getBool("eui-vi-1", false)) {
    Core.settings.put("eui-ShowEfficiency", true);
    Core.settings.put("eui-ShowResourceRate", true);
    Core.settings.put("eui-ShowSchematicsTable", true);
    if (Vars.mobile) Core.settings.put("eui-ShowSchematicsPreview", false);
    Core.settings.put("eui-vi-1", true);
}

const modules = [
    "utils/polyfill",
    "utils/event/drag",
    "utils/draw/build-plan",

    "input/core-drag",
    "input/conveyor",

    "interact/auto-fill",
    "interact/auto-unit",
    "interact/schematic-selector",

    "ui/other/settings-ui",
    "ui/other/schematics-table-ui",
    "ui/other/power-ui",
    "ui/other/resource-rate-ui",
    "ui/other/bottom-panel-ui",
    "ui/blocks/block-info-ui",
    "ui/blocks/progress-bar",
    "ui/blocks/efficiency",
    "ui/units/units-table-ui",
    "ui/units/draw-cycle",
    "ui/alerts/losing-support",
    "ui/alerts/under-attack",
    "ui/alerts/resource-alert",

    "other/extend-zoom",
    "other/mine",
]

for (let module of modules) {
    try {
        require("extended-ui/" + module);
    } catch(e) {
        log("Extended UI: can't load " + module + "\nIn " + e.fileName + "#" + e.lineNumber + " " + e.name + ': ' + e.message);
        output.debug(Core.bundle.format("eui.load-error", module));
    }
}
