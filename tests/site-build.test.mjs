import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sax from 'sax';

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

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

const decodeHtmlEntities = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity.startsWith('#')) {
      const code =
        entity[1].toLowerCase() === 'x'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });

// Markdown rendering applies smart typography, so rendered text can contain
// curly quotes, ellipses, and dashes where the Markdown source uses ASCII.
const normalizeTypography = (text) =>
  text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u2013/g, '--')
    .replace(/\u2014/g, '---');

const attrValue = (tag, name) => {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return match ? decodeHtmlEntities(match[1]) : undefined;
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

const ogTag = (html, property) => findTag(html, 'meta', 'property', property);

const textOf = (markup) =>
  decodeHtmlEntities(markup.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

const documentTitle = (html) => textOf(tagHtml(html, 'title'));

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

const absoluteHref = (pathname) => `${ORIGIN}${BASE_PATH}${pathname}`;

const absolutePostHref = (slug) => absoluteHref(`/posts/${slug}/`);

// Mirrors the feed's documented link rules: root-relative references carry the
// base path, other relative references resolve against the Post URL.
const absoluteContentReference = (reference, baseUrl) => {
  if (reference === '' || reference.startsWith('#')) return reference;

  if (reference.startsWith('/') && !reference.startsWith('//')) {
    const base = BASE_PATH.replace(/\/+$/, '');
    return reference === base || reference.startsWith(`${base}/`)
      ? `${ORIGIN}${reference}`
      : `${ORIGIN}${base}${reference}`;
  }

  try {
    return new URL(reference, baseUrl).href;
  } catch {
    return reference;
  }
};

const localReferences = (html) =>
  [...html.matchAll(/\b(?:href|src)="([^"]+)"/gi)]
    .map((match) => match[1])
    .filter((reference) => !/^[a-z][a-z0-9+.-]*:/i.test(reference));

const assertLocalReferencesResolve = (html, context) => {
  const references = localReferences(html);
  assert.ok(references.length > 0, `expected local references in ${context}`);

  for (const reference of references) {
    if (reference.startsWith('#')) {
      const fragment = reference.slice(1);
      if (fragment) {
        assert.ok(
          new RegExp(`\\sid="${escapeRegExp(fragment)}"`).test(html),
          `expected fragment ${reference} in ${context} to target an element id`,
        );
      }
      continue;
    }

    assert.ok(
      resolveInternalReference(reference),
      `expected local reference ${reference} in ${context} to be base-prefixed and exist in dist`,
    );
  }
};

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const POSTS_DIR = fileURLToPath(new URL('../src/content/posts', import.meta.url));
const PAGES_DIR = fileURLToPath(new URL('../src/content/pages', import.meta.url));

// Returns the emitted stylesheet path for a page, relative to dist/.
const emittedStylesheetPath = (html) => {
  const link = attrs(html, 'link').find(
    (tag) => attrValue(tag, 'rel') === 'stylesheet',
  );
  assert.ok(link, 'expected a linked stylesheet');

  const href = attrValue(link, 'href');
  assert.ok(
    href?.startsWith(`${BASE_PATH}/`),
    `expected the stylesheet ${href} to be base-prefixed`,
  );
  return href.slice(BASE_PATH.length + 1);
};

const escapeRegExp = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseFrontMatter = (source) => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  assert.ok(match, 'expected Markdown file to start with YAML front matter');
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const field = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    assert.ok(field, `unexpected front matter line: ${line}`);
    let value = field[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[field[1]] = value;
  }
  return { data, body: source.slice(match[0].length) };
};

// These mirror the documented slug and date-format rules without importing
// src/, so tests stay at the public build-output seam.
const toSlug = (file) =>
  file
    .replace(/\.md$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const readContent = (directory) =>
  readdirSync(directory)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const source = readFileSync(join(directory, file), 'utf8');
      const { data, body } = parseFrontMatter(source);
      return { file, slug: toSlug(file), body, data };
    });

const readPosts = () => readContent(POSTS_DIR);
const readPages = () => readContent(PAGES_DIR);

// A Post without a `draft` field is a Published Post; only `draft: true`
// marks a Draft.
const isDraft = (post) => post.data.draft?.toLowerCase() === 'true';
const readPublishedPosts = () => readPosts().filter((post) => !isDraft(post));

const toDate = (value) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);

const isoDate = (date) => date.toISOString().slice(0, 10);

const formatDate = (date) =>
  new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);

const compareSlugs = (a, b) => (a === b ? 0 : a < b ? -1 : 1);

const newestFirst = (posts) =>
  [...posts].sort((a, b) => {
    const difference =
      toDate(b.data.pubDate).valueOf() - toDate(a.data.pubDate).valueOf();
    return difference || compareSlugs(a.slug, b.slug);
  });

const feedChild = (element, name) =>
  element.children.find((child) => child.name === name);

const feedText = (element, name) => {
  const child = feedChild(element, name);
  assert.ok(child, `expected a <${name}> element in the feed`);
  return child.text.trim();
};

const makeFeedNode = (name, attributes = {}) => ({
  name,
  attributes,
  children: [],
  text: '',
});

// Parses dist/rss.xml with a strict XML parser so malformed escaping or
// mismatched tags fail the test rather than slipping through string matching.
const readFeedChannel = () => {
  const document = makeFeedNode('#document');
  const stack = [document];
  const parser = sax.parser(true, { trim: false });

  parser.onopentag = ({ name, attributes }) => {
    const element = makeFeedNode(name, attributes);
    stack.at(-1).children.push(element);
    stack.push(element);
  };
  parser.onclosetag = () => {
    stack.pop();
  };
  parser.ontext = (text) => {
    stack.at(-1).text += text;
  };
  parser.oncdata = (text) => {
    stack.at(-1).text += text;
  };
  parser.onerror = (error) => {
    throw error;
  };

  parser.write(readDist('rss.xml')).close();
  assert.equal(stack.length, 1, 'expected the feed to be well-formed XML');

  const rss = document.children.find((child) => child.name === 'rss');
  assert.ok(rss, 'expected an <rss> root element');
  const channel = feedChild(rss, 'channel');
  assert.ok(channel, 'expected a <channel> element in the feed');

  return { rss, channel };
};

const feedItems = () => {
  const { channel } = readFeedChannel();
  return channel.children.filter((child) => child.name === 'item');
};

const homeListingEntries = (html) => {
  const main = tagHtml(html, 'main');
  return [...main.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)].map(
    (match) => match[0],
  );
};

const emittedPostSlugs = () =>
  readdirSync(dist('posts'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

// Every emitted HTML page, relative to dist/.
const emittedHtmlFiles = (directory = '', files = []) => {
  for (const entry of readdirSync(dist(directory), { withFileTypes: true })) {
    const path = directory ? `${directory}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      emittedHtmlFiles(path, files);
    } else if (entry.name.endsWith('.html')) {
      files.push(path);
    }
  }

  return files;
};

// Expected SEO metadata for every content-driven route, derived from the
// repository content and the documented URL rules rather than from src/.
const seoExpectations = () => [
  {
    route: 'index.html',
    title: SITE_TITLE,
    description: null,
    url: absoluteHref('/'),
    ogType: 'website',
  },
  ...readPublishedPosts().map((post) => ({
    route: `posts/${post.slug}/index.html`,
    title: `${post.data.title} | ${SITE_TITLE}`,
    description: post.data.description,
    url: absolutePostHref(post.slug),
    ogType: 'article',
  })),
  ...readPages().map((page) => ({
    route: `${page.slug}/index.html`,
    title: `${page.data.title} | ${SITE_TITLE}`,
    description: page.data.description ?? null,
    url: absoluteHref(`/${page.slug}/`),
    ogType: 'website',
  })),
];

const stripFencedCode = (markdown) =>
  markdown.replace(/^```[\s\S]*?^```/gm, '');

const stripStrongEmphasis = (markdown) =>
  markdown.replace(/\*\*[^*]+\*\*/g, '');

const runBuild = () => {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npm, ['run', 'build'], {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 180_000,
  });
  return {
    status: result.status,
    output: `${result.stdout ?? ''}\n${result.stderr ?? ''}`.replace(
      /\u001b\[[0-9;]*m/g,
      '',
    ),
  };
};

const writeFixture = (path, lines) =>
  writeFileSync(path, [...lines, ''].join('\n'));

const removeFixture = (path, file) => {
  rmSync(path, { force: true });
  assert.equal(
    existsSync(path),
    false,
    `expected temporary fixture ${file} to be cleaned up`,
  );
};

const withFixtureAt = async (path, file, lines, callback) => {
  try {
    writeFixture(path, lines);
    return await callback({ file, path, slug: toSlug(file) });
  } finally {
    removeFixture(path, file);
  }
};

const withFixture = (directory, name, lines, callback) => {
  const file = `tmp-${process.pid}-${Date.now()}-${name}.md`;
  return withFixtureAt(join(directory, file), file, lines, callback);
};

const withPostFixture = (name, lines, callback) =>
  withFixture(POSTS_DIR, name, lines, callback);

// Creates several Post fixtures at once, then cleans them all up even when
// creation or the callback throws. The callback receives the fixtures keyed by
// the alias used in `specs`.
const withPostFixtures = async (specs, callback) => {
  const fixtures = {};

  try {
    for (const [alias, { name, lines }] of Object.entries(specs)) {
      const file = `tmp-${process.pid}-${Date.now()}-${name}.md`;
      const path = join(POSTS_DIR, file);
      writeFixture(path, lines);
      fixtures[alias] = { file, path, slug: toSlug(file) };
    }

    return await callback(fixtures);
  } finally {
    for (const { file, path } of Object.values(fixtures)) {
      removeFixture(path, file);
    }
  }
};

const withPageFixture = (name, lines, callback) =>
  withFixture(PAGES_DIR, name, lines, callback);

const withExactPageFixture = (file, lines, callback) => {
  const path = join(PAGES_DIR, file);
  assert.equal(
    existsSync(path),
    false,
    `refusing to overwrite existing Page fixture ${file}`,
  );
  return withFixtureAt(path, file, lines, callback);
};

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const startDevServer = (port) => {
  const child = spawn(
    process.execPath,
    [
      fileURLToPath(
        new URL('../node_modules/astro/bin/astro.mjs', import.meta.url),
      ),
      'dev',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    {
      cwd: ROOT,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  child.output = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (data) => {
    child.output += data;
  });
  child.stderr.on('data', (data) => {
    child.output += data;
  });

  return child;
};

const stopDevServer = async (child) => {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    child.kill('SIGTERM');
  }

  await Promise.race([once(child, 'exit'), sleep(5_000)]);
};

const waitForDevServer = async (url, child) => {
  const deadline = Date.now() + 60_000;
  let lastError;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `the dev server exited before it became ready:\n${child.output}`,
      );
    }

    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = `HTTP ${response.status} from ${url}`;
    } catch (error) {
      lastError = error.message;
    }

    await sleep(200);
  }

  throw new Error(
    `the dev server did not become ready at ${url} (${lastError}):\n${child.output}`,
  );
};

const assertRenderedMarkdown = (html, markdown, options = {}) => {
  const stripped = stripFencedCode(markdown);
  const decodedHtml = normalizeTypography(decodeHtmlEntities(html));
  const linkHref = options.linkHref ?? ((href) => href);

  for (const level of [2, 3, 4, 5, 6]) {
    if (new RegExp(`^#{${level}}\\s`, 'm').test(stripped)) {
      assert.match(
        html,
        new RegExp(`<h${level}\\b`, 'i'),
        `expected rendered <h${level}> for Markdown heading`,
      );
    }
  }

  if (/^[-*]\s/m.test(stripped)) {
    assert.match(html, /<ul\b/i);
    assert.match(html, /<li\b/i);
  }

  if (/^>\s?/m.test(stripped)) {
    assert.match(html, /<blockquote\b/i);
  }

  if (/^```/m.test(markdown)) {
    assert.match(html, /<pre\b[^>]*>[\s\S]*?<code\b/i);
  }

  for (const [, text] of stripped.matchAll(/`([^`\n]+)`/g)) {
    assert.ok(
      decodedHtml.includes(`<code>${text}</code>`),
      `expected inline code ${text} to render as <code>`,
    );
  }

  for (const [, text, href] of stripped.matchAll(
    /\[([^\]]+)\]\(([^)]+)\)/g,
  )) {
    const expectedHref = linkHref(href);
    assert.ok(
      decodedHtml.includes(`href="${expectedHref}"`),
      `expected link to ${expectedHref} to render`,
    );
    assert.ok(
      decodedHtml.includes(`>${text}</a>`),
      `expected link text ${text} to render`,
    );
  }

  for (const [, text] of stripped.matchAll(/\*\*([^*]+)\*\*/g)) {
    assert.ok(
      decodedHtml.includes(`<strong>${text}</strong>`),
      `expected strong emphasis ${text} to render as <strong>`,
    );
  }

  const withoutStrong = stripStrongEmphasis(stripped);
  for (const [, text] of withoutStrong.matchAll(/\*([^*\n]+)\*/g)) {
    assert.ok(
      decodedHtml.includes(`<em>${text}</em>`),
      `expected emphasis ${text} to render as <em>`,
    );
  }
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
  assertLocalReferencesResolve(html, 'the home page');

  const assetReferences = localReferences(html).filter(
    (ref) => !ref.startsWith('#') && !ref.endsWith('/'),
  );
  assert.ok(
    assetReferences.length > 0,
    'expected at least one base-prefixed asset reference (stylesheet)',
  );
});

test('every Published Post is emitted at its base-prefixed detail route with metadata and rendered Markdown', () => {
  const posts = readPublishedPosts();
  assert.ok(posts.length > 0, 'expected at least one Post in src/content/posts');

  for (const post of posts) {
    const route = `posts/${post.slug}/index.html`;
    assert.ok(
      existsSync(dist(route)),
      `expected dist/${route} to be emitted for ${post.file}`,
    );

    const html = readDist(route);
    const title = post.data.title;
    const description = post.data.description;
    const date = toDate(post.data.pubDate);

    assert.match(
      documentTitle(html),
      new RegExp(escapeRegExp(title)),
      `expected <title> to include ${title} on ${route}`,
    );
    assert.match(
      textOf(tagHtml(html, 'h1')),
      new RegExp(escapeRegExp(title)),
      `expected the page heading to show ${title} on ${route}`,
    );

    const metaDescription = findTag(html, 'meta', 'name', 'description');
    assert.ok(metaDescription, `expected a meta description on ${route}`);
    assert.equal(attrValue(metaDescription, 'content'), description);

    const canonical = findTag(html, 'link', 'rel', 'canonical');
    assert.ok(canonical, `expected a canonical link on ${route}`);
    assert.equal(
      attrValue(canonical, 'href'),
      absolutePostHref(post.slug),
    );

    const time = html.match(
      /<time\b[^>]*\bdatetime="([^"]*)"[^>]*>([\s\S]*?)<\/time>/i,
    );
    assert.ok(time, `expected a <time> element on ${route}`);
    assert.equal(time[1], isoDate(date));
    assert.equal(time[2].trim(), formatDate(date));

    assertRenderedMarkdown(html, post.body);
  }
});

const markdownConstructs = (source) => {
  const body = stripFencedCode(source);
  return {
    'a fenced code block': /^```/m.test(source),
    'a heading': /^#{2,3}\s/m.test(body),
    'a list': /^[-*]\s/m.test(body),
    'a link': /\[[^\]]+\]\([^)]+\)/.test(body),
    'strong emphasis': /\*\*[^*]+\*\*/.test(body),
    emphasis: /\*[^*\n]+\*/.test(stripStrongEmphasis(body)),
    'a blockquote': /^>\s?/m.test(body),
    'inline code': /`[^`\n]+`/.test(body),
  };
};

test('a Published Post demonstrates every standard Markdown construct', () => {
  const posts = readPublishedPosts().map((post) => ({
    file: post.file,
    missing: Object.entries(markdownConstructs(post.body))
      .filter(([, present]) => !present)
      .map(([name]) => name),
  }));

  assert.ok(
    posts.some((post) => post.missing.length === 0),
    `expected one Post to demonstrate every standard Markdown construct; missing: ${posts
      .map((post) => `${post.file}: ${post.missing.join(', ') || 'none'}`)
      .join('; ')}`,
  );
});

test('home page lists every Published Post newest first with title, formatted date, description, and base-prefixed link', () => {
  const posts = newestFirst(readPublishedPosts());
  assert.ok(posts.length > 0, 'expected at least one Post in src/content/posts');

  const entries = homeListingEntries(readDist('index.html'));
  assert.equal(
    entries.length,
    posts.length,
    'expected one home listing entry per Published Post',
  );

  posts.forEach((post, index) => {
    const entry = entries[index];
    const href = `${BASE_PATH}/posts/${post.slug}/`;
    const date = toDate(post.data.pubDate);

    assert.ok(
      attrs(entry, 'a').some((tag) => attrValue(tag, 'href') === href),
      `expected listing entry ${index + 1} to link to ${href}`,
    );
    const entryText = textOf(entry);
    assert.ok(
      entryText.includes(post.data.title),
      `expected listing entry ${index + 1} to show the title ${post.data.title}`,
    );
    assert.ok(
      entryText.includes(post.data.description),
      `expected listing entry ${index + 1} to show the description`,
    );

    const time = entry.match(
      /<time\b[^>]*\bdatetime="([^"]*)"[^>]*>([\s\S]*?)<\/time>/i,
    );
    assert.ok(time, `expected a <time> element in listing entry ${index + 1}`);
    assert.equal(time[1], isoDate(date));
    assert.equal(time[2].trim(), formatDate(date));
  });
});

test('production build emits a well-formed RSS 2.0 feed with channel metadata from the site configuration', () => {
  assert.ok(
    resolveInternalReference(`${BASE_PATH}/rss.xml`),
    `expected ${BASE_PATH}/rss.xml to resolve to the emitted feed`,
  );

  const { rss, channel } = readFeedChannel();
  assert.equal(rss.attributes.version, '2.0');
  assert.equal(
    rss.attributes['xmlns:content'],
    'http://purl.org/rss/1.0/modules/content/',
  );
  assert.equal(feedText(channel, 'title'), SITE_TITLE);
  assert.equal(feedText(channel, 'link'), `${ORIGIN}${BASE_PATH}/`);
  assert.ok(feedText(channel, 'description').length > 0);
  assert.equal(feedText(channel, 'language'), 'en');
});

test('RSS feed lists only Published Posts newest first with absolute base-prefixed links', () => {
  const expected = newestFirst(readPublishedPosts());
  assert.ok(expected.length > 0, 'expected at least one Published Post');

  const items = feedItems();
  assert.equal(
    items.length,
    expected.length,
    'expected one feed item per Published Post',
  );

  expected.forEach((post, index) => {
    const item = items[index];
    const href = absolutePostHref(post.slug);

    assert.equal(
      feedText(item, 'title'),
      post.data.title,
      `expected feed item ${index + 1} to be ${post.data.title}`,
    );
    assert.equal(feedText(item, 'description'), post.data.description);
    assert.equal(
      feedText(item, 'link'),
      href,
      'expected an absolute, base-prefixed item link',
    );

    const guid = feedChild(item, 'guid');
    assert.ok(guid, 'expected a <guid> element in every feed item');
    assert.equal(guid.attributes.isPermaLink, 'true');
    assert.equal(guid.text.trim(), href);

    const published = toDate(post.data.pubDate);
    const pubDate = new Date(feedText(item, 'pubDate'));
    assert.equal(
      pubDate.getTime(),
      published.getTime(),
      `expected the RFC 822 pubDate for ${post.data.title}`,
    );
  });

  const xml = readDist('rss.xml');
  for (const draft of readPosts().filter(isDraft)) {
    assert.equal(
      xml.includes(draft.data.title),
      false,
      `expected the Draft ${draft.data.title} to be absent from the feed`,
    );
    assert.equal(
      xml.includes(absolutePostHref(draft.slug)),
      false,
      'expected no feed link to a Draft',
    );
  }
});

test('every feed item includes the full rendered Post HTML', () => {
  const expected = newestFirst(readPublishedPosts());
  const items = feedItems();
  assert.equal(items.length, expected.length);

  expected.forEach((post, index) => {
    const content = feedChild(items[index], 'content:encoded');
    assert.ok(
      content,
      `expected <content:encoded> for the Post ${post.data.title}`,
    );
    if (post.body.trim()) {
      assert.ok(
        content.text.trim().length > 0,
        `expected rendered content for ${post.data.title}`,
      );
    }
    assertRenderedMarkdown(content.text, post.body, {
      linkHref: (href) =>
        absoluteContentReference(href, absolutePostHref(post.slug)),
    });
  });
});

test('every emitted page declares the RSS feed with a base-prefixed autodiscovery link', () => {
  const href = `${BASE_PATH}/rss.xml`;
  const routes = emittedHtmlFiles();
  assert.ok(routes.length > 0, 'expected at least one emitted HTML page');

  for (const route of routes) {
    const autodiscovery = findTag(readDist(route), 'link', 'rel', 'alternate');

    assert.ok(
      autodiscovery,
      `expected an RSS autodiscovery link on ${route}`,
    );
    assert.equal(
      attrValue(autodiscovery, 'type'),
      'application/rss+xml',
      `expected an RSS autodiscovery type on ${route}`,
    );
    assert.equal(
      attrValue(autodiscovery, 'href'),
      href,
      `expected the autodiscovery href on ${route} to carry the base path`,
    );
    assert.equal(attrValue(autodiscovery, 'title'), SITE_TITLE);
  }
});

test('every Page is emitted at its base-prefixed root route with title and rendered Markdown', () => {
  const pages = readPages();
  assert.ok(pages.length > 0, 'expected at least one Page in src/content/pages');

  for (const page of pages) {
    const route = `${page.slug}/index.html`;
    assert.ok(
      existsSync(dist(route)),
      `expected dist/${route} to be emitted for ${page.file}`,
    );

    const html = readDist(route);
    const title = page.data.title;

    assert.match(
      documentTitle(html),
      new RegExp(escapeRegExp(title)),
      `expected <title> to include ${title} on ${route}`,
    );
    assert.match(
      textOf(tagHtml(html, 'h1')),
      new RegExp(escapeRegExp(title)),
      `expected the page heading to show ${title} on ${route}`,
    );

    const metaDescription = findTag(html, 'meta', 'name', 'description');
    assert.ok(metaDescription, `expected a meta description on ${route}`);
    assert.ok(attrValue(metaDescription, 'content')?.trim().length > 0);
    if (page.data.description) {
      assert.equal(
        attrValue(metaDescription, 'content'),
        page.data.description,
        `expected the Page description to render on ${route}`,
      );
    }

    const canonical = findTag(html, 'link', 'rel', 'canonical');
    assert.ok(canonical, `expected a canonical link on ${route}`);
    assert.equal(
      attrValue(canonical, 'href'),
      `${ORIGIN}${BASE_PATH}/${page.slug}/`,
    );

    assertRenderedMarkdown(html, page.body);
    assertLocalReferencesResolve(html, route);
  }
});

test('the header links to the About Page from the home page, Post pages, and Page pages', () => {
  assert.ok(
    readPages().some((page) => page.slug === 'about'),
    'expected an About Page in src/content/pages',
  );

  const href = `${BASE_PATH}/about/`;
  assert.ok(
    resolveInternalReference(href),
    `expected the About link ${href} to resolve to emitted output`,
  );

  const routes = [
    'index.html',
    ...readPublishedPosts().map((post) => `posts/${post.slug}/index.html`),
    ...readPages().map((page) => `${page.slug}/index.html`),
  ];

  for (const route of routes) {
    const header = tagHtml(readDist(route), 'header');
    const aboutLink = header.match(
      new RegExp(
        `<a\\b[^>]*\\bhref="${escapeRegExp(href)}"[^>]*>([\\s\\S]*?)<\\/a>`,
        'i',
      ),
    );

    assert.ok(
      aboutLink,
      `expected the header on ${route} to link to the About Page at ${href}`,
    );
    assert.match(aboutLink[1], /About/i, `expected the link text on ${route}`);
  }
});

test('home, Post, and Page pages carry distinct titles, canonical URLs, and Open Graph metadata with absolute base-prefixed URLs', () => {
  const expectations = seoExpectations();
  assert.ok(expectations.length > 1, 'expected home, Post, and Page routes');
  const titles = new Set();

  for (const {
    route,
    title,
    description,
    url: expectedUrl,
    ogType: expectedOgType,
  } of expectations) {
    const html = readDist(route);
    const pageTitle = documentTitle(html);

    assert.equal(
      pageTitle,
      title,
      `expected <title> on ${route} to be the page title plus the site title`,
    );
    titles.add(pageTitle);

    const metaDescription = findTag(html, 'meta', 'name', 'description');
    assert.ok(metaDescription, `expected a meta description on ${route}`);
    const descriptionValue = attrValue(metaDescription, 'content');
    assert.ok(
      descriptionValue?.trim().length > 0,
      `expected a non-empty meta description on ${route}`,
    );
    if (description) {
      assert.equal(
        descriptionValue,
        description,
        `expected the front matter description on ${route}`,
      );
    }

    const canonical = findTag(html, 'link', 'rel', 'canonical');
    assert.ok(canonical, `expected a canonical link on ${route}`);
    assert.equal(
      attrValue(canonical, 'href'),
      expectedUrl,
      `expected an absolute canonical URL on ${route}`,
    );

    const ogTitle = ogTag(html, 'og:title');
    const ogDescription = ogTag(html, 'og:description');
    const ogType = ogTag(html, 'og:type');
    const ogUrl = ogTag(html, 'og:url');
    const ogSiteName = ogTag(html, 'og:site_name');

    assert.ok(ogTitle, `expected og:title on ${route}`);
    assert.ok(ogDescription, `expected og:description on ${route}`);
    assert.ok(ogType, `expected og:type on ${route}`);
    assert.ok(ogUrl, `expected og:url on ${route}`);
    assert.ok(ogSiteName, `expected og:site_name on ${route}`);

    assert.equal(attrValue(ogTitle, 'content'), pageTitle);
    assert.equal(attrValue(ogDescription, 'content'), descriptionValue);
    assert.equal(attrValue(ogType, 'content'), expectedOgType);
    assert.equal(attrValue(ogUrl, 'content'), expectedUrl);
    assert.equal(attrValue(ogSiteName, 'content'), SITE_TITLE);
  }

  assert.equal(
    titles.size,
    expectations.length,
    'expected every route to have a distinct title',
  );
});

test('a minimal SVG favicon is emitted as a static asset and linked from every page', () => {
  assert.ok(existsSync(dist('favicon.svg')), 'expected dist/favicon.svg');
  assert.match(
    readDist('favicon.svg').trim(),
    /^<svg\b/,
    'expected the favicon to be an SVG document',
  );

  const href = `${BASE_PATH}/favicon.svg`;
  assert.ok(
    resolveInternalReference(href),
    `expected ${href} to resolve to the emitted favicon`,
  );

  const routes = emittedHtmlFiles();
  assert.ok(routes.length > 0, 'expected at least one emitted HTML page');

  for (const route of routes) {
    const icon = findTag(readDist(route), 'link', 'rel', 'icon');
    assert.ok(icon, `expected a favicon link on ${route}`);
    assert.equal(attrValue(icon, 'type'), 'image/svg+xml');
    assert.equal(
      attrValue(icon, 'href'),
      href,
      `expected the favicon href on ${route} to carry the base path`,
    );
  }
});

test('the 404 page uses the shared layout, explains the miss, and links home under the base path', () => {
  const route = '404.html';
  assert.ok(existsSync(dist(route)), 'expected dist/404.html');

  const homeHref = `${BASE_PATH}/`;
  assert.ok(
    resolveInternalReference(homeHref),
    `expected the 404 home link ${homeHref} to resolve to the emitted home page`,
  );

  const html = readDist(route);
  assert.match(html, /<html\b[^>]*\slang="en"/i);
  assert.match(tagHtml(html, 'title'), /not found/i);
  assert.match(tagHtml(html, 'h1'), /not found/i);

  const description = findTag(html, 'meta', 'name', 'description');
  assert.ok(description, 'expected a meta description on the 404 page');
  assert.ok(attrValue(description, 'content')?.trim().length > 0);

  const robots = findTag(html, 'meta', 'name', 'robots');
  assert.ok(robots, 'expected the 404 page to declare indexing rules');
  assert.equal(attrValue(robots, 'content'), 'noindex');

  // A static 404 has no canonical address, so the shared layout omits both the
  // canonical link and Open Graph url while keeping every other head tag.
  assert.equal(findTag(html, 'link', 'rel', 'canonical'), undefined);
  assert.equal(ogTag(html, 'og:url'), undefined);
  assert.ok(ogTag(html, 'og:title'));
  assert.ok(ogTag(html, 'og:description'));
  assert.ok(ogTag(html, 'og:type'));
  assert.ok(ogTag(html, 'og:site_name'));

  // Shared layout: skip link, header, main landmark, footer, RSS autodiscovery.
  assert.ok(
    attrs(html, 'a').some((tag) => attrValue(tag, 'href') === '#main'),
    'expected the shared skip link on the 404 page',
  );
  assert.ok(
    attrs(tagHtml(html, 'main'), 'main').some(
      (tag) => attrValue(tag, 'id') === 'main',
    ),
    'expected <main id="main"> on the 404 page',
  );
  assert.ok(
    attrs(tagHtml(html, 'header'), 'a').some(
      (tag) => attrValue(tag, 'href') === homeHref,
    ),
    'expected the shared header home link on the 404 page',
  );
  assert.ok(
    attrs(tagHtml(html, 'footer'), 'a').some(
      (tag) => attrValue(tag, 'href') === GITHUB_URL,
    ),
    'expected the shared footer on the 404 page',
  );
  assert.ok(
    findTag(html, 'link', 'rel', 'alternate'),
    'expected the shared RSS autodiscovery link on the 404 page',
  );

  const main = tagHtml(html, 'main');
  assert.match(
    textOf(main),
    /not found|not here|could not find|couldn't find|does not exist/i,
    'expected the 404 page to show a not-found message',
  );
  assert.ok(
    attrs(main, 'a').some((tag) => attrValue(tag, 'href') === homeHref),
    `expected the 404 page to link back home at ${homeHref}`,
  );

  assertLocalReferencesResolve(html, 'the 404 page');
});

test('local links and asset references in every emitted page resolve under the base path', () => {
  const routes = emittedHtmlFiles();
  assert.ok(routes.length > 0, 'expected at least one emitted HTML page');

  for (const route of routes) {
    assertLocalReferencesResolve(readDist(route), route);
  }
});

test('a Post fenced code block is highlighted at build time with theme-adaptive token markup', () => {
  const fencedCodeLanguage = (markdown) => markdown.match(/^```(\S+)/m);

  const posts = readPublishedPosts().filter((post) =>
    fencedCodeLanguage(post.body),
  );
  assert.ok(
    posts.length > 0,
    'expected a Published Post with a fenced code block',
  );

  for (const post of posts) {
    const route = `posts/${post.slug}/index.html`;
    const html = readDist(route);
    const [, language] = fencedCodeLanguage(post.body);

    const pre = attrs(html, 'pre').find((tag) => /\bastro-code\b/.test(tag));
    assert.ok(pre, `expected highlighted code markup on ${route}`);
    assert.equal(
      attrValue(pre, 'data-language'),
      language,
      `expected the build to highlight the fenced ${language} block on ${route}`,
    );

    const tokenStyles = [
      ...html.matchAll(
        /<span\b[^>]*style="[^"]*var\(--astro-code-token-[a-z-]+\)[^"]*"[^>]*>/gi,
      ),
    ];
    assert.ok(
      tokenStyles.length > 0,
      `expected syntax-highlight token styles that follow the color scheme on ${route}`,
    );
  }
});

test('built pages theme from the stylesheet without client-side JavaScript', () => {
  const routes = [
    'index.html',
    ...readPublishedPosts().map((post) => `posts/${post.slug}/index.html`),
    ...readPages().map((page) => `${page.slug}/index.html`),
  ];

  const css = readDist(emittedStylesheetPath(readDist(routes[0])));
  assert.match(
    css,
    /color-scheme\s*:/,
    'expected the stylesheet to declare color-scheme',
  );
  assert.match(
    css,
    /--astro-code-token-[a-z-]+\s*:/,
    'expected code token colors to come from CSS variables',
  );

  const darkTheme = css.match(
    /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([^}]*)\}/,
  )?.[1];
  assert.ok(
    darkTheme,
    'expected a dark theme selected from the system preference',
  );
  assert.match(
    darkTheme,
    /--astro-code-token-[a-z-]+\s*:/,
    'expected the dark theme to restyle syntax-highlight tokens',
  );

  assert.doesNotMatch(
    css,
    /@font-face/,
    'expected the design to use system fonts, not downloaded webfonts',
  );

  for (const route of routes) {
    assert.equal(
      attrs(readDist(route), 'script').length,
      0,
      `expected ${route} to render without client-side JavaScript`,
    );
  }
});

// This test runs a production build with a temporary fixture, so it must stay
// after the tests that inspect the repository's own build output.
test('a Page without a description builds and is emitted', async () => {
  await withPageFixture(
    'no-description',
    [
      '---',
      'title: "Page without description"',
      'slug: "front-matter-page-slug"',
      '---',
      '',
      'A Page body.',
    ],
    ({ slug }) => {
      const { status, output } = runBuild();
      assert.equal(
        status,
        0,
        `expected the production build to succeed for a valid Page fixture:\n${output}`,
      );
      assert.ok(
        existsSync(dist(`${slug}/index.html`)),
        `expected the Page to be emitted from its filename slug ${slug}`,
      );
      assert.equal(
        existsSync(dist('front-matter-page-slug/index.html')),
        false,
        'expected a Page front matter slug to be ignored',
      );

      const html = readDist(`${slug}/index.html`);
      assert.match(tagHtml(html, 'h1'), /Page without description/);
      assert.match(html, /A Page body\./);

      const metaDescription = findTag(html, 'meta', 'name', 'description');
      assert.ok(metaDescription, 'expected a meta description without one in front matter');
      assert.ok(attrValue(metaDescription, 'content')?.trim().length > 0);
    },
  );
});

// This test runs a production build with a temporary fixture, so it must stay
// after the tests that inspect the repository's own build output.
test('a Post slug comes from its filename, not front matter', async () => {
  const overrideSlug = `overridden-${process.pid}-${Date.now()}`;

  await withPostFixture(
    'filename-slug',
    [
      '---',
      'title: "Filename slug fixture"',
      'description: "Fixture attempting to override its slug."',
      'pubDate: 2026-01-02',
      `slug: ${overrideSlug}`,
      '---',
      '',
      'Body.',
    ],
    ({ file }) => {
      const { status, output } = runBuild();
      assert.equal(
        status,
        0,
        `expected the production build to succeed for a valid fixture:\n${output}`,
      );
      assert.ok(
        existsSync(dist(`posts/${toSlug(file)}/index.html`)),
        `expected the Post to be emitted from its filename slug ${toSlug(file)}`,
      );
      assert.equal(
        existsSync(dist(`posts/${overrideSlug}/index.html`)),
        false,
        'expected a front matter slug to be ignored',
      );
    },
  );
});

// This test runs a production build with temporary fixtures, so it must stay
// after the tests that inspect the repository's own build output.
test('home page orders Posts newest first with a deterministic slug tie-breaker', async () => {
  const tieDate = '2026-06-01';
  const fixture = (title, pubDate) => [
    '---',
    `title: "${title}"`,
    `description: "Ordering fixture: ${title}."`,
    `pubDate: ${pubDate}`,
    '---',
    '',
    'Body.',
  ];

  await withPostFixtures(
    {
      tieB: {
        name: 'ordering-tie-b',
        lines: fixture('Ordering tie B', tieDate),
      },
      tieA: {
        name: 'ordering-tie-a',
        lines: fixture('Ordering tie A', tieDate),
      },
      older: {
        name: 'ordering-older',
        lines: fixture('Ordering older', '2020-01-01'),
      },
      future: {
        name: 'ordering-future',
        lines: fixture('Ordering future', '2099-01-01'),
      },
    },
    async ({ tieB, tieA, future }) => {
      const { status, output } = runBuild();
      assert.equal(
        status,
        0,
        `expected the production build to succeed for ordering fixtures:\n${output}`,
      );

      const expected = newestFirst(readPublishedPosts());
      const entries = homeListingEntries(readDist('index.html'));
      assert.equal(
        entries.length,
        expected.length,
        'expected one home listing entry per Published Post',
      );

      const hrefs = entries.map((entry) => {
        const link = attrs(entry, 'a')[0];
        assert.ok(link, 'expected each listing entry to contain a link');
        return attrValue(link, 'href');
      });

      expected.forEach((post, index) => {
        const href = `${BASE_PATH}/posts/${post.slug}/`;
        assert.equal(
          hrefs[index],
          href,
          `expected listing entry ${index + 1} to be ${href}`,
        );
      });

      const [tieFirst, tieSecond] = [tieA.slug, tieB.slug].sort(compareSlugs);
      const firstIndex = hrefs.indexOf(`${BASE_PATH}/posts/${tieFirst}/`);
      const secondIndex = hrefs.indexOf(`${BASE_PATH}/posts/${tieSecond}/`);
      assert.ok(
        firstIndex >= 0 && secondIndex >= 0,
        'expected both Posts with the same pubDate to be listed',
      );
      assert.ok(
        firstIndex < secondIndex,
        'expected Posts with equal pubDate to be ordered by Slug',
      );
      assert.ok(
        hrefs.includes(`${BASE_PATH}/posts/${future.slug}/`),
        'expected a future-dated Post to be listed, not hidden',
      );

      const feedLinks = feedItems().map((item) => feedText(item, 'link'));
      const expectedFeedLinks = expected.map(
        (post) => absolutePostHref(post.slug),
      );
      assert.deepEqual(
        feedLinks,
        expectedFeedLinks,
        'expected the feed to use the same newest-first, slug-tie-break order as the home listing',
      );
      assert.ok(
        feedLinks.includes(absolutePostHref(future.slug)),
        'expected a future-dated Post to be present in the feed',
      );

      const firstRoutes = emittedPostSlugs();
      const firstFeed = readDist('rss.xml');
      const { status: rebuildStatus, output: rebuildOutput } = runBuild();
      assert.equal(
        rebuildStatus,
        0,
        `expected rebuilding unchanged content to succeed:\n${rebuildOutput}`,
      );

      const rebuiltHrefs = homeListingEntries(readDist('index.html')).map(
        (entry) => attrValue(attrs(entry, 'a')[0] ?? '', 'href'),
      );
      assert.deepEqual(
        rebuiltHrefs,
        hrefs,
        'expected rebuilding unchanged content to preserve home ordering',
      );
      assert.deepEqual(
        emittedPostSlugs(),
        firstRoutes,
        'expected rebuilding unchanged content to preserve emitted Post routes',
      );
      assert.equal(
        readDist('rss.xml'),
        firstFeed,
        'expected rebuilding unchanged content to preserve the feed',
      );
    },
  );
});

// This test runs a production build with temporary fixtures, so it must stay
// after the tests that inspect the repository's own build output.
test('a Draft Post has no production route or home listing while a Post without draft is published', async () => {
  const stamp = `${process.pid}-${Date.now()}`;
  const draftTitle = `Draft fixture ${stamp}`;
  const publishedTitle = `Implicitly published fixture ${stamp}`;

  await withPostFixtures(
    {
      draft: {
        name: 'draft-visibility',
        lines: [
          '---',
          `title: "${draftTitle}"`,
          'description: "Fixture that must not reach the production output."',
          'pubDate: 2026-05-01',
          'draft: true',
          '---',
          '',
          'Draft body.',
        ],
      },
      published: {
        name: 'implicitly-published',
        lines: [
          '---',
          `title: "${publishedTitle}"`,
          'description: "Fixture without a draft field."',
          'pubDate: 2026-05-02',
          '---',
          '',
          'Published body.',
        ],
      },
    },
    async ({ draft, published }) => {
      const { status, output } = runBuild();
      assert.equal(
        status,
        0,
        `expected the production build to succeed with a Draft fixture:\n${output}`,
      );

      assert.equal(
        existsSync(dist(`posts/${draft.slug}/index.html`)),
        false,
        'expected a Draft Post to have no emitted route in production',
      );
      assert.ok(
        existsSync(dist(`posts/${published.slug}/index.html`)),
        'expected a Post without a draft field to be emitted',
      );

      const home = readDist('index.html');
      assert.equal(
        home.includes(draftTitle),
        false,
        'expected a Draft Post title to be absent from the home listing',
      );
      assert.equal(
        home.includes(`${BASE_PATH}/posts/${draft.slug}/`),
        false,
        'expected a Draft Post link to be absent from the home listing',
      );
      assert.ok(
        home.includes(publishedTitle),
        'expected a Post without a draft field to be listed',
      );
      assert.ok(
        home.includes(`${BASE_PATH}/posts/${published.slug}/`),
        'expected a Post without a draft field to be linked',
      );

      const feed = readDist('rss.xml');
      assert.equal(
        feed.includes(draftTitle),
        false,
        'expected a Draft Post title to be absent from the feed',
      );
      assert.equal(
        feed.includes(absolutePostHref(draft.slug)),
        false,
        'expected no feed link to a Draft Post',
      );
      assert.ok(
        feed.includes(publishedTitle),
        'expected a Post without a draft field to be in the feed',
      );
      assert.ok(
        feed.includes(absolutePostHref(published.slug)),
        'expected the feed to link to a Post without a draft field',
      );
    },
  );
});

// This test runs a build that is expected to fail and temporarily adds a
// fixture to src/content/posts, so it must stay after the tests that inspect
// the repository's own successful build output.
// This test runs a production build with a temporary fixture, so it must stay
// after the tests that inspect the repository's own build output.
test('RSS item content rewrites relative links and assets to absolute base-prefixed URLs', async () => {
  const title = `RSS link fixture ${process.pid}-${Date.now()}`;

  await withPostFixture(
    'rss-relative-links',
    [
      '---',
      `title: "${title}"`,
      'description: "Fixture for absolute feed content links."',
      'pubDate: 2026-07-01',
      '---',
      '',
      'See [About](/about/), [a sibling Post](../hello-world/), an',
      '[external site](https://example.com/), and [a fragment](#details).',
      '',
      '![A placeholder image](/image.png)',
      '',
      '## Details',
      '',
      'Body text.',
    ],
    ({ slug }) => {
      const { status, output } = runBuild();
      assert.equal(
        status,
        0,
        `expected the production build to succeed for the link fixture:\n${output}`,
      );

      const postUrl = absolutePostHref(slug);
      const item = feedItems().find(
        (entry) => feedText(entry, 'title') === title,
      );
      assert.ok(item, 'expected the fixture Post in the feed');

      const contentElement = feedChild(item, 'content:encoded');
      assert.ok(contentElement, 'expected full content in the fixture item');
      const content = contentElement.text;
      const references = [
        ['href', '/about/'],
        ['href', '../hello-world/'],
        ['src', '/image.png'],
      ];
      for (const [attribute, reference] of references) {
        assert.ok(
          content.includes(
            `${attribute}="${absoluteContentReference(reference, postUrl)}"`,
          ),
          `expected the feed content to absolutize ${reference}`,
        );
      }

      assert.ok(
        content.includes('href="https://example.com/"'),
        'expected an absolute external link to stay unchanged',
      );
      assert.ok(
        content.includes('href="#details"'),
        'expected a fragment to stay unchanged',
      );
    },
  );
});

test('invalid or missing front matter fails the production build with a clear validation error', async () => {
  await withPostFixture(
    'invalid-front-matter',
    [
      '---',
      'description: "Fixture with missing and malformed required fields."',
      'pubDate: not-a-date',
      '---',
      '',
      'Body.',
    ],
    ({ file }) => {
      const { status, output } = runBuild();
      assert.notEqual(
        status,
        0,
        'expected the production build to fail for invalid front matter',
      );
      assert.ok(
        output.includes(toSlug(file)),
        `expected the build error to name ${file}`,
      );
      for (const field of ['title', 'pubDate']) {
        assert.ok(
          new RegExp(`\\b${field}\\b`).test(output),
          `expected the build error to mention ${field}`,
        );
      }
    },
  );
});

// This test runs a build that is expected to fail and temporarily adds a
// fixture to src/content/pages, so it must stay after the fixture-build tests.
test('a Page without a title fails the production build with a clear validation error', async () => {
  await withPageFixture(
    'missing-title',
    [
      '---',
      'description: "Fixture with no required title."',
      '---',
      '',
      'Body.',
    ],
    ({ file, slug }) => {
      const { status, output } = runBuild();
      assert.notEqual(
        status,
        0,
        'expected the production build to fail for a Page without a title',
      );
      assert.ok(
        output.includes(slug),
        `expected the build error to name ${file}`,
      );
      assert.match(
        output,
        /\btitle\b/,
        'expected the build error to mention title',
      );
    },
  );
});

// This test runs builds that are expected to fail and temporarily adds
// fixtures to src/content/pages, so it must stay after the fixture-build tests.
test('Page slugs that collide with reserved top-level routes fail the production build', async () => {
  for (const file of ['posts.md', '404.md', 'rss.xml.md', '_astro.md']) {
    await withExactPageFixture(
      file,
      [
        '---',
        'title: "Reserved slug fixture"',
        'description: "Fixture that collides with a reserved top-level route."',
        '---',
        '',
        'Body.',
      ],
      ({ slug }) => {
        const { status, output } = runBuild();
        assert.notEqual(
          status,
          0,
          `expected the production build to reject the reserved Page slug ${slug}`,
        );
        assert.ok(
          output.includes(file),
          `expected the build error to name ${file}`,
        );
        assert.ok(
          output.includes(slug),
          `expected the build error to name the derived Slug ${slug}`,
        );
        assert.match(
          output,
          /reserved/i,
          `expected the build error to explain that ${slug} is reserved`,
        );
      },
    );
  }
});

// This test starts a development server with a temporary Draft fixture, so it
// must remain the last test in the file.
test('the local dev server serves a Draft Post at its route and lists it in the preview', async () => {
  const title = `Dev draft fixture ${process.pid}-${Date.now()}`;

  await withPostFixture(
    'dev-draft',
    [
      '---',
      `title: "${title}"`,
      'description: "Fixture that only the local dev server should expose."',
      'pubDate: 2026-05-03',
      'draft: true',
      '---',
      '',
      'Draft body only for the dev server.',
    ],
    async ({ slug }) => {
      const href = `${BASE_PATH}/posts/${slug}/`;
      let server;

      try {
        const port = await freePort();
        server = startDevServer(port);
        const homeUrl = `http://127.0.0.1:${port}${BASE_PATH}/`;
        await waitForDevServer(homeUrl, server);

        const draftResponse = await fetch(
          `http://127.0.0.1:${port}${href}`,
        );
        assert.equal(
          draftResponse.status,
          200,
          'expected the local dev server to serve the Draft route',
        );
        assert.ok(
          (await draftResponse.text()).includes(title),
          'expected the Draft route to render its title',
        );

        const home = await (await fetch(homeUrl)).text();
        assert.ok(
          home.includes(title),
          'expected the local preview to list the Draft Post',
        );
        assert.ok(
          home.includes(`href="${href}"`),
          'expected the local preview to link to the Draft Post',
        );

        const published = readPublishedPosts()[0];
        assert.ok(published, 'expected at least one Published Post');
        assert.ok(
          home.includes(`${BASE_PATH}/posts/${published.slug}/`),
          'expected the local preview to keep listing Published Posts',
        );
      } finally {
        await stopDevServer(server);
      }
    },
  );
});
