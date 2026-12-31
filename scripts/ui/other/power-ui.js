const iterationTools = require("extended-ui/utils/iteration-tools");
const formattingUtil = require("extended-ui/utils/formatting");

const powerBarDefaultWidth = 300;
const powerBarDefaultHeight = 25;

let powerBar = null

let graphs = [];
let storedNetPower;
let maxNetPower;
let currentNetPower;

let debugTimer;
let barCell = null;
let barTable = null;
let powerText = "";
let lastPowerUpdate = 0;


exports.createTableWithBarFrom = (table) => {
    if (!powerBar) powerBar = new Bar(prov(() => powerText), prov(() => Pal.accent), floatp(() => currentPowerStatus()));

    const tableWithBar = new Table();
    tableWithBar.add(table);
    tableWithBar.row();
    barTable = tableWithBar;
    barCell = tableWithBar.add(powerBar).visible(() => powerBarVisible()).width(powerBarDefaultWidth).height(powerBarDefaultHeight).pad(4);
    return tableWithBar;
}

// scale of the power bar (1 = 100%) and, optionally, the width of the table above it (the bar then matches it)
exports.setScale = (scale, tableWidth) => {
    if (!barCell) return;
    const width = tableWidth > 0 ? Math.max(tableWidth - 8 * scale, 20) : powerBarDefaultWidth * scale;
    barCell.width(width).height(powerBarDefaultHeight * scale).pad(4 * scale);
    barTable.invalidateHierarchy();
}


Events.run(Trigger.update, () => {
    if (!Core.settings.getBool("eui-showPowerBar", true)) return;

    // going through every generator on every frame creates a lot of garbage; 10 times per second is enough
    const nowMs = Date.now();
    if (nowMs - lastPowerUpdate < 100 && nowMs >= lastPowerUpdate) return;
    lastPowerUpdate = nowMs;

    let newStoredNetPower = 0;
    let newMaxNetPower = 0;
    let newCurrentNetPower = 0;
    let newGraphs = [];

    let getAllPowerGraphs = (build) => {
        if (build && build.power) {
            let graph = build.power.graph;

            if (!newGraphs.includes(graph)) {


                newStoredNetPower += graph.getBatteryStored();
                newMaxNetPower += graph.getTotalBatteryCapacity();
                newCurrentNetPower += graph.getPowerBalance();

                // storing more than 100 graphs can provide some lags
                if (graph.getPowerBalance() && newGraphs.length < 100) newGraphs.push(graph);
            }
        }
    }

    iterationTools.iterateSeq(getAllPowerGraphs, Vars.indexer.getFlagged(Vars.player.team(), BlockFlag.generator).iterator());
    iterationTools.iterateSeq(getAllPowerGraphs, Vars.indexer.getFlagged(Vars.player.team(), BlockFlag.reactor).iterator());
    
    // when player remove power node, power go to 0 for ~half of a second somehow.
    if (currentNetPower && !newCurrentNetPower) {
        if (!debugTimer) {
            debugTimer = Date.now();
            return;
        } else if (Date.now() < debugTimer + 500) {
            return;
        }
    }

    debugTimer = 0;

    storedNetPower = newStoredNetPower;
    maxNetPower = newMaxNetPower;
    currentNetPower = newCurrentNetPower;
    graphs = newGraphs;
    powerText = formattingUtil.powerToString(currentNetPower, graphs);
});

function currentPowerStatus() {
    if (!maxNetPower) {
        return 0;
    }
    return storedNetPower / maxNetPower;
}

function powerBarVisible() {
    return Core.settings.getBool("eui-showPowerBar", true) && (Boolean(storedNetPower) || Boolean(currentNetPower)); 
}
