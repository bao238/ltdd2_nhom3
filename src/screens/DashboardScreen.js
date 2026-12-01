import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import { SENSOR_TYPES } from '../constants/initialSensors';
import Header from '../components/Header';
import TempHumidityCard from '../components/TempHumidityCard';
import GenericSensorCard from '../components/GenericSensorCard';
import AddSensorModal from '../components/AddSensorModal';
import ScalePressable from '../components/ScalePressable';

export default function DashboardScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const {
    sensors,
    gateState,
    toggleGate,
    toggleLight,
    updateGateMode,
    isLightOn,
    rfidInfo,
  } = useIoT();

  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeScene, setActiveScene] = useState(null);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  };

  // Kích hoạt kịch bản nhà thông minh 1 chạm
  const applyScene = (sceneKey) => {
    setActiveScene(sceneKey);
    if (sceneKey === 'home') {
      toggleGate('Ngữ cảnh: Về nhà', true);
      toggleLight(true);
    } else if (sceneKey === 'away') {
      toggleGate('Ngữ cảnh: Rời nhà', false);
      toggleLight(false);
    } else if (sceneKey === 'night') {
      toggleGate('Ngữ cảnh: Ban đêm', false);
      toggleLight(false);
      updateGateMode('Auto-Close', 10);
    }
  };

  // Trích xuất các cảm biến phần cứng thực tế
  const tempSensor = sensors.find(s => s.type === SENSOR_TYPES.TEMPERATURE);
  const humSensor = sensors.find(s => s.type === SENSOR_TYPES.HUMIDITY);
  const flameSensor = sensors.find(s => s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame');
  const motionSensor = sensors.find(s => s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion');
  const soundSensor = sensors.find(s => s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound');

  // Cảm biến mở rộng do người dùng tự thêm
  const extraCustomSensors = sensors.filter(
    s =>
      s.type !== SENSOR_TYPES.TEMPERATURE &&
      s.type !== SENSOR_TYPES.HUMIDITY &&
      s.type !== SENSOR_TYPES.GATE &&
      s.type !== SENSOR_TYPES.WATER &&
      s.type !== SENSOR_TYPES.FLAME &&
      s.type !== SENSOR_TYPES.MOTION &&
      s.type !== SENSOR_TYPES.SOUND &&
      s.id !== 'sensor_flame' &&
      s.id !== 'sensor_motion' &&
      s.id !== 'sensor_sound' &&
      s.id !== 'sensor_water' &&
      s.id !== 'sensor_rain'
  );

  const dangerCount = sensors.filter(s => s.value >= s.dangerThreshold).length;
  const isFire = Boolean(
    flameSensor && (flameSensor.value >= flameSensor.dangerThreshold || flameSensor.status === 'Phát hiện LỬA!')
  );
  const isMotionActive = Boolean(motionSensor && motionSensor.value >= 1);
  const soundDb = soundSensor ? soundSensor.value : 48;
  const isSoundLoud = Boolean(soundSensor && soundDb >= (soundSensor.warningThreshold || 75));

  return (
    <View style={styles.container}>
      <Header
        title="Bảng Điều Khiển"
        subtitle="HỆ THỐNG IOT • NHÓM 3"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
        onOpenSettings={() => onNavigateTab && onNavigateTab('Settings')}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isWide && styles.scrollContentWide]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.pageInner}>
          {/* Dải trạng thái nhanh toàn nhà */}
          <View style={styles.statusChipsRow}>
            <ScalePressable
              containerStyle={styles.chipFlex}
              style={[styles.statusChip, dangerCount > 0 && styles.chipAlert]}
              onPress={() => onNavigateTab && onNavigateTab('Alerts')}
              scaleTo={0.96}
            >
              <View style={[styles.chipDot, { backgroundColor: dangerCount > 0 ? COLORS.danger : COLORS.success }]} />
              <Text style={styles.chipText} numberOfLines={1}>
                {dangerCount > 0 ? `${dangerCount} Cảnh báo` : 'Nhà an toàn'}
              </Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.chipFlex}
              style={styles.statusChip}
              onPress={() => onNavigateTab && onNavigateTab('Gate')}
              scaleTo={0.96}
            >
              <View style={[styles.chipDot, { backgroundColor: gateState.isOpen ? COLORS.warning : COLORS.primary }]} />
              <Text style={styles.chipText} numberOfLines={1}>
                {gateState.isOpen ? 'Cổng đang mở' : 'Cổng đã khóa'}
              </Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.chipFlex}
              style={styles.statusChip}
              onPress={toggleLight}
              scaleTo={0.96}
            >
              <View style={[styles.chipDot, { backgroundColor: isLightOn ? '#EAB308' : COLORS.textMuted }]} />
              <Text style={styles.chipText} numberOfLines={1}>
                {isLightOn ? 'Đèn đang bật' : 'Đèn đang tắt'}
              </Text>
            </ScalePressable>

            {isWide && (
              <View style={[styles.chipFlex, styles.statusChip]}>
                <View style={[styles.chipDot, { backgroundColor: COLORS.accent }]} />
                <Text style={styles.chipText} numberOfLines={1}>
                  {sensors.length} Cảm biến hoạt động
                </Text>
              </View>
            )}
          </View>

          {/* Thanh Ngữ Cảnh Nhanh chuẩn App Quản Lý Nhà Thông Minh */}
          <View style={styles.scenesRow}>
            <ScalePressable
              containerStyle={styles.sceneFlex}
              style={[styles.sceneCard, activeScene === 'home' && styles.sceneCardActive]}
              onPress={() => applyScene('home')}
              scaleTo={0.96}
            >
              <View style={[styles.sceneIcon, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="sunny" size={16} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sceneTitle} numberOfLines={1}>Về nhà</Text>
                <Text style={styles.sceneSub} numberOfLines={1}>Mở cổng • Bật đèn</Text>
              </View>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.sceneFlex}
              style={[styles.sceneCard, activeScene === 'away' && styles.sceneCardActive]}
              onPress={() => applyScene('away')}
              scaleTo={0.96}
            >
              <View style={[styles.sceneIcon, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="shield-checkmark" size={16} color={COLORS.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sceneTitle} numberOfLines={1}>Rời nhà</Text>
                <Text style={styles.sceneSub} numberOfLines={1}>Khóa cổng • Tắt đèn</Text>
              </View>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.sceneFlex}
              style={[styles.sceneCard, activeScene === 'night' && styles.sceneCardActive]}
              onPress={() => applyScene('night')}
              scaleTo={0.96}
            >
              <View style={[styles.sceneIcon, { backgroundColor: '#EDE9FE' }]}>
                <Ionicons name="moon" size={16} color={COLORS.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sceneTitle} numberOfLines={1}>Ban đêm</Text>
                <Text style={styles.sceneSub} numberOfLines={1}>Khóa • Tự đóng 10s</Text>
              </View>
            </ScalePressable>
          </View>

          {/* Banner báo cháy khẩn cấp */}
          {isFire && (
            <View style={styles.emergencyFireBanner}>
              <View style={styles.fireIconCircle}>
                <Ionicons name="flame" size={22} color="#DC2626" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.emergencyFireTitle}>BÁO ĐỘNG KHẨN CẤP: PHÁT HIỆN LỬA!</Text>
                <Text style={styles.emergencyFireSubtitle}>
                  Cảm biến lửa GPIO 32 • Mức tín hiệu: {flameSensor.value}
                </Text>
              </View>
            </View>
          )}

          {/* BỐ CỤC BENTO GRID: 2 CỘT TRÊN WEB DESKTOP, 1 CỘT TRÊN MOBILE */}
          <View style={[styles.bentoGrid, isWide && styles.bentoGridWide]}>
            {/* CỘT TRÁI: Môi trường DHT11 + Âm thanh dB */}
            <View style={[styles.bentoCol, isWide && styles.bentoColLeft]}>
              {tempSensor && humSensor && (
                <TempHumidityCard
                  tempSensor={tempSensor}
                  humSensor={humSensor}
                  onPress={() => onNavigateTab && onNavigateTab('History')}
                />
              )}

              {soundSensor && (
                <View style={[styles.soundCard, isSoundLoud && styles.soundCardLoud]}>
                  <View style={styles.soundHeaderRow}>
                    <View style={styles.soundLeftGroup}>
                      <View
                        style={[
                          styles.sensorMiniIcon,
                          { backgroundColor: isSoundLoud ? '#FEF3C7' : COLORS.soundLight },
                        ]}
                      >
                        <Ionicons
                          name="volume-high"
                          size={19}
                          color={isSoundLoud ? COLORS.warning : COLORS.sound}
                        />
                      </View>
                      <View>
                        <Text style={styles.sensorMiniTitle}>Cảm Biến Âm Thanh & Vỗ Tay</Text>
                        <Text style={styles.sensorMiniSub}>GPIO 34/35 • Vỗ 1 cái bật, 2 cái tắt đèn</Text>
                      </View>
                    </View>

                    <View style={styles.soundRightValue}>
                      <Text
                        style={[
                          styles.soundDbBig,
                          { color: isSoundLoud ? COLORS.warning : COLORS.textPrimary },
                        ]}
                      >
                        {soundDb}
                        <Text style={styles.soundDbUnit}> dB</Text>
                      </Text>
                      <Text
                        style={[
                          styles.soundStatusLabel,
                          { color: isSoundLoud ? COLORS.warning : COLORS.success },
                        ]}
                      >
                        {soundSensor.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.soundTrack}>
                    <View
                      style={[
                        styles.soundFill,
                        {
                          width: `${Math.min(100, Math.max(10, ((soundDb - 30) / 90) * 100))}%`,
                          backgroundColor:
                            soundDb >= 85 ? COLORS.danger : soundDb >= 75 ? COLORS.warning : COLORS.sound,
                        },
                      ]}
                    />
                  </View>
                </View>
              )}
            </View>

            {/* CỘT PHẢI: Điều khiển thiết bị (Cổng + Đèn) & Cảm biến An ninh (Lửa + PIR) */}
            <View style={[styles.bentoCol, isWide && styles.bentoColRight]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Điều Khiển Thiết Bị</Text>
                <ScalePressable onPress={() => onNavigateTab && onNavigateTab('Gate')} scaleTo={0.95}>
                  <Text style={styles.sectionAction}>Chi tiết cổng →</Text>
                </ScalePressable>
              </View>

              <View style={styles.tilesGridRow}>
                {/* Tile Cổng Ra Vào */}
                <ScalePressable
                  containerStyle={styles.tileWrapper}
                  style={[
                    styles.smartTile,
                    gateState.isOpen ? styles.tileActiveGate : styles.tileNormal,
                  ]}
                  onPress={() => toggleGate('Điều khiển từ Trang chủ')}
                  scaleTo={0.96}
                >
                  <View style={styles.tileTopRow}>
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: gateState.isOpen ? '#F59E0B' : COLORS.primaryMuted },
                      ]}
                    >
                      <Ionicons
                        name={gateState.isOpen ? 'lock-open' : 'lock-closed'}
                        size={21}
                        color={gateState.isOpen ? COLORS.white : COLORS.primary}
                      />
                    </View>

                    <View
                      style={[
                        styles.stateBadge,
                        gateState.isOpen ? styles.stateBadgeGateOn : styles.stateBadgeOff,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stateBadgeText,
                          { color: gateState.isOpen ? '#B45309' : COLORS.textSecondary },
                        ]}
                      >
                        {gateState.isOpen ? 'MỞ • 90°' : 'KHÓA • 0°'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.tileBottomInfo}>
                    <Text style={styles.tileTitle}>Cổng Ra Vào</Text>
                    <Text
                      style={[
                        styles.tileStateText,
                        { color: gateState.isOpen ? '#B45309' : COLORS.textSecondary },
                      ]}
                    >
                      {gateState.isOpen ? 'Chạm để khóa cổng' : 'Chạm để mở cổng'}
                    </Text>

                    <View style={styles.miniHwBadge}>
                      <Ionicons
                        name={rfidInfo?.lastUid ? 'card-outline' : 'hardware-chip-outline'}
                        size={12}
                        color={
                          rfidInfo?.lastUid
                            ? rfidInfo.isValid
                              ? COLORS.success
                              : COLORS.danger
                            : COLORS.primary
                        }
                      />
                      <Text
                        style={[
                          styles.miniHwText,
                          rfidInfo?.lastUid && {
                            color: rfidInfo.isValid ? COLORS.success : COLORS.danger,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {rfidInfo?.lastUid
                          ? `${rfidInfo.lastUid} (${rfidInfo.isValid ? 'Hợp lệ' : 'Từ chối'})`
                          : 'Servo SG90 • RFID'}
                      </Text>
                    </View>
                  </View>
                </ScalePressable>

                {/* Tile Đèn LED D2 */}
                <ScalePressable
                  containerStyle={styles.tileWrapper}
                  style={[
                    styles.smartTile,
                    isLightOn ? styles.tileActiveLight : styles.tileNormal,
                  ]}
                  onPress={toggleLight}
                  scaleTo={0.96}
                >
                  <View style={styles.tileTopRow}>
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: isLightOn ? '#EAB308' : COLORS.cardSubtle },
                      ]}
                    >
                      <Ionicons
                        name={isLightOn ? 'bulb' : 'bulb-outline'}
                        size={22}
                        color={isLightOn ? COLORS.white : COLORS.textMuted}
                      />
                    </View>

                    <View
                      style={[
                        styles.stateBadge,
                        isLightOn ? styles.stateBadgeLightOn : styles.stateBadgeOff,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stateBadgeText,
                          { color: isLightOn ? '#854D0E' : COLORS.textSecondary },
                        ]}
                      >
                        {isLightOn ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.tileBottomInfo}>
                    <Text style={styles.tileTitle}>Đèn Phòng Khách</Text>
                    <Text
                      style={[
                        styles.tileStateText,
                        { color: isLightOn ? '#A16207' : COLORS.textSecondary },
                      ]}
                    >
                      {isLightOn ? 'Đang chiếu sáng • Chạm tắt' : 'Chạm để bật đèn'}
                    </Text>

                    <View style={[styles.miniHwBadge, isLightOn && styles.miniHwBadgeLightOn]}>
                      <Ionicons
                        name="flash-outline"
                        size={12}
                        color={isLightOn ? '#854D0E' : COLORS.textMuted}
                      />
                      <Text
                        style={[
                          styles.miniHwText,
                          { color: isLightOn ? '#854D0E' : COLORS.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        LED D2 • GPIO 2
                      </Text>
                    </View>
                  </View>
                </ScalePressable>
              </View>

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>An Ninh & Giám Sát</Text>
                <Text style={styles.sectionCount}>ESP32 Real-time</Text>
              </View>

              <View style={styles.tilesGridRow}>
                {/* Cảm biến Lửa */}
                <View style={[styles.sensorMiniCard, isFire && styles.sensorMiniDanger]}>
                  <View style={styles.sensorMiniTop}>
                    <View
                      style={[
                        styles.sensorMiniIcon,
                        { backgroundColor: isFire ? '#FEE2E2' : COLORS.flameLight },
                      ]}
                    >
                      <Ionicons
                        name="flame"
                        size={18}
                        color={isFire ? COLORS.danger : COLORS.flame}
                      />
                    </View>
                    <View
                      style={[
                        styles.miniStatusPill,
                        { backgroundColor: isFire ? '#FEE2E2' : COLORS.successMuted },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniStatusText,
                          { color: isFire ? COLORS.danger : COLORS.success },
                        ]}
                      >
                        {isFire ? 'CHÁY!' : 'An toàn'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.sensorMiniTitle} numberOfLines={1}>Cảm biến Lửa</Text>
                  <Text style={styles.sensorMiniValue}>
                    {isFire ? `Mức ${flameSensor?.value}` : 'Không có ngọn lửa'}
                  </Text>
                  <Text style={styles.sensorMiniSub}>GPIO 32 • Còi hú tự động</Text>
                </View>

                {/* Cảm biến Chuyển động PIR */}
                <View style={[styles.sensorMiniCard, isMotionActive && styles.sensorMiniMotion]}>
                  <View style={styles.sensorMiniTop}>
                    <View
                      style={[
                        styles.sensorMiniIcon,
                        { backgroundColor: isMotionActive ? '#EDE9FE' : COLORS.cardSubtle },
                      ]}
                    >
                      <Ionicons
                        name="walk"
                        size={18}
                        color={isMotionActive ? COLORS.motion : COLORS.textMuted}
                      />
                    </View>
                    <View
                      style={[
                        styles.miniStatusPill,
                        { backgroundColor: isMotionActive ? '#EDE9FE' : COLORS.cardSubtle },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniStatusText,
                          { color: isMotionActive ? COLORS.motion : COLORS.textSecondary },
                        ]}
                      >
                        {isMotionActive ? 'Có người' : 'Yên tĩnh'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.sensorMiniTitle} numberOfLines={1}>Chuyển động PIR</Text>
                  <Text style={styles.sensorMiniValue}>
                    {isMotionActive ? 'Phát hiện di chuyển' : 'Không chuyển động'}
                  </Text>
                  <Text style={styles.sensorMiniSub}>GPIO 17 • Tự bật đèn 10s</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Cảm biến mở rộng */}
          {extraCustomSensors.length > 0 && (
            <View style={{ marginTop: 6 }}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Thiết Bị Mở Rộng</Text>
                <Text style={styles.sectionCount}>{extraCustomSensors.length} thiết bị</Text>
              </View>
              <View style={[styles.extraGrid, isWide && styles.extraGridWide]}>
                {extraCustomSensors.map(sensor => (
                  <View key={sensor.id} style={isWide ? styles.extraItemWide : undefined}>
                    <GenericSensorCard sensor={sensor} />
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Nút thêm cảm biến mới */}
          <ScalePressable
            style={styles.addSensorCompactCard}
            onPress={() => setModalVisible(true)}
            scaleTo={0.985}
          >
            <View style={styles.addMiniIconCircle}>
              <Ionicons name="add" size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.addCompactTitle}>Thêm cảm biến hoặc thiết bị mở rộng</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </ScalePressable>
        </View>
      </ScrollView>

      <AddSensorModal visible={modalVisible} onClose={() => setModalVisible(false)} />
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
    paddingTop: 14,
    paddingBottom: 28,
  },
  scrollContentWide: {
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 36,
  },
  pageInner: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
  },
  statusChipsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  chipFlex: {
    flex: 1,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusFull,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    ...SHADOWS.small,
  },
  chipAlert: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scenesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  sceneFlex: {
    flex: 1,
  },
  sceneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  sceneCardActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryMuted,
  },
  sceneIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sceneSub: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
    fontWeight: '600',
  },
  emergencyFireBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    borderRadius: SIZES.radiusMd,
    padding: 14,
    marginBottom: 16,
    gap: 12,
    ...SHADOWS.small,
  },
  fireIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyFireTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#B91C1C',
  },
  emergencyFireSubtitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#991B1B',
    marginTop: 2,
  },
  // Bento Grid responsive
  bentoGrid: {
    flexDirection: 'column',
    gap: 14,
  },
  bentoGridWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  bentoCol: {
    gap: 14,
  },
  bentoColLeft: {
    flex: 1.05,
  },
  bentoColRight: {
    flex: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: -4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sectionCount: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  tilesGridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  tileWrapper: {
    flex: 1,
  },
  smartTile: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    minHeight: 144,
    ...SHADOWS.small,
  },
  tileNormal: {
    backgroundColor: COLORS.cardBg,
    borderColor: COLORS.border,
  },
  tileActiveGate: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  tileActiveLight: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FACC15',
  },
  tileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  tileIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
    borderWidth: 1,
  },
  stateBadgeOff: {
    backgroundColor: COLORS.cardSubtle,
    borderColor: COLORS.border,
  },
  stateBadgeGateOn: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  stateBadgeLightOn: {
    backgroundColor: '#FEF08A',
    borderColor: '#EAB308',
  },
  stateBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tileBottomInfo: {
    gap: 3,
  },
  tileTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tileStateText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  miniHwBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cardSubtle,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginTop: 7,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  miniHwBadgeLightOn: {
    backgroundColor: '#FEF08A',
    borderColor: '#FDE047',
  },
  miniHwText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    flex: 1,
  },
  sensorMiniCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  sensorMiniDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  sensorMiniMotion: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  sensorMiniTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sensorMiniIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  miniStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  sensorMiniTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sensorMiniValue: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  sensorMiniSub: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 3,
    fontWeight: '500',
  },
  soundCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  soundCardLoud: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  soundHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  soundLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  soundRightValue: {
    alignItems: 'flex-end',
  },
  soundDbBig: {
    fontSize: 22,
    fontWeight: '800',
  },
  soundDbUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  soundStatusLabel: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  soundTrack: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  soundFill: {
    height: '100%',
    borderRadius: 4,
  },
  extraGrid: {
    marginTop: 10,
  },
  extraGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  extraItemWide: {
    width: '49%',
  },
  addSensorCompactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  addMiniIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  addCompactTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },
});
