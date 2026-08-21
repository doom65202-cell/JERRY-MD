# MARV-C V1

A personal WhatsApp assistant bot built on [Baileys](https://github.com/WhiskeySockets/Baileys) (multi-device, no official Meta API needed).

## ⚠️ Before you deploy
Baileys connects through WhatsApp's unofficial web-multi-device protocol.
This is against WhatsApp's Terms of Service. It's widely used for personal
bots like this one, but there's a real chance the linked number gets rate
limited or banned — especially if you use `kick`/`add` a lot in groups.
Use a secondary number if you can, not your primary one.

## What it does
- Keeps the linked account showing "online" continuously.
- Shows "typing…" for ~15 seconds whenever a message comes in.
- Commands start with `.` (e.g. `.menu`).
- **Main menu** (`.menu` / `.help`): uptime, owner info, bot info, repo link,
  `.sc` (repo + owner + "Enjoy"), anti-delete toggle.
- **Group menu** (`.groupmenu`): group info, member list, tag/tag-all,
  leave group, and admin-only add/kick.
- **Anti-delete**: when turned on, if anyone deletes a message in a chat
  the bot has seen, it forwards the original content to the owner's DM.

## Setup

1. Install [Node.js](https://nodejs.org) 18+.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Edit `config.js`:
   - `REPO_URL` → point it at your own GitHub repo once you push this code.
   - `OWNER_NUMBER` / `OWNER_NAME` are already set from your spec.
4. Start the bot:
   ```bash
   npm start
   ```
5. A QR code prints in the terminal. Open WhatsApp on your phone →
   **Settings → Linked Devices → Link a Device** → scan it.
6. Session credentials are saved under `data/session/` so you don't have
   to re-scan on every restart. **Never commit this folder or share it —
   it's equivalent to your WhatsApp login.**

## Deploying for free (24/7)
Same free-tier options the project you referenced uses:
- **Render** – background worker (not a web service, since this isn't an HTTP server), free tier sleeps after inactivity unless you're on a paid plan or add a keep-alive ping.
- **Railway / Fly.io** – small free allowances, similar caveats.
- **Termux on an old Android phone** – run `npm start` inside `pm2` so it survives being backgrounded:
  ```bash
  npm install -g pm2
  pm2 start index.js --name marv-c
  ```
- **A cheap VPS** – most reliable, run the same `pm2` setup.

Whichever host you pick, `data/session/` must persist between restarts or
you'll have to re-scan the QR code every time.

## What's new in this round (JERRY MD rename)

- **Renamed** to **JERRY MD** everywhere (bot name, menu title, welcome text, `.alive`).
- **Bot photo**: `.menu`/`.help` and `.alive` now send your uploaded image (`assets/jerry.jpg`) with the text as the caption, instead of plain text. If the image ever fails to load for some reason, it falls back to text-only automatically so the bot never goes silent.
- **`.broadcast <message>`** (group-only, run inside the target group): sends the message once immediately, then automatically resends the same message to that group every 24 hours. `.broadcast off` (or `stop`) cancels it. Broadcast schedules persist across restarts — if the process restarts partway through the 24h window, it resumes counting down from where it left off rather than resetting.
- **Menu layout**: matches your exact pipe-divider style and footer format.

**Two label vs. command mismatches worth knowing about:** the menu now *displays* `.bot info` and `.auto view status` (with spaces, as you specified), but the actual commands you type still have to be `.botinfo` and `.autoviewstatus` (no space) — WhatsApp bot commands here are parsed by splitting on whitespace, so a literal space would break parsing. If you'd rather the menu text match the real command exactly, say so and I'll change the display strings back to no-space.

## What's new since the first version

- **One combined menu** (`.menu`/`.help`) covering both main and group commands, styled to match the requested layout.
- **`.ping`** — round-trip latency + progress-bar feedback.
- **`.alive`** — a quick "I'm alive" ping with the same progress-bar style.
- **`.uptime`** — now reads "Bot is up for: …".
- **`.user`** — shows the linked account's name and number.
- **`.glist`** — lists every group the linked account is in, with invite link and member count (link shows "N/A" if the bot doesn't have permission to fetch it).
- **`.autoviewstatus on/off`** — automatically marks contacts' status updates as viewed.
- **`.autoreply on/off`** — replies to plain greetings ("hi", "hello", "hey", "hy", "greetings") with a canned message.
- **`.autotyping on/off`** — toggle the "typing…" indicator (was always-on before).
- **`.mode private/public`** — `private` (default) means only the linked account can issue commands; `public` lets *anyone* messaging the bot issue commands, including group admin actions like kick/promote if the bot has admin rights. Use `public` carefully — it removes the owner-only protection entirely.
- **`.setlanguage <language>`** — switches core bot strings (menu boilerplate, unrecognised-command message, greeting auto-reply) into english, swahili, french, german, portuguese, arabic, russian, mandarin, or mexican (Mexican Spanish). These are best-effort translations, not professionally verified — worth a native-speaker check before relying on them for anything formal. Command names themselves stay in English.
- **`.promote` / `.demote`** — group admin management (bot must itself be a group admin).
- **`.welcome on/off`** (per group) — greets new members by mention. Doesn't require the bot to be a group admin.
- **`.autodel on/off`** (per group) — auto-deletes messages containing spam-style links (other WhatsApp group invites, `wa.me/message/` links, common ad-redirect patterns). Requires the bot to be a group admin to actually delete anything; edit `lib/autodelPatterns.js` to tune what counts as spam.
- **Richer anti-delete recovery**: now includes message type, chat type, group name, and sender number, not just the content.
- **Menu auto-sent to your own DM** the moment the bot connects (first pairing or any reconnect).
- **Unrecognised-command message** now matches the requested "Error!! Unidentified Command! 😒😒" format.
- **Owner display** in `.owner`/`.sc` is now "Master G --- +254759083715" — update `OWNER_NAME` in `config.js` if that name was a placeholder.

**Note on the menu title font:** WhatsApp text has no real seven-segment (digital clock) font — it isn't a font WhatsApp supports at all. The title uses bold Unicode styling (𝗠𝗔𝗥𝗩-𝗖 𝗔𝗨𝗧𝗢𝗠𝗔𝗧𝗜𝗢𝗡) instead, which is the closest consistently-rendering alternative across phones.

## Linking your WhatsApp account (pairing code, not QR)

This bot links via WhatsApp's **phone-number pairing code**, not a QR scan.
Open the bot's URL (locally: `http://localhost:3000`, on Render: your
`https://your-app.onrender.com` URL) in a browser:

1. You'll see a form asking for a phone number. Enter it with country code,
   digits only, no `+` or spaces (e.g. `2547XXXXXXXX`).
2. The page shows an 8-character code, grouped like `ABCD-1234`.
3. On your phone: **WhatsApp → Settings → Linked Devices → Link a Device →
   Link with phone number instead**, and type in the code.
4. If you don't enter it in time, the page automatically requests a new
   code every 60 seconds — just keep the tab open and use whichever code
   is currently showing.
5. Once linked, the page switches to "✅ Connected" and stops generating
   codes. No further action needed — the bot works in WhatsApp from here.

If the process ever restarts and the saved session is lost (see the Render
caveat below), the page automatically falls back to showing the phone-number
form again the next time you open it.

## Deploying on Render (free)

Render's Free instance type only exists for **Web Services** (not Background
Workers), and a free web service spins down after 15 minutes of no inbound
traffic — which also wipes the session on next restart. `index.js` runs a
tiny built-in HTTP server on `$PORT` for exactly this reason: it gives
Render something to route to, and gives you something to ping so the
service (and the WhatsApp connection) never goes idle long enough to sleep.

1. Push this project to a GitHub repo.
2. On [dashboard.render.com](https://dashboard.render.com), click **New →
   Web Service** and connect that repo.
3. Settings:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Deploy. Render assigns a public URL like `https://marv-c-v1.onrender.com`.
5. Open that URL in your browser and follow the pairing-code steps above.
6. **Set up a keep-alive ping** so it doesn't spin down: sign up free at
   [UptimeRobot](https://uptimerobot.com) or [cron-job.org](https://cron-job.org)
   and add an HTTP monitor hitting your Render URL every 10 minutes (must be
   under the 15-minute spin-down window).

**Trade-off to know going in:** even with pinging, Render can still restart
a free instance at any time, and every restart wipes the local
`data/session/` folder — so you may occasionally need to reopen the bot's
URL and pair again with a fresh code. If that's too disruptive, Oracle
Cloud's free VPS (see below) doesn't have this problem, since it's a real
persistent disk.

## Notes on the menu "buttons"
WhatsApp's multi-device clients frequently drop native interactive button
messages, so the menus here are plain numbered text — tapping isn't
required, you just send the listed `.command`. This is more reliable across
phones/WhatsApp versions than native buttons currently are.

## File structure
```
marv-c-v1/
├── index.js              # connection, presence, command router
├── config.js              # bot name, owner info, repo link, prefix
├── assets/
│   └── jerry.jpg            # bot photo, sent with .menu and .alive
├── commands/
│   ├── mainMenu.js         # combined menu text + main-menu command handlers
│   └── groupMenu.js        # group admin actions + per-group toggles
├── lib/
│   ├── pairingState.js       # pairing-code generation, renewal, connection status
│   ├── webServer.js          # the pairing web page + /status endpoint
│   ├── messageStore.js      # message cache + anti-delete toggle/state
│   ├── settingsStore.js     # persisted global + per-group on/off settings
│   ├── i18n.js               # .setlanguage translations
│   ├── autodelPatterns.js   # spam-link patterns used by .autodel
│   ├── broadcastManager.js  # 24h repeating .broadcast scheduler
│   ├── media.js               # loads the bot photo
│   └── uptime.js            # uptime formatter
└── data/                   # session + settings state (git-ignored)
```
