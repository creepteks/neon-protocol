# NEON//PROTOCOL

**One catalog. Every skill in its own repo.**

A Claude Code plugin marketplace that only **lists** plugins. It holds no skill
code: every plugin lives in its own git repository and is referenced by an
external `source`. Adding, updating or removing a skill means editing one entry
in `.claude-plugin/marketplace.json`.

![NEON//PROTOCOL social preview](assets/social-preview.svg)

> To fork this as a template, search for both in `.claude-plugin/marketplace.json` and this
> README. The name must differ from every plugin name (otherwise the install id
> becomes `x@x` and the cache path `cache/x/x/...`) and must not be a reserved
> name.

## Use it

```
/plugin marketplace add creepteks/neon-protocol
/plugin install goal-digger@neonprotocol // e.g. goal-digger is a skill in this marketplace
```

## Update it
Install id for each skill is `<plugin name>@<marketplace name>`. So to update installed skills:
```
/plugin marketplace update neonprotocol
/plugin update <plugin>@neonprotocol
```
## Layout

```
.claude-plugin/marketplace.json   The catalog (the only file Claude Code reads)
scripts/skills.mjs                Lint entries, verify remotes, bump pinned tags
.github/workflows/validate.yml    CI: lint + `claude plugin validate . --strict`
.github/workflows/sync.yml        Weekly/dispatch: bump each entry to its newest release tag via PR
assets/social-preview.svg         README hero and repository social preview
docs/brand.md                     Palette, type, and rules that keep the theme coherent
```

## Add a skill

1. The skill must be its own repo with `.claude-plugin/plugin.json` (its `name`
   is the entry name) and `skills/<skill>/SKILL.md`, and it must have at least
   one release tag `vX.Y.Z` (or `X.Y.Z`) pushed to it.
2. Append an entry to `plugins` in `.claude-plugin/marketplace.json`:

   ```json
   {
     "name": "my-skill",
     "description": "One line.",
     "category": "development",
     "tags": ["example"],
     "homepage": "https://github.com/OWNER/my-skill",
     "source": { "source": "url", "url": "https://github.com/OWNER/my-skill.git", "ref": "v1.0.0" }
   }
   ```

   Always give an `https://` clone URL. Do **not** use
   `{ "source": "github", "repo": "OWNER/my-skill" }`: the in-session
   `/plugin install` clones those over SSH (`git@github.com:...`) and fails with
   `Permission denied (publickey)` for anyone without a GitHub SSH key (only the
   terminal `claude plugin install` falls back to HTTPS). The lint rejects
   `github` sources and non-HTTPS URLs.

   **A release tag is the only way to pin and list a skill.** Every entry must
   set `ref` to a stable release tag (`vX.Y.Z` or `X.Y.Z`). The lint rejects
   entries without `ref`, branch names, prerelease tags (`v1.0.0-rc.1`) and
   `sha` pins.

   For a plugin in a subfolder use
   `{ "source": "git-subdir", "url": "https://...", "path": "plugins/x", "ref": "v1.0.0" }`.
3. Keep the entry `name` equal to the plugin's own `plugin.json` name, and do
   not set `version` here; the plugin's `plugin.json` owns it.
4. Run `node scripts/skills.mjs check --remote` and
   `claude plugin validate . --strict`, then open a PR. CI repeats both.

## Update a skill

- **Release:** in the skill repo, bump `version` in its `plugin.json` and push
  a new release tag (`git tag v1.2.0 && git push origin v1.2.0`). Commits that
  are not tagged never reach users of this marketplace.
- **Sync:** `node scripts/skills.mjs pin` moves each entry's `ref` to the
  newest stable release tag of its repo (semver order, prereleases ignored).
  `sync.yml` does this weekly, checks the new tags with `check --remote`, and
  opens a PR. To trigger it on release, add to the skill repo's workflow:
  `gh api repos/creepteks/neon-protocol/dispatches -f event_type=skill-updated`
  (needs a token with access to this repo).
- Once the PR is merged, users run `/plugin marketplace update` and `/plugin update`.
- Changing a skill's metadata (description, tags): edit its entry.

## Remove a skill

Delete its entry from `plugins` and merge. Users who already installed it
keep their copy until they run `/plugin uninstall <name>@neonprotocol`.
Top-level `forceRemoveDeletedPlugins` (see Claude Code's marketplace
reference) can make clients drop deleted plugins; to rename a plugin, add it to
the top-level `renames` map instead of just deleting.

## Validate locally

```powershell
claude plugin validate . --strict
node scripts/skills.mjs check --remote
```

## Design

The visual system lives in [docs/brand.md](docs/brand.md): a near-black
surface, cyan for active state, magenta for state change, amber for legacy.
Neon is for UI elements and headings, never for body copy. GitHub renders this
README on white, so the markdown stays neutral and the neon appears only in
[assets/social-preview.svg](assets/social-preview.svg). To use it as the
repository social preview, export it to a 1280x640 PNG and upload it under
Settings > General > Social preview (GitHub does not accept SVG there).

## Publish

The marketplace lives at <https://github.com/creepteks/neon-protocol>. To push
this checkout there:

```powershell
git remote add origin https://github.com/creepteks/neon-protocol.git
git push -u origin main
```
