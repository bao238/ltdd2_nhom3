import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import { SENSOR_TYPES } from '../constants/initialSensors';
import Header from '../components/Header';
import TempHumidityCard from '../components/TempHumidityCard';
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

  const isFire = Boolean(
    flameSensor && (flameSensor.value >= flameSensor.dangerThreshold || flameSensor.status === 'Phát hiện LỬA!')
  );
  const isMotionActive = Boolean(motionSensor && motionSensor.value >= 1);
  const soundDb = soundSensor ? soundSensor.value : 48;
  const isSoundLoud = Boolean(soundSensor && soundDb >= (soundSensor.warningThreshold || 75));

  const homeSubtitle = isFire
    ? 'Cảnh báo: Phát hiện lửa!'
    : `${gateState.isOpen ? 'Cổng mở' : 'An toàn'} • ${tempSensor?.value ?? '--'}°C • ${humSensor?.value ?? '--'}%`;

  const scenes = [
    { key: 'home', title: 'Về nhà', icon: 'sunny', color: COLORS.primary, bg: '#EFF6FF' },
    { key: 'away', title: 'Rời nhà', icon: 'shield-checkmark', color: COLORS.warning, bg: '#FEF3C7' },
    { key: 'night', title: 'Ban đêm', icon: 'moon', color: COLORS.accent, bg: '#EDE9FE' },
  ];

  const securityTiles = [
    {
      key: 'flame',
      title: 'Cảm biến Lửa',
      valueText: isFire ? 'Phát hiện lửa!' : 'An toàn',
      icon: 'flame',
      active: isFire,
      activeColor: COLORS.danger,
      idleColor: COLORS.flame,
      activeBg: '#FEE2E2',
      idleBg: COLORS.flameLight,
      cardActiveStyle: styles.sensorMiniDanger,
    },
    {
      key: 'motion',
      title: 'Chuyển động',
      valueText: isMotionActive ? 'Có người' : 'Yên tĩnh',
      icon: 'walk',
      active: isMotionActive,
      activeColor: COLORS.motion,
      idleColor: COLORS.textMuted,
      activeBg: '#EDE9FE',
      idleBg: COLORS.cardSubtle,
      cardActiveStyle: styles.sensorMiniMotion,
    },
  ];

  return (
    <View style={styles.container}>
      <Header
        title="Nhà Của Bạn"
        subtitle={homeSubtitle}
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
          {/* Ngữ cảnh nhanh gọn gàng 1 hàng */}
          <View style={styles.scenesRow}>
            {scenes.map(scene => {
              const isSelected = activeScene === scene.key;
              return (
                <ScalePressable
                  key={scene.key}
                  containerStyle={styles.sceneFlex}
                  style={[styles.scenePill, isSelected && styles.scenePillActive]}
                  onPress={() => applyScene(scene.key)}
                  scaleTo={0.96}
                >
                  <View style={[styles.sceneIcon, { backgroundColor: scene.bg }]}>
                    <Ionicons name={scene.icon} size={15} color={scene.color} />
                  </View>
                  <Text style={styles.sceneTitle} numberOfLines={1}>{scene.title}</Text>
                </ScalePressable>
              );
            })}
          </View>

          {isFire && (
            <View style={styles.emergencyFireBanner}>
              <Ionicons name="flame" size={20} color="#DC2626" />
              <Text style={styles.emergencyFireTitle}>PHÁT HIỆN LỬA! Còi báo động đang kích hoạt.</Text>
            </View>
          )}

          {/* Bố cục 2 cột trên Desktop Web, 1 cột trên Mobile */}
          <View style={[styles.bentoGrid, isWide && styles.bentoGridWide]}>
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
                          size={18}
                          color={isSoundLoud ? COLORS.warning : COLORS.sound}
                        />
                      </View>
                      <Text style={styles.sensorMiniTitle}>Âm Thanh</Text>
                    </View>

                    <Text
                      style={[
                        styles.soundDbBig,
                        { color: isSoundLoud ? COLORS.warning : COLORS.textPrimary },
                      ]}
                    >
                      {soundDb}
                      <Text style={styles.soundDbUnit}> dB</Text>
                    </Text>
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

            <View style={[styles.bentoCol, isWide && styles.bentoColRight]}>
              <Text style={styles.sectionTitle}>Thiết Bị</Text>

              <View style={styles.tilesGridRow}>
                {/* Cổng Ra Vào */}
                <ScalePressable
                  containerStyle={styles.tileWrapper}
                  style={[styles.smartTile, gateState.isOpen ? styles.tileActiveGate : styles.tileNormal]}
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
                        size={20}
                        color={gateState.isOpen ? COLORS.white : COLORS.primary}
                      />
                    </View>

                    <View style={[styles.miniSwitch, gateState.isOpen ? styles.miniSwitchGateOn : styles.miniSwitchOff]}>
                      <View style={[styles.miniThumb, gateState.isOpen && styles.miniThumbOn]} />
                    </View>
                  </View>

                  <View>
                    <Text style={styles.tileTitle}>Cổng Ra Vào</Text>
                    <Text
                      style={[
                        styles.tileStateText,
                        { color: gateState.isOpen ? '#B45309' : COLORS.textSecondary },
                      ]}
                    >
                      {gateState.isOpen ? 'Đang mở' : 'Đã khóa'}
                      {rfidInfo?.lastUid ? ` • ${rfidInfo.lastUid}` : ''}
                    </Text>
                  </View>
                </ScalePressable>

                {/* Đèn Phòng Khách */}
                <ScalePressable
                  containerStyle={styles.tileWrapper}
                  style={[styles.smartTile, isLightOn ? styles.tileActiveLight : styles.tileNormal]}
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
                        size={21}
                        color={isLightOn ? COLORS.white : COLORS.textMuted}
                      />
                    </View>

                    <View style={[styles.miniSwitch, isLightOn ? styles.miniSwitchLightOn : styles.miniSwitchOff]}>
                      <View style={[styles.miniThumb, isLightOn && styles.miniThumbOn]} />
                    </View>
                  </View>

                  <View>
                    <Text style={styles.tileTitle}>Đèn Phòng Khách</Text>
                    <Text
                      style={[
                        styles.tileStateText,
                        { color: isLightOn ? '#A16207' : COLORS.textSecondary },
                      ]}
                    >
                      {isLightOn ? 'Đang bật' : 'Đang tắt'}
                    </Text>
                  </View>
                </ScalePressable>
              </View>

              <Text style={styles.sectionTitle}>An Ninh</Text>

              <View style={styles.tilesGridRow}>
                {securityTiles.map(item => (
                  <View
                    key={item.key}
                    style={[styles.sensorMiniCard, item.active && item.cardActiveStyle]}
                  >
                    <View style={styles.sensorMiniTop}>
                      <View
                        style={[
                          styles.sensorMiniIcon,
                          { backgroundColor: item.active ? item.activeBg : item.idleBg },
                        ]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={item.active ? item.activeColor : item.idleColor}
                        />
                      </View>
                    </View>
                    <Text style={styles.sensorMiniTitle} numberOfLines={1}>{item.title}</Text>
                    <Text
                      style={[
                        styles.sensorMiniValue,
                        item.active && { color: item.activeColor },
                      ]}
                      numberOfLines={1}
                    >
                      {item.valueText}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {extraCustomSensors.length > 0 && (
            <View style={{ marginTop: 14 }}>
              <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>Thiết Bị Khác</Text>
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
  scenesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  sceneFlex: {
    flex: 1,
  },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusFull,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  scenePillActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryMuted,
  },
  sceneIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneTitle: {
    fontSize: 12.5,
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: -4,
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
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    minHeight: 122,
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
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSwitch: {
    width: 38,
    height: 22,
    borderRadius: 11,
    padding: 2,
    justifyContent: 'center',
  },
  miniSwitchOff: {
    backgroundColor: '#CBD5E1',
  },
  miniSwitchGateOn: {
    backgroundColor: '#F59E0B',
  },
  miniSwitchLightOn: {
    backgroundColor: '#EAB308',
  },
  miniThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.white,
  },
  miniThumbOn: {
    transform: [{ translateX: 16 }],
  },
  tileTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tileStateText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sensorMiniCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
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
    marginBottom: 10,
  },
  sensorMiniIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sensorMiniTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sensorMiniValue: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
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
    gap: 10,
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
  extraGrid: {
    marginTop: 4,
  },
  extraGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  extraItemWide: {
    width: '49%',
  },
});
