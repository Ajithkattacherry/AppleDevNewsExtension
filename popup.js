// Popup script for Apple Dev News Extension

// List of all news sources with categories (must match background.js)
const NEWS_SOURCES = [
  { name: 'Apple Developer News', category: 'Official' },
  { name: 'Swift.org Blog', category: 'Official' },
  { name: 'iOS Dev Weekly', category: 'Newsletters' },
  { name: 'SwiftLee', category: 'Tutorials & Blogs' },
  { name: 'Swift by Sundell', category: 'Tutorials & Blogs' },
  { name: 'Hacking with Swift', category: 'Tutorials & Blogs' },
  { name: 'NSHipster', category: 'Tutorials & Blogs' },
  { name: 'Donny Wals', category: 'Tutorials & Blogs' },
  { name: 'Use Your Loaf', category: 'Tutorials & Blogs' },
  { name: 'Majid Jabrayilov', category: 'Tutorials & Blogs' }
];

const CATEGORIES = ['Official', 'Newsletters', 'Tutorials & Blogs'];

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize the popup
  await loadNews();
  await loadSettings();
  await populateCategories();
  await populateCustomFeeds();
  await populateSources();
  setupEventListeners();
  
  // Clear badge when popup opens
  chrome.runtime.sendMessage({ action: 'clearBadge' });
});

// Setup event listeners
function setupEventListeners() {
  // Refresh button
  document.getElementById('refreshBtn').addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('rotating');
    
    // Request background to fetch news
    chrome.runtime.sendMessage({ action: 'refreshNews' }, async () => {
      await loadNews();
      btn.classList.remove('rotating');
    });
  });
  
  // Settings button
  document.getElementById('settingsBtn').addEventListener('click', () => {
    document.getElementById('settingsPanel').classList.remove('hidden');
    document.getElementById('newsFeed').style.display = 'none';
    document.querySelector('.footer').style.display = 'none';
  });
  
  // Back button
  document.getElementById('backBtn').addEventListener('click', async () => {
    document.getElementById('settingsPanel').classList.add('hidden');
    document.getElementById('newsFeed').style.display = 'block';
    document.querySelector('.footer').style.display = 'block';
    // Reload news with new filters
    await loadNews();
  });
  
  // Notifications toggle
  document.getElementById('notificationsToggle').addEventListener('change', async (e) => {
    const isEnabled = e.target.checked;
    await chrome.storage.local.set({ notificationsEnabled: isEnabled });
    console.log('Notifications:', isEnabled ? 'Enabled' : 'Disabled');
    
    // Force visual update
    e.target.parentElement.classList.toggle('active', isEnabled);
  });
  
  // Refresh interval
  document.getElementById('refreshInterval').addEventListener('change', async (e) => {
    const minutes = parseInt(e.target.value);
    await chrome.storage.local.set({ refreshInterval: minutes });
    
    // Update alarm
    chrome.alarms.create('fetchNews', {
      delayInMinutes: 1,
      periodInMinutes: minutes
    });
  });
  
  // Select all sources
  document.getElementById('selectAllBtn').addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('.source-checkbox');
    checkboxes.forEach(cb => cb.checked = true);
    await saveEnabledSources();
  });
  
  // Deselect all sources
  document.getElementById('deselectAllBtn').addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('.source-checkbox');
    checkboxes.forEach(cb => cb.checked = false);
    await saveEnabledSources();
  });
  
  // Add custom feed
  document.getElementById('addCustomFeedBtn').addEventListener('click', async () => {
    await addCustomFeed();
  });
  
  // Allow Enter key to add feed
  document.getElementById('customFeedUrl').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      addCustomFeed();
    }
  });
}

// Load news from storage
async function loadNews() {
  const newsFeed = document.getElementById('newsFeed');
  
  try {
    const { articles = [], lastCheck = 0, enabledSources, enabledCategories } = await chrome.storage.local.get(['articles', 'lastCheck', 'enabledSources', 'enabledCategories']);
    
    // Get enabled sources (default to all if not set)
    const sourceNames = NEWS_SOURCES.map(s => s.name);
    const enabledSourcesList = enabledSources || sourceNames;
    
    // Get enabled categories (default to all if not set)
    const enabledCategoriesList = enabledCategories || CATEGORIES;
    
    // Filter articles by enabled sources and categories
    const filteredArticles = articles.filter(article => {
      const sourceEnabled = enabledSourcesList.includes(article.source);
      const categoryEnabled = enabledCategoriesList.includes(article.category);
      return sourceEnabled && categoryEnabled;
    });
    
    if (filteredArticles.length === 0) {
      newsFeed.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📰</div>
          <p>No news to display</p>
          <p style="font-size: 13px; margin-top: 8px;">Click refresh or enable more sources/categories in settings</p>
        </div>
      `;
      updateLastUpdated(lastCheck);
      return;
    }
    
    // Render articles
    newsFeed.innerHTML = filteredArticles.map(article => createArticleCard(article)).join('');
    
    // Add click listeners to articles
    document.querySelectorAll('.article-card').forEach((card, index) => {
      card.addEventListener('click', () => {
        chrome.tabs.create({ url: filteredArticles[index].link });
      });
    });
    
    updateLastUpdated(lastCheck);
  } catch (error) {
    console.error('Error loading news:', error);
    newsFeed.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <p>Error loading news</p>
        <p style="font-size: 13px; margin-top: 8px;">Please try refreshing</p>
      </div>
    `;
  }
}

// Create article card HTML
function createArticleCard(article) {
  const date = formatDate(article.pubDate);
  const description = article.description.length > 150 
    ? article.description.substring(0, 150) + '...' 
    : article.description;
  
  return `
    <div class="article-card">
      <div class="article-header">
        <span class="article-source">${escapeHtml(article.source)}</span>
        <span class="article-date">${date}</span>
      </div>
      <h3 class="article-title">${escapeHtml(article.title)}</h3>
      ${description ? `<p class="article-description">${escapeHtml(description)}</p>` : ''}
    </div>
  `;
}

// Load settings from storage
async function loadSettings() {
  const { 
    notificationsEnabled = true, 
    refreshInterval = 60 
  } = await chrome.storage.local.get(['notificationsEnabled', 'refreshInterval']);
  
  const toggleElement = document.getElementById('notificationsToggle');
  toggleElement.checked = notificationsEnabled;
  
  // Force visual state update
  if (notificationsEnabled) {
    toggleElement.parentElement.classList.add('active');
  } else {
    toggleElement.parentElement.classList.remove('active');
  }
  
  document.getElementById('refreshInterval').value = refreshInterval.toString();
}

// Populate categories list in settings
async function populateCategories() {
  const categoriesList = document.getElementById('categoriesList');
  const { enabledCategories } = await chrome.storage.local.get('enabledCategories');
  
  // Default to all categories enabled
  const enabled = enabledCategories || CATEGORIES;
  
  categoriesList.innerHTML = CATEGORIES.map(category => {
    const isChecked = enabled.includes(category);
    const count = NEWS_SOURCES.filter(s => s.category === category).length;
    return `
      <div class="category-item ${isChecked ? 'selected' : ''}">
        <label>
          <input type="checkbox" class="category-checkbox" value="${escapeHtml(category)}" ${isChecked ? 'checked' : ''}>
          <div class="category-info">
            <span class="category-name">${escapeHtml(category)}</span>
            <span class="category-count">${count} source${count !== 1 ? 's' : ''}</span>
          </div>
        </label>
      </div>
    `;
  }).join('');
  
  // Add change listeners to checkboxes
  document.querySelectorAll('.category-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', async (e) => {
      await saveEnabledCategories();
      // Update visual state
      const item = e.target.closest('.category-item');
      if (e.target.checked) {
        item.classList.add('selected');
      } else {
        item.classList.remove('selected');
      }
    });
  });
}

// Populate sources list in settings
async function populateSources() {
  const sourcesList = document.getElementById('sourcesList');
  const { enabledSources, customFeeds = [] } = await chrome.storage.local.get(['enabledSources', 'customFeeds']);
  
  // Combine default and custom sources
  const allSources = [
    ...NEWS_SOURCES,
    ...customFeeds.map(feed => ({ name: feed.name, category: feed.category }))
  ];
  
  // Default to all sources enabled
  const sourceNames = allSources.map(s => s.name);
  const enabled = enabledSources || sourceNames;
  
  // Get all unique categories (including Custom if present)
  const allCategories = [...new Set(allSources.map(s => s.category))];
  
  // Group sources by category
  const groupedSources = allCategories.map(category => {
    const sources = allSources.filter(s => s.category === category);
    return { category, sources };
  });
  
  sourcesList.innerHTML = groupedSources.map(group => {
    const sourcesHtml = group.sources.map(source => {
      const isChecked = enabled.includes(source.name);
      return `
        <div class="source-item">
          <label>
            <input type="checkbox" class="source-checkbox" value="${escapeHtml(source.name)}" ${isChecked ? 'checked' : ''}>
            <span>${escapeHtml(source.name)}</span>
          </label>
        </div>
      `;
    }).join('');
    
    return `
      <div class="source-category-group">
        <div class="source-category-label">${escapeHtml(group.category)}</div>
        ${sourcesHtml}
      </div>
    `;
  }).join('');
  
  // Add change listeners to checkboxes
  document.querySelectorAll('.source-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', saveEnabledSources);
  });
}

// Save enabled sources to storage
async function saveEnabledSources() {
  const checkboxes = document.querySelectorAll('.source-checkbox');
  const enabled = Array.from(checkboxes)
    .filter(cb => cb.checked)
    .map(cb => cb.value);
  
  await chrome.storage.local.set({ enabledSources: enabled });
  console.log('Saved enabled sources:', enabled);
}

// Save enabled categories to storage
async function saveEnabledCategories() {
  const checkboxes = document.querySelectorAll('.category-checkbox');
  const enabled = Array.from(checkboxes)
    .filter(cb => cb.checked)
    .map(cb => cb.value);
  
  await chrome.storage.local.set({ enabledCategories: enabled });
  console.log('Saved enabled categories:', enabled);
}

// Populate custom feeds list
async function populateCustomFeeds() {
  const customFeedsList = document.getElementById('customFeedsList');
  const { customFeeds = [] } = await chrome.storage.local.get('customFeeds');
  
  if (customFeeds.length === 0) {
    customFeedsList.innerHTML = '<div class="empty-custom-feeds">No custom feeds added yet</div>';
    return;
  }
  
  customFeedsList.innerHTML = customFeeds.map((feed, index) => `
    <div class="custom-feed-item">
      <div class="custom-feed-info">
        <div class="custom-feed-name">${escapeHtml(feed.name)}</div>
        <div class="custom-feed-url">${escapeHtml(feed.url)}</div>
        <div class="custom-feed-category">${escapeHtml(feed.category)}</div>
      </div>
      <button class="btn-remove" data-index="${index}">Remove</button>
    </div>
  `).join('');
  
  // Add click listeners to remove buttons
  document.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const index = parseInt(e.target.dataset.index);
      await removeCustomFeed(index);
    });
  });
}

// Add custom feed
async function addCustomFeed() {
  const nameInput = document.getElementById('customFeedName');
  const urlInput = document.getElementById('customFeedUrl');
  const categorySelect = document.getElementById('customFeedCategory');
  
  const name = nameInput.value.trim();
  const url = urlInput.value.trim();
  const category = categorySelect.value;
  
  // Validation
  if (!name) {
    alert('Please enter a source name');
    nameInput.focus();
    return;
  }
  
  if (!url) {
    alert('Please enter an RSS feed URL');
    urlInput.focus();
    return;
  }
  
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    alert('Please enter a valid URL starting with http:// or https://');
    urlInput.focus();
    return;
  }
  
  // Get existing custom feeds
  const { customFeeds = [] } = await chrome.storage.local.get('customFeeds');
  
  // Check for duplicates
  if (customFeeds.some(feed => feed.url === url)) {
    alert('This feed URL is already added');
    return;
  }
  
  // Add new feed
  const newFeed = { name, url, category };
  customFeeds.push(newFeed);
  
  // Save to storage
  await chrome.storage.local.set({ customFeeds });
  
  // Notify background to refresh with new feed
  chrome.runtime.sendMessage({ action: 'refreshNews' });
  
  // Clear inputs
  nameInput.value = '';
  urlInput.value = '';
  categorySelect.value = 'Tutorials & Blogs';
  
  // Refresh displays
  await populateCustomFeeds();
  await populateSources();
  
  console.log('Added custom feed:', newFeed);
}

// Remove custom feed
async function removeCustomFeed(index) {
  if (!confirm('Remove this custom feed?')) {
    return;
  }
  
  const { customFeeds = [] } = await chrome.storage.local.get('customFeeds');
  
  // Remove feed at index
  customFeeds.splice(index, 1);
  
  // Save to storage
  await chrome.storage.local.set({ customFeeds });
  
  // Refresh displays
  await populateCustomFeeds();
  await populateSources();
  
  console.log('Removed custom feed at index:', index);
}

// Format date to relative time
function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) {
    return 'Just now';
  } else if (diffMins < 60) {
    return `${diffMins}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

// Update last updated timestamp
function updateLastUpdated(timestamp) {
  const lastUpdatedEl = document.getElementById('lastUpdated');
  
  if (timestamp === 0) {
    lastUpdatedEl.textContent = 'Last updated: Never';
    return;
  }
  
  const date = new Date(timestamp);
  const now = new Date();
  const diffMins = Math.floor((now - date) / 60000);
  
  if (diffMins < 1) {
    lastUpdatedEl.textContent = 'Last updated: Just now';
  } else if (diffMins < 60) {
    lastUpdatedEl.textContent = `Last updated: ${diffMins}m ago`;
  } else {
    const diffHours = Math.floor(diffMins / 60);
    lastUpdatedEl.textContent = `Last updated: ${diffHours}h ago`;
  }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

