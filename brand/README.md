# Logo

Symbol only — no name or wordmark in the logo.

Primary: gold line mark (`#e6c584`) on deep green (`#002d2a`).

## Files

| File | Use |
|---|---|
| `logo.svg` / `logo-512.png` / `logo-1024.png` | Primary logo |
| `logo-mark.svg` | Same as primary (legacy filename) |
| `logo-mark-dark.svg` / `logo-dark-1024.png` | Dark backgrounds |
| `logo-mono-black.svg` / `logo-mono-black-1024.png` | Single-colour black, transparent |
| `logo-mono-white.svg` / `logo-mono-white-1024.png` | Single-colour white, transparent |
| `variants/*.svg` + `variants/*.png` | Colour variants (below), 1024×1024 PNG |
| `logo-preview.png` | Preview sheet: variants + small sizes |
| `logo-color-variants.png` | Colour-variant preview sheet |
| `logo-usage-preview.png` | Usage preview: app icon, header, extension, GitHub |
| `logo-source.webp` | Approved source artwork the vector was traced from |
| `rejected/` | Earlier concepts that were not chosen — do not use |

App icon: `../public/logo.svg`. Regenerate every PNG/SVG and all
app/extension/mobile/desktop icons with `python3 scripts/make-logo.py`
(requires Pillow + numpy).

## Colour variants

| Variant | Background | Line | Use |
|---|---|---|---|
| `logo-gold-on-deep-green` | `#002d2a` | `#e6c584` | Primary — app icon, default everywhere |
| `logo-white-on-black` | `#0a0a0a` | `#ffffff` | Dark UI, dark social avatars |
| `logo-black-on-white` | `#ffffff` | `#1a1a1a` | Print, documents, light UI |
| `logo-deep-green-on-cream` | `#faf3e3` | `#0f483e` | Warm light backgrounds |
| `logo-gold-on-navy` | `#0a1f44` | `#e0b96f` | Navy/dark-blue surfaces |
| `logo-white-on-emerald` | `#047857` | `#ffffff` | Emerald/green surfaces |
| `logo-black-on-gold` | `#d9b36a` | `#17130c` | Gold surfaces, badges |
| `logo-teal-on-white` | `#ffffff` | `#147d74` | Light UI, teal accents |

## Usage

Do:

- Use the primary variant unless the background needs another one.
- Keep clear space around the mark of at least 10% of its width.
- Scale proportionally; use the SVG wherever possible.
- Use the mono variants for single-colour print or engraving.

Don't:

- Add text, a name, or a wordmark inside or over the mark.
- Recolour the mark outside the variants above.
- Stretch, rotate, outline, add shadows/gradients, or place it on
  busy/low-contrast backgrounds.
- Use anything from `rejected/`.
