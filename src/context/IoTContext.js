import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { INITIAL_SENSORS, INITIAL_GATE_STATE, SENSOR_TYPES } from '../constants/initialSensors';
import { StorageService } from '../services/storageService';
import { simulateSensorStep } from '../services/simulationService';

const IoTContext = createContext(null);

const DEFAULT_FIREBASE_URL = 'https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app';
const DEFAULT_LAN_URL = 'http://192.168.1.6';

export const IoTProvider = ({ children }) => {
  // Danh sách các cảm biến phần cứng thực tế và cảm biến mở rộng
  const [sensors, setSensors] = useState(INITIAL_SENSORS);
  // Trạng thái kiểm soát cổng ra vào (Servo SG90 & RFID RC522)
  const [gateState, setGateState] = useState(INITIAL_GATE_STATE);
  // Trạng thái giàn phơi quần áo thông minh (giữ tương thích state)
  const [isClothesOut, setIsClothesOut] = useState(false);
  // Danh sách nhật ký cảnh báo và thông báo hệ thống
  const [alerts, setAlerts] = useState([
    {
      id: 'alert_initial',
      title: 'Hệ thống khởi động',
      message: 'Các cảm biến phần cứng ESP32 đã sẵn sàng thu thập dữ liệu.',
      type: 'info',
      time: '08:00',
      date: 'Hôm nay',
    },
  ]);
  // Chế độ mô phỏng khi không có phần cứng
  const [isSimulating, setIsSimulating] = useState(false);
  // Trạng thái kết nối với phần cứng ESP32
  const [isHardwareConnected, setIsHardwareConnected] = useState(false);
  // Nguồn kết nối đang hoạt động (Wi-Fi LAN hoặc Firebase Cloud Live)
  const [connectionSource, setConnectionSource] = useState('Chờ thiết bị');
  // Độ trễ đồng bộ gần nhất (ms) để theo dõi tốc độ phản hồi
  const [lastSyncLatencyMs, setLastSyncLatencyMs] = useState(null);
  // Trạng thái bật/tắt của đèn LED chiếu sáng tổng (GPIO 2 - điều khiển App/Web)
  const [isLightOn, setIsLightOn] = useState(false);
  // Trạng thái 3 đèn LED cảm biến riêng trên ESP32 (Lửa: GPIO 25, PIR: GPIO 33, Âm thanh: GPIO 14)
  const [sensorLeds, setSensorLeds] = useState({
    flame: false,
    pir: false,
    sound: false,
  });
  // Thông tin quẹt thẻ RFID RC522 gần nhất
  const [rfidInfo, setRfidInfo] = useState({
    lastUid: '',
    masterUid: '620F0307',
    lastScanTime: '',
    isValid: false,
  });
  // Địa chỉ IP của ESP32 tự động nhận diện từ Firebase Cloud
  const [detectedEsp32Ip, setDetectedEsp32Ip] = useState(null);
  // Cấu hình mạng kết nối Firebase Cloud và Web Server ESP32 LAN
  const [networkConfig, setNetworkConfig] = useState({
    hardwareServerUrl: DEFAULT_LAN_URL,
    isConnected: false,
    useFirebase: true,
    firebaseUrl: DEFAULT_FIREBASE_URL,
  });

  // Các ref giữ giá trị mới nhất để thao tác click luôn phản hồi tức thì và không bị closure cũ
  const autoCloseTimerRef = useRef(null);
  const lastAlertTimes = useRef({});
  const isLightOnRef = useRef(isLightOn);
  const gateStateRef = useRef(gateState);
  const detectedEsp32IpRef = useRef(detectedEsp32Ip);
  const networkConfigRef = useRef(networkConfig);

  // Chống double-tap vật lý cực ngắn (90ms) để click liên tiếp không bị nuốt lệnh
  const lastLightClickRef = useRef(0);
  const lastGateClickRef = useRef(0);

  // Khóa đồng bộ thông minh: Chỉ giữ trạng thái kỳ vọng trong 2.6 giây hoặc tự mở khóa ngay khi thiết bị xác nhận khớp
  const pendingLightRef = useRef(null); // { value: boolean, expiresAt: number }
  const pendingGateRef = useRef(null);  // { value: boolean, expiresAt: number }

  // Bộ đệm lưu telemetry mới nhất phục vụ ghép mảnh dữ liệu từ Firebase SSE (EventSource)
  const latestTelemetryRef = useRef({});

  // Cập nhật ref đồng bộ với state hiện tại
  useEffect(() => {
    isLightOnRef.current = isLightOn;
  }, [isLightOn]);

  useEffect(() => {
    gateStateRef.current = gateState;
  }, [gateState]);

  useEffect(() => {
    detectedEsp32IpRef.current = detectedEsp32Ip;
  }, [detectedEsp32Ip]);

  useEffect(() => {
    networkConfigRef.current = networkConfig;
  }, [networkConfig]);

  // Chuẩn hóa địa chỉ LAN ESP32 (loại bỏ cổng :5000 cũ nếu có)
  const getTargetLanUrl = useCallback(() => {
    const rawUrl = detectedEsp32IpRef.current || networkConfigRef.current.hardwareServerUrl || DEFAULT_LAN_URL;
    return rawUrl.replace(':5000', '').replace(/\/+$/, '');
  }, []);

  // Chuẩn hóa URL Firebase Realtime Database
  const getFirebaseUrl = useCallback(() => {
    return (networkConfigRef.current.firebaseUrl || DEFAULT_FIREBASE_URL).replace(/\/+$/, '');
  }, []);

  // Hàm tạo cảnh báo không trùng lặp (giãn cách 20 giây cho cùng 1 cảm biến)
  const checkAndPushAlert = useCallback((sensor, severity) => {
    const now = Date.now();
    const lastTime = lastAlertTimes.current[sensor.id] || 0;
    if (now - lastTime < 20000) return;
    lastAlertTimes.current[sensor.id] = now;

    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: `Cảnh báo: ${sensor.name}`,
      message: `Chỉ số đạt mức ${sensor.value} ${sensor.unit} (${sensor.status})! Vượt mức nguy hiểm ${sensor.dangerThreshold} ${sensor.unit}.`,
      type: severity,
      time: timeStr,
      date: 'Vừa xong',
    };

    setAlerts(prev => [newAlert, ...prev.slice(0, 49)]);
  }, []);

  // Tải trạng thái đã lưu trữ từ bộ nhớ máy khi mở ứng dụng
  useEffect(() => {
    async function loadData() {
      const savedSensors = await StorageService.getSensors();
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
          setSensors(cleanSensors);
        } else {
          setSensors(INITIAL_SENSORS);
        }
      } else {
        setSensors(INITIAL_SENSORS);
      }

      const savedGate = await StorageService.getGateState();
      if (savedGate) {
        if (savedGate.logs && Array.isArray(savedGate.logs)) {
          savedGate.logs = savedGate.logs.map(log => ({
            ...log,
            method: typeof log.method === 'string' ? log.method : 'Điều khiển qua App / Web',
          }));
        }
        setGateState(savedGate);
      }

      const savedAlerts = await StorageService.getAlerts();
      if (savedAlerts && Array.isArray(savedAlerts)) {
        setAlerts(savedAlerts);
      }

      const savedSettings = await StorageService.getSettings();
      if (savedSettings) {
        if (!savedSettings.hardwareServerUrl || savedSettings.hardwareServerUrl.includes('192.168.1.100') || savedSettings.hardwareServerUrl.includes(':5000')) {
          savedSettings.hardwareServerUrl = DEFAULT_LAN_URL;
        }
        if (!savedSettings.firebaseUrl || savedSettings.firebaseUrl.includes('smart-iot-group3') || !savedSettings.firebaseUrl.includes('ltdd-945a5')) {
          savedSettings.firebaseUrl = DEFAULT_FIREBASE_URL;
        }
        savedSettings.useFirebase = true;
        setNetworkConfig(prev => ({ ...prev, ...savedSettings, useFirebase: true }));
      }
    }
    loadData();
  }, []);

  // Lưu trạng thái cảm biến vào bộ nhớ (Debounce 2000ms để tránh ghi đĩa liên tục gây lag)
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveSensors(sensors);
    }, 2000);
    return () => clearTimeout(timer);
  }, [sensors]);

  // Lưu trạng thái cổng vào bộ nhớ (Debounce 1000ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveGateState(gateState);
    }, 1000);
    return () => clearTimeout(timer);
  }, [gateState]);

  // Lưu lịch sử thông báo vào bộ nhớ (Debounce 1500ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      StorageService.saveAlerts(alerts);
    }, 1500);
    return () => clearTimeout(timer);
  }, [alerts]);

  // Vòng lặp mô phỏng sinh dữ liệu khi bật chế độ Simulation
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      setSensors(prevSensors => {
        const nextSensors = simulateSensorStep(prevSensors);
        nextSensors.forEach(sensor => {
          if (sensor.value >= sensor.dangerThreshold && sensor.type !== SENSOR_TYPES.GATE) {
            checkAndPushAlert(sensor, 'danger');
          }
        });
        return nextSensors;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [isSimulating, checkAndPushAlert]);

  // Hàm áp dụng dữ liệu telemetry nhận từ ESP32 LAN hoặc Firebase Cloud (có chống giật và chỉ render khi thay đổi)
  const applyIncomingTelemetry = useCallback((data, activeSource, latencyMs = null) => {
    if (!data || typeof data !== 'object') return;

    setIsHardwareConnected(prev => (prev ? prev : true));
    if (activeSource) {
      setConnectionSource(prev => (prev === activeSource ? prev : activeSource));
    }
    if (latencyMs !== null) {
      setLastSyncLatencyMs(latencyMs);
    }

    const now = Date.now();

    // 1. Đồng bộ trạng thái đèn Nhà tổng dùng chung với đèn Âm thanh (GPIO 14)
    const incomingSharedLight = data.light !== undefined ? Boolean(data.light) : (data.led_sound !== undefined ? Boolean(data.led_sound) : undefined);
    if (incomingSharedLight !== undefined) {
      const pending = pendingLightRef.current;
      if (pending && now < pending.expiresAt) {
        if (incomingSharedLight === pending.value) {
          pendingLightRef.current = null;
        }
      } else {
        pendingLightRef.current = null;
        if (incomingSharedLight !== isLightOnRef.current) {
          isLightOnRef.current = incomingSharedLight;
          setIsLightOn(incomingSharedLight);
        }
      }
    }

    // 1b. Đồng bộ trạng thái 3 đèn LED (Lửa: GPIO 25, PIR: GPIO 33, Đèn tổng/Âm thanh: GPIO 14)
    if (data.led_flame !== undefined || data.led_pir !== undefined || incomingSharedLight !== undefined) {
      setSensorLeds(prev => {
        const nextFlame = data.led_flame !== undefined ? Boolean(data.led_flame) : prev.flame;
        const nextPir = data.led_pir !== undefined ? Boolean(data.led_pir) : prev.pir;
        const nextSound = incomingSharedLight !== undefined ? isLightOnRef.current : prev.sound;
        if (nextFlame === prev.flame && nextPir === prev.pir && nextSound === prev.sound) {
          return prev;
        }
        return { flame: nextFlame, pir: nextPir, sound: nextSound };
      });
    }

    // 2. Đồng bộ trạng thái giàn phơi nếu có
    if (data.roof !== undefined) {
      const nextRoof = Boolean(data.roof);
      setIsClothesOut(prev => (prev === nextRoof ? prev : nextRoof));
    }

    // 3. Tự động lưu địa chỉ IP của ESP32
    if (data.ip && typeof data.ip === 'string' && data.ip.trim().length > 0) {
      const cleanIp = data.ip.trim();
      const formattedIp = cleanIp.startsWith('http') ? cleanIp : `http://${cleanIp}`;
      if (detectedEsp32IpRef.current !== formattedIp) {
        detectedEsp32IpRef.current = formattedIp;
        setDetectedEsp32Ip(formattedIp);
      }
    }

    // 4. Cập nhật thông tin thẻ RFID vừa quẹt
    if (data.rfid && String(data.rfid).trim().length > 0) {
      const cleanUid = String(data.rfid).toUpperCase().trim();
      setRfidInfo(prev => {
        if (prev.lastUid !== cleanUid) {
          const isValid = cleanUid === '620F0307' || cleanUid === '239A6C06' || cleanUid === (data.master || '').toUpperCase();
          return {
            lastUid: cleanUid,
            masterUid: data.master || '620F0307',
            lastScanTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            isValid,
          };
        }
        return prev;
      });
    }

    // 5. Cập nhật giá trị cảm biến với thuật toán Diffing (chỉ tạo mảng mới khi có thay đổi)
    setSensors(prevSensors => {
      let baseSensors = prevSensors.filter(
        s => s.id !== 'sensor_rain' && s.id !== 'sensor_water' && s.type !== SENSOR_TYPES.WATER
      );

      let hasAddedMissing = false;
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
      const nextSensors = baseSensors.map(s => {
        let val = s.value;
        let status = s.status;

        if (s.type === SENSOR_TYPES.TEMPERATURE && data.temp !== undefined) {
          val = Number(data.temp);
          status = val >= s.dangerThreshold ? 'Quá nhiệt!' : val >= s.warningThreshold ? 'Hơi nóng' : 'Mát mẻ';
        } else if (s.type === SENSOR_TYPES.HUMIDITY && data.hum !== undefined) {
          val = Number(data.hum);
          status = val >= s.dangerThreshold ? 'Quá ẩm' : val >= s.warningThreshold ? 'Khá ẩm' : 'Thoải mái';
        } else if ((s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame') && (data.flame !== undefined || data.flame_val !== undefined)) {
          val = Number(data.flame_val !== undefined ? data.flame_val : (data.flame ? 2500 : 0));
          const isFire = Boolean(data.flame);
          status = isFire ? 'Phát hiện LỬA!' : 'An toàn';
        } else if ((s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion') && data.motion !== undefined) {
          const isMotion = Boolean(data.motion);
          val = isMotion ? 1 : 0;
          status = isMotion ? 'Phát hiện chuyển động!' : 'Bình thường';
        } else if ((s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound') && (data.sound !== undefined || data.sound_val !== undefined)) {
          const isSound = Boolean(data.sound);
          let soundDb = Number(data.sound_val);
          if (isNaN(soundDb) || soundDb <= 0) {
            soundDb = isSound ? 85 : 48;
          } else if (soundDb > 150) {
            soundDb = Math.round(45 + Math.min(53, Math.max(0, (soundDb - 1500) / 25)));
          }
          val = soundDb;
          status = (isSound || val >= 75) ? 'Phát hiện tiếng ồn!' : 'Yên tĩnh';
        }

        if (val !== s.value || status !== s.status) {
          hasChanged = true;
          const currentHistory = s.history || [];
          const updatedHistory = [...currentHistory.slice(-9), val];

          const updatedSensor = {
            ...s,
            value: val,
            status,
            history: updatedHistory,
          };

          if (val >= s.dangerThreshold || (Boolean(data.flame) && (s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'))) {
            checkAndPushAlert(updatedSensor, 'danger');
          }

          return updatedSensor;
        }
        return s;
      });

      return hasChanged ? nextSensors : prevSensors;
    });

    // 6. Đồng bộ trạng thái cổng đóng/mở với cơ chế xác nhận thông minh
    if (data.gate !== undefined) {
      const incomingGate = Boolean(data.gate);
      const pending = pendingGateRef.current;
      if (pending && now < pending.expiresAt) {
        if (incomingGate === pending.value) {
          pendingGateRef.current = null;
        }
      } else {
        pendingGateRef.current = null;
        if (incomingGate !== gateStateRef.current.isOpen) {
          setGateState(prev => (prev.isOpen !== incomingGate ? { ...prev, isOpen: incomingGate } : prev));
        }
      }
    }
  }, [checkAndPushAlert]);

  // KÊNH ĐỒNG BỘ THỜI GIAN THỰC (SSE EventSource trên Web + LAN Direct + Fallback Polling trên Native)
  useEffect(() => {
    if (isSimulating) {
      setIsHardwareConnected(false);
      setConnectionSource('Mô phỏng');
      return;
    }

    const fbUrl = getFirebaseUrl();
    const isHttpsWeb = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
    const supportsSSE = typeof EventSource !== 'undefined' && networkConfig.useFirebase && Boolean(fbUrl);

    let eventSource = null;
    let sseConnected = false;

    // 1. Kết nối Firebase Realtime SSE (EventSource) để nhận đẩy dữ liệu tức thì <150ms trên Web
    if (supportsSSE) {
      try {
        eventSource = new EventSource(`${fbUrl}/smart_home/telemetry.json`);

        const handleSsePayload = (rawEvent) => {
          try {
            const parsed = JSON.parse(rawEvent.data);
            if (!parsed) return;
            const { path, data } = parsed;
            if (path === '/') {
              if (rawEvent.type === 'put') {
                latestTelemetryRef.current = (data && typeof data === 'object') ? { ...data } : {};
              } else if (rawEvent.type === 'patch' && data && typeof data === 'object') {
                latestTelemetryRef.current = { ...latestTelemetryRef.current, ...data };
              }
            } else if (typeof path === 'string' && path.length > 1) {
              const key = path.replace(/^\/+/, '').split('/')[0];
              latestTelemetryRef.current = { ...latestTelemetryRef.current, [key]: data };
            }

            const snapshot = latestTelemetryRef.current;
            if (snapshot && (snapshot.temp !== undefined || snapshot.gate !== undefined || snapshot.light !== undefined || snapshot.rfid !== undefined)) {
              sseConnected = true;
              applyIncomingTelemetry(snapshot, 'Cloud Live');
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

    // 2. Vòng lặp LAN Direct (khi ở HTTP/Expo Go) và Fallback Polling (khi không có SSE)
    let isFetching = false;
    const fetchOnce = async () => {
      if (isFetching) return;
      isFetching = true;

      try {
        let data = null;
        let activeSource = '';
        let latencyMs = null;

        // Ưu tiên LAN HTTP trực tiếp tới ESP32 nếu không phải trang HTTPS Web
        const lanUrl = getTargetLanUrl();
        if (!isHttpsWeb && lanUrl) {
          try {
            const start = Date.now();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 850);
            const response = await fetch(`${lanUrl}/api/sensors`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (response.ok) {
              data = await response.json();
              activeSource = 'Wi-Fi LAN';
              latencyMs = Date.now() - start;
            }
          } catch (err) {}
        }

        // Nếu LAN không kết nối được và SSE chưa nhận luồng (hoặc đang chạy trên Expo Go), đọc Firebase GET
        if (!data && !sseConnected && fbUrl) {
          try {
            const start = Date.now();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2200);
            const response = await fetch(`${fbUrl}/smart_home/telemetry.json`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (response.ok) {
              const fbData = await response.json();
              if (fbData && typeof fbData === 'object' && (fbData.temp !== undefined || fbData.gate !== undefined || fbData.rfid !== undefined)) {
                data = fbData;
                activeSource = 'Firebase Cloud';
                latencyMs = Date.now() - start;
              }
            }

            if (!data) {
              const c2 = new AbortController();
              const t2 = setTimeout(() => c2.abort(), 2000);
              const r2 = await fetch(`${fbUrl}/smart_home.json`, { signal: c2.signal });
              clearTimeout(t2);
              if (r2.ok) {
                const rootData = await r2.json();
                const candidate = rootData?.telemetry || rootData;
                if (candidate && (candidate.temp !== undefined || candidate.gate !== undefined)) {
                  data = candidate;
                  activeSource = 'Firebase Cloud';
                  latencyMs = Date.now() - start;
                }
              }
            }
          } catch (err) {}
        }

        if (data) {
          latestTelemetryRef.current = data;
          applyIncomingTelemetry(data, activeSource, latencyMs);
        } else if (!sseConnected) {
          setIsHardwareConnected(false);
        }
      } finally {
        isFetching = false;
      }
    };

    // Chạy ngay lần đầu để không phải chờ chu kỳ đầu tiên
    fetchOnce();
    const intervalMs = isHttpsWeb && supportsSSE ? 5000 : 850;
    const interval = setInterval(fetchOnce, intervalMs);

    return () => {
      clearInterval(interval);
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [isSimulating, networkConfig.hardwareServerUrl, networkConfig.firebaseUrl, networkConfig.useFirebase, getTargetLanUrl, getFirebaseUrl, applyIncomingTelemetry]);

  // Gửi lệnh điều khiển song song tới LAN ESP32 & Firebase Cloud (0ms blocking trên UI)
  const dispatchDeviceCommand = useCallback((deviceKey, nextBool, extraLanPayload = {}, lanEndpoint = '/api/light') => {
    const fbUrl = getFirebaseUrl();
    const isHttps = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
    const cmdTimestamp = Date.now();

    // 1. Gửi song song lệnh + cập nhật telemetry lên Firebase Cloud
    if (fbUrl) {
      Promise.allSettled([
        fetch(`${fbUrl}/smart_home/commands.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [deviceKey]: nextBool, cmdAt: cmdTimestamp }),
        }),
        fetch(`${fbUrl}/smart_home/telemetry.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [deviceKey]: nextBool }),
        }),
      ]).catch(() => {});
    }

    // 2. Gửi song song trực tiếp qua mạng LAN tới ESP32 (nếu không bị chặn mixed-content HTTPS)
    if (!isHttps) {
      try {
        const lanUrl = getTargetLanUrl();
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 500);
        fetch(`${lanUrl}${lanEndpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(extraLanPayload),
          signal: controller.signal,
        })
          .then(res => {
            clearTimeout(timeoutId);
            if (res.ok) {
              setLastSyncLatencyMs(Date.now() - cmdTimestamp);
            }
          })
          .catch(() => clearTimeout(timeoutId));
      } catch (e) {}
    }
  }, [getFirebaseUrl, getTargetLanUrl]);

  // Điều khiển BẬT / TẮT đèn LED D2 tức thì (Optimistic UI 0ms, hỗ trợ ép trạng thái cho Ngữ cảnh)
  const toggleLight = useCallback((forceState = null) => {
    const now = Date.now();
    const isExplicit = typeof forceState === 'boolean';
    // Chỉ chống double-fire trong cùng 90ms (tránh sự kiện chạm kép vô tình)
    if (!isExplicit && now - lastLightClickRef.current < 90) return;
    lastLightClickRef.current = now;

    const nextState = isExplicit ? forceState : !isLightOnRef.current;
    if (isExplicit && nextState === isLightOnRef.current) return;

    isLightOnRef.current = nextState;
    pendingLightRef.current = { value: nextState, expiresAt: now + 2600 };

    // Phản hồi giao diện ngay lập tức (đồng bộ cả Đèn Nhà tổng & Đèn Âm thanh GPIO 14)
    setIsLightOn(nextState);
    setSensorLeds(prev => ({ ...prev, sound: nextState }));

    // Gửi lệnh song song xuống thiết bị
    dispatchDeviceCommand('light', nextState, { light: nextState, on: nextState }, '/api/light');
  }, [dispatchDeviceCommand]);

  // Hàm điều khiển Giàn phơi quần áo (giữ tương thích API cũ)
  const toggleClothesRack = useCallback(async (customAction) => {
    try {
      const nextState = customAction !== undefined ? Boolean(customAction) : !isClothesOut;
      setIsClothesOut(nextState);

      const fbUrl = getFirebaseUrl();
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
  }, [isClothesOut, getFirebaseUrl]);

  // Điều khiển ĐÓNG / MỞ CỔNG tức thì (Optimistic UI 0ms, không chặn click nhanh)
  const toggleGate = useCallback((method = 'Điều khiển qua App', forceState = null) => {
    const now = Date.now();
    if (now - lastGateClickRef.current < 90) return;
    lastGateClickRef.current = now;

    const safeMethod = typeof method === 'string' && method.trim().length > 0
      ? method
      : 'Điều khiển qua App';

    const currentGate = gateStateRef.current;
    const willBeOpen = forceState !== null ? Boolean(forceState) : !currentGate.isOpen;
    const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    pendingGateRef.current = { value: willBeOpen, expiresAt: now + 2600 };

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

    // Gửi lệnh song song xuống thiết bị
    dispatchDeviceCommand(
      'gate',
      willBeOpen,
      { open: willBeOpen, action: willBeOpen ? 'OPEN' : 'CLOSE', method: safeMethod },
      '/api/gate'
    );

    // Xử lý tự động đóng cổng nếu chế độ Auto-Close đang bật
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }

    if (willBeOpen && currentGate.mode === 'Auto-Close' && currentGate.autoCloseDelaySec > 0) {
      const delaySec = currentGate.autoCloseDelaySec;
      autoCloseTimerRef.current = setTimeout(() => {
        const closeNow = Date.now();
        const closeTimeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        pendingGateRef.current = { value: false, expiresAt: closeNow + 2600 };

        dispatchDeviceCommand(
          'gate',
          false,
          { open: false, action: 'CLOSE', method: `Tự động đóng (${delaySec}s)` },
          '/api/gate'
        );

        setGateState(current => {
          const closed = {
            ...current,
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
              ...(current.logs || []).slice(0, 49),
            ],
          };
          gateStateRef.current = closed;
          return closed;
        });
      }, delaySec * 1000);
    }

    // Thêm thông báo lịch sử cổng (chống spam trong 2.5 giây)
    setAlerts(prev => {
      const lastGateAlert = prev.find(a => a.id.startsWith('alert_gate_'));
      if (lastGateAlert) {
        const tsPart = Number(lastGateAlert.id.split('_')[2] || 0);
        if (Math.abs(now - tsPart) < 2500) return prev;
      }
      const newAlert = {
        id: `alert_gate_${now}`,
        title: willBeOpen ? 'Cổng đã mở' : 'Cổng đã khóa an toàn',
        message: `Cổng ra vào được ${willBeOpen ? 'mở' : 'đóng'} bởi: ${safeMethod}`,
        type: 'info',
        time: nowStr,
        date: 'Vừa xong',
      };
      return [newAlert, ...prev.slice(0, 49)];
    });
  }, [dispatchDeviceCommand]);

  const updateGateMode = useCallback((mode, delaySec = 10) => {
    setGateState(prev => {
      const next = { ...prev, mode, autoCloseDelaySec: delaySec };
      gateStateRef.current = next;
      return next;
    });
  }, []);

  // Kiểm tra kết nối LAN trực tiếp từ màn hình Cài đặt
  const testLanConnection = useCallback(async (customUrl) => {
    const target = (customUrl || getTargetLanUrl()).replace(':5000', '').replace(/\/+$/, '');
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);
      const res = await fetch(`${target}/api/sensors`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const latency = Date.now() - start;
        const json = await res.json();
        applyIncomingTelemetry(json, 'Wi-Fi LAN', latency);
        return { ok: true, latency };
      }
      return { ok: false, error: `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err?.message || 'Không thể kết nối LAN' };
    }
  }, [getTargetLanUrl, applyIncomingTelemetry]);

  const addSensor = useCallback((sensorData) => {
    const newSensor = {
      id: `sensor_${Date.now()}`,
      type: sensorData.type || SENSOR_TYPES.CUSTOM,
      name: sensorData.name || 'Cảm biến mới',
      location: sensorData.location || 'Khu vực chưa đặt tên',
      unit: sensorData.unit || '',
      value: sensorData.min || 0,
      min: Number(sensorData.min) || 0,
      max: Number(sensorData.max) || 100,
      warningThreshold: Number(sensorData.warningThreshold) || 70,
      dangerThreshold: Number(sensorData.dangerThreshold) || 90,
      icon: sensorData.icon || 'hardware-chip-outline',
      color: sensorData.color || '#3B82F6',
      status: 'Bình thường',
      history: [sensorData.min || 0],
      isCustom: true,
      description: sensorData.description || '',
    };

    setSensors(prev => [...prev, newSensor]);

    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setAlerts(prev => [
      {
        id: `alert_add_${Date.now()}`,
        title: 'Đã thêm cảm biến mới',
        message: `Đã kết nối thành công: ${newSensor.name} (${newSensor.location})`,
        type: 'info',
        time: timeStr,
        date: 'Vừa xong',
      },
      ...prev,
    ]);
  }, []);

  const removeSensor = useCallback((sensorId) => {
    setSensors(prev => prev.filter(s => s.id !== sensorId));
  }, []);

  const updateSensorThresholds = useCallback((sensorId, warningThreshold, dangerThreshold) => {
    setSensors(prev =>
      prev.map(s =>
        s.id === sensorId
          ? { ...s, warningThreshold: Number(warningThreshold), dangerThreshold: Number(dangerThreshold) }
          : s
      )
    );
  }, []);

  const triggerSimulationEvent = useCallback((eventType) => {
    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (eventType === 'high_temp') {
      setSensors(prev =>
        prev.map(s => (s.type === SENSOR_TYPES.TEMPERATURE ? { ...s, value: 41.5, status: 'Quá nhiệt nghiêm trọng!' } : s))
      );
      setAlerts(prev => [
        {
          id: `alert_sim_${Date.now()}`,
          title: 'Quá nhiệt môi trường 41.5°C',
          message: 'Cảm biến nhiệt độ phòng khách vượt mức báo động nguy hiểm (Ngưỡng 40°C)!',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'fire_alert') {
      setSensors(prev =>
        prev.map(s => ((s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame') ? { ...s, value: 3500, status: 'Phát hiện LỬA!' } : s))
      );
      setSensorLeds(prev => ({ ...prev, flame: true }));
      setAlerts(prev => [
        {
          id: `alert_fire_${Date.now()}`,
          title: 'BÁO ĐỘNG CHÁY: Phát hiện ngọn lửa',
          message: 'Cảm biến lửa GPIO 32 ghi nhận tín hiệu lửa khẩn cấp! Đang nháy LED Đỏ (GPIO 25) và hú còi.',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'loud_sound') {
      const nextSoundLight = !isLightOnRef.current;
      setSensors(prev =>
        prev.map(s => (s.type === SENSOR_TYPES.SOUND ? { ...s, value: 95, status: 'Tiếng ồn nguy hiểm!' } : s))
      );
      isLightOnRef.current = nextSoundLight;
      setIsLightOn(nextSoundLight);
      setSensorLeds(prev => ({ ...prev, sound: nextSoundLight }));
      setAlerts(prev => [
        {
          id: `alert_sound_${Date.now()}`,
          title: 'Phát hiện tiếng vỗ tay / âm thanh lớn',
          message: `Âm thanh đạt 95 dB vượt ngưỡng. Đã ${nextSoundLight ? 'BẬT' : 'TẮT'} Đèn Nhà tổng / Âm thanh (GPIO 14)!`,
          type: 'warning',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'invalid_rfid') {
      setAlerts(prev => [
        {
          id: `alert_rfid_${Date.now()}`,
          title: 'Cảnh báo an ninh cổng: Thẻ RFID lạ',
          message: 'Phát hiện quẹt thẻ không hợp lệ (UID: 8A4B2C1D). Cổng đã từ chối mở!',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    }
  }, []);

  const clearAlerts = useCallback(() => setAlerts([]), []);

  const clearGateLogs = useCallback(() => {
    setGateState(prev => {
      const updated = { ...prev, logs: [] };
      gateStateRef.current = updated;
      StorageService.saveGateState(updated);
      return updated;
    });
  }, []);

  const dismissAlert = useCallback((alertId) => {
    setAlerts(prev => prev.filter(a => a.id !== alertId));
  }, []);

  const updateSettings = useCallback((newConfig) => {
    setNetworkConfig(prev => {
      const merged = { ...prev, ...newConfig };
      networkConfigRef.current = merged;
      StorageService.saveSettings(merged);
      return merged;
    });
  }, []);

  const resetToDefaults = useCallback(async () => {
    setSensors(INITIAL_SENSORS);
    setGateState(INITIAL_GATE_STATE);
    gateStateRef.current = INITIAL_GATE_STATE;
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
      isClothesOut,
      toggleClothesRack,
      updateGateMode,
      testLanConnection,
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
      toggleClothesRack,
      updateGateMode,
      testLanConnection,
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
