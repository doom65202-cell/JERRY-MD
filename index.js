const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
} = require("@whiskeysockets/baileys");
const { Boom } = require("@hapi/boom");
const pino = require("pino");
const fs = require("fs");

const config = require("./config");
const messageStore = require("./lib/messageStore");
const settingsStore = require("./lib/settingsStore");
const i18n = require("./lib/i18n");
const autodelPatterns = require("./lib/autodelPatterns");
const mainMenu = require("./commands/mainMenu");
const groupMenu = require("./commands/groupMenu");
const pairingState = require("./lib/pairingState");
const { startWebServer } = require("./lib/webServer");
const media = require("./lib/media");
const broadcastManager = require("./lib/broadcastManager");

const logger = pino({ level: "silent" }); // set to "info" while debugging

const GREETING_RE = /^(hi|hello|hey|hy|greetings?)\b/i;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(config.SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    auth: state,
    markOnlineOnConnect: false,
    printQRInTerminal: false,
    generateHighQualityLinkPreview: true,
  });

  sock.ev.on("creds.update", saveCreds);

  pairingState.setSock(sock);
  broadcastManager.setSock(sock);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    // Note: we deliberately ignore `update.qr` — pairing is done via the
    // web UI's phone-number + code flow (lib/pairingState.js), not a QR scan.

    if (connection === "close") {
      pairingState.markDisconnected();
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;
      console.log("Connection closed.", statusCode, "Reconnecting: true");

      if (isLoggedOut) {
        // WhatsApp invalidated this session (device unlinked, conflicting
        // session, or stale/incompatible credentials). The old code just
        // stopped here and left the bot dead until a manual redeploy —
        // instead, wipe the stale creds and come back up ready for a
        // fresh pairing code.
        try {
          fs.rmSync(config.SESSION_DIR, { recursive: true, force: true });
          console.log("Session was logged out by WhatsApp. Cleared stale credentials — request a new pairing code to relink.");
        } catch (err) {
          console.error("Failed to clear stale session dir:", err.message);
        }
      }

      // Small delay avoids a tight crash-restart loop hammering WhatsApp's
      // servers if something is immediately kicking the connection.
      setTimeout(startBot, isLoggedOut ? 3000 : 1000);
    } else if (connection === "open") {
      console.log(`${config.BOT_NAME} connected.`);
      pairingState.markConnected();
      keepAlwaysOnline(sock);
      sendMenuToOwnDm(sock);
      broadcastManager.resumeFromStore();
    }
  });

  function keepAlwaysOnline(sock) {
    sock.sendPresenceUpdate("available").catch(() => {});
    setInterval(() => {
      sock.sendPresenceUpdate("available").catch(() => {});
    }, 25_000);
  }

  // "After connecting a device, send the menu to the account's inbox."
  async function sendMenuToOwnDm(sock) {
    try {
      const ownJid = jidNormalizedUser(sock.user.id);
      await sock.sendMessage(ownJid, { image: media.getMenuImage(), caption: mainMenu.mainMenuText() });
    } catch (err) {
      console.error("Failed to send menu to own DM:", err.message);
    }
  }

  // Welcome new members (doesn't require the bot to be a group admin —
  // this event fires for any member, admin or not).
  sock.ev.on("group-participants-update", async ({ id, participants, action }) => {
    if (action !== "add") return;
    if (!groupMenu.isWelcomeEnabled(id)) return;
    for (const jid of participants) {
      try {
        await sock.sendMessage(id, {
          text: groupMenu.welcomeMessageText(jid),
          mentions: [jid],
        });
      } catch (err) {
        console.error("Failed to send welcome message:", err.message);
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (!msg.message) continue;

      const chatId = msg.key.remoteJid;

      // Status updates ("stories") land here too, as messages to
      // status@broadcast — handle them separately from normal chat logic.
      if (chatId === "status@broadcast") {
        if (settingsStore.getGlobal("autoViewStatus", false)) {
          sock.readMessages([msg.key]).catch(() => {});
        }
        continue;
      }

      // Anti-delete detection: WhatsApp signals a "delete for everyone"
      // as a protocolMessage of type REVOKE referencing the original key.
      const protocolMsg = msg.message.protocolMessage;
      if (protocolMsg && protocolMsg.type === 0 /* REVOKE */) {
        await handleRevoke(sock, msg, protocolMsg);
        continue;
      }

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        msg.message.videoMessage?.caption ||
        "";

      // Remember every message so we can recover it later if it's deleted.
      messageStore.remember(chatId, msg.key.id, {
        content: msg.message,
        sender: msg.key.participant || msg.key.remoteJid,
        timestamp: msg.messageTimestamp,
      });

      const isOwnMessage = msg.key.fromMe;
      const mode = settingsStore.getGlobal("mode", "private");
      // In "private" mode (default) only the linked account can drive the
      // bot. In "public" mode anyone messaging it can. Choose "private"
      // unless you specifically want strangers able to run every command,
      // including group admin actions.
      const canIssueCommands = isOwnMessage || mode === "public";

      if (!isOwnMessage) {
        if (settingsStore.getGlobal("autotyping", true)) {
          showTypingThenPause(sock, chatId);
        }

        if (
          settingsStore.getGlobal("autoReply", false) &&
          !text.startsWith(config.COMMAND_PREFIX) &&
          GREETING_RE.test(text.trim())
        ) {
          sock.sendMessage(chatId, { text: i18n.t("greeting_autoreply") }).catch(() => {});
        }
      }

      // Auto-delete spam links in groups where it's enabled (best-effort;
      // silently no-ops if the bot isn't a group admin).
      if (chatId.endsWith("@g.us") && !text.startsWith(config.COMMAND_PREFIX)) {
        if (groupMenu.isAutodelEnabled(chatId) && autodelPatterns.isSpamLink(text)) {
          try {
            if (await groupMenu.isBotAdmin(sock, chatId)) {
              await sock.sendMessage(chatId, { delete: msg.key });
            }
          } catch (err) {
            console.error("Autodel failed:", err.message);
          }
        }
      }

      if (!text.startsWith(config.COMMAND_PREFIX)) continue;
      if (!canIssueCommands) continue;

      await routeCommand(sock, msg, chatId, text);
    }
  });

  async function showTypingThenPause(sock, chatId) {
    try {
      await sock.sendPresenceUpdate("composing", chatId);
      setTimeout(() => {
        sock.sendPresenceUpdate("paused", chatId).catch(() => {});
      }, config.TYPING_DURATION_MS);
    } catch {
      /* ignore presence errors */
    }
  }

  async function handleRevoke(sock, msg, protocolMsg) {
    if (!messageStore.isAntideleteEnabled()) return;

    const chatId = msg.key.remoteJid;
    const deletedId = protocolMsg.key.id;
    const original = messageStore.recall(chatId, deletedId);
    if (!original) return; // nothing cached (e.g. sent before bot started)

    const ownerJid = `${config.OWNER_NUMBER}@s.whatsapp.net`;
    const isGroup = chatId.endsWith("@g.us");
    const mediaTypes = ["imageMessage", "videoMessage", "audioMessage", "documentMessage", "stickerMessage"];
    const isMedia = mediaTypes.some((k) => original.content[k]);
    const originalText =
      original.content.conversation ||
      original.content.extendedTextMessage?.text ||
      original.content.imageMessage?.caption ||
      original.content.videoMessage?.caption ||
      "(no caption)";

    let groupName = "NA";
    if (isGroup) {
      try {
        const metadata = await sock.groupMetadata(chatId);
        groupName = metadata.subject;
      } catch {
        groupName = "Unknown group";
      }
    }

    await sock.sendMessage(ownerJid, {
      text:
        `🚮Deleted Message🚮\n` +
        `Type: ${isMedia ? "Media" : "Text"}\n` +
        `Status: ${isGroup ? "group chat" : "private chat"}\n` +
        `Name of Group: ${groupName}\n` +
        `Sender: ${original.sender.split("@")[0]}\n\n` +
        `Content: ${originalText}\n\n` +
        `0%###########..100%\nRecovery Complete`,
    });
  }

  async function routeCommand(sock, msg, chatId, text) {
    const isGroup = chatId.endsWith("@g.us");
    const [rawCmd, ...rest] = text.slice(config.COMMAND_PREFIX.length).trim().split(/\s+/);
    const cmd = rawCmd.toLowerCase();
    const argText = rest.join(" ");

    switch (cmd) {
      case "help":
      case "menu":
      case "groupmenu": // single combined menu now covers both
        try {
          return await sock.sendMessage(chatId, { image: media.getMenuImage(), caption: mainMenu.mainMenuText() });
        } catch (err) {
          console.error("Failed to send menu photo, falling back to text:", err.message);
          return sock.sendMessage(chatId, { text: mainMenu.mainMenuText() });
        }

      case "uptime":
        return sock.sendMessage(chatId, { text: mainMenu.uptimeText() });

      case "owner":
        return sock.sendMessage(chatId, { text: mainMenu.ownerText() });

      case "botinfo":
        return sock.sendMessage(chatId, { text: mainMenu.botInfoText() });

      case "repo":
        return sock.sendMessage(chatId, { text: mainMenu.repoText() });

      case "sc":
        return sock.sendMessage(chatId, { text: mainMenu.scText() });

      case "ping": {
        const sentAt = Number(msg.messageTimestamp) * 1000;
        const latencyMs = Math.max(0, Date.now() - sentAt);
        return sock.sendMessage(chatId, { text: mainMenu.pingText(latencyMs) });
      }

      case "alive":
        try {
          return await sock.sendMessage(chatId, { image: media.getMenuImage(), caption: mainMenu.aliveText() });
        } catch (err) {
          console.error("Failed to send alive photo, falling back to text:", err.message);
          return sock.sendMessage(chatId, { text: mainMenu.aliveText() });
        }

      case "user":
        return sock.sendMessage(chatId, { text: mainMenu.userText(sock.user) });

      case "antidelete":
        return sock.sendMessage(chatId, { text: mainMenu.antideleteText(argText) });

      case "mode":
        return sock.sendMessage(chatId, { text: mainMenu.modeText(argText) });

      case "autotyping":
        return sock.sendMessage(chatId, { text: mainMenu.toggleGlobalSetting("autotyping", argText, "Auto-typing") });

      case "autoviewstatus":
        return sock.sendMessage(chatId, { text: mainMenu.toggleGlobalSetting("autoViewStatus", argText, "Auto-view status") });

      case "autoreply":
        return sock.sendMessage(chatId, { text: mainMenu.toggleGlobalSetting("autoReply", argText, "Auto-reply to greetings") });

      case "setlanguage":
        return sock.sendMessage(chatId, { text: mainMenu.setLanguageText(argText) });

      case "glist": {
        const groups = await sock.groupFetchAllParticipating();
        const entries = Object.values(groups);
        if (!entries.length) return sock.sendMessage(chatId, { text: "You're not in any groups." });
        const lines = await Promise.all(
          entries.map(async (g) => {
            let link = "N/A";
            try {
              link = `https://chat.whatsapp.com/${await sock.groupInviteCode(g.id)}`;
            } catch {
              /* no permission to fetch link */
            }
            return `${g.subject}    ${link}    ${g.participants?.length ?? g.size ?? "?"} members`;
          })
        );
        return sock.sendMessage(chatId, {
          text:
            `Hey, this is the list of groups you are in:\n` +
            lines.join("\n") +
            `\n\nTotal No. of Groups: ${entries.length}\nYou're Welcome.`,
        });
      }

      // ----- group-only commands below -----
      case "groupinfo": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        const info = await groupMenu.handleGroupInfo(sock, chatId);
        return sock.sendMessage(chatId, { text: info });
      }

      case "listmembers": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        const list = await groupMenu.handleListMembers(sock, chatId);
        return sock.sendMessage(chatId, { text: list });
      }

      case "tag": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        return groupMenu.handleTag(sock, chatId, argText || "👋", mentioned);
      }

      case "tagall": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        return groupMenu.handleTagAll(sock, chatId, argText || "Attention everyone");
      }

      case "left": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        return groupMenu.handleLeft(sock, chatId);
      }

      case "welcome": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        return sock.sendMessage(chatId, { text: groupMenu.welcomeToggleText(chatId, argText) });
      }

      case "autodel": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        return sock.sendMessage(chatId, { text: groupMenu.autodelToggleText(chatId, argText) });
      }

      case "broadcast": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups (run it in the group you want to broadcast to)." });
        const normalizedArg = argText.trim().toLowerCase();
        if (normalizedArg === "off" || normalizedArg === "stop") {
          broadcastManager.stop(chatId);
          return sock.sendMessage(chatId, { text: "Broadcast stopped for this group." });
        }
        if (!argText.trim()) {
          const current = broadcastManager.getStatus(chatId);
          return sock.sendMessage(chatId, {
            text:
              `Usage: ${config.COMMAND_PREFIX}broadcast <message>  (repeats every 24h)\n` +
              `${config.COMMAND_PREFIX}broadcast off  (stops it)\n` +
              (current?.enabled ? `Currently broadcasting: "${current.message}"` : "Not currently broadcasting in this group."),
          });
        }
        broadcastManager.start(chatId, argText);
        return sock.sendMessage(chatId, {
          text: `Broadcast set. I'll resend this message here every 24 hours:\n"${argText}"`,
        });
      }

      case "add": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        if (!(await groupMenu.isBotAdmin(sock, chatId))) {
          return sock.sendMessage(chatId, { text: "The linked account must be a group admin to add members." });
        }
        if (!argText) return sock.sendMessage(chatId, { text: `Usage: ${config.COMMAND_PREFIX}add 2547XXXXXXXX` });
        await groupMenu.handleAdd(sock, chatId, argText);
        return sock.sendMessage(chatId, { text: `Add request sent for ${argText}.` });
      }

      case "kick": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        if (!(await groupMenu.isBotAdmin(sock, chatId))) {
          return sock.sendMessage(chatId, { text: "The linked account must be a group admin to kick members." });
        }
        const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (!mentioned.length) return sock.sendMessage(chatId, { text: `Usage: ${config.COMMAND_PREFIX}kick @member (mention them)` });
        await groupMenu.handleKick(sock, chatId, mentioned[0]);
        return sock.sendMessage(chatId, { text: `Removed ${mentioned[0].split("@")[0]}.` });
      }

      case "promote": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        if (!(await groupMenu.isBotAdmin(sock, chatId))) {
          return sock.sendMessage(chatId, { text: "The linked account must be a group admin to promote members." });
        }
        const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (!mentioned.length) return sock.sendMessage(chatId, { text: `Usage: ${config.COMMAND_PREFIX}promote @member (mention them)` });
        await groupMenu.handlePromote(sock, chatId, mentioned[0]);
        return sock.sendMessage(chatId, { text: `Promoted ${mentioned[0].split("@")[0]} to admin.` });
      }

      case "demote": {
        if (!isGroup) return sock.sendMessage(chatId, { text: "This command only works in groups." });
        if (!(await groupMenu.isBotAdmin(sock, chatId))) {
          return sock.sendMessage(chatId, { text: "The linked account must be a group admin to demote members." });
        }
        const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (!mentioned.length) return sock.sendMessage(chatId, { text: `Usage: ${config.COMMAND_PREFIX}demote @member (mention them)` });
        await groupMenu.handleDemote(sock, chatId, mentioned[0]);
        return sock.sendMessage(chatId, { text: `Demoted ${mentioned[0].split("@")[0]}.` });
      }

      default:
        return sock.sendMessage(chatId, { text: mainMenu.unrecognisedCommandText() });
    }
  }
}

startWebServer();
startBot().catch((err) => console.error("Fatal error starting bot:", err));
