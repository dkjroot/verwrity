// The original journeys describe the Windows/Linux bindings. Exercise the
// corresponding Mac bindings when Playwright runs on macOS.
function sparkKey(key) {
  if (process.platform!=="darwin") return key;
  if (key==="Alt+ArrowUp") return "Control+u";
  if (key==="Alt+ArrowDown") return "Control+d";
  return key.replace(/^Alt\+/,"Control+");
}
// A cold start imports the catalogue. Wait only for the loading state to
// clear so that subsequent key presses reach the actual game.
async function pressSpark(page,key) {
  await page.keyboard.press(sparkKey(key));
  if (key === "Alt+g" || key === "Control+Shift+Space") {
    await page.locator("[data-gym-open][aria-busy=true]").waitFor({state:"detached"});
  }
}
module.exports={sparkKey, pressSpark};
