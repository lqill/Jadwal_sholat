// options.js - Settings page logic

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  setupEventListeners();
});

async function loadSettings() {
  try {
    const data = await chrome.storage.sync.get(['settings']);
    const settings = data.settings || getDefaultSettings();
    
    // Populate form fields
    document.getElementById('auto-refresh').checked = settings.autoRefresh;
    document.getElementById('notifications-enabled').checked = settings.notifications.enabled;
    
    // Populate notification settings
    Object.keys(settings.notifications.prayers).forEach(prayer => {
      const checkbox = document.getElementById(`notify-${prayer}`);
      if (checkbox) {
        checkbox.checked = settings.notifications.prayers[prayer];
      }
    });
    
    // Set advance time
    document.getElementById('advance-time').value = settings.notifications.advanceTime;
    
  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

function setupEventListeners() {
  // Auto-refresh toggle
  document.getElementById('auto-refresh').addEventListener('change', async (e) => {
    const settings = await getSettings();
    settings.autoRefresh = e.target.checked;
    await saveSettings(settings);
  });
  
  // Notifications enabled toggle
  document.getElementById('notifications-enabled').addEventListener('change', async (e) => {
    const settings = await getSettings();
    settings.notifications.enabled = e.target.checked;
    await saveSettings(settings);
  });
  
  // Notification checkboxes
  const prayerCheckboxes = document.querySelectorAll('input[name="notifications"]');
  prayerCheckboxes.forEach(checkbox => {
    checkbox.addEventListener('change', async (e) => {
      const settings = await getSettings();
      settings.notifications.prayers[e.target.value] = e.target.checked;
      await saveSettings(settings);
    });
  });
  
  // Advance time input
  document.getElementById('advance-time').addEventListener('change', async (e) => {
    const settings = await getSettings();
    settings.notifications.advanceTime = parseInt(e.target.value);
    await saveSettings(settings);
    
    // Recalculate notifications
    await chrome.runtime.sendMessage({ action: 'recalculateNotifications' });
  });
  
  // Reset to defaults
  document.getElementById('reset-defaults').addEventListener('click', async () => {
    const defaults = getDefaultSettings();
    await saveSettings(defaults);
    await loadSettings();
    showStatus('Settings reset to defaults', 'success');
  });
}

async function saveSettings(settings) {
  try {
    await chrome.storage.sync.set({ settings });
    showStatus('Settings saved', 'success');
  } catch (error) {
    console.error('Error saving settings:', error);
    showStatus('Error saving settings', 'error');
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
        isya: true
      }
    },
    autoRefresh: true
  };
}

async function getSettings() {
  const data = await chrome.storage.sync.get(['settings']);
  return data.settings || getDefaultSettings();
}

function showStatus(message, type) {
  const statusEl = document.getElementById('status-message');
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  
  // Auto-hide after 3 seconds
  setTimeout(() => {
    statusEl.textContent = '';
    statusEl.className = 'status';
  }, 3000);
}