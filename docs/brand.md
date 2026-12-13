# NEON//PROTOCOL - visual system

The theme is cyberpunk in the narrow, useful sense: dark surfaces, one or
two saturated accents, monospace type, and a terminal as the primary
metaphor. It is a design system for a developer tool, not a synthwave
poster. If a rule below conflicts with legibility, legibility wins.

## Surface

| Token | Hex | Use |
| --- | --- | --- |
| `void` | `#0B0B10` | page / canvas background |
| `panel` | `#101019` | cards, terminal body |
| `panel-raised` | `#16161F` | terminal header, elevated rows |
| `line` | `#2A2A3A` | borders, dividers, pill outlines |
| `text` | `#E8E8EE` | body copy, headings |
| `muted` | `#9A9AA8` | secondary copy, metadata |

Pure black is avoided: `#000000` next to `#0B0B10` reads as a dirty gray
seam rather than a deliberate edge.

## Accents

| Token | Hex | Use |
| --- | --- | --- |
| `signal` | `#00E5FF` | primary accent, active state, operational |
| `alert` | `#FF2E6D` | state change, experimental, danger |
| `legacy` | `#FFB020` | deprecated, compatibility, warnings |

Assignment is fixed and does not drift by component: cyan means
current/working, magenta means it changed or is unproven, amber means it is
retired. Do not recolor an accent because a section needs contrast.

Two accents maximum on any single surface. A third may appear in the same
view only when it carries distinct information.

## Type

- **UI and code:** JetBrains Mono, fallback `ui-monospace, SFMono-Regular,
  Menlo, Consolas, monospace`. Nearly everything in the product is mono.
- **Headings:** Space Grotesk, fallback system sans. Uppercase with wide
  tracking (`letter-spacing: 0.08em`) for labels only; do not set paragraphs
  in uppercase.

Body text is never neon. Neon is reserved for accents, rules, and large
display type. Minimum sizes: 12px for metadata, 14px for body, 17px+
for terminal transcripts.

## Layout

- Canvas for social preview: 1280x640, safe margin 80px on all sides.
- Terminal windows: 12px corner radius, 1px `#2A2A3A` border, header bar
  46px tall with three status LEDs at 5px diameter.
- Text left-aligned. No centered hero blocks; the terminal is the focal
  object and it should sit on the grid.
- Grid motif: one-point perspective with the horizon at roughly 73% of the
  canvas height, low opacity (0.10-0.12), visible behind content but never
  through text.

## Components

**Status LED / badge.** A 6px dot plus a text label. Never color alone:
states such as `ok`, `changed`, and `deprecated` must be readable as words,
because colorblind users and print both lose the hue.

**Pills.** Outlined, 1px `#2A2A3A`, 12px monospace label, 20px horizontal
padding, full pill radius. Used for host and category labels (`claude code`,
`orchestration`), not for vendor branding colors.

**Terminal transcript.** Prompt in cyan, output in `muted`, one line of
output in `text` when it is the actual result. Errors and shims in `alert`.
No progress bars made of colored blocks; they read as noise at small sizes.

## Rules

1. One accent per surface. Pick cyan or magenta, not both, unless the
   difference is information.
2. Glow on elements, not on text. Text-shadow and `filter: drop-shadow`
   around headings are acceptable once; around paragraphs they destroy
   legibility.
3. No purple-to-blue gradient. It is the most overused cyberpunk cue and it
   fights the terminal metaphor.
4. No scanlines or glitch offsets on text. If a texture is needed, put it in
   the background at low opacity, never behind copy.
5. Respect `prefers-reduced-motion`. A blinking cursor becomes a static
   block; a scanning sweep becomes a static sweep position.
6. Keep contrast: 4.5:1 for body text, 3:1 for large text and UI borders.
   `#9A9AA8` on `#0B0B10` clears it; `#9A9AA8` on `#101019` is marginal, so
   use `text` for anything a user must act on.

## Light mode

Markdown on GitHub renders on white. Keep repository prose neutral and let
neon live in images and dedicated dark pages. If a docs site needs a light
theme, invert the surface to `#F7F7FA` and keep the accents, but do not try
to make neon text work on white; use the accent as a border or icon fill
instead.

## Files

- `assets/social-preview.svg` - 1280x640, used as the repository social
  preview and as the README hero.
- Any future dark page should reuse `void`, `panel`, `line`, `text`, `muted`,
  and the three accents verbatim.
