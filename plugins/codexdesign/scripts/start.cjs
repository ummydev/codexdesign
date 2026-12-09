"use strict";

// scripts/start.cts
var versionParts = process.versions.node.split(".").map(Number);
if (versionParts[0] < 22 || versionParts[0] === 22 && versionParts[1] < 12) {
  console.error(
    "Codex Design requires Node.js >=22.12.0. Current version: " + process.versions.node + ". Upgrade Node.js, ensure the MCP process PATH uses it, and restart the MCP server. macOS/Homebrew: brew install node. Windows/WinGet: winget install --id OpenJS.NodeJS.LTS --exact --source winget."
  );
  process.exit(1);
}
var { resolve: resolveEntry } = require("node:path");
var { pathToFileURL: entryUrl } = require("node:url");
var mode = process.argv[2] || "mcp";
if (!["mcp", "start", "stop", "status", "create", "import"].includes(mode)) {
  console.error("Usage: start.cjs [mcp|start|stop|status|create|import] [arguments]");
  process.exit(1);
}
if (mode === "mcp") process.argv.splice(2, 1);
function runtimeRoot() {
  const fs = require("node:fs");
  const os = require("node:os");
  const own = resolveEntry(__dirname, "..");
  try {
    if (process.env.CODEXDESIGN_AUTO_UPDATE === "0") return own;
    const isolated = ["test", "development"].includes(process.env.CODEXDESIGN_MODE || "");
    if (isolated && !process.env.CODEXDESIGN_HOME) return own;
    const data = resolveEntry(
      isolated ? process.env.CODEXDESIGN_HOME : resolveEntry(os.homedir(), ".codex-design-plugin")
    );
    const configFile = resolveEntry(
      process.env.CODEXDESIGN_CONFIG || resolveEntry(data, "config.json")
    );
    try {
      if (JSON.parse(fs.readFileSync(configFile, "utf8")).autoUpdate === false) return own;
    } catch {
    }
    const parse = (v) => v.split(".").map(Number);
    const newer = (a, b) => {
      const x = parse(a);
      const y = parse(b);
      for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
      return false;
    };
    let best = own;
    let bestVersion = JSON.parse(
      fs.readFileSync(resolveEntry(own, "package.json"), "utf8")
    ).version;
    const versions = resolveEntry(data, "versions");
    for (const name of fs.readdirSync(versions)) {
      if (!/^\d+\.\d+\.\d+$/.test(name) || !newer(name, bestVersion)) continue;
      const root = resolveEntry(versions, name);
      if (!fs.existsSync(resolveEntry(root, ".verified"))) continue;
      if (!fs.existsSync(resolveEntry(root, "dist/mcp.mjs"))) continue;
      if (JSON.parse(fs.readFileSync(resolveEntry(root, "package.json"), "utf8")).version !== name)
        continue;
      best = root;
      bestVersion = name;
    }
    return best;
  } catch {
    return own;
  }
}
var target = resolveEntry(runtimeRoot(), "dist", mode === "mcp" ? "mcp.mjs" : "cli.mjs");
import(entryUrl(target).href).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
