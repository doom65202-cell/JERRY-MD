const config = require("../config");
const settingsStore = require("../lib/settingsStore");
const { DIVIDER } = require("./mainMenu");

// Returns true/false, checking whether the LINKED account (the bot's own
// number) is an admin of this group — required for kick/add/promote/demote
// per the spec.
async function isBotAdmin(sock, groupId) {
  const metadata = await sock.groupMetadata(groupId);
  const botNumber = sock.user.id.split(":")[0];
  const me = metadata.participants.find((p) => p.id.split("@")[0] === botNumber);
  return me?.admin === "admin" || me?.admin === "superadmin";
}

async function handleGroupInfo(sock, groupId) {
  const metadata = await sock.groupMetadata(groupId);
  const admins = metadata.participants.filter((p) => p.admin);
  let link = "N/A";
  try {
    const code = await sock.groupInviteCode(groupId);
    link = `https://chat.whatsapp.com/${code}`;
  } catch {
    /* not permitted to fetch invite link — leave as N/A */
  }
  return (
`${DIVIDER}
Group Name: ${metadata.subject}
Group Description: ${metadata.desc || "none"}
No. of Members: ${metadata.participants.length}
No. of Admins: ${admins.length}
Group Link: ${link}
Group id: ${groupId}
Date Created: ${metadata.creation ? new Date(metadata.creation * 1000).toLocaleString() : "unknown"}
${DIVIDER}`
  );
}

async function handleListMembers(sock, groupId) {
  const metadata = await sock.groupMetadata(groupId);
  const lines = metadata.participants.map((p, i) => `${i + 1}. ${p.id.split("@")[0]}${p.admin ? " (admin)" : ""}`);
  return `*Members (${metadata.participants.length})*\n` + lines.join("\n");
}

// text should already contain the mention markup, e.g. "@2547..."
async function handleTag(sock, groupId, text, mentionedJids) {
  await sock.sendMessage(groupId, { text, mentions: mentionedJids });
}

async function handleTagAll(sock, groupId, text) {
  const metadata = await sock.groupMetadata(groupId);
  const mentions = metadata.participants.map((p) => p.id);
  const names = metadata.participants.map((p) => `@${p.id.split("@")[0]}`).join(" ");
  await sock.sendMessage(groupId, { text: `${text}\n\n${names}`, mentions });
}

async function handleLeft(sock, groupId) {
  await sock.groupLeave(groupId);
}

// number: raw digits e.g. "2547XXXXXXXX"
async function handleAdd(sock, groupId, number) {
  const jid = `${number.replace(/[^0-9]/g, "")}@s.whatsapp.net`;
  return sock.groupParticipantsUpdate(groupId, [jid], "add");
}

async function handleKick(sock, groupId, jid) {
  return sock.groupParticipantsUpdate(groupId, [jid], "remove");
}

async function handlePromote(sock, groupId, jid) {
  return sock.groupParticipantsUpdate(groupId, [jid], "promote");
}

async function handleDemote(sock, groupId, jid) {
  return sock.groupParticipantsUpdate(groupId, [jid], "demote");
}

// --- Per-group toggles (welcome / autodel), persisted via settingsStore ---

function welcomeToggleText(groupId, arg) {
  const normalized = (arg || "").trim().toLowerCase();
  if (normalized !== "on" && normalized !== "off") {
    const current = settingsStore.getGroup(groupId, "welcome", false);
    return `Usage: ${config.COMMAND_PREFIX}welcome on  |  off\nCurrently: *${current ? "ON" : "OFF"}*`;
  }
  const value = normalized === "on";
  settingsStore.setGroup(groupId, "welcome", value);
  return `Welcome messages for this group are now *${value ? "ON" : "OFF"}*. (Bot doesn't need to be admin for this one.)`;
}

function isWelcomeEnabled(groupId) {
  return settingsStore.getGroup(groupId, "welcome", false);
}

function welcomeMessageText(memberJid) {
  const number = memberJid.split("@")[0];
  return `👋 Welcome @${number}! Glad to have you here.`;
}

function autodelToggleText(groupId, arg) {
  const normalized = (arg || "").trim().toLowerCase();
  if (normalized !== "on" && normalized !== "off") {
    const current = settingsStore.getGroup(groupId, "autodel", false);
    return `Usage: ${config.COMMAND_PREFIX}autodel on  |  off\nCurrently: *${current ? "ON" : "OFF"}*\n(Requires the bot to be a group admin to actually delete anything.)`;
  }
  const value = normalized === "on";
  settingsStore.setGroup(groupId, "autodel", value);
  return `Auto-delete of spam links for this group is now *${value ? "ON" : "OFF"}*.`;
}

function isAutodelEnabled(groupId) {
  return settingsStore.getGroup(groupId, "autodel", false);
}

module.exports = {
  isBotAdmin,
  handleGroupInfo,
  handleListMembers,
  handleTag,
  handleTagAll,
  handleLeft,
  handleAdd,
  handleKick,
  handlePromote,
  handleDemote,
  welcomeToggleText,
  isWelcomeEnabled,
  welcomeMessageText,
  autodelToggleText,
  isAutodelEnabled,
};
