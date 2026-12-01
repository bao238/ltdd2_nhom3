import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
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
  const {
    sensors,
    gateState,
    toggleGate,
    toggleLight,
    isLightOn,
    rfidInfo,
  } = useIoT();

  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  };

  // Trích xuất các cảm biến phần cứng thực tế trên bo mạch ESP32
  const tempSensor = sensors.find(s => s.type === SENSOR_TYPES.TEMPERATURE);
  const humSensor = sensors.find(s => s.type === SENSOR_TYPES.HUMIDITY);
  const flameSensor = sensors.find(s => s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame');
  const motionSensor = sensors.find(s => s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion');
  const soundSensor = sensors.find(s => s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound');

  // Các cảm biến mở rộng do người dùng tự thêm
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
        title="Nhà Thông Minh"
        subtitle="HỆ THỐNG IOT • NHÓM 3"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
        onOpenSettings={() => onNavigateTab && onNavigateTab('Settings')}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* Dải trạng thái nhanh 3 viên thuốc chuẩn Mobile Smart Home */}
        <View style={styles.statusChipsRow}>
          <ScalePressable
            containerStyle={styles.chipFlex}
            style={styles.statusChip}
            onPress={() => onNavigateTab && onNavigateTab('Alerts')}
            scaleTo={0.95}
          >
            <View style={[styles.chipDot, { backgroundColor: dangerCount > 0 ? COLORS.danger : COLORS.success }]} />
            <Text style={styles.chipText} numberOfLines={1}>
              {dangerCount > 0 ? `${dangerCount} Cảnh báo` : 'An toàn'}
            </Text>
          </ScalePressable>

          <ScalePressable
            containerStyle={styles.chipFlex}
            style={styles.statusChip}
            onPress={() => onNavigateTab && onNavigateTab('Gate')}
            scaleTo={0.95}
          >
            <View style={[styles.chipDot, { backgroundColor: gateState.isOpen ? COLORS.warning : COLORS.primary }]} />
            <Text style={styles.chipText} numberOfLines={1}>
              {gateState.isOpen ? 'Cổng Mở' : 'Cổng Khóa'}
            </Text>
          </ScalePressable>

          <ScalePressable
            containerStyle={styles.chipFlex}
            style={styles.statusChip}
            onPress={toggleLight}
            scaleTo={0.95}
          >
            <View style={[styles.chipDot, { backgroundColor: isLightOn ? '#EAB308' : COLORS.textMuted }]} />
            <Text style={styles.chipText} numberOfLines={1}>
              {isLightOn ? 'Đèn Bật' : 'Đèn Tắt'}
            </Text>
          </ScalePressable>
        </View>

        {/* Banner báo cháy khẩn cấp */}
        {isFire && (
          <View style={styles.emergencyFireBanner}>
            <View style={styles.fireIconCircle}>
              <Ionicons name="flame" size={20} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emergencyFireTitle}>BÁO ĐỘNG KHẨN CẤP: PHÁT HIỆN LỬA!</Text>
              <Text style={styles.emergencyFireSubtitle}>
                Cảm biến lửa GPIO 32 • Mức tín hiệu: {flameSensor.value}
              </Text>
            </View>
          </View>
        )}

        {/* Thẻ Hero Môi Trường Phòng Khách (DHT11) */}
        {tempSensor && humSensor && (
          <TempHumidityCard
            tempSensor={tempSensor}
            humSensor={humSensor}
            onPress={() => onNavigateTab && onNavigateTab('History')}
          />
        )}

        {/* Nhóm 1: Điều khiển thiết bị nhanh (2 cột chuẩn Apple Home) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Điều Khiển Nhanh</Text>
          <ScalePressable onPress={() => onNavigateTab && onNavigateTab('Gate')} scaleTo={0.94}>
            <Text style={styles.sectionAction}>Chi tiết cổng →</Text>
          </ScalePressable>
        </View>

        <View style={styles.tilesGridRow}>
          {/* Tile 1: Cổng ra vào Servo SG90 */}
          <ScalePressable
            containerStyle={styles.tileWrapper}
            style={[
              styles.smartTile,
              gateState.isOpen ? styles.tileActiveGate : styles.tileNormal,
            ]}
            onPress={() => toggleGate('Điều khiển từ Trang chủ')}
            scaleTo={0.95}
          >
            <View style={styles.tileTopRow}>
              <View
                style={[
                  styles.tileIconCircle,
                  { backgroundColor: gateState.isOpen ? '#FEF3C7' : COLORS.primaryMuted },
                ]}
              >
                <Ionicons
                  name={gateState.isOpen ? 'lock-open' : 'lock-closed'}
                  size={20}
                  color={gateState.isOpen ? COLORS.warning : COLORS.primary}
                />
              </View>

              <View
                style={[
                  styles.powerPill,
                  gateState.isOpen ? styles.powerPillGateOn : styles.powerPillOff,
                ]}
              >
                <Text
                  style={[
                    styles.powerPillText,
                    { color: gateState.isOpen ? '#B45309' : COLORS.textMuted },
                  ]}
                >
                  {gateState.isOpen ? '90°' : '0°'}
                </Text>
              </View>
            </View>

            <View style={styles.tileBottomInfo}>
              <Text style={styles.tileTitle}>Cổng Ra Vào</Text>
              <Text
                style={[
                  styles.tileStateText,
                  { color: gateState.isOpen ? COLORS.warning : COLORS.textSecondary },
                ]}
              >
                {gateState.isOpen ? 'Đang mở • Chạm khóa' : 'Đã khóa • Chạm mở'}
              </Text>

              {rfidInfo?.lastUid ? (
                <View style={styles.miniHwBadge}>
                  <Ionicons
                    name="card-outline"
                    size={11}
                    color={rfidInfo.isValid ? COLORS.success : COLORS.danger}
                  />
                  <Text
                    style={[
                      styles.miniHwText,
                      { color: rfidInfo.isValid ? COLORS.success : COLORS.danger },
                    ]}
                    numberOfLines={1}
                  >
                    {rfidInfo.lastUid} • {rfidInfo.isValid ? 'Hợp lệ' : 'Từ chối'}
                  </Text>
                </View>
              ) : (
                <View style={styles.miniHwBadge}>
                  <Ionicons name="hardware-chip-outline" size={11} color={COLORS.primary} />
                  <Text style={styles.miniHwText} numberOfLines={1}>
                    Servo SG90 • RFID
                  </Text>
                </View>
              )}
            </View>
          </ScalePressable>

          {/* Tile 2: Đèn LED chiếu sáng GPIO 2 */}
          <ScalePressable
            containerStyle={styles.tileWrapper}
            style={[
              styles.smartTile,
              isLightOn ? styles.tileActiveLight : styles.tileNormal,
            ]}
            onPress={toggleLight}
            scaleTo={0.95}
          >
            <View style={styles.tileTopRow}>
              <View
                style={[
                  styles.tileIconCircle,
                  { backgroundColor: isLightOn ? '#FEF08A' : COLORS.cardSubtle },
                ]}
              >
                <Ionicons
                  name={isLightOn ? 'bulb' : 'bulb-outline'}
                  size={21}
                  color={isLightOn ? '#CA8A04' : COLORS.textMuted}
                />
              </View>

              <View
                style={[
                  styles.powerPill,
                  isLightOn ? styles.powerPillLightOn : styles.powerPillOff,
                ]}
              >
                <Ionicons
                  name="power"
                  size={12}
                  color={isLightOn ? '#A16207' : COLORS.textMuted}
                />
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
                {isLightOn ? 'Đang bật sáng' : 'Đang tắt • Chạm bật'}
              </Text>

              <View style={[styles.miniHwBadge, isLightOn && styles.miniHwBadgeLightOn]}>
                <Ionicons
                  name="flash-outline"
                  size={11}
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

        {/* Nhóm 2: Giám sát Cảm biến An ninh & Âm thanh (gọn gàng kiểu Smart Home) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>An Ninh & Môi Trường</Text>
          <Text style={styles.sectionCount}>ESP32 Real-time</Text>
        </View>

        {/* Hàng 2 cột: Cảm biến Lửa & Chuyển động PIR */}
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
              {isFire ? `Mức ${flameSensor?.value}` : 'Không có lửa'}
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
              {isMotionActive ? 'Đang di chuyển' : 'Không chuyển động'}
            </Text>
            <Text style={styles.sensorMiniSub}>GPIO 17 • Tự bật đèn 10s</Text>
          </View>
        </View>

        {/* Thẻ cảm biến Âm thanh (dB) gọn đẹp */}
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
                    size={18}
                    color={isSoundLoud ? COLORS.warning : COLORS.sound}
                  />
                </View>
                <View>
                  <Text style={styles.sensorMiniTitle}>Âm Thanh & Vỗ Tay</Text>
                  <Text style={styles.sensorMiniSub}>Vỗ 1 cái bật đèn • 2 cái tắt đèn</Text>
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

            {/* Thanh mức âm thanh mượt mà */}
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

        {/* Cảm biến mở rộng do người dùng tự thêm */}
        {extraCustomSensors.length > 0 && (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Thiết Bị Mở Rộng</Text>
              <Text style={styles.sectionCount}>{extraCustomSensors.length} thiết bị</Text>
            </View>
            {extraCustomSensors.map(sensor => (
              <GenericSensorCard key={sensor.id} sensor={sensor} />
            ))}
          </>
        )}

        {/* Nút thêm cảm biến mới */}
        <ScalePressable
          style={styles.addSensorCompactCard}
          onPress={() => setModalVisible(true)}
          scaleTo={0.97}
        >
          <View style={styles.addMiniIconCircle}>
            <Ionicons name="add" size={18} color={COLORS.primary} />
          </View>
          <Text style={styles.addCompactTitle}>Thêm cảm biến hoặc thiết bị mới</Text>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
        </ScalePressable>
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
    paddingTop: 12,
    paddingBottom: 24,
  },
  statusChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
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
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 5,
    ...SHADOWS.small,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emergencyFireBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    borderRadius: SIZES.radiusMd,
    padding: 12,
    marginBottom: 12,
    gap: 10,
    ...SHADOWS.small,
  },
  fireIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyFireTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B91C1C',
  },
  emergencyFireSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#991B1B',
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sectionCount: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  tilesGridRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  tileWrapper: {
    flex: 1,
  },
  smartTile: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    minHeight: 126,
    ...SHADOWS.small,
  },
  tileNormal: {
    backgroundColor: COLORS.cardBg,
    borderColor: COLORS.border,
  },
  tileActiveGate: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  tileActiveLight: {
    backgroundColor: '#FEFCE8',
    borderColor: '#FDE047',
  },
  tileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  tileIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  powerPill: {
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  powerPillOff: {
    backgroundColor: COLORS.cardSubtle,
    borderColor: COLORS.border,
  },
  powerPillGateOn: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  powerPillLightOn: {
    backgroundColor: '#FEF08A',
    borderColor: '#FACC15',
  },
  powerPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tileBottomInfo: {
    gap: 2,
  },
  tileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tileStateText: {
    fontSize: 11,
    fontWeight: '600',
  },
  miniHwBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cardSubtle,
    paddingVertical: 3.5,
    paddingHorizontal: 7,
    borderRadius: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  miniHwBadgeLightOn: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
  },
  miniHwText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    flex: 1,
  },
  sensorMiniCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 12,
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
    marginBottom: 8,
  },
  sensorMiniIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStatusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: SIZES.radiusFull,
  },
  miniStatusText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  sensorMiniTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sensorMiniValue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sensorMiniSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  soundCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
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
    marginBottom: 10,
  },
  soundLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  soundRightValue: {
    alignItems: 'flex-end',
  },
  soundDbBig: {
    fontSize: 20,
    fontWeight: '800',
  },
  soundDbUnit: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  soundStatusLabel: {
    fontSize: 10,
    fontWeight: '800',
  },
  soundTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  soundFill: {
    height: '100%',
    borderRadius: 3,
  },
  addSensorCompactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  addMiniIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  addCompactTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },
});
