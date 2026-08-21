const startTime = Date.now();

function getUptimeString() {
  const diffMs = Date.now() - startTime;
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hours)}hrs${pad(minutes)}min${pad(seconds)}sec`;
}

module.exports = { getUptimeString };
