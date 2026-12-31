// Desktop: replaces the content of the game's core items bar with a table that also shows the rates.
// Mobile (iOS) has no such bar, so a separate table is used: see resource-rate-mobile.js
if (Vars.mobile) {
    require("extended-ui/ui/other/resource-rate-mobile");
}

const Difference = require("extended-ui/utils/difference");
const formattingUtil = require("extended-ui/utils/formatting");
const powerUI = require("extended-ui/ui/other/power-ui");

const diffs = {};

let contentTable;
let coreItemsCollapser; // for v7
let oldCoreItemsTable;

let isReplaced = false;
let booted = false;

Events.on(ClientLoadEvent, () => {
    if (Vars.mobile) return;

    contentTable = new Table(Styles.black6);
    contentTable.pack();

    coreItemsCollapser = Vars.ui.hudGroup.find('coreinfo').getChildren().get(1).getChildren().get(0);
    oldCoreItemsTable = coreItemsCollapser.getChildren().get(0);
    Timer.schedule(update, 0, 3);
});

Events.run(Trigger.update, () => {
    if (Vars.mobile) return;
    if (!isReplaced) return;
    rebuildTable();
});

function update() {
    if (Core.settings.getBool("eui-ShowResourceRate", true)) {
        if (!isReplaced || !booted) {
            const resourceTable = powerUI.createTableWithBarFrom(contentTable);
            isReplaced = true;
            booted = true;
            coreItemsCollapser.setTable(resourceTable);
        }
    } else {
        if (isReplaced || !booted) {
            const resourceTable = powerUI.createTableWithBarFrom(oldCoreItemsTable);
            isReplaced = false;
            booted = true;
            coreItemsCollapser.setTable(resourceTable);
        }
    }
}

function rebuildTable() {
    clearTable();
    buildTable();
}

function buildTable() {
    const resourcesTable = contentTable.table().get();
    const currentItems = Vars.player.team().items();
    let i = 0;
    currentItems.each((item,amount) => {
        let diff = diffs[item]
        if (!diff) {
            diff = new Difference(1000, amount);
            diffs[item] = diff;
        }
        const difference = diff.difference(amount);
        const color = difference >= 0 ? '[green]' : '[red]';
        const sign = difference >= 0 ? '+' : '';

        resourcesTable.image(item.uiIcon).left();
        resourcesTable.label(() => {
            return formattingUtil.numberToString(amount);
        }).padLeft(2).left().padRight(1);
        resourcesTable.label(() => {
            return "(" + color + sign + formattingUtil.numberToString(Math.round(difference)) + "[white])";
        }).left().padRight(2);

        if(++i % 4 == 0) {
            resourcesTable.row();
        }
    });
    contentTable.row();
}

function clearTable() {
    contentTable.clearChildren();
}
