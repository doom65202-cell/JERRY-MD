const express = require("express");
const config = require("../config");
const pairingState = require("./pairingState");
const { getUptimeString } = require("./uptime");

function startWebServer() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));

  app.get("/", (req, res) => {
    res.type("html").send(renderPage());
  });

  app.post("/pair", async (req, res) => {
    const phone = (req.body.phone || "").trim();
    try {
      await pairingState.requestCode(phone);
    } catch (err) {
      return res.type("html").send(renderPage(err.message));
    }
    res.redirect("/");
  });

  // Polled by the page's JS every few seconds so the code/status updates
  // without a full reload, and by the external keep-alive pinger.
  app.get("/status", (req, res) => {
    res.json(pairingState.getStatus());
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Web server listening on port ${port}`));
}

function renderPage(errorMessage) {
  const status = pairingState.getStatus();

  let body;
  if (status.connected) {
    body = `
      <div class="card success">
        <h1>✅ Connected</h1>
        <p>${config.BOT_NAME} is linked and online.</p>
        <p class="meta">Uptime: ${getUptimeString()}</p>
      </div>`;
  } else if (status.registered) {
    // Saved session exists but the socket hasn't reported "open" yet
    // (e.g. just restarted) — no need to re-pair, just reconnecting.
    body = `
      <div class="card">
        <h1>🔄 Reconnecting…</h1>
        <p>Using the saved session. This page will refresh automatically.</p>
      </div>
      <script>setTimeout(() => location.reload(), 5000);</script>`;
  } else if (status.code) {
    body = `
      <div class="card">
        <h1>Enter this code in WhatsApp</h1>
        <p class="meta">WhatsApp → Linked Devices → Link a Device → Link with phone number instead</p>
        <div class="code" id="code">${formatCode(status.code)}</div>
        <p class="meta" id="renew-note">Renews automatically if not used in time.</p>
      </div>
      <script>
        async function poll() {
          const res = await fetch('/status');
          const s = await res.json();
          if (s.connected) { location.reload(); return; }
          if (s.code) document.getElementById('code').textContent = s.code.replace(/[^A-Za-z0-9]/g, '').match(/.{1,4}/g).join('-');
          setTimeout(poll, 4000);
        }
        setTimeout(poll, 4000);
      </script>`;
  } else {
    body = `
      <div class="card">
        <h1>${config.BOT_NAME}</h1>
        <p>Enter your WhatsApp number (with country code, digits only) to generate a pairing code.</p>
        ${errorMessage ? `<p class="error">${escapeHtml(errorMessage)}</p>` : ""}
        <form method="POST" action="/pair">
          <input type="text" name="phone" placeholder="2547XXXXXXXX" pattern="[0-9]{8,15}" required />
          <button type="submit">Get pairing code</button>
        </form>
      </div>`;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.BOT_NAME}</title>
  <style>
    body { font-family: -apple-system, system-ui, sans-serif; background: #0b141a; color: #e9edef;
           display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    .card { background: #202c33; border-radius: 12px; padding: 32px; max-width: 380px; width: 100%; text-align: center; }
    .card.success { border: 1px solid #00a884; }
    h1 { font-size: 20px; margin: 0 0 12px; }
    p { font-size: 14px; line-height: 1.5; color: #aebac1; margin: 0 0 12px; }
    .meta { font-size: 12px; }
    .error { color: #f15c6d; }
    .code { font-size: 28px; letter-spacing: 4px; font-weight: 700; background: #111b21;
             border-radius: 8px; padding: 16px; margin: 16px 0; color: #00a884; }
    input { width: 100%; box-sizing: border-box; padding: 10px; border-radius: 8px; border: 1px solid #3b4a54;
            background: #111b21; color: #e9edef; font-size: 14px; margin-bottom: 12px; }
    button { width: 100%; padding: 10px; border-radius: 8px; border: none; background: #00a884;
             color: #111b21; font-weight: 600; font-size: 14px; cursor: pointer; }
    button:hover { background: #06cf9c; }
  </style>
</head>
<body>
  ${body}
</body>
</html>`;
}

function formatCode(code) {
  const clean = code.replace(/[^A-Za-z0-9]/g, "");
  return clean.match(/.{1,4}/g).join("-");
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

module.exports = { startWebServer };
