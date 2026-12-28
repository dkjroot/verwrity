// Run with the path to an installed runtime's interpreter, outside the checkout.
const {chromium} = require("playwright");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {createInterface} = require("node:readline");
const {mkdtemp, rm, readFile} = require("node:fs/promises");
const {tmpdir} = require("node:os");
const {join, resolve} = require("node:path");
const assert = require("node:assert/strict");
const executable = resolve(process.argv[2]);
const fixture = `
from pathlib import Path
import secrets, threading, sys
from werkzeug.serving import make_server
from verwrity.desktop import create_desktop_app
from verwrity.desktop_library import prepare
from unittest.mock import Mock
home = Path.cwd()
def start_writing(destination):
    destination.mkdir(mode=0o700, parents=True)
    return True
assert prepare(home, Mock(), start_writing)
with make_server("127.0.0.1", int(sys.argv[1]), lambda env, start: app(env,start), threaded=True) as httpd:
    app = create_desktop_app(home, secrets.token_bytes(32), httpd.server_port)
    thread = threading.Thread(target=httpd.serve_forever)
    thread.start()
    print(httpd.server_port, flush=True)
    sys.stdin.readline()
    httpd.shutdown()
    thread.join()
`;
(async()=>{
  const home = await mkdtemp(join(tmpdir(),"Test library β "));
  const browser = await chromium.launch();
  let child, port = 0;
  async function start(python=executable){
    child=spawn(python,["-I","-B","-c",fixture,String(port)],{cwd:home,stdio:["pipe","pipe","inherit"]});
    const lines=createInterface({input:child.stdout});
    for await(const line of lines) {
      assert.match(line,/^\d+$/);
      port=Number(line);
      return "http://127.0.0.1:"+port;
    }
    throw Error("The installed interpreter did not start.");
  }
  async function stop(){
    if(!child || child.exitCode!==null) return;
    const done=once(child,"exit");
    child.stdin.end("\n");
    const [code]=await done;
    assert.equal(code,0);
  }
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const url=await start();
    await page.goto(url + "/help#licences");
    const about=page.locator("#licences");
    await about.getByText("WordNet thesaurus", {exact:true}).click();
    assert.match(await about.locator("details[open] pre").innerText(), /Princeton University/);
    assert.match(await about.innerText(), /Verwrity-[a-f0-9]{12}-source\.tar\.gz/);
    await about.getByRole("link",{name:"Third-party credits"}).click();
    await page.waitForURL("**/help/licences/credits");
    assert.match(await page.locator("body").innerText(), /pypdfium2/);
    await page.goto(url);
    await page.locator("#start-dialog form[action$='/project/new'] button").click();
    await page.locator("#app-dialog input:visible").fill("Rehearsal");
    await page.getByRole("button",{name:"Create and save"}).click();
    await page.waitForFunction(()=>document.querySelector(".project-name")?.textContent==="Rehearsal");
    await page.locator(".settings-menu > summary").click();
    await page.locator("[data-ai-models-open]").click();
    const settings=page.locator("#ai-models-dialog");
    await settings.locator('[data-ai-tab="tts"]').click();
    assert.equal(await settings.locator('[value="edge_tts"]').count(),0);
    const terms=page.locator("#model-licence");
    for(const [tab,button,licence] of [["tts","kokoro","Apache 2.0"],["stt","stt","MIT"],["ocr","ocr-model","Apache 2.0"]]){
      await settings.locator('[data-ai-tab="'+tab+'"]').click();
      await settings.locator("[data-"+button+"-download]").click();
      await terms.waitFor();
      assert((await terms.innerText()).includes(licence));
      const accept=terms.locator('[value="download"]');
      assert(await accept.isDisabled());
      await terms.locator("input").check();
      assert(await accept.isEnabled());
      await terms.locator('[value="cancel"]').click();
      await terms.waitFor({state:"hidden"});
    }
    await settings.evaluate(dialog=>dialog.close());
    const editor=page.locator(".ProseMirror");
    await editor.focus();
    await page.keyboard.type("Named text.");
    await page.locator("[data-file-operations]").click();
    await Promise.all([page.waitForResponse(r=>r.url().endsWith("/project/library-save")&&r.ok()),
      page.locator("#save-project-form button[type=submit]").click()]);
    await page.keyboard.press("Escape");
    await editor.focus();
    await page.keyboard.press(process.platform==="darwin"?"Meta+ArrowDown":"Control+End");
    await page.keyboard.type(" Further changes.");
    assert(await page.evaluate(()=>window.verwritySaveActiveScene()));
    await page.close();
    await stop();
    assert.equal(await start(process.argv[3] ? resolve(process.argv[3]) : executable),url);
    const reopened=await browser.newPage();
    reopened.setDefaultTimeout(10000);
    await reopened.goto(url);
    if(await reopened.locator("#start-dialog[open]").count()) {
      await reopened.locator("#start-dialog select").first().selectOption({index:1});
      await reopened.locator("#start-dialog form[action$='/project/library-open'] button").click();
    }
    await reopened.locator("[data-recovery-dialog] form").first().locator("button").click();
    await reopened.waitForFunction(()=>window.verwrityEditor?.getText()==="Named text. Further changes.");
    await reopened.locator("[data-file-operations]").click();
    const [download]=await Promise.all([reopened.waitForEvent("download"),reopened.locator("[data-private-backup]").click()]);
    assert.match(download.suggestedFilename(),/PRIVATE/);
    assert.equal((await readFile(await download.path())).subarray(0,2).toString(),"PK");
    assert.deepEqual(errors,[]);
    console.log("PASS: installed browser, named save, restart, recovery and private backup.");
  } finally {
    await browser.close();
    await stop();
    await rm(home,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
