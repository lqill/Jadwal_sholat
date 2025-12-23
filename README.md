# Jadwal Sholat Indonesia - Firefox Extension

A Firefox extension that displays Indonesia Prayer Times using the API Muslim Indonesia.

## Features

-   **Prayer Times Display**: Shows all 5 daily prayers (Subuh, Dzuhur, Ashar, Maghrib, Isya) plus additional times (Imsak, Terbit, Dhuha)
-   **Location Management**: Automatic location detection using IP address with manual city selection option
-   **Notifications**: Browser notifications for prayer times and popup notifications for upcoming prayers
-   **User Preferences**: Configurable notification settings and advance warning times
-   **Auto-refresh**: Automatic daily refresh of prayer times

## Installation

1. Download the extension files
2. Open Firefox and go to `about:debugging`
3. Click "Load Temporary Add-on"
4. Select the `manifest.json` file from the extension directory

## API Endpoints Used

-   `/sholat/kabkota/semua` - Get complete list of Indonesian cities
-   `/sholat/kabkota/cari/{keyword}` - Search cities by name
-   `/sholat/jadwal/{id}/today` - Get today's prayer times for a city
-   `/tools/ip` - Auto-detect user location
-   `/health` - Verify API availability

## File Structure

```
Jadwal_sholat/
├── manifest.json              # Extension manifest
├── background.js             # Background script for notifications
├── popup/
│   ├── popup.html            # Popup interface
│   ├── popup.css             # Popup styling
│   └── popup.js              # Popup logic
├── options/
│   ├── options.html          # Settings page
│   ├── options.css           # Settings styling
│   └── options.js            # Settings logic
└── assets/
    ├── icon16.png            # Extension icon (16x16)
    ├── icon48.png            # Extension icon (48x48)
    └── icon128.png           # Extension icon (128x128)
```

## Permissions

The extension requires the following permissions:

-   `storage` - Store user preferences and prayer data
-   `notifications` - Show browser notifications for prayer times
-   `alarms` - Schedule notifications and data refresh
-   `https://api.myquran.com/` - Access the prayer times API

## Development

This extension was created using:

-   JavaScript ES6+ features
-   Firefox WebExtension APIs
-   API Muslim Indonesia for prayer time data
-   Modern CSS for responsive design

## Testing

To test the extension:

1. Load the extension in Firefox Developer Edition
2. Check that prayer times load correctly
3. Test location detection and manual selection
4. Verify notifications work as expected
5. Test all settings options

## Firefox Submission

The extension is ready for submission to Firefox Add-ons with:

-   Complete manifest following Firefox requirements
-   Clean, documented code
-   Privacy-compliant data handling
-   Comprehensive functionality testing

## License

This extension is for educational purposes and uses data from API Muslim Indonesia.
