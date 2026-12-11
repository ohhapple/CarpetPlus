const root = document.documentElement;
const themeButton = document.querySelector('[data-theme-toggle]');
const menuButton = document.querySelector('[data-menu-toggle]');
const sidebarBackdrop = document.querySelector('[data-sidebar-backdrop]');
const languagePicker = document.querySelector('[data-language-picker]');

function normalize(value) {
  return String(value || '').toLocaleLowerCase();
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
    localStorage.setItem('documentation-theme', nextTheme);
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

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMenu(false);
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
  const outlineLinks = [...document.querySelectorAll('[data-outline-target]')];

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

    for (const link of outlineLinks) {
      const target = document.getElementById(link.dataset.outlineTarget);
      link.hidden = !target || Boolean(target.closest('[hidden]'));
    }
    const outline = document.querySelector('[data-page-outline]');
    if (outline) {
      const outlineItems = [...outline.querySelectorAll('.page-outline__item')].reverse();
      for (const item of outlineItems) {
        const link = item.querySelector(':scope > .page-outline__link');
        const childItems = [
          ...item.querySelectorAll(':scope > .page-outline__list > .page-outline__item'),
        ];
        const hasVisibleChild = childItems.some((child) => !child.hidden);
        item.hidden = link?.hidden !== false && !hasVisibleChild;
      }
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

function setupPageOutline() {
  const outline = document.querySelector('[data-page-outline]');
  const links = [...document.querySelectorAll('[data-outline-target]')];
  if (!outline || links.length === 0) {
    return;
  }

  const targets = links
    .map((link) => ({
      link,
      target: document.getElementById(link.dataset.outlineTarget),
    }))
    .filter((item) => item.target);
  let frame;
  let selectedLink;
  let highlightedElement;
  let highlightTimer;

  function setActive(activeLink) {
    for (const item of targets) {
      item.link.classList.toggle('is-active', item.link === activeLink);
    }
  }

  function updateActiveOutline() {
    frame = undefined;
    if (selectedLink && !selectedLink.hidden) {
      setActive(selectedLink);
      return;
    }
    const navbar = document.querySelector('.navbar');
    const threshold = (navbar?.getBoundingClientRect().bottom || 0) + 36;
    const visibleTargets = targets.filter((item) => !item.link.hidden);
    let active = visibleTargets[0];
    for (const item of visibleTargets) {
      if (item.target.getBoundingClientRect().top <= threshold) {
        active = item;
      } else {
        break;
      }
    }
    setActive(active);
  }

  function scheduleUpdate() {
    if (frame === undefined) {
      frame = window.requestAnimationFrame(updateActiveOutline);
    }
  }

  function clearContentHighlight() {
    if (highlightedElement?.classList.contains('outline-target-label')) {
      const parent = highlightedElement.parentNode;
      while (highlightedElement.firstChild) {
        parent.insertBefore(highlightedElement.firstChild, highlightedElement);
      }
      highlightedElement.remove();
    }
    highlightedElement = undefined;
    window.clearTimeout(highlightTimer);
  }

  for (const link of links) {
    link.addEventListener('click', (event) => {
      const target = document.getElementById(link.dataset.outlineTarget);
      if (!target) {
        return;
      }
      event.preventDefault();
      selectedLink = link;
      setActive(link);
      history.replaceState(null, '', link.hash);
      const navbar = document.querySelector('.navbar');
      const navbarBottom = navbar?.getBoundingClientRect().bottom || 0;
      const targetRect = target.getBoundingClientRect();
      const visibleHeight = window.innerHeight - navbarBottom;
      const targetTop = window.scrollY
        + targetRect.top
        - navbarBottom
        - (visibleHeight - targetRect.height) / 2;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      window.scrollTo({
        top: Math.min(maxScroll, Math.max(0, targetTop)),
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });

      clearContentHighlight();
      highlightedElement = document.createElement('span');
      highlightedElement.className = 'outline-target-label';
      while (target.firstChild) {
        highlightedElement.append(target.firstChild);
      }
      target.append(highlightedElement);
      highlightTimer = window.setTimeout(clearContentHighlight, 1800);
    });
  }

  const clearClickSelection = () => {
    selectedLink = undefined;
    clearContentHighlight();
    scheduleUpdate();
  };
  window.addEventListener('wheel', clearClickSelection, { passive: true });
  window.addEventListener('touchstart', clearClickSelection, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (!outline.contains(event.target)) {
      clearClickSelection();
    }
  }, true);
  document.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) {
      clearClickSelection();
    }
  });

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  updateActiveOutline();
}

updateThemeLabel();
setupDocumentSearch();
setupVersionSearch();
setupPageOutline();
