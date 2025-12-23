// popup.js - Popup interface logic

document.addEventListener('DOMContentLoaded', async () => {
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
      document.getElementById('location-display').textContent = prayerData.location.name;
    }
    
    // Load city list
    await loadCityList();
    
    // Set current location in dropdown
    const location = await getLocation();
    if (location) {
      document.getElementById('city-select').value = location.id;
    }
    
  } catch (error) {
    console.error('Error initializing popup:', error);
    showStatus('Error loading prayer times', 'error');
  }
}

function setupEventListeners() {
  // City selection change
  document.getElementById('city-select').addEventListener('change', async (e) => {
    const cityId = e.target.value;
    if (cityId) {
      showStatus('Updating location...', 'info');
      try {
        await chrome.runtime.sendMessage({
          action: 'changeLocation',
          cityId: cityId
        });
        
        // Refresh popup after location change
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } catch (error) {
        showStatus('Error changing location', 'error');
      }
    }
  });
  
  // Refresh button
  document.getElementById('refresh-btn').addEventListener('click', async () => {
    showStatus('Refreshing...', 'info');
    try {
      await chrome.runtime.sendMessage({
        action: 'refreshPrayerTimes'
      });
      
      // Refresh popup after refresh
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      showStatus('Error refreshing', 'error');
    }
  });
  
  // Handle upcoming notification messages
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'showUpcomingNotification') {
      showUpcomingNotification(request.prayerName);
    }
  });
}

function displayPrayerTimes(prayerData) {
  const { times } = prayerData;
  
  // Update each prayer time
  document.getElementById('imsak-time').textContent = times.imsak || '--:--';
  document.getElementById('subuh-time').textContent = times.subuh || '--:--';
  document.getElementById('terbit-time').textContent = times.terbit || '--:--';
  document.getElementById('dhuha-time').textContent = times.dhuha || '--:--';
  document.getElementById('dzuhur-time').textContent = times.dzuhur || '--:--';
  document.getElementById('ashar-time').textContent = times.ashar || '--:--';
  document.getElementById('maghrib-time').textContent = times.maghrib || '--:--';
  document.getElementById('isya-time').textContent = times.isya || '--:--';
}

function updateNextPrayer(prayerData) {
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const { times } = prayerData;
  
  // Define prayer order
  const prayers = [
    { name: 'subuh', time: parseTime(times.subuh) },
    { name: 'dzuhur', time: parseTime(times.dzuhur) },
    { name: 'ashar', time: parseTime(times.ashar) },
    { name: 'maghrib', time: parseTime(times.maghrib) },
    { name: 'isya', time: parseTime(times.isya) }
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
    document.getElementById('next-prayer-name').textContent = getPrayerDisplayName(nextPrayer.name);
    document.getElementById('next-prayer-time').textContent = formatTime(nextPrayer.time);
    
    // Calculate countdown
    const minutesLeft = nextPrayer.time - currentTime;
    const hours = Math.floor(minutesLeft / 60);
    const minutes = minutesLeft % 60;
    document.getElementById('countdown').textContent = 
      `${hours} jam ${minutes} menit lagi`;
  } else {
    // All prayers done for today, next is subuh tomorrow
    document.getElementById('next-prayer-name').textContent = 'Subuh';
    document.getElementById('next-prayer-time').textContent = times.subuh;
    document.getElementById('countdown').textContent = 'Besok pagi';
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
  const notification = document.createElement('div');
  notification.className = 'upcoming-notification';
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

function showStatus(message, type = 'info') {
  const statusEl = document.getElementById('status-message');
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
}

// Utility functions
function parseTime(timeString) {
  if (!timeString) return 0;
  const [hours, minutes] = timeString.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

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
  return new Promise((resolve) => {
    chrome.storage.sync.get(['prayerData'], (result) => {
      resolve(result.prayerData || null);
    });
  });
}

async function getLocation() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['location'], (result) => {
      resolve(result.location || null);
    });
  });
}

// Load city list
async function loadCityList() {
  try {
    const response = await fetch('https://api.myquran.com/v3/sholat/kabkota/semua');
    const data = await response.json();
    
    if (data.status && data.data) {
      const select = document.getElementById('city-select');
      select.innerHTML = '<option value="">Pilih Kota...</option>';
      
      data.data.forEach(city => {
        const option = document.createElement('option');
        option.value = city.id;
        option.textContent = `${city.lokasi}`;
        select.appendChild(option);
      });
    }
  } catch (error) {
    console.error('Error loading city list:', error);
  }
}