const root = document.documentElement;
const themeButton = document.querySelector('[data-theme-toggle]');
const menuButton = document.querySelector('[data-menu-toggle]');
const sidebarBackdrop = document.querySelector('[data-sidebar-backdrop]');
const languagePicker = document.querySelector('[data-language-picker]');

function normalize(value) {
  return String(value || '').toLocaleLowerCase('zh-CN');
}

function updateThemeLabel() {
  if (!themeButton) {
    return;
  }
  const label = root.dataset.theme === 'dark'
    ? themeButton.dataset.labelToLight
    : themeButton.dataset.labelToDark;
  themeButton.setAttribute('aria-label', label);
  themeButton.querySelector('.sr-only').textContent = label;
}

function setMenu(open) {
  if (!menuButton) {
    return;
  }
  document.body.classList.toggle('is-menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  if (sidebarBackdrop) {
    sidebarBackdrop.hidden = !open;
  }
}

themeButton?.addEventListener('click', () => {
  const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = nextTheme;
  try {
    localStorage.setItem('carpetplus-theme', nextTheme);
  } catch {}
  updateThemeLabel();
});

menuButton?.addEventListener('click', () => {
  setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
});

sidebarBackdrop?.addEventListener('click', () => setMenu(false));
document.querySelectorAll('.sidebar-link').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});

languagePicker?.addEventListener('change', () => {
  if (languagePicker.value) {
    window.location.assign(languagePicker.value);
  }
});

const globalSearch = document.querySelector('[data-global-search]');
const globalSearchInput = document.querySelector('[data-global-search-input]');
const globalSearchResults = document.querySelector('[data-global-search-results]');
const searchIndexUrl = document.querySelector('meta[name="docs-search-index"]')?.content;
const searchLanguage = document.querySelector('meta[name="docs-search-language"]')?.content || 'zh';
let searchEntriesPromise;

function loadSearchEntries() {
  if (!searchEntriesPromise) {
    searchEntriesPromise = fetch(searchIndexUrl)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Search index returned ${response.status}`);
        }
        return response.json();
      })
      .catch((error) => {
        searchEntriesPromise = undefined;
        throw error;
      });
  }
  return searchEntriesPromise;
}

function closeGlobalSearch() {
  if (globalSearchResults) {
    globalSearchResults.hidden = true;
    globalSearchResults.replaceChildren();
  }
  globalSearchInput?.setAttribute('aria-expanded', 'false');
}

function resultSnippet(entry, tokens) {
  const text = entry.text || '';
  const lowerText = normalize(text);
  let matchIndex = -1;
  for (const token of tokens) {
    const index = lowerText.indexOf(token);
    if (index >= 0 && (matchIndex < 0 || index < matchIndex)) {
      matchIndex = index;
    }
  }
  if (matchIndex < 0) {
    return text.slice(0, 100);
  }
  const start = Math.max(0, matchIndex - 34);
  const end = Math.min(text.length, matchIndex + 82);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

function searchScore(entry, query, tokens) {
  const title = normalize(entry.title);
  const searchable = normalize(`${entry.label} ${entry.title} ${entry.text}`);
  if (!tokens.every((token) => searchable.includes(token))) {
    return -1;
  }
  let score = title.includes(query) ? 30 : 0;
  for (const token of tokens) {
    score += title.includes(token) ? 8 : 0;
    score += Math.min(5, searchable.split(token).length - 1);
  }
  return score;
}

function appendSearchState(message) {
  const state = document.createElement('p');
  state.className = 'global-search__state';
  state.textContent = message;
  globalSearchResults.append(state);
}

async function updateGlobalSearch() {
  const query = globalSearchInput.value.trim();
  if (!query) {
    closeGlobalSearch();
    return;
  }

  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  globalSearchResults.hidden = false;
  globalSearchInput.setAttribute('aria-expanded', 'true');
  globalSearchResults.replaceChildren();
  appendSearchState(globalSearch.dataset.searching);

  try {
    const entries = await loadSearchEntries();
    const matches = entries
      .filter((entry) => entry.language === searchLanguage)
      .map((entry) => ({ entry, score: searchScore(entry, normalize(query), tokens) }))
      .filter((item) => item.score >= 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 8);

    globalSearchResults.replaceChildren();
    if (matches.length === 0) {
      appendSearchState(globalSearch.dataset.noResults);
      return;
    }

    for (const { entry } of matches) {
      const link = document.createElement('a');
      link.className = 'search-result';
      link.href = entry.url;

      const heading = document.createElement('span');
      heading.className = 'search-result__heading';
      const title = document.createElement('strong');
      title.textContent = entry.title;
      const version = document.createElement('span');
      version.textContent = entry.label;
      heading.append(title, version);

      const snippet = document.createElement('span');
      snippet.className = 'search-result__snippet';
      snippet.textContent = resultSnippet(entry, tokens);
      link.append(heading, snippet);
      globalSearchResults.append(link);
    }
  } catch {
    globalSearchResults.replaceChildren();
    appendSearchState(globalSearch.dataset.searchFailed);
  }
}

globalSearchInput?.addEventListener('input', updateGlobalSearch);
globalSearchInput?.addEventListener('focus', () => {
  if (globalSearchInput.value.trim()) {
    updateGlobalSearch();
  }
});
globalSearchInput?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    const firstResult = globalSearchResults?.querySelector('.search-result');
    if (firstResult) {
      event.preventDefault();
      firstResult.click();
    }
  }
  if (event.key === 'Escape') {
    closeGlobalSearch();
    globalSearchInput.blur();
  }
});

document.addEventListener('click', (event) => {
  if (globalSearch && !globalSearch.contains(event.target)) {
    closeGlobalSearch();
  }
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const isEditing = target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target?.isContentEditable;
  if (event.key === '/' && !isEditing) {
    event.preventDefault();
    globalSearchInput?.focus();
  }
  if (event.key === 'Escape') {
    setMenu(false);
    closeGlobalSearch();
  }
});

function setupDocumentSearch() {
  const article = document.querySelector('[data-page-search]');
  const mode = article?.dataset.pageSearch;
  const searchInput = article?.querySelector('[data-page-search-input]');
  const count = article?.querySelector('[data-page-search-count]');
  const clearButton = article?.querySelector('[data-page-search-clear]');
  const empty = article?.querySelector('[data-page-search-empty]');
  const content = article?.querySelector('[data-doc-content]');
  if (!article || !mode || !searchInput || !content) {
    return;
  }

  const fragment = document.createDocumentFragment();
  let currentGroup = null;
  let currentEntry = null;

  for (const child of [...content.children]) {
    if (mode === 'rules' && child.tagName === 'H2') {
      currentGroup = document.createElement('section');
      currentGroup.className = 'rule-group';
      currentGroup.append(child);
      fragment.append(currentGroup);
      currentEntry = null;
    } else if (mode === 'rules' && child.tagName === 'H3') {
      if (!currentGroup) {
        currentGroup = document.createElement('section');
        currentGroup.className = 'rule-group';
        fragment.append(currentGroup);
      }
      currentEntry = document.createElement('section');
      currentEntry.className = 'rule-entry';
      currentEntry.append(child);
      currentGroup.append(currentEntry);
    } else if (mode === 'commands' && child.tagName === 'H2') {
      currentEntry = document.createElement('section');
      currentEntry.className = 'command-entry';
      currentEntry.append(child);
      fragment.append(currentEntry);
    } else if (currentEntry) {
      currentEntry.append(child);
    } else if (currentGroup) {
      currentGroup.append(child);
    } else {
      fragment.append(child);
    }
  }
  content.replaceChildren(fragment);

  const entrySelector = mode === 'rules' ? '.rule-entry' : '.command-entry';
  const entries = [...content.querySelectorAll(entrySelector)];
  const groups = [...content.querySelectorAll('.rule-group')];
  const countLabel = mode === 'rules'
    ? document.body.dataset.ruleCountLabel
    : document.body.dataset.commandCountLabel;

  function updateSearch() {
    const query = searchInput.value.trim();
    const tokens = normalize(query).split(/\s+/).filter(Boolean);
    let visibleCount = 0;

    for (const entry of entries) {
      const searchable = normalize(entry.textContent);
      const visible = tokens.every((token) => searchable.includes(token));
      entry.hidden = !visible;
      if (visible) {
        visibleCount += 1;
      }
    }

    for (const group of groups) {
      const groupEntries = [...group.querySelectorAll('.rule-entry')];
      group.hidden = groupEntries.length > 0 && groupEntries.every((entry) => entry.hidden);
    }

    if (count) {
      count.textContent = query
        ? `${visibleCount} / ${entries.length}`
        : `${entries.length} ${countLabel || ''}`.trim();
    }
    if (clearButton) {
      clearButton.hidden = !query;
    }
    if (empty) {
      empty.hidden = !query || visibleCount > 0;
    }
  }

  searchInput.addEventListener('input', updateSearch);
  clearButton?.addEventListener('click', () => {
    searchInput.value = '';
    updateSearch();
    searchInput.focus();
  });
  updateSearch();
}

function setupVersionSearch() {
  const searchInput = document.querySelector('[data-version-search-input]');
  const count = document.querySelector('[data-version-search-count]');
  const clearButton = document.querySelector('[data-version-search-clear]');
  const empty = document.querySelector('[data-version-search-empty]');
  const entries = [...document.querySelectorAll('[data-version-search]')];
  if (!searchInput || entries.length === 0) {
    return;
  }

  const defaultCount = count?.textContent || '';

  function updateVersionSearch() {
    const query = searchInput.value.trim();
    const tokens = normalize(query).split(/\s+/).filter(Boolean);
    let visibleCount = 0;
    for (const entry of entries) {
      const searchable = normalize(entry.dataset.versionSearch || entry.textContent);
      const visible = tokens.every((token) => searchable.includes(token));
      entry.hidden = !visible;
      if (visible) {
        visibleCount += 1;
      }
    }

    if (count) {
      count.textContent = query ? `${visibleCount} / ${entries.length}` : defaultCount;
    }
    if (clearButton) {
      clearButton.hidden = !query;
    }
    if (empty) {
      empty.hidden = !query || visibleCount > 0;
    }
  }

  searchInput.addEventListener('input', updateVersionSearch);
  clearButton?.addEventListener('click', () => {
    searchInput.value = '';
    updateVersionSearch();
    searchInput.focus();
  });
  updateVersionSearch();
}

updateThemeLabel();
setupDocumentSearch();
setupVersionSearch();
