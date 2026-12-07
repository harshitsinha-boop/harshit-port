#!/usr/bin/env node
// HARSHIT'S PORT: validate data/*.json, then inject the data, a pre-rendered quick view
// and the meta tags into index.html (between the <!-- X:START --> / <!-- X:END --> markers).
//   node scripts/build.mjs           validate + write index.html
//   node scripts/build.mjs --check   validate only (exit 1 on any error)
// No dependencies.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const errors = [], warnings = [];
const err = m => errors.push(m), warn = m => warnings.push(m);

function readJSON(rel) {
  try { return JSON.parse(readFileSync(join(ROOT, rel), 'utf8')); }
  catch (e) { err(`${rel}: ${e.message}`); return null; }
}
const profile = readJSON('data/profile.json');
const builds = readJSON('data/builds.json');
if (!profile || !builds) finish();

/* ---------------- validation ---------------- */
const isStr = v => typeof v === 'string' && v.trim() !== '';
const isArr = v => Array.isArray(v) && v.length > 0;
const HEX = /^#[0-9a-f]{6}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const RESERVED = new Set(['portfolio', 'about', 'contact', 'quick', 'hello', 'port', 'cv', 'say-hello', 'work']);

function needStr(obj, keys, where) { for (const k of keys) if (!isStr(obj?.[k])) err(`${where}: "${k}" is missing or empty`); }
function needArr(obj, keys, where) { for (const k of keys) if (!isArr(obj?.[k])) err(`${where}: "${k}" must be a non-empty list`); }
function onlyEm(v, where) {
  if (typeof v !== 'string') return;
  const rest = v.replace(/<em>[^<>]*<\/em>/g, '');
  if (/[<>]/.test(rest)) err(`${where}: only <em>…</em> is allowed as HTML (got ${JSON.stringify(v)})`);
}
function link(v, where, { required = false } = {}) {
  if (v === undefined || v === null || v === '') { if (required) err(`${where}: required link is empty`); return; }
  if (typeof v !== 'string' || !/^https:\/\/[^\s"'<>]+$/.test(v)) err(`${where}: links must start with https:// (got ${JSON.stringify(v)})`);
}

if (profile) {
  const W = 'profile.json';
  needStr(profile, ['name', 'first_name', 'headline', 'pitch', 'intro', 'summary', 'open_to', 'contact_html', 'contact_line', 'location_line', 'email'], W);
  if (isStr(profile.email) && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(profile.email)) err(`${W}: "email" doesn't look like an email address`);
  needArr(profile, ['stats', 'timeline', 'experience', 'education', 'lenses', 'skills', 'toolkit', 'how_i_work'], W);
  onlyEm(profile.contact_html, `${W} contact_html`);
  link(profile.linkedin, `${W} linkedin`);
  link(profile.cal_link, `${W} cal_link`);
  link(profile.site_url, `${W} site_url`);
  link(profile.posthog_host, `${W} posthog_host`);
  if (profile.posthog_key && !/^phc_[A-Za-z0-9]+$/.test(profile.posthog_key)) err(`${W}: "posthog_key" should be a public project key (phc_…)`);
  (profile.stats || []).forEach((s, i) => needStr(s, ['value', 'label'], `${W} stats[${i}]`));
  (profile.timeline || []).forEach((s, i) => needStr(s, ['when', 'org', 'role', 'line'], `${W} timeline[${i}]`));
  (profile.experience || []).forEach((s, i) => { needStr(s, ['org', 'role'], `${W} experience[${i}]`); needArr(s, ['points'], `${W} experience[${i}]`); });
  (profile.education || []).forEach((s, i) => needStr(s, ['school', 'what', 'when'], `${W} education[${i}]`));
  (profile.how_i_work || []).forEach((s, i) => needStr(s, ['t', 'd'], `${W} how_i_work[${i}]`));
  if (!profile.cv_pdf) warn(`${W}: no "cv_pdf" set, so the Download PDF buttons are hidden (the CV still opens as a web page)`);
  else if (!existsSync(join(ROOT, profile.cv_pdf))) warn(`${W}: cv_pdf "${profile.cv_pdf}" was not found in the project folder`);
  else if (/^https?:/.test(profile.cv_pdf) && !/^https:/.test(profile.cv_pdf)) err(`${W}: cv_pdf links must start with https://`);
}

const slugs = new Set();
if (builds) {
  if (!Array.isArray(builds) || !builds.length) err('builds.json: must be a non-empty list');
  else builds.forEach((b, i) => {
    const W = `builds.json [${i}] ${b?.slug || '?'}`;
    needStr(b, ['slug', 'name', 'short', 'status', 'tag', 'color', 'dark', 'accent', 'kicker', 'sector', 'heading_html', 'tagline', 'problem', 'results_note', 'dataset'], W);
    needArr(b, ['what_it_does', 'results', 'results_full', 'misses'], W);
    if (isStr(b.slug)) {
      if (!SLUG.test(b.slug)) err(`${W}: slug must be lowercase letters, digits and dashes`);
      if (RESERVED.has(b.slug) || b.slug.startsWith('for-')) err(`${W}: slug "${b.slug}" is reserved`);
      if (slugs.has(b.slug)) err(`${W}: duplicate slug`);
      slugs.add(b.slug);
    }
    if (b.status !== 'live' && b.status !== 'shipping') err(`${W}: status must be "live" or "shipping" (got ${JSON.stringify(b.status)})`);
    if (!Array.isArray(b.label) || b.label.length !== 2 || !b.label.every(isStr)) err(`${W}: label must be two strings, e.g. ["DUE", "KIND"]`);
    for (const k of ['color', 'dark', 'accent']) if (isStr(b[k]) && !HEX.test(b[k])) err(`${W}: ${k} must be a #rrggbb colour`);
    onlyEm(b.heading_html, `${W} heading_html`);
    (b.results || []).forEach((r, j) => needStr(r, ['value', 'label'], `${W} results[${j}]`));
    if (isArr(b.results) && b.results.length !== 3) warn(`${W}: results should have exactly 3 stat blocks (has ${b.results.length}); the container shows the first 3`);
    (b.results_full || []).forEach((r, j) => {
      needStr(r, ['metric', 'result', 'target'], `${W} results_full[${j}]`);
      if (typeof r.pass !== 'boolean') err(`${W} results_full[${j}]: "pass" must be true or false`);
    });
    if (!b.built_with || !Array.isArray(b.built_with.running) || !Array.isArray(b.built_with.wired)) err(`${W}: built_with needs "running" and "wired" lists`);
    if (!b.links || typeof b.links !== 'object') err(`${W}: "links" is missing`);
    else {
      for (const k of ['live', 'github', 'video', 'how']) link(b.links[k], `${W} links.${k}`);
      if (b.status === 'live' && !isStr(b.links.live)) err(`${W}: status is "live" but links.live is empty`);
    }
  });
}

if (profile && builds) {
  const ids = new Set();
  (profile.lenses || []).forEach((l, i) => {
    const W = `profile.json lenses[${i}] ${l?.id || '?'}`;
    needStr(l, ['id', 'label', 'short', 'hook', 'contact_html'], W);
    needArr(l, ['builds'], W);
    if (isStr(l.id) && !SLUG.test(l.id)) err(`${W}: id must be lowercase letters, digits and dashes`);
    if (ids.has(l.id)) err(`${W}: duplicate lens id`);
    ids.add(l.id);
    onlyEm(l.contact_html, `${W} contact_html`);
    for (const s of l.builds || []) if (!slugs.has(s)) err(`${W}: names unknown build "${s}"`);
  });
  for (const b of builds) for (const l of profile.lenses || []) {
    if (!b.why_for || !isStr(b.why_for[l.id])) warn(`builds.json ${b.slug}: no why_for line for the "${l.id}" lens`);
  }
  const n = builds.length + 3;
  if (n !== 7 && n !== 8) warn(`${n} containers: pile positions are only hand-tuned for 7 or 8, so the rest are laid out automatically`);
}

/* ---------------- rendering helpers ---------------- */
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const em = s => esc(s).replace(/&lt;em&gt;(.*?)&lt;\/em&gt;/g, '<em>$1</em>');
const strip = s => String(s ?? '').replace(/<\/?em>/g, '');
const ext = href => /^https:/.test(href) ? ' target="_blank" rel="noopener"' : '';
const a = (href, text, cls, slug, kind) => `<a class="${cls}" href="${esc(href)}"${ext(href)} data-slug="${esc(slug)}" data-kind="${esc(kind)}">${esc(text)}</a>`;
const LINKS = [['live', 'Live demo ↗'], ['github', 'GitHub ↗'], ['video', '2-min video ↗'], ['how', 'How it works ↗']];

function renderQuick(p, bs) {
  const contact = [
    a(`mailto:${p.email}`, p.email, 'q-btn main', 'quick', 'email'),
    p.linkedin ? a(p.linkedin, 'LinkedIn ↗', 'q-btn', 'quick', 'linkedin') : '',
    p.cal_link ? a(p.cal_link, 'Book 15 min ↗', 'q-btn', 'quick', 'cal') : '',
    p.cv_pdf ? a(p.cv_pdf, 'CV (PDF) ↓', 'q-btn', 'quick', 'cv_pdf') : '',
  ].join('');
  const cards = bs.map(b => {
    const live = b.status === 'live';
    const links = LINKS.filter(([k]) => b.links?.[k]).map(([k, t]) => a(b.links[k], t, 'q-btn' + (k === 'live' ? ' main' : ''), b.slug, k)).join('');
    return `
    <article class="q-card" id="q-${esc(b.slug)}" style="--c:${esc(b.color)}">
      <div class="q-ctop"><span class="q-status${live ? ' live' : ''}">${live ? '● Live' : 'Shipping soon'}</span><span class="q-kick">${esc(b.kicker)}</span></div>
      <h3>${esc(b.name)} <span>· ${esc(b.short)}</span></h3>
      <p class="q-tag">${esc(b.tagline)}</p>
      <h4>Problem</h4><p>${esc(b.problem)}</p>
      <h4>What it does</h4><ul>${b.what_it_does.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <h4>Key results</h4>
      <ul class="q-res">${b.results_full.map(r => `<li><span class="chipm ${r.pass ? 'met' : 'miss'}">${r.pass ? 'Met' : 'Missed'}</span><span><b>${esc(r.result)}</b> · ${esc(r.metric)}<small>Target ${esc(r.target)}${r.baseline ? ` · baseline ${esc(r.baseline)}` : ''}</small></span></li>`).join('')}</ul>
      <p class="q-note">${esc(b.results_note)}</p>
      <h4>Where it's weak</h4><ul>${b.misses.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <h4>Built with</h4><p>Running: ${esc(b.built_with.running.join(', '))}${b.built_with.wired.length ? `<br>Wired, live once keys go in: ${esc(b.built_with.wired.join(', '))}` : ''}</p>
      <h4>Data</h4><p>${esc(b.dataset)}</p>
      <div class="q-links">${links || '<span class="none">Links land here as this build ships.</span>'}</div>
    </article>`;
  }).join('');
  let prevOrg = null;
  const jobs = p.experience.map(e => {
    const same = prevOrg === e.org; prevOrg = e.org;
    return `
    <div class="q-job">${same ? '' : `
      <h3>${esc(e.org)}</h3><div class="meta">${esc([e.dates, e.place].filter(Boolean).join(' · '))}</div>${e.about ? `<p class="about">${esc(e.about)}</p>` : ''}`}
      <h4>${esc(e.role)}</h4>
      <ul>${e.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>`;
  }).join('');
  return `<section id="quick" class="quick" aria-labelledby="q-title">
  <div class="q-wrap">
    <div class="q-top js-only">
      <button type="button" class="q-btn" data-quick-close>← Back to the port</button>
      <button type="button" class="q-btn" data-print>Print</button>
    </div>
    <header class="q-head">
      <p class="q-kicker">Portfolio · quick view</p>
      <h1 id="q-title" tabindex="-1">${esc(p.name)}</h1>
      <p class="q-headline">${esc(p.headline)}</p>
      <p class="q-pitch">${esc(p.pitch)}</p>
      <p class="q-summary">${esc(p.summary)}</p>
      <p class="q-open">${esc(p.open_to)}</p>
      <div class="q-contact" id="q-contact">${contact}</div>
    </header>
    <ul class="q-stats">${p.stats.map(s => `<li><b>${esc(s.value)}</b><span>${esc(s.label)}</span></li>`).join('')}</ul>
    <h2>The builds</h2>
    <div class="q-cards">${cards}
    </div>
    <h2>Experience</h2>${jobs}
    <h2>Education</h2>
    <ul class="q-edu">${p.education.map(e => `<li><b>${esc(e.what)}</b><span>${esc(e.school)}</span><span>${esc(e.when)}</span></li>`).join('')}</ul>
    <p class="q-foot">${p.certificates?.length ? `Certificates: ${esc(p.certificates.join(', '))} · ` : ''}${esc(p.location_line)} · <a href="mailto:${esc(p.email)}">${esc(p.email)}</a></p>
  </div>
</section>`;
}

function renderMeta(p, bs) {
  const site = (p.site_url || '').replace(/\/$/, '');
  const title = `${p.name} · ${p.pitch}`;
  const desc = `${p.name}: ${p.headline}. ${bs.length} AI builds shipped: ${bs.map(b => `${b.name} (${b.short})`).join(', ')}.`;
  const img = site ? `${site}/assets/og-image.png` : 'assets/og-image.png';
  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: p.name, jobTitle: p.headline, description: strip(p.summary),
    ...(site ? { url: site } : {}), ...(p.linkedin ? { sameAs: [p.linkedin] } : {}),
  };
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    site ? `<link rel="canonical" href="${esc(site)}/">` : '',
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    site ? `<meta property="og:url" content="${esc(site)}/">` : '',
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(`${p.first_name}'s port: colourful shipping containers on a blue background, one lifted by a white crane claw`)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n');
}

function renderData(p, bs) {
  const json = JSON.stringify({ profile: p, builds: bs })
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<script id="port-data" type="application/json">${json}</script>`;
}

/* ---------------- inject ---------------- */
const indexPath = join(ROOT, 'index.html');
let html = '';
try { html = readFileSync(indexPath, 'utf8'); } catch (e) { err(`index.html: ${e.message}`); }
const MARKERS = ['META', 'TITLE', 'QUICK', 'DATA'];
for (const m of MARKERS) {
  const n = (html.match(new RegExp(`<!-- ${m}:START -->`, 'g')) || []).length;
  if (n !== 1 || !html.includes(`<!-- ${m}:END -->`)) err(`index.html: needs exactly one <!-- ${m}:START --> … <!-- ${m}:END --> pair`);
}

finish();

function finish() {
  for (const w of warnings) console.warn(`  warn  ${w}`);
  for (const e of errors) console.error(`  ERROR ${e}`);
  if (errors.length) { console.error(`\n✗ ${errors.length} error(s). Nothing was written.`); process.exit(1); }
  if (CHECK) { console.log(`✓ data OK: ${builds.length} builds, ${builds.length + 3} containers, ${profile.lenses.length} lenses${warnings.length ? `, ${warnings.length} warning(s)` : ''}`); process.exit(0); }
  const blocks = {
    META: renderMeta(profile, builds),
    TITLE: `<h1 class="sr">${esc(profile.name)} · ${esc(profile.pitch)}</h1>`,
    QUICK: renderQuick(profile, builds),
    DATA: renderData(profile, builds),
  };
  let out = html;
  for (const [m, body] of Object.entries(blocks)) {
    out = out.replace(new RegExp(`<!-- ${m}:START -->[\\s\\S]*?<!-- ${m}:END -->`), () => `<!-- ${m}:START -->\n${body}\n<!-- ${m}:END -->`);
  }
  if (out !== html) writeFileSync(indexPath, out);
  console.log(`✓ index.html ${out !== html ? 'updated' : 'already up to date'}: ${builds.length} builds, ${builds.length + 3} containers${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
}
