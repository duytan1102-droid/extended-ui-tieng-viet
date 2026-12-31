// Minimal replacement for the built-in Map.
// Rhino's Map calls java.util.HashMap.putIfAbsent, which does not exist on iOS (NoSuchMethodError).
// Keys must be numbers or strings (the mod only uses ids and tile positions).
function SafeMap() {
    this._data = {};
    this.size = 0;
}

SafeMap.prototype._key = function(key) {
    return (typeof key) + ":" + key;
};

SafeMap.prototype.has = function(key) {
    return Object.prototype.hasOwnProperty.call(this._data, this._key(key));
};

SafeMap.prototype.get = function(key) {
    const entry = this._data[this._key(key)];
    return entry ? entry[1] : undefined;
};

SafeMap.prototype.set = function(key, value) {
    const k = this._key(key);
    const entry = this._data[k];
    if (entry) {
        entry[1] = value;
    } else {
        this._data[k] = [key, value];
        this.size++;
    }
    return this;
};

SafeMap.prototype["delete"] = function(key) {
    const k = this._key(key);
    if (!Object.prototype.hasOwnProperty.call(this._data, k)) return false;
    delete this._data[k];
    this.size--;
    return true;
};

SafeMap.prototype.clear = function() {
    this._data = {};
    this.size = 0;
};

SafeMap.prototype.entries = function() {
    const result = [];
    for (let k in this._data) {
        const entry = this._data[k];
        result.push([entry[0], entry[1]]);
    }
    return result;
};

SafeMap.prototype.keys = function() {
    return this.entries().map(function(e) { return e[0]; });
};

SafeMap.prototype.values = function() {
    return this.entries().map(function(e) { return e[1]; });
};

SafeMap.prototype.forEach = function(callback, thisArg) {
    const entries = this.entries();
    for (let i = 0; i < entries.length; i++) {
        callback.call(thisArg, entries[i][1], entries[i][0], this);
    }
};

exports.SafeMap = SafeMap;
