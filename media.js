const fs = require("fs");
const path = require("path");

const MENU_IMAGE_PATH = path.join(__dirname, "..", "assets", "jerry.jpg");
let cachedBuffer = null;

// Cached so we don't re-read from disk on every .menu/.alive call.
function getMenuImage() {
  if (!cachedBuffer) {
    cachedBuffer = fs.readFileSync(MENU_IMAGE_PATH);
  }
  return cachedBuffer;
}

module.exports = { getMenuImage };
