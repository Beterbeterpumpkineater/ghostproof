// Build the Chrome side panel and the self-contained preview from the same inputs.
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";

const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, "src");
const out = path.join(root, "dist");
const web = path.join(root, "preview");
const read = (name) => fs.readFileSync(path.join(source, name), "utf8");
const embedded = (mime, bytes) => "data:" + mime + ";base64," + bytes.toString("base64");
const digest = (text) => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";

const snapshot = JSON.stringify(JSON.parse(read("fictional.json")));
const bundle = esbuild.buildSync({
  entryPoints: [path.join(source, "main.ts")],
  write: false, format: "iife", platform: "browser", target: "chrome116", charset: "utf8",
  bundle: true, metafile: true, define: { __FICTIONAL_SNAPSHOT__: snapshot },
});
// Restrict the browser bundle to the offline panel and its model.
for (const file of Object.keys(bundle.metafile.inputs)) {
  if (file === "<define:__FICTIONAL_SNAPSHOT__>") continue;
  if (!["main.ts", "model.ts"].some(name => path.resolve(file) === path.join(source, name))) {
    throw new Error("Unexpected panel import " + file);
  }
}
const js = bundle.outputFiles[0].text;
const worker = "chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});\n";
const icons = Object.fromEntries([16, 48, 128].map(n => [n, "icons/icon-" + n + ".png"]));
const manifest = {
  manifest_version: 3, minimum_chrome_version: "116", version: "0.1.0",
  name: "GhostProof",
  description: "Compare fictional job ads and offers, explore hiring timelines and see the evidence behind a sample employer grade offline.",
  icons, permissions: ["sidePanel"],
  background: { service_worker: "worker.js" },
  action: { default_title: "Open the fictional employer record", default_icon: icons },
  side_panel: { default_path: "sidepanel/index.html" },
  content_security_policy: {
    extension_pages: "default-src 'none'; script-src 'self'; object-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'",
  },
};
const theme = read("workstation.css");
const fontFaces = [
  ["Inter", "Inter-Variable.woff2", "100 900"],
  ["IBM Plex Mono", "IBMPlexMono-Regular.woff2", "400"],
];
const fontCSS = (inline) => fontFaces.map(([name, file, weight]) => {
  const url = inline ? embedded("font/woff2", fs.readFileSync(path.join(source, "fonts", file))) : "fonts/" + file;
  return '@font-face{font-family:"' + name + '";font-weight:' + weight + ';font-display:swap;src:url("' + url + '") format("woff2")}';
}).join("\n");
const marks = new Map(Object.values(icons).map(file => [file, fs.readFileSync(path.join(source, file))]));
const icon = embedded("image/png", marks.get(icons[48]));
const css = read("styles.css");
const html = read("index.html");
const inlineStyles = theme + "\n" + fontCSS(true) + "\n" + css;
const nonceFree = "default-src 'none'; img-src data:; font-src data:; script-src " + digest(js) +
  "; style-src " + digest(inlineStyles) + "; connect-src 'none'; base-uri 'none'; form-action 'none'";
const license = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
const notices = (license + "\n" + read("fonts/OFL.txt")).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
if (/<\/script/i.test(js) || /<\/style/i.test(inlineStyles)) throw new Error("Invalid inline resource");
const preview = html
  .replace('<link rel="stylesheet" href="../workstation.css">', () => '<style>' + inlineStyles + '</style>')
  .replace('<link rel="stylesheet" href="styles.css">', "")
  .replaceAll("../icons/icon-48.png", icon)
  .replace('<script src="main.js" defer></script>', "")
  .replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="' + nonceFree + '">')
  .replace("</body>", () => "<script>" + js + "</script>\n<template id=\"licenses\">" + notices + "</template>\n</body>");

// Construct the extension from an explicit list in a temporary directory.
const stage = fs.mkdtempSync(path.join(tmpdir(), "ghostproof-"));
try {
  function write(file, bytes) {
    fs.mkdirSync(path.join(stage, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(stage, file), bytes);
  }
  write("manifest.json", JSON.stringify(manifest, null, 2));
  write("LICENSE", license);
  write("worker.js", worker);
  write("workstation.css", theme);
  write("sidepanel/index.html", html);
  write("sidepanel/main.js", js);
  write("sidepanel/styles.css", fontCSS(false) + "\n" + css);
  for (const [iconPath, bytes] of marks) write(iconPath, bytes);
  for (const file of ["OFL.txt", ...fontFaces.map(f => f[1])]) {
    write("sidepanel/fonts/" + file, fs.readFileSync(path.join(source, "fonts", file)));
  }
  for (const target of [web, out]) {
    if (fs.existsSync(target) && !fs.lstatSync(target).isDirectory()) throw new Error("Unexpected build target");
  }
  fs.rmSync(out, {recursive: true, force: true});
  fs.cpSync(stage, out, {recursive: true});
  fs.rmSync(web, {recursive: true, force: true});
  fs.mkdirSync(web, {recursive: true});
  fs.writeFileSync(path.join(web, "index.html"), preview);
} finally {
  fs.rmSync(stage, {recursive: true, force: true});
}
console.log("GhostProof built in dist/. Open preview/index.html for the offline preview.");
