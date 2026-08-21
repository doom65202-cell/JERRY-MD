const settingsStore = require("./settingsStore");

const INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

let sock = null;
const timers = new Map(); // groupId -> Timeout
let initialized = false;

function setSock(s) {
  sock = s;
}

function clearTimer(groupId) {
  if (timers.has(groupId)) {
    clearTimeout(timers.get(groupId));
    timers.delete(groupId);
  }
}

function scheduleNext(groupId, delayMs) {
  clearTimer(groupId);
  const timeout = setTimeout(() => sendAndReschedule(groupId), Math.max(0, delayMs));
  timers.set(groupId, timeout);
}

async function sendAndReschedule(groupId) {
  const data = settingsStore.getGroup(groupId, "broadcast", null);
  if (!data || !data.enabled) return;
  try {
    if (sock) await sock.sendMessage(groupId, { text: data.message });
  } catch (err) {
    console.error("Broadcast send failed:", err.message);
  }
  settingsStore.setGroup(groupId, "broadcast", { ...data, lastSentAt: Date.now() });
  scheduleNext(groupId, INTERVAL_MS);
}

// Starts (or replaces) a 24-hour repeating broadcast for `groupId`. Sends
// once immediately as confirmation, then every 24 hours after that.
function start(groupId, message) {
  const data = { enabled: true, message, lastSentAt: Date.now() };
  settingsStore.setGroup(groupId, "broadcast", data);
  if (sock) sock.sendMessage(groupId, { text: message }).catch(() => {});
  scheduleNext(groupId, INTERVAL_MS);
}

function stop(groupId) {
  const data = settingsStore.getGroup(groupId, "broadcast", null);
  if (data) settingsStore.setGroup(groupId, "broadcast", { ...data, enabled: false });
  clearTimer(groupId);
}

function getStatus(groupId) {
  return settingsStore.getGroup(groupId, "broadcast", null);
}

// Called once after the first successful connection, so any broadcasts
// that were running before a restart pick back up on schedule instead of
// resetting to a fresh 24 hours.
function resumeFromStore() {
  if (initialized) return;
  initialized = true;
  for (const groupId of settingsStore.getAllGroupIds()) {
    const data = settingsStore.getGroup(groupId, "broadcast", null);
    if (!data || !data.enabled) continue;
    const elapsed = Date.now() - (data.lastSentAt || 0);
    scheduleNext(groupId, INTERVAL_MS - elapsed);
  }
}

module.exports = { setSock, start, stop, getStatus, resumeFromStore };
