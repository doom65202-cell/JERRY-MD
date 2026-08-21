const RENEW_INTERVAL_MS = 60_000; // WhatsApp pairing codes are short-lived; refresh before they expire

let currentSock = null;
let phoneNumber = null;
let code = null;
let codeGeneratedAt = null;
let connected = false;
let renewTimer = null;
let lastError = null;

function setSock(sock) {
  currentSock = sock;
  // A fresh socket means we're not connected yet under it.
  connected = false;
}

function isRegistered() {
  return currentSock?.authState?.creds?.registered === true;
}

function markConnected() {
  connected = true;
  code = null;
  lastError = null;
  clearRenewTimer();
}

function markDisconnected() {
  connected = false;
}

function clearRenewTimer() {
  if (renewTimer) {
    clearInterval(renewTimer);
    renewTimer = null;
  }
}

// Requests a fresh pairing code for `number` and starts (or restarts) the
// 60-second auto-renewal loop. Renewal stops on its own once `connected`
// becomes true or the device becomes registered.
async function requestCode(number) {
  if (!currentSock) throw new Error("Bot isn't ready yet — wait a few seconds and try again.");
  if (isRegistered()) throw new Error("This bot is already linked to a WhatsApp account.");

  phoneNumber = number.replace(/[^0-9]/g, "");
  if (phoneNumber.length < 8) throw new Error("Enter a full phone number with country code, digits only.");

  code = await currentSock.requestPairingCode(phoneNumber);
  codeGeneratedAt = Date.now();
  lastError = null;

  clearRenewTimer();
  renewTimer = setInterval(async () => {
    if (connected || isRegistered()) {
      clearRenewTimer();
      return;
    }
    try {
      code = await currentSock.requestPairingCode(phoneNumber);
      codeGeneratedAt = Date.now();
      lastError = null;
    } catch (err) {
      lastError = err.message;
    }
  }, RENEW_INTERVAL_MS);

  return code;
}

function getStatus() {
  return {
    connected,
    registered: isRegistered(),
    code,
    phoneNumber,
    codeGeneratedAt,
    renewIntervalMs: RENEW_INTERVAL_MS,
    lastError,
  };
}

module.exports = { setSock, requestCode, markConnected, markDisconnected, getStatus, isRegistered };
