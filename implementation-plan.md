# Firefox Extension Implementation Plan: Jadwal Sholat Indonesia

## Overview
This document contains the complete implementation plan for the Firefox extension that displays Indonesia Prayer Times using the API Muslim Indonesia.

## 1. Extension Manifest (manifest.json)

```json
{
  "manifest_version": 2,
  "name": "Jadwal Sholat Indonesia",
  "version": "1.0.0",
  "description": "Prayer times for Indonesia using API Muslim Indonesia",
  "icons": {
    "16": "assets/icon16.png",
    "48": "assets/icon48.png",
    "128": "assets/icon128.png"
  },
  "default_locale": "id",
  "permissions": [
    "storage",
    "notifications",
    "alarms",
    "https://api.myquran.com/"
  ],
  "background": {
    "scripts": ["background.js"],
    "persistent": true
  },
  "browser_action": {
    "default_popup": "popup/popup.html",
    "default_title": "Jadwal Sholat Indonesia"
  },
  "options_page": "options/options.html",
  "content_security_policy": "script-src 'self' https://api.myquran.com/; object-src 'self'"
}
```

**Key Permissions Explained:**
- `storage`: Store user preferences and prayer data
- `notifications`: Show browser notifications for prayer times
- `alarms`: Schedule notifications and data refresh
- `https://api.myquran.com/`: Access the prayer times API

## 2. Background Script (background.js)

### Core Functions:
1. **Initialize Extension**: Set up storage defaults and check for existing data
2. **Schedule Notifications**: Calculate and schedule prayer time notifications
3. **Data Refresh**: Automatically refresh prayer times daily
4. **Handle Alarms**: Process scheduled alarms for notifications
5. **Location Management**: Handle location changes and data updates

### Key Implementation Points:
- Use `chrome.alarms` API to schedule notifications
- Listen for storage changes to update notifications when location changes
- Implement retry logic for API failures
- Handle timezone differences automatically

## 3. Popup Interface (popup/popup.html, popup.css, popup.js)

### HTML Structure:
```html
<div class="container">
  <div class="header">
    <h1>Jadwal Sholat</h1>
    <div class="location-controls">
      <select id="city-select"></select>
      <button id="refresh-btn">Refresh</button>
    </div>
  </div>
  
  <div class="prayer-times">
    <div class="prayer-item" data-prayer="imsak">
      <span class="prayer-name">Imsak</span>
      <span class="prayer-time" id="imsak-time">--:--</span>
    </div>
    <!-- Repeat for other prayers: subuh, terbit, dhuha, dzuhur, ashar, maghrib, isya -->
  </div>
  
  <div class="next-prayer">
    <div class="next-label">Sholat Berikutnya:</div>
    <div class="next-info">
      <span class="next-name" id="next-prayer-name">-</span>
      <span class="next-time" id="next-prayer-time">--:--</span>
      <span class="countdown" id="countdown">-</span>
    </div>
  </div>
  
  <div class="status" id="status-message"></div>
</div>
```

### CSS Styling (Minimal as Requested):
- Clean, readable typography
- Prayer times in large, prominent font
- Current prayer highlighted with different color
- Responsive design for different popup sizes

### JavaScript Logic:
- Fetch prayer times from storage or API
- Display countdown to next prayer
- Handle location changes
- Show loading states and error messages

## 4. Location Management System

### Location Detection Strategy:
1. **Auto-detection**: Use `/tools/ip` endpoint to get user's location
2. **Manual Selection**: Dropdown populated from `/sholat/kabkota/semua`
3. **Search**: Real-time search using `/sholat/kabkota/cari/{keyword}`
4. **Storage**: Save user's preferred location in extension storage

### Location Data Structure:
```javascript
{
  "location": {
    "id": "eda80a3d5b344bc40f3bc04f65b7a357",
    "name": "KOTA KEDIRI",
    "province": "JAWA TIMUR"
  },
  "coordinates": {
    "latitude": -6.2,
    "longitude": 106.816666
  }
}
```

## 5. API Integration

### Key Endpoints Used:
1. **`/sholat/kabkota/semua`**: Get complete list of cities
2. **`/sholat/kabkota/cari/{keyword}`**: Search cities by name
3. **`/sholat/jadwal/{id}/today`**: Get today's prayer times for specific city
4. **`/tools/ip`**: Auto-detect user location
5. **`/health`**: Verify API availability

### API Response Handling:
```javascript
// Prayer times response structure
{
  "status": true,
  "message": "success",
  "data": {
    "id": "city_id",
    "kabko": "City Name",
    "prov": "Province",
    "jadwal": {
      "2025-12-22": {
        "tanggal": "Senin, 22/12/2025",
        "imsak": "04:13",
        "subuh": "04:23",
        "terbit": "05:41",
        "dhuha": "06:10",
        "dzuhur": "11:38",
        "ashar": "14:57",
        "maghrib": "17:27",
        "isya": "18:42"
      }
    }
  }
}
```

## 6. Notification System

### Browser Notifications (Adzan):
- Trigger at exact prayer times
- Use prayer name and time in notification
- Include sound notification (system default)
- Respect user notification preferences

### Popup Notifications (Upcoming):
- Show 15 minutes before each prayer
- Display in popup interface
- Auto-dismiss after showing

### Notification Scheduling:
```javascript
// Calculate notification times
const notificationTimes = {
  subuh: new Date(today.setHours(4, 23, 0, 0)),
  dzuhur: new Date(today.setHours(11, 38, 0, 0)),
  ashar: new Date(today.setHours(14, 57, 0, 0)),
  maghrib: new Date(today.setHours(17, 27, 0, 0)),
  isya: new Date(today.setHours(18, 42, 0, 0))
};

// Schedule alarms
Object.keys(notificationTimes).forEach(prayer => {
  chrome.alarms.create(`${prayer}_notification`, {
    when: notificationTimes[prayer].getTime()
  });
});
```

## 7. Settings Page (options/options.html, options.css, options.js)

### Settings Options:
1. **Location**: Change city selection
2. **Notifications**: Enable/disable specific prayer notifications
3. **Notification Time**: Set advance warning time (default 15 minutes)
4. **Auto-refresh**: Enable/disable automatic data refresh

### Settings Storage Structure:
```javascript
{
  "location": {
    "id": "city_id",
    "name": "City Name"
  },
  "notifications": {
    "enabled": true,
    "advance_time": 15, // minutes
    "prayers": {
      "subuh": true,
      "dzuhur": true,
      "ashar": true,
      "maghrib": true,
      "isya": true
    }
  },
  "auto_refresh": true
}
```

## 8. Error Handling Strategy

### API Error Handling:
- **Network Errors**: Retry with exponential backoff
- **Invalid Responses**: Show user-friendly error messages
- **Rate Limiting**: Cache responses and reduce API calls
- **Maintenance**: Graceful degradation when API is down

### User Experience:
- **Loading States**: Show spinners during API calls
- **Error Messages**: Clear, actionable error messages
- **Fallbacks**: Use cached data when API is unavailable
- **Retry Options**: Allow users to manually retry failed operations

## 9. Data Flow and State Management

### Storage Strategy:
```javascript
// Extension storage structure
{
  "prayerData": {
    "date": "2025-12-22",
    "times": {
      "imsak": "04:13",
      "subuh": "04:23",
      // ... other prayer times
    },
    "location": {
      "id": "city_id",
      "name": "City Name"
    }
  },
  "settings": {
    // User preferences
  },
  "lastUpdated": "2025-12-22T00:00:00Z"
}
```

### State Transitions:
1. **Extension Load**: Check storage for existing data
2. **Location Change**: Fetch new prayer times
3. **Daily Refresh**: Update prayer times for current date
4. **Manual Refresh**: User-triggered data update

## 10. Testing Strategy

### Manual Testing:
1. **Location Detection**: Test auto-detection and manual selection
2. **Prayer Times**: Verify accuracy of displayed times
3. **Notifications**: Test browser and popup notifications
4. **Settings**: Verify all settings work correctly
5. **Error Handling**: Test with network failures and invalid data

### Automated Testing:
- Unit tests for API integration
- Integration tests for notification system
- Performance tests for data loading

## 11. Firefox Extension Submission

### Requirements:
1. **Manifest Validation**: Ensure manifest.json follows Firefox requirements
2. **Code Review**: Clean, documented code
3. **Privacy Policy**: Include privacy policy for data handling
4. **Screenshots**: Provide extension screenshots
5. **Description**: Clear, accurate description of functionality

### Firefox-Specific Considerations:
- Use `browser.*` APIs instead of `chrome.*` where needed
- Test on Firefox browser specifically
- Ensure compatibility with Firefox's content security policy

## 12. Implementation Timeline

### Phase 1: Core Infrastructure (2-3 days)
- Create manifest.json and basic file structure
- Implement background script with basic notification system
- Create popup interface with static data

### Phase 2: API Integration (2-3 days)
- Integrate API Muslim Indonesia endpoints
- Implement location detection and management
- Add data fetching and storage

### Phase 3: User Interface (1-2 days)
- Style popup interface (minimal styling as requested)
- Create settings page
- Add loading states and error handling

### Phase 4: Polish and Testing (1-2 days)
- Implement comprehensive error handling
- Add user preferences and settings
- Test on Firefox browser
- Prepare for submission

## 13. Code Quality Standards

### JavaScript Standards:
- Use ES6+ features (const/let, arrow functions, async/await)
- Implement proper error handling with try/catch
- Use meaningful variable and function names
- Add JSDoc comments for complex functions

### Security Considerations:
- Validate all API responses
- Use HTTPS for all API calls
- Implement proper content security policy
- Avoid eval() and other unsafe practices

### Performance Optimization:
- Cache API responses to reduce calls
- Use efficient DOM manipulation
- Implement lazy loading where appropriate
- Minimize background script resource usage

This comprehensive plan provides all the necessary details to implement a fully functional Firefox extension for Indonesia Prayer Times using the API Muslim Indonesia.