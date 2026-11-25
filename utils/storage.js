const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = path.join(__dirname, '../data/yonetimapi.json');

function loadData() {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function createId(data, collection) {
    const usedIds = new Set(data[collection]
        .map((record) => record.id)
        .filter((id) => Number.isSafeInteger(id) && id > 0));
    let id = 1;
    while (usedIds.has(id)) id += 1;
    return id;
}

function timestamp() {
    return new Date().toISOString();
}

module.exports = {
    loadData,
    saveData,
    createId,
    timestamp
};
