// background.js - Core background functionality

// Constants
const API_BASE = 'https://api.myquran.com/v3/';
const STORAGE_KEYS = {
  PRAYER_DATA: 'prayerData',
  SETTINGS: 'settings',
  LOCATION: 'location'
};

// Initialize extension
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Jadwal Sholat extension installed');
  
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
        isya: true
      }
    },
    autoRefresh: true
  };
  
  await chrome.storage.sync.set({ settings: defaultSettings });
  
  // Try to get initial location and prayer times
  await initializePrayerData();
});

// Handle extension startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('Extension started up');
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
    console.error('Error initializing prayer data:', error);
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
        id: '58a2fc6ed39fd083f55d4182bf88826d', // Jakarta
        name: 'JAKARTA',
        province: 'DKI JAKARTA'
      };
    }
  } catch (error) {
    console.error('Error detecting location:', error);
  }
  
  return null;
}

// Fetch prayer times for a city
async function fetchPrayerTimes(cityId) {
  try {
    const response = await fetch(`${API_BASE}sholat/jadwal/${cityId}/today`);
    const data = await response.json();
    
    if (data.status && data.data && data.data.jadwal) {
      const today = new Date().toISOString().split('T')[0];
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
          isya: prayerTimes.isya
        },
        location: {
          id: data.data.id,
          name: data.data.kabko,
          province: data.data.prov
        }
      };
      
      await chrome.storage.sync.set({ prayerData });
      
      // Schedule notifications
      schedulePrayerNotifications(prayerData);
      
      return prayerData;
    }
  } catch (error) {
    console.error('Error fetching prayer times:', error);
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
    { name: 'subuh', time: times.subuh },
    { name: 'dzuhur', time: times.dzuhur },
    { name: 'ashar', time: times.ashar },
    { name: 'maghrib', time: times.maghrib },
    { name: 'isya', time: times.isya }
  ];
  
  prayers.forEach(prayer => {
    const [hours, minutes] = prayer.time.split(':').map(Number);
    const prayerTime = new Date(today);
    prayerTime.setHours(hours, minutes, 0, 0);
    
    // Schedule main notification at prayer time
    chrome.alarms.create(`${prayer.name}_adzan`, {
      when: prayerTime.getTime()
    });
    
    // Schedule advance notification
    const advanceTime = new Date(prayerTime.getTime() - (prayerData.settings?.notifications?.advanceTime || 15) * 60000);
    chrome.alarms.create(`${prayer.name}_upcoming`, {
      when: advanceTime.getTime()
    });
  });
}

// Handle alarms
chrome.alarms.onAlarm.addListener(async (alarm) => {
  const alarmName = alarm.name;
  
  if (alarmName.endsWith('_adzan')) {
    const prayerName = alarmName.replace('_adzan', '');
    await showAdzanNotification(prayerName);
  } else if (alarmName.endsWith('_upcoming')) {
    const prayerName = alarmName.replace('_upcoming', '');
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
    type: 'basic',
    iconUrl: 'assets/icon48.png',
    title: `Waktu ${getPrayerDisplayName(prayerName)}`,
    message: `Sudah tiba waktu ${getPrayerDisplayName(prayerName)} (${prayerTime}) di ${prayerData.location.name}`,
    priority: 2
  });
}

// Show upcoming prayer notification (popup notification)
async function showUpcomingNotification(prayerName) {
  // Send message to popup to show notification
  chrome.runtime.sendMessage({
    action: 'showUpcomingNotification',
    prayerName: prayerName
  });
}

// Schedule daily refresh
function scheduleDailyRefresh() {
  // Schedule refresh for next day at 12:00 AM
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  
  chrome.alarms.create('daily_refresh', {
    when: tomorrow.getTime(),
    periodInMinutes: 24 * 60 // Repeat daily
  });
}

// Utility functions
function getPrayerDisplayName(prayerName) {
  const names = {
    imsak: 'Imsak',
    subuh: 'Shubuh',
    terbit: 'Terbit',
    dhuha: 'Dhuha',
    dzuhur: 'Dzuhur',
    ashar: 'Ashar',
    maghrib: 'Maghrib',
    isya: 'Isya'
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
  if (request.action === 'refreshPrayerTimes') {
    const prayerData = await getPrayerData();
    if (prayerData && prayerData.location) {
      await fetchPrayerTimes(prayerData.location.id);
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'No location set' });
    }
  } else if (request.action === 'changeLocation') {
    const { cityId } = request;
    await fetchPrayerTimes(cityId);
    sendResponse({ success: true });
  }
});