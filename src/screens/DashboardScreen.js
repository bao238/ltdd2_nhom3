import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import { SENSOR_TYPES } from '../constants/initialSensors';
import Header from '../components/Header';
import GenericSensorCard from '../components/GenericSensorCard';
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

  const [refreshing, setRefreshing] = useState(false);
  const [activeScene, setActiveScene] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState('all'); // 'all' | 'living' | 'security'

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  };

  // Kịch bản nhà thông minh 1 chạm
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

  const tempSensor = sensors.find(s => s.type === SENSOR_TYPES.TEMPERATURE);
  const humSensor = sensors.find(s => s.type === SENSOR_TYPES.HUMIDITY);
  const flameSensor = sensors.find(s => s.type === SENSOR_TYPES.FLAME || s.id === 'sensor_flame');
  const motionSensor = sensors.find(s => s.type === SENSOR_TYPES.MOTION || s.id === 'sensor_motion');
  const soundSensor = sensors.find(s => s.type === SENSOR_TYPES.SOUND || s.id === 'sensor_sound');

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

  const tempVal = tempSensor ? tempSensor.value : '--';
  const humVal = humSensor ? humSensor.value : '--';
  const isFire = Boolean(
    flameSensor && (flameSensor.value >= flameSensor.dangerThreshold || flameSensor.status === 'Phát hiện LỬA!')
  );
  const isMotionActive = Boolean(motionSensor && motionSensor.value >= 1);
  const soundDb = soundSensor ? soundSensor.value : 48;
  const isSoundLoud = Boolean(soundSensor && soundDb >= (soundSensor.warningThreshold || 75));

  const scenes = [
    { key: 'home', title: 'Về nhà', icon: 'sunny' },
    { key: 'away', title: 'Rời nhà', icon: 'shield-checkmark' },
    { key: 'night', title: 'Ban đêm', icon: 'moon' },
  ];

  const rooms = [
    { key: 'all', label: 'Tất cả (6)' },
    { key: 'living', label: 'Phòng khách' },
    { key: 'security', label: 'Cổng & An ninh' },
  ];

  // Danh sách 6 thẻ đồng nhất kích thước (3x2 trên Desktop, 2x3 trên Mobile)
  const allTiles = [
    {
      key: 'light',
      room: 'living',
      title: 'Đèn Phòng Khách',
      statusText: isLightOn ? 'Đang bật' : 'Đang tắt',
      subText: 'Chiếu sáng chính',
      icon: isLightOn ? 'bulb' : 'bulb-outline',
      isInteractive: true,
      isOn: isLightOn,
      accentColor: '#CA8A04',
      iconBgOn: '#EAB308',
      iconBgOff: '#F1F5F9',
      cardStyleOn: styles.tileLightOn,
      switchStyleOn: styles.switchLightOn,
      onPress: toggleLight,
    },
    {
      key: 'gate',
      room: 'security',
      title: 'Cổng Ra Vào',
      statusText: gateState.isOpen ? 'Đang mở' : 'Đã khóa',
      subText: gateState.isOpen ? 'Chạm để khóa' : 'Chạm để mở',
      icon: gateState.isOpen ? 'lock-open' : 'lock-closed',
      isInteractive: true,
      isOn: gateState.isOpen,
      accentColor: '#B45309',
      iconBgOn: '#F59E0B',
      iconBgOff: COLORS.primaryMuted,
      iconColorOff: COLORS.primary,
      cardStyleOn: styles.tileGateOn,
      switchStyleOn: styles.switchGateOn,
      onPress: () => toggleGate('Điều khiển từ Trang chủ'),
    },
    {
      key: 'sound',
      room: 'living',
      title: 'Âm Thanh',
      statusText: `${soundDb} dB`,
      subText: isSoundLoud ? 'Tiếng ồn lớn' : 'Yên tĩnh',
      icon: 'volume-high',
      isInteractive: false,
      isOn: isSoundLoud,
      accentColor: isSoundLoud ? COLORS.warning : COLORS.sound,
      iconBgOn: '#FEF3C7',
      iconBgOff: COLORS.soundLight,
      iconColorOff: COLORS.sound,
      cardStyleOn: styles.tileWarnOn,
      progressPercent: Math.min(100, Math.max(12, ((soundDb - 30) / 90) * 100)),
      progressColor: soundDb >= 85 ? COLORS.danger : soundDb >= 75 ? COLORS.warning : COLORS.sound,
    },
    {
      key: 'flame',
      room: 'security',
      title: 'Cảm Biến Lửa',
      statusText: isFire ? 'Phát hiện lửa!' : 'An toàn',
      subText: isFire ? 'Đang hú còi báo động' : 'Không có cháy',
      icon: 'flame',
      isInteractive: false,
      isOn: isFire,
      accentColor: COLORS.danger,
      iconBgOn: '#EF4444',
      iconBgOff: COLORS.flameLight,
      iconColorOff: COLORS.flame,
      cardStyleOn: styles.tileDangerOn,
    },
    {
      key: 'motion',
      room: 'security',
      title: 'Chuyển Động',
      statusText: isMotionActive ? 'Có người' : 'Yên tĩnh',
      subText: isMotionActive ? 'Đang tự bật đèn' : 'Không có chuyển động',
      icon: 'walk',
      isInteractive: false,
      isOn: isMotionActive,
      accentColor: COLORS.motion,
      iconBgOn: '#7C3AED',
      iconBgOff: COLORS.motionLight,
      iconColorOff: COLORS.motion,
      cardStyleOn: styles.tileMotionOn,
    },
    {
      key: 'rfid',
      room: 'security',
      title: 'Khóa Thẻ RFID',
      statusText: rfidInfo?.lastUid || 'Sẵn sàng',
      subText: rfidInfo?.lastUid
        ? rfidInfo.isValid
          ? 'Thẻ hợp lệ'
          : 'Thẻ bị từ chối'
        : 'Chạm xem nhật ký',
      icon: 'card-outline',
      isInteractive: false,
      isOn: false,
      accentColor: COLORS.primary,
      iconBgOff: COLORS.primaryMuted,
      iconColorOff: COLORS.primary,
      onPress: () => onNavigateTab && onNavigateTab('Gate'),
    },
  ];

  const visibleTiles = selectedRoom === 'all' ? allTiles : allTiles.filter(t => t.room === selectedRoom);

  return (
    <View style={styles.container}>
      <Header
        title="Nhà Của Bạn"
        subtitle={isFire ? 'Cảnh báo khẩn cấp!' : 'Hệ thống Nhà thông minh'}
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
          {/* KHỐI HERO CÂN ĐỐI TOÀN PHẦN ĐẦU: MÔI TRƯỜNG + NGỮ CẢNH */}
          <View style={[styles.heroBanner, isWide && styles.heroBannerWide]}>
            {/* Bên trái: Chỉ số Nhiệt độ & Độ ẩm nổi bật */}
            <ScalePressable
              containerStyle={isWide ? { flex: 1.25 } : undefined}
              style={styles.heroClimateArea}
              onPress={() => onNavigateTab && onNavigateTab('History')}
              scaleTo={0.99}
            >
              <View style={styles.heroTopLabelRow}>
                <View style={styles.heroBadge}>
                  <View style={[styles.heroDot, { backgroundColor: isFire ? '#EF4444' : '#34D399' }]} />
                  <Text style={styles.heroBadgeText}>
                    {isFire ? 'Báo động cháy' : 'Nhà đang an toàn'}
                  </Text>
                </View>
                <Text style={styles.heroLinkText}>Biểu đồ →</Text>
              </View>

              <View style={styles.heroMetricsRow}>
                <View style={styles.heroMetricItem}>
                  <View style={styles.heroMetricHeader}>
                    <Ionicons name="thermometer-outline" size={16} color="#FDA4AF" />
                    <Text style={styles.heroMetricLabel}>Nhiệt độ</Text>
                  </View>
                  <Text style={styles.heroMetricValue}>
                    {tempVal}
                    <Text style={styles.heroMetricUnit}>°C</Text>
                  </Text>
                </View>

                <View style={styles.heroDivider} />

                <View style={styles.heroMetricItem}>
                  <View style={styles.heroMetricHeader}>
                    <Ionicons name="water-outline" size={16} color="#7DD3FC" />
                    <Text style={styles.heroMetricLabel}>Độ ẩm</Text>
                  </View>
                  <Text style={styles.heroMetricValue}>
                    {humVal}
                    <Text style={styles.heroMetricUnit}>%</Text>
                  </Text>
                </View>
              </View>
            </ScalePressable>

            {/* Vạch chia giữa Khí hậu và Ngữ cảnh trên Desktop */}
            {isWide && <View style={styles.heroSectionDivider} />}

            {/* Bên phải: 3 nút Ngữ cảnh nhanh cân đối */}
            <View style={[styles.heroScenesArea, isWide && { flex: 1 }]}>
              <Text style={styles.heroScenesLabel}>NGỮ CẢNH NHANH</Text>
              <View style={styles.scenesGrid}>
                {scenes.map(scene => {
                  const isSelected = activeScene === scene.key;
                  return (
                    <ScalePressable
                      key={scene.key}
                      containerStyle={{ flex: 1 }}
                      style={[styles.heroSceneBtn, isSelected && styles.heroSceneBtnActive]}
                      onPress={() => applyScene(scene.key)}
                      scaleTo={0.95}
                    >
                      <Ionicons
                        name={scene.icon}
                        size={18}
                        color={isSelected ? '#0F172A' : '#E2E8F0'}
                      />
                      <Text
                        style={[
                          styles.heroSceneText,
                          isSelected && styles.heroSceneTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {scene.title}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Banner báo cháy khẩn cấp */}
          {isFire && (
            <View style={styles.emergencyFireBanner}>
              <Ionicons name="flame" size={20} color="#DC2626" />
              <Text style={styles.emergencyFireTitle}>PHÁT HIỆN LỬA! Còi báo động đang kích hoạt.</Text>
            </View>
          )}

          {/* THANH CHỌN PHÒNG / KHU VỰC */}
          <View style={styles.roomsRow}>
            {rooms.map(room => {
              const isSelected = selectedRoom === room.key;
              return (
                <ScalePressable
                  key={room.key}
                  style={[styles.roomTab, isSelected && styles.roomTabActive]}
                  onPress={() => setSelectedRoom(room.key)}
                  scaleTo={0.96}
                >
                  <Text style={[styles.roomTabText, isSelected && styles.roomTabTextActive]}>
                    {room.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>

          {/* LƯỚI THIẾT BỊ & CẢM BIẾN ĐỐI XỨNG (3 CỘT DESKTOP / 2 CỘT MOBILE) */}
          <View style={styles.tilesGrid}>
            {visibleTiles.map(tile => {
              const cellStyle = [styles.gridCell, isWide ? styles.gridCellWide : styles.gridCellMobile];
              const cardStyle = [styles.deviceTile, tile.isOn && tile.cardStyleOn];

              const cardInner = (
                <>
                  <View style={styles.tileHeader}>
                    <View
                      style={[
                        styles.tileIconBox,
                        { backgroundColor: tile.isOn ? tile.iconBgOn : tile.iconBgOff },
                      ]}
                    >
                      <Ionicons
                        name={tile.icon}
                        size={21}
                        color={tile.isOn ? COLORS.white : tile.iconColorOff || COLORS.textMuted}
                      />
                    </View>

                    {tile.isInteractive ? (
                      <View style={[styles.switchTrack, tile.isOn ? tile.switchStyleOn : styles.switchOff]}>
                        <View style={[styles.switchThumb, tile.isOn && styles.switchThumbOn]} />
                      </View>
                    ) : tile.onPress ? (
                      <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
                    ) : (
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: tile.isOn ? tile.accentColor : '#CBD5E1' },
                        ]}
                      />
                    )}
                  </View>

                  <View style={styles.tileFooter}>
                    <Text style={styles.tileTitle} numberOfLines={1}>
                      {tile.title}
                    </Text>
                    <Text
                      style={[
                        styles.tileStatus,
                        tile.isOn && { color: tile.accentColor },
                      ]}
                      numberOfLines={1}
                    >
                      {tile.statusText}
                    </Text>

                    {typeof tile.progressPercent === 'number' ? (
                      <View style={styles.miniTrack}>
                        <View
                          style={[
                            styles.miniFill,
                            { width: `${tile.progressPercent}%`, backgroundColor: tile.progressColor },
                          ]}
                        />
                      </View>
                    ) : (
                      <Text style={styles.tileSub} numberOfLines={1}>
                        {tile.subText}
                      </Text>
                    )}
                  </View>
                </>
              );

              return (
                <View key={tile.key} style={cellStyle}>
                  {tile.onPress ? (
                    <ScalePressable style={cardStyle} onPress={tile.onPress} scaleTo={0.96}>
                      {cardInner}
                    </ScalePressable>
                  ) : (
                    <View style={cardStyle}>{cardInner}</View>
                  )}
                </View>
              );
            })}
          </View>

          {/* Cảm biến mở rộng (nếu người dùng tự thêm) */}
          {extraCustomSensors.length > 0 && (
            <View style={{ marginTop: 18 }}>
              <Text style={styles.extraTitle}>Thiết Bị Mở Rộng</Text>
              <View style={[styles.extraGrid, isWide && styles.extraGridWide]}>
                {extraCustomSensors.map(sensor => (
                  <View key={sensor.id} style={isWide ? styles.extraItemWide : undefined}>
                    <GenericSensorCard sensor={sensor} />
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
    paddingTop: 12,
    paddingBottom: 28,
  },
  scrollContentWide: {
    paddingHorizontal: 28,
    paddingTop: 14,
    paddingBottom: 36,
  },
  pageInner: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
  },
  // Hero Banner Smart Home đậm nét
  heroBanner: {
    backgroundColor: '#1E293B',
    borderRadius: SIZES.radiusXl,
    padding: 20,
    marginBottom: 18,
    gap: 16,
    ...SHADOWS.medium,
  },
  heroBannerWide: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 24,
    gap: 24,
  },
  heroClimateArea: {
    gap: 14,
  },
  heroTopLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: SIZES.radiusFull,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  heroBadgeText: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroLinkText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroMetricItem: {
    flex: 1,
  },
  heroMetricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  heroMetricLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  heroMetricValue: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1,
  },
  heroMetricUnit: {
    fontSize: 18,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  heroDivider: {
    width: 1,
    height: 46,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: 18,
  },
  heroSectionDivider: {
    width: 1,
    height: 92,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroScenesArea: {
    gap: 10,
  },
  heroScenesLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  scenesGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  heroSceneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: SIZES.radiusMd,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  heroSceneBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  heroSceneText: {
    color: '#F1F5F9',
    fontSize: 12,
    fontWeight: '700',
  },
  heroSceneTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  emergencyFireBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    borderRadius: SIZES.radiusMd,
    padding: 13,
    marginBottom: 16,
    gap: 10,
  },
  emergencyFireTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#B91C1C',
    flex: 1,
  },
  // Room tabs
  roomsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  roomTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roomTabActive: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  roomTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  roomTabTextActive: {
    color: COLORS.white,
  },
  // Symmetrical 3x2 / 2x3 Device Grid
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -7,
  },
  gridCell: {
    paddingHorizontal: 7,
    marginBottom: 14,
  },
  gridCellWide: {
    width: '33.3333%',
  },
  gridCellMobile: {
    width: '50%',
  },
  deviceTile: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    minHeight: 150,
    ...SHADOWS.small,
  },
  tileLightOn: {
    backgroundColor: '#FEFCE8',
    borderColor: '#FACC15',
  },
  tileGateOn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  tileWarnOn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  tileDangerOn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  tileMotionOn: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  tileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  tileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTrack: {
    width: 42,
    height: 24,
    borderRadius: 12,
    padding: 3,
    justifyContent: 'center',
  },
  switchOff: {
    backgroundColor: '#CBD5E1',
  },
  switchLightOn: {
    backgroundColor: '#EAB308',
  },
  switchGateOn: {
    backgroundColor: '#F59E0B',
  },
  switchThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.white,
  },
  switchThumbOn: {
    transform: [{ translateX: 18 }],
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  tileFooter: {
    gap: 3,
  },
  tileTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tileStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tileSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  miniTrack: {
    height: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
  },
  miniFill: {
    height: '100%',
    borderRadius: 3,
  },
  extraTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  extraGrid: {
    gap: 10,
  },
  extraGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  extraItemWide: {
    width: '49%',
  },
});
