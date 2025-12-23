# Code Examples for Jadwal Sholat Indonesia Extension

## 1. Background Script (background.js)

```javascript
// background.js - Core background functionality

// Constants
const API_BASE = "https://api.myquran.com/v3/";
const STORAGE_KEYS = {
    PRAYER_DATA: "prayerData",
    SETTINGS: "settings",
    LOCATION: "location",
};

// Initialize extension
chrome.runtime.onInstalled.addListener(async (details) => {
    console.log("Jadwal Sholat extension installed");

    // Set default settings
    const defaultSettings = {
        notifications: {
            enabled: true,
            advanceTime: 15, // minutes before prayer
            prayers: {
                subuh: true,
                dzuhur: true,
                ashar: true,
                maghrib: true,
                isya: true,
            },
        },
        autoRefresh: true,
    };

    await chrome.storage.sync.set({ settings: defaultSettings });

    // Try to get initial location and prayer times
    await initializePrayerData();
});

// Handle extension startup
chrome.runtime.onStartup.addListener(async () => {
    console.log("Extension started up");
    await initializePrayerData();
});

// Initialize prayer data
async function initializePrayerData() {
    try {
        // Check if we have stored location
        const storedData = await chrome.storage.sync.get([STORAGE_KEYS.LOCATION]);
        let location = storedData.location;

        // If no location stored, try to auto-detect
        if (!location) {
            location = await autoDetectLocation();
            if (location) {
                await chrome.storage.sync.set({ location });
            }
        }

        // If we have location, fetch prayer times
        if (location && location.id) {
            await fetchPrayerTimes(location.id);
        }

        // Schedule daily refresh
        scheduleDailyRefresh();
    } catch (error) {
        console.error("Error initializing prayer data:", error);
    }
}

// Auto-detect location using IP
async function autoDetectLocation() {
    try {
        const response = await fetch(`${API_BASE}tools/ip`);
        const data = await response.json();

        if (data.status && data.data) {
            // For IP-based detection, we might need to map IP to city
            // For now, return a default location
            return {
                id: "58a2fc6ed39fd083f55d4182bf88826d", // Jakarta
                name: "JAKARTA",
                province: "DKI JAKARTA",
            };
        }
    } catch (error) {
        console.error("Error detecting location:", error);
    }

    return null;
}

// Fetch prayer times for a city
async function fetchPrayerTimes(cityId) {
    try {
        const response = await fetch(`${API_BASE}sholat/jadwal/${cityId}/today`);
        const data = await response.json();

        if (data.status && data.data && data.data.jadwal) {
            const today = new Date().toISOString().split("T")[0];
            const prayerTimes = data.data.jadwal[today];

            const prayerData = {
                date: today,
                times: {
                    imsak: prayerTimes.imsak,
                    subuh: prayerTimes.subuh,
                    terbit: prayerTimes.terbit,
                    dhuha: prayerTimes.dhuha,
                    dzuhur: prayerTimes.dzuhur,
                    ashar: prayerTimes.ashar,
                    maghrib: prayerTimes.maghrib,
                    isya: prayerTimes.isya,
                },
                location: {
                    id: data.data.id,
                    name: data.data.kabko,
                    province: data.data.prov,
                },
            };

            await chrome.storage.sync.set({ prayerData });

            // Schedule notifications
            schedulePrayerNotifications(prayerData);

            return prayerData;
        }
    } catch (error) {
        console.error("Error fetching prayer times:", error);
    }

    return null;
}

// Schedule prayer time notifications
function schedulePrayerNotifications(prayerData) {
    // Clear existing alarms
    chrome.alarms.clearAll();

    const today = new Date();
    const { times } = prayerData;

    // Define prayer times in order
    const prayers = [
        { name: "subuh", time: times.subuh },
        { name: "dzuhur", time: times.dzuhur },
        { name: "ashar", time: times.ashar },
        { name: "maghrib", time: times.maghrib },
        { name: "isya", time: times.isya },
    ];

    prayers.forEach((prayer) => {
        const [hours, minutes] = prayer.time.split(":").map(Number);
        const prayerTime = new Date(today);
        prayerTime.setHours(hours, minutes, 0, 0);

        // Schedule main notification at prayer time
        chrome.alarms.create(`${prayer.name}_adzan`, {
            when: prayerTime.getTime(),
        });

        // Schedule advance notification
        const advanceTime = new Date(prayerTime.getTime() - (prayerData.settings?.notifications?.advanceTime || 15) * 60000);
        chrome.alarms.create(`${prayer.name}_upcoming`, {
            when: advanceTime.getTime(),
        });
    });
}

// Handle alarms
chrome.alarms.onAlarm.addListener(async (alarm) => {
    const alarmName = alarm.name;

    if (alarmName.endsWith("_adzan")) {
        const prayerName = alarmName.replace("_adzan", "");
        await showAdzanNotification(prayerName);
    } else if (alarmName.endsWith("_upcoming")) {
        const prayerName = alarmName.replace("_upcoming", "");
        await showUpcomingNotification(prayerName);
    }
});

// Show adzan notification (browser notification)
async function showAdzanNotification(prayerName) {
    const settings = await getSettings();

    if (!settings.notifications.enabled || !settings.notifications.prayers[prayerName]) {
        return;
    }

    const prayerData = await getPrayerData();
    const prayerTime = prayerData.times[prayerName];

    chrome.notifications.create({
        type: "basic",
        iconUrl: "assets/icon48.png",
        title: `Waktu ${getPrayerDisplayName(prayerName)}`,
        message: `Sudah tiba waktu ${getPrayerDisplayName(prayerName)} (${prayerTime}) di ${prayerData.location.name}`,
        priority: 2,
    });
}

// Show upcoming prayer notification (popup notification)
async function showUpcomingNotification(prayerName) {
    // Send message to popup to show notification
    chrome.runtime.sendMessage({
        action: "showUpcomingNotification",
        prayerName: prayerName,
    });
}

// Schedule daily refresh
function scheduleDailyRefresh() {
    // Schedule refresh for next day at 12:00 AM
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    chrome.alarms.create("daily_refresh", {
        when: tomorrow.getTime(),
        periodInMinutes: 24 * 60, // Repeat daily
    });
}

// Utility functions
function getPrayerDisplayName(prayerName) {
    const names = {
        imsak: "Imsak",
        subuh: "Shubuh",
        terbit: "Terbit",
        dhuha: "Dhuha",
        dzuhur: "Dzuhur",
        ashar: "Ashar",
        maghrib: "Maghrib",
        isya: "Isya",
    };
    return names[prayerName] || prayerName;
}

async function getPrayerData() {
    const data = await chrome.storage.sync.get([STORAGE_KEYS.PRAYER_DATA]);
    return data.prayerData || null;
}

async function getSettings() {
    const data = await chrome.storage.sync.get([STORAGE_KEYS.SETTINGS]);
    return data.settings || {};
}

// Handle messages from popup
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
    if (request.action === "refreshPrayerTimes") {
        const prayerData = await getPrayerData();
        if (prayerData && prayerData.location) {
            await fetchPrayerTimes(prayerData.location.id);
            sendResponse({ success: true });
        } else {
            sendResponse({ success: false, error: "No location set" });
        }
    } else if (request.action === "changeLocation") {
        const { cityId } = request;
        await fetchPrayerTimes(cityId);
        sendResponse({ success: true });
    }
});
```

## 2. Popup Interface (popup.js)

```javascript
// popup.js - Popup interface logic

document.addEventListener("DOMContentLoaded", async () => {
    // Initialize popup
    await initializePopup();

    // Set up event listeners
    setupEventListeners();

    // Start countdown timer
    startCountdownTimer();
});

async function initializePopup() {
    try {
        // Load prayer data
        const prayerData = await getPrayerData();
        if (prayerData) {
            displayPrayerTimes(prayerData);
            updateNextPrayer(prayerData);
        }

        // Load city list
        await loadCityList();

        // Set current location in dropdown
        const location = await getLocation();
        if (location) {
            document.getElementById("city-select").value = location.id;
        }
    } catch (error) {
        console.error("Error initializing popup:", error);
        showStatus("Error loading prayer times", "error");
    }
}

function setupEventListeners() {
    // City selection change
    document.getElementById("city-select").addEventListener("change", async (e) => {
        const cityId = e.target.value;
        if (cityId) {
            showStatus("Updating location...", "info");
            try {
                await chrome.runtime.sendMessage({
                    action: "changeLocation",
                    cityId: cityId,
                });

                // Refresh popup after location change
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } catch (error) {
                showStatus("Error changing location", "error");
            }
        }
    });

    // Refresh button
    document.getElementById("refresh-btn").addEventListener("click", async () => {
        showStatus("Refreshing...", "info");
        try {
            await chrome.runtime.sendMessage({
                action: "refreshPrayerTimes",
            });

            // Refresh popup after refresh
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } catch (error) {
            showStatus("Error refreshing", "error");
        }
    });

    // Handle upcoming notification messages
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === "showUpcomingNotification") {
            showUpcomingNotification(request.prayerName);
        }
    });
}

function displayPrayerTimes(prayerData) {
    const { times } = prayerData;

    // Update each prayer time
    document.getElementById("imsak-time").textContent = times.imsak || "--:--";
    document.getElementById("subuh-time").textContent = times.subuh || "--:--";
    document.getElementById("terbit-time").textContent = times.terbit || "--:--";
    document.getElementById("dhuha-time").textContent = times.dhuha || "--:--";
    document.getElementById("dzuhur-time").textContent = times.dzuhur || "--:--";
    document.getElementById("ashar-time").textContent = times.ashar || "--:--";
    document.getElementById("maghrib-time").textContent = times.maghrib || "--:--";
    document.getElementById("isya-time").textContent = times.isya || "--:--";

    // Update location display
    document.getElementById("location-display").textContent = prayerData.location.name;
}

function updateNextPrayer(prayerData) {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const { times } = prayerData;

    // Define prayer order
    const prayers = [
        { name: "subuh", time: parseTime(times.subuh) },
        { name: "dzuhur", time: parseTime(times.dzuhur) },
        { name: "ashar", time: parseTime(times.ashar) },
        { name: "maghrib", time: parseTime(times.maghrib) },
        { name: "isya", time: parseTime(times.isya) },
    ];

    // Find next prayer
    let nextPrayer = null;
    for (const prayer of prayers) {
        if (prayer.time > currentTime) {
            nextPrayer = prayer;
            break;
        }
    }

    if (nextPrayer) {
        document.getElementById("next-prayer-name").textContent = getPrayerDisplayName(nextPrayer.name);
        document.getElementById("next-prayer-time").textContent = formatTime(nextPrayer.time);

        // Calculate countdown
        const minutesLeft = nextPrayer.time - currentTime;
        const hours = Math.floor(minutesLeft / 60);
        const minutes = minutesLeft % 60;
        document.getElementById("countdown").textContent = `${hours} jam ${minutes} menit lagi`;
    } else {
        // All prayers done for today, next is subuh tomorrow
        document.getElementById("next-prayer-name").textContent = "Subuh";
        document.getElementById("next-prayer-time").textContent = times.subuh;
        document.getElementById("countdown").textContent = "Besok pagi";
    }
}

function startCountdownTimer() {
    setInterval(async () => {
        const prayerData = await getPrayerData();
        if (prayerData) {
            updateNextPrayer(prayerData);
        }
    }, 60000); // Update every minute
}

function showUpcomingNotification(prayerName) {
    const notification = document.createElement("div");
    notification.className = "upcoming-notification";
    notification.innerHTML = `
    <div class="notification-content">
      <span class="notification-icon">⏰</span>
      <span class="notification-text">Sholat ${getPrayerDisplayName(prayerName)} sebentar lagi</span>
    </div>
  `;

    document.body.appendChild(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function showStatus(message, type = "info") {
    const statusEl = document.getElementById("status-message");
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;
}

// Utility functions
function parseTime(timeString) {
    if (!timeString) return 0;
    const [hours, minutes] = timeString.split(":").map(Number);
    return hours * 60 + minutes;
}

function formatTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

function getPrayerDisplayName(prayerName) {
    const names = {
        imsak: "Imsak",
        subuh: "Shubuh",
        terbit: "Terbit",
        dhuha: "Dhuha",
        dzuhur: "Dzuhur",
        ashar: "Ashar",
        maghrib: "Maghrib",
        isya: "Isya",
    };
    return names[prayerName] || prayerName;
}

async function getPrayerData() {
    return new Promise((resolve) => {
        chrome.storage.sync.get(["prayerData"], (result) => {
            resolve(result.prayerData || null);
        });
    });
}

async function getLocation() {
    return new Promise((resolve) => {
        chrome.storage.sync.get(["location"], (result) => {
            resolve(result.location || null);
        });
    });
}

// Load city list
async function loadCityList() {
    try {
        const response = await fetch("https://api.myquran.com/v3/sholat/kabkota/semua");
        const data = await response.json();

        if (data.status && data.data) {
            const select = document.getElementById("city-select");
            select.innerHTML = '<option value="">Pilih Kota...</option>';

            data.data.forEach((city) => {
                const option = document.createElement("option");
                option.value = city.id;
                option.textContent = `${city.lokasi}`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error("Error loading city list:", error);
    }
}
```

## 3. Popup HTML Structure

```html
<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Jadwal Sholat</title>
        <link rel="stylesheet" href="popup.css" />
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Jadwal Sholat</h1>
                <div class="location-info">
                    <span id="location-display">Memuat...</span>
                </div>
            </div>

            <div class="prayer-times">
                <div class="prayer-item" data-prayer="imsak">
                    <span class="prayer-name">Imsak</span>
                    <span class="prayer-time" id="imsak-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="subuh">
                    <span class="prayer-name">Shubuh</span>
                    <span class="prayer-time" id="subuh-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="terbit">
                    <span class="prayer-name">Terbit</span>
                    <span class="prayer-time" id="terbit-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="dhuha">
                    <span class="prayer-name">Dhuha</span>
                    <span class="prayer-time" id="dhuha-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="dzuhur">
                    <span class="prayer-name">Dzuhur</span>
                    <span class="prayer-time" id="dzuhur-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="ashar">
                    <span class="prayer-name">Ashar</span>
                    <span class="prayer-time" id="ashar-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="maghrib">
                    <span class="prayer-name">Maghrib</span>
                    <span class="prayer-time" id="maghrib-time">--:--</span>
                </div>

                <div class="prayer-item" data-prayer="isya">
                    <span class="prayer-name">Isya</span>
                    <span class="prayer-time" id="isya-time">--:--</span>
                </div>
            </div>

            <div class="next-prayer">
                <div class="next-label">Sholat Berikutnya:</div>
                <div class="next-info">
                    <span class="next-name" id="next-prayer-name">-</span>
                    <span class="next-time" id="next-prayer-time">--:--</span>
                    <span class="countdown" id="countdown">-</span>
                </div>
            </div>

            <div class="controls">
                <select id="city-select">
                    <option value="">Memuat kota...</option>
                </select>
                <button id="refresh-btn">Refresh</button>
            </div>

            <div class="status" id="status-message"></div>
        </div>

        <script src="popup.js"></script>
    </body>
</html>
```

## 4. CSS Styling (Minimal as Requested)

```css
/* popup.css - Minimal styling for clean interface */

* {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

body {
    width: 350px;
    height: 500px;
    background: #f8f9fa;
    color: #333;
    font-size: 14px;
}

.container {
    padding: 20px;
    height: 100%;
    display: flex;
    flex-direction: column;
}

.header {
    margin-bottom: 20px;
    text-align: center;
}

.header h1 {
    font-size: 18px;
    font-weight: 600;
    color: #2c3e50;
    margin-bottom: 10px;
}

.location-info {
    font-size: 12px;
    color: #666;
    background: white;
    padding: 8px 12px;
    border-radius: 6px;
    border: 1px solid #e1e5e9;
}

.prayer-times {
    flex: 1;
    background: white;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 15px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.prayer-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid #eee;
}

.prayer-item:last-child {
    border-bottom: none;
}

.prayer-name {
    font-weight: 500;
    color: #444;
}

.prayer-time {
    font-weight: 600;
    font-size: 16px;
    color: #2c3e50;
}

.next-prayer {
    background: white;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 15px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.next-label {
    font-size: 12px;
    color: #666;
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.next-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.next-name {
    font-size: 16px;
    font-weight: 600;
    color: #2c3e50;
}

.next-time {
    font-size: 14px;
    color: #444;
}

.countdown {
    font-size: 12px;
    color: #666;
    font-style: italic;
}

.controls {
    display: flex;
    gap: 10px;
    margin-bottom: 15px;
}

select,
button {
    flex: 1;
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 6px;
    background: white;
    font-size: 12px;
    cursor: pointer;
    transition: border-color 0.2s;
}

select:focus,
button:focus {
    outline: none;
    border-color: #007bff;
}

button {
    background: #007bff;
    color: white;
    border: none;
}

button:hover {
    background: #0056b3;
}

.status {
    font-size: 12px;
    text-align: center;
    min-height: 20px;
}

.status.info {
    color: #17a2b8;
}

.status.error {
    color: #dc3545;
}

.status.success {
    color: #28a745;
}

/* Upcoming notification styles */
.upcoming-notification {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    background: #fff3cd;
    border: 1px solid #ffeaa7;
    padding: 10px;
    text-align: center;
    z-index: 1000;
    animation: slideDown 0.3s ease-in-out;
}

.notification-content {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
}

.notification-icon {
    font-size: 16px;
}

.notification-text {
    font-weight: 500;
    color: #856404;
}

@keyframes slideDown {
    from {
        transform: translateY(-100%);
        opacity: 0;
    }
    to {
        transform: translateY(0);
        opacity: 1;
    }
}

/* Responsive adjustments */
@media (max-width: 360px) {
    body {
        width: 320px;
    }

    .prayer-item {
        padding: 8px 0;
    }

    .prayer-time {
        font-size: 14px;
    }
}
```

## 5. Settings Page (options.js)

```javascript
// options.js - Settings page logic

document.addEventListener("DOMContentLoaded", async () => {
    await loadSettings();
    setupEventListeners();
});

async function loadSettings() {
    try {
        const data = await chrome.storage.sync.get(["settings"]);
        const settings = data.settings || getDefaultSettings();

        // Populate form fields
        document.getElementById("auto-refresh").checked = settings.autoRefresh;

        // Populate notification settings
        Object.keys(settings.notifications.prayers).forEach((prayer) => {
            const checkbox = document.getElementById(`notify-${prayer}`);
            if (checkbox) {
                checkbox.checked = settings.notifications.prayers[prayer];
            }
        });

        // Set advance time
        document.getElementById("advance-time").value = settings.notifications.advanceTime;
    } catch (error) {
        console.error("Error loading settings:", error);
    }
}

function setupEventListeners() {
    // Auto-refresh toggle
    document.getElementById("auto-refresh").addEventListener("change", async (e) => {
        const settings = await getSettings();
        settings.autoRefresh = e.target.checked;
        await saveSettings(settings);
    });

    // Notification checkboxes
    const prayerCheckboxes = document.querySelectorAll('input[name="notifications"]');
    prayerCheckboxes.forEach((checkbox) => {
        checkbox.addEventListener("change", async (e) => {
            const settings = await getSettings();
            settings.notifications.prayers[e.target.value] = e.target.checked;
            await saveSettings(settings);
        });
    });

    // Advance time input
    document.getElementById("advance-time").addEventListener("change", async (e) => {
        const settings = await getSettings();
        settings.notifications.advanceTime = parseInt(e.target.value);
        await saveSettings(settings);

        // Recalculate notifications
        await chrome.runtime.sendMessage({ action: "recalculateNotifications" });
    });

    // Reset to defaults
    document.getElementById("reset-defaults").addEventListener("click", async () => {
        const defaults = getDefaultSettings();
        await saveSettings(defaults);
        await loadSettings();
        showStatus("Settings reset to defaults", "success");
    });
}

async function saveSettings(settings) {
    try {
        await chrome.storage.sync.set({ settings });
        showStatus("Settings saved", "success");
    } catch (error) {
        console.error("Error saving settings:", error);
        showStatus("Error saving settings", "error");
    }
}

function getDefaultSettings() {
    return {
        notifications: {
            enabled: true,
            advanceTime: 15,
            prayers: {
                subuh: true,
                dzuhur: true,
                ashar: true,
                maghrib: true,
                isya: true,
            },
        },
        autoRefresh: true,
    };
}

async function getSettings() {
    const data = await chrome.storage.sync.get(["settings"]);
    return data.settings || getDefaultSettings();
}

function showStatus(message, type) {
    const statusEl = document.getElementById("status-message");
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;

    // Auto-hide after 3 seconds
    setTimeout(() => {
        statusEl.textContent = "";
        statusEl.className = "status";
    }, 3000);
}
```

This comprehensive code structure provides all the necessary functionality for your Firefox extension with clean, maintainable code that follows best practices.
