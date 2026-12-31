Events.on(EventType.ClientLoadEvent, () => {
    Vars.ui.settings.addCategory("@eui.name", t => {
        t.row();
        t.button(Core.bundle.get("eui.name"), Styles.defaultt, () => extendedUIDialogSettings.show()).width(240).height(50);
    })
    
    const extendedUIDialogSettings = new BaseDialog(Core.bundle.get("eui.settings"));
    extendedUIDialogSettings.addCloseButton();
    extendedUIDialogSettings.buttons.defaults().size(240, 60);

    extendedUIDialogSettings.cont.pane((() => {

        let contentTable;
        if (Version.number < 7) {
            contentTable = new Packages.arc.scene.ui.SettingsDialog.SettingsTable();
        } else {
            contentTable = new SettingsMenuDialog.SettingsTable();
        }

        contentTable.checkPref("eui-showPowerBar", true);
        contentTable.checkPref("eui-showFactoryProgress", true);
        contentTable.checkPref("eui-showUnitBar", true);
        contentTable.checkPref("eui-unitBarAlways", false);
        contentTable.checkPref("eui-ShowUnitTable", true);
        contentTable.checkPref("eui-ShowBlockInfo", true);
        contentTable.checkPref("eui-ShowAlerts", true);
        contentTable.checkPref("eui-ShowAlertsBottom", false);
        contentTable.checkPref("eui-ResourceAlert", true);
        contentTable.sliderPref("eui-ResourceAlertStyle", 1, 1, 2, 1, i => Core.bundle.get("eui.alert-style-" + i));
        contentTable.sliderPref("eui-ResourceAlertRate", 30, 5, 100, 5, i => "-" + i + "/s");
        contentTable.sliderPref("eui-ResourceAlertPercent", 20, 5, 50, 5, i => i + "%");
        contentTable.sliderPref("eui-ResourceAlertCooldown", 30, 10, 120, 10, i => i + " s");
        contentTable.checkPref("eui-ShowResourceRate", true);
        if (Vars.mobile) {
            contentTable.sliderPref("eui-ResourceRateColumnsPort", 4, 1, 8, 1, i => i);
            contentTable.sliderPref("eui-ResourceRateColumnsLand", 4, 1, 8, 1, i => i);
            contentTable.sliderPref("eui-ResourceRateScale", 100, 25, 200, 5, i => i + "%");
            contentTable.checkPref("eui-ResourceRateDynamic", true);
            contentTable.sliderPref("eui-ResourceRateShrinkTime", 3, 1, 10, 1, i => i + " s");
            contentTable.sliderPref("eui-ResourceRateGapInner", 1, 1, 5, 1, i => i);
            contentTable.sliderPref("eui-ResourceRateGapOuter", 1, 1, 5, 1, i => i);
            contentTable.sliderPref("eui-ResourceRateWindow", 1, 1, 15, 1, i => i + " s");
            contentTable.sliderPref("eui-ResourceRateRefresh", 10, 5, 20, 5, i => i + " /s");
            contentTable.checkPref("eui-ResourceRateCompact", false);
            contentTable.checkPref("eui-ResourceRateMove", false);
            contentTable.checkPref("eui-ResourceRateResetPosition", false);
        }
        contentTable.checkPref("eui-ShowSchematicsTable", true);
        contentTable.checkPref("eui-ShowSchematicsPreview", !Vars.mobile);
        contentTable.sliderPref("eui-SchematicsTableRows", 4, 2, 20, 1, i => i);
        contentTable.sliderPref("eui-SchematicsTableColumns", 5, 4, 16, 1, i => i);
        contentTable.sliderPref("eui-SchematicsTableButtonSize2", Vars.mobile ? 44 : 30, 20, 80, 2, i => i);
        contentTable.checkPref("eui-ShowEfficiency", true);
        contentTable.sliderPref("eui-EfficiencyTimer", 15, 10, 180, 5, i => i);
        contentTable.checkPref("eui-TrackPlayerCursor", false);
        contentTable.sliderPref("eui-playerCursorStyle", 7, 1, 7, 1, i => i);
        contentTable.checkPref("eui-ShowOwnCursor", false);
        contentTable.checkPref("eui-TrackLogicControl", false);
        contentTable.sliderPref("eui-maxZoom", 10, 1, 10, 1, i => i);
        contentTable.checkPref("eui-makeMineble", false);
        contentTable.checkPref("eui-showInteractSettings", true);
        contentTable.sliderPref("eui-action-delay", 500, 0, 3000, 25, i => i + " ms");
        if (!Vars.mobile) {
            contentTable.checkPref("eui-DragBlock", false);
            contentTable.checkPref("eui-DragPathfind", false);
        }

        // debug options stay at the bottom
        if (Vars.mobile) {
            contentTable.checkPref("eui-ResourceRateDebug", false);
        }
        contentTable.checkPref("eui-UnitBarDebug", false);

        return contentTable;
    })());
    global.eui.settings = extendedUIDialogSettings;
});
