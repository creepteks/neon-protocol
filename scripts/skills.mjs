#!/usr/bin/env node
// Maintenance helper for .claude-plugin/marketplace.json. Node 18+, no dependencies.
//   node scripts/skills.mjs check            offline lint of every entry
//   node scripts/skills.mjs check --remote   also verify each repo's plugin.json exists and its name matches the entry
//   node scripts/skills.mjs pin              for entries that already carry "sha", move it to the current head of "ref" (or default branch)
// Exit code 1 on any error. `pin` rewrites marketplace.json only when something changed.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const FILE = new URL("../.claude-plugin/marketplace.json", import.meta.url);
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const cmd = process.argv[2] ?? "check";
const remote = process.argv.includes("--remote");
const mp = JSON.parse(readFileSync(FILE, "utf8"));
const errors = [];
const err = (m) => errors.push(m);

const repoUrl = (s) =>
  s.source === "github" ? `https://github.com/${s.repo}.git` : s.url;

function headSha(s) {
  const out = execFileSync("git", ["ls-remote", repoUrl(s), s.ref ?? "HEAD"], { encoding: "utf8" });
  const line = out.split("\n").find(Boolean);
  if (!line) throw new Error(`ref ${s.ref ?? "HEAD"} not found`);
  return line.split("\t")[0];
}

// owner/repo for a GitHub-hosted source, or null for other hosts.
const githubRepo = (s) =>
  s.source === "github" ? s.repo : s.url?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1] ?? null;

async function remotePluginName(s) {
  const repo = githubRepo(s);
  if (!repo) return null; // raw fetch only implemented for GitHub
  const ref = s.sha ?? s.ref ?? "HEAD";
  const sub = s.path ? `${s.path.replace(/^\.\//, "")}/` : "";
  const res = await fetch(`https://raw.githubusercontent.com/${repo}/${ref}/${sub}.claude-plugin/plugin.json`);
  if (!res.ok) return { missing: res.status };
  return { name: JSON.parse(await res.text()).name };
}

if (!NAME_RE.test(mp.name ?? "")) err(`marketplace name "${mp.name}" is invalid`);
const seen = new Set();
for (const p of mp.plugins ?? []) {
  const id = p.name ?? "(unnamed)";
  if (!NAME_RE.test(p.name ?? "")) err(`${id}: invalid plugin name`);
  if (p.name === mp.name) err(`${id}: plugin name equals marketplace name (redundant "x@x" install id)`);
  if (seen.has(p.name)) err(`${id}: duplicate entry`);
  seen.add(p.name);
  const s = p.source;
  if (typeof s === "string") {
    err(`${id}: relative-path source; this marketplace lists external repos only`);
    continue;
  }
  if (!s || !["github", "url", "git-subdir"].includes(s.source)) {
    err(`${id}: source.source must be github, url or git-subdir`);
    continue;
  }
  // "github" sources are cloned over SSH by the in-session /plugin command, which fails for
  // anyone without a GitHub SSH key (only the `claude plugin` CLI falls back to HTTPS).
  if (s.source === "github") {
    err(`${id}: use { "source": "url", "url": "https://github.com/${s.repo ?? "OWNER/REPO"}.git" } instead of a "github" source, so installs work without SSH keys`);
    continue;
  }
  if (!s.url) err(`${id}: source.url required`);
  else if (!/^https:\/\//.test(s.url)) err(`${id}: source.url must be an https:// URL (SSH URLs fail for users without keys)`);
  if (s.source === "git-subdir" && !s.path) err(`${id}: source.path required`);
  if (s.sha && !/^[0-9a-f]{40}$/.test(s.sha)) err(`${id}: sha must be a full 40-char lowercase commit sha`);
  if (p.version) console.warn(`warn ${id}: entry sets "version"; set it in the plugin's own plugin.json only`);
}

if (cmd === "check" && remote) {
  for (const p of mp.plugins) {
    if (typeof p.source === "string") continue;
    try {
      const r = await remotePluginName(p.source);
      if (r === null) continue;
      if (r.missing) err(`${p.name}: plugin.json not reachable (HTTP ${r.missing})`);
      else if (r.name !== p.name) err(`${p.name}: entry name differs from plugin.json name "${r.name}"`);
    } catch (e) {
      err(`${p.name}: ${e.message}`);
    }
  }
}

if (cmd === "pin" && errors.length === 0) {
  let changed = false;
  for (const p of mp.plugins) {
    if (!p.source.sha) continue;
    try {
      const sha = headSha(p.source);
      if (sha !== p.source.sha) {
        console.log(`${p.name}: ${p.source.sha.slice(0, 7)} -> ${sha.slice(0, 7)}`);
        p.source.sha = sha;
        changed = true;
      }
    } catch (e) {
      err(`${p.name}: ${e.message}`);
    }
  }
  if (changed && errors.length === 0) writeFileSync(FILE, JSON.stringify(mp, null, 2) + "\n");
}

if (errors.length) {
  for (const e of errors) console.error(`error ${e}`);
  process.exit(1);
}
console.log(`ok: ${mp.plugins.length} plugin(s) in "${mp.name}"`);
