# design/

The Oxneer design system: rules, tokens and the tools that keep them honest.

| File                                                 | What it is                                                                                                                                          |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [DESIGN.md](DESIGN.md)                               | The rulebook: color, type, spacing, radius, motion, icons, components, page patterns, states, copy, known debt. Read it before building any screen. |
| [tokens/base.json](tokens/base.json)                 | Mode-independent tokens: fonts, type scale, spacing, radius, admin shadows, motion, breakpoints, icon sizes.                                        |
| [tokens/color.light.json](tokens/color.light.json)   | Light theme colors, gradients and public shadows (`:root`). Token descriptions live here.                                                           |
| [tokens/color.dark.json](tokens/color.dark.json)     | Dark theme, the app default (`.dark`). Same keys as light.                                                                                          |
| [contrast.md](contrast.md)                           | WCAG contrast for every color pair the UI renders, in both themes. Generated, don't edit.                                                           |
| [preview.html](preview.html)                         | Visual specimen: swatches, type, buttons, pills, cards, radius and elevation, with a theme switch. Open it in a browser.                            |
| [scripts/check-tokens.mjs](scripts/check-tokens.mjs) | Parity and contrast checker behind the npm scripts below.                                                                                           |

## Where the truth lives

`packages/ui/src/globals.css` is what the app ships, so it wins. The JSON files are a portable mirror in the [DTCG format](https://www.designtokens.org/) for Figma (Tokens Studio), docs and other tools. Key `color.x` is CSS var `--x`, `gradient.x` is `--gradient-x`, and `shadow.x` is `--shadow-x`.

`preview.html` links `globals.css` directly, so it never drifts.

## Changing a token

1. Change the value in `packages/ui/src/globals.css` (both `:root` and `.dark`). Add a new token to the `@theme inline` block too if it needs a Tailwind class.
2. Make the same change in `tokens/color.light.json` / `tokens/color.dark.json` (or `tokens/base.json`).
3. Run `npm run design:check`. It fails when the JSON and the CSS disagree, and lists contrast for each theme.
4. Run `npm run design:report` to regenerate `contrast.md`, and commit it with the change.
5. If the change alters a rule (what a token is for, where it may be used), update `DESIGN.md`.

`node design/scripts/check-tokens.mjs --strict` also fails on contrast below target. It's not the default yet because some light-theme pairs currently fall short (see `contrast.md` and DESIGN.md §10).
