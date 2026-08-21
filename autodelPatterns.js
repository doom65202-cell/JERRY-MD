// Patterns used by ".autodel on" to auto-remove spam/unwanted links from a
// group (bot must be a group admin for the delete to actually succeed).
// Edit this list to tune what counts as "spam" for your groups.
const PATTERNS = [
  /chat\.whatsapp\.com\//i,      // other WhatsApp group invite links
  /wa\.me\/message\//i,           // private WhatsApp chat/click-to-chat links
  /[?&](zoneid|affid|clickid|campaign_id)=/i, // common ad-network tracking params
  /\b(bit\.ly|tinyurl\.com|cutt\.ly)\//i,     // generic link shorteners often used to mask spam
];

function isSpamLink(text) {
  if (!text) return false;
  return PATTERNS.some((re) => re.test(text));
}

module.exports = { isSpamLink, PATTERNS };
