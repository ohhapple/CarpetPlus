import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const frameworkRoot = process.cwd();
const distRoot = path.join(frameworkRoot, 'dist');
const versionsFile = path.join(frameworkRoot, 'versions.generated.json');
const docsRoot = path.join(frameworkRoot, 'docs-branches');
const githubUrl = 'https://github.com/ohhapple/CarpetPlus';
const currentYear = new Date().getFullYear();

function normalizeBaseUrl(value) {
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

const baseUrl = normalizeBaseUrl(process.env.DOCS_BASE_URL || '/CarpetPlus/');
const languageDefinitions = [
  { id: 'zh', htmlLang: 'zh-CN', label: '中文' },
  { id: 'en', htmlLang: 'en', label: 'English' },
];
const ui = {
  zh: {
    docs: '文档',
    versions: '版本',
    downloads: '下载',
    author: '作者',
    issues: '问题反馈',
    homeSubtitle: 'CarpetPlus 是一个 Carpet 拓展模组，为 Minecraft 增加了一些实用小功能。',
    allVersions: '全部版本',
    latest: '最新',
    previousVersion: '历史版本',
    contents: '文档目录',
    previous: '上一页',
    next: '下一页',
    searchPlaceholder: '搜索文档…',
    searching: '正在搜索…',
    noSearchResults: '没有匹配的文档',
    searchFailed: '搜索索引加载失败',
    versionSearchPlaceholder: '搜索 Minecraft 版本…',
    noVersionResults: '没有匹配的版本',
    ruleSearchPlaceholder: '搜索规则名称或说明…',
    noRuleResults: '没有匹配的规则',
    commandSearchPlaceholder: '搜索命令或说明…',
    noCommandResults: '没有匹配的命令',
    clear: '清除',
    ruleCount: '条规则',
    commandCount: '条命令',
    themeToLight: '切换到浅色主题',
    themeToDark: '切换到深色主题',
    language: '语言',
    notFound: '没有找到这个页面',
    notFoundBody: '文档可能已经移动。',
    latestDocs: '前往最新文档',
    noDocsForLanguage: '该版本暂无此语言文档',
  },
  en: {
    docs: 'Documentation',
    versions: 'Versions',
    downloads: 'Downloads',
    author: 'Author',
    issues: 'Issues',
    homeSubtitle: 'CarpetPlus is a Carpet extension mod that adds a set of small utilities to Minecraft.',
    allVersions: 'All versions',
    latest: 'Latest',
    previousVersion: 'Previous version',
    contents: 'Contents',
    previous: 'Previous',
    next: 'Next',
    searchPlaceholder: 'Search documentation…',
    searching: 'Searching…',
    noSearchResults: 'No matching documents',
    searchFailed: 'Failed to load the search index',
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
    language: 'Language',
    notFound: 'Page not found',
    notFoundBody: 'This page may have moved.',
    latestDocs: 'Open latest documentation',
    noDocsForLanguage: 'This version is not available in this language',
  },
};

function languageDefinition(language) {
  return languageDefinitions.find((item) => item.id === language) || languageDefinitions[0];
}

function languagePrefix(language) {
  return language === 'zh' ? '' : `${language}/`;
}

function homeUrl(language = 'zh') {
  return `${baseUrl}${languagePrefix(language)}`;
}

function versionsUrl(language = 'zh') {
  return `${baseUrl}${languagePrefix(language)}versions/`;
}

function downloadsUrl(language = 'zh') {
  return `${baseUrl}${languagePrefix(language)}downloads/`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function encodePath(value) {
  return value
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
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
    attributes[match[1]] = value;
  }

  return {
    attributes,
    body: normalized.slice(closingMatch[0].length),
  };
}

function headingText(markdown) {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

function searchableText(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[>*_~`|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value) {
  return headingText(value)
    .toLocaleLowerCase('zh-CN')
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
  return basename === 'index' ? '文档' : basename;
}

function sidebarPosition(attributes) {
  const value = Number(attributes.sidebar_position);
  return Number.isFinite(value) ? value : 1000;
}

function routePathFor(relativePath, attributes) {
  if (attributes.slug) {
    return attributes.slug.replace(/^\/+|\/+$/g, '');
  }
  const withoutExtension = relativePath.replace(/\.mdx?$/i, '');
  if (path.posix.basename(withoutExtension) === 'index') {
    return path.posix.dirname(withoutExtension) === '.' ? '' : path.posix.dirname(withoutExtension);
  }
  return withoutExtension;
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
    language: 'zh',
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
  const route = doc.routePath ? `${encodePath(doc.routePath)}/` : '';
  return `${baseUrl}${languagePrefix(doc.language)}docs/${encodeURIComponent(doc.version.directory)}/${route}`;
}

function urlForVersion(version, language = 'zh') {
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
  const index = documents.indexOf(doc);
  const previous = index > 0 ? documents[index - 1] : null;
  const next = index >= 0 && index + 1 < documents.length
    ? documents[index + 1]
    : null;
  if (!previous && !next) {
    return '';
  }

  return `
    <nav class="pagination" aria-label="文档翻页">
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

function renderLanguageOptions(languageUrls, language) {
  return languageDefinitions
    .filter((definition) => languageUrls[definition.id])
    .map((definition) => `
      <option value="${escapeHtml(languageUrls[definition.id])}"${definition.id === language ? ' selected' : ''}>
        ${escapeHtml(definition.label)}
      </option>`).join('');
}

function renderShell({
  title,
  description = '面向技术向 Minecraft 玩家的 Carpet 扩展',
  body,
  docsMode = false,
  language = 'zh',
  languageUrls = {},
}) {
  const labels = ui[language];
  const definition = languageDefinition(language);
  const pageTitle = title === 'CarpetPlus' ? title : `${title} | CarpetPlus`;

  return `<!doctype html>
<html lang="${definition.htmlLang}" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="docs-search-index" content="${baseUrl}assets/search-index.json">
  <meta name="docs-search-language" content="${language}">
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="icon" href="${baseUrl}img/icon.png">
  <link rel="stylesheet" href="${baseUrl}assets/site.css">
  <script>
    try {
      const saved = localStorage.getItem('carpetplus-theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.dataset.theme = saved;
      }
    } catch {}
  </script>
  <script src="${baseUrl}assets/site.js" defer></script>
</head>
<body class="${docsMode ? 'docs-page' : 'home-page'}"
      data-rule-count-label="${escapeHtml(labels.ruleCount)}"
      data-command-count-label="${escapeHtml(labels.commandCount)}">
  <a class="skip-link" href="#main-content">${language === 'en' ? 'Skip to content' : '跳到正文'}</a>
  <header class="navbar">
    <div class="navbar__inner">
      <a class="brand" href="${homeUrl(language)}" aria-label="CarpetPlus">
        <img src="${baseUrl}img/icon.png" alt="" width="32" height="32">
        <span>CarpetPlus</span>
      </a>
      <a class="nav-version-link" href="${versionsUrl(language)}">${escapeHtml(labels.versions)}</a>
      <a class="nav-version-link" href="${downloadsUrl(language)}">${escapeHtml(labels.downloads)}</a>
      <div class="global-search"
           data-global-search
           data-searching="${escapeHtml(labels.searching)}"
           data-no-results="${escapeHtml(labels.noSearchResults)}"
           data-search-failed="${escapeHtml(labels.searchFailed)}">
        <label class="global-search__field">
          <span class="sr-only">${escapeHtml(labels.searchPlaceholder)}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
          <input type="search" data-global-search-input placeholder="${escapeHtml(labels.searchPlaceholder)}" autocomplete="off" aria-controls="global-search-results">
          <kbd>/</kbd>
        </label>
        <div class="global-search__results" id="global-search-results" data-global-search-results hidden></div>
      </div>
      <div class="navbar__tools">
        <label class="control-select language-picker">
          <span class="sr-only">${escapeHtml(labels.language)}</span>
          <select data-language-picker>${renderLanguageOptions(languageUrls, language)}</select>
        </label>
        <button class="icon-button" type="button" data-menu-toggle aria-expanded="false" aria-controls="docs-sidebar">
          <span class="sr-only">${escapeHtml(labels.contents)}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <button class="icon-button" type="button" data-theme-toggle data-label-to-light="${escapeHtml(labels.themeToLight)}" data-label-to-dark="${escapeHtml(labels.themeToDark)}">
          <span class="sr-only">${escapeHtml(labels.themeToLight)}</span>
          <svg class="theme-icon theme-icon--sun" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/></svg>
          <svg class="theme-icon theme-icon--moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/></svg>
        </button>
        <a class="icon-button github-button" href="${githubUrl}" target="_blank" rel="noreferrer" aria-label="GitHub">
          <svg class="github-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.2c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.78 1.19 1.78 1.19 1.04 1.77 2.72 1.26 3.38.96.1-.75.4-1.26.73-1.55-2.57-.29-5.27-1.28-5.27-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.71 5.39-5.29 5.68.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>
        </a>
      </div>
    </div>
  </header>
  <main id="main-content"${docsMode ? ' class="docs-main"' : ''}>
    ${body}
  </main>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <span>Copyright © ${currentYear} ohhapple</span>
      <nav class="site-footer__links" aria-label="Footer">
        <a href="${downloadsUrl(language)}">${escapeHtml(labels.downloads)}</a>
        <a href="https://github.com/ohhapple" target="_blank" rel="noreferrer">${escapeHtml(labels.author)}</a>
        <a href="${githubUrl}/issues" target="_blank" rel="noreferrer">${escapeHtml(labels.issues)}</a>
        <a href="${githubUrl}" target="_blank" rel="noreferrer">GitHub</a>
      </nav>
    </div>
  </footer>
</body>
</html>`;
}

async function loadMarked() {
  const expectedVersion = JSON.parse(
    fs.readFileSync(path.join(frameworkRoot, 'package.json'), 'utf8'),
  ).dependencies.marked;
  let packageJsonPath;
  let api;

  try {
    api = await import('marked');
    const require = createRequire(import.meta.url);
    packageJsonPath = require.resolve('marked/package.json');
  } catch {}

  const candidates = [
    process.env.CODEX_MARKED_PATH,
    path.resolve(path.dirname(process.execPath), '..', 'node_modules', 'marked', 'lib', 'marked.esm.js'),
    path.join(frameworkRoot, 'node_modules', 'marked', 'lib', 'marked.esm.js'),
  ].filter(Boolean);

  if (!api) {
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        api = await import(pathToFileURL(candidate).href);
        packageJsonPath = path.resolve(candidate, '..', '..', 'package.json');
        break;
      }
    }
  }

  if (!api || !packageJsonPath || !fs.existsSync(packageJsonPath)) {
    throw new Error(
      'The Markdown renderer is unavailable. Run "npm install" in the website framework, '
      + 'or launch the preview with Codex installed so its bundled Node.js can be used.',
    );
  }

  const actualVersion = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')).version;
  if (actualVersion !== expectedVersion) {
    throw new Error(
      `Markdown renderer version mismatch: expected ${expectedVersion}, found ${actualVersion}. `
      + 'Run "npm install" in the website framework to use the pinned production version.',
    );
  }

  return api;
}

function collectDocuments(versions, markedApi) {
  const { Marked, Renderer } = markedApi;

  for (const version of versions) {
    const versionDocsRoot = path.join(docsRoot, version.directory);
    if (!fs.existsSync(versionDocsRoot)) {
      throw new Error(`Missing collected documentation directory: ${versionDocsRoot}`);
    }

    const allFiles = walkFiles(versionDocsRoot);
    const markdownFiles = allFiles.filter((file) => /\.mdx?$/i.test(file));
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
        searchText: searchableText(body),
        title: documentTitle(attributes, body, languageInfo.contentPath),
        sidebarPosition: sidebarPosition(attributes),
        routePath: routePathFor(languageInfo.contentPath, attributes),
        isRulesPage: path.posix.basename(languageInfo.contentPath).toLocaleLowerCase('en') === 'rules.md',
        isCommandsPage: path.posix.basename(languageInfo.contentPath).toLocaleLowerCase('en') === 'commands.md',
      };
    });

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
    version.defaultLanguage = version.documentsByLanguage.zh
      ? 'zh'
      : Object.keys(version.documentsByLanguage)[0];
    version.documentByLanguagePath = new Map(
      Object.entries(version.documentsByLanguage).map(([language, languageDocuments]) => [
        language,
        new Map(languageDocuments.map((doc) => [doc.contentPath, doc])),
      ]),
    );
    version.allFiles = allFiles;
  }

  for (const version of versions) {
    for (const doc of version.allDocuments) {
      const headingIds = new Map();
      const marked = new Marked({ gfm: true, breaks: false, async: false });
      const renderer = new Renderer();
      renderer.heading = function renderHeading(token) {
        const innerHtml = this.parser.parseInline(token.tokens);
        return `<h${token.depth} id="${escapeHtml(token.headingId)}">${innerHtml}</h${token.depth}>`;
      };
      marked.use({
        renderer,
        walkTokens(token) {
          if (token.type === 'heading') {
            const base = slugify(token.text);
            const count = headingIds.get(base) || 0;
            headingIds.set(base, count + 1);
            token.headingId = count === 0 ? base : `${base}-${count}`;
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
              token.href = `${urlForDoc(targetDoc)}${suffix}`;
              return;
            }

            const assetTarget = doc.language === 'zh'
              ? sourceTarget
              : `${doc.language}/${sourceTarget}`;
            if (!sourceTarget.startsWith('../')
                && sourceTarget !== '..'
                && fs.existsSync(path.join(docsRoot, version.directory, assetTarget))) {
              token.href = `${baseUrl}assets/docs/${encodeURIComponent(version.directory)}/`
                + `${encodePath(assetTarget)}${suffix}`;
            }
          }
        },
      });
      doc.html = marked.parse(doc.markdown);
    }
  }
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

function availableSiteLanguages(versions) {
  return languageDefinitions.filter((definition) => (
    versions.some((version) => version.documentsByLanguage[definition.id]?.length)
  ));
}

function languageUrlsFor(versions, language, page = 'home', currentDoc = null) {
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
      const translatedVersion = versions.find((version) => (
        version.documentsByLanguage[definition.id]?.length
      ));
      urls[definition.id] = urlForVersion(translatedVersion, definition.id);
      continue;
    }

    if (page === 'versions') {
      urls[definition.id] = versionsUrl(definition.id);
    } else if (page === 'downloads') {
      urls[definition.id] = downloadsUrl(definition.id);
    } else {
      urls[definition.id] = homeUrl(definition.id);
    }
  }
  return urls;
}

function renderHome(versions, language) {
  const labels = ui[language];
  const versionCount = language === 'en'
    ? `${versions.length} Minecraft versions`
    : `${versions.length} 个 Minecraft 版本`;

  return renderShell({
    title: 'CarpetPlus',
    body: `
      <div class="home container">
        <header class="home-heading">
          <h1>CarpetPlus</h1>
          <p class="home-subtitle">${escapeHtml(labels.homeSubtitle)}</p>
        </header>
        <div class="home-actions">
          <a class="home-version-button" href="${versionsUrl(language)}">
            <span>${escapeHtml(labels.allVersions)}</span>
            <small>${escapeHtml(versionCount)} →</small>
          </a>
          <a class="home-version-button" href="${downloadsUrl(language)}">
            <span>${escapeHtml(labels.downloads)}</span>
            <small>GitHub Releases · CurseForge · Modrinth →</small>
          </a>
        </div>
      </div>`,
    language,
    languageUrls: languageUrlsFor(versions, language),
  });
}

function renderDownloadsPage(versions, language) {
  const labels = ui[language];
  const items = [
    {
      label: 'GitHub Releases',
      url: `${githubUrl}/releases`,
      source: 'GitHub',
    },
    {
      label: 'CurseForge',
      url: 'https://www.curseforge.com/minecraft/mc-mods/carpetplus',
      source: 'CurseForge',
    },
    {
      label: 'Modrinth',
      url: 'https://modrinth.com/mod/carpetplus-ohhapple',
      source: 'Modrinth',
    },
  ].map((item) => `
    <a class="version-row" href="${item.url}" target="_blank" rel="noreferrer">
      <strong>${escapeHtml(item.label)}</strong>
      <span class="version-row__status">${escapeHtml(item.source)} ↗</span>
    </a>`).join('');

  return renderShell({
    title: labels.downloads,
    body: `
      <div class="versions-page container">
        <h1>${escapeHtml(labels.downloads)}</h1>
        <div class="version-list">${items}</div>
      </div>`,
    language,
    languageUrls: languageUrlsFor(versions, language, 'downloads'),
  });
}

function renderVersionsPage(versions, language) {
  const labels = ui[language];
  const items = versions.map((version, index) => {
    const hasLanguage = Boolean(version.documentsByLanguage[language]?.length);
    const targetLanguage = hasLanguage ? language : version.defaultLanguage;
    const targetUrl = urlForVersion(version, targetLanguage);
    const status = index === 0 ? labels.latest : labels.previousVersion;
    const searchText = `${version.id} ${version.label}`.toLocaleLowerCase('zh-CN');
    return `
      <a class="version-row${hasLanguage ? '' : ' is-unavailable'}"
         href="${targetUrl}"
         data-version-search="${escapeHtml(searchText)}">
        <span>
          <strong>${escapeHtml(version.label)}</strong>
          ${hasLanguage ? '' : `<small>${escapeHtml(labels.noDocsForLanguage)}</small>`}
        </span>
        <span class="version-row__status">${escapeHtml(status)}</span>
      </a>`;
  }).join('');

  return renderShell({
    title: labels.versions,
    body: `
      <div class="versions-page container">
        <header class="versions-heading">
          <h1>${escapeHtml(labels.allVersions)}</h1>
          <div class="page-search"> 
            <label class="page-search__field">
              <span class="sr-only">${escapeHtml(labels.versionSearchPlaceholder)}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
              <input type="search" data-version-search-input placeholder="${escapeHtml(labels.versionSearchPlaceholder)}" autocomplete="off">
            </label>
            <span class="page-search__count" data-version-search-count>${versions.length} ${language === 'en' ? 'versions' : '个版本'}</span>
            <button class="page-search__clear" type="button" data-version-search-clear hidden>${escapeHtml(labels.clear)}</button>
          </div>
        </header>
        <p class="page-search__empty" data-version-search-empty hidden>${escapeHtml(labels.noVersionResults)}</p>
        <div class="version-list">${items}</div>
      </div>`,
    language,
    languageUrls: languageUrlsFor(versions, language, 'versions'),
  });
}

function renderRedirect(target, title, language = 'zh') {
  const definition = languageDefinition(language);
  const opening = language === 'en' ? 'Opening' : '正在打开';
  return `<!doctype html>
<html lang="${definition.htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0;url=${escapeHtml(target)}">
  <title>${escapeHtml(title)} | CarpetPlus</title>
</head>
<body>
  <p>${opening} <a href="${escapeHtml(target)}">${escapeHtml(title)}</a>…</p>
  <script>location.replace(${JSON.stringify(target)});</script>
</body>
</html>`;
}

function renderDocument(doc, versions) {
  const labels = ui[doc.language];
  const searchMode = doc.isRulesPage ? 'rules' : (doc.isCommandsPage ? 'commands' : '');
  const searchPlaceholder = searchMode === 'rules'
    ? labels.ruleSearchPlaceholder
    : labels.commandSearchPlaceholder;
  const searchEmpty = searchMode === 'rules'
    ? labels.noRuleResults
    : labels.noCommandResults;
  const body = `
    <div class="docs-layout container">
      ${renderSidebar({ ...doc.version, allVersions: versions }, doc, labels)}
      <article class="doc-article"${searchMode ? ` data-page-search="${searchMode}"` : ''}>
        ${searchMode ? `
          <div class="page-search">
            <label class="page-search__field">
              <span class="sr-only">${escapeHtml(searchPlaceholder)}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
              <input type="search" data-page-search-input placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off">
            </label>
            <span class="page-search__count" data-page-search-count></span>
            <button class="page-search__clear" type="button" data-page-search-clear hidden>${escapeHtml(labels.clear)}</button>
          </div>
          <p class="page-search__empty" data-page-search-empty hidden>${escapeHtml(searchEmpty)}</p>` : ''}
        <div class="doc-content" data-doc-content>${doc.html}</div>
        ${renderPagination({ ...doc, version: { ...doc.version, allVersions: versions } }, labels)}
      </article>
      <div class="sidebar-backdrop" data-sidebar-backdrop hidden></div>
    </div>`;

  return renderShell({
    title: doc.title,
    description: `${doc.version.label} · ${doc.title} · CarpetPlus`,
    body,
    docsMode: true,
    language: doc.language,
    languageUrls: languageUrlsFor(versions, doc.language, 'docs', doc),
  });
}

function renderNotFound(versions, language = 'zh') {
  const labels = ui[language];
  const latest = versions[0];
  const target = urlForVersion(latest, language);
  return `<!doctype html>
<html lang="${languageDefinition(language).htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(labels.notFound)} | CarpetPlus</title>
  <link rel="stylesheet" href="${baseUrl}assets/site.css">
</head>
<body>
  <main class="not-found">
    <p class="not-found__code">404</p>
    <h1>${escapeHtml(labels.notFound)}</h1>
    <p>${escapeHtml(labels.notFoundBody)}</p>
    <a class="not-found__link" href="${target}">${escapeHtml(labels.latestDocs)}</a>
  </main>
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

  const markedApi = await loadMarked();
  collectDocuments(versions, markedApi);

  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(distRoot, { recursive: true });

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
      const target = outputFileForDoc(doc);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, renderDocument(doc, versions));
    }
  }

  for (const definition of availableSiteLanguages(versions)) {
    const prefix = languagePrefix(definition.id);
    const latest = versions.find((version) => version.documentsByLanguage[definition.id]?.length);
    const latestUrl = urlForVersion(latest, definition.id);
    writeFile(path.join(prefix, 'index.html'), renderHome(versions, definition.id));
    writeFile(
      path.join(prefix, 'versions', 'index.html'),
      renderVersionsPage(versions, definition.id),
    );
    writeFile(
      path.join(prefix, 'downloads', 'index.html'),
      renderDownloadsPage(versions, definition.id),
    );
    writeFile(
      path.join(prefix, 'docs', 'index.html'),
      renderRedirect(latestUrl, `${latest.label} ${ui[definition.id].docs}`, definition.id),
    );
  }
  writeFile(
    path.join('assets', 'search-index.json'),
    `${JSON.stringify(versions.flatMap((version) => version.allDocuments.map((doc) => ({
      version: version.id,
      label: version.label,
      language: doc.language,
      title: doc.title,
      url: urlForDoc(doc),
      text: doc.searchText,
    }))), null, 2)}\n`,
  );
  writeFile('404.html', renderNotFound(versions, 'zh'));
  if (versions.some((version) => version.documentsByLanguage.en?.length)) {
    writeFile(path.join('en', '404.html'), renderNotFound(versions, 'en'));
  }
  writeFile('.nojekyll', '');

  const pageCount = versions.reduce((total, version) => total + version.allDocuments.length, 0);
  console.log(`Built ${pageCount} documentation page(s) across ${versions.length} version(s).`);
  console.log(`Base URL: ${baseUrl}`);
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
