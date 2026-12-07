import React from 'react';
import { View, Text, StyleSheet, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

/**
 * Thẻ cảm biến mở rộng theo phong cách tối giản đồng bộ với Trang chủ.
 */
function GenericSensorCard({ sensor }) {
  const { removeSensor } = useIoT();
  if (!sensor) return null;

  const value = sensor.value;
  const isWarning = sensor.warningThreshold && value >= sensor.warningThreshold;
  const isDanger = sensor.dangerThreshold && value >= sensor.dangerThreshold;

  const percent =
    sensor.max > sensor.min
      ? Math.min(100, Math.max(0, ((value - sensor.min) / (sensor.max - sensor.min)) * 100))
      : 50;

  const confirmDelete = () => {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm(`Xóa cảm biến "${sensor.name}"?`) : true;
      if (ok) removeSensor(sensor.id);
    } else {
      Alert.alert('Xóa cảm biến', `Bạn có chắc chắn muốn xóa cảm biến "${sensor.name}" không?`, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: () => removeSensor(sensor.id) },
      ]);
    }
  };

  return (
    <View style={[styles.card, isDanger && styles.cardDanger, !isDanger && isWarning && styles.cardWarning]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconBox}>
            <Ionicons
              name={sensor.icon || 'hardware-chip-outline'}
              size={18}
              color={isDanger ? COLORS.danger : isWarning ? COLORS.warning : COLORS.textPrimary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {sensor.name}
            </Text>
            <Text style={styles.locationText} numberOfLines={1}>
              {sensor.location || 'Khu vực tự do'}
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <Text
            style={[
              styles.statusText,
              isDanger ? { color: COLORS.danger } : isWarning ? { color: COLORS.warning } : { color: COLORS.success },
            ]}
          >
            {sensor.status || (isDanger ? 'Nguy hiểm' : isWarning ? 'Cảnh báo' : 'An toàn')}
          </Text>

          {sensor.isCustom && (
            <ScalePressable onPress={confirmDelete} style={styles.deleteBtn} scaleTo={0.88}>
              <Ionicons name="trash-outline" size={15} color={COLORS.textMuted} />
            </ScalePressable>
          )}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.valueRow}>
          <Text style={styles.valueLarge}>
            {value}
            <Text style={styles.unitText}> {sensor.unit}</Text>
          </Text>
          <Text style={styles.rangeText}>
            Ngưỡng {sensor.warningThreshold}/{sensor.dangerThreshold}
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${percent}%`,
                backgroundColor: isDanger
                  ? COLORS.danger
                  : isWarning
                  ? COLORS.warningLight
                  : COLORS.primary,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export default React.memo(GenericSensorCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    ...SHADOWS.small,
  },
  cardWarning: {
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningMuted,
  },
  cardDanger: {
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerMuted,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  locationText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 4,
  },
  body: {
    gap: 8,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  valueLarge: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  unitText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  rangeText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  progressTrack: {
    height: 4,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
