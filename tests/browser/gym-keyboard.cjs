// The original journeys describe the Windows/Linux bindings. Exercise the
// corresponding Mac bindings when Playwright runs on macOS.
function sparkKey(key) {
  if (process.platform!=="darwin") return key;
  if (key==="Alt+ArrowUp") return "Control+u";
  if (key==="Alt+ArrowDown") return "Control+d";
  return key.replace(/^Alt\+/,"Control+");
}
module.exports={sparkKey};
