# Apple Dev News - Chrome Extension 🍎

Stay updated with the latest news about iOS, macOS, Swift, SwiftUI, and the entire Apple ecosystem. This Chrome extension aggregates news from multiple reliable sources and delivers them right to your browser.

## Features

✨ **Multi-Source Aggregation**: Fetches news from:
- Apple Developer News (official RSS)
- Swift.org Blog
- iOS Dev Weekly

🔔 **Desktop Notifications**: Get notified when new articles are published

🎨 **Beautiful UI**: Modern, Apple-inspired design with smooth animations

⚡ **Auto-Refresh**: Automatically checks for new articles every hour (configurable)

📱 **Badge Counter**: Shows the number of unread articles

⚙️ **Customizable Settings**: 
- Toggle notifications on/off
- Adjust refresh interval (15 min to 4 hours)

## Installation

### Install from Source (Developer Mode)

1. **Clone or download this repository**

2. **Open Chrome and navigate to extensions**:
   - Go to `chrome://extensions/`
   - Or click the three-dot menu → More Tools → Extensions

3. **Enable Developer Mode**:
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the extension**:
   - Click "Load unpacked"
   - Select the `AppleDevNewsExtension` folder

5. **Pin the extension** (optional but recommended):
   - Click the puzzle piece icon in the Chrome toolbar
   - Find "Apple Dev News" and click the pin icon

## Usage

### Viewing News

- Click the extension icon in your toolbar to open the news feed
- Articles are sorted by date (newest first)
- Click any article card to open it in a new tab

### Settings

- Click the gear icon (⚙️) in the top-right corner
- **Desktop Notifications**: Enable/disable notifications for new articles
- **Refresh Interval**: Set how often to check for news (15 min - 4 hours)

### Refreshing News

- Click the refresh icon (🔄) in the top-right corner to manually fetch the latest news
- The extension also automatically checks for news based on your refresh interval

### Notifications

- When new articles are published, you'll receive desktop notifications
- Click a notification to open the extension popup
- The badge on the extension icon shows the number of new articles

## Technical Details

### Architecture

- **Manifest V3**: Built using the latest Chrome extension manifest
- **Service Worker**: Background script that fetches news periodically
- **Chrome Storage API**: Stores articles and settings locally
- **Chrome Alarms API**: Schedules periodic news fetching
- **Chrome Notifications API**: Displays desktop notifications

### News Sources

The extension uses RSS feeds from:

1. **Apple Developer News**: Official news from Apple's developer portal
2. **Swift.org Blog**: Official Swift programming language blog
3. **iOS Dev Weekly**: Curated iOS development newsletter

### Permissions

- `storage`: Store articles and user preferences
- `alarms`: Schedule periodic news fetching
- `notifications`: Show desktop notifications
- `host_permissions`: Fetch RSS feeds from news sources

## Customization

### Adding More News Sources

To add more news sources, edit `background.js` and add to the `NEWS_SOURCES` array:

```javascript
{
  name: 'Source Name',
  url: 'https://example.com/rss',
  type: 'rss'
}
```

### Styling

The extension uses CSS variables for easy theming. Edit `popup.css` to customize colors:

```css
:root {
  --primary-color: #007AFF;
  --secondary-color: #5856D6;
  --background: #FFFFFF;
  /* ... more variables */
}
```

## Troubleshooting

### News not loading?
- Click the refresh button manually
- Check your internet connection
- Open Chrome DevTools (right-click on popup → Inspect) to see console errors

### Notifications not showing?
- Make sure notifications are enabled in extension settings
- Check Chrome's notification permissions (chrome://settings/content/notifications)
- Ensure your OS allows Chrome to show notifications

### Extension not working?
- Try removing and re-adding the extension
- Check the extension's service worker logs:
  - Go to `chrome://extensions/`
  - Find "Apple Dev News"
  - Click "service worker" to open DevTools

## Development

### File Structure

```
AppleDevNewsExtension/
├── manifest.json          # Extension configuration
├── background.js          # Service worker (news fetching & notifications)
├── popup.html            # Extension popup UI
├── popup.css             # Popup styles
├── popup.js              # Popup logic & interactions
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
└── README.md             # This file
```

### Testing

1. Make changes to the code
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Test your changes

## Future Enhancements

Potential features to add:
- [ ] Filter articles by topic (iOS, macOS, Swift, SwiftUI)
- [ ] Search functionality
- [ ] Bookmark/save articles for later
- [ ] Dark mode support
- [ ] More news sources (hackernews, r/iOSProgramming, etc.)
- [ ] Article read/unread status
- [ ] Export saved articles

## Contributing

Feel free to fork this project and submit pull requests with improvements!

## License

This project is open source and available for personal and educational use.

## Support

If you encounter any issues or have suggestions, please create an issue on the GitHub repository.

---

**Happy coding! 🚀**

Stay up-to-date with the latest in Apple development and never miss an important announcement or tutorial.



