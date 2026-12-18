// Isolated Chromium profile. No live employer, site, API or personal browser.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const base = path.resolve(import.meta.dirname, "..");
const ext = path.join(base, "dist");
const preview = pathToFileURL(path.join(base, "preview/index.html")).href;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "rating-check-"));
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium", headless: true,
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
});
const errors = [], requests = [];
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const permissions = await worker.evaluate(() => chrome.permissions.getAll());
  assert.deepEqual(permissions, {origins: [], permissions: ["sidePanel"]});
  assert.equal((await worker.evaluate(() => chrome.sidePanel.getPanelBehavior())).openPanelOnActionClick, true);
  const manifest = JSON.parse(fs.readFileSync(path.join(ext, "manifest.json"), "utf8"));
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.name, "GhostProof");
  for (const file of ["LICENSE", "sidepanel/fonts/OFL.txt"]) {
    const notice = fs.readFileSync(path.join(ext, file), "utf8");
    const html = fs.readFileSync(path.join(base, "preview/index.html"), "utf8");
    assert.ok(html.includes(notice.replaceAll("&", "&amp;").replaceAll("<", "&lt;")));
  }
  assert.deepEqual(manifest.permissions, ["sidePanel"]);
  for (const key of ["host_permissions", "optional_host_permissions", "optional_permissions",
    "externally_connectable", "web_accessible_resources", "oauth2"]) {
    assert.equal(manifest[key], undefined, key);
  }
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
  await context.route(/^https?:/, (route) => {
    requests.push(new URL(route.request().url()).origin);
    return route.abort();
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.emulateMedia({reducedMotion: "reduce"});
  const elements = (id) => p.locator("#" + id);
  const txt = id => elements(id).innerText();
  const verifyFit = async () => {
    const clipped = await p.evaluate(() => Array.from(document.querySelectorAll(
      "html,body,.summary,.identity,.lead,button,.grid,.prices,summary,select,output"
    )).filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.tagName));
    assert.deepEqual(clipped, []);
  };
  let screens = 0;
  for (const [url, width] of [
    [new URL(manifest.side_panel.default_path, worker.url()).href, 320],
    [preview, 390], [preview, 760], [preview, 1280],
  ]) {
    await p.setViewportSize({width, height: 820});
    await p.goto(url);
    await elements("app").waitFor({state:"visible"});
    await p.evaluate(() => document.fonts.ready.then(() => true));
    assert.equal(await p.locator('textarea, input:not([type="checkbox"]), [contenteditable], form, iframe, a[href]').count(), 0);
    assert.equal(await p.locator("#scenario option").count(), 10);
    assert.equal(await txt("letter"), "B");
    assert.match(await txt("reason"), /each \$5,000 below/);
    assert.equal(await p.getByRole("button", { name: "Base pay 34 / 40 85%" }).count(), 1);
    assert.match(await txt("context"), /6 of 8/);
    assert.match(await txt("proof"), /34 of 40/);
    assert.equal(await p.locator(".grid .met").count(),34);
    assert.equal(await p.locator(".grid .missing").count(),4);
    assert.equal(await p.locator(".grid .below").count(),2);
    await p.locator(".trace summary").focus();
    await p.keyboard.press("Enter");
    assert.match(await txt("proof"), /Aug 4, 2026/);
    assert.match(await txt("proof"), /Sep 6, 2026/);
    assert.match(await txt("proof"), /a gap of \$5,000/);
    await verifyFit();
    for (const [field, detail] of Object.entries({
      opening: "All 40", process: "four-hour", update: "day 18", decision: "day 35", pay: "$65,000",
    })) {
      const b = p.locator('[data-field="' + field + '"]');
      await b.focus();
      await p.keyboard.press("Enter");
      assert.equal(await b.getAttribute("aria-pressed"), "true");
      assert.ok((await txt("proof")).includes(detail));
      await verifyFit();
    }
    await elements("scenario").selectOption("before");
    assert.equal(await p.locator(".trace").count(), 0);
    assert.match(await txt("proof"), /37 of 40/);
    await elements("compare").click();
    assert.equal(await txt("letter"), "A");
    assert.match(await txt("proof"), /38 of 40/);
    assert.doesNotMatch(await txt("proof"), /65,000/);
    await elements("compare").click();
    assert.equal(await txt("letter"), "B");
    for (const id of ["unmatched", "dispute", "uncertain", "conflict", "custody", "expired", "absent"]) {
      await elements("scenario").selectOption(id);
      assert.equal(await elements("letter").textContent(), "");
      assert.equal(await elements("letter").getAttribute("aria-label"), null);
      assert.equal(await p.locator(".grid,.rows,.proof").count(), 0);
      assert.equal(await txt("reason"), "No grade");
      if (id === "absent") assert.match(await txt("record"), /Participation is voluntary/);
      assert.equal(await txt("reviewed"), "");
      assert.doesNotMatch(await txt("record"), /65,000|34 of|38 of/);
      await verifyFit();
      await p.locator(".hold button").click();
      assert.equal(await txt("letter"), "B");
    }
    await p.locator("#worksheet summary").click();
    assert.match(await txt("time"), /60 minutes over/);
    for (const flag of ["required","samePath","allTime"]) {
      await elements(flag).uncheck();
      assert.doesNotMatch(await txt("time"), /over the limit/);
      await elements(flag).check();
      assert.match(await txt("time"), /60 minutes over/);
    }
    await p.locator("#method summary").click();
    assert.match(await txt("method"), /95%/);
    await verifyFit();
    assert.equal(await p.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.deepEqual(await p.evaluate(() => indexedDB.databases()), []);
    assert.deepEqual(await p.evaluate(() => caches.keys()), []);
    screens++;
  }
  assert.deepEqual(await context.cookies(), []);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({permissions, screens, scenarios:10, checks:5, externalRequests:0, errors:0}));
} finally {
  await context.close();
  fs.rmSync(profile, {recursive:true, force:true});
}
