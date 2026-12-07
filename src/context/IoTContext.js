import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { INITIAL_SENSORS, INITIAL_GATE_STATE, SENSOR_TYPES } from '../constants/initialSensors';
import { StorageService } from '../services/storageService';
import { simulateSensorStep } from '../services/simulationService';

const IoTContext = createContext(null);

const DEFAULT_FIREBASE_URL = 'https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app';
const DEFAULT_LAN_URL = 'http://192.168.1.6';

// Ánh xạ khóa 3 đèn LED trong App sang khóa JSON đồng bộ với ESP32 và Firebase
const LED_KEYS = ['sound', 'pir', 'flame'];

export const IoTProvider = ({ children }) => {
  // Danh sách các cảm biến phần cứng thực tế và cảm biến mở rộng
  const [sensors, setSensors] = useState(INITIAL_SENSORS);
  // Trạng thái kiểm soát cổng ra vào (Servo SG90 & RFID RC522)
  const [gateState, setGateState] = useState(INITIAL_GATE_STATE);
  // Trạng thái giàn phơi quần áo thông minh (giữ tương thích state cũ)
  const [isClothesOut, setIsClothesOut] = useState(false);
  // Danh sách nhật ký cảnh báo và thông báo hệ thống
  const [alerts, setAlerts] = useState([
    {
      id: 'alert_initial',
      title: 'Hệ thống sẵn sàng',
      message: 'Các thiết bị chiếu sáng, cổng ra vào và cảm biến nhà thông minh đã sẵn sàng.',
      type: 'info',
      time: '08:00',
      date: 'Hôm nay',
    },
  ]);
  // Chế độ mô phỏng khi chưa kết nối mạch thật
  const [isSimulating, setIsSimulating] = useState(false);
  // Trạng thái kết nối với phần cứng ESP32
  const [isHardwareConnected, setIsHardwareConnected] = useState(false);
  // Nguồn kết nối đang hoạt động (Wi-Fi LAN hoặc Cloud Live)
  const [connectionSource, setConnectionSource] = useState('Chờ thiết bị');
  // Độ trễ đồng bộ gần nhất (ms)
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

  // Các ref giữ giá trị mới nhất để thao tác chạm phản hồi tức thì, không bị closure cũ
  const autoCloseTimerRef = useRef(null);
  const lastAlertTimes = useRef({});
  const sensorLedsRef = useRef(sensorLeds);
  const gateStateRef = useRef(gateState);
  const detectedEsp32IpRef = useRef(detectedEsp32Ip);
  const networkConfigRef = useRef(networkConfig);

  // Chống chạm đúp vô tình trong 90ms riêng cho từng công tắc đèn và cổng
  const lastLedClickRef = useRef({ sound: 0, pir: 0, flame: 0, all: 0 });
  const lastGateClickRef = useRef(0);

  // Khóa đồng bộ thông minh theo từng thiết bị (2.6s hoặc tự mở khóa ngay khi phần cứng khớp)
  const pendingLedsRef = useRef({
    sound: null, // { value: boolean, expiresAt: number }
    pir: null,
    flame: null,
  });
  const pendingGateRef = useRef(null);

  // Bộ đệm telemetry mới nhất phục vụ ghép mảnh dữ liệu từ Firebase SSE (EventSource)
  const latestTelemetryRef = useRef({});

  // Cập nhật ref đồng bộ với state hiện tại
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

  // Chuẩn hóa địa chỉ LAN ESP32 (loại bỏ cổng :5000 cũ nếu còn)
  const getTargetLanUrl = useCallback(() => {
    const rawUrl = detectedEsp32IpRef.current || networkConfigRef.current.hardwareServerUrl || DEFAULT_LAN_URL;
    return rawUrl.replace(':5000', '').replace(/\/+$/, '');
  }, []);

  // Chuẩn hóa URL Firebase Realtime Database
  const getFirebaseUrl = useCallback(() => {
    return (networkConfigRef.current.firebaseUrl || DEFAULT_FIREBASE_URL).replace(/\/+$/, '');
  }, []);

  // Tạo cảnh báo chống trùng lặp (giãn cách 20 giây cho cùng 1 cảm biến)
  const checkAndPushAlert = useCallback((sensor, severity) => {
    const now = Date.now();
    const lastTime = lastAlertTimes.current[sensor.id] || 0;
    if (now - lastTime < 20000) return;
    lastAlertTimes.current[sensor.id] = now;

    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: `Cảnh báo: ${sensor.name}`,
      message: `Chỉ số đạt mức ${sensor.value} ${sensor.unit} (${sensor.status}), vượt ngưỡng ${sensor.dangerThreshold} ${sensor.unit}.`,
      type: severity,
      time: timeStr,
      date: 'Vừa xong',
    };

    setAlerts(prev => [newAlert, ...prev.slice(0, 49)]);
  }, []);

  // Khôi phục dữ liệu đã lưu từ bộ nhớ máy khi mở ứng dụng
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
            method: typeof log.method === 'string' ? log.method : 'Điều khiển qua App',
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
        if (
          !savedSettings.hardwareServerUrl ||
          savedSettings.hardwareServerUrl.includes('192.168.1.100') ||
          savedSettings.hardwareServerUrl.includes(':5000')
        ) {
          savedSettings.hardwareServerUrl = DEFAULT_LAN_URL;
        }
        if (
          !savedSettings.firebaseUrl ||
          savedSettings.firebaseUrl.includes('smart-iot-group3') ||
          !savedSettings.firebaseUrl.includes('ltdd-945a5')
        ) {
          savedSettings.firebaseUrl = DEFAULT_FIREBASE_URL;
        }
        savedSettings.useFirebase = true;
        setNetworkConfig(prev => ({ ...prev, ...savedSettings, useFirebase: true }));
      }
    }
    loadData();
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

  // Vòng lặp sinh dữ liệu mô phỏng khi bật Chế độ Mô phỏng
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

  // Áp dụng telemetry từ ESP32 LAN hoặc Firebase Cloud kèm khóa chống giật riêng cho từng LED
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

    // 1. Đồng bộ trạng thái độc lập 3 đèn LED (sound/light, pir, flame) với khóa chống giật riêng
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
          // Nếu phần cứng đã phản hồi đúng trạng thái mong muốn thì giải phóng khóa ngay
          if (incomingVal === pending.value) {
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

    // 3. Tự động lưu IP nội bộ của ESP32 để gọi LAN trực tiếp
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

    // 5. Cập nhật chỉ số các cảm biến bằng Diffing (chỉ re-render khi có thay đổi thực tế)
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
          const currentHistory = s.history || [];
          const updatedHistory = [...currentHistory.slice(-9), val];

          const updatedSensor = {
            ...s,
            value: val,
            status,
            history: updatedHistory,
          };

          if (
            val >= s.dangerThreshold ||
            (Boolean(data.flame) && (s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'))
          ) {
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

  // Kênh đồng bộ thời gian thực (Firebase SSE EventSource + LAN Direct + Fallback Polling)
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

    // 1. Luồng SSE đẩy dữ liệu tức thì (<150ms) trên Web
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
                latestTelemetryRef.current = data && typeof data === 'object' ? { ...data } : {};
              } else if (rawEvent.type === 'patch' && data && typeof data === 'object') {
                latestTelemetryRef.current = { ...latestTelemetryRef.current, ...data };
              }
            } else if (typeof path === 'string' && path.length > 1) {
              const key = path.replace(/^\/+/, '').split('/')[0];
              latestTelemetryRef.current = { ...latestTelemetryRef.current, [key]: data };
            }

            const snapshot = latestTelemetryRef.current;
            if (
              snapshot &&
              (snapshot.temp !== undefined ||
                snapshot.gate !== undefined ||
                snapshot.light !== undefined ||
                snapshot.led_pir !== undefined ||
                snapshot.led_flame !== undefined ||
                snapshot.rfid !== undefined)
            ) {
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

    // 2. Vòng lặp LAN Direct (HTTP/Expo Go) & Fallback Polling
    let isFetching = false;
    const fetchOnce = async () => {
      if (isFetching) return;
      isFetching = true;

      try {
        let data = null;
        let activeSource = '';
        let latencyMs = null;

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

        if (!data && !sseConnected && fbUrl) {
          try {
            const start = Date.now();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2200);
            const response = await fetch(`${fbUrl}/smart_home/telemetry.json`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (response.ok) {
              const fbData = await response.json();
              if (
                fbData &&
                typeof fbData === 'object' &&
                (fbData.temp !== undefined || fbData.gate !== undefined || fbData.rfid !== undefined)
              ) {
                data = fbData;
                activeSource = 'Cloud Live';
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
                  activeSource = 'Cloud Live';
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

    fetchOnce();
    const intervalMs = isHttpsWeb && supportsSSE ? 5000 : 850;
    const interval = setInterval(fetchOnce, intervalMs);

    return () => {
      clearInterval(interval);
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

  // Gửi lệnh điều khiển song song lên Firebase Cloud & mạng LAN ESP32 (không chặn UI)
  const dispatchPatchCommand = useCallback(
    (firebasePatch, lanPayload = {}, lanEndpoint = '/api/light') => {
      const fbUrl = getFirebaseUrl();
      const isHttps = typeof window !== 'undefined' && window.location && window.location.protocol === 'https:';
      const cmdTimestamp = Date.now();

      // 1. Cập nhật song song nhánh commands và telemetry trên Firebase Cloud
      if (fbUrl && !isSimulating) {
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
      if (!isHttps && !isSimulating) {
        try {
          const lanUrl = getTargetLanUrl();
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
                setLastSyncLatencyMs(Date.now() - cmdTimestamp);
              }
            })
            .catch(() => clearTimeout(timeoutId));
        } catch (e) {}
      }
    },
    [getFirebaseUrl, getTargetLanUrl, isSimulating]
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

      // Đặt khóa đồng bộ 2.6 giây cho riêng bóng đèn vừa bấm
      pendingLedsRef.current[ledKey] = { value: nextState, expiresAt: now + 2600 };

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
        pendingLedsRef.current[key] = { value: target, expiresAt: now + 2600 };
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

  // Hàm điều khiển Giàn phơi quần áo (giữ tương thích API cũ)
  const toggleClothesRack = useCallback(
    async (customAction) => {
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
    },
    [isClothesOut, getFirebaseUrl]
  );

  // Điều khiển ĐÓNG / MỞ CỔNG tức thì (Optimistic UI 0ms)
  const toggleGate = useCallback(
    (method = 'Điều khiển qua App', forceState = null) => {
      const now = Date.now();
      if (now - lastGateClickRef.current < 90) return;
      lastGateClickRef.current = now;

      const safeMethod =
        typeof method === 'string' && method.trim().length > 0 ? method : 'Điều khiển qua App';

      const currentGate = gateStateRef.current;
      const willBeOpen = forceState !== null ? Boolean(forceState) : !currentGate.isOpen;
      const nowStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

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
          const closeNow = Date.now();
          const closeTimeStr = new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          pendingGateRef.current = { value: false, expiresAt: closeNow + 2600 };

          dispatchPatchCommand(
            { gate: false },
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

  const updateGateMode = useCallback((mode, delaySec = 10) => {
    setGateState(prev => {
      const next = { ...prev, mode, autoCloseDelaySec: delaySec };
      gateStateRef.current = next;
      return next;
    });
  }, []);

  // Kiểm tra kết nối LAN trực tiếp tới ESP32
  const testLanConnection = useCallback(
    async (customUrl) => {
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
    },
    [getTargetLanUrl, applyIncomingTelemetry]
  );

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
      color: sensorData.color || '#111827',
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
        title: 'Đã thêm thiết bị mới',
        message: `Đã thêm ${newSensor.name} (${newSensor.location}).`,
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

  // Sự kiện mô phỏng nhanh phục vụ kiểm thử giao diện khi không có mạch thật
  const triggerSimulationEvent = useCallback((eventType) => {
    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (eventType === 'high_temp') {
      setSensors(prev =>
        prev.map(s => (s.type === SENSOR_TYPES.TEMPERATURE ? { ...s, value: 41.5, status: 'Quá nhiệt!' } : s))
      );
      setAlerts(prev => [
        {
          id: `alert_sim_${Date.now()}`,
          title: 'Nhiệt độ cao 41.5°C',
          message: 'Nhiệt độ phòng khách vượt ngưỡng an toàn (38°C).',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'fire_alert') {
      setSensors(prev =>
        prev.map(s =>
          s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'
            ? { ...s, value: 3500, status: 'Phát hiện LỬA!' }
            : s
        )
      );
      const nextLeds = { ...sensorLedsRef.current, flame: true };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
      setAlerts(prev => [
        {
          id: `alert_fire_${Date.now()}`,
          title: 'Báo động cháy',
          message: 'Phát hiện tín hiệu ngọn lửa! Đèn cảnh báo và còi đang hoạt động.',
          type: 'danger',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'clear_fire') {
      setSensors(prev =>
        prev.map(s =>
          s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame'
            ? { ...s, value: 0, status: 'An toàn' }
            : s
        )
      );
      const nextLeds = { ...sensorLedsRef.current, flame: false };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
    } else if (eventType === 'loud_sound') {
      const nextSound = !sensorLedsRef.current.sound;
      setSensors(prev =>
        prev.map(s => (s.type === SENSOR_TYPES.SOUND ? { ...s, value: 92, status: 'Ồn ào' } : s))
      );
      const nextLeds = { ...sensorLedsRef.current, sound: nextSound };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
      setAlerts(prev => [
        {
          id: `alert_sound_${Date.now()}`,
          title: 'Phát hiện tiếng vỗ tay',
          message: `Âm thanh đạt 92 dB. Đã ${nextSound ? 'bật' : 'tắt'} Đèn phòng khách.`,
          type: 'warning',
          time: timeStr,
          date: 'Vừa xong',
        },
        ...prev,
      ]);
    } else if (eventType === 'motion_detected') {
      const nextPir = !sensorLedsRef.current.pir;
      setSensors(prev =>
        prev.map(s =>
          s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion'
            ? { ...s, value: nextPir ? 1 : 0, status: nextPir ? 'Có chuyển động' : 'Yên tĩnh' }
            : s
        )
      );
      const nextLeds = { ...sensorLedsRef.current, pir: nextPir };
      sensorLedsRef.current = nextLeds;
      setSensorLeds(nextLeds);
    } else if (eventType === 'invalid_rfid') {
      setAlerts(prev => [
        {
          id: `alert_rfid_${Date.now()}`,
          title: 'Thẻ RFID không hợp lệ',
          message: 'Phát hiện quẹt thẻ lạ (UID: 8A4B2C1D). Cổng đã từ chối mở.',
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
    const defaultLeds = { sound: false, pir: false, flame: false };
    sensorLedsRef.current = defaultLeds;
    setSensorLeds(defaultLeds);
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
      toggleLed,
      setAllLeds,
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
