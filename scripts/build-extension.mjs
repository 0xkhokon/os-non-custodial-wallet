// Build the loadable MV3 extension into extension/ from the Vite build.
// Everything is bundled locally (no remote code) as extension CSP requires.
import { execSync } from "node:child_process";
import { cpSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
execSync("npm run build", { cwd: root, stdio: "inherit" });
const ext = join(root, "extension");
for (const p of ["popup.html", "assets", "sw.js", "manifest.webmanifest"])
  rmSync(join(ext, p), { recursive: true, force: true });
cpSync(join(root, "dist/assets"), join(ext, "assets"), { recursive: true });
rmSync(join(ext, "icons"), { recursive: true, force: true });
mkdirSync(join(ext, "icons"), { recursive: true });
for (const n of [16, 32, 48, 128])
  cpSync(join(root, `dist/icons/icon-${n}.png`), join(ext, `icons/icon-${n}.png`));
let html = readFileSync(join(root, "dist/index.html"), "utf8");
// Extension popup sizing; drop PWA-only tags (no service worker in extensions).
html = html.replace(/<link rel="manifest"[^>]*>/, "")
           .replace("</head>", "<style>body{width:400px;min-height:600px}main{padding:14px 12px 28px}</style></head>");
writeFileSync(join(ext, "popup.html"), html);
JSON.parse(readFileSync(join(ext, "manifest.json"), "utf8")); // validate
console.log("Extension built in extension/ — load it unpacked (see extension/README.md).");
