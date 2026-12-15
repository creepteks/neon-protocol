#!/usr/bin/env node
// Maintenance helper for .claude-plugin/marketplace.json. Node 18+, no dependencies.
//   node scripts/skills.mjs check            offline lint of every entry
//   node scripts/skills.mjs check --remote   also verify each repo's plugin.json exists and its name matches the entry
//   node scripts/skills.mjs pin              move each entry's "ref" to the newest stable semver tag of its repo
// Every entry is pinned by "ref" set to a release tag (vX.Y.Z or X.Y.Z); branches, bare sha pins and
// unpinned entries are rejected. Exit code 1 on any error. `pin` rewrites marketplace.json only when something changed.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const FILE = new URL("../.claude-plugin/marketplace.json", import.meta.url);
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// Stable release tag: optional "v", then MAJOR.MINOR.PATCH. Prereleases (-rc.1) and build metadata are not pins.
const TAG_RE = /^v?(\d+)\.(\d+)\.(\d+)$/;
const cmd = process.argv[2] ?? "check";
const remote = process.argv.includes("--remote");
const mp = JSON.parse(readFileSync(FILE, "utf8"));
const errors = [];
const err = (m) => errors.push(m);

const repoUrl = (s) =>
  s.source === "github" ? `https://github.com/${s.repo}.git` : s.url;

// Numeric semver order of two release tags (v0.10.0 > v0.9.0); the "v" prefix is ignored.
function cmpTag(a, b) {
  const [x, y] = [a, b].map((t) => t.match(TAG_RE).slice(1).map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

// Newest stable release tag of the entry's repo. --refs drops the peeled "^{}" lines of annotated tags.
function latestTag(s) {
  const out = execFileSync("git", ["ls-remote", "--tags", "--refs", repoUrl(s)], { encoding: "utf8" });
  const tags = out
    .split("\n")
    .map((l) => l.split("\t")[1]?.replace(/^refs\/tags\//, ""))
    .filter((t) => t && TAG_RE.test(t));
  if (!tags.length) throw new Error("no vX.Y.Z release tag found in repo");
  return tags.reduce((best, t) => (cmpTag(t, best) > 0 ? t : best));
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
  // A release tag in "ref" is the only way to pin and list a skill; `pin` (sync.yml) moves it to newer tags.
  if (!s.ref) err(`${id}: source.ref required; pin the entry to a release tag such as "v1.2.3"`);
  else if (!TAG_RE.test(s.ref)) err(`${id}: source.ref "${s.ref}" must be a release tag (vX.Y.Z), not a branch, sha or prerelease`);
  if (s.sha) err(`${id}: drop source.sha; entries are pinned by release tag in "ref" only`);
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
    try {
      const tag = latestTag(p.source);
      const order = cmpTag(tag, p.source.ref);
      if (order < 0) err(`${p.name}: ref ${p.source.ref} is newer than the repo's latest tag ${tag} (tag deleted?)`);
      if (order > 0) {
        console.log(`${p.name}: ${p.source.ref} -> ${tag}`);
        p.source.ref = tag;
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
