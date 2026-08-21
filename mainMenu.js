const config = require("../config");
const { getUptimeString } = require("../lib/uptime");
const { isAntideleteEnabled, setAntidelete } = require("../lib/messageStore");
const settingsStore = require("../lib/settingsStore");
const i18n = require("../lib/i18n");

// Bold Unicode styling stands in for the requested "seven segment" look —
// WhatsApp text has no real seven-segment font, this is the closest
// consistently-rendering alternative.
const TITLE = "𝗝𝗘𝗥𝗥𝗬 𝗠𝗗 ❄️ ✨";
const DIVIDER = "|///Jerry MD////////Jerry MD/////////Jerry MD////////Jerry MD////////Jerry MD/////|";

function progressBar() {
  return "0%##########..100%";
}

// One combined menu (main + group sections) as requested, rather than two
// separate ".menu" / ".groupmenu" replies.
function mainMenuText() {
  return (
`${TITLE}
${DIVIDER}
Welcome to Jerry MD🎉🎊
A simple WhatsApp bot made for you.
Jerry MD is online and active. Let's get to it.
${DIVIDER}
*MAIN MENU* 😎
${config.COMMAND_PREFIX}menu/${config.COMMAND_PREFIX}help
${config.COMMAND_PREFIX}bot info
${config.COMMAND_PREFIX}repo
${config.COMMAND_PREFIX}sc
${config.COMMAND_PREFIX}ping
${config.COMMAND_PREFIX}uptime
${config.COMMAND_PREFIX}alive
${config.COMMAND_PREFIX}auto view status (on/off)
${config.COMMAND_PREFIX}owner
${config.COMMAND_PREFIX}user
${config.COMMAND_PREFIX}glist
${config.COMMAND_PREFIX}antidelete (on/off)
${config.COMMAND_PREFIX}mode (private/public)
${config.COMMAND_PREFIX}autotyping (on/off)
${config.COMMAND_PREFIX}setlanguage (language selected)
${config.COMMAND_PREFIX}autoreply (on/off)
${DIVIDER}
*GROUP MENU* 👨‍👩‍👧‍👦
${config.COMMAND_PREFIX}add <usernumber>
${config.COMMAND_PREFIX}kick <usernumber>
${config.COMMAND_PREFIX}tag <usernumber>
${config.COMMAND_PREFIX}tagall
${config.COMMAND_PREFIX}left
${config.COMMAND_PREFIX}welcome (on/off)
${config.COMMAND_PREFIX}groupinfo
${config.COMMAND_PREFIX}listmembers
${config.COMMAND_PREFIX}promote <usernumber>
${config.COMMAND_PREFIX}demote <usernumber>
${config.COMMAND_PREFIX}autodel (on/off)
${config.COMMAND_PREFIX}broadcast <message to broadcast>
${DIVIDER}
|*JERRY MD FOR YOU* 🫵|
|ALWAYS 💪|
|ENJOY 😁😁|`
  );
}

function ownerText() {
  return (
`${DIVIDER}
Owner Info:
${config.OWNER_NAME} --- +${config.OWNER_NUMBER}
${DIVIDER}`
  );
}

function botInfoText() {
  return `*${config.BOT_NAME}*\n${config.BOT_INFO}`;
}

function repoText() {
  return `*Repository:*\n${config.REPO_URL}`;
}

function scText() {
  return `${repoText()}\n\n${ownerText()}\n\nEnjoy 🎉`;
}

function uptimeText() {
  return `Bot is up for: ${getUptimeString()}`;
}

function pingText(latencyMs) {
  return `! Pong ${latencyMs}ms\n${progressBar()}\nSpeed test complete`;
}

function aliveText() {
  return (
`Hey there, I am Jerry MD.
I'm alive and kicking
${progressBar()}`
  );
}

function unrecognisedCommandText() {
  return i18n.t("unrecognised_command");
}

function userText(sockUser) {
  return (
`${DIVIDER}
User Name: ${sockUser?.name || sockUser?.notify || "Unknown"}
User Number: +${(sockUser?.id || "").split(":")[0].split("@")[0]}
${DIVIDER}`
  );
}

// arg is whatever follows ".antidelete", e.g. "on" or "off"
function antideleteText(arg) {
  const normalized = (arg || "").trim().toLowerCase();
  if (normalized !== "on" && normalized !== "off") {
    return `Usage: ${config.COMMAND_PREFIX}antidelete on  |  ${config.COMMAND_PREFIX}antidelete off\nCurrently: *${isAntideleteEnabled() ? "ON" : "OFF"}*`;
  }
  const enabled = setAntidelete(normalized === "on");
  return `Anti-delete is now *${enabled ? "ON" : "OFF"}*.`;
}

function toggleGlobalSetting(key, arg, label) {
  const normalized = (arg || "").trim().toLowerCase();
  if (normalized !== "on" && normalized !== "off") {
    const current = settingsStore.getGlobal(key, false);
    return `Usage: ${config.COMMAND_PREFIX}${key.toLowerCase()} on  |  off\nCurrently: *${current ? "ON" : "OFF"}*`;
  }
  const value = normalized === "on";
  settingsStore.setGlobal(key, value);
  return `${label} is now *${value ? "ON" : "OFF"}*.`;
}

function modeText(arg) {
  const normalized = (arg || "").trim().toLowerCase();
  if (normalized !== "public" && normalized !== "private") {
    const current = settingsStore.getGlobal("mode", "private");
    return `Usage: ${config.COMMAND_PREFIX}mode private  |  ${config.COMMAND_PREFIX}mode public\nCurrently: *${current}*`;
  }
  settingsStore.setGlobal("mode", normalized);
  return `Mode set to *${normalized}*. ${normalized === "private" ? "Only the linked account can issue commands." : "Any account can issue commands."}`;
}

function setLanguageText(arg) {
  const normalized = (arg || "").trim().toLowerCase();
  const applied = i18n.setLanguage(normalized);
  if (!applied) {
    return `Usage: ${config.COMMAND_PREFIX}setlanguage <language>\nSupported: ${i18n.SUPPORTED_LANGUAGES.join(", ")}`;
  }
  return `Language set to *${applied}*.`;
}

module.exports = {
  mainMenuText,
  ownerText,
  botInfoText,
  repoText,
  scText,
  uptimeText,
  antideleteText,
  pingText,
  aliveText,
  unrecognisedCommandText,
  userText,
  toggleGlobalSetting,
  modeText,
  setLanguageText,
  DIVIDER,
};
