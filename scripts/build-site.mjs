import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

let frameworkRoot;
let distRoot;
let versionsFile;
let docsRoot;
let contentRoot;
let cacheRoot;
let cacheDistRoot;
let cacheStateFile;
let pendingCacheRoot;
let siteHeaders;
let contentPages;
let languageDefinitions;
let defaultLanguage;
let ui;
let baseUrl;

const BUILD_CACHE_SCHEMA = 4;
const VERSION_DIRECTORY_TOKEN = '__CARPETPLUS_VERSION_DIRECTORY__';

const defaultUi = {
  docs: 'Documentation',
  authorLabel: 'Author',
  issuesLabel: 'Issues',
  latest: 'Latest',
  previousVersion: 'Previous version',
  contents: 'Contents',
  previous: 'Previous',
  next: 'Next',
  pagination: 'Documentation pages',
  versionSearchPlaceholder: 'Search Minecraft versions…',
  noVersionResults: 'No matching versions',
  ruleSearchPlaceholder: 'Search rules…',
  noRuleResults: 'No matching rules',
  commandSearchPlaceholder: 'Search commands…',
  noCommandResults: 'No matching commands',
  clear: 'Clear',
  ruleCount: 'rules',
  commandCount: 'commands',
  themeToLight: 'Switch to light theme',
  themeToDark: 'Switch to dark theme',
  languageLabel: 'Language',
  notFound: 'Page not found',
  notFoundBody: 'This page may have moved.',
  latestDocs: 'Open latest documentation',
  noDocsForLanguage: 'This version is not available in this language',
  skipToContent: 'Skip to content',
  footer: 'Footer',
  home: 'Home',
  opening: 'Opening',
  onThisPage: 'On this page',
  defaultDescription: 'Project documentation',
  formatMinecraftVersions: '{count} Minecraft versions',
  formatVersions: '{count} versions',
};

function normalizeBaseUrl(value) {
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

async function loadLanguages(root) {
  const rootDirectory = path.join(root, 'content');
  if (!fs.existsSync(rootDirectory)) {
    throw new Error(`Content directory is missing: ${rootDirectory}`);
  }

  const headers = walkFiles(rootDirectory)
    .filter((relativePath) => relativePath.endsWith('.md'))
    .map((relativePath) => {
      const sourcePath = path.join(rootDirectory, relativePath);
      const source = fs.readFileSync(sourcePath, 'utf8');
      const { attributes, body } = parseFrontMatter(source);
      return { sourcePath, relativePath, attributes, body };
    })
    .filter((file) => file.attributes.kind === 'header')
    .map((file) => {
      const id = file.attributes.language || file.attributes.id;
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id || '')
          || !file.attributes.htmlLang
          || !file.attributes.label) {
        throw new Error(`Invalid header file: ${file.sourcePath}`);
      }
      return { ...file, id };
    });

  if (headers.length === 0) {
    throw new Error('No Markdown file with kind: header was found.');
  }
  const defaults = headers.filter((header) => isTrue(header.attributes.defaultLanguage));
  if (defaults.length !== 1) {
    throw new Error(`Exactly one header must set defaultLanguage: true; found ${defaults.length}.`);
  }
  const defaultHeader = defaults[0];
  const definitions = [];
  siteHeaders = {};
  for (const header of headers) {
    const merged = { ...defaultHeader.attributes, ...header.attributes };
    const languageUi = {
      ...defaultUi,
      ...Object.fromEntries(
        Object.entries(merged).filter(([key]) => key in defaultUi),
      ),
    };
    for (const formatter of ['formatMinecraftVersions', 'formatVersions']) {
      const template = String(languageUi[formatter]);
      languageUi[formatter] = (count) => template.replaceAll('{count}', String(count));
    }
    siteHeaders[header.id] = {
      ...merged,
      language: header.id,
      components: header.body.trim() ? header.body : defaultHeader.body,
    };
    definitions.push({
      id: header.id,
      htmlLang: merged.htmlLang,
      label: merged.label,
      order: Number.isFinite(Number(merged.order)) ? Number(merged.order) : 1000,
      defaultLanguage: header.id === defaultHeader.id,
      inheritPages: !isFalse(merged.inheritPages),
      ui: languageUi,
    });
  }

  definitions.sort((left, right) => (
    left.order - right.order
    || left.label.localeCompare(right.label)
  ));
  baseUrl = normalizeBaseUrl(
    process.env.DOCS_BASE_URL || siteHeaders[defaultHeader.id].baseUrl || '/',
  );
  return {
    definitions,
    defaultLanguage: defaultHeader.id,
    ui: Object.fromEntries(definitions.map((definition) => [definition.id, definition.ui])),
    headers: siteHeaders,
  };
}

function languageDefinition(language) {
  return languageDefinitions.find((item) => item.id === language)
    || languageDefinitions.find((item) => item.id === defaultLanguage)
    || languageDefinitions[0];
}

function languagePrefix(language) {
  return languageDefinition(language).defaultLanguage ? '' : `${language}/`;
}

function homeUrl(language = defaultLanguage) {
  return `${baseUrl}${languagePrefix(language)}`;
}

function findPage(pageId, language = defaultLanguage) {
  return contentPages[language]?.find((page) => page.id === pageId);
}

function urlForPage(page, language = page.language) {
  const route = page.path ? `${encodePath(page.path)}/` : '';
  return `${baseUrl}${languagePrefix(language)}${route}`;
}

function pageUrl(pageId, language = defaultLanguage) {
  const page = findPage(pageId, language);
  if (!page) {
    return '';
  }
  return urlForPage(page, language);
}

const htmlEscapes = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => htmlEscapes[character]);
}

function encodePath(value) {
  return value
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function renderGenericCode(text) {
  const pattern = /("[^"\n]*"|'[^'\n]*'|#[^\n]*|\/\/[^\n]*|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)*\b|[A-Za-z_][A-Za-z0-9_.-]*(?=\s*:)|[{}[\](),:=<>])/g;
  let result = '';
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    result += escapeHtml(text.slice(cursor, match.index));
    const token = match[0];
    const className = token.startsWith('"') || token.startsWith("'")
      ? 'code-string'
      : (token.startsWith('#') || token.startsWith('//')
        ? 'code-comment'
        : (/^(?:true|false|null)$/.test(token)
          ? 'code-keyword'
          : (/^-?\d/.test(token)
            ? 'code-number'
            : (/^[A-Za-z_]/.test(token) ? 'code-key' : 'code-punctuation'))));
    result += `<span class="${className}">${escapeHtml(token)}</span>`;
    cursor = match.index + token.length;
  }
  return result + escapeHtml(text.slice(cursor));
}

function renderCodeBlock(token) {
  const language = String(token.lang || '').trim().split(/\s+/)[0].toLocaleLowerCase();
  const colors = new Set([
    'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'gray', 'jeb_',
  ]);
  const classes = [];
  if (language) {
    classes.push(`language-${language}`);
  }
  if (colors.has(language)) {
    classes.push(`code-color-${language}`);
  }
  const className = classes.length ? ` class="${escapeHtml(classes.join(' '))}"` : '';
  const text = String(token.text || '').replace(/\n$/, '');
  const content = language === 'code' ? renderGenericCode(text) : escapeHtml(text);
  return `<pre><code${className}>${content}</code></pre>\n`;
}

const inlineColorNames = new Set([
  'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'gray', 'jeb_',
]);

function createInlineColorExtension() {
  return {
    name: 'inlineColor',
    level: 'inline',
    start(source) {
      const match = /\{[a-z_]+\}/i.exec(source);
      return match ? match.index : -1;
    },
    tokenizer(source) {
      const match = /^\{([a-z_]+)\}([\s\S]*?)\{\/\1\}/i.exec(source);
      if (!match) {
        return undefined;
      }
      const color = match[1].toLocaleLowerCase('en');
      if (!inlineColorNames.has(color)) {
        return undefined;
      }
      return {
        type: 'inlineColor',
        raw: match[0],
        color,
        tokens: this.lexer.inlineTokens(match[2]),
      };
    },
    renderer(token) {
      return `<span class="inline-color-${token.color}">${this.parser.parseInline(token.tokens)}</span>`;
    },
  };
}

function walkFiles(root, relative = '') {
  const files = [];
  const directory = path.join(root, relative);
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.posix.join(relative, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(root, entryPath));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }
  return files;
}

function hashValues(values) {
  const hash = createHash('sha256');
  for (const value of values) {
    hash.update(String(value));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function hashFileList(root, relativePaths) {
  const hash = createHash('sha256');
  for (const relativePath of [...relativePaths].sort()) {
    hash.update(relativePath);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(root, relativePath)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function frameworkSignature() {
  const files = [
    ...walkFiles(contentRoot).map((file) => `content/${file}`),
    ...walkFiles(path.join(frameworkRoot, 'static')).map((file) => `static/${file}`),
    'scripts/build-site.mjs',
    'scripts/collect-docs.mjs',
    'package.json',
  ];
  const hash = createHash('sha256');
  hash.update(`baseUrl:${baseUrl}\0`);
  for (const relativePath of files.sort()) {
    hash.update(relativePath);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(frameworkRoot, relativePath)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function versionSourceState(version) {
  const versionDocsRoot = path.join(docsRoot, version.directory);
  const allFiles = walkFiles(versionDocsRoot);
  const markdownFiles = allFiles
    .filter((file) => /\.mdx?$/i.test(file))
    .sort();
  const routeData = [];
  for (const relativePath of markdownFiles) {
    const source = fs.readFileSync(path.join(versionDocsRoot, relativePath), 'utf8');
    const { attributes } = parseFrontMatter(source);
    const languageInfo = languagePathInfo(relativePath);
    routeData.push([
      relativePath,
      languageInfo.language,
      languageInfo.contentPath,
      routePathFor(languageInfo.contentPath, attributes),
    ]);
  }
  return {
    allFiles,
    sourceHash: hashFileList(versionDocsRoot, allFiles),
    routeSignature: hashValues(routeData.flat()),
    versionSignature: hashValues([
      version.id,
      version.directory,
      version.label,
      version.order,
    ]),
  };
}

function parseFrontMatter(source) {
  const normalized = source.replace(/^\uFEFF/, '');
  if (!normalized.startsWith('---')) {
    return { attributes: {}, body: normalized };
  }

  const closingMatch = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(normalized);
  if (!closingMatch) {
    return { attributes: {}, body: normalized };
  }

  const attributes = {};
  for (const line of closingMatch[1].split(/\r?\n/)) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!match) {
      continue;
    }
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"'))
        || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (Object.hasOwn(attributes, match[1])) {
      throw new Error(`Duplicate front matter key: ${match[1]}`);
    }
    attributes[match[1]] = value;
  }

  return {
    attributes,
    body: normalized.slice(closingMatch[0].length),
  };
}

function isTrue(value) {
  return ['true', 'yes', '1'].includes(String(value).toLocaleLowerCase());
}

function isFalse(value) {
  return ['false', 'no', '0'].includes(String(value).toLocaleLowerCase());
}

function parseComponentAttributes(source) {
  const attributes = {};
  for (const line of source.split(/\r?\n/)) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line.trim());
    if (match) {
      attributes[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return attributes;
}

function componentSegments(markdown, allowedTypes) {
  const segments = [];
  const pattern = /```([A-Za-z0-9_-]+)[ \t]*\r?\n([\s\S]*?)```/g;
  let cursor = 0;
  for (const match of markdown.matchAll(pattern)) {
    const type = match[1].toLocaleLowerCase();
    if (!allowedTypes.has(type)) {
      continue;
    }
    if (match.index > cursor) {
      segments.push({ type: 'markdown', source: markdown.slice(cursor, match.index) });
    }
    segments.push({
      type: 'component',
      name: type,
      attributes: parseComponentAttributes(match[2]),
      source: match[2],
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < markdown.length) {
    segments.push({ type: 'markdown', source: markdown.slice(cursor) });
  }
  return segments;
}

function isExternalUrl(value) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(value);
}

function resolvePageHref(href, language, pages) {
  if (isExternalUrl(href)) {
    return href;
  }
  const normalized = href.replace(/\.md$/i, '').replace(/^\/+|\/+$/g, '');
  if (!normalized || normalized === 'home') {
    return homeUrl(language);
  }
  if (normalized === 'docs') {
    return `${baseUrl}${languagePrefix(language)}docs/`;
  }
  const target = pages.find((page) => (
    page.id === normalized || page.path === normalized
  ));
  if (!target) {
    throw new Error(`Component link points to an unknown page: ${href}`);
  }
  return urlForPage(target, language);
}

function expandComponentText(value, labels, versions) {
  return String(value || '')
    .replaceAll('{minecraftVersions}', labels.formatMinecraftVersions(versions.length))
    .replaceAll('{versions}', labels.formatVersions(versions.length));
}

function renderInlineColoredText(value) {
  const source = String(value || '');

  function findClosingColor(start, end, color) {
    let depth = 0;
    for (const match of source.slice(start, end).matchAll(/\{([a-z_]+)\}|\{\/([a-z_]+)\}/gi)) {
      const opening = match[1]?.toLocaleLowerCase('en');
      const closing = match[2]?.toLocaleLowerCase('en');
      if (!inlineColorNames.has(opening || closing)) {
        continue;
      }
      if (opening === color) {
        depth += 1;
      } else if (closing === color) {
        if (depth === 0) {
          return start + match.index;
        }
        depth -= 1;
      }
    }
    return -1;
  }

  function renderRange(start, end) {
    let html = '';
    let cursor = start;
    for (const match of source.slice(start, end).matchAll(/\{([a-z_]+)\}|\{\/([a-z_]+)\}/gi)) {
      const color = match[1]?.toLocaleLowerCase('en');
      if (!color || !inlineColorNames.has(color)) {
        continue;
      }
      const openingStart = start + match.index;
      if (openingStart < cursor) {
        continue;
      }
      const openingEnd = openingStart + match[0].length;
      const closingStart = findClosingColor(openingEnd, end, color);
      if (closingStart < 0) {
        continue;
      }
      const closingEnd = closingStart + color.length + 3;
      html += escapeHtml(source.slice(cursor, openingStart));
      html += `<span class="inline-color-${color}">${renderRange(openingEnd, closingStart)}</span>`;
      cursor = closingEnd;
    }
    return html + escapeHtml(source.slice(cursor, end));
  }

  return renderRange(0, source.length);
}

function renderButtonComponent(attributes, context, page, style) {
  const href = attributes.href || attributes.url;
  if (!href) {
    throw new Error(`Button component in ${page.sourcePath} has no href.`);
  }
  const targetPage = context.pages.find((candidate) => (
    candidate.id === href || candidate.path === href.replace(/^\/+|\/+$/g, '')
  ));
  const resolvedHref = resolvePageHref(href, context.language, context.pages);
  const text = attributes.text || targetPage?.title || attributes.href || attributes.url;
  const external = isExternalUrl(resolvedHref)
    && !resolvedHref.startsWith('/')
    && !resolvedHref.startsWith('#');
  const target = attributes.target || (external ? '_blank' : '');
  const summary = expandComponentText(attributes.summary, context.labels, context.versions);
  const textHtml = renderInlineColoredText(text);
  const summaryHtml = renderInlineColoredText(summary);
  const sourceHtml = renderInlineColoredText(attributes.source);
  const variant = attributes.variant || 'primary';
  if (style !== 'header' && variant === 'secondary') {
    return `<a class="version-row" href="${escapeHtml(resolvedHref)}"${target ? ` target="${escapeHtml(target)}" rel="noreferrer"` : ''}>
      <strong>${textHtml}</strong>
      <span class="version-row__status">${attributes.source ? `${sourceHtml} ↗` : (summaryHtml || '↗')}</span>
    </a>`;
  }
  const className = style === 'header' ? 'nav-version-link' : 'home-version-button';
  return `<a class="${className}" href="${escapeHtml(resolvedHref)}"${target ? ` target="${escapeHtml(target)}" rel="noreferrer"` : ''}>
    <span>${textHtml}</span>
    ${summary ? `<small>${summaryHtml} →</small>` : ''}
  </a>`;
}

function renderVersionsComponent(context) {
  const { definition, labels, versions, language } = context;
  const items = versions.map((version, index) => {
    const hasLanguage = Boolean(version.documentsByLanguage[language]?.length);
    const targetLanguage = hasLanguage ? language : version.defaultLanguage;
    const status = index === 0 ? labels.latest : labels.previousVersion;
    const searchText = `${version.id} ${version.label}`.toLocaleLowerCase(definition.htmlLang);
    return `
      <a class="version-row${hasLanguage ? '' : ' is-unavailable'}"
         href="${urlForVersion(version, targetLanguage)}"
         data-version-search="${escapeHtml(searchText)}">
        <span>
          <strong>${escapeHtml(version.label)}</strong>
          ${hasLanguage ? '' : `<small>${escapeHtml(labels.noDocsForLanguage)}</small>`}
        </span>
        <span class="version-row__status">${escapeHtml(status)}</span>
      </a>`;
  }).join('');
  return `
    <div class="page-search">
      <label class="page-search__field">
        <span class="sr-only">${escapeHtml(labels.versionSearchPlaceholder)}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
        <input type="search" data-version-search-input placeholder="${escapeHtml(labels.versionSearchPlaceholder)}" autocomplete="off">
      </label>
      <span class="page-search__count" data-version-search-count>${escapeHtml(labels.formatVersions(versions.length))}</span>
      <button class="page-search__clear" type="button" data-version-search-clear hidden>${escapeHtml(labels.clear)}</button>
    </div>
    <p class="page-search__empty" data-version-search-empty hidden>${escapeHtml(labels.noVersionResults)}</p>
    <div class="version-list">${items}</div>`;
}

function renderPageMarkdown(page, context, markedApi) {
  const segments = componentSegments(page.markdown, new Set(['button', 'versions']));
  let html = '';
  const buttons = [];
  const flushButtons = () => {
    if (buttons.length > 0) {
      html += `<div class="home-actions">${buttons.join('')}</div>`;
      buttons.length = 0;
    }
  };
  for (const segment of segments) {
    if (segment.type === 'markdown') {
      if (!segment.source.trim()) {
        continue;
      }
      flushButtons();
      html += renderContentMarkdown(segment.source, context.pages, markedApi);
    } else if (segment.name === 'button') {
      buttons.push(renderButtonComponent(segment.attributes, context, page, 'page'));
    } else if (segment.name === 'versions') {
      flushButtons();
      html += renderVersionsComponent(context);
    }
  }
  flushButtons();
  return html;
}

function renderHeaderChrome(header, context) {
  const allowed = new Set([
    'brand', 'button', 'language', 'menu', 'theme', 'github', 'style',
  ]);
  const components = componentSegments(header.components, allowed)
    .filter((component) => component.type === 'component');
  let brandHtml = '';
  const navHtml = [];
  const toolHtml = [];
  const footerHtml = [];
  const styleHtml = [];

  for (const component of components) {
    const attributes = component.attributes;
    if (component.name === 'brand') {
      const configuredLogo = attributes.logo || header.logo || 'img/icon.png';
      const logo = isExternalUrl(configuredLogo)
        ? configuredLogo
        : `${context.baseUrl}${configuredLogo.replace(/^\/+/, '')}`;
      const brandText = attributes.text || header.name;
      brandHtml = `<a class="brand" href="${context.urls.homeUrl(context.language)}" aria-label="${escapeHtml(brandText)}">
        <img src="${escapeHtml(logo)}" alt="" width="32" height="32">
        <span>${escapeHtml(brandText)}</span>
      </a>`;
    } else if (component.name === 'button') {
      const button = renderButtonComponent(
        attributes,
        context,
        { sourcePath: 'header Markdown' },
        'header',
      );
      navHtml.push(button);
      if (isTrue(attributes.footer)) {
        const href = attributes.href || attributes.url;
        const targetPage = context.pages.find((page) => (
          page.id === href || page.path === href?.replace(/^\/+|\/+$/g, '')
        ));
        footerHtml.push(
          `<a href="${escapeHtml(resolvePageHref(href, context.language, context.pages))}">`
          + `${escapeHtml(attributes.text || targetPage?.title || href)}</a>`,
        );
      }
    } else if (component.name === 'language') {
      toolHtml.push(`
        <label class="control-select language-picker">
          <span class="sr-only">${escapeHtml(context.labels.languageLabel)}</span>
          <select data-language-picker>${context.languageOptionsHtml}</select>
        </label>`);
    } else if (component.name === 'menu') {
      toolHtml.push(`
        <button class="icon-button" type="button" data-menu-toggle aria-expanded="false" aria-controls="docs-sidebar">
          <span class="sr-only">${escapeHtml(context.labels.contents)}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>`);
    } else if (component.name === 'theme') {
      toolHtml.push(`
        <button class="icon-button" type="button" data-theme-toggle data-label-to-light="${escapeHtml(context.labels.themeToLight)}" data-label-to-dark="${escapeHtml(context.labels.themeToDark)}">
          <span class="sr-only">${escapeHtml(context.labels.themeToLight)}</span>
          <svg class="theme-icon theme-icon--sun" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/></svg>
          <svg class="theme-icon theme-icon--moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/></svg>
        </button>`);
    } else if (component.name === 'github') {
      const url = attributes.url || header.githubUrl;
      if (url) {
        toolHtml.push(`
          <a class="icon-button github-button" href="${escapeHtml(url)}" target="_blank" rel="noreferrer" aria-label="GitHub">
            <svg class="github-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.2c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.78 1.19 1.78 1.19 1.04 1.77 2.72 1.26 3.38.96.1-.75.4-1.26.73-1.55-2.57-.29-5.27-1.28-5.27-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.71 5.39-5.29 5.68.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>
          </a>`);
      }
    } else if (component.name === 'style') {
      styleHtml.push(component.source);
    }
  }

  return {
    brandHtml,
    navHtml: navHtml.join(''),
    toolsHtml: toolHtml.join(''),
    footerHtml: footerHtml.join(''),
    styleHtml: styleHtml.join('\n').replace(/<\/style/gi, '<\\/style'),
  };
}

function loadContent() {
  const files = walkFiles(contentRoot)
    .filter((relativePath) => relativePath.endsWith('.md'))
    .map((relativePath) => {
      const sourcePath = path.join(contentRoot, relativePath);
      const source = fs.readFileSync(sourcePath, 'utf8');
      const { attributes, body } = parseFrontMatter(source);
      return { relativePath, sourcePath, attributes, body };
    })
    .filter((file) => file.attributes.kind !== 'header')
    .filter((file) => !isFalse(file.attributes.published));

  const pagesByLanguage = Object.fromEntries(
    languageDefinitions.map((definition) => [definition.id, []]),
  );
  for (const file of files) {
    const language = file.attributes.language;
    if (!pagesByLanguage[language]) {
      throw new Error(
        `Page ${file.relativePath} uses unknown language "${language || ''}".`,
      );
    }
    const id = path.posix.basename(file.relativePath, '.md');
    const configuredPath = file.attributes.path ?? file.attributes.slug;
    const pagePath = safeRoutePath(
      configuredPath === undefined
        ? (id === 'home' ? '' : id)
        : configuredPath,
    );
    if (pagePath === 'docs' || pagePath.startsWith('docs/')) {
      throw new Error(`Page ${file.relativePath} uses the reserved docs route.`);
    }
    pagesByLanguage[language].push({
      id,
      language,
      sourcePath: file.sourcePath,
      path: pagePath,
      title: documentTitle(file.attributes, file.body, file.relativePath),
      markdown: file.body,
    });
  }

  for (const pages of Object.values(pagesByLanguage)) {
    pages.sort((left, right) => left.id.localeCompare(right.id));
  }

  const defaultPages = pagesByLanguage[defaultLanguage];
  if (!defaultPages.some((page) => page.path === '')) {
    throw new Error(`The default language "${defaultLanguage}" needs a home page.`);
  }

  contentPages = {};
  for (const definition of languageDefinitions) {
    const inheritedPages = definition.id === defaultLanguage || !definition.inheritPages
      ? []
      : defaultPages.map((page) => ({ ...page, language: definition.id }));
    const overrides = new Map(
      pagesByLanguage[definition.id].map((page) => [page.id, page]),
    );
    const pages = inheritedPages
      .map((page) => overrides.get(page.id) || page)
      .concat(
        pagesByLanguage[definition.id].filter((page) => (
          !inheritedPages.some((inherited) => inherited.id === page.id)
        )),
      )
      .sort((left, right) => left.id.localeCompare(right.id));

    if (!pages.some((page) => page.path === '')) {
      throw new Error(`The language "${definition.id}" needs a home page.`);
    }
    const seenIds = new Set();
    const seenPaths = new Set();
    for (const page of pages) {
      if (seenIds.has(page.id)) {
        throw new Error(`Duplicate page id "${page.id}" in language "${definition.id}".`);
      }
      if (seenPaths.has(page.path)) {
        throw new Error(`Duplicate page path "${page.path}" in language "${definition.id}".`);
      }
      seenIds.add(page.id);
      seenPaths.add(page.path);
    }
    contentPages[definition.id] = pages;
  }
}

function renderContentMarkdown(markdown, pages, markedApi) {
  const { Marked, Renderer } = markedApi;
  const headingIds = new Map();
  const marked = new Marked({ gfm: true, breaks: false, async: false });
  const renderer = new Renderer();
  renderer.html = function renderRawHtml(token) {
    return escapeHtml(token.text);
  };
  renderer.code = renderCodeBlock;
  renderer.heading = function renderHeading(token) {
    const innerHtml = this.parser.parseInline(token.tokens);
    return `<h${token.depth} id="${escapeHtml(token.headingId)}">${innerHtml}</h${token.depth}>`;
  };
  marked.use({
    extensions: [createInlineColorExtension()],
    renderer,
    walkTokens(token) {
      if (token.type === 'heading') {
        const base = slugify(token.text);
        const count = headingIds.get(base) || 0;
        headingIds.set(base, count + 1);
        token.headingId = count === 0 ? base : `${base}-${count}`;
      }
      if (token.type !== 'link' || !token.href) {
        return;
      }
      const { pathname, suffix } = splitHref(token.href);
      if (!pathname || isExternalHref(pathname)) {
        return;
      }
      let normalized;
      try {
        normalized = decodeURIComponent(pathname);
      } catch {
        normalized = pathname;
      }
        normalized = normalized
          .replace(/\.mdx?$/i, '')
          .replace(/^\/+|\/+$/g, '');
      const target = pages.find((page) => (
        page.id === normalized || page.path === normalized
      ));
      if (target) {
          token.href = `${target.url}${suffix}`;
      }
    },
  });
  return marked.parse(markdown);
}

function headingText(markdown) {
  const colorNames = [...inlineColorNames].join('|');
  const withoutColorMarkers = colorNames
    ? markdown.replace(new RegExp(`\\{/?(?:${colorNames})\\}`, 'gi'), '')
    : markdown;
  return withoutColorMarkers
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

function slugify(value) {
  return headingText(value)
    .toLocaleLowerCase()
    .replace(/[^\p{Letter}\p{Number}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function documentTitle(attributes, markdown, relativePath) {
  if (attributes.title) {
    return attributes.title;
  }
  const heading = /^#\s+(.+)$/m.exec(markdown);
  if (heading) {
    return headingText(heading[1]);
  }
  const basename = path.posix.basename(relativePath, path.posix.extname(relativePath));
  return basename === 'index' ? (ui[defaultLanguage]?.docs || 'Documentation') : basename;
}

function sidebarPosition(attributes) {
  const value = Number(attributes.sidebar_position);
  return Number.isFinite(value) ? value : 1000;
}

function safeRoutePath(value) {
  const normalized = path.posix.normalize(value.replace(/^\/+|\/+$/g, ''));
  if (normalized === '..'
      || normalized.startsWith('../')
      || path.posix.isAbsolute(normalized)) {
    throw new Error(`Documentation route escapes the output directory: ${value}`);
  }
  return normalized === '.' ? '' : normalized;
}

function routePathFor(relativePath, attributes) {
  if (attributes.slug) {
    return safeRoutePath(attributes.slug);
  }
  const withoutExtension = relativePath.replace(/\.mdx?$/i, '');
  if (path.posix.basename(withoutExtension) === 'index') {
    return safeRoutePath(path.posix.dirname(withoutExtension));
  }
  return safeRoutePath(withoutExtension);
}

function languagePathInfo(relativePath) {
  const segments = relativePath.split('/');
  const definition = languageDefinitions.find((item) => item.id === segments[0]);
  if (definition && segments.length > 1) {
    return {
      language: definition.id,
      contentPath: segments.slice(1).join('/'),
    };
  }
  return {
    language: defaultLanguage,
    contentPath: relativePath,
  };
}

function outputFileForDoc(doc) {
  return path.join(
    distRoot,
    languagePrefix(doc.language),
    'docs',
    doc.version.directory,
    doc.routePath,
    'index.html',
  );
}

function urlForDoc(doc) {
  return urlForDocWithDirectory(doc, encodeURIComponent(doc.version.directory));
}

function urlForDocWithDirectory(doc, directory) {
  const route = doc.routePath ? `${encodePath(doc.routePath)}/` : '';
  return `${baseUrl}${languagePrefix(doc.language)}docs/${directory}/${route}`;
}

function urlForVersion(version, language = defaultLanguage) {
  const availableLanguage = version.documentsByLanguage?.[language]?.length
    ? language
    : version.defaultLanguage;
  return `${baseUrl}${languagePrefix(availableLanguage)}docs/${encodeURIComponent(version.directory)}/`;
}

function splitHref(href) {
  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const queryIndex = withoutHash.indexOf('?');
  return {
    pathname: queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash,
    suffix: `${queryIndex >= 0 ? withoutHash.slice(queryIndex) : ''}${hash}`,
  };
}

function isExternalHref(href) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(href);
}

function renderPagination(doc, labels) {
  const documents = doc.version.documentsByLanguage[doc.language];
  const index = documents.findIndex((candidate) => candidate.contentPath === doc.contentPath);
  const previous = index > 0 ? documents[index - 1] : null;
  const next = index >= 0 && index + 1 < documents.length
    ? documents[index + 1]
    : null;
  if (!previous && !next) {
    return '';
  }

  return `
    <nav class="pagination" aria-label="${escapeHtml(labels.pagination)}">
      ${previous ? `
        <a class="pagination__link pagination__link--previous" href="${urlForDoc(previous)}">
          <span class="pagination__direction">${escapeHtml(labels.previous)}</span>
          <span>${escapeHtml(previous.title)}</span>
        </a>` : '<span></span>'}
      ${next ? `
        <a class="pagination__link pagination__link--next" href="${urlForDoc(next)}">
          <span class="pagination__direction">${escapeHtml(labels.next)}</span>
          <span>${escapeHtml(next.title)}</span>
        </a>` : '<span></span>'}
    </nav>`;
}

function renderSidebar(version, currentDoc, labels) {
  const documents = version.documentsByLanguage[currentDoc.language];
  return `
    <aside class="docs-sidebar" id="docs-sidebar">
      <p class="sidebar-title">${escapeHtml(labels.contents)}</p>
      <nav class="sidebar-links" aria-label="${escapeHtml(version.label)} ${escapeHtml(labels.docs)}">
        ${documents.map((doc) => `
          <a class="sidebar-link${doc === currentDoc ? ' is-active' : ''}" href="${urlForDoc(doc)}">
            ${escapeHtml(doc.title)}
          </a>`).join('')}
      </nav>
    </aside>`;
}

function buildOutlineTree(headings) {
  const roots = [];
  const stack = [];
  for (const heading of headings) {
    const item = { ...heading, children: [] };
    while (stack.length > 0 && stack.at(-1).depth >= item.depth) {
      stack.pop();
    }
    if (stack.length > 0) {
      stack.at(-1).children.push(item);
    } else {
      roots.push(item);
    }
    stack.push(item);
  }
  return roots;
}

function countOutlineItems(items) {
  return items.reduce((count, item) => (
    count + 1 + countOutlineItems(item.children)
  ), 0);
}

function renderOutlineList(items) {
  return `
    <ul class="page-outline__list">
      ${items.map((item) => `
        <li class="page-outline__item">
          <a class="page-outline__link page-outline__link--depth-${item.depth}"
             href="#${encodeURIComponent(item.id)}"
             data-outline-target="${escapeHtml(item.id)}">
            ${escapeHtml(item.text)}
          </a>
          ${item.children.length > 0 ? renderOutlineList(item.children) : ''}
        </li>`).join('')}
    </ul>`;
}

function renderPageOutline(doc, labels) {
  if (!doc.outline || countOutlineItems(doc.outline) < 2) {
    return '';
  }
  return `
    <aside class="page-outline" data-page-outline>
      <p class="page-outline__title">${escapeHtml(labels.onThisPage)}</p>
      <nav class="page-outline__links" aria-label="${escapeHtml(labels.onThisPage)}">
        ${renderOutlineList(doc.outline)}
      </nav>
    </aside>`;
}

function renderLanguageOptions(languageUrls, language) {
  return languageDefinitions
    .filter((definition) => languageUrls[definition.id])
    .map((definition) => `
      <option value="${escapeHtml(languageUrls[definition.id])}"${definition.id === language ? ' selected' : ''}>
        ${escapeHtml(definition.label)}
      </option>`).join('');
}

function localizedPages(language) {
  return contentPages[language].map((page) => ({
    id: page.id,
    path: page.path,
    title: page.title,
    url: urlForPage(page),
  }));
}

function createPageContext(versions, language, pageId = '', currentDoc = null) {
  const languageUrls = languageUrlsFor(versions, language, pageId, currentDoc);
  return {
    versions,
    pages: localizedPages(language),
    header: siteHeaders[language],
    language,
    labels: ui[language],
    definition: languageDefinition(language),
    baseUrl,
    languageUrls,
    languageOptionsHtml: renderLanguageOptions(languageUrls, language),
    urls: {
      homeUrl,
      pageUrl,
      urlForDoc,
      urlForVersion,
    },
  };
}

function renderLayout({
  title,
  description,
  body,
  versions,
  language,
  labels,
  definition,
  header,
  pages,
  baseUrl: currentBaseUrl,
  urls,
  languageOptionsHtml,
  docsMode = false,
}) {
  const pageTitle = title === header.name ? title : `${title} | ${header.name}`;
  const currentYear = new Date().getFullYear();
  const configuredLogo = header.logo || 'img/icon.png';
  const logoSrc = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(configuredLogo)
    ? configuredLogo
    : `${currentBaseUrl}${configuredLogo.replace(/^\/+/, '')}`;
  const chrome = renderHeaderChrome(header, {
    title,
    description,
    body,
    versions,
    language,
    labels,
    definition,
    header,
    pages,
    baseUrl: currentBaseUrl,
    urls,
    languageOptionsHtml,
    docsMode,
  });

  return `<!doctype html>
<html lang="${escapeHtml(definition.htmlLang)}" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description || header.description || labels.defaultDescription)}">
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="icon" href="${escapeHtml(logoSrc)}">
  <link rel="stylesheet" href="${currentBaseUrl}assets/site.css">
  ${chrome.styleHtml ? `<style>${chrome.styleHtml}</style>` : ''}
  <script>
    try {
      const saved = localStorage.getItem('documentation-theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.dataset.theme = saved;
      }
    } catch {}
  </script>
  <script src="${currentBaseUrl}assets/site.js" defer></script>
</head>
<body class="${docsMode ? 'docs-page' : 'home-page'}"
      data-rule-count-label="${escapeHtml(labels.ruleCount)}"
      data-command-count-label="${escapeHtml(labels.commandCount)}">
  <a class="skip-link" href="#main-content">${escapeHtml(labels.skipToContent)}</a>
  <header class="navbar">
    <div class="navbar__inner">
      ${chrome.brandHtml}
      <nav class="nav-links" aria-label="${escapeHtml(labels.docs)}">${chrome.navHtml}</nav>
      <div class="navbar__tools">${chrome.toolsHtml}</div>
    </div>
  </header>
  <main id="main-content"${docsMode ? ' class="docs-main"' : ''}>
    ${body}
  </main>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <span>Copyright © ${currentYear} ${escapeHtml(header.author || header.name)}</span>
      <nav class="site-footer__links" aria-label="${escapeHtml(labels.footer)}">
        ${chrome.footerHtml}
        ${header.authorUrl ? `<a href="${escapeHtml(header.authorUrl)}" target="_blank" rel="noreferrer">${escapeHtml(labels.authorLabel)}</a>` : ''}
        ${header.issuesUrl ? `<a href="${escapeHtml(header.issuesUrl)}" target="_blank" rel="noreferrer">${escapeHtml(labels.issuesLabel)}</a>` : ''}
        ${header.githubUrl ? `<a href="${escapeHtml(header.githubUrl)}" target="_blank" rel="noreferrer">GitHub</a>` : ''}
      </nav>
    </div>
  </footer>
</body>
</html>`;
}

function renderMarkdownPage(page, context, markedApi) {
  return renderLayout({
    ...context,
    title: page.title,
    description: `${page.title} · ${context.header.name}`,
    body: `
      <div class="versions-page container">
        <article class="doc-content" data-content-page>${renderPageMarkdown(page, context, markedApi)}</article>
      </div>`,
  });
}

function renderDocumentPage(doc, context, sidebarHtml, outlineHtml, paginationHtml, search) {
  const contentHtml = doc.html.replaceAll(
    VERSION_DIRECTORY_TOKEN,
    encodeURIComponent(doc.version.directory),
  );
  return renderLayout({
    ...context,
    title: doc.title,
    description: `${doc.version.label} · ${doc.title} · ${context.header.name}`,
    docsMode: true,
    body: `
      <div class="docs-layout container${outlineHtml ? ' docs-layout--with-outline' : ''}">
        ${sidebarHtml}
        <article class="doc-article"${search.searchMode ? ` data-page-search="${search.searchMode}"` : ''}>
          ${search.searchControlsHtml}
          <div class="doc-content" data-doc-content>${contentHtml}</div>
          ${paginationHtml}
        </article>
        ${outlineHtml}
        <div class="sidebar-backdrop" data-sidebar-backdrop hidden></div>
      </div>`,
  });
}

function renderNotFoundPage(context, latestUrl) {
  return renderLayout({
    ...context,
    title: context.labels.notFound,
    body: `
      <section class="not-found container">
          <p class="not-found__code">404</p>
        <h1>${escapeHtml(context.labels.notFound)}</h1>
        <p>${escapeHtml(context.labels.notFoundBody)}</p>
          <div class="home-actions">
            <a class="home-version-button" href="${latestUrl}">${escapeHtml(context.labels.latestDocs)}</a>
            <a class="home-version-button" href="${context.urls.homeUrl(context.language)}">${escapeHtml(context.labels.home)}</a>
        </div>
      </section>`,
  });
}

function renderDocumentSearchControls(doc, labels) {
  const searchMode = doc.isRulesPage ? 'rules' : (doc.isCommandsPage ? 'commands' : '');
  if (!searchMode) {
    return { searchMode: '', searchControlsHtml: '' };
  }

  const placeholder = searchMode === 'rules'
    ? labels.ruleSearchPlaceholder
    : labels.commandSearchPlaceholder;
  const empty = searchMode === 'rules'
    ? labels.noRuleResults
    : labels.noCommandResults;

  return {
    searchMode,
    searchControlsHtml: `
      <div class="page-search">
        <label class="page-search__field">
          <span class="sr-only">${escapeHtml(placeholder)}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
          <input type="search" data-page-search-input placeholder="${escapeHtml(placeholder)}" autocomplete="off">
        </label>
        <span class="page-search__count" data-page-search-count></span>
        <button class="page-search__clear" type="button" data-page-search-clear hidden>${escapeHtml(labels.clear)}</button>
      </div>
      <p class="page-search__empty" data-page-search-empty hidden>${escapeHtml(empty)}</p>`,
  };
}

async function loadMarked() {
  try {
    return await import('marked');
  } catch (error) {
    throw new Error(
      'The Markdown renderer is unavailable. Run "npm install" in the website framework.',
      { cause: error },
    );
  }
}

function applyVersionDocuments(version, documents, allFiles) {
  version.allDocuments = documents;
  version.documentsByLanguage = {};
  for (const definition of languageDefinitions) {
    const languageDocuments = documents
      .filter((doc) => doc.language === definition.id)
      .sort((left, right) => (
        left.sidebarPosition - right.sidebarPosition
        || left.title.localeCompare(right.title, definition.htmlLang)
      ));
    if (languageDocuments.length > 0) {
      version.documentsByLanguage[definition.id] = languageDocuments;
    }
  }
  version.defaultLanguage = version.documentsByLanguage[defaultLanguage]
    ? defaultLanguage
    : Object.keys(version.documentsByLanguage)[0];
  version.documentByLanguagePath = new Map(
    Object.entries(version.documentsByLanguage).map(([language, languageDocuments]) => [
      language,
      new Map(languageDocuments.map((doc) => [doc.contentPath, doc])),
    ]),
  );
  version.allFiles = allFiles;
}

function collectDocuments(versions, markedApi, buildVersionIds, cachedState, versionStates) {
  const { Marked, Renderer } = markedApi;
  const versionsToBuild = new Set(buildVersionIds);
  const contentCache = new Map();
  let reusedDocumentCount = 0;
  let renderedDocumentCount = 0;
  for (const [contentKey, content] of Object.entries(cachedState?.content || {})) {
    contentCache.set(contentKey, content);
  }

  for (const version of versions) {
    const sourceState = versionStates[version.id];
    const versionDocsRoot = path.join(docsRoot, version.directory);
    if (!versionsToBuild.has(version.id)) {
      const cachedDocuments = cachedState?.versions?.[version.id]?.documents;
      if (!Array.isArray(cachedDocuments)) {
        throw new Error(`Missing cached documents for unchanged version ${version.id}.`);
      }
      applyVersionDocuments(
        version,
        cachedDocuments.map((doc) => {
          const cachedContent = contentCache.get(doc.contentKey);
          if (!cachedContent || typeof cachedContent.contentHtml !== 'string') {
            throw new Error(
              `Cached content is missing for ${version.id}/${doc.relativePath}. `
              + 'The version build cache is incomplete.',
            );
          }
          return {
            ...doc,
            html: cachedContent.contentHtml,
            outline: cachedContent.outline || [],
            version,
            sourcePath: path.join(versionDocsRoot, doc.relativePath),
          };
        }),
        sourceState.allFiles,
      );
      continue;
    }

    if (!fs.existsSync(versionDocsRoot)) {
      throw new Error(`Missing collected documentation directory: ${versionDocsRoot}`);
    }
    const markdownFiles = sourceState.allFiles.filter((file) => /\.mdx?$/i.test(file));
    if (markdownFiles.length === 0) {
      throw new Error(`No Markdown documents found for ${version.id}.`);
    }
    const documents = markdownFiles.map((relativePath) => {
      const source = fs.readFileSync(path.join(versionDocsRoot, relativePath), 'utf8');
      const { attributes, body } = parseFrontMatter(source);
      const languageInfo = languagePathInfo(relativePath);
      return {
        version,
        relativePath,
        contentPath: languageInfo.contentPath,
        language: languageInfo.language,
        sourcePath: path.join(versionDocsRoot, relativePath),
        attributes,
        markdown: body,
        contentKey: hashValues([
          body,
          languageInfo.language,
          languageInfo.contentPath,
          routePathFor(languageInfo.contentPath, attributes),
          attributes.outline || '',
          versionStates[version.id].routeSignature,
          baseUrl,
        ]),
        title: documentTitle(attributes, body, languageInfo.contentPath),
        sidebarPosition: sidebarPosition(attributes),
        routePath: routePathFor(languageInfo.contentPath, attributes),
        isRulesPage: path.posix.basename(languageInfo.contentPath).toLocaleLowerCase('en') === 'rules.md',
        isCommandsPage: path.posix.basename(languageInfo.contentPath).toLocaleLowerCase('en') === 'commands.md',
      };
    });
    applyVersionDocuments(version, documents, sourceState.allFiles);
  }

  for (const version of versions) {
    if (!versionsToBuild.has(version.id)) {
      continue;
    }
    for (const doc of version.allDocuments) {
      const cachedContent = contentCache.get(doc.contentKey);
      if (cachedContent) {
        doc.html = cachedContent.contentHtml;
        doc.outline = cachedContent.outline || [];
        reusedDocumentCount += 1;
        continue;
      }
      const headingIds = new Map();
      const outline = [];
      const marked = new Marked({ gfm: true, breaks: false, async: false });
      const renderer = new Renderer();
      renderer.html = function renderRawHtml(token) {
        return escapeHtml(token.text);
      };
      renderer.code = renderCodeBlock;
      renderer.heading = function renderHeading(token) {
        const innerHtml = this.parser.parseInline(token.tokens);
        return `<h${token.depth} id="${escapeHtml(token.headingId)}">${innerHtml}</h${token.depth}>`;
      };
      marked.use({
          extensions: [createInlineColorExtension()],
        renderer,
        walkTokens(token) {
          if (token.type === 'heading') {
            const base = slugify(token.text);
            const count = headingIds.get(base) || 0;
            headingIds.set(base, count + 1);
            token.headingId = count === 0 ? base : `${base}-${count}`;
            if (token.depth >= 1 && token.depth <= 6) {
              outline.push({
                depth: token.depth,
                id: token.headingId,
                text: headingText(token.text),
              });
            }
          }

          if ((token.type === 'link' || token.type === 'image') && token.href) {
            const { pathname, suffix } = splitHref(token.href);
            if (!pathname || isExternalHref(pathname)) {
              return;
            }

            let decodedPath;
            try {
              decodedPath = decodeURIComponent(pathname);
            } catch {
              decodedPath = pathname;
            }
            const sourceTarget = path.posix.normalize(
              path.posix.join(path.posix.dirname(doc.contentPath), decodedPath),
            );
            const targetDoc = version.documentByLanguagePath.get(doc.language)?.get(sourceTarget);
            if (token.type === 'link' && targetDoc) {
              token.href = `${urlForDocWithDirectory(targetDoc, VERSION_DIRECTORY_TOKEN)}${suffix}`;
              return;
            }

            const assetTarget = languageDefinition(doc.language).defaultLanguage
              ? sourceTarget
              : `${doc.language}/${sourceTarget}`;
            if (!sourceTarget.startsWith('../')
                && sourceTarget !== '..'
                && fs.existsSync(path.join(docsRoot, version.directory, assetTarget))) {
              token.href = `${baseUrl}assets/docs/${VERSION_DIRECTORY_TOKEN}/`
                + `${encodePath(assetTarget)}${suffix}`;
            }
          }
        },
      });
      doc.html = marked.parse(doc.markdown);
      doc.outline = isFalse(doc.attributes.outline) ? [] : buildOutlineTree(outline);
      contentCache.set(doc.contentKey, {
        contentHtml: doc.html,
        outline: doc.outline,
      });
      renderedDocumentCount += 1;
    }
  }
  return { renderedDocumentCount, reusedDocumentCount };
}

function serializeCachedDocument(doc) {
  const {
    version,
    sourcePath,
    markdown,
    html,
    outline,
    ...cached
  } = doc;
  return {
    ...cached,
    contentHtml: html,
    outline,
  };
}

function writeFile(relativePath, content) {
  const target = path.join(distRoot, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function copyFile(source, relativeTarget) {
  const target = path.join(distRoot, relativeTarget);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

function readBuildCache() {
  if (!fs.existsSync(cacheStateFile)) {
    return null;
  }
  try {
    const state = JSON.parse(fs.readFileSync(cacheStateFile, 'utf8'));
    return state.schema === BUILD_CACHE_SCHEMA ? state : null;
  } catch {
    return null;
  }
}

function removeVersionOutput(version) {
  fs.rmSync(path.join(distRoot, 'docs', version.directory), {
    recursive: true,
    force: true,
  });
  fs.rmSync(path.join(distRoot, 'assets', 'docs', version.directory), {
    recursive: true,
    force: true,
  });
  for (const definition of languageDefinitions) {
    if (!definition.defaultLanguage) {
      fs.rmSync(path.join(distRoot, definition.id, 'docs', version.directory), {
        recursive: true,
        force: true,
      });
    }
  }
}

function saveBuildCache(state) {
  const sharedContent = {};
  for (const version of Object.values(state.versions)) {
    version.documents = version.documents.map((doc) => {
      const { contentHtml, outline, ...metadata } = doc;
      if (doc.contentKey && contentHtml !== undefined) {
        sharedContent[doc.contentKey] ||= { contentHtml, outline };
      }
      return metadata;
    });
  }
  state.content = sharedContent;

  fs.rmSync(pendingCacheRoot, { recursive: true, force: true });
  fs.mkdirSync(pendingCacheRoot, { recursive: true });
  fs.cpSync(distRoot, path.join(pendingCacheRoot, 'dist'), { recursive: true });
  fs.writeFileSync(
    path.join(pendingCacheRoot, 'state.json'),
    `${JSON.stringify(state, null, 2)}\n`,
  );
}

function availableSiteLanguages() {
  return languageDefinitions;
}

function languageUrlsFor(versions, language, pageId = '', currentDoc = null) {
  const urls = {};
  for (const definition of availableSiteLanguages(versions)) {
    if (currentDoc) {
      const sameVersionDoc = currentDoc.version.documentsByLanguage[definition.id]
        ?.find((doc) => doc.contentPath === currentDoc.contentPath);
      if (sameVersionDoc) {
        urls[definition.id] = urlForDoc(sameVersionDoc);
        continue;
      }
      const translatedDoc = versions
        .flatMap((version) => version.documentsByLanguage[definition.id] || [])
        .find((doc) => doc.contentPath === currentDoc.contentPath);
      if (translatedDoc) {
        urls[definition.id] = urlForDoc(translatedDoc);
        continue;
      }
      urls[definition.id] = homeUrl(definition.id);
      continue;
    }

    urls[definition.id] = pageId
      ? pageUrl(pageId, definition.id)
      : homeUrl(definition.id);
  }
  return urls;
}

function renderRedirect(target, title, language) {
  const definition = languageDefinition(language);
  const opening = ui[language].opening;
  const targetJson = JSON.stringify(target).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="${escapeHtml(definition.htmlLang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0;url=${escapeHtml(target)}">
  <title>${escapeHtml(title)} | ${escapeHtml(siteHeaders[language].name)}</title>
</head>
<body>
  <p>${escapeHtml(opening)} <a href="${escapeHtml(target)}">${escapeHtml(title)}</a>…</p>
  <script>location.replace(${targetJson});</script>
</body>
</html>`;
}

async function main() {
  if (!fs.existsSync(versionsFile)) {
    throw new Error('versions.generated.json is missing. Run "npm run collect" first.');
  }

  const versions = JSON.parse(fs.readFileSync(versionsFile, 'utf8'));
  if (!Array.isArray(versions) || versions.length === 0) {
    throw new Error('No documentation versions were provided by the collector.');
  }

  const languageState = await loadLanguages(frameworkRoot);
  languageDefinitions = languageState.definitions;
  defaultLanguage = languageState.defaultLanguage;
  ui = languageState.ui;
  loadContent();
  fs.rmSync(pendingCacheRoot, { recursive: true, force: true });

  const versionStates = Object.fromEntries(
    versions.map((version) => [version.id, versionSourceState(version)]),
  );
  const currentFrameworkSignature = frameworkSignature();
  const cachedState = readBuildCache();
  const currentVersionIds = new Set(versions.map((version) => version.id));
  const removedCachedVersions = Object.keys(cachedState?.versions || {})
    .filter((versionId) => !currentVersionIds.has(versionId));
  const cacheCompatible = cachedState
    && cachedState.frameworkSignature === currentFrameworkSignature
    && removedCachedVersions.length === 0
    && fs.existsSync(cacheDistRoot);
  const routeGraphCompatible = cacheCompatible
    && versions.every((version) => (
      !cachedState.versions?.[version.id]
      || cachedState.versions[version.id].routeSignature
        === versionStates[version.id].routeSignature
    ));
  const canReuseHtml = cacheCompatible && routeGraphCompatible;
  const buildVersionIds = canReuseHtml
    ? versions
      .filter((version) => (
        !cachedState.versions?.[version.id]
        || cachedState.versions[version.id].sourceHash
          !== versionStates[version.id].sourceHash
        || cachedState.versions[version.id].versionSignature
          !== versionStates[version.id].versionSignature
      ))
      .map((version) => version.id)
    : versions.map((version) => version.id);
  const buildVersionSet = new Set(buildVersionIds);

  const markedApi = await loadMarked();
  const documentStats = collectDocuments(
    versions,
    markedApi,
    buildVersionIds,
    cacheCompatible ? cachedState : null,
    versionStates,
  );
  if (!versions.some((version) => version.documentsByLanguage[defaultLanguage]?.length)) {
    throw new Error(`The default language "${defaultLanguage}" has no version documents.`);
  }

  fs.rmSync(distRoot, { recursive: true, force: true });
  if (canReuseHtml) {
    fs.cpSync(cacheDistRoot, distRoot, { recursive: true });
  }
  fs.mkdirSync(distRoot, { recursive: true });
  for (const version of versions) {
    if (buildVersionSet.has(version.id)) {
      removeVersionOutput(version);
    }
  }

  copyFile(
    path.join(frameworkRoot, 'static', 'img', 'icon.png'),
    path.join('img', 'icon.png'),
  );
  copyFile(
    path.join(frameworkRoot, 'src', 'site.css'),
    path.join('assets', 'site.css'),
  );
  copyFile(
    path.join(frameworkRoot, 'src', 'site.js'),
    path.join('assets', 'site.js'),
  );

  for (const version of versions) {
    if (!buildVersionSet.has(version.id)) {
      continue;
    }
    for (const relativePath of version.allFiles) {
      if (/\.mdx?$/i.test(relativePath)) {
        continue;
      }
      copyFile(
        path.join(docsRoot, version.directory, relativePath),
        path.join('assets', 'docs', version.directory, relativePath),
      );
    }
    for (const doc of version.allDocuments) {
      const labels = ui[doc.language];
      const pageContext = createPageContext(versions, doc.language, 'docs', doc);
      const search = renderDocumentSearchControls(doc, labels);
      const sidebarHtml = renderSidebar(
        { ...doc.version, allVersions: versions },
        doc,
        labels,
      );
      const outlineHtml = renderPageOutline(doc, labels);
      const paginationHtml = renderPagination(
        { ...doc, version: { ...doc.version, allVersions: versions } },
        labels,
      );
      const target = outputFileForDoc(doc);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(
        target,
        renderDocumentPage(
          doc,
          pageContext,
          sidebarHtml,
          outlineHtml,
          paginationHtml,
          search,
        ),
      );
    }
  }

  for (const definition of availableSiteLanguages(versions)) {
    const prefix = languagePrefix(definition.id);
    const latest = versions.find((version) => version.documentsByLanguage[definition.id]?.length)
      || versions[0];
    const latestUrl = urlForVersion(latest, definition.id);
    for (const page of contentPages[definition.id]) {
      const context = createPageContext(
        versions,
        definition.id,
        page.path ? page.id : '',
      );
      const html = renderMarkdownPage(page, context, markedApi);
      writeFile(
        path.join(prefix, page.path, 'index.html'),
        html,
      );
    }
    writeFile(
      path.join(prefix, 'docs', 'index.html'),
      renderRedirect(latestUrl, `${latest.label} ${ui[definition.id].docs}`, definition.id),
    );
  }
  for (const definition of availableSiteLanguages(versions)) {
    const latest = versions.find((version) => version.documentsByLanguage[definition.id]?.length)
      || versions[0];
    writeFile(
      path.join(languagePrefix(definition.id), '404.html'),
      renderNotFoundPage(
        createPageContext(versions, definition.id),
        urlForVersion(latest, definition.id),
      ),
    );
  }
  writeFile('.nojekyll', '');

  saveBuildCache({
    schema: BUILD_CACHE_SCHEMA,
    frameworkSignature: currentFrameworkSignature,
    versions: Object.fromEntries(versions.map((version) => [
      version.id,
      {
        sourceHash: versionStates[version.id].sourceHash,
        routeSignature: versionStates[version.id].routeSignature,
        versionSignature: versionStates[version.id].versionSignature,
        documents: version.allDocuments.map(serializeCachedDocument),
      },
    ])),
  });

  const pageCount = versions.reduce((total, version) => total + version.allDocuments.length, 0);
  console.log(`Built ${pageCount} documentation page(s) across ${versions.length} version(s).`);
  console.log(
    `Reused ${versions.length - buildVersionIds.length} version(s); `
    + `rebuilt ${buildVersionIds.length} version(s).`,
  );
  console.log(
    `Reused ${documentStats.reusedDocumentCount} rendered document(s); `
    + `rendered ${documentStats.renderedDocumentCount} document(s).`,
  );
  console.log(`Base URL: ${baseUrl}`);
}

async function buildSite({ root = process.cwd() } = {}) {
  frameworkRoot = path.resolve(root);
  distRoot = path.join(frameworkRoot, 'dist');
  versionsFile = path.join(frameworkRoot, 'versions.generated.json');
  docsRoot = path.join(frameworkRoot, 'docs-branches');
  contentRoot = path.join(frameworkRoot, 'content');
  cacheRoot = path.resolve(
    frameworkRoot,
    process.env.SITE_CACHE_ROOT || 'build/site-cache',
  );
  cacheDistRoot = path.join(cacheRoot, 'dist');
  cacheStateFile = path.join(cacheRoot, 'state.json');
  pendingCacheRoot = `${cacheRoot}-pending`;

  await main();
}

export { loadLanguages };

if (process.argv[1]
    && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  buildSite().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
