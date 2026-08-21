const fs = require("fs");
const path = require("path");

const STORE_PATH = path.join(__dirname, "..", "data", "settings.json");

// Single JSON file holding both global toggles (mode, language, autotyping,
// etc.) and per-group toggles (welcome, autodel), so everything in this
// feature list has one simple, persisted home instead of scattering files.
let cache = load();

function load() {
  try {
    return JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
  } catch {
    return { global: {}, groups: {} };
  }
}

function persist() {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(cache, null, 2));
}

function getGlobal(key, fallback) {
  return key in cache.global ? cache.global[key] : fallback;
}

function setGlobal(key, value) {
  cache.global[key] = value;
  persist();
}

function getGroup(groupId, key, fallback) {
  const g = cache.groups[groupId];
  return g && key in g ? g[key] : fallback;
}

function getAllGroupIds() {
  return Object.keys(cache.groups);
}

function setGroup(groupId, key, value) {
  if (!cache.groups[groupId]) cache.groups[groupId] = {};
  cache.groups[groupId][key] = value;
  persist();
}

module.exports = { getGlobal, setGlobal, getGroup, setGroup, getAllGroupIds };
