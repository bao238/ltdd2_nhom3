import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  SENSORS: '@smart_iot_sensors',
  GATE: '@smart_iot_gate',
  ALERTS: '@smart_iot_alerts',
  SETTINGS: '@smart_iot_settings',
  RFID_LABELS: '@smart_iot_rfid_labels',
};

// Tạo key lưu trữ theo từng người dùng (mặc định 'guest' khi chưa bật đăng nhập)
const getScopedKey = (baseKey, userId = 'guest') => {
  if (!userId || userId === 'guest') return baseKey;
  return `${baseKey}_${userId}`;
};

export const StorageService = {
  async saveSensors(sensors, userId = 'guest') {
    try {
      await AsyncStorage.setItem(getScopedKey(STORAGE_KEYS.SENSORS, userId), JSON.stringify(sensors));
    } catch (e) {
      console.warn('Error saving sensors to storage', e);
    }
  },

  async getSensors(userId = 'guest') {
    try {
      const data = await AsyncStorage.getItem(getScopedKey(STORAGE_KEYS.SENSORS, userId));
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.warn('Error getting sensors from storage', e);
      return null;
    }
  },

  async saveGateState(gateState, userId = 'guest') {
    try {
      await AsyncStorage.setItem(getScopedKey(STORAGE_KEYS.GATE, userId), JSON.stringify(gateState));
    } catch (e) {
      console.warn('Error saving gate state to storage', e);
    }
  },

  async getGateState(userId = 'guest') {
    try {
      const data = await AsyncStorage.getItem(getScopedKey(STORAGE_KEYS.GATE, userId));
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.warn('Error getting gate state from storage', e);
      return null;
    }
  },

  async saveAlerts(alerts, userId = 'guest') {
    try {
      await AsyncStorage.setItem(getScopedKey(STORAGE_KEYS.ALERTS, userId), JSON.stringify(alerts));
    } catch (e) {
      console.warn('Error saving alerts to storage', e);
    }
  },

  async getAlerts(userId = 'guest') {
    try {
      const data = await AsyncStorage.getItem(getScopedKey(STORAGE_KEYS.ALERTS, userId));
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.warn('Error getting alerts from storage', e);
      return null;
    }
  },

  async saveSettings(settings, userId = 'guest') {
    try {
      await AsyncStorage.setItem(getScopedKey(STORAGE_KEYS.SETTINGS, userId), JSON.stringify(settings));
    } catch (e) {
      console.warn('Error saving settings to storage', e);
    }
  },

  async getSettings(userId = 'guest') {
    try {
      const data = await AsyncStorage.getItem(getScopedKey(STORAGE_KEYS.SETTINGS, userId));
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.warn('Error getting settings from storage', e);
      return null;
    }
  },

  // Lưu ánh xạ UID -> Tên hiển thị thân thiện cho danh sách thẻ RFID
  async saveRfidLabels(labels, userId = 'guest') {
    try {
      await AsyncStorage.setItem(getScopedKey(STORAGE_KEYS.RFID_LABELS, userId), JSON.stringify(labels));
    } catch (e) {
      console.warn('Error saving RFID labels to storage', e);
    }
  },

  // Đọc lại ánh xạ tên thẻ RFID đã lưu trên thiết bị
  async getRfidLabels(userId = 'guest') {
    try {
      const data = await AsyncStorage.getItem(getScopedKey(STORAGE_KEYS.RFID_LABELS, userId));
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.warn('Error getting RFID labels from storage', e);
      return null;
    }
  },

  async clearAll() {
    try {
      await AsyncStorage.clear();
    } catch (e) {
      console.warn('Error clearing storage', e);
    }
  },
};
