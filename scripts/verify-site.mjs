import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLanguages } from './build-site.mjs';

const frameworkRoot = process.cwd();
const distRoot = path.join(frameworkRoot, 'dist');
const contentRoot = path.join(frameworkRoot, 'content');
const siteCacheRoot = path.resolve(
  frameworkRoot,
  process.env.SITE_CACHE_ROOT || 'build/site-cache',
);
const pendingCacheRoot = `${siteCacheRoot}-pending`;

function normalizeBaseUrl(value) {
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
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
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source.replace(/^\uFEFF/, ''));
  if (!match) {
    return {};
  }
  const attributes = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (entry) {
      attributes[entry[1]] = entry[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return attributes;
}

function contentPageDefinitions(language) {
  return walkFiles(contentRoot)
    .filter((relativePath) => relativePath.endsWith('.md'))
    .map((relativePath) => {
      const attributes = parseFrontMatter(
        fs.readFileSync(path.join(contentRoot, relativePath), 'utf8'),
      );
      return { relativePath, attributes };
    })
    .filter((file) => (
      file.attributes.kind !== 'header'
      && file.attributes.language === language
    ))
    .map((file) => {
      const id = path.posix.basename(file.relativePath, '.md');
      const attributes = file.attributes;
      const route = attributes.path ?? attributes.slug
        ?? (id === 'home' ? '' : id);
      return { id, route };
    });
}

if (!fs.existsSync(distRoot)) {
  throw new Error('dist is missing. Run "npm run build" first.');
}

const languageState = await loadLanguages(frameworkRoot);
const { definitions, defaultLanguage, headers } = languageState;
const header = headers[defaultLanguage];
const baseUrl = normalizeBaseUrl(
  process.env.DOCS_BASE_URL || header.baseUrl || '/',
);
const files = walkFiles(distRoot);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
const errors = [];

const builtSiteJs = path.join(distRoot, 'assets', 'site.js');
if (fs.existsSync(builtSiteJs)) {
  try {
    execFileSync(process.execPath, ['--check', builtSiteJs], { stdio: 'pipe' });
  } catch (error) {
    const details = error.stderr?.toString().trim() || error.message;
    errors.push(`Generated site.js has invalid syntax: ${details}`);
  }
}

const localeIds = new Set(definitions.map((definition) => definition.id));
const activeDefinitions = definitions;

const requiredFiles = new Set([
  'assets/site.css',
  'assets/site.js',
  'img/icon.png',
  '.nojekyll',
]);
const defaultPages = contentPageDefinitions(defaultLanguage);
for (const definition of activeDefinitions) {
  const prefix = definition.id === defaultLanguage ? '' : `${definition.id}/`;
  const pagesById = new Map(
    (definition.inheritPages ? defaultPages : []).map((page) => [page.id, page]),
  );
  for (const page of contentPageDefinitions(definition.id)) {
    pagesById.set(page.id, page);
  }
  const pagePaths = [...pagesById.values()]
    .map((page) => path.posix.join(page.route, 'index.html'));
  for (const relativePath of [
    'index.html',
    'docs/index.html',
    '404.html',
    ...pagePaths,
  ]) {
    requiredFiles.add(path.posix.join(prefix, relativePath));
  }
}

for (const required of requiredFiles) {
  if (!fs.existsSync(path.join(distRoot, required))) {
    errors.push(`Missing required deployment file: ${required}`);
  }
}

const forbiddenDeploymentFile = /(?:^|\/)(?:node_modules|docs-branches|dist)(?:\/|$)|(?:^|\/)(?:package\.json|package-lock\.json|README\.md|AGENTS\.md|versions\.generated\.json)$|\.(?:mjs|toml|properties)$/i;
for (const file of files) {
  if (forbiddenDeploymentFile.test(file)) {
    errors.push(`Local or source-only file leaked into dist: ${file}`);
  }
}

const localOnlyMarkers = [
  '127.0.0.1',
  'localhost',
  'process.execPath',
];

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(distRoot, file), 'utf8');

  for (const marker of localOnlyMarkers) {
    if (html.includes(marker)) {
      errors.push(`Local-only marker "${marker}" found in ${file}`);
    }
  }

  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const rawUrl = match[1];
    const pathname = rawUrl.split(/[?#]/, 1)[0];
    if (!pathname || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(pathname)) {
      continue;
    }
    if (!pathname.startsWith(baseUrl)) {
      errors.push(`URL outside base path in ${file}: ${rawUrl}`);
      continue;
    }

    let relativeTarget;
    try {
      relativeTarget = decodeURIComponent(pathname.slice(baseUrl.length));
    } catch {
      errors.push(`Invalid encoded URL in ${file}: ${rawUrl}`);
      continue;
    }

    let target = path.resolve(distRoot, relativeTarget);
    if (!target.startsWith(`${distRoot}${path.sep}`) && target !== distRoot) {
      errors.push(`URL escapes dist in ${file}: ${rawUrl}`);
      continue;
    }
    if (pathname.endsWith('/')
        || (fs.existsSync(target) && fs.statSync(target).isDirectory())) {
      target = path.join(target, 'index.html');
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      errors.push(`Broken local link in ${file}: ${rawUrl}`);
    }
  }
}

const documentGroups = new Map();
for (const file of htmlFiles) {
  const segments = file.split('/');
  let offset = 0;
  let language = defaultLanguage;
  if (localeIds.has(segments[0]) && segments[1] === 'docs') {
    language = segments[0];
    offset = 1;
  }
  if (segments[offset] !== 'docs' || file === 'docs/index.html') {
    continue;
  }
  const versionDirectory = segments[offset + 1];
  if (!versionDirectory || versionDirectory.endsWith('.html')) {
    continue;
  }

  const key = `${language}/${versionDirectory}`;
  const group = documentGroups.get(key) || [];
  group.push(file);
  documentGroups.set(key, group);

  const html = fs.readFileSync(path.join(distRoot, file), 'utf8');
  if (!html.includes('class="doc-article"') || !html.includes('data-doc-content')) {
    errors.push(`Document article is incomplete: ${file}`);
  }
}

if (documentGroups.size === 0) {
  errors.push('No documentation pages were generated.');
}
for (const [group, groupFiles] of documentGroups) {
  if (groupFiles.length < 2) {
    continue;
  }
  for (const file of groupFiles) {
    const html = fs.readFileSync(path.join(distRoot, file), 'utf8');
    if (!html.includes('class="pagination"')) {
      errors.push(`Pagination missing from ${file} in ${group}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Website verification failed:');
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

if (fs.existsSync(pendingCacheRoot)) {
  fs.rmSync(siteCacheRoot, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(siteCacheRoot), { recursive: true });
  fs.renameSync(pendingCacheRoot, siteCacheRoot);
}

console.log(`Verified ${htmlFiles.length} HTML files and ${files.length} deployment files.`);
console.log(`Base URL: ${baseUrl}`);
