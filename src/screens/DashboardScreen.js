import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import { SENSOR_TYPES } from '../constants/initialSensors';
import Header from '../components/Header';
import GenericSensorCard from '../components/GenericSensorCard';
import ScalePressable from '../components/ScalePressable';
import ToggleSwitch from '../components/ToggleSwitch';

export default function DashboardScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  // Phân tầng ngưỡng đáp ứng rõ ràng: Tablet/Desktop >= 860, Summary ngang >= 960, 3 cột LED >= 1060, 4 cột An ninh >= 1080
  const isWide = width >= 860;
  const isSummaryWide = width >= 960;
  const isLedThreeCol = width >= 1060;
  const isExtraWide = width >= 1080;

  const {
    sensors,
    gateState,
    toggleGate,
    toggleLed,
    setAllLeds,
    updateGateMode,
    sensorLeds,
    rfidInfo,
    isHardwareConnected,
    isSimulating,
    refreshNow,
    removeSensor,
  } = useIoT();

  const [refreshing, setRefreshing] = useState(false);
  const [activeScene, setActiveScene] = useState(null);

  const handleOpenAlerts = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Alerts');
  }, [onNavigateTab]);

  const handleOpenSettings = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Settings');
  }, [onNavigateTab]);

  // Kéo để làm mới kích hoạt đồng bộ thực tế từ IoTContext (có fallback mượt nếu chưa có)
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (typeof refreshNow === 'function') {
        await refreshNow();
      } else {
        await new Promise(resolve => setTimeout(resolve, 350));
      }
    } finally {
      setRefreshing(false);
    }
  }, [refreshNow]);

  // Kịch bản nhà thông minh 1 chạm điều phối đồng bộ cổng và hệ thống đèn LED
  const applyScene = (sceneKey) => {
    setActiveScene(sceneKey);
    if (sceneKey === 'home') {
      toggleGate('Ngữ cảnh: Về nhà', true);
      toggleLed('sound', true);
      toggleLed('pir', true);
    } else if (sceneKey === 'away') {
      toggleGate('Ngữ cảnh: Rời nhà', false);
      setAllLeds(false);
    } else if (sceneKey === 'night') {
      toggleGate('Ngữ cảnh: Ban đêm', false);
      setAllLeds(false);
      updateGateMode('Auto-Close', 10);
    }
  };

  // Trích xuất cảm biến thực tế trên mạch ESP32
  const tempSensor = sensors.find(s => s.type === SENSOR_TYPES.TEMPERATURE);
  const humSensor = sensors.find(s => s.type === SENSOR_TYPES.HUMIDITY);
  const flameSensor = sensors.find(s => s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame');
  const motionSensor = sensors.find(s => s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion');
  const soundSensor = sensors.find(s => s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound');

  // Lọc chính xác mọi cảm biến mở rộng do người dùng tự thêm (bao gồm cả PIR tùy chỉnh)
  const extraCustomSensors = sensors.filter(s => Boolean(s.isCustom));

  const tempVal = tempSensor ? tempSensor.value : '--';
  const humVal = humSensor ? humSensor.value : '--';
  const isFire = Boolean(
    flameSensor && (flameSensor.value >= flameSensor.dangerThreshold || flameSensor.status === 'Phát hiện LỬA!')
  );
  const isMotionActive = Boolean(motionSensor && motionSensor.value >= 1);
  const soundDb = soundSensor ? soundSensor.value : 48;
  const isSoundLoud = Boolean(soundSensor && soundDb >= (soundSensor.warningThreshold || 75));

  // Trạng thái riêng của từng bóng trong hệ thống 3 đèn LED
  const isLed1On = Boolean(sensorLeds?.sound);
  const isLed2On = Boolean(sensorLeds?.pir);
  const isLed3On = Boolean(sensorLeds?.flame || isFire);

  const activeLedCount = [isLed1On, isLed2On, isLed3On].filter(Boolean).length;
  // Tính trạng thái nút Bật/Tắt tất cả chỉ dựa trên các đèn đang điều khiển thủ công được (tránh kẹt khi báo cháy)
  const anyControllableLedOn = isLed1On || isLed2On || (!isFire && isLed3On);

  // Xóa trạng thái ngữ cảnh đang chọn khi người dùng thao tác thủ công lên từng thiết bị
  const handleManualLedToggle = (ledKey, next) => {
    setActiveScene(null);
    toggleLed(ledKey, next);
  };

  const handleManualGateToggle = (next) => {
    setActiveScene(null);
    toggleGate('Điều khiển từ Trang chủ', next);
  };

  const handleMasterLedToggle = () => {
    setActiveScene(null);
    const target = !anyControllableLedOn;
    if (isFire) {
      // Khi đang báo cháy, giữ nguyên khóa an toàn của Đèn 3 và chỉ bật/tắt Đèn 1 + Đèn 2
      toggleLed('sound', target);
      toggleLed('pir', target);
    } else {
      setAllLeds(target);
    }
  };

  // Cấu hình 3 đèn LED với 3 công tắc bật/tắt độc lập
  const ledSwitches = [
    {
      key: 'sound',
      tag: 'Đèn 1',
      title: 'Đèn Phòng Khách',
      isOn: isLed1On,
      disabled: false,
      statusText: isLed1On ? 'Đang bật' : 'Đang tắt',
      hintText: 'Vỗ tay 1/2 cái hoặc gạt công tắc',
      mobileHintText: 'Vỗ tay 1/2 cái',
      icon: isLed1On ? 'bulb' : 'bulb-outline',
      activeColor: COLORS.warningLight,
      isDanger: false,
      onToggle: (next) => handleManualLedToggle('sound', next),
    },
    {
      key: 'pir',
      tag: 'Đèn 2',
      title: 'Đèn Lối Đi',
      isOn: isLed2On,
      disabled: false,
      statusText: isLed2On
        ? isMotionActive
          ? 'Có người • Đang bật'
          : 'Đang bật'
        : isMotionActive
        ? 'Đang tắt • Có người'
        : 'Đang tắt',
      hintText: 'Tự sáng 10s khi có chuyển động',
      mobileHintText: 'Tự sáng 10s khi có người',
      icon: isLed2On ? 'bulb' : 'bulb-outline',
      activeColor: COLORS.warningLight,
      isDanger: false,
      onToggle: (next) => handleManualLedToggle('pir', next),
    },
    {
      key: 'flame',
      tag: 'Đèn 3',
      title: 'Đèn Cảnh Báo',
      isOn: isLed3On,
      disabled: isFire,
      statusText: isFire ? 'Báo cháy • Đang nháy' : isLed3On ? 'Đang bật' : 'Đang tắt',
      hintText: isFire ? 'Khóa tự động khi có lửa' : 'Đèn phụ • Tự nháy khi có lửa',
      mobileHintText: isFire ? 'Khóa tự động khi có lửa' : 'Tự nháy khi có lửa',
      icon: isFire ? 'flame' : isLed3On ? 'bulb' : 'bulb-outline',
      activeColor: isFire ? COLORS.dangerLight : COLORS.warningLight,
      isDanger: isFire,
      onToggle: (next) => handleManualLedToggle('flame', next),
    },
  ];

  const scenes = [
    { key: 'home', label: 'Về nhà', icon: 'sunny-outline', activeIcon: 'sunny' },
    { key: 'away', label: 'Rời nhà', icon: 'shield-outline', activeIcon: 'shield-checkmark' },
    { key: 'night', label: 'Ban đêm', icon: 'moon-outline', activeIcon: 'moon' },
  ];

  const soundPercent = Math.min(100, Math.max(10, ((soundDb - 30) / 90) * 100));

  const headerSubtitle = isFire
    ? 'Cảnh báo cháy khẩn cấp!'
    : `${activeLedCount}/3 đèn đang bật • ${gateState.isOpen ? 'Cổng mở' : 'Cổng khóa'}`;

  const showOfflineNotice = !isHardwareConnected && !isSimulating;

  return (
    <View style={styles.container}>
      <Header
        title="Nhà của tôi"
        subtitle={headerSubtitle}
        onOpenAlerts={handleOpenAlerts}
        onOpenSettings={handleOpenSettings}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isWide && styles.scrollContentWide]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.pageInner}>
          {/* Thanh thông báo ngoại tuyến nhẹ nhàng để người dùng phân biệt dữ liệu mặc định và dữ liệu sống */}
          {showOfflineNotice && (
            <ScalePressable
              style={styles.offlineBar}
              onPress={handleOpenSettings}
              scaleTo={0.99}
              accessibilityRole="button"
              accessibilityLabel="Chưa kết nối ESP32. Nhấn để mở cài đặt kết nối"
            >
              <View style={styles.offlineLeft}>
                <View style={styles.offlineDot} />
                <Text style={styles.offlineText} numberOfLines={1}>
                  Chưa kết nối ESP32 — đang hiển thị dữ liệu mặc định
                </Text>
              </View>
              <View style={styles.offlineAction}>
                <Text style={styles.offlineActionText}>Cài đặt</Text>
                <Ionicons name="chevron-forward" size={13} color={COLORS.textSecondary} />
              </View>
            </ScalePressable>
          )}

          {/* Banner cảnh báo cháy chỉ xuất hiện khi thực sự phát hiện lửa */}
          {isFire && (
            <View
              style={styles.fireAlertBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
            >
              <View style={styles.fireIconWrap}>
                <Ionicons name="flame" size={18} color={COLORS.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fireAlertTitle}>Phát hiện lửa khẩn cấp</Text>
                <Text style={styles.fireAlertSub}>
                  Đèn cảnh báo đã tự khóa và còi báo động đang hoạt động.
                </Text>
              </View>
            </View>
          )}

          {/* 1. KHỐI TỔNG QUAN MÔI TRƯỜNG & NGỮ CẢNH 1 CHẠM (TỐI GIẢN, SÁNG SẠCH) */}
          <View style={[styles.summaryCard, isSummaryWide && styles.summaryCardWide]}>
            {/* Môi trường trong nhà */}
            <ScalePressable
              containerStyle={isSummaryWide ? { flex: 1.15 } : undefined}
              style={styles.climateSection}
              onPress={() => onNavigateTab && onNavigateTab('History')}
              scaleTo={0.99}
              accessibilityRole="button"
              accessibilityLabel={`Nhiệt độ ${tempVal} độ C, Độ ẩm ${humVal} phần trăm. Xem biểu đồ thống kê`}
            >
              <View style={styles.climateHeader}>
                <View style={styles.safetyPill}>
                  <View
                    style={[
                      styles.safetyDot,
                      { backgroundColor: isFire ? COLORS.danger : COLORS.success },
                    ]}
                  />
                  <Text style={styles.safetyText}>{isFire ? 'Cảnh báo cháy' : 'An toàn'}</Text>
                </View>

                <View style={styles.chartLinkRow}>
                  <Text style={styles.chartLinkText}>Biểu đồ</Text>
                  <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
                </View>
              </View>

              <View style={styles.climateMetrics}>
                <View style={styles.metricBlock}>
                  <Text style={styles.metricLabel}>Nhiệt độ</Text>
                  <Text style={styles.metricValue}>
                    {tempVal}
                    <Text style={styles.metricUnit}>°C</Text>
                  </Text>
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricBlock}>
                  <Text style={styles.metricLabel}>Độ ẩm</Text>
                  <Text style={styles.metricValue}>
                    {humVal}
                    <Text style={styles.metricUnit}>%</Text>
                  </Text>
                </View>
              </View>
            </ScalePressable>

            <View style={isSummaryWide ? styles.summaryDividerVert : styles.summaryDividerHoriz} />

            {/* 3 nút Ngữ cảnh nhanh */}
            <View style={[styles.scenesSection, isSummaryWide && { flex: 1 }]}>
              <Text style={styles.scenesHeading}>Ngữ cảnh nhanh</Text>
              <View style={styles.scenesRow}>
                {scenes.map(scene => {
                  const isSelected = activeScene === scene.key;
                  return (
                    <ScalePressable
                      key={scene.key}
                      containerStyle={{ flex: 1 }}
                      style={[styles.sceneBtn, isSelected && styles.sceneBtnActive]}
                      onPress={() => applyScene(scene.key)}
                      scaleTo={0.96}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Ngữ cảnh ${scene.label}`}
                    >
                      <Ionicons
                        name={isSelected ? scene.activeIcon : scene.icon}
                        size={17}
                        color={isSelected ? COLORS.white : COLORS.textPrimary}
                      />
                      <Text
                        style={[styles.sceneLabel, isSelected && styles.sceneLabelActive]}
                        numberOfLines={1}
                      >
                        {scene.label}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* 2. KHU VỰC CHIẾU SÁNG: 3 ĐÈN LED — 3 CÔNG TẮC ĐỘC LẬP */}
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <Text style={styles.sectionTitle}>Chiếu sáng</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{activeLedCount}/3 bật</Text>
              </View>
            </View>

            <ScalePressable
              style={[styles.masterLedBtn, anyControllableLedOn && styles.masterLedBtnActive]}
              onPress={handleMasterLedToggle}
              scaleTo={0.95}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={anyControllableLedOn ? 'Tắt tất cả đèn' : 'Bật tất cả đèn'}
            >
              <Ionicons
                name={anyControllableLedOn ? 'power' : 'sunny-outline'}
                size={13}
                color={anyControllableLedOn ? COLORS.textPrimary : COLORS.textSecondary}
              />
              <Text style={[styles.masterLedText, anyControllableLedOn && styles.masterLedTextActive]}>
                {anyControllableLedOn ? 'Tắt tất cả' : 'Bật tất cả'}
              </Text>
            </ScalePressable>
          </View>

          <View style={[styles.ledGrid, isLedThreeCol && styles.ledGridWide]}>
            {ledSwitches.map(led => {
              const cardOnStyle = led.isDanger ? styles.ledCardDanger : styles.ledCardOn;
              const iconBgStyle = led.isOn
                ? led.isDanger
                  ? { backgroundColor: COLORS.danger }
                  : { backgroundColor: COLORS.warningLight }
                : { backgroundColor: COLORS.cardSubtle };

              return (
                <ScalePressable
                  key={led.key}
                  containerStyle={isLedThreeCol ? { flex: 1 } : undefined}
                  style={[
                    styles.ledCard,
                    !isLedThreeCol && styles.ledCardMobile,
                    led.isOn && cardOnStyle,
                    led.disabled && styles.ledCardDisabled,
                  ]}
                  onPress={() => led.onToggle(!led.isOn)}
                  disabled={led.disabled}
                  scaleTo={0.98}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: led.isOn, disabled: led.disabled }}
                  accessibilityLabel={`${led.title} (${led.tag}), ${led.statusText}`}
                >
                  {isLedThreeCol ? (
                    // Giao diện thẻ vuông 3 cột cân xứng trên Desktop rộng (>= 1060px)
                    <>
                      <View style={styles.ledTopRow}>
                        <View style={[styles.ledIconBox, iconBgStyle]}>
                          <Ionicons
                            name={led.icon}
                            size={20}
                            color={led.isOn ? COLORS.white : COLORS.textSecondary}
                          />
                        </View>

                        <ToggleSwitch
                          value={led.isOn}
                          activeColor={led.activeColor}
                          disabled={led.disabled}
                          nonInteractive={true}
                        />
                      </View>

                      <View style={styles.ledBodyWide}>
                        <View style={styles.ledNameRow}>
                          <Text style={styles.ledTitle} numberOfLines={1}>
                            {led.title}
                          </Text>
                          <Text style={styles.ledTag}>{led.tag}</Text>
                        </View>
                        <Text
                          style={[
                            styles.ledStatus,
                            led.isOn && {
                              color: led.isDanger ? COLORS.danger : COLORS.warning,
                              fontWeight: '600',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {led.statusText}
                        </Text>
                        <Text style={styles.ledHint} numberOfLines={1}>
                          {led.hintText}
                        </Text>
                      </View>
                    </>
                  ) : (
                    // Giao diện hàng công tắc ngang cho Mobile & Desktop hẹp (< 1060px), chia 2 dòng phụ gọn gàng không cắt chữ
                    <>
                      <View style={[styles.ledIconBox, iconBgStyle]}>
                        <Ionicons
                          name={led.icon}
                          size={20}
                          color={led.isOn ? COLORS.white : COLORS.textSecondary}
                        />
                      </View>

                      <View style={styles.ledBodyMobile}>
                        <View style={styles.ledNameRow}>
                          <Text style={styles.ledTitle} numberOfLines={1}>
                            {led.title}
                          </Text>
                          <Text style={styles.ledTag}>{led.tag}</Text>
                        </View>
                        <Text
                          style={[
                            styles.ledStatus,
                            led.isOn && {
                              color: led.isDanger ? COLORS.danger : COLORS.warning,
                              fontWeight: '600',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {led.statusText}
                        </Text>
                        <Text style={styles.ledMobileHint} numberOfLines={1}>
                          {led.mobileHintText}
                        </Text>
                      </View>

                      <ToggleSwitch
                        value={led.isOn}
                        activeColor={led.activeColor}
                        disabled={led.disabled}
                        nonInteractive={true}
                      />
                    </>
                  )}
                </ScalePressable>
              );
            })}
          </View>

          {/* 3. KHU VỰC CỔNG & CẢM BIẾN AN NINH (4 Ô CÂN XỨNG: 4 CỘT DESKTOP / 2x2 MOBILE) */}
          <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
            <Text style={styles.sectionTitle}>Cổng & An ninh</Text>
            <ScalePressable
              style={styles.sectionLinkBtn}
              onPress={() => onNavigateTab && onNavigateTab('Gate')}
              scaleTo={0.96}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Xem nhật ký cổng"
            >
              <Text style={styles.sectionLinkText}>Nhật ký cổng</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.textSecondary} />
            </ScalePressable>
          </View>

          <View style={styles.securityGrid}>
            {/* Ô 1: Cổng ra vào điều khiển trực tiếp với 1 nút tương tác duy nhất chuẩn WCAG */}
            <View style={[styles.securityCell, isExtraWide ? styles.cellQuarter : styles.cellHalf]}>
              <ScalePressable
                style={[styles.tileCard, gateState.isOpen && styles.tileGateOpen]}
                onPress={() => handleManualGateToggle(!gateState.isOpen)}
                scaleTo={0.97}
                accessibilityRole="switch"
                accessibilityState={{ checked: gateState.isOpen }}
                accessibilityLabel={`Cổng ra vào, ${gateState.isOpen ? 'Đang mở' : 'Đã khóa'}`}
              >
                <View style={styles.tileTopRow}>
                  <View
                    style={[
                      styles.tileIconBox,
                      {
                        backgroundColor: gateState.isOpen ? COLORS.warningLight : COLORS.cardSubtle,
                      },
                    ]}
                  >
                    <Ionicons
                      name={gateState.isOpen ? 'lock-open' : 'lock-closed'}
                      size={18}
                      color={gateState.isOpen ? COLORS.white : COLORS.textPrimary}
                    />
                  </View>

                  <ToggleSwitch
                    size="sm"
                    value={gateState.isOpen}
                    activeColor={COLORS.warningLight}
                    nonInteractive={true}
                  />
                </View>

                <View style={styles.tileBottom}>
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    Cổng ra vào
                  </Text>
                  <Text
                    style={[
                      styles.tileValue,
                      { color: gateState.isOpen ? COLORS.warning : COLORS.success },
                    ]}
                    numberOfLines={1}
                  >
                    {gateState.isOpen ? 'Đang mở' : 'Đã khóa'}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {rfidInfo?.lastUid ? `RFID • ${rfidInfo.lastUid}` : 'Chạm để đóng / mở'}
                  </Text>
                </View>
              </ScalePressable>
            </View>

            {/* Ô 2: Cảm biến lửa */}
            <View style={[styles.securityCell, isExtraWide ? styles.cellQuarter : styles.cellHalf]}>
              <View style={[styles.tileCard, isFire && styles.tileDanger]}>
                <View style={styles.tileTopRow}>
                  <View
                    style={[
                      styles.tileIconBox,
                      { backgroundColor: isFire ? COLORS.danger : COLORS.cardSubtle },
                    ]}
                  >
                    <Ionicons
                      name={isFire ? 'flame' : 'flame-outline'}
                      size={18}
                      color={isFire ? COLORS.white : COLORS.textPrimary}
                    />
                  </View>
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: isFire ? COLORS.danger : COLORS.success },
                    ]}
                  />
                </View>

                <View style={styles.tileBottom}>
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    Báo cháy
                  </Text>
                  <Text
                    style={[
                      styles.tileValue,
                      { color: isFire ? COLORS.danger : COLORS.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {isFire ? 'Phát hiện lửa!' : 'An toàn'}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {isFire ? 'Còi & đèn đang báo' : 'Không có tín hiệu lửa'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Ô 3: Cảm biến chuyển động */}
            <View style={[styles.securityCell, isExtraWide ? styles.cellQuarter : styles.cellHalf]}>
              <View style={[styles.tileCard, isMotionActive && styles.tileMotion]}>
                <View style={styles.tileTopRow}>
                  <View
                    style={[
                      styles.tileIconBox,
                      { backgroundColor: isMotionActive ? COLORS.motion : COLORS.cardSubtle },
                    ]}
                  >
                    <Ionicons
                      name={isMotionActive ? 'walk' : 'walk-outline'}
                      size={18}
                      color={isMotionActive ? COLORS.white : COLORS.textPrimary}
                    />
                  </View>
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: isMotionActive ? COLORS.motion : '#D1D5DB' },
                    ]}
                  />
                </View>

                <View style={styles.tileBottom}>
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    Chuyển động
                  </Text>
                  <Text
                    style={[
                      styles.tileValue,
                      { color: isMotionActive ? COLORS.motion : COLORS.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {isMotionActive ? 'Có người' : 'Yên tĩnh'}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {isMotionActive ? 'Tự bật Đèn lối đi' : 'Khu vực cửa ra vào'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Ô 4: Cảm biến âm thanh */}
            <View style={[styles.securityCell, isExtraWide ? styles.cellQuarter : styles.cellHalf]}>
              <View style={[styles.tileCard, isSoundLoud && styles.tileWarn]}>
                <View style={styles.tileTopRow}>
                  <View
                    style={[
                      styles.tileIconBox,
                      { backgroundColor: isSoundLoud ? COLORS.warningLight : COLORS.cardSubtle },
                    ]}
                  >
                    <Ionicons
                      name={isSoundLoud ? 'volume-high' : 'volume-medium-outline'}
                      size={18}
                      color={isSoundLoud ? COLORS.white : COLORS.textPrimary}
                    />
                  </View>
                  <Text style={styles.soundBadgeText}>{soundDb} dB</Text>
                </View>

                <View style={styles.tileBottom}>
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    Âm thanh
                  </Text>
                  <Text
                    style={[
                      styles.tileValue,
                      { color: isSoundLoud ? COLORS.warning : COLORS.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {isSoundLoud ? 'Ồn ào' : 'Yên tĩnh'}
                  </Text>
                  <View style={styles.soundBarTrack}>
                    <View
                      style={[
                        styles.soundBarFill,
                        {
                          width: `${soundPercent}%`,
                          backgroundColor:
                            soundDb >= 85
                              ? COLORS.danger
                              : soundDb >= 75
                              ? COLORS.warningLight
                              : COLORS.primary,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* 4. THIẾT BỊ MỞ RỘNG (CHỈ HIỂN THỊ NẾU NGƯỜI DÙNG TỰ THÊM) */}
          {extraCustomSensors.length > 0 && (
            <View style={{ marginTop: 22 }}>
              <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Thiết bị mở rộng</Text>
              <View style={[styles.extraGrid, isWide && styles.extraGridWide]}>
                {extraCustomSensors.map(sensor => (
                  <View key={sensor.id} style={isWide ? styles.extraItemWide : undefined}>
                    <GenericSensorCard sensor={sensor} onRemove={removeSensor} />
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SIZES.lg,
    paddingTop: 8,
    paddingBottom: 28,
  },
  scrollContentWide: {
    paddingHorizontal: 32,
    paddingTop: 10,
    paddingBottom: 40,
  },
  pageInner: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
  },
  // Thanh báo ngoại tuyến tối giản 1 dòng
  offlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusMd,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  offlineLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  offlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.textMuted,
  },
  offlineText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  offlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  offlineActionText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  // Báo cháy khẩn cấp
  fireAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: SIZES.radiusLg,
    padding: 14,
    marginBottom: 16,
  },
  fireIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fireAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
  fireAlertSub: {
    fontSize: 12.5,
    color: '#991B1B',
    marginTop: 1,
  },
  // Khối tổng quan môi trường + ngữ cảnh
  summaryCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusXl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    marginBottom: 24,
    gap: 16,
    ...SHADOWS.small,
  },
  summaryCardWide: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 22,
    gap: 24,
  },
  climateSection: {
    gap: 12,
  },
  climateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  safetyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cardSubtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
  },
  safetyDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  safetyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chartLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  chartLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  climateMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricBlock: {
    flex: 1,
  },
  metricLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 34,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -1.1,
  },
  metricUnit: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  metricDivider: {
    width: 1,
    height: 44,
    backgroundColor: COLORS.border,
    marginHorizontal: 18,
  },
  summaryDividerVert: {
    width: 1,
    height: 86,
    backgroundColor: COLORS.border,
  },
  summaryDividerHoriz: {
    height: 1,
    width: '100%',
    backgroundColor: COLORS.borderLight,
  },
  scenesSection: {
    gap: 10,
  },
  scenesHeading: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  scenesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sceneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: SIZES.radiusMd,
    backgroundColor: COLORS.cardSubtle,
  },
  sceneBtnActive: {
    backgroundColor: COLORS.primary,
  },
  sceneLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sceneLabelActive: {
    color: COLORS.white,
  },
  // Tiêu đề từng khu vực
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  countPill: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  countPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  masterLedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: 34,
    borderRadius: SIZES.radiusFull,
  },
  masterLedBtnActive: {
    backgroundColor: COLORS.lightWarmIconBg,
    borderColor: COLORS.lightWarmBorder,
  },
  masterLedText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  masterLedTextActive: {
    color: COLORS.textPrimary,
  },
  sectionLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  sectionLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  // Lưới 3 công tắc đèn LED độc lập
  ledGrid: {
    gap: 10,
  },
  ledGridWide: {
    flexDirection: 'row',
    gap: 14,
  },
  ledCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    minHeight: 148,
    justifyContent: 'space-between',
    ...SHADOWS.small,
  },
  ledCardMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: 82,
    paddingVertical: 14,
    paddingHorizontal: 15,
  },
  ledCardOn: {
    backgroundColor: COLORS.lightWarmBg,
    borderColor: COLORS.lightWarmBorder,
  },
  ledCardDanger: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.dangerBorder,
  },
  ledCardDisabled: {
    opacity: 0.92,
  },
  ledTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ledIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledBodyWide: {
    marginTop: 18,
    gap: 3,
  },
  ledBodyMobile: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  ledNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ledTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  ledTag: {
    flexShrink: 0,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  ledStatus: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  ledHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  ledMobileHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  // Lưới 4 ô Cổng & Cảm biến cân xứng
  securityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  securityCell: {
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  cellQuarter: {
    width: '25%',
  },
  cellHalf: {
    width: '50%',
  },
  tileCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    minHeight: 136,
    justifyContent: 'space-between',
    ...SHADOWS.small,
  },
  tileGateOpen: {
    backgroundColor: COLORS.lightWarmBg,
    borderColor: COLORS.lightWarmBorder,
  },
  tileDanger: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.dangerBorder,
  },
  tileMotion: {
    backgroundColor: COLORS.motionLight,
    borderColor: '#C7D2FE',
  },
  tileWarn: {
    backgroundColor: COLORS.warningMuted,
    borderColor: COLORS.warningBorder,
  },
  tileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tileIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  soundBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tileBottom: {
    marginTop: 14,
    gap: 2,
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tileValue: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  tileSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  soundBarTrack: {
    height: 4,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  soundBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  // Lưới 2 cột cân xứng cho thiết bị mở rộng dùng kỹ thuật margin âm tránh rớt dòng
  extraGrid: {
    gap: 0,
  },
  extraGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  extraItemWide: {
    width: '50%',
    paddingHorizontal: 6,
  },
});
