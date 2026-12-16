import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Expected values come from the spec, not from importing src/config.ts,
// so tests stay at the public build-output seam.
const ORIGIN = 'https://prateekchaplot.github.io';
const BASE_PATH = '/blog';
const SITE_TITLE = 'Prateek Chaplot';
const GITHUB_URL = 'https://github.com/prateekchaplot';

const dist = (path) =>
  fileURLToPath(new URL(`../dist/${path}`, import.meta.url));

const readDist = (path) => readFileSync(dist(path), 'utf8');

const attrs = (html, name) =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => m[0]);

const attrValue = (tag, name) => {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return match?.[1];
};

const findTag = (html, name, attr, value) =>
  attrs(html, name).find((tag) => attrValue(tag, attr) === value);

const tagHtml = (html, name) => {
  const match = html.match(
    new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'),
  );
  assert.ok(match, `expected a <${name}> element`);
  return match[0];
};

// Mirrors the base-path join rules from src/config.ts without importing it.
const resolveInternalReference = (reference) => {
  if (reference.startsWith('#')) return true;
  const base = BASE_PATH.replace(/\/+$/, '');
  if (reference !== base && !reference.startsWith(`${base}/`)) return false;
  const withoutBase = reference.slice(base.length).replace(/^\/+/, '');
  const file =
    withoutBase === '' || withoutBase.endsWith('/')
      ? `${withoutBase}index.html`
      : withoutBase;
  return existsSync(dist(file)) && statSync(dist(file)).isFile();
};

test('production build emits the home page', () => {
  assert.ok(
    existsSync(dist('index.html')),
    'expected dist/index.html to be emitted for the home route',
  );
});

test('home page renders a semantic document with site identity', () => {
  const html = readDist('index.html');

  assert.match(html, /<html\b[^>]*\slang="en"/i);
  assert.match(tagHtml(html, 'title'), new RegExp(SITE_TITLE));

  const description = findTag(html, 'meta', 'name', 'description');
  assert.ok(description, 'expected a meta description');
  assert.ok(attrValue(description, 'content')?.trim().length > 0);

  const canonical = findTag(html, 'link', 'rel', 'canonical');
  assert.ok(canonical, 'expected a canonical link');
  assert.equal(attrValue(canonical, 'href'), `${ORIGIN}${BASE_PATH}/`);

  const header = tagHtml(html, 'header');
  const homeLink = header.match(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
  assert.ok(homeLink, 'expected a home link in the header');
  assert.equal(homeLink[1], `${BASE_PATH}/`);
  assert.match(homeLink[2], new RegExp(SITE_TITLE));

  const main = tagHtml(html, 'main');
  assert.match(main, new RegExp(SITE_TITLE));
  assert.ok(
    attrs(html, 'a').some((tag) => attrValue(tag, 'href') === '#main'),
    'expected a skip link to #main',
  );
  assert.ok(
    attrs(main, 'main').some((tag) => attrValue(tag, 'id') === 'main'),
    'expected <main id="main"> to be the skip link target',
  );

  const footer = tagHtml(html, 'footer');
  assert.ok(
    attrs(footer, 'a').some(
      (tag) => attrValue(tag, 'href') === GITHUB_URL && /GitHub/i.test(tag),
    ),
    'expected a footer link to GitHub',
  );
});

test('home page local references carry the base path and resolve', () => {
  const html = readDist('index.html');
  const references = [...html.matchAll(/\b(?:href|src)="([^"]+)"/gi)]
    .map((match) => match[1])
    .filter((ref) => !/^[a-z][a-z0-9+.-]*:/i.test(ref));

  assert.ok(references.length > 0, 'expected local references in the page');
  for (const reference of references) {
    assert.ok(
      resolveInternalReference(reference),
      `expected local reference ${reference} to be base-prefixed and exist in dist`,
    );
  }

  const assetReferences = references.filter(
    (ref) => !ref.startsWith('#') && !ref.endsWith('/'),
  );
  assert.ok(
    assetReferences.length > 0,
    'expected at least one base-prefixed asset reference (stylesheet)',
  );
});
