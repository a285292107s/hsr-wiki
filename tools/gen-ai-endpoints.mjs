#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { snapshotFile } from './snapshot-routes.mjs';

export const SITE_ORIGIN = 'https://myhsr.wiki';

export const OG_IMAGE = `${SITE_ORIGIN}/og.png`;

const ROOT = fileURLToPath(new URL('..', import.meta.url));

let SNAPSHOT_SYNCED_AT = '';

const messages = JSON.parse(readFileSync(new URL('../src/lib/messages.json', import.meta.url), 'utf8'));

function ui(key, params) {
  const text = messages[key];
  if (!text) fail(`缺少快照文案 ${key}`);
  return params ? text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? '')) : text;
}

const DATA_DIR = join(ROOT, 'public', 'data', 'cn');
const DIST_DIR = join(ROOT, 'dist');
const TEMPLATE_FILE = join(DIST_DIR, 'index.html');
const PRERENDER_DIR = join(DIST_DIR, 'prerender');
const SITEMAP_FILE = join(DIST_DIR, 'sitemap.xml');
const SHELL_FILE = join(PRERENDER_DIR, '_shell.html');
const SHELL_NOINDEX = '<meta name="robots" content="noindex">';
const withShellNoindex = (html) => (html.includes(SHELL_NOINDEX) ? html : html.replace('</head>', `${SHELL_NOINDEX}</head>`));

const SNAPSHOT_TEXT_LIMIT_ENTRY = 4000;
const SNAPSHOT_TEXT_LIMIT_DETAIL = 20000;

const SITE_NAME = '星铁档案馆';

const GAME_NAME = ui('meta.gameName');

const TITLE_TAIL = `${GAME_NAME} Wiki | ${SITE_NAME}`;
const MAX_CHAR_LEVEL = 80;

const CATALOG_TITLE = {
  '/character': ui('catalog.character.title'),
  '/lightcone': ui('catalog.lightcone.title'),
  '/relic': ui('catalog.relic.title'),
  '/monster': ui('catalog.monster.title'),
  '/endgame': ui('catalog.endgame.title'),
  '/currency/role': `${ui('catalog.currencyWar')} · ${ui('catalog.character.title')}`,
  '/currency/item': `${ui('catalog.currencyWar')} · ${ui('nav.cwEquipment')}`,
  '/currency/buff': `${ui('catalog.currencyWar')} · ${ui('nav.cwPortal')}`,
  '/currency/augment': `${ui('catalog.currencyWar')} · ${ui('nav.cwAugment')}`,
  '/currency/trait': `${ui('catalog.currencyWar')} · ${ui('nav.cwTrait')}`,
};

const ENDGAME_MODES = [
  { key: 'maze', label: ui('catalog.option.modeMaze'), file: 'maze.catalog.json', list: 'maze.json' },
  { key: 'story', label: ui('catalog.option.modeStory'), file: 'maze_extra.catalog.json', list: 'maze_extra.json' },
  { key: 'boss', label: ui('catalog.option.modeBoss'), file: 'maze_boss.catalog.json', list: 'maze_boss.json' },
  { key: 'peak', label: ui('catalog.option.modePeak'), file: 'maze_peak.catalog.json', list: 'maze_peak.json' },
];

const MON_RANK = {
  Minion: ui('monster.rank.minion'),
  MinionLv2: ui('monster.rank.minion'),
  Elite: ui('monster.rank.elite'),
  LittleBoss: ui('monster.rank.littleBoss'),
  BigBoss: ui('monster.rank.boss'),
};
const MON_TYPE = { BOSS: ui('monster.rank.boss'), ELITE: ui('monster.rank.elite'), MINION: ui('monster.rank.minion') };
const monRankLabel = (t) => MON_RANK[t] ?? t;
const MON_STATUS_TYPE = { Buff: ui('mob.status.buff'), Debuff: ui('mob.status.debuff'), Other: ui('mob.status.other') };
const monStatusLabel = (t) => MON_STATUS_TYPE[t] ?? t;

const CW_FB_LABEL = {
  Front: ui('catalog.position.front'),
  Back: ui('catalog.position.back'),
  Both: ui('catalog.position.both'),
};
const cwFbLabel = (t) => CW_FB_LABEL[t] ?? t;
const CW_CHARGE_LABEL = {
  Speed: ui('catalog.charge.speed'), EnergyBar: ui('catalog.charge.specialEnergy'),
  MaxSP: ui('catalog.charge.ultEnergy'), MaxHP: ui('catalog.charge.maxHp'), SP: ui('catalog.charge.sp'),
};
const cwChargeLabel = (t) => CW_CHARGE_LABEL[t] ?? t;
const CW_CAT_LABEL = { faction: ui('catalog.traitCat.faction'), combat: ui('catalog.traitCat.combat'), special: ui('catalog.traitCat.special') };
const cwCatLabel = (t) => CW_CAT_LABEL[t] ?? t;
const CW_QUALITY_LABEL = {
  Silver: ui('catalog.quality.silver'),
  Gold: ui('catalog.quality.gold'),
  Multicolor: ui('catalog.quality.multicolor'),
  Unique: ui('catalog.quality.unique'),
};
const cwQualityLabel = (t) => CW_QUALITY_LABEL[t] ?? t;

function fail(msg) {
  console.error(`[FAIL] ${msg}`);
  process.exit(1);
}

function readJson(rel) {
  const file = join(DATA_DIR, rel);
  if (!existsSync(file)) fail(`缺少数据文件 ${file}（public/data/cn/** 由 tools/converter 生成）`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(v) {
  return v == null ? '' : String(v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
}

function clean(raw) {
  if (raw == null) return '';
  return String(raw)
    .replaceAll('{SPACE}', ' ')
    .replace(/\{NICKNAME\}/g, ui('common.trailblazer'))
    .replace(/\{PROP:([A-Za-z0-9_]+)\}/g, (_m, k) => messages[`prop.${k}`] ?? k)
    .replace(/\{[FM]#([^}]*)\}/g, '$1')
    .replace(/\{RUBY_[EB]#[^}]*\}/g, '')
    .replace(/\{TEXTJOIN#\d+\}/g, '')
    .replace(/\\n|\r?\n/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const GENDER_VARIANT_RE = /\{([MF])#([^}]*)\}/g;

function pickGender(text, gender) {
  if (text == null || text === '') return text;
  let matched = false;
  const picked = String(text).replace(GENDER_VARIANT_RE, (_m, flag, body) => {
    if ((flag === 'M' ? 'male' : 'female') === gender) {
      matched = true;
      return body;
    }
    return '';
  });
  if (matched) return picked;
  return String(text).replace(GENDER_VARIANT_RE, '$2');
}

const isTrailblazerId = (id) => Number(id) >= 8000;
const genderOfId = (id) => (Number(id) % 2 === 0 ? 'female' : 'male');

const SNAPSHOT_GENDER = 'female';

function charName(entry) {
  return isTrailblazerId(entry.id) ? pickGender(entry.name, genderOfId(entry.id)) : entry.name;
}

function cwRoleName(entry) {
  return isTrailblazerId(entry.id) ? pickGender(entry.name, SNAPSHOT_GENDER) : entry.name;
}

function charDetailName(entry, raw) {
  return clean(isTrailblazerId(entry.id) ? pickGender(raw, genderOfId(entry.id)) : raw) || charName(entry);
}

function cwRoleDetailName(entry, raw) {
  return clean(isTrailblazerId(entry.id) ? pickGender(raw, SNAPSHOT_GENDER) : raw) || cwRoleName(entry);
}

function cwSeasonLabel(seasonIds) {
  const list = Array.isArray(seasonIds) ? seasonIds : (seasonIds == null ? [] : [seasonIds]);
  return list.length ? ui('settings.seasonOptN', { n: list.join(' / ') }) : '';
}
function fmtParam(value, tag, pct) {
  if (value == null || Number.isNaN(Number(value))) return null;
  let n = Number(value);
  if (pct) n *= 100;
  const m = /^f([1-6])$/.exec(tag || '');
  if (m) {
    const f = 10 ** Number(m[1]);
    return String(Math.round(n * f) / f);
  }
  return String(Math.round(n));
}

function fillParams(text, params) {
  if (!text || !Array.isArray(params) || !params.length) return text;
  return text
    .replace(/#(\d+)\[([^\]]*)\](%?)/g, (raw, i, tag, pct) => {
      const v = fmtParam(params[Number(i) - 1], tag, pct === '%');
      return v == null ? raw : v + pct;
    })
    .replace(/#(\d+)/g, (raw, i) => fmtParam(params[Number(i) - 1], '', '') ?? raw);
}

function cut(text, limit) {
  return limit && text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function plain(raw, params, limit) {
  return cut(fillParams(clean(raw), params), limit);
}

function txt(raw, params, limit = SNAPSHOT_TEXT_LIMIT_DETAIL) {
  return esc(plain(raw, params, limit));
}

function txtSafe(raw, params, limit = SNAPSHOT_TEXT_LIMIT_ENTRY, paramsSemantics = false) {
  const expanded = plain(raw, params);
  if (/#\d+\[/.test(expanded)) return '';
  if (paramsSemantics && /#\d/.test(expanded)) return '';
  return esc(cut(expanded, limit));
}

function hasParamSemantics(entry) {
  return Array.isArray(entry && entry.params)
    || Array.isArray(entry && entry.base_params)
    || Array.isArray(entry && entry.param_list);
}

function propLabel(prop) {
  if (prop && typeof prop.prop_name === 'string' && prop.prop_name) return prop.prop_name;
  const key = String((prop && (prop.property_type || prop.name)) || '');
  return key.replace(/^Extra/, '').replace(/AddedRatio\d*$/, '');
}
function propValue(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return Math.abs(n) < 1 ? `${(n * 100).toFixed(0)}%` : String(n);
}

function starText(n) {
  const num = Number(n) || 0;
  return num > 0 ? '★'.repeat(num) : '';
}

function factMeta(parts, fallbackLabel, name) {
  const bits = parts.map((p) => clean(p)).filter(Boolean);
  return bits.length ? `${name} · ${bits.join(' · ')}` : `${fallbackLabel} · ${name}`;
}

function siblingsOf(list, index, count = 4) {
  const out = [];
  const seen = new Set();
  for (let step = 1; out.length < count && step <= list.length; step += 1) {
    for (const j of [index + step, index - step]) {
      if (j < 0 || j >= list.length) continue;
      const item = list[j];
      const key = String(item.href);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= count) break;
    }
  }
  return out;
}

function crumbHtml(parts) {
  const items = parts.map(([label, href]) => (href
    ? `<a href="${esc(href)}">${esc(label)}</a>`
    : `<span>${esc(label)}</span>`));
  return `<nav class="nk-snapshot__crumbs" aria-label="面包屑">${items.join('<span class="nk-snapshot__sep">›</span>')}</nav>`;
}

function snapSection(title, html) {
  return html ? `<section class="nk-snapshot__section"><h2>${esc(title)}</h2>${html}</section>` : '';
}

function snapMore(href, label) {
  return `<p class="nk-snapshot__more"><a href="${esc(href)}">${esc(ui('snapshot.viewAll', { label }))}</a></p>`;
}

function linkList(items, entry = false) {
  const open = entry ? '<li class="nk-snapshot__entry">' : '<li>';
  const rows = items.map((it) => {
    const label = it.href
      ? `<a href="${esc(it.href)}">${esc(it.name)}</a>`
      : `<span>${esc(it.name)}</span>`;
    const meta = it.meta ? `<span class="nk-snapshot__itemmeta">${it.meta}</span>` : '';
    const desc = it.desc ? `<p class="nk-snapshot__itemdesc">${it.desc}</p>` : '';
    return `${open}${label}${meta}${desc}</li>`;
  });
  return `<ul class="nk-snapshot__list">${rows.join('')}</ul>`;
}

const DATE_SLOT = '{{nk-date}}';
const timeTag = (v) => `<time datetime="${esc(v)}">${esc(v)}</time>`;

function snapFooter(ctx) {
  const updated = ui('snapshot.updatedAt', { date: DATE_SLOT });
  const note = ui('snapshot.note', { site: SITE_NAME });
  return `<p class="nk-snapshot__meta">${esc(updated).replace(DATE_SLOT, timeTag(ctx.syncedAt))}</p>`
    + `<p class="nk-snapshot__note">${esc(note)}</p>`;
}

function factList(facts) {
  const rows = (facts || [])
    .filter(([, v]) => v != null && String(v) !== '')
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`);
  return rows.length ? `<dl class="nk-snapshot__facts">${rows.join('')}</dl>` : '';
}

function groupSections(rows, labelOf, labelSource, entries) {
  if (rows.length !== entries.length) {
    fail(`${labelSource}：分组源与条目数不等（${rows.length} vs ${entries.length}）`);
  }
  const groups = new Map();
  rows.forEach((row, i) => {
    const label = labelOf(row);
    if (!label) fail(`${labelSource}：存在取不到分组标签的条目，会产出空 <h2>`);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(entries[i]);
  });
  return [...groups.entries()].map(([label, list]) => ({ title: label, html: linkList(list, true) }));
}

function catalogBody(ctx, o) {
  const parts = ['<div class="nk-snapshot">', o.crumbs, `<h1>${esc(o.h1)}</h1>`];
  if (o.summary) parts.push(`<p class="nk-snapshot__summary">${o.summary}</p>`);
  if (o.items && o.items.length) parts.push(linkList(o.items, true));
  for (const s of o.sections || []) parts.push(snapSection(s.title, s.html));
  parts.push(snapFooter(ctx));
  parts.push('</div>');
  return parts.join('');
}

function detailBody(ctx, o) {
  const parts = ['<div class="nk-snapshot">', o.crumbs, `<h1>${esc(o.h1)}</h1>`];
  if (o.summary) parts.push(`<p class="nk-snapshot__summary">${o.summary}</p>`);
  const facts = factList(o.facts);
  if (facts) parts.push(facts);
  for (const s of o.sections || []) parts.push(snapSection(s.title, s.html));
  const links = (o.links || []).map((l) => ({ name: l.name, href: l.href }));
  if (links.length) parts.push(snapSection(o.listLabel || '同图鉴条目', linkList(links)));
  parts.push(snapFooter(ctx));
  parts.push('</div>');
  return parts.join('');
}

function ldCollection(route, title, description, entries) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    url: SITE_ORIGIN + route,
    description,
    dateModified: SNAPSHOT_SYNCED_AT,
    inLanguage: 'zh-CN',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: entries.length,
      itemListElement: entries.map((e, i) => {
        const node = { '@type': 'ListItem', position: i + 1, name: e.name };
        if (e.href) node.url = SITE_ORIGIN + e.href;
        return node;
      }),
    },
  };
}

function breadcrumbNode(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([label, href], i) => {
      const node = { '@type': 'ListItem', position: i + 1, name: label };
      if (href) node.item = SITE_ORIGIN + href;
      return node;
    }),
  };
}

function ldDataPage(route, name, description, crumbs, ctx) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_ORIGIN}${route}#page`,
        name,
        description,
        url: SITE_ORIGIN + route,
        dateModified: ctx.syncedAt,
        inLanguage: 'zh-CN',
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
        mainEntity: {
          '@type': 'Thing',
          '@id': `${SITE_ORIGIN}${route}#entry`,
          name,
          description,
        },
      },
      breadcrumbNode(crumbs),
    ],
  };
}

function ldCharacter(route, name, description, crumbs, ctx, d) {
  const attrs = [];
  const rarity = /(\d+)\s*$/.exec(String(d.rarity || ''))?.[1];
  if (rarity) attrs.push({ '@type': 'PropertyValue', name: ui('catalog.filter.rarity'), value: rarity });
  const pathName = ctx.pathNames.get(d.base_type) || d.base_type;
  if (pathName) attrs.push({ '@type': 'PropertyValue', name: ui('catalog.filter.path'), value: pathName });
  const elemName = ctx.elemNames.get(d.damage_type) || d.damage_type;
  if (elemName) attrs.push({ '@type': 'PropertyValue', name: '属性', value: elemName });
  const camp = clean(d.chara_info && d.chara_info.camp);
  if (camp) attrs.push({ '@type': 'PropertyValue', name: '阵营', value: camp });
  if (d.sp_need != null) attrs.push({ '@type': 'PropertyValue', name: ui('catalog.charge.ultEnergy'), value: String(d.sp_need) });

  const character = {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}${route}#character`,
    name,
    additionalType: 'https://schema.org/VideoGameSeries',
    description,
    inLanguage: 'zh-CN',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
  };
  if (attrs.length) character.characterAttribute = attrs;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_ORIGIN}${route}#page`,
        name,
        description,
        url: SITE_ORIGIN + route,
        dateModified: ctx.syncedAt,
        inLanguage: 'zh-CN',
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
        mainEntity: { '@id': `${SITE_ORIGIN}${route}#character` },
      },
      character,
      breadcrumbNode(crumbs),
    ],
  };
}

function serializeLd(ld) {
  return JSON.stringify(ld).replace(/</g, '\\u003c');
}

function upsertMeta(html, attr, value, content) {
  const re = new RegExp(`<meta\\s+[^>]*${attr}="${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
  const tag = `<meta ${attr}="${value}" content="${esc(content)}">`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace('</head>', `${tag}</head>`);
}

function renderSnapshot(template, page) {
  const canonical = SITE_ORIGIN + page.route;
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`);
  html = upsertMeta(html, 'name', 'description', page.description);
  html = upsertMeta(html, 'property', 'og:title', page.title);
  html = upsertMeta(html, 'property', 'og:description', page.description);
  html = upsertMeta(html, 'property', 'og:url', canonical);
  html = upsertMeta(html, 'property', 'og:image', OG_IMAGE);
  html = upsertMeta(html, 'property', 'og:locale', 'zh_CN');
  html = upsertMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = upsertMeta(html, 'name', 'twitter:title', page.title);
  html = upsertMeta(html, 'name', 'twitter:description', page.description);
  html = upsertMeta(html, 'name', 'twitter:image', OG_IMAGE);

  html = html.replace('<head>', '<head><script>document.documentElement.classList.add(\'js\')</script>');
  const headTail = `<style>html.js #app > .nk-snapshot{display:none}</style>`
    + `<link rel="canonical" href="${esc(canonical)}">`
    + `<script type="application/ld+json">${serializeLd(page.ld)}</script>`;
  html = html.replace('</head>', `${headTail}</head>`);

  const appRe = /<div id="app">\s*<\/div>/;
  if (!appRe.test(html)) {
    fail('dist/index.html 的 #app 容器不是空 div（模板结构变化），无法注入快照正文');
  }
  html = html.replace(appRe, `<div id="app">${page.body}</div>`);
  return html;
}

function renderSitemap(ctx, pages) {
  const lastmod = /^\d{4}-\d{2}-\d{2}/.test(ctx.syncedAt || '')
    ? `<lastmod>${esc(ctx.syncedAt)}</lastmod>` : '';
  const urls = pages
    .map((p) => `<url><loc>${SITE_ORIGIN}${p.route}</loc>${lastmod}</url>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

function loadContext() {
  const version = readJson('version.json');
  SNAPSHOT_SYNCED_AT = clean(version.synced_at) || '未知';
  return {
    syncedAt: SNAPSHOT_SYNCED_AT,
    versionLabel: clean(version.version_label),
    pathNames: new Map(readJson('paths.json').map((p) => [p.id, p.name])),
    elemNames: new Map(readJson('elements.json').map((e) => [e.id, e.name])),
  };
}

function pickRelease(list, label) {
  const target = String(label || '').trim();
  if (!target) return [];
  return list.filter((item) => String(item.release_version ?? '').trim() === target);
}

function makePage(family, o) {
  return { family, ...o };
}

function homePages(ctx) {
  const chars = readJson('characters.json').filter((c) => c.name);
  const cones = readJson('light_cones.json').filter((c) => c.name);
  const relics = readJson('relics.json').filter((r) => r.name);
  const title = TITLE_TAIL;
  const groups = [
    {
      label: ui('catalog.character.title'),
      listHref: '/character',
      rows: pickRelease(chars, ctx.versionLabel).sort((a, b) => Number(b.id) - Number(a.id)),
      href: (c) => `/character/${c.id}`,
      meta: (c) => `${starText(c.rarity)} · ${ctx.elemNames.get(c.element) || c.element} · ${ctx.pathNames.get(c.path) || c.path}`,
    },
    {
      label: ui('catalog.lightcone.title'),
      listHref: '/lightcone',
      rows: pickRelease(cones, ctx.versionLabel).sort((a, b) => Number(b.id) - Number(a.id)),
      href: (c) => `/lightcone/${c.id}`,
      meta: (c) => `${starText(c.rarity)} · ${ctx.pathNames.get(c.path) || c.path}`,
    },
    {
      label: ui('nav.relic'),
      listHref: '/relic',
      rows: pickRelease(relics, ctx.versionLabel).sort((a, b) => Number(b.id) - Number(a.id)),
      href: (r) => `/relic/${r.id}`,
      meta: (r) => (Array.isArray(r.require_num) && r.require_num.includes(4)
        ? `${ui('relic.setType.cavern')} · ${ui('relic.setPieces', { n: 4 })}`
        : `${ui('relic.setType.planar')} · ${ui('relic.setPieces', { n: 2 })}`),
    },
  ];
  const sections = [];
  const ldEntries = [];
  for (const g of groups) {
    if (!g.rows.length) continue;
    const items = g.rows.map((row) => ({ name: row.name, href: g.href(row), meta: g.meta(row) }));
    sections.push({ title: `${g.label}（${items.length}）`, html: linkList(items, true) + snapMore(g.listHref, g.label) });
    for (const it of items) ldEntries.push(it);
  }
  const versionText = ctx.versionLabel
    ? `${ctx.versionLabel} ${ui('home.releaseTitleNoVersion')}`
    : ui('home.releaseTitleNoVersion');
  const summaryPlain = ui('snapshot.sum.home', { site: GAME_NAME, extra: versionText });
  const body = catalogBody(ctx, {
    crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('home.releaseTitleNoVersion'), null]]),
    h1: SITE_NAME,
    summary: esc(summaryPlain),
    items: [],
    sections: sections.length
      ? sections
      : [{ title: ui('home.releaseTitleNoVersion'), html: `<p>本版本暂无新增条目。</p>` }],
  });
  const description = cut(summaryPlain, 150);
  return [makePage('/', {
    route: '/',
    title,
    description,
    ld: ldCollection('/', title, description, ldEntries),
    body,
  })];
}

function characterPages(ctx) {
  const list = readJson('characters.json').filter((c) => c.name);
  const ordered = [...list].sort((a, b) => {
    const at = Number(a.id) >= 8000 ? 1 : 0;
    const bt = Number(b.id) >= 8000 ? 1 : 0;
    if (at !== bt) return at - bt;
    return Number(b.id) - Number(a.id);
  });
  const links = ordered.map((c) => ({ name: charName(c), href: `/character/${c.id}` }));
  const title = `${CATALOG_TITLE['/character']} - ${TITLE_TAIL}`;
  const summaryPlain = ui('snapshot.sum.character', { site: GAME_NAME, n: ordered.length });
  const items = ordered.map((c) => ({
    name: charName(c),
    href: `/character/${c.id}`,
    meta: `${starText(c.rarity)} · ${ctx.elemNames.get(c.element) || c.element} · ${ctx.pathNames.get(c.path) || c.path}`,
  }));
  const pages = [makePage('character-list', {
    route: '/character',
    title,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/character', CATALOG_TITLE['/character'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/character'], null]]),
      h1: CATALOG_TITLE['/character'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  ordered.forEach((entry, idx) => {
    const d = readJson(`characters/${entry.id}.json`);
    const name = charDetailName(entry, d.name);
    const route = `/character/${entry.id}`;
    const stats = d.stats || {};
    const statKey = stats['6'] ? '6' : Object.keys(stats).map(Number).filter((k) => !Number.isNaN(k)).sort((a, b) => b - a)[0];
    const st = statKey != null ? stats[String(statKey)] : null;
    const stories = (d.chara_info && d.chara_info.stories) || {};
    const firstStory = Object.keys(stories).sort((a, b) => Number(a) - Number(b)).map((k) => stories[k]).find((s) => clean(s));
    const sourceSummary = clean(firstStory);
    const rarityNum = /(\d+)\s*$/.exec(String(d.rarity || ''))?.[1];
    const description = sourceSummary
      ? cut(sourceSummary, 150)
      : cut(factMeta(
        [starText(rarityNum), ctx.elemNames.get(d.damage_type) || d.damage_type, ctx.pathNames.get(d.base_type) || d.base_type],
        CATALOG_TITLE['/character'],
        name,
      ), 150);

    const facts = [
      [ui('catalog.filter.rarity'), esc(starText(/(\d+)\s*$/.exec(String(d.rarity || ''))?.[1]))],
      [ui('catalog.filter.path'), esc(ctx.pathNames.get(d.base_type) || d.base_type || '')],
      ['属性', esc(ctx.elemNames.get(d.damage_type) || d.damage_type || '')],
      ['阵营', txt(d.chara_info && d.chara_info.camp, null, 200)],
      [ui('catalog.charge.ultEnergy'), d.sp_need != null ? esc(String(d.sp_need)) : ''],
      ['配音（中文）', txt(d.chara_info && d.chara_info.va && d.chara_info.va.chinese, null, 100)],
    ];
    if (st) {
      facts.push(
        ['生命（满级）', esc(String(Math.round(st.hp_base + st.hp_add * (MAX_CHAR_LEVEL - 1))))],
        ['攻击（满级）', esc(String(Math.round(st.attack_base + st.attack_add * (MAX_CHAR_LEVEL - 1))))],
        ['防御（满级）', esc(String(Math.round(st.defence_base + st.defence_add * (MAX_CHAR_LEVEL - 1))))],
        ['速度', esc(String(st.speed_base))],
        [ui('prop.CriticalChanceBase'), st.critical_chance != null ? esc(`${(st.critical_chance * 100).toFixed(1)}%`) : ''],
        [ui('prop.CriticalDamageBase'), st.critical_damage != null ? esc(`${(st.critical_damage * 100).toFixed(1)}%`) : ''],
      );
    }

    const skillHtml = Object.values(d.skills || {})
      .filter((sk) => sk && sk.name)
      .map((sk) => {
        const levels = Object.keys(sk.level || {}).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => b - a);
        const params = levels.length ? sk.level[String(levels[0])]?.param_list : null;
        const head = `${txt(sk.name, null, 200)}${sk.type_name ? `（${txt(sk.type_name, null, 40)}）` : ''}`;
        return `<li><span>${head}</span><p>${txt(sk.desc, params)}</p></li>`;
      })
      .join('');
    const rankHtml = Object.values(d.ranks || {})
      .filter((rk) => rk && rk.name)
      .map((rk) => `<li><span>${esc(`星魂 ${rk.id}`)} ${txt(rk.name, null, 200)}</span><p>${txt(rk.desc, rk.param_list)}</p></li>`)
      .join('');
    const exRank = d.ex_rank;
    const exRankHtml = exRank && exRank.name
      ? `<ul class="nk-snapshot__blocks"><li><span>${txt(exRank.name, null, 200)}</span><p>${txt(exRank.desc, exRank.param_list)}</p></li></ul>`
      : '';
    const storyHtml = Object.keys(stories)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => stories[k])
      .filter((s) => clean(s))
      .map((s, i) => `<li><span>${esc(`档案 ${i + 1}`)}</span><p>${txt(s)}</p></li>`)
      .join('');

    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/character'], '/character'], [name, null]]),
      h1: name,
      summary: sourceSummary ? esc(cut(sourceSummary, 200)) : '',
      facts,
      sections: [
        { title: '技能', html: skillHtml ? `<ul class="nk-snapshot__blocks">${skillHtml}</ul>` : '' },
        { title: ui('char.sec.eidolons'), html: rankHtml ? `<ul class="nk-snapshot__blocks">${rankHtml}</ul>` : '' },
        { title: exRank && exRank.title ? exRank.title : '', html: exRankHtml },
        { title: '角色档案', html: storyHtml ? `<ul class="nk-snapshot__blocks">${storyHtml}</ul>` : '' },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴角色',
    });

    pages.push(makePage('character-detail', {
      route,
      title: `${name} - ${TITLE_TAIL}`,
      description,
      ld: ldCharacter(route, name, description,
        [[ui('nav.home'), '/'], [CATALOG_TITLE['/character'], '/character'], [name, route]], ctx, d),
      body,
    }));
  });
  return pages;
}

function lightconePages(ctx) {
  const list = readJson('light_cones.json').filter((c) => c.name);
  const ordered = [...list].sort((a, b) => {
    const aH = Number(a.id) >= 24000 ? 1 : 0;
    const bH = Number(b.id) >= 24000 ? 1 : 0;
    if (aH !== bH) return aH - bH;
    return Number(b.id) - Number(a.id);
  });
  const links = ordered.map((c) => ({ name: c.name, href: `/lightcone/${c.id}` }));
  const charNames = new Map(
    readJson('characters.json').filter((c) => c.name).map((c) => [String(c.id), clean(charName(c))]),
  );
  const summaryPlain = ui('snapshot.sum.lightcone', { site: GAME_NAME, n: ordered.length });
  const items = ordered.map((c) => ({
    name: c.name,
    href: `/lightcone/${c.id}`,
    meta: [starText(c.rarity), ctx.pathNames.get(c.path) || c.path, txtSafe(c.skill_name, null, 60)].filter(Boolean).join(' · '),
  }));
  const pages = [makePage('lightcone-list', {
    route: '/lightcone',
    title: `${CATALOG_TITLE['/lightcone']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/lightcone', CATALOG_TITLE['/lightcone'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/lightcone'], null]]),
      h1: CATALOG_TITLE['/lightcone'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  ordered.forEach((entry, idx) => {
    const d = readJson(`light_cones/${entry.id}.json`);
    const name = clean(d.name) || entry.name;
    const route = `/lightcone/${entry.id}`;
    const phases = Object.keys(d.stats || {}).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
    const lastPhase = phases.length ? d.stats[String(phases[phases.length - 1])] : null;
    const sourceSummary = clean(d.desc) || clean(d.story);
    const description = sourceSummary
      ? cut(sourceSummary, 150)
      : cut(factMeta([starText(d.rarity), ctx.pathNames.get(d.path) || d.path], CATALOG_TITLE['/lightcone'], name), 150);
    const facts = [
      [ui('catalog.filter.rarity'), esc(starText(d.rarity))],
      [ui('catalog.filter.path'), esc(ctx.pathNames.get(d.path) || d.path || '')],
      ['光锥技能', txt(d.skill && d.skill.name, null, 100)],
      ['叠影上限', d.max_rank != null ? esc(String(d.max_rank)) : ''],
      ['晋阶阶段', d.max_promotion != null ? esc(String(d.max_promotion)) : ''],
    ];
    if (lastPhase) {
      const lv = lastPhase.max_level || MAX_CHAR_LEVEL;
      facts.push(
        ['生命（满级）', esc(String(Math.round(lastPhase.hp_base + lastPhase.hp_add * (lv - 1))))],
        ['攻击（满级）', esc(String(Math.round(lastPhase.attack_base + lastPhase.attack_add * (lv - 1))))],
        ['防御（满级）', esc(String(Math.round(lastPhase.defence_base + lastPhase.defence_add * (lv - 1))))],
      );
    }
    const levels = Object.keys((d.skill && d.skill.level) || {}).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => b - a);
    const skillParams = levels.length ? d.skill.level[String(levels[0])]?.param_list : null;
    const adapt = (d.recommend_chars || [])
      .map((c) => ({ id: c.id, rank: c.rank, name: charNames.get(String(c.id)) }))
      .filter((c) => c.name);
    const phaseHtml = phases
      .map((p) => {
        const s = d.stats[String(p)];
        const lv = s.max_level || MAX_CHAR_LEVEL;
        return `<li><span>${esc(`突破 ${p} · Lv.${lv}`)}</span><p>${esc(`生命 ${Math.round(s.hp_base + s.hp_add * (lv - 1))} · 攻击 ${Math.round(s.attack_base + s.attack_add * (lv - 1))} · 防御 ${Math.round(s.defence_base + s.defence_add * (lv - 1))}`)}</p></li>`;
      })
      .join('');
    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/lightcone'], '/lightcone'], [name, null]]),
      h1: name,
      summary: sourceSummary ? esc(cut(sourceSummary, 200)) : '',
      facts,
      sections: [
        {
          title: '光锥技能',
          html: d.skill && d.skill.name
            ? `<ul class="nk-snapshot__blocks"><li><span>${txt(d.skill.name, null, 100)}</span><p>${txt(d.skill.desc, skillParams)}</p></li></ul>`
            : '',
        },
        { title: '晋阶属性', html: phaseHtml ? `<ul class="nk-snapshot__blocks">${phaseHtml}</ul>` : '' },
        {
          title: ui('lc.sec.recommended'),
          html: adapt.length
            ? linkList(adapt.map((c) => ({ name: c.name, href: `/character/${c.id}`, meta: esc(`REC. ${c.rank}`) })))
            : '',
        },
        { title: '卡面故事', html: d.story ? `<p>${txt(d.story, null, SNAPSHOT_TEXT_LIMIT_DETAIL)}</p>` : '' },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴光锥',
    });
    pages.push(makePage('lightcone-detail', {
      route,
      title: `${name} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, name, description,
        [[ui('nav.home'), '/'], [CATALOG_TITLE['/lightcone'], '/lightcone'], [name, route]], ctx),
      body,
    }));
  });
  return pages;
}

function relicPages(ctx) {
  const list = readJson('relics.json').filter((r) => r.name);
  const ordered = [...list].sort((a, b) => Number(b.id) - Number(a.id));
  const links = ordered.map((r) => ({ name: r.name, href: `/relic/${r.id}` }));
  const setTag = (r) => (Array.isArray(r.require_num) && r.require_num.includes(4)
    ? `${ui('relic.setType.cavern')} · ${ui('relic.setPieces', { n: 4 })}`
    : `${ui('relic.setType.planar')} · ${ui('relic.setPieces', { n: 2 })}`);
  const summaryPlain = ui('snapshot.sum.relic', { site: GAME_NAME, n: ordered.length });
  const items = ordered.map((r) => ({ name: r.name, href: `/relic/${r.id}`, meta: esc(setTag(r)) }));
  const pages = [makePage('relic-list', {
    route: '/relic',
    title: `${CATALOG_TITLE['/relic']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/relic', CATALOG_TITLE['/relic'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/relic'], null]]),
      h1: CATALOG_TITLE['/relic'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  ordered.forEach((entry, idx) => {
    const name = clean(entry.name) || `#${entry.id}`;
    const route = `/relic/${entry.id}`;
    const reqNums = Array.isArray(entry.require_num) ? [...entry.require_num].sort((a, b) => a - b) : [];
    const descriptions = entry.descriptions || {};
    const params = entry.param_list || {};
    const effectHtml = reqNums
      .map((n) => `<li><span>${esc(`${n} 件套`)}</span><p>${txt(descriptions[String(n)], params[String(n)])}</p></li>`)
      .join('');
    const pieceHtml = (entry.pieces || [])
      .map((p) => `<li><span>${txt(p.type_name, null, 40)}</span><p>${esc(`最高等级 ${p.max_level} · 稀有度 ${starText(p.rarity)}`)}</p></li>`)
      .join('');
    const effectTexts = reqNums.map((n) => plain(descriptions[String(n)], params[String(n)]));
    const firstEffect = effectTexts.find(Boolean);
    const sourceSummary = firstEffect || '';
    const setTypeText = Array.isArray(entry.require_num) && entry.require_num.includes(4) ? ui('relic.setType.cavern') : ui('relic.setType.planar');
    const description = sourceSummary
      ? cut(sourceSummary, 150)
      : cut(factMeta([setTypeText], CATALOG_TITLE['/relic'], name), 150);
    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/relic'], '/relic'], [name, null]]),
      h1: name,
      summary: sourceSummary ? esc(cut(sourceSummary, 200)) : '',
      facts: [
        [ui('catalog.filter.setType'), esc(Array.isArray(entry.require_num) && entry.require_num.includes(4) ? ui('relic.setType.cavern') : ui('relic.setType.planar'))],
        ['套装效果件数', esc(reqNums.join(' / '))],
        ['部位数', esc(String((entry.pieces || []).length))],
        ['上线版本', txt(entry.release_version, null, 40)],
      ],
      sections: [
        { title: ui('relic.sec.effect'), html: effectHtml ? `<ul class="nk-snapshot__blocks">${effectHtml}</ul>` : '' },
        { title: ui('relic.parts'), html: pieceHtml ? `<ul class="nk-snapshot__blocks">${pieceHtml}</ul>` : '' },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴遗器',
    });
    pages.push(makePage('relic-detail', {
      route,
      title: `${name} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, name, description,
        [[ui('nav.home'), '/'], [CATALOG_TITLE['/relic'], '/relic'], [name, route]], ctx),
      body,
    }));
  });
  return pages;
}

function monsterPages(ctx) {
  const list = readJson('monsters.json').filter((m) => m.name);
  const links = list.map((m) => ({ name: m.name, href: `/monster/${m.id}` }));
  const summaryPlain = ui('snapshot.sum.monster', { site: GAME_NAME, n: list.length });
  const items = list.map((m) => ({
    name: m.name,
    href: `/monster/${m.id}`,
    meta: [
      MON_TYPE[m.type] ?? m.type,
      (m.weak || []).map((e) => ctx.elemNames.get(e) || e).join('/'),
      m.camp || '',
    ].filter(Boolean).map(esc).join(' · '),
  }));
  const pages = [makePage('monster-list', {
    route: '/monster',
    title: `${CATALOG_TITLE['/monster']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/monster', CATALOG_TITLE['/monster'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/monster'], null]]),
      h1: CATALOG_TITLE['/monster'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  list.forEach((entry, idx) => {
    const d = readJson(`monsters/${entry.id}.json`);
    const name = clean(d.name) || entry.name;
    const route = `/monster/${entry.id}`;
    const weak = (d.weak || []).map((e) => ctx.elemNames.get(e) || e);
    const resist = Object.entries(d.resist || {}).map(([k, v]) => `${ctx.elemNames.get(k) || k} ${Math.round(Number(v) * 100)}%`);
    const sourceSummary = clean(d.intro);
    const description = sourceSummary
      ? cut(sourceSummary, 150)
      : cut(factMeta([monRankLabel(d.rank), d.camp], CATALOG_TITLE['/monster'], name), 150);
    const skillHtml = (d.skills || [])
      .filter((s) => s && s.name)
      .map((s) => {
        const metaParts = [s.tag, s.type_desc, s.damage_type ? (ctx.elemNames.get(s.damage_type) || s.damage_type) : ''].filter(Boolean);
        const fx = (s.extra_effects || [])
          .filter((f) => f && f.name)
          .map((f) => `<p>附带效果 ${txt(f.name, null, 60)}${f.desc ? `：${txt(f.desc, f.param_list)}` : ''}</p>`)
          .join('');
        const rawParams = Array.isArray(s.param_list) && s.param_list.length
          ? `<p>参数 ${s.param_list.map((v) => esc(String(v))).join(' / ')}</p>`
          : '';
        return `<li><span>${txt(s.name, null, 100)}${metaParts.length ? `（${txt(metaParts.join(' · '), null, 60)}）` : ''}</span><p>${txt(s.desc, s.param_list)}</p>${rawParams}${fx}</li>`;
      })
      .join('');
    const facts = [
      [ui('catalog.filter.category'), txt(monRankLabel(d.rank), null, 40)],
      ['阵营', txt(d.camp, null, 60)],
      ['图鉴编号', esc(String(d.id))],
      ['韧性', d.stance != null ? esc(String(d.stance)) : ''],
      [ui('mob.resist.stance'), esc(weak.join(' / '))],
      [ui('mob.resist.damage'), esc(resist.join(' / '))],
      ['生命（基准值）', d.stats?.hp != null ? esc(String(d.stats.hp)) : ''],
      ['攻击（基准值）', d.stats?.atk != null ? esc(String(d.stats.atk)) : ''],
      ['防御（基准值）', d.stats?.def != null ? esc(String(d.stats.def)) : ''],
      ['速度（基准值）', d.stats?.speed != null ? esc(String(d.stats.speed)) : ''],
    ];
    const statusHtml = (d.statuses || [])
      .filter((s) => s && s.name)
      .map((s) => {
        const statusLabel = monStatusLabel(s.type) || MON_STATUS_TYPE.Other;
        const meta = `${statusLabel}${s.dispel ? ' · 可驱散' : ''}`;
      })
      .join('');
    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/monster'], '/monster'], [name, null]]),
      h1: name,
      summary: sourceSummary ? esc(cut(sourceSummary, 200)) : '',
      facts,
      sections: [
        { title: ui('mob.sec.record'), html: sourceSummary ? `<p>${txt(d.intro, null, SNAPSHOT_TEXT_LIMIT_DETAIL)}</p>` : '' },
        { title: '技能', html: skillHtml ? `<ul class="nk-snapshot__blocks">${skillHtml}</ul>` : '' },
        { title: ui('mob.sec.status'), html: statusHtml ? `<ul class="nk-snapshot__blocks">${statusHtml}</ul>` : '' },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴敌对物种',
    });
    pages.push(makePage('monster-detail', {
      route,
      title: `${name} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, name, description,
        [[ui('nav.home'), '/'], [CATALOG_TITLE['/monster'], '/monster'], [name, route]], ctx),
      body,
    }));
  });
  return pages;
}

const SEASON_TZ_OFFSET = '+08:00';
const SEASON_TZ_MS = 8 * 3600 * 1000;
const BARE_SEASON_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

function seasonTimeMs(s) {
  if (!s) return null;
  const raw = String(s).trim();
  if (!raw) return null;
  const m = BARE_SEASON_TIME.exec(raw);
  const iso = m
    ? `${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}${SEASON_TZ_OFFSET}`
    : raw;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

function seasonDateParts(s) {
  if (!s) return null;
  const raw = String(s).trim();
  const m = BARE_SEASON_TIME.exec(raw);
  if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  const t = seasonTimeMs(raw);
  if (t == null) return null;
  const d = new Date(t + SEASON_TZ_MS);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
}

function dateRange(entry) {
  const start = seasonDateParts(entry.live_begin);
  const end = seasonDateParts(entry.live_end);
  if (start && end) return `${start} – ${end}`;
  if (start) return `${start} –`;
  if (end) return `– ${end}`;
  return '';
}

function seasonStatus(entry) {
  const start = seasonTimeMs(entry.live_begin) ?? seasonTimeMs(entry.begin);
  const end = seasonTimeMs(entry.live_end) ?? seasonTimeMs(entry.end);
  const now = Date.now();
  if (start != null && now < start) return 'upcoming';
  if (end != null && now > end) return 'ended';
  if (start != null || end != null) return 'live';
  return 'unknown';
}

const seasonStatusLabel = (status) => ui(`endgame.status.${status}`);

function endgamePages(ctx) {
  const catalogs = ENDGAME_MODES.map((m) => ({ mode: m, db: readJson(m.file) }));
  const fullLists = new Map(ENDGAME_MODES.map((m) => [m.key, readJson(m.list)]));
  const all = [];
  for (const { mode, db } of catalogs) {
    for (const [id, entry] of Object.entries(db)) {
      if (!entry || !clean(entry.zh)) continue;
      all.push({ mode, id, entry, name: clean(entry.zh) });
    }
  }
  const sortKey = (entry) => {
    const begin = String(entry.live_begin || '');
    if (begin) return { date: begin, isBegin: true };
    return { date: String(entry.live_end || ''), isBegin: false };
  };
  all.sort((a, b) => {
    const ka = sortKey(a.entry);
    const kb = sortKey(b.entry);
    if (ka.date && kb.date && ka.date !== kb.date) return ka.date < kb.date ? 1 : -1;
    if (ka.date && kb.date) {
      if (ka.isBegin !== kb.isBegin) return ka.isBegin ? -1 : 1;
    } else if (ka.date) {
      return -1;
    } else if (kb.date) {
      return 1;
    }
    return Number(String(b.id).replace(/\D/g, '')) - Number(String(a.id).replace(/\D/g, ''));
  });

  const summaryPlain = ui('snapshot.endgameSummary', {
    site: GAME_NAME,
    modes: ENDGAME_MODES.map((m) => m.label).join('、'),
    n: all.length,
  });
  const items = all.map((s) => ({
    name: s.name,
    href: `/endgame/${s.mode.key}/${s.id}`,
    meta: [esc(s.mode.label), esc(dateRange(s.entry)), esc(ui('snapshot.enemyCount', { n: (s.entry.monsters || []).length }))].filter(Boolean).join(' · '),
  }));
  const pages = [makePage('endgame-list', {
    route: '/endgame',
    title: `${CATALOG_TITLE['/endgame']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/endgame', CATALOG_TITLE['/endgame'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/endgame'], null]]),
      h1: CATALOG_TITLE['/endgame'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  const guide = readJson('endgame_guide.json');
  const MODE_CHOICE_LABEL = {
    fixed: ui('egm.choice.fixed'),
    per_team: ui('egm.choice.perTeam'),
    per_stage: ui('egm.choice.perStage'),
    per_king: ui('egm.choice.perKing'),
  };
  const modeChoiceLabel = (t) => MODE_CHOICE_LABEL[t] ?? t;
  for (const { mode } of catalogs) {
    const modeOrdered = all.filter((s) => s.mode.key === mode.key);
    if (!modeOrdered.length) continue;
    const g = guide.modes?.[mode.key];
    const system = g?.system || null;
    const systemName = clean(system?.name) || ui('egm.sec.buffs');
    const livePick = modeOrdered.find((s) => seasonStatus(s.entry) === 'live') || null;
    const current = livePick || modeOrdered[0];
    const currentStatus = seasonStatus(current.entry);
    const cur = current.entry;
    const curFull = (fullLists.get(mode.key) || {})[current.id] || cur;
    const floors = curFull.floor_details || [];
    const levelsFull = curFull.levels || [];
    const halfs = floors.length ? ((floors[0].stage1 ? 1 : 0) + (floors[0].stage2 ? 1 : 0)) : 0;
    const knights = levelsFull.filter((l) => l.kind === 'knight').length;
    const kings = levelsFull.filter((l) => l.kind === 'king').length;
    const withTargets = levelsFull.filter((l) => (l.targets || []).length).length;
    const ruleSections = (g?.sections || []).map((sec) => {
      const lines = String(sec.text || '').split('\\n').map((l) => l.trim()).filter(Boolean);
      const paras = lines.filter((l) => !l.startsWith('●') && !l.startsWith('○'));
      const items = lines.filter((l) => l.startsWith('●') || l.startsWith('○')).map((l) => l.replace(/^[●○]\s*/, ''));
      return {
        title: clean(sec.title),
        html: [
          paras.map((p) => `<p>${txt(p, null, 400)}</p>`).join(''),
          items.length ? `<ul class="nk-snapshot__list">${items.map((i) => `<li>${txt(i, null, 200)}</li>`).join('')}</ul>` : '',
        ].join(''),
      };
    });
    const seasonLinks = modeOrdered.slice(0, 8).map((s) => ({ name: s.name, href: `/endgame/${mode.key}/${s.id}` }));
    const otherModeLinks = catalogs
      .filter((c) => c.mode.key !== mode.key)
      .map((c) => ({ name: c.mode.label, href: `/endgame/${c.mode.key}` }));
    const description = cut(
      factMeta([mode.label, systemName, ui('egm.seasonCount', { n: modeOrdered.length })], CATALOG_TITLE['/endgame'], mode.label), 150,
    );
    const route = `/endgame/${mode.key}`;
    pages.push(makePage('endgame-mode', {
      route,
      title: `${mode.label} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, mode.label, description,
        [[ui('nav.home'), '/'], [CATALOG_TITLE['/endgame'], '/endgame'], [mode.label, route]], ctx),
      body: detailBody(ctx, {
        crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/endgame'], '/endgame'], [mode.label, null]]),
        h1: mode.label,
        summary: '',
        facts: [
          [
            livePick ? ui('egm.currentSeason') : ui('egm.latestSeason'),
            !livePick && currentStatus !== 'unknown'
              ? esc(ui('egm.latestSeasonWith', { status: seasonStatusLabel(currentStatus) }))
              : esc(current.name),
          ],
          [ui('egm.stat.floors'), floors.length ? esc(ui('egm.value.floors', { n: floors.length })) : ''],
          [ui('egm.stat.halfs'), halfs ? esc(ui('egm.value.halfs', { n: halfs })) : ''],
          [ui('egm.stat.levels'), levelsFull.length ? esc(ui('vor.stageCount', { n: levelsFull.length })) : ''],
          [ui('egm.stat.knights'), knights ? esc(ui('vor.stageCount', { n: knights })) : ''],
          [ui('egm.stat.kings'), kings ? esc(ui('vor.stageCount', { n: kings })) : ''],
          [ui('egm.stat.targets'), withTargets ? esc(ui('vor.stageCount', { n: withTargets })) : ''],
          [ui('egm.stat.countdown'), curFull.countdown ? esc(ui('egm.value.countdown', { n: curFull.countdown })) : ''],
          [ui('egm.stat.scoreCap'), curFull.clear_score ? esc(String(curFull.clear_score)) : ''],
          [ui('egm.stat.tierce'), curFull.tierce ? ui('egm.value.tierceOn') : ui('egm.value.tierceOff')],
          [ui('egm.fact.buffSystem'), esc(systemName)],
          [ui('egm.fact.perSeason'), system ? esc(String(system.count)) : ''],
          [ui('egm.fact.choiceMode'), system ? esc(modeChoiceLabel(system.choice)) : ''],
        ],
        sections: [
          ...ruleSections,
          { title: ui('egm.sec.seasons'), html: linkList(seasonLinks) },
        ],
        links: otherModeLinks,
        listLabel: ui('egm.othersAria'),
      }),
    }));
  }

  for (const { mode, db } of catalogs) {
    const keys = Object.keys(db).filter((k) => db[k] && clean(db[k].zh));
    const modeOrdered = all.filter((s) => s.mode.key === mode.key);
    const links = modeOrdered.map((s) => ({ name: s.name, href: `/endgame/${s.mode.key}/${s.id}` }));
    const guideMode = guide.modes?.[mode.key];
    const systemName = clean(guideMode?.system?.name) || ui('egm.sec.buffs');
    for (const id of keys) {
      const entry = db[id];
      const name = clean(entry.zh);
      const route = `/endgame/${mode.key}/${id}`;
      const idx = links.findIndex((l) => l.href === route);
      const buffs = (entry.buffs || []).map((b) => b.name).filter(Boolean);
      const monsters = (entry.monsters || []).filter((m) => m && m.name);
      const finalM = (entry.final_monsters || []).filter((m) => m && m.name);
      const monsterHtml = monsters
        .map((m) => {
          const bits = [monRankLabel(m.rank), m.camp, (m.weak || []).map((e) => ctx.elemNames.get(e) || e).join('/')].filter(Boolean);
          return `<li><span>${txt(m.name, null, 100)}</span><p>${txt(bits.join(' · '), null, 120)}</p></li>`;
        })
        .join('');
      const description = cut(factMeta(
        [mode.label, dateRange(entry), `${buffs.length} 项赛季增益`, ui('snapshot.enemyCount', { n: monsters.length })],
        CATALOG_TITLE['/endgame'],
        name,
      ), 150);
      const body = detailBody(ctx, {
        crumbs: crumbHtml([[ui('nav.home'), '/'], [CATALOG_TITLE['/endgame'], '/endgame'], [name, null]]),
        h1: name,
        summary: '',
        facts: [
          [ui('egm.fact.mode'), esc(mode.label)],
          ['赛季编号', esc(String(id))],
          ['排期', esc(dateRange(entry))],
          ['赛季增益数', esc(String(buffs.length))],
          ['敌方条目数', esc(String(monsters.length))],
          ['常驻关卡', entry.permanent ? '是' : ''],
          ['测试期', entry.test ? '是' : ''],
        ],
        sections: [
          { title: systemName, html: buffs.length ? `<ul class="nk-snapshot__list">${buffs.map((b) => `<li>${txt(b, null, 100)}</li>`).join('')}</ul>` : '' },
          { title: '最终层阵容', html: finalM.length ? `<ul class="nk-snapshot__blocks">${finalM.map((m) => `<li><span>${txt(m.name, null, 100)}</span><p>${txt([monRankLabel(m.rank), m.camp].filter(Boolean).join(' · '), null, 80)}</p></li>`).join('')}</ul>` : '' },
          { title: ui('egd.enemySetup'), html: monsterHtml ? `<ul class="nk-snapshot__blocks">${monsterHtml}</ul>` : '' },
          {
            title: '模式机制',
            html: [
              entry.tierce ? `<p>星启模式：关卡 ${txt(entry.tierce.id, null, 20)}${(entry.tierce.damage_types || []).length ? ` · 弱点 ${txt((entry.tierce.damage_types || []).map((e) => ctx.elemNames.get(e) || e).join('、'), null, 80)}` : ''}</p>` : '',
              (entry.levels || []).length ? `<p>异相仲裁关卡组成：${txt((entry.levels || []).map((l) => (l.kind === 'king' ? '王棋最终关' : '骑士试炼')).join(' · '), null, 120)}</p>` : '',
            ].join(''),
          },
        ],
        links: siblingsOf(links, idx < 0 ? 0 : idx),
        listLabel: `同模式赛季（${mode.label}）`,
      });
      pages.push(makePage('endgame-detail', {
        route,
        title: `${name} - ${mode.label} - ${TITLE_TAIL}`,
        description,
        ld: ldDataPage(route, name, description,
          [[ui('nav.home'), '/'], [CATALOG_TITLE['/endgame'], '/endgame'], [name, route]], ctx),
        body,
      }));
    }
  }
  return pages;
}

function currencyHubPages(ctx) {
  const roleData = readJson('currency/role.json');
  const traitData = readJson('currency/traits.json');
  const seasonsData = readJson('currency/seasons.json');
  const seasons = seasonsData.seasons || [];
  const seasonId = seasonsData.current_season ?? roleData.season?.id ?? null;
  const current = seasons.find((s) => s.id === seasonId) ?? null;
  const roles = roleData.roles || [];
  const traits = traitData.traits || [];
  const listRoles = seasonId == null ? roles : roles.filter((r) => (r.season_ids || []).includes(seasonId));
  const listTraits = seasonId == null ? traits : traits.filter((t) => t.season_id === seasonId);

  const themeLabel = (key) => ({
    camp: ui('cwHub.themeCamp'),
    talent: ui('cwHub.themeTalent'),
    division: ui('cwHub.themeDivision'),
    encounter: ui('cwHub.themeEncounter'),
    spotlight: ui('cwHub.themeSpotlight'),
  }[key] || key);
  const themeCount = (key, n) => {
    if (key === 'camp') return ui('cwHub.themeCampUnit', { n });
    if (key === 'division') return ui('cwHub.themeDivisionUnit', { n });
    return ui('cwHub.themeCount', { n });
  };
  const seasonsList = seasons.map((s) => ({
    name: s.name || ui('cwHub.seasonMark', { n: s.id }),
    href: '/currency',
    meta: s.id === seasonId ? esc(ui('cwHub.currentBadge')) : '',
    desc: txtSafe(s.desc || '', null, 160),
  }));

  const sections = [];
  const ldEntries = [];
  if (seasonsList.length) {
    sections.push({ title: ui('cwHub.timelineTitle'), html: linkList(seasonsList, true) });
    ldEntries.push(...seasonsList);
  }
  if (current) {
    const themeItems = (current.themes || []).map((theme) => ({
      name: themeLabel(theme.key),
      meta: esc(themeCount(theme.key, theme.count)),
      desc: theme.names && theme.names.length ? txtSafe(theme.names.join(' · '), null, 200) : '',
    }));
    sections.push({
      title: `${ui('cwHub.mastheadTitle')} · ${current.name}`,
      html: current.desc ? `<p>${esc(current.desc)}</p>` : '',
    });
    if (themeItems.length) {
      sections.push({ title: ui('cwHub.themeTitle'), html: linkList(themeItems, false) });
    }
  }
  if (listRoles.length) {
    const items = listRoles.map((r) => ({ name: cwRoleName(r), href: `/currency/role/${r.id}`, meta: esc(ui('snapshot.costLabel', { n: r.rarity })) }));
    sections.push({ title: `${ui('catalog.character.title')}（${items.length}）`, html: linkList(items, true) + snapMore('/currency/role', ui('catalog.character.title')) });
    ldEntries.push(...items);
  }
  if (listTraits.length) {
    const items = listTraits.map((t) => ({ name: t.name, href: `/currency/trait/${t.id}`, meta: esc(cwCatLabel(t.cat)) }));
    sections.push({ title: `${ui('nav.cwTrait')}（${items.length}）`, html: linkList(items, true) + snapMore('/currency/trait', ui('nav.cwTrait')) });
    ldEntries.push(...items);
  }
  const summaryPlain = ui('snapshot.sum.cwHub', { site: GAME_NAME });
  const title = `${ui('cwHub.mastheadTitle')} - ${TITLE_TAIL}`;
  const body = catalogBody(ctx, {
    crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), null]]),
    h1: ui('cwHub.mastheadTitle'),
    summary: esc(summaryPlain),
    items: [],
    sections: sections.length ? sections : [{ title: ui('cwHub.noSeason'), html: '<p></p>' }],
  });
  return [makePage('currency-hub', {
    route: '/currency',
    title,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/currency', ui('cwHub.mastheadTitle'), cut(summaryPlain, 150), ldEntries),
    body,
  })];
}

function currencyRolePages(ctx) {
  const roleData = readJson('currency/role.json');
  const seasonId = roleData.season?.id ?? null;
  const roles = roleData.roles || [];
  const listRoles = seasonId == null ? roles : roles.filter((r) => (r.season_ids || []).includes(seasonId));
  const links = roles.map((r) => ({ name: cwRoleName(r), href: `/currency/role/${r.id}` }));
  const chargeText = (r) => (r.charge_type || []).map((c) => cwChargeLabel(c)).join(' · ');
  const summaryPlain = ui('snapshot.sum.cwRole', { site: GAME_NAME, n: listRoles.length });
  const items = listRoles.map((r) => ({
    name: cwRoleName(r),
    href: `/currency/role/${r.id}`,
    meta: [esc(ui('snapshot.costLabel', { n: r.rarity })), esc(cwFbLabel(r.front_back_type)), esc(chargeText(r))].filter(Boolean).join(' · '),
    desc: txtSafe((r.traits || []).map((t) => t.name).filter(Boolean).join('、'), null, 200),
  }));
  const pages = [makePage('currency-role-list', {
    route: '/currency/role',
    title: `${CATALOG_TITLE['/currency/role']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/currency/role', CATALOG_TITLE['/currency/role'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/role'], null]]),
      h1: CATALOG_TITLE['/currency/role'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  roles.forEach((entry, idx) => {
    const d = readJson(`currency/role/${entry.id}.json`);
    const name = cwRoleDetailName(entry, d.name);
    const seasonLabel = cwSeasonLabel(d.season_ids);
    const titleName = seasonLabel ? `${name} · ${seasonLabel}` : name;
    const route = `/currency/role/${entry.id}`;
    const starKeys = Object.keys(d.stars || {}).sort((a, b) => Number(a) - Number(b));
    const description = cut(factMeta(
      [`${d.rarity}费`, d.front_back_type ? (cwFbLabel(d.front_back_type)) : '', chargeText(d)],
      CATALOG_TITLE['/currency/role'],
      titleName,
    ), 150);
    const traitHtml = (d.traits || []).map((tr) => {
      const layerText = (tr.layers || [])
        .map((l) => {
          const props = [...(l.member_props || []), ...(l.all_props || [])]
            .map((p) => `${propLabel(p)} ${propValue(p.value)}`).join('、');
          return `${l.layer} 人：${plain(l.desc, l.params)}${props ? `（${props}）` : ''}`;
        })
        .filter(Boolean)
        .join('；');
      return `<li><span>${txt(tr.name, null, 100)}</span><p>${txt(tr.desc, tr.desc_params)}</p>${layerText ? `<p>${txt(layerText, null, SNAPSHOT_TEXT_LIMIT_DETAIL)}</p>` : ''}</li>`;
    }).join('');
    const starHtml = starKeys.map((k) => {
      const s = d.stars[k];
      const groups = ['front_show_skill', 'back_show_skill', 'servant_show_skill'];
      const skills = groups
        .flatMap((g) => (s[g] || []))
        .filter((sk) => sk && sk.name)
        .map((sk) => {
          const lv = sk.level && sk.level['1'];
          return `<li><p>${txt(sk.name, null, 100)}：${txt(sk.desc, lv ? lv.param_list : null)}</p></li>`;
        })
        .join('');
      const line = [
        s.front_one_word_desc ? `前台「${clean(s.front_one_word_desc)}」` : '',
        s.back_one_word_desc ? `后台「${clean(s.back_one_word_desc)}」` : '',
        s.front_power_base != null ? `前台强度 ${s.front_power_base}` : '',
        s.back_power_base != null ? `后台强度 ${s.back_power_base}` : '',
      ].filter(Boolean).join(' · ');
      return `<li><span>${esc(`${k} 星`)}</span>${line ? `<p>${txt(line, null, 300)}</p>` : ''}${skills ? `<ul>${skills}</ul>` : ''}</li>`;
    }).join('');
    const rankHtml = (d.rank || []).filter((rk) => rk && rk.name)
      .map((rk) => `<li><span>${txt(rk.name, null, 100)}</span><p>${txt(rk.desc, rk.param_list)}</p></li>`)
      .join('');
    const equipHtml = (d.equipment || []).filter((eq) => eq && eq.desc)
      .map((eq) => {
        const props = [...(eq.owner_props || []), ...(eq.all_props || [])]
          .map((p) => `${propLabel(p)} ${propValue(p.value)}`).join('、');
        return `<li><span>${esc(ui('mob.levelTag', { n: eq.level }))}</span><p>${txt(eq.desc, eq.param_list)}${props ? `（${props}）` : ''}</p></li>`;
      })
      .join('');
    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/role'], '/currency/role'], [name, null]]),
      h1: name,
      summary: '',
      facts: [
        [ui('catalog.filter.cost'), esc(`${d.rarity} 费`)],
        ['定位', txt(cwFbLabel(d.front_back_type), null, 40)],
        [ui('catalog.filter.chargeType'), txt(chargeText(d), null, 80)],
        [ui('catalog.filter.expert'), d.is_expert ? '是' : '否'],
        ['赛季', esc((d.season_ids || []).join(' / '))],
        ['羁绊数', esc(String((d.traits || []).length))],
        ['星魂数', esc(String((d.rank || []).length))],
      ],
      sections: [
        { title: ui('nav.cwTraitShort'), html: traitHtml ? `<ul class="nk-snapshot__blocks">${traitHtml}</ul>` : '' },
        { title: '星级与技能', html: starHtml ? `<ul class="nk-snapshot__blocks">${starHtml}</ul>` : '' },
        { title: ui('char.sec.eidolons'), html: rankHtml ? `<ul class="nk-snapshot__blocks">${rankHtml}</ul>` : '' },
        { title: '专属装备', html: equipHtml ? `<ul class="nk-snapshot__blocks">${equipHtml}</ul>` : '' },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴角色',
    });
    pages.push(makePage('currency-role-detail', {
      route,
      title: `${titleName} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, name, description,
        [[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/role'], '/currency/role'], [name, route]], ctx),
      body,
    }));
  });
  return pages;
}

function currencyListPages(ctx) {
  const pages = [];

  const equipData = readJson('currency/equipment.json');
  const equipSeason = equipData.season?.id ?? null;
  const equip = (equipData.items || []).filter((e) => e.name && (equipSeason == null || (e.season_ids || []).includes(equipSeason)));
  const equipSummary = ui('snapshot.sum.cwItem', { site: GAME_NAME, n: equip.length });
  const equipItems = equip.map((e) => {
    const tags = (e.tags || []).map((t) => clean(t.desc)).filter(Boolean).join('、');
    const props = (e.props || []).map((p) => `${propLabel(p)} ${propValue(p.value)}`).join('、');
    return {
      name: e.name,
      href: null,
      meta: [esc(e.category_name || e.category || ''), esc(e.ability_name || '')].filter(Boolean).join(' · '),
      desc: [txtSafe(e.desc, null, 400, hasParamSemantics(e)), txtSafe(tags, null, 200, hasParamSemantics(e)), txtSafe(props, null, 200)].filter(Boolean).join(' '),
    };
  });
  pages.push(makePage('currency-equip-list', {
    route: '/currency/item',
    title: `${CATALOG_TITLE['/currency/item']} - ${TITLE_TAIL}`,
    description: cut(equipSummary, 150),
    ld: ldCollection('/currency/item', CATALOG_TITLE['/currency/item'], cut(equipSummary, 150), equipItems),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/item'], null]]),
      h1: CATALOG_TITLE['/currency/item'],
      summary: esc(equipSummary),
      items: equipItems,
    }),
  }));

  const portalData = readJson('currency/portals.json');
  const portalSeason = portalData.season?.id ?? null;
  const portals = (portalData.portals || []).filter((p) => p.in_book && p.title && (portalSeason == null || p.season_id === portalSeason));
  const portalSummary = ui('snapshot.sum.cwPortal', { site: GAME_NAME, n: portals.length });
  const portalItems = portals.map((p) => ({ name: p.title, href: null, meta: esc(ui('nav.cwPortal')), desc: txtSafe(p.desc, p.params, 400, hasParamSemantics(p)) }));
  pages.push(makePage('currency-portal-list', {
    route: '/currency/buff',
    title: `${CATALOG_TITLE['/currency/buff']} - ${TITLE_TAIL}`,
    description: cut(portalSummary, 150),
    ld: ldCollection('/currency/buff', CATALOG_TITLE['/currency/buff'], cut(portalSummary, 150), portalItems),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/buff'], null]]),
      h1: CATALOG_TITLE['/currency/buff'],
      summary: esc(portalSummary),
      items: portalItems,
    }),
  }));

  const augData = readJson('currency/augments.json');
  const augSeason = augData.season?.id ?? null;
  const augments = (augData.augments || []).filter((a) => a.name && (augSeason == null || a.season_id === augSeason));
  const augSummary = ui('snapshot.sum.cwAugment', { site: GAME_NAME, n: augments.length });
  const augItems = augments.map((a) => ({
    name: a.name,
    href: null,
    meta: txt(a.quality ? cwQualityLabel(a.quality) : '', null, 40),
    desc: txtSafe(a.desc, a.params, 400, hasParamSemantics(a)),
  }));
  pages.push(makePage('currency-augment-list', {
    route: '/currency/augment',
    title: `${CATALOG_TITLE['/currency/augment']} - ${TITLE_TAIL}`,
    description: cut(augSummary, 150),
    ld: ldCollection('/currency/augment', CATALOG_TITLE['/currency/augment'], cut(augSummary, 150), augItems),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/augment'], null]]),
      h1: CATALOG_TITLE['/currency/augment'],
      summary: esc(augSummary),
      items: augItems,
    }),
  }));

  return pages;
}

function currencyTraitPages(ctx) {
  const traitData = readJson('currency/traits.json');
  const seasonId = traitData.season?.id ?? null;
  const traits = traitData.traits || [];
  const listTraits = seasonId == null ? traits : traits.filter((t) => t.season_id === seasonId);
  const roles = readJson('currency/role.json').roles || [];
  const links = traits.map((t) => ({ name: t.name, href: `/currency/trait/${t.id}` }));
  const summaryPlain = ui('snapshot.cwTraitSummary', { site: GAME_NAME, n: listTraits.length });
  const items = listTraits.map((t) => ({
    name: t.name,
    href: `/currency/trait/${t.id}`,
    meta: [esc(cwCatLabel(t.cat)), esc(ui('egm.value.floors', { n: (t.layers || []).length }))].filter(Boolean).join(' · '),
    desc: txtSafe(t.simple_desc || t.desc, t.base_params, 200, hasParamSemantics(t)),
  }));
  const pages = [makePage('currency-trait-list', {
    route: '/currency/trait',
    title: `${CATALOG_TITLE['/currency/trait']} - ${TITLE_TAIL}`,
    description: cut(summaryPlain, 150),
    ld: ldCollection('/currency/trait', CATALOG_TITLE['/currency/trait'], cut(summaryPlain, 150), items),
    body: catalogBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/trait'], null]]),
      h1: CATALOG_TITLE['/currency/trait'],
      summary: esc(summaryPlain),
      items,
    }),
  })];

  traits.forEach((entry, idx) => {
    const name = clean(entry.name) || `#${entry.id}`;
    const seasonLabel = cwSeasonLabel(entry.season_id);
    const titleName = seasonLabel ? `${name} · ${seasonLabel}` : name;
    const route = `/currency/trait/${entry.id}`;
    const members = roles.filter((r) => (r.trait_list || []).includes(Number(entry.id)));
    const sourceSummary = plain(entry.simple_desc, entry.base_params) || plain(entry.desc, entry.base_params);
    const description = sourceSummary
      ? cut(sourceSummary, 150)
      : cut(factMeta([cwCatLabel(entry.cat), entry.activation_type], CATALOG_TITLE['/currency/trait'], name), 150);
    const layerItem = (l, actLabel) => {
      const props = [...(l.member_props || []), ...(l.all_props || [])]
        .map((p) => `${propLabel(p)} ${propValue(p.value)}`).join('、');
      const quality = l.quality ? `${cwQualityLabel(l.quality)} · ` : '';
      return `<li><span>${esc(`${quality}${actLabel}`)}</span><p>${txt(l.desc, l.params)}${l.buff_desc ? ` ${txt(l.buff_desc, l.buff_params)}` : ''}</p>${props ? `<p>${txt(props, null, 600)}</p>` : ''}</li>`;
    };
    const special = entry.special || null;
    const astro = !!special && special.kind === 'astropolis';
    const actLabelOf = (l) => (astro ? `第 ${l.layer} 级` : `${l.layer} 人`);
    const layerHtml = (entry.layers || []).map((l) => layerItem(l, actLabelOf(l))).join('');
    const rulesHtml = special && special.kind === 'rules'
      ? (special.rules || []).map((rule) => {
          const inner = (rule.layers || []).map((l) => layerItem(l, `${l.layer} 人`)).join('');
          const rdesc = txt(rule.rule_desc, rule.rule_params || []);
          return `<li><p><b>${esc(rule.name)}</b></p>${rdesc ? `<p>${rdesc}</p>` : ''}${inner ? `<ul class="nk-snapshot__blocks">${inner}</ul>` : ''}</li>`;
        }).join('')
      : '';
    const remarkHtml = (entry.remarks || [])
      .map((r) => txtSafe(r.desc, r.params, SNAPSHOT_TEXT_LIMIT_DETAIL))
      .filter(Boolean)
      .map((text) => `<li><p>${text}</p></li>`)
      .join('');
    const body = detailBody(ctx, {
      crumbs: crumbHtml([[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/trait'], '/currency/trait'], [name, null]]),
      h1: name,
      summary: sourceSummary ? esc(cut(sourceSummary, 200)) : '',
      facts: [
        [ui('catalog.filter.category'), txt(cwCatLabel(entry.cat), null, 40)],
        ['激活方式', txt(entry.activation_type, null, 60)],
        [astro ? '档位数' : '层级数', esc(String((entry.layers || []).length))],
        ['成员数', esc(String(members.length))],
        ['所属赛季', entry.season_id != null ? esc(String(entry.season_id)) : ''],
      ],
      sections: [
        { title: ui('ctrait.sec.effect'), html: clean(entry.desc) ? `<p>${txt(entry.desc, entry.base_params, SNAPSHOT_TEXT_LIMIT_DETAIL)}</p>` : '' },
        { title: ui('ctrait.sec.layers'), html: layerHtml ? `<ul class="nk-snapshot__blocks">${layerHtml}</ul>` : '' },
        { title: ui('ctrait.sec.rules'), html: rulesHtml ? `<ul class="nk-snapshot__blocks">${rulesHtml}</ul>` : '' },
        { title: ui('ctrait.sec.mechanics'), html: remarkHtml ? `<ul class="nk-snapshot__blocks">${remarkHtml}</ul>` : '' },
        {
          title: ui('ctrait.sec.members'),
          html: members.length
            ? linkList(members.map((m) => ({ name: cwRoleName(m), href: `/currency/role/${m.id}`, meta: esc(ui('snapshot.costLabel', { n: m.rarity })) })))
            : '',
        },
      ],
      links: siblingsOf(links, idx),
      listLabel: '同图鉴羁绊',
    });
    pages.push(makePage('currency-trait-detail', {
      route,
      title: `${titleName} - ${TITLE_TAIL}`,
      description,
      ld: ldDataPage(route, name, description,
        [[ui('nav.home'), '/'], [ui('catalog.currencyWar'), '/currency'], [CATALOG_TITLE['/currency/trait'], '/currency/trait'], [name, route]], ctx),
      body,
    }));
  });
  return pages;
}

function pctText(v) {
  if (v == null || !Number.isFinite(Number(v))) return '';
  const n = Number(v);
  return `${Math.round(Math.max(0, Math.min(100, n <= 1 ? n * 100 : n)) * 10) / 10}%`;
}

function buildPages(ctx) {
  return [
    ...homePages(ctx),
    ...characterPages(ctx),
    ...lightconePages(ctx),
    ...relicPages(ctx),
    ...monsterPages(ctx),
    ...endgamePages(ctx),
    ...currencyHubPages(ctx),
    ...currencyRolePages(ctx),
    ...currencyListPages(ctx),
    ...currencyTraitPages(ctx),
  ];
}

function main() {
  if (!existsSync(TEMPLATE_FILE)) {
    fail(`缺少 ${TEMPLATE_FILE}：请先执行 \`pnpm exec vite build\`（快照模板必须是构建产物，禁止用源码模板）`);
  }
  const shellSource = existsSync(SHELL_FILE) ? SHELL_FILE : TEMPLATE_FILE;
  const template = readFileSync(shellSource, 'utf8').split(SHELL_NOINDEX).join('');
  if (shellSource === TEMPLATE_FILE && template.includes('class="nk-snapshot"')) {
    fail(`${TEMPLATE_FILE} 已是注入过的快照且缺少 ${SHELL_FILE}：请先执行 \`pnpm exec vite build\` 重建纯 shell 模板`);
  }
  const ctx = loadContext();
  const pages = buildPages(ctx);

  rmSync(PRERENDER_DIR, { recursive: true, force: true });
  mkdirSync(PRERENDER_DIR, { recursive: true });
  writeFileSync(SHELL_FILE, withShellNoindex(template));

  let bytes = 0;
  let homeHtml = null;
  for (const page of pages) {
    const out = join(PRERENDER_DIR, snapshotFile(page.route));
    mkdirSync(dirname(out), { recursive: true });
    const html = renderSnapshot(template, page);
    writeFileSync(out, html);
    bytes += Buffer.byteLength(html);
    if (page.route === '/') homeHtml = html;
  }
  if (homeHtml == null) fail('未构建 route="/" 的 home 页面，无法覆盖 dist/index.html');
  writeFileSync(TEMPLATE_FILE, homeHtml);
  const sitemap = renderSitemap(ctx, pages);
  writeFileSync(SITEMAP_FILE, sitemap);
  bytes += Buffer.byteLength(sitemap);

  const byFamily = new Map();
  for (const p of pages) byFamily.set(p.family, (byFamily.get(p.family) || 0) + 1);
  console.log(`[OK] 快照 ${pages.length} 个 → ${PRERENDER_DIR}（+${(bytes / 1024 / 1024).toFixed(2)} MB）`);
  for (const [family, count] of [...byFamily.entries()].sort()) {
    console.log(`  ${family}: ${count}`);
  }
  console.log(`[OK] ${SHELL_FILE}（纯 shell，非快照，已跳过注入）`);
  console.log(`[OK] ${TEMPLATE_FILE} = home 快照（与 prerender/home.html 字节一致，供路由 / 直接命中）`);
  console.log(`[OK] ${SITEMAP_FILE}（${pages.length} <loc>，origin=${SITE_ORIGIN}）`);

  const fileCount = countFiles(PRERENDER_DIR);
  if (fileCount !== pages.length) fail(`快照文件数 ${fileCount} ≠ 页面数 ${pages.length}（应已排除 _ 前缀非快照）`);
}

function countFiles(dir) {
  let n = 0;
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) n += countFiles(p);
    else if (name.name.endsWith('.html') && !name.name.startsWith('_')) n += 1;
  }
  return n;
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  main();
}
