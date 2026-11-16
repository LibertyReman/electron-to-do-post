const $postArea = document.querySelector('.js-post-area');
const $highlightLayer = document.querySelector('.js-highlight-layer');
const searchContainer = document.getElementById('search-container');
const searchBar = document.getElementById('search-bar');
const searchClose = document.getElementById('search-close');
const searchNext = document.getElementById('search-next');
const searchStatus = document.getElementById('search-status');

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let lastSearchIndex = -1;
let lastQuery = '';
let searchMatchIndexes = [];

let currentMatchPos = -1;

function updateSearchStatus() {
  if (!searchStatus) return;

  const query = searchBar ? searchBar.value.trim() : '';
  if (!query || searchMatchIndexes.length === 0) {
    searchStatus.textContent = '0件';
    return;
  }

  const total = searchMatchIndexes.length;
  const pos = currentMatchPos >= 0 ? currentMatchPos : Math.max(0, searchMatchIndexes.indexOf(lastSearchIndex));
  searchStatus.textContent = `${pos + 1}/${total}件`;
}

function getSearchIndexes(query) {
  const text = $postArea.value;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const indexes = [];
  let index = lowerText.indexOf(lowerQuery);

  while (index !== -1) {
    indexes.push(index);
    index = lowerText.indexOf(lowerQuery, index + 1);
  }

  return indexes;
}

function renderSearchHighlight() {
  if (!$postArea || !$highlightLayer) return;

  const text = $postArea.value;
  const query = searchBar ? searchBar.value.trim() : '';

  if (!query) {
    searchMatchIndexes = [];
    currentMatchPos = -1;
    lastSearchIndex = -1;
    $highlightLayer.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
    updateSearchStatus();
    return;
  }

  searchMatchIndexes = getSearchIndexes(query);
  if (searchMatchIndexes.length === 0) {
    currentMatchPos = -1;
    lastSearchIndex = -1;
    $highlightLayer.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
    updateSearchStatus();
    return;
  }

  if (currentMatchPos >= searchMatchIndexes.length) {
    currentMatchPos = 0;
  }
  const activeIndex = currentMatchPos >= 0 ? searchMatchIndexes[currentMatchPos] : lastSearchIndex;

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  let result = '';
  let cursor = 0;

  while (cursor < text.length) {
    const matchIndex = lowerText.indexOf(lowerQuery, cursor);
    if (matchIndex === -1) {
      result += escapeHtml(text.slice(cursor)).replace(/\n/g, '<br>');
      break;
    }

    const markTag = matchIndex === activeIndex ? '<mark class="is-current">' : '<mark>';
    result += escapeHtml(text.slice(cursor, matchIndex)).replace(/\n/g, '<br>');
    result += markTag + escapeHtml(text.slice(matchIndex, matchIndex + query.length)) + '</mark>';
    cursor = matchIndex + query.length;
  }

  $highlightLayer.innerHTML = result.replace(/\n/g, '<br>');
  updateSearchStatus();
}

function syncHighlightScroll() {
  if (!$postArea || !$highlightLayer) return;

  $highlightLayer.scrollTop = $postArea.scrollTop;
  $highlightLayer.scrollLeft = $postArea.scrollLeft;
}

function showSearchBar() {
  if (!searchContainer || !searchBar) return;

  searchContainer.style.display = 'block';
  setTimeout(() => {
    searchBar.focus();
    searchBar.select();
  }, 0);
}

function hideSearchBar() {
  if (!searchContainer || !searchBar) return;

  searchContainer.style.display = 'none';
  searchBar.value = '';
  lastSearchIndex = -1;
  currentMatchPos = -1;
  lastQuery = '';
  searchMatchIndexes = [];
  renderSearchHighlight();
}

function scrollToCurrentMatch(textarea, highlightLayer, fallbackIndex) {
  if (!textarea || !highlightLayer) return;

  const activeMark = highlightLayer.querySelector('mark.is-current');

  const applyScroll = () => {
    if (activeMark) {
      const targetTop = Math.max(
        0,
        activeMark.offsetTop - (textarea.clientHeight - activeMark.offsetHeight) / 2
      );
      const targetLeft = Math.max(
        0,
        activeMark.offsetLeft - textarea.clientWidth * 0.35
      );

      textarea.scrollTop = targetTop;
      textarea.scrollLeft = targetLeft;
    } else if (Number.isInteger(fallbackIndex) && fallbackIndex >= 0) {
      const beforeText = textarea.value.slice(0, fallbackIndex);
      const lines = beforeText.split('\n');
      const lineIndex = lines.length - 1;
      const lineHeight = parseFloat(window.getComputedStyle(textarea).lineHeight) || 16;

      textarea.scrollTop = Math.max(
        0,
        lineIndex * lineHeight - (textarea.clientHeight - lineHeight) / 2
      );
    }

    syncHighlightScroll();
  };

  applyScroll();
  requestAnimationFrame(applyScroll);
}

function moveToMatch(index, length, shouldFocusEditor = false) {
  if (!Number.isInteger(index) || index < 0 || !$postArea) return;

  scrollToCurrentMatch($postArea, $highlightLayer, index);

  if (shouldFocusEditor) {
    $postArea.focus({ preventScroll: true });
    return;
  }

  if (document.activeElement === searchBar) {
    requestAnimationFrame(() => {
      searchBar.focus({ preventScroll: true });
    });
  }
}

function searchMatch({ moveToNext = false, focusEditor = false } = {}) {
  if (!searchBar) return;

  const query = searchBar.value.trim();
  if (!query) {
    lastSearchIndex = -1;
    currentMatchPos = -1;
    lastQuery = '';
    searchMatchIndexes = [];
    renderSearchHighlight();
    return;
  }

  const normalizedQuery = query.toLowerCase();
  if (lastQuery !== normalizedQuery) {
    lastQuery = normalizedQuery;
    lastSearchIndex = -1;
    currentMatchPos = -1;
    searchMatchIndexes = getSearchIndexes(normalizedQuery);
  } else {
    searchMatchIndexes = getSearchIndexes(normalizedQuery);
  }

  if (searchMatchIndexes.length === 0) {
    currentMatchPos = -1;
    lastSearchIndex = -1;
    renderSearchHighlight();
    return;
  }

  if (moveToNext) {
    currentMatchPos = currentMatchPos >= 0 ? (currentMatchPos + 1) % searchMatchIndexes.length : 0;
  } else {
    currentMatchPos = currentMatchPos >= 0 ? Math.min(currentMatchPos, searchMatchIndexes.length - 1) : 0;
  }

  const nextIndex = searchMatchIndexes[currentMatchPos];
  lastSearchIndex = nextIndex;

  renderSearchHighlight();
  moveToMatch(nextIndex, normalizedQuery.length, focusEditor || document.activeElement !== searchBar);
  syncHighlightScroll();
}

function highlightMatch(startIndex, queryLength) {
  if (!Number.isInteger(startIndex) || startIndex < 0 || !$postArea) return;

  $postArea.setSelectionRange(startIndex, startIndex + queryLength);
  scrollTextareaToIndex($postArea, startIndex);

  if (document.activeElement === searchBar) {
    setTimeout(() => {
      searchBar.focus();
    }, 0);
    return;
  }

  $postArea.focus();
  $postArea.scrollTop = $postArea.scrollTop;
}

function isComposingText(event) {
  return event && typeof event.isComposing === 'boolean' && event.isComposing;
}

// DOM読み込み完了後
window.addEventListener('DOMContentLoaded', () => {
  $postArea.value = localStorage.getItem('postData') || $postArea.value;
  renderSearchHighlight();
  initializeFromQuery();

  $postArea.onblur = () => {
    localStorage.setItem('postData', $postArea.value);
    window.post.savePostData($postArea.value);
  };

  $postArea.addEventListener('input', () => {
    renderSearchHighlight();
    localStorage.setItem('postData', $postArea.value);
    if (window.post && window.post.savePostData) {
      window.post.savePostData($postArea.value);
    }
  });

  $postArea.addEventListener('scroll', syncHighlightScroll);
});

if (searchBar) {
  searchBar.addEventListener('compositionstart', () => {
    searchBar.dataset.composing = 'true';
  });

  searchBar.addEventListener('compositionend', () => {
    searchBar.dataset.composing = 'false';
    renderSearchHighlight();
    searchMatch({ moveToNext: false, focusEditor: false });
  });

  searchBar.addEventListener('input', (event) => {
    if (isComposingText(event) || searchBar.dataset.composing === 'true') {
      return;
    }

    renderSearchHighlight();
    searchMatch({ moveToNext: false, focusEditor: false });
  });
}

window.addEventListener('keydown', (e) => {
  const isInsideSearch = searchContainer && searchContainer.contains(document.activeElement);

  if (isInsideSearch) {
    if (e.key === 'Enter' && !e.isComposing && searchBar?.dataset.composing !== 'true') {
      e.preventDefault();
      searchMatch({ moveToNext: true, focusEditor: false });
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      hideSearchBar();
      $postArea.focus();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      searchMatch({ moveToNext: true, focusEditor: true });
      return;
    }

    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    showSearchBar();
  }
});

if (searchClose) {
  searchClose.addEventListener('click', () => {
    hideSearchBar();
    $postArea.focus();
  });
}

if (searchNext) {
  searchNext.addEventListener('click', () => {
    searchMatch({ moveToNext: true, focusEditor: true });
  });
}

function initializeFromQuery() {
  const urlParams = new URLSearchParams(window.location.search);
  const data = urlParams.get('data');

  if (!data) return;

  try {
    JSON.parse(decodeURIComponent(data));
  } catch (error) {
    console.error('アプリ設定の初期化に失敗しました。', error);
  }
}


