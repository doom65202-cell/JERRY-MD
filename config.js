module.exports = {
  BOT_NAME: "JERRY MD",
  OWNER_NAME: "Master G", // display name used in .owner / .sc — update if you'd rather show something else
  OWNER_NUMBER: "254759083715", // stored without '+' — Baileys JIDs use country code + number
  BOT_INFO: "Jerry MD is a simple whatsapp assistant that help with small tasks",
  REPO_URL: "https://github.com/YOUR-USERNAME/marv-c-v1", // update after you push your own repo
  COMMAND_PREFIX: ".",
  TYPING_DURATION_MS: 15000, // 15 seconds of "typing..." after receiving a message (when autotyping is on)
  SESSION_DIR: "./data/session",
  ANTIDELETE_STORE: "./data/antidelete_store.json",
  DEFAULT_LANGUAGE: "english",

  // --- Linking method ---
  // "qr"      -> scan a QR code (default Baileys flow)
  // "pairing" -> get a short code and enter it on your phone instead
  LINK_METHOD: process.env.LINK_METHOD || "pairing",
  // The WhatsApp number you're LINKING THE BOT TO, digits only, country
  // code first, no '+', no spaces/dashes (e.g. "254759083715").
  // Can be overridden with an env var so you don't have to hardcode it.
  LINK_NUMBER: process.env.LINK_NUMBER || "254759083715",
};
