// Finds buildings whose block matches a predicate. The full building list is scanned only
// every few hundred milliseconds; the draw code then works on the short cached list.
exports.createScanner = function(blockPredicate, intervalMs) {
    let cache = [];
    let lastScan = 0;
    const blockMatches = {};

    const matches = function(block) {
        let result = blockMatches[block.id];
        if (result === undefined) {
            try {
                result = !!blockPredicate(block);
            } catch (e) {
                result = false;
            }
            blockMatches[block.id] = result;
        }
        return result;
    };

    const scanner = function() {
        const now = Date.now();
        if (now - lastScan >= intervalMs || now < lastScan) {
            lastScan = now;
            const found = [];
            Groups.build.each((build) => {
                if (matches(build.block)) found.push(build);
            });
            cache = found;
        }
        return cache;
    };

    scanner.reset = function() {
        cache = [];
        lastScan = 0;
    };

    return scanner;
};
