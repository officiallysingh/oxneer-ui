#!/usr/bin/env node
// Keeps design/tokens/*.json in step with packages/ui/src/globals.css (the runtime source of
// truth) and measures WCAG contrast for the colour pairs the UI actually renders.
//
//   node design/scripts/check-tokens.mjs            check parity, print contrast
//   node design/scripts/check-tokens.mjs --report   also rewrite design/contrast.md
//   node design/scripts/check-tokens.mjs --strict   also fail on contrast below target
//
// Exit code 1 when the JSON and the CSS disagree (or, with --strict, when a pair fails).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const designDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(designDir, '..');
const cssPath = join(repoRoot, 'packages/ui/src/globals.css');

const args = new Set(process.argv.slice(2));
const readJson = (file) => JSON.parse(readFileSync(join(designDir, 'tokens', file), 'utf8'));

// ---------------------------------------------------------------- CSS parsing

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Body of the first block whose header matches `selector` at the top level. */
function blockBody(css, selector) {
  const start = css.search(new RegExp(`(^|\\n)\\s*${selector}\\s*\\{`));
  if (start === -1) throw new Error(`Block ${selector} not found in globals.css`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') depth -= 1;
    if (depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`Unclosed block ${selector}`);
}

/** Custom-property declarations at the block's own level (nested @keyframes are skipped). */
function declarations(body) {
  const flat = body.replace(/@[\w-]+[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  const vars = new Map();
  for (const [, name, value] of flat.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    vars.set(name, normalize(value));
  }
  return vars;
}

const normalize = (value) => String(value).replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- JSON â†’ CSS var names

const GROUP_PREFIX = { color: '--', gradient: '--gradient-', shadow: '--shadow-' };

function modeVars(json) {
  const vars = new Map();
  for (const [group, prefix] of Object.entries(GROUP_PREFIX)) {
    for (const [key, token] of Object.entries(json[group] ?? {})) {
      if (key.startsWith('$')) continue;
      vars.set(`${prefix}${key}`, normalize(token.$value));
    }
  }
  return vars;
}

function diff(label, expected, actual) {
  const problems = [];
  for (const [name, value] of expected) {
    if (!actual.has(name)) problems.push(`${label}: ${name} is in the JSON but not in globals.css`);
    else if (actual.get(name) !== value)
      problems.push(`${label}: ${name} differs\n    json: ${value}\n    css:  ${actual.get(name)}`);
  }
  for (const name of actual.keys()) {
    if (!expected.has(name))
      problems.push(`${label}: ${name} is in globals.css but not in the JSON`);
  }
  return problems;
}

// ---------------------------------------------------------------- colour maths

function hslToRgb(value) {
  const match = /hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)/.exec(value);
  if (!match) throw new Error(`Not a plain hsl() colour: ${value}`);
  const [h, s, l] = [Number(match[1]), Number(match[2]) / 100, Number(match[3]) / 100];
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function luminance([r, g, b]) {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `bg-tone/alpha` painted over `surface`, as the browser composites it. */
const tint = (tone, alpha, surface) => tone.map((c, i) => c * alpha + surface[i] * (1 - alpha));

// ---------------------------------------------------------------- contrast pairs

const TEXT = 4.5;
const NON_TEXT = 3;

// [label, foreground, background (token or [tone, alpha, surface]), target, where it shows up]
const PAIRS = [
  ['Body text', 'foreground', 'background', TEXT, 'Page copy'],
  ['Card text', 'card-foreground', 'card', TEXT, 'SectionCard, Table'],
  ['Popover text', 'popover-foreground', 'popover', TEXT, 'Menus, popovers'],
  ['Muted text on page', 'muted-foreground', 'background', TEXT, 'PageHeader description'],
  ['Muted text on card', 'muted-foreground', 'card', TEXT, 'Labels, help text'],
  ['Muted text on muted', 'muted-foreground', 'muted', TEXT, 'Table header, muted Pill'],
  ['Primary button', 'primary-foreground', 'primary', TEXT, 'Button default'],
  ['Secondary button', 'secondary-foreground', 'secondary', TEXT, 'Button secondary'],
  ['Destructive button', 'destructive-foreground', 'destructive', TEXT, 'Button destructive'],
  ['Success fill', 'success-foreground', 'success', TEXT, 'Solid success badge'],
  ['Warning fill', 'warning-foreground', 'warning', TEXT, 'Solid warning badge'],
  ['Info fill', 'info-foreground', 'info', TEXT, 'Solid info badge'],
  ['Error text on card', 'destructive', 'card', TEXT, 'Field errors, ErrorAlert'],
  ['Pill success', 'success', ['success', 0.1, 'card'], TEXT, 'bg-success/10 text-success'],
  ['Pill warning', 'warning', ['warning', 0.15, 'card'], TEXT, 'bg-warning/15 text-warning'],
  ['Pill destructive', 'destructive', ['destructive', 0.1, 'card'], TEXT, 'bg-destructive/10'],
  ['Pill info', 'info', ['info', 0.1, 'card'], TEXT, 'bg-info/10 text-info'],
  ['Policy card text', 'policy-foreground', 'policy', TEXT, 'Policy cards'],
  ['Policy raise text', 'policy-foreground', 'policy-raise', TEXT, 'Policy time tag'],
  ['Sidebar text', 'sidebar-foreground', 'sidebar-background', TEXT, 'Admin nav'],
  ['Sidebar active', 'sidebar-primary-foreground', 'sidebar-primary', TEXT, 'Active nav fill'],
  ['Icon chip', 'primary', ['primary', 0.1, 'card'], NON_TEXT, 'bg-primary/10 text-primary'],
  ['Focus ring on page', 'ring', 'background', NON_TEXT, 'Keyboard focus'],
  ['Focus ring on card', 'ring', 'card', NON_TEXT, 'Keyboard focus'],
  ['Input outline', 'input', 'card', NON_TEXT, 'Field boundary (WCAG 1.4.11)'],
];

function measure(vars) {
  const rgb = (token) => {
    const value = vars.get(`--${token}`);
    if (!value) throw new Error(`Contrast pair uses unknown token ${token}`);
    return hslToRgb(value);
  };
  return PAIRS.map(([label, fg, bg, target, usage]) => {
    const background = Array.isArray(bg) ? tint(rgb(bg[0]), bg[1], rgb(bg[2])) : rgb(bg);
    const value = ratio(rgb(fg), background);
    const bgLabel = Array.isArray(bg) ? `${bg[0]}/${bg[1] * 100} on ${bg[2]}` : bg;
    return { label, fg, bg: bgLabel, target, usage, value, pass: value >= target };
  });
}

/** Rounded down, so a ratio shown as passing really passes (4.497 prints as 4.49, not 4.50). */
const fmt = (value) => (Math.floor(value * 100) / 100).toFixed(2);

// ---------------------------------------------------------------- run

const css = stripComments(readFileSync(cssPath, 'utf8'));
const cssRoot = declarations(blockBody(css, ':root'));
const cssDark = declarations(blockBody(css, '\\.dark'));
const cssTheme = declarations(blockBody(css, '@theme inline'));

const base = readJson('base.json');
const light = modeVars(readJson('color.light.json'));
const dark = modeVars(readJson('color.dark.json'));

// :root also carries --radius and font plumbing that live in base.json / next/font.
light.set('--radius', normalize(base.radius.default.$value));
for (const name of cssRoot.keys()) if (name.startsWith('--font-')) cssRoot.delete(name);

const themeShadows = new Map(
  Object.entries(base.shadow)
    .filter(([key]) => !key.startsWith('$'))
    .map(([key, token]) => [`--shadow-${key}`, normalize(token.$value)]),
);
const cssThemeShadows = new Map([...cssTheme].filter(([name]) => name.startsWith('--shadow-')));

const drift = [
  ...diff('light (:root)', light, cssRoot),
  ...diff('dark (.dark)', dark, cssDark),
  ...diff('base shadows (@theme)', themeShadows, cssThemeShadows),
];

const results = { light: measure(cssRoot), dark: measure(cssDark) };

if (drift.length > 0) {
  console.error(`Token drift between design/tokens and globals.css:\n- ${drift.join('\n- ')}`);
} else {
  console.log(
    `Tokens in sync: ${light.size} light, ${dark.size} dark, ${themeShadows.size} shared shadows.`,
  );
}

let failures = 0;
for (const [mode, rows] of Object.entries(results)) {
  console.log(`\nContrast (${mode}):`);
  for (const row of rows) {
    if (!row.pass) failures += 1;
    const mark = row.pass ? 'pass' : 'FAIL';
    console.log(`  ${mark}  ${fmt(row.value).padStart(5)} / ${row.target}  ${row.label}`);
  }
}

if (args.has('--report')) {
  writeFileSync(join(designDir, 'contrast.md'), renderReport(results));
  console.log('\nWrote design/contrast.md');
}

if (drift.length > 0 || (args.has('--strict') && failures > 0)) process.exitCode = 1;

function renderReport(byMode) {
  const table = (rows) =>
    [
      '| Pair | Foreground | Background | Ratio | Target | Result | Where |',
      '| ---- | ---------- | ---------- | ----: | -----: | ------ | ----- |',
      ...rows.map(
        (r) =>
          `| ${r.label} | \`${r.fg}\` | \`${r.bg}\` | ${fmt(r.value)} | ${r.target} | ${r.pass ? 'Pass' : '**Fail**'} | ${r.usage} |`,
      ),
    ].join('\n');

  return `# Contrast report

Generated by \`npm run design:report\` from \`packages/ui/src/globals.css\`. Don't edit by hand.

Targets follow WCAG 2.2 AA: 4.5:1 for text, 3:1 for non-text UI (focus rings, field outlines, icons).
Tinted fills such as \`bg-success/10\` are composited over the surface they sit on before measuring.

## Dark (default)

${table(byMode.dark)}

## Light

${table(byMode.light)}
`;
}
