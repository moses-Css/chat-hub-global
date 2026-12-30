if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
}

const copyButtons = document.querySelectorAll('[data-copy-target]');
for (const btn of copyButtons) {
  btn.addEventListener('click', async () => {
    const targetId = btn.getAttribute('data-copy-target');
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (!targetEl) {
      return;
    }
    const text = targetEl.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      btn.classList.add('is-copied');
      const prevLabel = btn.getAttribute('aria-label') || 'Copy install commands';
      btn.setAttribute('aria-label', 'Copied');
      setTimeout(() => {
        btn.classList.remove('is-copied');
        btn.setAttribute('aria-label', prevLabel);
      }, 1800);
    } catch {
      btn.setAttribute('aria-label', 'Copy failed');
    }
  });
}

const releaseList = document.getElementById('release_list');
const btnToggleAll = document.getElementById('btn_toggle_all');
const filterTabs = Array.from(document.querySelectorAll('#filter_tabs_bar .filter-tab'));
const searchInput = document.getElementById('changelog_search_input');
const emptySearchState = document.getElementById('empty_search_state');
const tocLinks = Array.from(document.querySelectorAll('#toc_list .toc-link'));

let activeScope = 'all';
let searchQuery = '';

function getVisibleDetailsElements() {
  return Array.from(document.querySelectorAll('.release-entry:not(.is-filtered-out) .change-group:not(.is-hidden-group)'));
}

function syncToggleAllButtonState() {
  if (!btnToggleAll) {
    return;
  }
  const items = getVisibleDetailsElements();
  const allOpen = items.length > 0 && items.every((item) => item.open);
  btnToggleAll.setAttribute('aria-expanded', String(allOpen));
}

function applyChangelogFilters() {
  if (!releaseList) {
    return;
  }
  const query = searchQuery.trim().toLowerCase();
  const entries = Array.from(releaseList.querySelectorAll('.release-entry'));
  let visibleEntries = 0;

  for (const entry of entries) {
    const headline = entry.querySelector('.release-headline')?.textContent.toLowerCase() || '';
    const summary = entry.querySelector('.release-summary')?.textContent.toLowerCase() || '';
    const version = entry.querySelector('.release-version-link')?.textContent.toLowerCase() || '';
    const headerMatchesQuery = !query || headline.includes(query) || summary.includes(query) || version.includes(query);

    const groups = Array.from(entry.querySelectorAll('.change-group'));
    let visibleGroups = 0;

    for (const group of groups) {
      const items = Array.from(group.querySelectorAll('.change-item'));
      let visibleItems = 0;

      for (const item of items) {
        const itemScope = item.getAttribute('data-scope') || '';
        const scopeMatch = activeScope === 'all' || itemScope === activeScope;
        const itemText = item.textContent.toLowerCase();
        const queryMatch = !query || headerMatchesQuery || itemText.includes(query);
        const showItem = scopeMatch && queryMatch;
        item.classList.toggle('is-hidden-item', !showItem);
        if (showItem) {
          visibleItems += 1;
        }
      }

      const showGroup = visibleItems > 0;
      group.classList.toggle('is-hidden-group', !showGroup);
      const countEl = group.querySelector('.change-count');
      if (countEl) {
        countEl.textContent = `(${visibleItems})`;
      }
      if (showGroup) {
        visibleGroups += 1;
        if (query && !headerMatchesQuery) {
          group.open = true;
        }
      }
    }

    const entryScopeList = (entry.getAttribute('data-scopes') || '').split(/\s+/);
    const entryScopeMatch = activeScope === 'all' || entryScopeList.includes(activeScope);
    const showEntry = entryScopeMatch && (visibleGroups > 0 || (activeScope === 'all' && headerMatchesQuery));
    entry.classList.toggle('is-filtered-out', !showEntry);

    const tocLink = tocLinks.find((link) => link.getAttribute('href') === `#${entry.id}`);
    if (tocLink && tocLink.parentElement) {
      tocLink.parentElement.hidden = !showEntry;
    }

    if (showEntry) {
      visibleEntries += 1;
    }
  }

  if (emptySearchState) {
    emptySearchState.classList.toggle('is-visible', visibleEntries === 0);
  }
  syncToggleAllButtonState();
}

if (btnToggleAll && releaseList) {
  btnToggleAll.addEventListener('click', () => {
    const shouldOpen = btnToggleAll.getAttribute('aria-expanded') !== 'true';
    for (const details of getVisibleDetailsElements()) {
      details.open = shouldOpen;
    }
    syncToggleAllButtonState();
  });

  releaseList.addEventListener(
    'toggle',
    (event) => {
      if (event.target && event.target.matches('.change-group')) {
        syncToggleAllButtonState();
      }
    },
    { capture: true }
  );
}

for (const tab of filterTabs) {
  tab.addEventListener('click', () => {
    const nextScope = tab.getAttribute('data-scope') || 'all';
    if (nextScope === activeScope) {
      return;
    }
    activeScope = nextScope;
    for (const item of filterTabs) {
      item.setAttribute('aria-pressed', String(item === tab));
    }
    applyChangelogFilters();
  });
}

if (searchInput) {
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value || '';
    applyChangelogFilters();
  });

  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });
}

if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
  const entriesById = new Map();
  for (const link of tocLinks) {
    const hash = link.getAttribute('href') || '';
    if (hash.startsWith('#')) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        entriesById.set(el.id, link);
      }
    }
  }

  const setActiveToc = (activeId) => {
    for (const link of tocLinks) {
      const match = link.getAttribute('href') === `#${activeId}`;
      if (match) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && !entry.target.classList.contains('is-filtered-out')) {
          setActiveToc(entry.target.id);
          break;
        }
      }
    },
    {
      rootMargin: '-96px 0px -65% 0px',
      threshold: 0
    }
  );

  for (const id of entriesById.keys()) {
    const el = document.getElementById(id);
    if (el) {
      observer.observe(el);
    }
  }
}

syncToggleAllButtonState();
