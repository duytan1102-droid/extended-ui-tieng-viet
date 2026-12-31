// So do gan san cho bang nut, lay tu mod NDT (ten noi bo so-do-cua-sep).
// Moi nut: [mot phan ten so do, hinh]. Neu sep tu dat nut khac thi lua chon cua sep duoc uu tien.
var nhom = [
    ["Sản xuất, áp vào core hoặc kho", "silicon", [
        ["46 Silicon 8 lò", "silicon"], ["121 Silicon 6 lò", "silicon-crucible"], ["74 Silicon mini", "silicon-smelter"], ["28 Hợp kim 5 lò", "surge-alloy"], ["119 Hợp kim 6 lò", "surge-smelter"],
        ["35 Thủy tinh 14 lò", "metaglass"], ["78 Thủy tinh mini", "kiln"], ["57 Than chì 9 máy", "graphite"], ["21 Than chì mini", "graphite-press"], ["53 Nhựa có vòm", "plastanium"],
        ["67 Nhựa 6 máy", "plastanium-compressor"], ["61 Sợi lượng tử 4 máy", "phase-fabric"], ["82 Sợi lượng tử 8x7", "phase-weaver"], ["65 Nhiệt thạch có tăng tốc", "pyratite"], ["83 Nhiệt thạch mini", "pyratite-mixer"],
        ["40B Chất nổ 8 máy", "blast-compound"], ["05 Chất nổ", "blast-mixer"], ["49 Than 8 máy", "coal"], ["69 Khoan cát 15 máy", "sand"], ["70 Khoan cát 2.300", "laser-drill"]
    ]],
    ["Đặt xa core và trên hồ tím", "spore-pod", [
        ["133 Ruộng bào tử", "spore-pod"], ["134 Ruộng bào tử", "cultivator"], ["136 Ruộng bào tử", "titanium-conveyor"], ["142 Ruộng bào tử", "plastanium-conveyor"], ["140 Ruộng bào tử", "poly"],
        ["91W Silicon nhỡ", "silicon"], ["88W Silicon lớn", "silicon-crucible"], ["93W Thủy tinh nhỡ", "metaglass"], ["85W Than chì lớn", "graphite"], ["89W Sợi lượng tử", "phase-fabric"],
        ["95W Nhiệt thạch nhỡ", "pyratite"], ["71B Silicon lớn", "silicon-smelter"], ["94 Nhựa nhỡ", "plastanium"], ["99 Nhiệt thạch lớn", "pyratite-mixer"], ["100 Chất nổ lớn", "blast-compound"],
        ["Đáp 9 -", "landing-pad"], ["Đáp 10 -", "mass-driver"], ["Đáp 11 -", "vault"], ["Tiện ích 2 -", "mega"], ["Tiện ích 1 -", "overdrive-dome"]
    ]],
    ["Điện", "battery", [
        ["Điện 35 -", "spore-pod"], ["Điện 37 -", "steam-generator"], ["Điện 28 -", "impact-reactor"], ["Điện 27 -", "blast-compound"], ["Điện 26 -", "impact-reactor"],
        ["Điện 30 -", "core-nucleus"], ["Điện 31 -", "core-foundation"], ["Điện 9 -", "differential-generator"], ["Điện 12 -", "differential-generator"], ["Điện 14 -", "steam-generator"],
        ["Điện 6 -", "thorium-reactor"], ["Điện 5 -", "thorium"], ["Điện 24 -", "diode"], ["Điện 25 -", "power-node-large"], ["Tiện ích 6 -", "message"]
    ]],
    ["Quân", "poly", [
        ["22 Poly nhanh", "poly"], ["26 Poly mini", "additive-reconstructor"], ["21 Mono, 7 xưởng", "mono"], ["06 Làm Mega", "mega"], ["16 Zenith nhanh", "zenith"],
        ["15 Zenith cực nhanh", "multiplicative-reconstructor"], ["08 Dagger số lượng lớn", "dagger"], ["23 Quasar", "quasar"], ["24 Fortress", "fortress"], ["27 Atrax mini", "atrax"],
        ["05 T4 lấy hàng", "exponential-reconstructor"], ["04 T5 lấy hàng", "tetrative-reconstructor"], ["19 Flare trên cát", "flare"], ["20 Crawler trên cát", "crawler"], ["18 Horizon trên cát", "horizon"]
    ]],
    ["Phòng thủ, bãi đáp, tiện ích", "force-projector", [
        ["Thủ 3 -", "cyclone"], ["Thủ 2 -", "ripple"], ["Thủ 5 -", "spectre"], ["Thủ 11 -", "force-projector"], ["Thủ 8 -", "foreshadow"],
        ["Thủ 16 -", "meltdown"], ["Thủ 15 -", "swarmer"], ["Thủ 17 -", "hail"], ["Thủ 4 -", "salvo"], ["Thủ 10 -", "tsunami"],
        ["Đáp 6 -", "landing-pad"], ["Đáp 5 -", "landing-pad"], ["Đáp 3 -", "sorter"], ["Đáp 1 -", "vault"], ["15 bãi đáp dính core", "advanced-launch-pad"],
        ["Tiện ích 8 -", "force-projector"], ["Tiện ích 9 -", "micro-processor"], ["Tiện ích 3 -", "message"], ["Tiện ích 5 -", "switch"], ["Tiện ích 7 -", "overdrive-dome"]
    ]]
];

// 5 nut moi hang, doc lap voi so cot dang chon
function nut(category, column, row) {
    if (column >= 5 || !nhom[category]) return null;
    return nhom[category][2][row * 5 + column] || null;
}
exports.ten = function(category, column, row) { var n = nut(category, column, row); return n ? n[0] : null; };
exports.hinh = function(category, column, row) { var n = nut(category, column, row); return n ? n[1] : null; };
exports.tenNhom = function(category) { return nhom[category] ? nhom[category][0] : null; };
exports.hinhNhom = function(category) { return nhom[category] ? nhom[category][1] : null; };
exports.tatCa = nhom;

// ---- tim so do theo mot phan ten ----
var ds = [];
var dsSize = -1;
function capNhat() {
    var all = Vars.schematics.all();
    if (all.size == dsSize) return;
    ds = [];
    all.each(function(s) { var t = String(s.name()); ds.push({ten: t, thuong: t.toLowerCase(), s: s}); });
    dsSize = all.size;
}
// trung ca ten truoc; khong co thi lay ten ngan nhat co chua doan can tim
exports.tim = function(chuoi) {
    if (!chuoi) return null;
    capNhat();
    chuoi = String(chuoi);
    var tim = chuoi.toLowerCase(), best = null;
    for (var i = 0; i < ds.length; i++) {
        if (ds[i].ten == chuoi) return ds[i].s;
        if (ds[i].thuong.indexOf(tim) >= 0 && (best == null || ds[i].ten.length < best.ten.length)) best = ds[i];
    }
    return best ? best.s : null;
};
exports.goiY = function(chuoi, toiDa) {
    capNhat();
    var tim = String(chuoi || "").toLowerCase(), out = [];
    for (var i = 0; i < ds.length && out.length < toiDa; i++) if (ds[i].thuong.indexOf(tim) >= 0) out.push(ds[i].ten);
    return out;
};
