import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { INITIAL_SENSORS, INITIAL_GATE_STATE, SENSOR_TYPES } from '../constants/initialSensors';
import { StorageService } from '../services/storageService';

const IoTContext = createContext(null);

export const DEFAULT_FIREBASE_URL = 'https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app';
export const DEFAULT_LAN_URL = 'http://192.168.1.6';

// Ánh xạ khóa 3 đèn LED trong App sang khóa JSON đồng bộ với ESP32 và Firebase
const LED_KEYS = ['sound', 'pir', 'flame'];

// Tạo danh sách thông báo khởi tạo mặc định (tái sử dụng khi đặt lại cấu hình)
const createInitialAlerts = () => [
  {
    id: 'alert_initial',
    title: 'Hệ thống sẵn sàng',
    message: 'Các thiết bị chiếu sáng, cổng ra vào và cảm biến nhà thông minh đã sẵn sàng.',
    type: 'info',
    time: '08:00',
    date: 'Hôm nay',
  },
];

// Nhãn hiển thị mặc định cho 2 thẻ khởi tạo ban đầu (có thể đổi tên hoặc xóa hoàn toàn trên App)
const DEFAULT_RFID_LABELS = {
  '620F0307': 'Thẻ mặc định 1',
  '239A6C06': 'Thẻ mặc định 2',
};

// Chuẩn hóa mã UID thẻ RFID thành chuỗi HEX chữ hoa (4..20 ký tự), trả về '' nếu không hợp lệ
export const normalizeRfidUid = (raw) => {
  if (raw === null || raw === undefined) return '';
  const cleaned = String(raw).trim().toUpperCase().replace(/[^0-9A-F]/g, '');
  if (cleaned.length < 4 || cleaned.length > 20) return '';
  return cleaned;
};

// So sánh nhanh 2 mảng danh sách UID thẻ RFID
const areUidArraysEqual = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

// Trạng thái RFID mặc định khi khởi tạo hoặc đặt lại
const INITIAL_RFID_INFO = {
  lastUid: '',
  masterUid: '',
  lastScanTime: '',
  isValid: false,
  lastScanSeq: 0,
  cards: [],
  enrolling: false,
  enrollLeftSec: 0,
  lastEnrolledUid: '',
  lastEnrollSeq: 0,
  maxCards: 15,
};

// Cấu hình mạng mặc định
const DEFAULT_NETWORK_CONFIG = {
  hardwareServerUrl: DEFAULT_LAN_URL,
  isConnected: false,
  useFirebase: true,
  firebaseUrl: DEFAULT_FIREBASE_URL,
};

// Chuẩn hóa địa chỉ LAN ESP32: loại bỏ cổng :5000 cũ, bỏ dấu '/' cuối và tự thêm 'http://' nếu chỉ nhập IP trần
const normalizeLanUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const cleaned = rawUrl.trim().replace(':5000', '').replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  return `http://${cleaned}`;
};

// Chuyển đổi số an toàn, bảo toàn giá trị 0 thay vì bị toán tử || ghi đè
const parseFiniteNumber = (val, fallback) => {
  if (val === '' || val === null || val === undefined) return fallback;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const IoTProvider = ({ children }) => {
  // Danh sách các cảm biến phần cứng thực tế và cảm biến mở rộng
  const [sensors, setSensors] = useState(INITIAL_SENSORS);
  // Trạng thái kiểm soát cổng ra vào (Servo SG90 & RFID RC522)
  const [gateState, setGateState] = useState(INITIAL_GATE_STATE);
  // Trạng thái giàn phơi quần áo thông minh (giữ tương thích state cũ)
  const [isClothesOut, setIsClothesOut] = useState(false);
  // Danh sách nhật ký cảnh báo và thông báo hệ thống
  const [alerts, setAlerts] = useState(createInitialAlerts);
  // Trạng thái kết nối với phần cứng ESP32
  const [isHardwareConnected, setIsHardwareConnected] = useState(false);
  // Nguồn kết nối đang hoạt động (Wi-Fi LAN hoặc Cloud Live)
  const [connectionSource, setConnectionSource] = useState('Chờ thiết bị');
  // Độ trễ đồng bộ gần nhất (ms), làm tròn và lọc nhiễu để tránh re-render liên tục
  const [lastSyncLatencyMs, setLastSyncLatencyMs] = useState(null);
  // Trạng thái độc lập của 3 đèn LED: sound (GPIO 14/2), pir (GPIO 33), flame (GPIO 25)
  const [sensorLeds, setSensorLeds] = useState({
    sound: false,
    pir: false,
    flame: false,
  });
  // Giữ biến isLightOn đồng bộ với Đèn 1 (sound/light) để tương thích các màn hình khác
  const isLightOn = sensorLeds.sound;

  // Thông tin thẻ RFID RC522, danh sách thẻ động và trạng thái chế độ học thẻ
  const [rfidInfo, setRfidInfo] = useState(INITIAL_RFID_INFO);
  // Tên hiển thị thân thiện cho từng mã UID thẻ RFID (đồng bộ AsyncStorage + Firebase)
  const [rfidLabels, setRfidLabels] = useState(DEFAULT_RFID_LABELS);
  // Địa chỉ IP của ESP32 tự động nhận diện từ Firebase Cloud
  const [detectedEsp32Ip, setDetectedEsp32Ip] = useState(null);
  // Cấu hình mạng kết nối Firebase Cloud và Web Server ESP32 LAN
  const [networkConfig, setNetworkConfig] = useState(DEFAULT_NETWORK_CONFIG);

  // Các ref giữ giá trị mới nhất để thao tác chạm phản hồi tức thì, không bị closure cũ
  const autoCloseTimerRef = useRef(null);
  const lastAlertTimes = useRef({});
  const sensorsRef = useRef(sensors);
  const sensorLedsRef = useRef(sensorLeds);
  const gateStateRef = useRef(gateState);
  const rfidInfoRef = useRef(rfidInfo);
  const rfidLabelsRef = useRef(rfidLabels);
  const detectedEsp32IpRef = useRef(detectedEsp32Ip);
  const networkConfigRef = useRef(networkConfig);

  // Ghi nhận mốc updatedAt gần nhất từ phần cứng ESP32 để phân biệt gói phản hồi thật với gói tự dội từ PATCH
  const lastHardwareUpdatedAtRef = useRef(null);
  // Tham chiếu hàm fetchOnce hiện tại để hỗ trợ kéo-để-làm-mới (pull-to-refresh)
  const fetchOnceRef = useRef(null);

  // Chống chạm đúp vô tình trong 90ms riêng cho từng công tắc đèn và cổng
  const lastLedClickRef = useRef({ sound: 0, pir: 0, flame: 0, all: 0 });
  const lastGateClickRef = useRef(0);

  // Khóa đồng bộ thông minh theo từng thiết bị (2.6s hoặc tự mở khóa sớm khi ESP32 trả updatedAt mới khớp trạng thái)
  const pendingLedsRef = useRef({
    sound: null, // { value: boolean, expiresAt: number, dispatchedUpdatedAt: number | null }
    pir: null,
    flame: null,
  });
  const pendingGateRef = useRef(null);
  // Khóa đồng bộ chống giật cho danh sách thẻ RFID và chế độ học thẻ mới
  const pendingRfidCardsRef = useRef(null); // { cards: string[], expiresAt: number, dispatchedUpdatedAt: number | null }
  const pendingRfidEnrollRef = useRef(null); // { value: boolean, expiresAt: number, dispatchedUpdatedAt: number | null }
  // Giữ tên thẻ người dùng nhập trước khi quẹt học thẻ để tự gắn nhãn ngay khi ESP32 học xong
  const pendingEnrollLabelRef = useRef('');
  // Đánh dấu đã nhận gói telemetry đầu tiên để tránh phát lại cảnh báo/log cho lượt quẹt cũ trước khi mở App
  const hasHydratedRfidSeqRef = useRef(false);

  // Bộ đệm telemetry mới nhất phục vụ ghép mảnh dữ liệu từ Firebase SSE (EventSource)
  const latestTelemetryRef = useRef({});

  // Cập nhật các ref đồng bộ với state hiện tại
  useEffect(() => {
    sensorsRef.current = sensors;
  }, [sensors]);

  useEffect(() => {
    sensorLedsRef.current = sensorLeds;
  }, [sensorLeds]);

  useEffect(() => {
    gateStateRef.current = gateState;
  }, [gateState]);

  useEffect(() => {
    rfidInfoRef.current = rfidInfo;
  }, [rfidInfo]);

  useEffect(() => {
    rfidLabelsRef.current = rfidLabels;
  }, [rfidLabels]);

  // Đếm ngược mượt mỗi giây trên giao diện khi ESP32 đang mở chế độ học thẻ mới (30s)
  const isEnrollCountdownActive = Boolean(rfidInfo.enrolling && rfidInfo.enrollLeftSec > 0);
  useEffect(() => {
    if (!isEnrollCountdownActive) return;
    const timer = setInterval(() => {
      setRfidInfo(prev => {
        if (!prev.enrolling) return prev;
        if (prev.enrollLeftSec <= 1) {
          const next = { ...prev, enrolling: false, enrollLeftSec: 0 };
          rfidInfoRef.current = next;
          return next;
        }
        const next = { ...prev, enrollLeftSec: prev.enrollLeftSec - 1 };
        rfidInfoRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isEnrollCountdownActive]);

  useEffect(() => {
    detectedEsp32IpRef.current = detectedEsp32Ip;
  }, [detectedEsp32Ip]);

  useEffect(() => {
    networkConfigRef.current = networkConfig;
  }, [networkConfig]);

  // Dọn dẹp hẹn giờ tự động đóng cổng khi IoTProvider unmount để tránh rò rỉ bộ nhớ
  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
    };
  }, []);

  // Cập nhật độ trễ hiển thị chỉ khi chênh lệch >= 15ms (làm tròn bậc 5ms) để tránh re-render toàn cây
  const updateLatencyIfSignificant = useCallback((latencyMs) => {
    if (latencyMs === null || latencyMs === undefined || !Number.isFinite(latencyMs)) return;
    const roundedLatency = Math.max(1, Math.round(latencyMs / 5) * 5);
    setLastSyncLatencyMs(prev =>
      prev === null || Math.abs(prev - roundedLatency) >= 15 ? roundedLatency : prev
    );
  }, []);

  // Lấy địa chỉ LAN ESP32 chuẩn hóa: ưu tiên IP người dùng tự lưu, ngược lại dùng IP tự động phát hiện
  const getTargetLanUrl = useCallback(() => {
    const savedLan = normalizeLanUrl(networkConfigRef.current.hardwareServerUrl || '');
    const hasCustomSavedLan = Boolean(savedLan && savedLan !== DEFAULT_LAN_URL);
    if (hasCustomSavedLan) {
      return savedLan;
    }
    return normalizeLanUrl(detectedEsp32IpRef.current || savedLan || DEFAULT_LAN_URL);
  }, []);

  // Chuẩn hóa URL Firebase Realtime Database
  const getFirebaseUrl = useCallback(() => {
    return (networkConfigRef.current.firebaseUrl || DEFAULT_FIREBASE_URL).trim().replace(/\/+$/, '');
  }, []);

  // Tạo cảnh báo chống trùng lặp (giãn cách 20 giây cho cùng 1 cảm biến), không báo động đỏ cho PIR
  const checkAndPushAlert = useCallback((sensor, severity) => {
    if (!sensor) return;
    // Phát hiện chuyển động PIR là hoạt động bình thường, không đẩy cảnh báo khẩn cấp màu đỏ
    if (sensor.type === SENSOR_TYPES.MOTION || sensor.id === 'sensor_motion') return;

    const now = Date.now();
    const lastTime = lastAlertTimes.current[sensor.id] || 0;
    if (now - lastTime < 20000) return;
    lastAlertTimes.current[sensor.id] = now;

    const timeStr = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    // Định dạng đơn vị sạch sẽ, không sinh khoảng trắng kép khi sensor.unit rỗng
    const unitText = sensor.unit ? ` ${sensor.unit}` : '';
    const newAlert = {
      id: `alert_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: `Cảnh báo: ${sensor.name}`,
      message: `Chỉ số đạt mức ${sensor.value}${unitText} (${sensor.status}), vượt ngưỡng ${sensor.dangerThreshold}${unitText}.`,
      type: severity,
      time: timeStr,
      date: 'Vừa xong',
    };

    setAlerts(prev => [newAlert, ...prev.slice(0, 49)]);
  }, []);

  // Khôi phục dữ liệu đã lưu từ bộ nhớ máy khi mở ứng dụng
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      const savedSensors = await StorageService.getSensors();
      if (!isMounted) return;

      if (savedSensors && Array.isArray(savedSensors) && savedSensors.length > 0) {
        const cleanSensors = savedSensors.filter(
          s => s.id !== 'sensor_rain' && s.id !== 'sensor_water' && s.type !== SENSOR_TYPES.WATER
        );
        if (cleanSensors.length > 0) {
          const ensureSensor = (id, type) => {
            const exists = cleanSensors.some(s => s.id === id || s.type === type);
            if (!exists) {
              const def = INITIAL_SENSORS.find(s => s.id === id);
              if (def) cleanSensors.push(def);
            }
          };
          ensureSensor('sensor_flame', SENSOR_TYPES.FLAME);
          ensureSensor('sensor_motion', SENSOR_TYPES.MOTION);
          ensureSensor('sensor_sound', SENSOR_TYPES.SOUND);
          sensorsRef.current = cleanSensors;
          setSensors(cleanSensors);
        } else {
          sensorsRef.current = INITIAL_SENSORS;
          setSensors(INITIAL_SENSORS);
        }
      } else {
        sensorsRef.current = INITIAL_SENSORS;
        setSensors(INITIAL_SENSORS);
      }

      const savedGate = await StorageService.getGateState();
      if (!isMounted) return;
      if (savedGate) {
        const normalizedGate = {
          ...INITIAL_GATE_STATE,
          ...savedGate,
          logs: Array.isArray(savedGate.logs)
            ? savedGate.logs.map(log => ({
                ...log,
                action: typeof log?.action === 'string' ? log.action : 'Cập nhật cổng',
                method: typeof log?.method === 'string' ? log.method : 'Điều khiển qua App',
              }))
            : INITIAL_GATE_STATE.logs,
        };
        gateStateRef.current = normalizedGate;
        setGateState(normalizedGate);
      }

      const savedAlerts = await StorageService.getAlerts();
      if (!isMounted) return;
      if (savedAlerts && Array.isArray(savedAlerts)) {
        setAlerts(savedAlerts.slice(0, 50));
      }

      const savedSettings = await StorageService.getSettings();
      if (!isMounted) return;
      if (savedSettings && typeof savedSettings === 'object') {
        const normalizedLan = normalizeLanUrl(savedSettings.hardwareServerUrl || '') || DEFAULT_LAN_URL;
        const rawFb = typeof savedSettings.firebaseUrl === 'string' ? savedSettings.firebaseUrl.trim() : '';
        // Chỉ thay URL Firebase nếu rỗng hoặc thuộc dự án cũ smart-iot-group3; bảo toàn URL tùy chỉnh hợp lệ
        const normalizedFb =
          !rawFb || rawFb.includes('smart-iot-group3') ? DEFAULT_FIREBASE_URL : rawFb.replace(/\/+$/, '');
        // Tôn trọng tùy chọn useFirebase người dùng đã lưu (chỉ mặc định true nếu chưa từng thiết lập)
        const resolvedUseFirebase =
          savedSettings.useFirebase === undefined ? true : Boolean(savedSettings.useFirebase);

        const nextConfig = {
          ...DEFAULT_NETWORK_CONFIG,
          ...savedSettings,
          hardwareServerUrl: normalizedLan,
          firebaseUrl: normalizedFb,
          useFirebase: resolvedUseFirebase,
        };
        networkConfigRef.current = nextConfig;
        setNetworkConfig(nextConfig);
      }

      const savedRfidLabels = await StorageService.getRfidLabels();
      if (!isMounted) return;
      if (savedRfidLabels && typeof savedRfidLabels === 'object') {
        const mergedLabels = { ...DEFAULT_RFID_LABELS, ...savedRfidLabels };
        rfidLabelsRef.current = mergedLabels;
        setRfidLabels(mergedLabels);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Tải đồng bộ tên hiển thị các thẻ RFID từ Firebase Cloud khi bật đồng bộ Cloud
  useEffect(() => {
    if (!networkConfig.useFirebase || !networkConfig.firebaseUrl) return;
    let isCancelled = false;
    const fbUrl = getFirebaseUrl();
    if (!fbUrl) return;

    fetch(`${fbUrl}/smart_home/rfid_labels.json`)
      .then(res => (res.ok ? res.json() : null))
      .then(remoteLabels => {
        if (isCancelled || !remoteLabels || typeof remoteLabels !== 'object') return;
        const nextLabels = { ...rfidLabelsRef.current };
        Object.entries(remoteLabels).forEach(([rawUid, rawName]) => {
          const uid = normalizeRfidUid(rawUid);
          if (uid && typeof rawName === 'string' && rawName.trim().length > 0) {
            nextLabels[uid] = rawName.trim();
          }
        });
        rfidLabelsRef.current = nextLabels;
        setRfidLabels(nextLabels);
        StorageService.saveRfidLabels(nextLabels);
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [networkConfig.useFirebase, networkConfig.firebaseUrl, getFirebaseUrl]);

  // Lưu cảm biến với debounce 2s để tối ưu hiệu năng
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveSensors(sensors);
    }, 2000);
    return () => clearTimeout(timer);
  }, [sensors]);

  // Lưu trạng thái cổng với debounce 1s
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveGateState(gateState);
    }, 1000);
    return () => clearTimeout(timer);
  }, [gateState]);

  // Lưu danh sách thông báo với debounce 1.5s
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveAlerts(alerts);
    }, 1500);
    return () => clearTimeout(timer);
  }, [alerts]);

  // Áp dụng telemetry từ ESP32 LAN hoặc Firebase Cloud kèm khóa chống giật riêng cho từng LED & cổng
  const applyIncomingTelemetry = useCallback(
    (data, activeSource, latencyMs = null, isHardwareSnapshot = true) => {
      if (!data || typeof data !== 'object') return;

      setIsHardwareConnected(prev => (prev ? prev : true));
      if (activeSource) {
        setConnectionSource(prev => (prev === activeSource ? prev : activeSource));
      }
      if (latencyMs !== null) {
        updateLatencyIfSignificant(latencyMs);
      }

      const now = Date.now();
      const incomingUpdatedAt = data.updatedAt;

      // 1. Đồng bộ trạng thái độc lập 3 đèn LED (sound/light, pir, flame) với khóa chống giật an toàn
      const incomingSound =
        data.led_sound !== undefined
          ? Boolean(data.led_sound)
          : data.light !== undefined
          ? Boolean(data.light)
          : undefined;
      const incomingPir = data.led_pir !== undefined ? Boolean(data.led_pir) : undefined;
      const incomingFlame = data.led_flame !== undefined ? Boolean(data.led_flame) : undefined;

      if (incomingSound !== undefined || incomingPir !== undefined || incomingFlame !== undefined) {
        const incomingMap = {
          sound: incomingSound,
          pir: incomingPir,
          flame: incomingFlame,
        };

        const currentLeds = sensorLedsRef.current;
        let nextLeds = currentLeds;
        let ledChanged = false;

        LED_KEYS.forEach(key => {
          const incomingVal = incomingMap[key];
          if (incomingVal === undefined) return;

          const pending = pendingLedsRef.current[key];
          if (pending && now < pending.expiresAt) {
            // Chỉ giải phóng khóa sớm khi nhận gói tin thật từ ESP32 có updatedAt mới và trạng thái khớp
            const hasFreshHardwareAck =
              isHardwareSnapshot &&
              incomingUpdatedAt !== undefined &&
              incomingUpdatedAt !== null &&
              incomingUpdatedAt !== pending.dispatchedUpdatedAt;
            if (incomingVal === pending.value && hasFreshHardwareAck) {
              pendingLedsRef.current[key] = null;
            }
            return;
          }

          pendingLedsRef.current[key] = null;
          if (incomingVal !== currentLeds[key]) {
            if (!ledChanged) {
              nextLeds = { ...currentLeds };
              ledChanged = true;
            }
            nextLeds[key] = incomingVal;
          }
        });

        if (ledChanged) {
          sensorLedsRef.current = nextLeds;
          setSensorLeds(nextLeds);
        }
      }

      // 2. Đồng bộ trạng thái giàn phơi (giữ tương thích)
      if (data.roof !== undefined) {
        const nextRoof = Boolean(data.roof);
        setIsClothesOut(prev => (prev === nextRoof ? prev : nextRoof));
      }

      // 3. Tự động lưu IP nội bộ của ESP32 từ gói tin telemetry
      if (data.ip && typeof data.ip === 'string' && data.ip.trim().length > 0) {
        const formattedIp = normalizeLanUrl(data.ip);
        if (formattedIp && detectedEsp32IpRef.current !== formattedIp) {
          detectedEsp32IpRef.current = formattedIp;
          setDetectedEsp32Ip(formattedIp);
        }
      }

      // 4. Đồng bộ danh sách thẻ RFID động, chế độ học thẻ và lượt quẹt thẻ gần nhất
      const hasRfidPayload =
        data.rfid !== undefined ||
        data.rfid_cards !== undefined ||
        data.rfid_enroll !== undefined ||
        data.rfid_seq !== undefined ||
        data.rfid_enroll_seq !== undefined ||
        data.master !== undefined;

      if (hasRfidPayload) {
        const prevRfid = rfidInfoRef.current;
        const nowTimeStr = new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });

        // 4a. Cập nhật danh sách thẻ động (tôn trọng khóa chống giật khi vừa gửi lệnh thêm/xóa thẻ)
        let nextCards = prevRfid.cards;
        if (Array.isArray(data.rfid_cards)) {
          const incomingCards = Array.from(
            new Set(data.rfid_cards.map(normalizeRfidUid).filter(Boolean))
          );
          const pendingCards = pendingRfidCardsRef.current;
          if (pendingCards && now < pendingCards.expiresAt) {
            const hasFreshHardwareAck =
              isHardwareSnapshot &&
              incomingUpdatedAt !== undefined &&
              incomingUpdatedAt !== null &&
              incomingUpdatedAt !== pendingCards.dispatchedUpdatedAt;
            if (hasFreshHardwareAck && areUidArraysEqual(incomingCards, pendingCards.cards)) {
              pendingRfidCardsRef.current = null;
              nextCards = incomingCards;
            }
          } else {
            pendingRfidCardsRef.current = null;
            nextCards = incomingCards;
          }
        } else if (prevRfid.cards.length === 0 && data.master) {
          // Tương thích tạm thời nếu mạch ESP32 chưa nạp bản firmware mới
          const fallbackMaster = normalizeRfidUid(data.master);
          if (fallbackMaster) nextCards = [fallbackMaster];
        }

        // 4b. Đồng bộ trạng thái chế độ học thẻ mới (30 giây); mở khóa ngay nếu ESP32 vừa học xong thẻ mới
        const incomingEnrollSeqCheck = parseFiniteNumber(data.rfid_enroll_seq, prevRfid.lastEnrollSeq);
        if (hasHydratedRfidSeqRef.current && incomingEnrollSeqCheck > prevRfid.lastEnrollSeq) {
          pendingRfidEnrollRef.current = null;
        }

        let nextEnrolling = prevRfid.enrolling;
        let nextEnrollLeftSec = prevRfid.enrollLeftSec;
        if (data.rfid_enroll !== undefined) {
          const incomingEnrolling = Boolean(data.rfid_enroll);
          const incomingLeft = Math.max(0, Math.round(parseFiniteNumber(data.rfid_enroll_left, incomingEnrolling ? 30 : 0)));
          const pendingEnroll = pendingRfidEnrollRef.current;
          if (pendingEnroll && now < pendingEnroll.expiresAt) {
            const hasFreshHardwareAck =
              isHardwareSnapshot &&
              incomingUpdatedAt !== undefined &&
              incomingUpdatedAt !== null &&
              incomingUpdatedAt !== pendingEnroll.dispatchedUpdatedAt;
            if (hasFreshHardwareAck && incomingEnrolling === pendingEnroll.value) {
              pendingRfidEnrollRef.current = null;
              nextEnrolling = incomingEnrolling;
              nextEnrollLeftSec = incomingEnrolling ? incomingLeft : 0;
            }
          } else {
            pendingRfidEnrollRef.current = null;
            nextEnrolling = incomingEnrolling;
            if (!incomingEnrolling) {
              nextEnrollLeftSec = 0;
            } else if (!prevRfid.enrolling || Math.abs(prevRfid.enrollLeftSec - incomingLeft) >= 3) {
              nextEnrollLeftSec = incomingLeft;
            }
          }
        }

        // 4c. Xử lý sự kiện đăng ký thẻ mới thành công từ ESP32 (kể cả khi quẹt vật lý trên đầu đọc)
        const incomingEnrollSeq = parseFiniteNumber(data.rfid_enroll_seq, prevRfid.lastEnrollSeq);
        const incomingEnrolledUid = normalizeRfidUid(data.rfid_enrolled || '');
        let nextEnrolledUid = prevRfid.lastEnrolledUid;
        let nextEnrollSeq = prevRfid.lastEnrollSeq;
        let didJustEnroll = false;

        if (
          hasHydratedRfidSeqRef.current &&
          incomingEnrollSeq > prevRfid.lastEnrollSeq &&
          incomingEnrolledUid
        ) {
          didJustEnroll = true;
          nextEnrolledUid = incomingEnrolledUid;
          nextEnrollSeq = incomingEnrollSeq;
          // Nếu người dùng đã nhập sẵn tên thẻ trước khi bấm Quẹt học thẻ -> tự động gắn tên vào UID mới
          const pendingName = (pendingEnrollLabelRef.current || '').trim();
          if (pendingName) {
            pendingEnrollLabelRef.current = '';
            const nextLabels = { ...rfidLabelsRef.current, [incomingEnrolledUid]: pendingName };
            rfidLabelsRef.current = nextLabels;
            setRfidLabels(nextLabels);
            StorageService.saveRfidLabels(nextLabels);
            const fbUrlNow = getFirebaseUrl();
            if (networkConfigRef.current.useFirebase && fbUrlNow) {
              fetch(`${fbUrlNow}/smart_home/rfid_labels.json`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [incomingEnrolledUid]: pendingName }),
              }).catch(() => {});
            }
          }
          const boundLabel = rfidLabelsRef.current[incomingEnrolledUid];
          setAlerts(prev => [
            {
              id: `alert_rfid_enroll_${now}`,
              title: 'Đã đăng ký thẻ RFID mới',
              message: `Thẻ ${boundLabel ? `${boundLabel} (${incomingEnrolledUid})` : incomingEnrolledUid} đã được thêm vào danh sách mở cổng.`,
              type: 'info',
              time: nowTimeStr,
              date: 'Vừa xong',
            },
            ...prev.slice(0, 49),
          ]);
        } else if (!hasHydratedRfidSeqRef.current) {
          nextEnrollSeq = incomingEnrollSeq;
          if (incomingEnrolledUid) nextEnrolledUid = incomingEnrolledUid;
        }

        // 4d. Xử lý lượt quẹt thẻ gần nhất (phát hiện cả trường hợp quẹt cùng 1 thẻ nhiều lần nhờ rfid_seq)
        const cleanUid = normalizeRfidUid(data.rfid || '');
        const incomingScanSeq = parseFiniteNumber(data.rfid_seq, prevRfid.lastScanSeq);
        const hasNewScan =
          (incomingScanSeq > prevRfid.lastScanSeq && Boolean(cleanUid)) ||
          (data.rfid_seq === undefined && Boolean(cleanUid) && cleanUid !== prevRfid.lastUid);

        const nextLastUid = cleanUid || prevRfid.lastUid;
        const nextScanSeq = Math.max(prevRfid.lastScanSeq, incomingScanSeq);
        const nextIsValid =
          data.rfid_valid !== undefined
            ? Boolean(data.rfid_valid)
            : nextLastUid
            ? nextCards.includes(nextLastUid)
            : false;
        const nextLastScanTime = hasNewScan ? nowTimeStr : prevRfid.lastScanTime;
        const nextMaxCards = Math.max(1, parseFiniteNumber(data.rfid_max, prevRfid.maxCards || 15));
        const nextMasterUid = nextCards[0] || normalizeRfidUid(data.master || '') || '';

        // Ghi log cổng hoặc phát cảnh báo thẻ lạ chỉ cho lượt quẹt thực sự xảy ra sau khi mở App
        if (hasHydratedRfidSeqRef.current && hasNewScan && !didJustEnroll) {
          const cardLabel = rfidLabelsRef.current[nextLastUid];
          const displayTag = cardLabel ? `${cardLabel} (${nextLastUid})` : nextLastUid;
          if (nextIsValid) {
            const rfidGateLog = {
              id: `log_rfid_${now}`,
              action: 'Mở cổng',
              method: `Quẹt thẻ RFID • ${displayTag}`,
              time: nowTimeStr,
              date: 'Hôm nay',
              status: 'success',
            };
            const updatedGate = {
              ...gateStateRef.current,
              lastActionTime: nowTimeStr,
              logs: [rfidGateLog, ...(gateStateRef.current.logs || []).slice(0, 49)],
            };
            gateStateRef.current = updatedGate;
            setGateState(updatedGate);
          } else {
            setAlerts(prev => [
              {
                id: `alert_rfid_reject_${now}`,
                title: 'Thẻ RFID chưa đăng ký',
                message: `Phát hiện quẹt thẻ lạ (${nextLastUid}). Cổng đã từ chối mở.`,
                type: 'warning',
                time: nowTimeStr,
                date: 'Vừa xong',
              },
              ...prev.slice(0, 49),
            ]);
          }
        }

        if (isHardwareSnapshot) {
          hasHydratedRfidSeqRef.current = true;
        }

        const rfidChanged =
          prevRfid.lastUid !== nextLastUid ||
          prevRfid.masterUid !== nextMasterUid ||
          prevRfid.lastScanTime !== nextLastScanTime ||
          prevRfid.isValid !== nextIsValid ||
          prevRfid.lastScanSeq !== nextScanSeq ||
          prevRfid.enrolling !== nextEnrolling ||
          prevRfid.enrollLeftSec !== nextEnrollLeftSec ||
          prevRfid.lastEnrolledUid !== nextEnrolledUid ||
          prevRfid.lastEnrollSeq !== nextEnrollSeq ||
          prevRfid.maxCards !== nextMaxCards ||
          !areUidArraysEqual(prevRfid.cards, nextCards);

        if (rfidChanged) {
          const nextRfid = {
            lastUid: nextLastUid,
            masterUid: nextMasterUid,
            lastScanTime: nextLastScanTime,
            isValid: nextIsValid,
            lastScanSeq: nextScanSeq,
            cards: nextCards,
            enrolling: nextEnrolling,
            enrollLeftSec: nextEnrollLeftSec,
            lastEnrolledUid: nextEnrolledUid,
            lastEnrollSeq: nextEnrollSeq,
            maxCards: nextMaxCards,
          };
          rfidInfoRef.current = nextRfid;
          setRfidInfo(nextRfid);
        }
      }

      // 5. Cập nhật chỉ số cảm biến ngoài state updater và gom cảnh báo để phát sạch sau đó
      let baseSensors = sensorsRef.current.filter(
        s => s.id !== 'sensor_rain' && s.id !== 'sensor_water' && s.type !== SENSOR_TYPES.WATER
      );

      let hasAddedMissing = baseSensors.length !== sensorsRef.current.length;
      const ensureMissing = (id, type) => {
        if (!baseSensors.some(s => s.id === id || s.type === type)) {
          const def = INITIAL_SENSORS.find(s => s.id === id);
          if (def) {
            baseSensors = [...baseSensors, def];
            hasAddedMissing = true;
          }
        }
      };
      ensureMissing('sensor_flame', SENSOR_TYPES.FLAME);
      ensureMissing('sensor_motion', SENSOR_TYPES.MOTION);
      ensureMissing('sensor_sound', SENSOR_TYPES.SOUND);

      let hasChanged = hasAddedMissing;
      const alertsToPush = [];

      const nextSensors = baseSensors.map(s => {
        let val = s.value;
        let status = s.status;

        if (s.type === SENSOR_TYPES.TEMPERATURE && data.temp !== undefined) {
          val = Number(data.temp);
          status = val >= s.dangerThreshold ? 'Quá nhiệt!' : val >= s.warningThreshold ? 'Hơi nóng' : 'Mát mẻ';
        } else if (s.type === SENSOR_TYPES.HUMIDITY && data.hum !== undefined) {
          val = Number(data.hum);
          status = val >= s.dangerThreshold ? 'Quá ẩm' : val >= s.warningThreshold ? 'Khá ẩm' : 'Thoải mái';
        } else if (
          (s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame') &&
          (data.flame !== undefined || data.flame_val !== undefined)
        ) {
          val = Number(data.flame_val !== undefined ? data.flame_val : data.flame ? 2500 : 0);
          const isFire = Boolean(data.flame);
          status = isFire ? 'Phát hiện LỬA!' : 'An toàn';
        } else if ((s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion') && data.motion !== undefined) {
          const isMotion = Boolean(data.motion);
          val = isMotion ? 1 : 0;
          status = isMotion ? 'Có chuyển động' : 'Yên tĩnh';
        } else if (
          (s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound') &&
          (data.sound !== undefined || data.sound_val !== undefined)
        ) {
          const isSound = Boolean(data.sound);
          let soundDb = Number(data.sound_val);
          if (isNaN(soundDb) || soundDb <= 0) {
            soundDb = isSound ? 85 : 48;
          } else if (soundDb > 150) {
            soundDb = Math.round(45 + Math.min(53, Math.max(0, (soundDb - 1500) / 25)));
          }
          val = soundDb;
          status = isSound || val >= 75 ? 'Ồn ào' : 'Yên tĩnh';
        }

        if (val !== s.value || status !== s.status) {
          hasChanged = true;
          const currentHistory = Array.isArray(s.history) ? s.history : [];
          const updatedHistory = [...currentHistory.slice(-9), val];

          const updatedSensor = {
            ...s,
            value: val,
            status,
            history: updatedHistory,
          };

          // Không tự đẩy cảnh báo đỏ cho cảm biến chuyển động PIR
          const isMotionSensor = s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion';
          const isFlameSensor = s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame';
          if (!isMotionSensor && (val >= s.dangerThreshold || (Boolean(data.flame) && isFlameSensor))) {
            alertsToPush.push(updatedSensor);
          }

          return updatedSensor;
        }
        return s;
      });

      if (hasChanged) {
        sensorsRef.current = nextSensors;
        setSensors(nextSensors);
      }

      if (alertsToPush.length > 0) {
        alertsToPush.forEach(sensor => checkAndPushAlert(sensor, 'danger'));
      }

      // 6. Đồng bộ trạng thái cổng đóng/mở kèm kiểm tra updatedAt từ phần cứng và hủy hẹn giờ tự đóng khi cổng đã khóa
      if (data.gate !== undefined) {
        const incomingGate = Boolean(data.gate);
        const pending = pendingGateRef.current;
        if (pending && now < pending.expiresAt) {
          const hasFreshHardwareAck =
            isHardwareSnapshot &&
            incomingUpdatedAt !== undefined &&
            incomingUpdatedAt !== null &&
            incomingUpdatedAt !== pending.dispatchedUpdatedAt;
          if (incomingGate === pending.value && hasFreshHardwareAck) {
            pendingGateRef.current = null;
          }
        } else {
          pendingGateRef.current = null;
          // Nếu phần cứng xác nhận cổng đã đóng thì hủy hẹn giờ tự đóng cổng còn treo
          if (incomingGate === false && autoCloseTimerRef.current) {
            clearTimeout(autoCloseTimerRef.current);
            autoCloseTimerRef.current = null;
          }
          if (incomingGate !== gateStateRef.current.isOpen) {
            const nextGate = { ...gateStateRef.current, isOpen: incomingGate };
            gateStateRef.current = nextGate;
            setGateState(nextGate);
          }
        }
      }

      // Cập nhật mốc updatedAt gần nhất của ESP32 sau khi xử lý xong toàn bộ gói telemetry thật
      if (isHardwareSnapshot && incomingUpdatedAt !== undefined && incomingUpdatedAt !== null) {
        lastHardwareUpdatedAtRef.current = incomingUpdatedAt;
      }
    },
    [checkAndPushAlert, updateLatencyIfSignificant, getFirebaseUrl]
  );

  // Kênh đồng bộ thời gian thực (Firebase SSE EventSource + LAN Direct + Fallback Polling)
  useEffect(() => {
    let isCancelled = false;
    const activeControllers = new Set();

    const fbUrl = getFirebaseUrl();
    const isHttpsWeb = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
    const supportsSSE = typeof EventSource !== 'undefined' && networkConfig.useFirebase && Boolean(fbUrl);

    let eventSource = null;
    let sseConnected = false;

    // 1. Luồng SSE đẩy dữ liệu tức thì (<150ms) trên Web khi bật Firebase Cloud
    if (supportsSSE) {
      try {
        eventSource = new EventSource(`${fbUrl}/smart_home/telemetry.json`);

        const handleSsePayload = (rawEvent) => {
          if (isCancelled) return;
          try {
            const parsed = JSON.parse(rawEvent.data);
            if (!parsed) return;
            const { path, data } = parsed;
            if (path === '/') {
              if (rawEvent.type === 'put') {
                latestTelemetryRef.current = data && typeof data === 'object' ? { ...data } : {};
              } else if (rawEvent.type === 'patch' && data && typeof data === 'object') {
                latestTelemetryRef.current = { ...latestTelemetryRef.current, ...data };
              }
            } else if (typeof path === 'string' && path.length > 1) {
              const key = path.replace(/^\/+/, '').split('/')[0];
              latestTelemetryRef.current = { ...latestTelemetryRef.current, [key]: data };
            }

            // Phân biệt gói PUT đầy đủ từ ESP32 (luôn kèm updatedAt) với gói PATCH tự dội từ App/Web
            const isHardwareSnapshot =
              path === '/' && Boolean(data && typeof data === 'object' && data.updatedAt !== undefined);

            const snapshot = latestTelemetryRef.current;
            if (
              snapshot &&
              (snapshot.temp !== undefined ||
                snapshot.gate !== undefined ||
                snapshot.light !== undefined ||
                snapshot.led_sound !== undefined ||
                snapshot.led_pir !== undefined ||
                snapshot.led_flame !== undefined ||
                snapshot.rfid !== undefined)
            ) {
              sseConnected = true;
              applyIncomingTelemetry(snapshot, 'Cloud Live', null, isHardwareSnapshot);
            }
          } catch (e) {}
        };

        eventSource.addEventListener('put', handleSsePayload);
        eventSource.addEventListener('patch', handleSsePayload);
        eventSource.onerror = () => {
          sseConnected = false;
        };
      } catch (e) {}
    }

    // 2. Vòng lặp LAN Direct (HTTP/Expo Go) & Fallback Polling tôn trọng cờ useFirebase
    let activeFetchCount = 0;
    const fetchOnce = async (options = {}) => {
      if (isCancelled) return { ok: false, reason: 'cancelled' };
      if (activeFetchCount > 0 && !options.forceCloud) return { ok: false, reason: 'busy' };
      activeFetchCount += 1;

      const createManagedController = (timeoutMs) => {
        const controller = new AbortController();
        activeControllers.add(controller);
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const release = () => {
          clearTimeout(timeoutId);
          activeControllers.delete(controller);
        };
        return { controller, release };
      };

      try {
        let data = null;
        let activeSource = '';
        let latencyMs = null;

        const lanUrl = getTargetLanUrl();
        if (!isHttpsWeb && lanUrl) {
          const { controller, release } = createManagedController(850);
          try {
            const start = Date.now();
            const response = await fetch(`${lanUrl}/api/sensors`, { signal: controller.signal });
            release();
            if (isCancelled) return { ok: false, reason: 'cancelled' };
            if (response.ok) {
              data = await response.json();
              activeSource = 'Wi-Fi LAN';
              latencyMs = Date.now() - start;
            }
          } catch (err) {
            release();
          }
        }

        // Chỉ gọi Firebase Cloud khi người dùng bật useFirebase (và SSE chưa nhận hoặc đang chủ động refreshNow)
        const canPollCloud =
          !data &&
          networkConfigRef.current.useFirebase &&
          Boolean(fbUrl) &&
          (!sseConnected || Boolean(options.forceCloud));

        if (canPollCloud && !isCancelled) {
          const { controller, release } = createManagedController(2200);
          try {
            const start = Date.now();
            const response = await fetch(`${fbUrl}/smart_home/telemetry.json`, { signal: controller.signal });
            release();
            if (isCancelled) return { ok: false, reason: 'cancelled' };
            if (response.ok) {
              const fbData = await response.json();
              if (
                fbData &&
                typeof fbData === 'object' &&
                (fbData.temp !== undefined ||
                  fbData.gate !== undefined ||
                  fbData.light !== undefined ||
                  fbData.led_sound !== undefined ||
                  fbData.led_pir !== undefined ||
                  fbData.led_flame !== undefined ||
                  fbData.rfid !== undefined)
              ) {
                data = fbData;
                activeSource = 'Cloud Live';
                latencyMs = Date.now() - start;
              }
            }

            if (!data && !isCancelled) {
              const fallbackReq = createManagedController(2000);
              try {
                const r2 = await fetch(`${fbUrl}/smart_home.json`, { signal: fallbackReq.controller.signal });
                fallbackReq.release();
                if (isCancelled) return { ok: false, reason: 'cancelled' };
                if (r2.ok) {
                  const rootData = await r2.json();
                  const candidate = rootData?.telemetry || rootData;
                  if (candidate && (candidate.temp !== undefined || candidate.gate !== undefined)) {
                    data = candidate;
                    activeSource = 'Cloud Live';
                    latencyMs = Date.now() - start;
                  }
                }
              } catch (err) {
                fallbackReq.release();
              }
            }
          } catch (err) {
            release();
          }
        }

        if (isCancelled) return { ok: false, reason: 'cancelled' };

        if (data) {
          latestTelemetryRef.current = data;
          applyIncomingTelemetry(data, activeSource, latencyMs, true);
          return { ok: true, source: activeSource };
        } else if (!sseConnected) {
          setIsHardwareConnected(false);
          setConnectionSource('Chờ thiết bị');
        }
        return { ok: false, reason: 'offline' };
      } finally {
        activeFetchCount = Math.max(0, activeFetchCount - 1);
      }
    };

    fetchOnceRef.current = fetchOnce;
    fetchOnce();

    const intervalMs = isHttpsWeb && supportsSSE ? 5000 : 850;
    const interval = setInterval(() => {
      fetchOnce();
    }, intervalMs);

    return () => {
      isCancelled = true;
      fetchOnceRef.current = null;
      clearInterval(interval);
      activeControllers.forEach(controller => {
        try {
          controller.abort();
        } catch (e) {}
      });
      activeControllers.clear();
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [
    networkConfig.hardwareServerUrl,
    networkConfig.firebaseUrl,
    networkConfig.useFirebase,
    getTargetLanUrl,
    getFirebaseUrl,
    applyIncomingTelemetry,
  ]);

  // Kích hoạt làm mới telemetry 1 lần ngay lập tức (dùng cho kéo-để-làm-mới trên Dashboard)
  const refreshNow = useCallback(async () => {
    if (fetchOnceRef.current) {
      return fetchOnceRef.current({ forceCloud: true });
    }
    return { ok: false, reason: 'unavailable' };
  }, []);

  // Gửi lệnh điều khiển song song lên Firebase Cloud (khi bật useFirebase) & mạng LAN ESP32 (không chặn UI)
  const dispatchPatchCommand = useCallback(
    (firebasePatch, lanPayload = {}, lanEndpoint = '/api/light') => {
      const fbUrl = getFirebaseUrl();
      const useFirebaseNow = Boolean(networkConfigRef.current.useFirebase);
      const isHttps = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
      const cmdTimestamp = Date.now();

      // 1. Chỉ cập nhật Firebase Cloud khi người dùng bật đồng bộ Cloud
      if (useFirebaseNow && fbUrl) {
        Promise.allSettled([
          fetch(`${fbUrl}/smart_home/commands.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...firebasePatch, cmdAt: cmdTimestamp }),
          }),
          fetch(`${fbUrl}/smart_home/telemetry.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(firebasePatch),
          }),
        ]).catch(() => {});
      }

      // 2. Gửi song song trực tiếp qua mạng LAN tới ESP32 (nếu chạy HTTP / Expo Go)
      if (!isHttps) {
        try {
          const lanUrl = getTargetLanUrl();
          if (!lanUrl) return;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 550);
          fetch(`${lanUrl}${lanEndpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lanPayload),
            signal: controller.signal,
          })
            .then(res => {
              clearTimeout(timeoutId);
              if (res.ok) {
                updateLatencyIfSignificant(Date.now() - cmdTimestamp);
              }
            })
            .catch(() => clearTimeout(timeoutId));
        } catch (e) {}
      }
    },
    [getFirebaseUrl, getTargetLanUrl, updateLatencyIfSignificant]
  );

  // Gửi lệnh quản lý thẻ RFID nguyên tử song song tới Firebase commands và ESP32 LAN Direct
  const dispatchRfidCommand = useCallback(
    (rfidCmd, lanEndpoint, lanPayload = {}) => {
      const fbUrl = getFirebaseUrl();
      const useFirebaseNow = Boolean(networkConfigRef.current.useFirebase);
      const isHttps = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
      const cmdTimestamp = Date.now();

      // 1. Gửi lệnh vào nhánh commands của Firebase để ESP32 nhận qua SSE (<150ms)
      if (useFirebaseNow && fbUrl) {
        fetch(`${fbUrl}/smart_home/commands.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rfid_cmd: rfidCmd, cmdAt: cmdTimestamp }),
        }).catch(() => {});
      }

      // 2. Gửi song song trực tiếp qua LAN nếu đang chạy HTTP / Expo Go và cập nhật ngay theo phản hồi ESP32
      if (!isHttps && lanEndpoint) {
        try {
          const lanUrl = getTargetLanUrl();
          if (!lanUrl) return;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 900);
          fetch(`${lanUrl}${lanEndpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lanPayload),
            signal: controller.signal,
          })
            .then(async res => {
              clearTimeout(timeoutId);
              if (res.ok) {
                const latency = Date.now() - cmdTimestamp;
                updateLatencyIfSignificant(latency);
                try {
                  const json = await res.json();
                  if (json && typeof json === 'object') {
                    applyIncomingTelemetry(json, 'Wi-Fi LAN', latency, true);
                  }
                } catch (e) {}
              }
            })
            .catch(() => clearTimeout(timeoutId));
        } catch (e) {}
      }
    },
    [getFirebaseUrl, getTargetLanUrl, updateLatencyIfSignificant, applyIncomingTelemetry]
  );

  // Đồng bộ tên hiển thị thẻ RFID xuống bộ nhớ máy và Firebase Cloud
  const persistRfidLabelPatch = useCallback(
    (patchObj) => {
      const nextLabels = { ...rfidLabelsRef.current };
      const fbPatch = {};

      Object.entries(patchObj).forEach(([rawUid, rawVal]) => {
        const uid = normalizeRfidUid(rawUid);
        if (!uid) return;
        if (rawVal === null || rawVal === undefined || String(rawVal).trim().length === 0) {
          delete nextLabels[uid];
          fbPatch[uid] = null;
        } else {
          const cleanName = String(rawVal).trim().slice(0, 32);
          nextLabels[uid] = cleanName;
          fbPatch[uid] = cleanName;
        }
      });

      rfidLabelsRef.current = nextLabels;
      setRfidLabels(nextLabels);
      StorageService.saveRfidLabels(nextLabels);

      const fbUrl = getFirebaseUrl();
      if (networkConfigRef.current.useFirebase && fbUrl && Object.keys(fbPatch).length > 0) {
        fetch(`${fbUrl}/smart_home/rfid_labels.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fbPatch),
        }).catch(() => {});
      }
    },
    [getFirebaseUrl]
  );

  // Bật chế độ học thẻ mới trên ESP32 (chờ 30 giây quẹt thẻ vào RC522, tùy chọn gắn tên sẵn)
  const startRfidEnroll = useCallback(
    (optionalLabel = '') => {
      const current = rfidInfoRef.current;
      const maxLimit = current.maxCards || 15;
      if (current.cards.length >= maxLimit) {
        return { ok: false, error: `Danh sách đã đầy tối đa ${maxLimit} thẻ.` };
      }

      pendingEnrollLabelRef.current = String(optionalLabel || '').trim().slice(0, 32);
      pendingRfidEnrollRef.current = {
        value: true,
        expiresAt: Date.now() + 2800,
        dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
      };

      const nextRfid = { ...current, enrolling: true, enrollLeftSec: 30 };
      rfidInfoRef.current = nextRfid;
      setRfidInfo(nextRfid);

      dispatchRfidCommand('ENROLL_START', '/api/rfid/enroll', { enable: true });
      return { ok: true };
    },
    [dispatchRfidCommand]
  );

  // Tắt chế độ chờ quẹt học thẻ mới trên ESP32
  const stopRfidEnroll = useCallback(() => {
    pendingEnrollLabelRef.current = '';
    pendingRfidEnrollRef.current = {
      value: false,
      expiresAt: Date.now() + 2800,
      dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
    };

    const nextRfid = { ...rfidInfoRef.current, enrolling: false, enrollLeftSec: 0 };
    rfidInfoRef.current = nextRfid;
    setRfidInfo(nextRfid);

    dispatchRfidCommand('ENROLL_STOP', '/api/rfid/enroll', { enable: false });
    return { ok: true };
  }, [dispatchRfidCommand]);

  // Thêm 1 thẻ RFID trực tiếp bằng mã UID (dùng cho duyệt nhanh thẻ vừa quẹt hoặc nhập tay UID)
  const addRfidCard = useCallback(
    (rawUid, optionalLabel = '') => {
      const uid = normalizeRfidUid(rawUid);
      if (!uid) {
        return { ok: false, error: 'Mã UID không hợp lệ (chỉ gồm 4–20 ký tự 0–9, A–F).' };
      }

      const current = rfidInfoRef.current;
      const maxLimit = current.maxCards || 15;
      if (current.cards.includes(uid)) {
        if (String(optionalLabel || '').trim().length > 0) {
          persistRfidLabelPatch({ [uid]: optionalLabel });
        }
        return { ok: false, error: `Thẻ ${uid} đã có trong danh sách hợp lệ.` };
      }
      if (current.cards.length >= maxLimit) {
        return { ok: false, error: `Danh sách đã đầy tối đa ${maxLimit} thẻ.` };
      }

      const nextCards = [...current.cards, uid];
      pendingRfidCardsRef.current = {
        cards: nextCards,
        expiresAt: Date.now() + 2800,
        dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
      };

      const nextRfid = {
        ...current,
        cards: nextCards,
        masterUid: nextCards[0] || '',
        isValid: current.lastUid === uid ? true : current.isValid,
      };
      rfidInfoRef.current = nextRfid;
      setRfidInfo(nextRfid);

      if (String(optionalLabel || '').trim().length > 0) {
        persistRfidLabelPatch({ [uid]: optionalLabel });
      }

      dispatchRfidCommand(`ADD:${uid}`, '/api/rfid/add', { uid });
      return { ok: true, uid };
    },
    [dispatchRfidCommand, persistRfidLabelPatch]
  );

  // Xóa 1 thẻ RFID cụ thể khỏi danh sách hợp lệ trên ESP32 và App
  const removeRfidCard = useCallback(
    (rawUid) => {
      const uid = normalizeRfidUid(rawUid);
      if (!uid) return { ok: false, error: 'Mã UID không hợp lệ.' };

      const current = rfidInfoRef.current;
      const nextCards = current.cards.filter(item => item !== uid);
      pendingRfidCardsRef.current = {
        cards: nextCards,
        expiresAt: Date.now() + 2800,
        dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
      };

      const nextRfid = {
        ...current,
        cards: nextCards,
        masterUid: nextCards[0] || '',
        isValid: current.lastUid === uid ? false : current.isValid,
      };
      rfidInfoRef.current = nextRfid;
      setRfidInfo(nextRfid);

      persistRfidLabelPatch({ [uid]: null });
      dispatchRfidCommand(`REMOVE:${uid}`, '/api/rfid/remove', { uid });
      return { ok: true, uid };
    },
    [dispatchRfidCommand, persistRfidLabelPatch]
  );

  // Đổi tên hiển thị cho 1 thẻ RFID đã đăng ký
  const renameRfidCard = useCallback(
    (rawUid, newLabel) => {
      const uid = normalizeRfidUid(rawUid);
      if (!uid) return { ok: false, error: 'Mã UID không hợp lệ.' };
      persistRfidLabelPatch({ [uid]: newLabel });
      return { ok: true, uid };
    },
    [persistRfidLabelPatch]
  );

  // Xóa toàn bộ danh sách thẻ RFID đang lưu trên ESP32
  const clearAllRfidCards = useCallback(() => {
    const current = rfidInfoRef.current;
    pendingRfidCardsRef.current = {
      cards: [],
      expiresAt: Date.now() + 2800,
      dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
    };

    const nextRfid = {
      ...current,
      cards: [],
      masterUid: '',
      isValid: false,
    };
    rfidInfoRef.current = nextRfid;
    setRfidInfo(nextRfid);

    rfidLabelsRef.current = {};
    setRfidLabels({});
    StorageService.saveRfidLabels({});

    const fbUrl = getFirebaseUrl();
    if (networkConfigRef.current.useFirebase && fbUrl) {
      fetch(`${fbUrl}/smart_home/rfid_labels.json`, { method: 'DELETE' }).catch(() => {});
    }

    dispatchRfidCommand('CLEAR', '/api/rfid/clear', {});
    return { ok: true };
  }, [dispatchRfidCommand, getFirebaseUrl]);

  // Điều khiển bật/tắt độc lập 1 trong 3 đèn LED ('sound' | 'pir' | 'flame') với phản hồi tức thì 0ms
  const toggleLed = useCallback(
    (ledKey, forceState = null) => {
      if (!LED_KEYS.includes(ledKey)) return;

      const now = Date.now();
      const isExplicit = typeof forceState === 'boolean';
      if (!isExplicit && now - (lastLedClickRef.current[ledKey] || 0) < 90) return;
      lastLedClickRef.current[ledKey] = now;

      const currentLeds = sensorLedsRef.current;
      const nextState = isExplicit ? forceState : !currentLeds[ledKey];
      if (isExplicit && nextState === currentLeds[ledKey]) return;

      // Đặt khóa đồng bộ 2.6 giây kèm mốc updatedAt hiện tại để tránh bị tự mở khóa bởi gói tự dội
      pendingLedsRef.current[ledKey] = {
        value: nextState,
        expiresAt: now + 2600,
        dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
      };

      // Cập nhật giao diện tức thì (Optimistic UI)
      const nextLeds = { ...currentLeds, [ledKey]: nextState };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);

      // Tạo gói tin chuẩn cho từng đèn
      if (ledKey === 'sound') {
        dispatchPatchCommand(
          { light: nextState, led_sound: nextState },
          { led: 'sound', light: nextState, led_sound: nextState, on: nextState },
          '/api/light'
        );
      } else if (ledKey === 'pir') {
        dispatchPatchCommand(
          { led_pir: nextState },
          { led: 'pir', led_pir: nextState, on: nextState },
          '/api/light'
        );
      } else if (ledKey === 'flame') {
        dispatchPatchCommand(
          { led_flame: nextState },
          { led: 'flame', led_flame: nextState, on: nextState },
          '/api/light'
        );
      }
    },
    [dispatchPatchCommand]
  );

  // Điều khiển bật hoặc tắt đồng loạt cả 3 đèn LED chỉ với 1 lần chạm
  const setAllLeds = useCallback(
    (nextState) => {
      const now = Date.now();
      if (now - (lastLedClickRef.current.all || 0) < 100) return;
      lastLedClickRef.current.all = now;

      const target = Boolean(nextState);
      LED_KEYS.forEach(key => {
        pendingLedsRef.current[key] = {
          value: target,
          expiresAt: now + 2600,
          dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
        };
      });

      const nextLeds = { sound: target, pir: target, flame: target };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);

      dispatchPatchCommand(
        { light: target, led_sound: target, led_pir: target, led_flame: target },
        { led: 'all', on: target, light: target, led_sound: target, led_pir: target, led_flame: target },
        '/api/light'
      );
    },
    [dispatchPatchCommand]
  );

  // Giữ tương thích hàm toggleLight cũ (trỏ thẳng vào Đèn 1 - sound/light)
  const toggleLight = useCallback(
    (forceState = null) => {
      toggleLed('sound', forceState);
    },
    [toggleLed]
  );

  // Hàm điều khiển Giàn phơi quần áo (giữ tương thích API cũ, tôn trọng useFirebase)
  const toggleClothesRack = useCallback(
    async (customAction) => {
      try {
        const nextState = customAction !== undefined ? Boolean(customAction) : !isClothesOut;
        setIsClothesOut(nextState);

        const fbUrl = getFirebaseUrl();
        if (networkConfigRef.current.useFirebase && fbUrl) {
          await Promise.allSettled([
            fetch(`${fbUrl}/smart_home/commands.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ roof: nextState }),
            }),
            fetch(`${fbUrl}/smart_home/telemetry.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ roof: nextState }),
            }),
          ]);
        }

        const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const actionName = nextState ? 'Phơi quần áo ra ngoài' : 'Thu quần áo vào nhà';
        setAlerts(prev => [
          {
            id: `alert_roof_${Date.now()}`,
            title: 'Giàn phơi quần áo',
            message: `Đã thực hiện: ${actionName} thành công.`,
            type: 'info',
            time: timeStr,
            date: 'Vừa xong',
          },
          ...prev.slice(0, 49),
        ]);

        return { success: true, roof: nextState };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },
    [isClothesOut, getFirebaseUrl]
  );

  // Điều khiển ĐÓNG / MỞ CỔNG tức thì (Optimistic UI 0ms, bỏ qua lệnh tường minh trùng trạng thái)
  const toggleGate = useCallback(
    (method = 'Điều khiển qua App', forceState = null) => {
      const now = Date.now();
      const isExplicit = forceState !== null && forceState !== undefined;
      if (!isExplicit && now - lastGateClickRef.current < 90) return;
      lastGateClickRef.current = now;

      const currentGate = gateStateRef.current;
      const willBeOpen = isExplicit ? Boolean(forceState) : !currentGate.isOpen;

      // Bỏ qua nếu lệnh tường minh trùng với trạng thái cổng hiện tại (tránh ghi trùng log & gửi lệnh dư)
      if (isExplicit && willBeOpen === currentGate.isOpen) return;

      const safeMethod =
        typeof method === 'string' && method.trim().length > 0 ? method : 'Điều khiển qua App';

      const nowStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      pendingGateRef.current = {
        value: willBeOpen,
        expiresAt: now + 2600,
        dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
      };

      const newLog = {
        id: `log_${now}_${Math.random().toString(36).slice(2, 5)}`,
        action: willBeOpen ? 'Mở cổng' : 'Đóng cổng',
        method: safeMethod,
        time: nowStr,
        date: 'Hôm nay',
        status: 'success',
      };

      const nextGateState = {
        ...currentGate,
        isOpen: willBeOpen,
        lastActionTime: nowStr,
        logs: [newLog, ...(currentGate.logs || []).slice(0, 49)],
      };
      gateStateRef.current = nextGateState;
      setGateState(nextGateState);

      dispatchPatchCommand(
        { gate: willBeOpen },
        { open: willBeOpen, action: willBeOpen ? 'OPEN' : 'CLOSE', method: safeMethod },
        '/api/gate'
      );

      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }

      if (willBeOpen && currentGate.mode === 'Auto-Close' && currentGate.autoCloseDelaySec > 0) {
        const delaySec = currentGate.autoCloseDelaySec;
        autoCloseTimerRef.current = setTimeout(() => {
          autoCloseTimerRef.current = null;
          // Nếu cổng đã đóng trước đó thì không cần gửi lệnh đóng trùng
          if (!gateStateRef.current.isOpen) return;

          const closeNow = Date.now();
          const closeTimeStr = new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          pendingGateRef.current = {
            value: false,
            expiresAt: closeNow + 2600,
            dispatchedUpdatedAt: lastHardwareUpdatedAtRef.current,
          };

          dispatchPatchCommand(
            { gate: false },
            { open: false, action: 'CLOSE', method: `Tự động đóng (${delaySec}s)` },
            '/api/gate'
          );

          const closed = {
            ...gateStateRef.current,
            isOpen: false,
            lastActionTime: closeTimeStr,
            logs: [
              {
                id: `log_${closeNow}`,
                action: 'Đóng cổng',
                method: `Tự động đóng (${delaySec}s)`,
                time: closeTimeStr,
                date: 'Hôm nay',
                status: 'success',
              },
              ...(gateStateRef.current.logs || []).slice(0, 49),
            ],
          };
          gateStateRef.current = closed;
          setGateState(closed);
        }, delaySec * 1000);
      }

      setAlerts(prev => {
        const lastGateAlert = prev.find(a => a.id.startsWith('alert_gate_'));
        if (lastGateAlert) {
          const tsPart = Number(lastGateAlert.id.split('_')[2] || 0);
          if (Math.abs(now - tsPart) < 2500) return prev;
        }
        const newAlert = {
          id: `alert_gate_${now}`,
          title: willBeOpen ? 'Cổng đã mở' : 'Cổng đã khóa',
          message: `Cổng ra vào được ${willBeOpen ? 'mở' : 'khóa'} (${safeMethod}).`,
          type: 'info',
          time: nowStr,
          date: 'Vừa xong',
        };
        return [newAlert, ...prev.slice(0, 49)];
      });
    },
    [dispatchPatchCommand]
  );

  // Cập nhật chế độ tự động đóng cổng (hủy ngay timer đang chạy nếu chuyển sang Manual)
  const updateGateMode = useCallback((mode, delaySec = 10) => {
    if (mode !== 'Auto-Close' && autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    const next = { ...gateStateRef.current, mode, autoCloseDelaySec: delaySec };
    gateStateRef.current = next;
    setGateState(next);
  }, []);

  // Kiểm tra kết nối LAN trực tiếp tới ESP32 (tự thêm http:// và cập nhật telemetry khi thành công)
  const testLanConnection = useCallback(
    async (customUrl) => {
      const target = normalizeLanUrl(customUrl || getTargetLanUrl());
      if (!target) {
        return { ok: false, error: 'Địa chỉ LAN trống' };
      }

      const start = Date.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);

      try {
        const res = await fetch(`${target}/api/sensors`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          const latency = Date.now() - start;
          const json = await res.json();
          applyIncomingTelemetry(json, 'Wi-Fi LAN', latency, true);
          return { ok: true, latency };
        }
        return { ok: false, error: `HTTP ${res.status}` };
      } catch (err) {
        clearTimeout(timeoutId);
        return { ok: false, error: err?.message || 'Không thể kết nối LAN' };
      }
    },
    [getTargetLanUrl, applyIncomingTelemetry]
  );

  // Thêm cảm biến mở rộng mới (bảo toàn số 0 hợp lệ và giới hạn mảng thông báo tối đa 50 mục)
  const addSensor = useCallback((sensorData) => {
    const minVal = parseFiniteNumber(sensorData.min, 0);
    const maxVal = parseFiniteNumber(sensorData.max, 100);
    const warningVal = parseFiniteNumber(sensorData.warningThreshold, 70);
    const dangerVal = parseFiniteNumber(sensorData.dangerThreshold, 90);

    const newSensor = {
      id: `sensor_${Date.now()}`,
      type: sensorData.type || SENSOR_TYPES.CUSTOM,
      name: sensorData.name || 'Cảm biến mới',
      location: sensorData.location || 'Khu vực chưa đặt tên',
      unit: sensorData.unit || '',
      value: minVal,
      min: minVal,
      max: maxVal,
      warningThreshold: warningVal,
      dangerThreshold: dangerVal,
      icon: sensorData.icon || 'hardware-chip-outline',
      color: sensorData.color || '#111827',
      status: 'Bình thường',
      history: [minVal],
      isCustom: true,
      description: sensorData.description || '',
    };

    const nextSensors = [...sensorsRef.current, newSensor];
    sensorsRef.current = nextSensors;
    setSensors(nextSensors);

    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setAlerts(prev => [
      {
        id: `alert_add_${Date.now()}`,
        title: 'Đã thêm thiết bị mới',
        message: `Đã thêm ${newSensor.name} (${newSensor.location}).`,
        type: 'info',
        time: timeStr,
        date: 'Vừa xong',
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const removeSensor = useCallback((sensorId) => {
    const nextSensors = sensorsRef.current.filter(s => s.id !== sensorId);
    sensorsRef.current = nextSensors;
    setSensors(nextSensors);
  }, []);

  const updateSensorThresholds = useCallback((sensorId, warningThreshold, dangerThreshold) => {
    const nextSensors = sensorsRef.current.map(s =>
      s.id === sensorId
        ? {
            ...s,
            warningThreshold: parseFiniteNumber(warningThreshold, s.warningThreshold),
            dangerThreshold: parseFiniteNumber(dangerThreshold, s.dangerThreshold),
          }
        : s
    );
    sensorsRef.current = nextSensors;
    setSensors(nextSensors);
  }, []);

  const clearAlerts = useCallback(() => setAlerts([]), []);

  const clearGateLogs = useCallback(() => {
    const updated = { ...gateStateRef.current, logs: [] };
    gateStateRef.current = updated;
    setGateState(updated);
    StorageService.saveGateState(updated);
  }, []);

  const dismissAlert = useCallback((alertId) => {
    setAlerts(prev => prev.filter(a => a.id !== alertId));
  }, []);

  // Cập nhật cài đặt mạng, chuẩn hóa IP LAN và xóa IP tự phát hiện cũ nếu người dùng đổi IP LAN
  const updateSettings = useCallback((newConfig) => {
    if (!newConfig || typeof newConfig !== 'object') return;

    const patch = { ...newConfig };
    const hasUpdatedLan = Object.prototype.hasOwnProperty.call(patch, 'hardwareServerUrl');

    if (hasUpdatedLan) {
      patch.hardwareServerUrl = normalizeLanUrl(patch.hardwareServerUrl || '') || DEFAULT_LAN_URL;
      // Xóa detectedEsp32Ip cũ để không ghi đè lên IP LAN người dùng vừa chủ động lưu
      detectedEsp32IpRef.current = null;
      setDetectedEsp32Ip(null);
    }

    if (Object.prototype.hasOwnProperty.call(patch, 'firebaseUrl') && typeof patch.firebaseUrl === 'string') {
      patch.firebaseUrl = patch.firebaseUrl.trim().replace(/\/+$/, '');
    }

    const merged = { ...networkConfigRef.current, ...patch };
    networkConfigRef.current = merged;
    setNetworkConfig(merged);
    StorageService.saveSettings(merged);
  }, []);

  // Đặt lại toàn bộ trạng thái, cấu hình mạng, hẹn giờ, khóa đồng bộ và bộ nhớ máy về mặc định
  const resetToDefaults = useCallback(async () => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }

    pendingLedsRef.current = { sound: null, pir: null, flame: null };
    pendingGateRef.current = null;
    pendingRfidCardsRef.current = null;
    pendingRfidEnrollRef.current = null;
    pendingEnrollLabelRef.current = '';
    hasHydratedRfidSeqRef.current = false;
    lastAlertTimes.current = {};
    lastHardwareUpdatedAtRef.current = null;
    latestTelemetryRef.current = {};

    sensorsRef.current = INITIAL_SENSORS;
    setSensors(INITIAL_SENSORS);

    gateStateRef.current = INITIAL_GATE_STATE;
    setGateState(INITIAL_GATE_STATE);

    const defaultLeds = { sound: false, pir: false, flame: false };
    sensorLedsRef.current = defaultLeds;
    setSensorLeds(defaultLeds);

    setAlerts(createInitialAlerts());

    detectedEsp32IpRef.current = null;
    setDetectedEsp32Ip(null);

    rfidInfoRef.current = INITIAL_RFID_INFO;
    setRfidInfo(INITIAL_RFID_INFO);
    rfidLabelsRef.current = DEFAULT_RFID_LABELS;
    setRfidLabels(DEFAULT_RFID_LABELS);
    setIsClothesOut(false);
    setLastSyncLatencyMs(null);
    setConnectionSource('Chờ thiết bị');

    networkConfigRef.current = DEFAULT_NETWORK_CONFIG;
    setNetworkConfig(DEFAULT_NETWORK_CONFIG);

    await StorageService.clearAll();
  }, []);

  const contextValue = useMemo(
    () => ({
      sensors,
      gateState,
      alerts,
      isHardwareConnected,
      connectionSource,
      lastSyncLatencyMs,
      isLightOn,
      sensorLeds,
      rfidInfo,
      rfidLabels,
      detectedEsp32Ip,
      networkConfig,
      mqttConfig: networkConfig,
      toggleGate,
      toggleLight,
      toggleLed,
      setAllLeds,
      isClothesOut,
      toggleClothesRack,
      updateGateMode,
      startRfidEnroll,
      stopRfidEnroll,
      addRfidCard,
      removeRfidCard,
      renameRfidCard,
      clearAllRfidCards,
      testLanConnection,
      refreshNow,
      addSensor,
      removeSensor,
      updateSensorThresholds,
      clearAlerts,
      clearGateLogs,
      dismissAlert,
      updateSettings,
      resetToDefaults,
    }),
    [
      sensors,
      gateState,
      alerts,
      isHardwareConnected,
      connectionSource,
      lastSyncLatencyMs,
      isLightOn,
      sensorLeds,
      rfidInfo,
      rfidLabels,
      detectedEsp32Ip,
      networkConfig,
      isClothesOut,
      toggleGate,
      toggleLight,
      toggleLed,
      setAllLeds,
      toggleClothesRack,
      updateGateMode,
      startRfidEnroll,
      stopRfidEnroll,
      addRfidCard,
      removeRfidCard,
      renameRfidCard,
      clearAllRfidCards,
      testLanConnection,
      refreshNow,
      addSensor,
      removeSensor,
      updateSensorThresholds,
      clearAlerts,
      clearGateLogs,
      dismissAlert,
      updateSettings,
      resetToDefaults,
    ]
  );

  return <IoTContext.Provider value={contextValue}>{children}</IoTContext.Provider>;
};

export const useIoT = () => {
  const context = useContext(IoTContext);
  if (!context) {
    throw new Error('useIoT must be used within an IoTProvider');
  }
  return context;
};
