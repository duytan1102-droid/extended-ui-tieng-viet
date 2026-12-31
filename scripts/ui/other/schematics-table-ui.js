const iconsUtil = require("extended-ui/utils/icons");
const soDo = require("extended-ui/ndt/so-do-san");

let isBuilded = false;
let contentTable;
let previewTable;
let setCategoryNameDialog;

let currentCategory = 0;
let lastCategory = 0;

let schematicButtonSize;
let categoryButtonSize;

let rows;
let columns;

let oldRows;
let oldColumns;
let oldSize;

let hovered = null;

//for mobile version
let lastTaped;
let lastTapTime;

Events.on(ClientLoadEvent, () => {
    Vars.ui.hudGroup.fill(null, t => {
        previewTable = t.table(Styles.black3).get();
        previewTable.visibility = () => previewTableVisibility();
        t.center();
        t.pack();
    });

    setCategoryNameDialog = new BaseDialog(Core.bundle.get("schematics-table.dialog.change-cathegory-name.title"));
    setCategoryNameDialog.addCloseButton();
    setCategoryNameDialog.cont.pane(table => {
        table.field(null, text => {
            if (!text) return;

            Core.settings.put("category" + currentCategory + "name", text);
            rebuildTable();
        }).growX();
    }).size(320, 320);
});

Events.run(Trigger.update, () => {
    if (!Core.settings.getBool("eui-ShowSchematicsTable", true)) {
        if (isBuilded) {
            clearTable();
        }
        return;
    }

    rows = Core.settings.getInt("eui-SchematicsTableRows", 4);
    columns = Core.settings.getInt("eui-SchematicsTableColumns", 5);
    schematicButtonSize = Core.settings.getInt("eui-SchematicsTableButtonSize2", Vars.mobile ? 44 : 30);
    categoryButtonSize = schematicButtonSize + 2;

    if (!contentTable) {
        setMarker();
    }
    updateHolder();

    if (isRebuildNeeded()) {
        rebuildTable();
    }

    if (hovered && contentTable.visible && contentTable.hasMouse()) {
        rebuildPreviewTable();
    } else {
        hovered = null;
    }
});

function showEditSchematicButtonDialog(currentCategory, column, row) {
    const size = Vars.mobile ? 320 : 560
    const schematicString = getSchematicString(currentCategory, column, row);
    const editSchematicButtonDialog = new BaseDialog(Core.bundle.get("schematics-table.dialog.edit-schematic-button.title"));
    editSchematicButtonDialog.addCloseButton();

    addEditImageTable(editSchematicButtonDialog, schematicString + "image", size);
    editSchematicButtonDialog.cont.row();
    addEditSchematicTable(editSchematicButtonDialog, schematicString);

    editSchematicButtonDialog.show();
}

function showEditImageDialog(name) {
    const size = Vars.mobile ? 320 : 640
    const editImageDialog = new BaseDialog(Core.bundle.get("schematics-table.dialog.change-image.title"));
    editImageDialog.addCloseButton();   

    addEditImageTable(editImageDialog, name, size);

    editImageDialog.show();
}

function addEditImageTable(dialog, name, size) {
    const iconsAndSprites = [iconsUtil.getIcons(), iconsUtil.getSprites()];

    dialog.cont.pane(table => {
        for (let images of iconsAndSprites) {
            let r = 0;
            table.pane(table => {
                for (let image of Object.entries(images)) {
                    const setted_name = image[0];
                    let imageButton = table.button(image[1], Styles.cleari, () => {
                        Vars.ui.announce(Core.bundle.get("schematics-table.dialog.change-image.setted-announce-text") + " " + setted_name);
                        Core.settings.put(name, setted_name);
                        
                        rebuildTable();
                    }).size(48).pad(4).get();
                    imageButton.resizeImage(48*0.8);
            
                    if (++r % 8 == 0) table.row();
                }
            }).top();
        }
    }).size(size*2, size);
}

function addEditSchematicTable(dialog, name) {
    const parts = name.replace("schematic", "").split(".");
    const current = Core.settings.getString(name, soDo.ten(parseInt(parts[0]), parseInt(parts[1]), parseInt(parts[2]))) || "";
    let results;
    const showResults = (query) => {
        results.clearChildren();
        for (let found of soDo.goiY(query, 8)) {
            const picked = found;
            results.button(picked, Styles.flatt, () => {
                Core.settings.put(name, picked);
                rebuildTable();
                dialog.hide();
            }).growX().height(44).pad(2);
            results.row();
        }
    };
    dialog.cont.pane(table => {
        table.labelWrap(Core.bundle.get("schematics-table.dialog.change-schematic.title")).growX();
        table.row();
        table.field(current, text => showResults(text)).growX();
        table.row();
        results = table.table().growX().get();
        showResults(current);
    }).size(Math.min(Core.graphics.getWidth() / Scl.scl(1) - 20, 560), 260);
}

let opened = false;      // dien thoai: bang chi mo khi bam nut
let holder = null;
let holderTop = -1;

function setMarker() {
    if (Vars.mobile) {
        // Ban goc gan bang vao ban do nho, ma dien thoai thuong tat ban do nho nen bang khong bao gio hien.
        // O day bang co nut rieng o goc phai tren, bam de mo, chon xong tu dong.
        Vars.ui.hudGroup.fill(null, t => {
            holder = t;
            t.top().right();
            t.visibility = () => Vars.ui.hudfrag.shown && Core.settings.getBool("eui-ShowSchematicsTable", true);
            t.button(Icon.paste, Styles.defaulti, () => {
                opened = !opened;
                if (opened) rebuildTable();
            }).size(50).right();
            t.row();
            contentTable = t.table(Styles.black8).top().right().get();
            contentTable.visibility = () => isBuilded && opened;
        });
        return;
    }
    let overlayMarker = Vars.ui.hudGroup.find("minimap/position");
    overlayMarker.row();
    contentTable = overlayMarker.table(Styles.black3).top().right().get();
    contentTable.visibility = () => isBuilded;
}

// neu bat ban do nho thi day nut xuong duoi ban do
function updateHolder() {
    if (!holder) return;
    const top = Core.settings.getBool("minimap", false) ? 150 : 4;
    if (top == holderTop) return;
    holderTop = top;
    holder.marginTop(top);
    holder.invalidateHierarchy();
}

function isRebuildNeeded() {
    if (!isBuilded) return true;

    if (!oldColumns || !oldRows || !oldSize) {
        oldRows = rows;
        oldColumns = columns;
        oldSize = schematicButtonSize;
    }
    if (rows != oldRows || columns != oldColumns || oldSize != schematicButtonSize) {
        oldRows = rows;
        oldColumns = columns;
        oldSize = schematicButtonSize;
        return true;
    }

    if (lastCategory != currentCategory) {
        lastCategory = currentCategory;
        return true;
    }

    return false;
}

function rebuildTable() {
    clearTable();
    buildTable();
}

function buildTable() {
    const wrapped = contentTable.table().margin(3).get();
    let imageButton;

    const categoryButtonsTable = wrapped.table().get();
    for (let i = 0; i < columns; i++) {
        const index = i;
        imageButton = categoryButtonsTable.button(getCategoryImage(index), Styles.clearTogglei, ()=>{
            currentCategory = index;
        }).update(b => {
            b.setChecked(currentCategory == index);
        }).width(categoryButtonSize).height(categoryButtonSize).tooltip(getCategoryTooltip(index)).get();
        imageButton.resizeImage(categoryButtonSize*0.8);
        if (!Vars.mobile) {
            imageButton.clicked(Packages.arc.input.KeyCode.mouseRight, () => showEditImageDialog("category" + index + "image"));
        } else {
            imageButton.clicked(() => {
                if (mobileDoubleTap("category" + index + "image")) {
                    showEditImageDialog("category" + index + "image");
                    // Clicks on label from the phone impossible? so this is here
                    setCategoryNameDialog.show();
                }
            });
        }
    }

    wrapped.row();
    let categoryLabel = wrapped.labelWrap(getCategoryLabelText()).width(categoryButtonSize*columns).padTop(6).padBottom(6).get();
    categoryLabel.setAlignment(Align.center);
    if (!Vars.mobile) {
        categoryLabel.clicked(Packages.arc.input.KeyCode.mouseRight, () => setCategoryNameDialog.show());
    }

    wrapped.row();
    const schematicButtonsTable = wrapped.table().get();
    for (let i = 0; i < rows; i++) {
        const row = i;
        for (let j = 0; j < columns; j++) {
            const column = j;
            const schematic = findSchematic(currentCategory, column, row);

            imageButton = schematicButtonsTable.button(getSchematicImage(column, row), Styles.defaulti, ()=>{
                if (schematic) {
                    Vars.control.input.useSchematic(schematic);
                    Vars.ui.showInfoToast(schematic.name(), 2);
                    opened = false;
                } else if (Core.settings.getString(getSchematicString(currentCategory, column, row), soDo.ten(currentCategory, column, row))) {
                    Vars.ui.showInfoToast(Core.bundle.get("schematics-table.missing"), 3);
                }
            }).update(b => {
                b.setDisabled(false);
            }).width(schematicButtonSize).height(schematicButtonSize).pad(1).tooltip(getSchematicTooltip(schematic)).get();

            imageButton.resizeImage(schematicButtonSize*0.6);
            imageButton.hovered(() => {
                hovered = schematic;
            });
            if (!Vars.mobile) {
                imageButton.clicked(Packages.arc.input.KeyCode.mouseRight, () => showEditSchematicButtonDialog(currentCategory, column, row));
            } else {
                imageButton.clicked(() => {
                    if (mobileDoubleTap(getSchematicString(currentCategory, column, row))) {
                        showEditSchematicButtonDialog(currentCategory, column, row);
                    }
                });
            }
        }
        schematicButtonsTable.row();
    }

    isBuilded = true;
}

function clearTable() {
    if (!isBuilded) return;

    contentTable.clearChildren();
    isBuilded = false;
}

function rebuildPreviewTable() {
    previewTable.clearChildren();

    const requirements = hovered.requirements();
    const powerConsumption = hovered.powerConsumption() * 60;
    const powerProduction = hovered.powerProduction() * 60;
    const core = Vars.player.core();

    previewTable.add(new SchematicsDialog.SchematicImage(hovered)).maxSize(800);
    previewTable.row();

    previewTable.table(null, requirementsTable => {
        let i = 0;
        requirements.each((item, amount) => {
            requirementsTable.image(item.uiIcon).left();
            requirementsTable.label(() => {
                if (core == null || Vars.state.rules.infiniteResources || core.items.has(item, amount)) return "[lightgray]" + amount;
                return (core.items.has(item, amount) ? "[lightgray]" : "[scarlet]") + Math.min(core.items.get(item), amount) + "[lightgray]/" + amount;
            }).padLeft(2).left().padRight(4);

            if (++i % 4 == 0) {
                requirementsTable.row();
            }
        });
    });

    previewTable.row();
    
    if (powerConsumption || powerProduction) {
        previewTable.table(null, powerTable => {

            if (powerProduction) {
                powerTable.image(Icon.powerSmall).color(Pal.powerLight).padRight(3);
                powerTable.add("+" + Strings.autoFixed(powerProduction, 2)).color(Pal.powerLight).left();

                if (powerConsumption) {
                    powerTable.add().width(15);
                }
            }

            if (powerConsumption) {
                powerTable.image(Icon.powerSmall).color(Pal.remove).padRight(3);
                powerTable.add("-" + Strings.autoFixed(powerConsumption, 2)).color(Pal.remove).left();
            }
        });
    }
}

function previewTableVisibility() {
    return Core.settings.getBool("eui-ShowSchematicsPreview", !Vars.mobile) && Boolean(contentTable) && contentTable.visible && Boolean(hovered);
}

function getCategoryTooltip(categoryId) {
    return Core.settings.getString("category" + categoryId + "name", soDo.tenNhom(categoryId) || Core.bundle.get("schematics-table.default-cathegory-tooltip"));
}

function getCategoryLabelText() {
    let defaultText;

    if (Vars.mobile) {
        defaultText = Core.bundle.get("schematics-table.default-cathegory-mobile-name");
    } else {
        defaultText = Core.bundle.get("schematics-table.default-cathegory-desktop-name");
    }

    return Core.settings.getString("category" + currentCategory + "name", soDo.tenNhom(currentCategory) || defaultText);
}

function getCategoryImage(categoryId) {
    return iconsUtil.getByName(Core.settings.getString("category" + categoryId + "image", soDo.hinhNhom(categoryId)));
}

function getSchematicImage(column, row) {
    return iconsUtil.getByName(Core.settings.getString(getSchematicString(currentCategory, column, row) + "image", soDo.hinh(currentCategory, column, row)));
}

function getSchematicString(category, column, row) {
    return "schematic" + category + "." + column + "." + row;
}

function getSchematicTooltip(schematic) {
    if (schematic) {
        return Core.bundle.get("schematics-table.use-schematic") + " " + schematic.name();
    } else {
        return Core.bundle.get("schematics-table.default-cathegory-desktop-name");
    }
}

function findSchematic(category, column, row) {
    return soDo.tim(Core.settings.getString(getSchematicString(category, column, row), soDo.ten(category, column, row)));
}

function mobileDoubleTap(name) {
    if (lastTaped == name && Date.now() - lastTapTime < 250) {
        return true;
    } else {
        lastTaped = name;
        lastTapTime = Date.now();
        return false;
    }
}
