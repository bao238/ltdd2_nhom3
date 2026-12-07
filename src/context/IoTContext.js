import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { INITIAL_SENSORS, INITIAL_GATE_STATE, SENSOR_TYPES } from '../constants/initialSensors';
import { StorageService } from '../services/storageService';
import { simulateSensorStep } from '../services/simulationService';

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

// Trạng thái RFID mặc định khi khởi tạo hoặc đặt lại
const INITIAL_RFID_INFO = {
  lastUid: '',
  masterUid: '620F0307',
  lastScanTime: '',
  isValid: false,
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
  // Chế độ mô phỏng khi chưa kết nối mạch thật
  const [isSimulating, setIsSimulatingState] = useState(false);
  // Trạng thái kết nối với phần cứng ESP32
  const [isHardwareConnected, setIsHardwareConnected] = useState(false);
  // Nguồn kết nối đang hoạt động (Wi-Fi LAN, Cloud Live hoặc Mô phỏng)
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

  // Thông tin quẹt thẻ RFID RC522 gần nhất
  const [rfidInfo, setRfidInfo] = useState(INITIAL_RFID_INFO);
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
  const detectedEsp32IpRef = useRef(detectedEsp32Ip);
  const networkConfigRef = useRef(networkConfig);
  const isSimulatingRef = useRef(isSimulating);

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

  // Bộ đệm telemetry mới nhất phục vụ ghép mảnh dữ liệu từ Firebase SSE (EventSource)
  const latestTelemetryRef = useRef({});

  // Đồng bộ đồng thời state và ref cho chế độ mô phỏng để ngăn race với fetch đang bay
  const setIsSimulating = useCallback((updater) => {
    setIsSimulatingState(prev => {
      const nextVal = typeof updater === 'function' ? Boolean(updater(prev)) : Boolean(updater);
      isSimulatingRef.current = nextVal;
      return nextVal;
    });
  }, []);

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
    detectedEsp32IpRef.current = detectedEsp32Ip;
  }, [detectedEsp32Ip]);

  useEffect(() => {
    networkConfigRef.current = networkConfig;
  }, [networkConfig]);

  useEffect(() => {
    isSimulatingRef.current = isSimulating;
  }, [isSimulating]);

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
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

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

  // Vòng lặp sinh dữ liệu mô phỏng khi bật Chế độ Mô phỏng (tách đẩy cảnh báo ra ngoài state updater)
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      const nextSensors = simulateSensorStep(sensorsRef.current);
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);

      // Kiểm tra và đẩy cảnh báo sau khi cập nhật sensors để tuân thủ quy tắc hàm thuần React 19
      nextSensors.forEach(sensor => {
        if (
          sensor.type === SENSOR_TYPES.GATE ||
          sensor.type === SENSOR_TYPES.MOTION ||
          sensor.id === 'sensor_motion'
        ) {
          return;
        }
        const warnVal = Number(sensor.warningThreshold);
        const dangerVal = Number(sensor.dangerThreshold);
        if (!Number.isFinite(dangerVal)) return;

        const isInverted = Number.isFinite(warnVal) && dangerVal < warnVal;
        const isDanger = isInverted ? sensor.value <= dangerVal : sensor.value >= dangerVal;
        if (isDanger) {
          checkAndPushAlert(sensor, 'danger');
        }
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [isSimulating, checkAndPushAlert]);

  // Áp dụng telemetry từ ESP32 LAN hoặc Firebase Cloud kèm khóa chống giật riêng cho từng LED & cổng
  const applyIncomingTelemetry = useCallback(
    (data, activeSource, latencyMs = null, isHardwareSnapshot = true) => {
      // Bỏ qua hoàn toàn dữ liệu mạng nếu người dùng đang bật Chế độ Mô phỏng
      if (isSimulatingRef.current) return;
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

      // 4. Cập nhật thông tin thẻ RFID vừa quẹt
      if (data.rfid && String(data.rfid).trim().length > 0) {
        const cleanUid = String(data.rfid).toUpperCase().trim();
        setRfidInfo(prev => {
          if (prev.lastUid !== cleanUid) {
            const isValid =
              cleanUid === '620F0307' ||
              cleanUid === '239A6C06' ||
              cleanUid === (data.master || '').toUpperCase();
            return {
              lastUid: cleanUid,
              masterUid: data.master || '620F0307',
              lastScanTime: new Date().toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
              isValid,
            };
          }
          return prev;
        });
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
    [checkAndPushAlert, updateLatencyIfSignificant]
  );

  // Kênh đồng bộ thời gian thực (Firebase SSE EventSource + LAN Direct + Fallback Polling)
  useEffect(() => {
    if (isSimulating) {
      fetchOnceRef.current = null;
      setIsHardwareConnected(false);
      setConnectionSource('Mô phỏng');
      return;
    }

    // Thoát chế độ mô phỏng -> trả nhãn nguồn kết nối về 'Chờ thiết bị' thay vì giữ 'Mô phỏng'
    setConnectionSource(prev => (prev === 'Mô phỏng' ? 'Chờ thiết bị' : prev));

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
          if (isCancelled || isSimulatingRef.current) return;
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
      if (isCancelled || isSimulatingRef.current) return { ok: false, reason: 'cancelled' };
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
            if (isCancelled || isSimulatingRef.current) return { ok: false, reason: 'cancelled' };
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

        if (canPollCloud && !isCancelled && !isSimulatingRef.current) {
          const { controller, release } = createManagedController(2200);
          try {
            const start = Date.now();
            const response = await fetch(`${fbUrl}/smart_home/telemetry.json`, { signal: controller.signal });
            release();
            if (isCancelled || isSimulatingRef.current) return { ok: false, reason: 'cancelled' };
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

            if (!data && !isCancelled && !isSimulatingRef.current) {
              const fallbackReq = createManagedController(2000);
              try {
                const r2 = await fetch(`${fbUrl}/smart_home.json`, { signal: fallbackReq.controller.signal });
                fallbackReq.release();
                if (isCancelled || isSimulatingRef.current) return { ok: false, reason: 'cancelled' };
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

        if (isCancelled || isSimulatingRef.current) return { ok: false, reason: 'cancelled' };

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
    isSimulating,
    networkConfig.hardwareServerUrl,
    networkConfig.firebaseUrl,
    networkConfig.useFirebase,
    getTargetLanUrl,
    getFirebaseUrl,
    applyIncomingTelemetry,
  ]);

  // Kích hoạt làm mới telemetry 1 lần ngay lập tức (dùng cho kéo-để-làm-mới trên Dashboard)
  const refreshNow = useCallback(async () => {
    if (isSimulatingRef.current) {
      return { ok: false, reason: 'simulating' };
    }
    if (fetchOnceRef.current) {
      return fetchOnceRef.current({ forceCloud: true });
    }
    return { ok: false, reason: 'unavailable' };
  }, []);

  // Gửi lệnh điều khiển song song lên Firebase Cloud (khi bật useFirebase) & mạng LAN ESP32 (không chặn UI)
  const dispatchPatchCommand = useCallback(
    (firebasePatch, lanPayload = {}, lanEndpoint = '/api/light') => {
      if (isSimulatingRef.current) return;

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
              if (res.ok && !isSimulatingRef.current) {
                updateLatencyIfSignificant(Date.now() - cmdTimestamp);
              }
            })
            .catch(() => clearTimeout(timeoutId));
        } catch (e) {}
      }
    },
    [getFirebaseUrl, getTargetLanUrl, updateLatencyIfSignificant]
  );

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

  // Hàm điều khiển Giàn phơi quần áo (giữ tương thích API cũ, tôn trọng isSimulating & useFirebase)
  const toggleClothesRack = useCallback(
    async (customAction) => {
      try {
        const nextState = customAction !== undefined ? Boolean(customAction) : !isClothesOut;
        setIsClothesOut(nextState);

        const fbUrl = getFirebaseUrl();
        if (!isSimulatingRef.current && networkConfigRef.current.useFirebase && fbUrl) {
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

  // Kiểm tra kết nối LAN trực tiếp tới ESP32 (tự thêm http:// và không ghi đè cảm biến khi đang mô phỏng)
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
          // Nếu đang bật Chế độ Mô phỏng thì chỉ báo độ trễ kiểm tra, không ghi đè dữ liệu mô phỏng
          if (!isSimulatingRef.current) {
            applyIncomingTelemetry(json, 'Wi-Fi LAN', latency, true);
          }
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

  // Sự kiện mô phỏng nhanh phục vụ kiểm thử giao diện (luôn cập nhật history và giới hạn alerts <= 50)
  const triggerSimulationEvent = useCallback((eventType) => {
    const now = Date.now();
    const timeStr = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const appendHistory = (sensor, val) => [...(Array.isArray(sensor.history) ? sensor.history : []).slice(-9), val];

    if (eventType === 'high_temp') {
      const nextSensors = sensorsRef.current.map(s =>
        s.type === SENSOR_TYPES.TEMPERATURE
          ? { ...s, value: 41.5, status: 'Quá nhiệt!', history: appendHistory(s, 41.5) }
          : s
      );
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);
      setAlerts(prev => [
        {
          id: `alert_sim_${now}`,
          title: 'Nhiệt độ cao 41.5°C',
          message: 'Nhiệt độ phòng khách vượt ngưỡng an toàn (38°C).',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev.slice(0, 49),
      ]);
    } else if (eventType === 'fire_alert') {
      const nextSensors = sensorsRef.current.map(s =>
        s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'
          ? { ...s, value: 3500, status: 'Phát hiện LỬA!', isDetected: true, history: appendHistory(s, 3500) }
          : s
      );
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);
      const nextLeds = { ...sensorLedsRef.current, flame: true };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
      setAlerts(prev => [
        {
          id: `alert_fire_${now}`,
          title: 'Báo động cháy',
          message: 'Phát hiện tín hiệu ngọn lửa! Đèn cảnh báo và còi đang hoạt động.',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev.slice(0, 49),
      ]);
    } else if (eventType === 'clear_fire') {
      const nextSensors = sensorsRef.current.map(s =>
        s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'
          ? { ...s, value: 0, status: 'An toàn', isDetected: false, history: appendHistory(s, 0) }
          : s
      );
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);
      const nextLeds = { ...sensorLedsRef.current, flame: false };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
    } else if (eventType === 'loud_sound') {
      const nextSound = !sensorLedsRef.current.sound;
      const nextSensors = sensorsRef.current.map(s =>
        s.type === SENSOR_TYPES.SOUND
          ? { ...s, value: 92, status: 'Ồn ào', history: appendHistory(s, 92) }
          : s
      );
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);
      const nextLeds = { ...sensorLedsRef.current, sound: nextSound };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
      setAlerts(prev => [
        {
          id: `alert_sound_${now}`,
          title: 'Phát hiện tiếng vỗ tay',
          message: `Âm thanh đạt 92 dB. Đã ${nextSound ? 'bật' : 'tắt'} Đèn phòng khách.`,
          type: 'warning',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev.slice(0, 49),
      ]);
    } else if (eventType === 'motion_detected') {
      // Đảo dựa trên chính giá trị cảm biến PIR rồi đồng bộ sang Đèn 2 (pir)
      const currentMotionSensor = sensorsRef.current.find(
        s => s.id === 'sensor_motion' || s.type === SENSOR_TYPES.MOTION
      );
      const nextMotion = !(Number(currentMotionSensor?.value || 0) >= 1);
      const nextVal = nextMotion ? 1 : 0;

      const nextSensors = sensorsRef.current.map(s =>
        s.id === 'sensor_motion' || s.type === SENSOR_TYPES.MOTION
          ? {
              ...s,
              value: nextVal,
              isDetected: nextMotion,
              status: nextMotion ? 'Có chuyển động' : 'Yên tĩnh',
              history: appendHistory(s, nextVal),
            }
          : s
      );
      sensorsRef.current = nextSensors;
      setSensors(nextSensors);

      const nextLeds = { ...sensorLedsRef.current, pir: nextMotion };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
    } else if (eventType === 'invalid_rfid') {
      setRfidInfo(prev => ({
        ...prev,
        lastUid: '8A4B2C1D',
        lastScanTime: timeStr,
        isValid: false,
      }));
      setAlerts(prev => [
        {
          id: `alert_rfid_${now}`,
          title: 'Thẻ RFID không hợp lệ',
          message: 'Phát hiện quẹt thẻ lạ (UID: 8A4B2C1D). Cổng đã từ chối mở.',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev.slice(0, 49),
      ]);
    }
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

    isSimulatingRef.current = false;
    setIsSimulatingState(false);

    detectedEsp32IpRef.current = null;
    setDetectedEsp32Ip(null);

    setRfidInfo(INITIAL_RFID_INFO);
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
      isSimulating,
      setIsSimulating,
      isHardwareConnected,
      connectionSource,
      lastSyncLatencyMs,
      isLightOn,
      sensorLeds,
      rfidInfo,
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
      testLanConnection,
      refreshNow,
      addSensor,
      removeSensor,
      updateSensorThresholds,
      triggerSimulationEvent,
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
      isSimulating,
      setIsSimulating,
      isHardwareConnected,
      connectionSource,
      lastSyncLatencyMs,
      isLightOn,
      sensorLeds,
      rfidInfo,
      detectedEsp32Ip,
      networkConfig,
      isClothesOut,
      toggleGate,
      toggleLight,
      toggleLed,
      setAllLeds,
      toggleClothesRack,
      updateGateMode,
      testLanConnection,
      refreshNow,
      addSensor,
      removeSensor,
      updateSensorThresholds,
      triggerSimulationEvent,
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
