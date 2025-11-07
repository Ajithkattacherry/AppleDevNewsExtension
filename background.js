// Background service worker for Apple Dev News Extension

const NEWS_SOURCES = [
  {
    name: 'Apple Developer News',
    url: 'https://developer.apple.com/news/rss/news.rss',
    type: 'rss',
    category: 'Official'
  },
  {
    name: 'Swift.org Blog',
    url: 'https://www.swift.org/atom.xml',
    type: 'rss',
    category: 'Official'
  },
  {
    name: 'iOS Dev Weekly',
    url: 'https://iosdevweekly.com/issues.rss',
    type: 'rss',
    category: 'Newsletters'
  },
  {
    name: 'SwiftLee',
    url: 'https://www.avanderlee.com/feed/',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'Swift by Sundell',
    url: 'https://www.swiftbysundell.com/feed.rss',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'Hacking with Swift',
    url: 'https://www.hackingwithswift.com/articles/rss',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'NSHipster',
    url: 'https://nshipster.com/feed.xml',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'Donny Wals',
    url: 'https://www.donnywals.com/feed/',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'Use Your Loaf',
    url: 'https://useyourloaf.com/blog/rss.xml',
    type: 'rss',
    category: 'Tutorials & Blogs'
  },
  {
    name: 'Majid Jabrayilov',
    url: 'https://swiftwithmajid.com/feed.xml',
    type: 'rss',
    category: 'Tutorials & Blogs'
  }
];

// RSS to JSON API (works in service workers, no DOM needed)
const RSS_TO_JSON_API = 'https://api.rss2json.com/v1/api.json?rss_url=';

const ALARM_NAME = 'fetchNews';
const CHECK_INTERVAL = 60; // minutes

// Install event - set up initial alarm
chrome.runtime.onInstalled.addListener(async () => {
  console.log('Apple Dev News Extension installed');
  
  // Create alarm for periodic checks
  chrome.alarms.create(ALARM_NAME, {
    delayInMinutes: 1,
    periodInMinutes: CHECK_INTERVAL
  });
  
  // Fetch news immediately
  await fetchAllNews();
});

// Listen for alarms
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    fetchAllNews();
  }
});

// Fetch news from all sources
async function fetchAllNews() {
  console.log('Fetching news from all sources...');
  
  try {
    const allArticles = [];
    let successCount = 0;
    let failCount = 0;
    
    // Get custom feeds from storage
    const { customFeeds = [] } = await chrome.storage.local.get('customFeeds');
    
    // Combine default and custom sources
    const allSources = [
      ...NEWS_SOURCES,
      ...customFeeds.map(feed => ({
        name: feed.name,
        url: feed.url,
        type: 'rss',
        category: feed.category
      }))
    ];
    
    console.log(`📡 Fetching from ${allSources.length} sources (${NEWS_SOURCES.length} default + ${customFeeds.length} custom)`);
    
    for (const source of allSources) {
      try {
        const articles = await fetchRSSFeed(source.url, source.name);
        allArticles.push(...articles);
        successCount++;
        // Add longer delay between requests to avoid rate limiting (2 seconds)
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (error) {
        console.error(`✗ Error fetching from ${source.name}:`, error.message || error);
        failCount++;
        // Add delay even on error to avoid hammering the API
        await new Promise(resolve => setTimeout(resolve, 1000));
        // Continue to next source instead of failing completely
      }
    }
    
    console.log(`✓ Successfully fetched from ${successCount}/${allSources.length} sources (${failCount} failed)`);
    
    if (allArticles.length === 0) {
      console.warn('No articles fetched from any source');
      return;
    }
    
    // Sort by date (newest first)
    allArticles.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    
    // Get previously stored articles
    const { articles: oldArticles = [], lastCheck = 0 } = await chrome.storage.local.get(['articles', 'lastCheck']);
    
    // Find new articles
    const newArticles = allArticles.filter(article => {
      const isNew = !oldArticles.some(old => old.link === article.link);
      const isRecent = new Date(article.pubDate).getTime() > lastCheck;
      return isNew && isRecent;
    });
    
    // Store articles
    await chrome.storage.local.set({
      articles: allArticles.slice(0, 100), // Keep only latest 100
      lastCheck: Date.now()
    });
    
    // Show notifications for new articles
    if (newArticles.length > 0) {
      console.log(`🔔 Found ${newArticles.length} new article(s)`);
      
      // Show summary notification if many new articles
      if (newArticles.length > 5) {
        await showSummaryNotification(newArticles.length);
      } else {
        // Show individual notifications (limit to 5)
        const articlesToNotify = newArticles.slice(0, 5);
        for (const article of articlesToNotify) {
          await showNotification(article);
          // Small delay between notifications
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
    }
    
    // Update badge
    await updateBadge(newArticles.length);
    
  } catch (error) {
    console.error('Error fetching news:', error);
  }
}

// Fetch and parse RSS feed using RSS-to-JSON API with retry logic
async function fetchRSSFeed(url, sourceName, retries = 2) {
  console.log(`⏳ Fetching from ${sourceName}...`);
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Use RSS-to-JSON API (works in service workers, no DOM needed)
      const apiUrl = RSS_TO_JSON_API + encodeURIComponent(url);
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });
      
      // Handle rate limiting with exponential backoff
      if (response.status === 429) {
        if (attempt < retries) {
          const waitTime = Math.pow(2, attempt) * 3000; // 3s, 6s, 12s
          console.log(`⏸️ Rate limited on ${sourceName}, waiting ${waitTime/1000}s before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue; // Retry
        } else {
          throw new Error(`Rate limited (429) - max retries reached`);
        }
      }
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.status !== 'ok') {
        const errorMsg = data.message || 'API returned error status';
        throw new Error(errorMsg);
      }
      
      const articles = [];
      const items = data.items || [];
      
      if (items.length === 0) {
        console.warn(`⚠️ ${sourceName}: No articles found in feed`);
        return articles;
      }
      
      // Find category for this source once (outside loop)
      let category = 'Other';
      const defaultSource = NEWS_SOURCES.find(s => s.name === sourceName);
      if (defaultSource) {
        category = defaultSource.category;
      } else {
        // Check custom feeds
        const { customFeeds = [] } = await chrome.storage.local.get('customFeeds');
        const customSource = customFeeds.find(s => s.name === sourceName);
        if (customSource) {
          category = customSource.category;
        }
      }
      
      // Limit to 15 articles per source (reduced from 20 to lower API load)
      items.slice(0, 15).forEach(item => {
        // Skip invalid items
        if (!item.title || !item.link) {
          return;
        }
        
        articles.push({
        title: (item.title || 'No title').trim(),
        link: (item.link || '').trim(),
        description: stripHTML(item.description || item.content || '').trim(),
        pubDate: item.pubDate || item.published || new Date().toISOString(),
        source: sourceName,
        category: category
      });
      });
      
      console.log(`✓ Fetched ${articles.length} articles from ${sourceName}`);
      return articles;
      
    } catch (error) {
      // If this was the last retry, throw the error
      if (attempt === retries) {
        console.error(`✗ Failed to fetch from ${sourceName} after ${retries + 1} attempts:`, error.message);
        throw error;
      }
      // Otherwise, log and continue to next retry
      console.log(`⚠️ Attempt ${attempt + 1} failed for ${sourceName}, retrying...`);
    }
  }
}

// Strip HTML tags from description (regex-based, works in service workers)
function stripHTML(html) {
  if (!html) return '';
  // Remove HTML tags
  let text = html.replace(/<[^>]*>/g, ' ');
  // Decode common HTML entities
  text = text.replace(/&nbsp;/g, ' ')
             .replace(/&amp;/g, '&')
             .replace(/&lt;/g, '<')
             .replace(/&gt;/g, '>')
             .replace(/&quot;/g, '"')
             .replace(/&#39;/g, "'")
             .replace(/&apos;/g, "'");
  // Remove extra whitespace
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

// Show notification for new article
async function showNotification(article) {
  const { notificationsEnabled = true } = await chrome.storage.local.get('notificationsEnabled');
  
  if (!notificationsEnabled) {
    return;
  }
  
  // Create notification with unique ID (based on article link)
  const notificationId = 'article_' + btoa(article.link).substring(0, 20);
  
  chrome.notifications.create(notificationId, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: article.source,
    message: article.title,
    contextMessage: article.category || 'Apple News',
    priority: 2,
    requireInteraction: false,
    silent: false
  });
  
  // Store article link with notification ID for click handling
  await chrome.storage.local.set({ 
    [`notification_${notificationId}`]: article.link 
  });
}

// Show summary notification when many new articles
async function showSummaryNotification(count) {
  const { notificationsEnabled = true } = await chrome.storage.local.get('notificationsEnabled');
  
  if (!notificationsEnabled) {
    return;
  }
  
  chrome.notifications.create('summary', {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: 'Apple Dev News',
    message: `${count} new articles available!`,
    contextMessage: 'Click to view all updates',
    priority: 2,
    requireInteraction: false,
    silent: false
  });
}

// Update badge with unread count
async function updateBadge(count) {
  if (count > 0) {
    await chrome.action.setBadgeText({ text: count.toString() });
    await chrome.action.setBadgeBackgroundColor({ color: '#007AFF' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

// Handle notification clicks
chrome.notifications.onClicked.addListener(async (notificationId) => {
  console.log('Notification clicked:', notificationId);
  
  // If it's a summary notification, just open the popup
  if (notificationId === 'summary') {
    chrome.action.openPopup();
    chrome.notifications.clear(notificationId);
    return;
  }
  
  // Get the article link for this notification
  const result = await chrome.storage.local.get(`notification_${notificationId}`);
  const articleLink = result[`notification_${notificationId}`];
  
  if (articleLink) {
    // Open article in new tab
    chrome.tabs.create({ url: articleLink });
    // Clean up storage
    chrome.storage.local.remove(`notification_${notificationId}`);
  } else {
    // Fallback: open popup
    chrome.action.openPopup();
  }
  
  // Clear the notification
  chrome.notifications.clear(notificationId);
});

// Handle notification closed
chrome.notifications.onClosed.addListener(async (notificationId) => {
  // Clean up storage when notification is dismissed
  chrome.storage.local.remove(`notification_${notificationId}`);
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'refreshNews') {
    fetchAllNews().then(() => {
      sendResponse({ success: true });
    });
    return true; // Will respond asynchronously
  }
  
  if (request.action === 'clearBadge') {
    chrome.action.setBadgeText({ text: '' });
    sendResponse({ success: true });
  }
});

