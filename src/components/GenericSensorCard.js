import React from 'react';
import { View, Text, StyleSheet, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

/**
 * Thẻ cảm biến mở rộng gọn gàng theo chuẩn Mobile Smart Home App.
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
    <View style={[styles.card, isWarning && (isDanger ? styles.cardDanger : styles.cardWarning)]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.iconBox, { backgroundColor: `${sensor.color || COLORS.primary}1F` }]}>
            <Ionicons
              name={sensor.icon || 'hardware-chip-outline'}
              size={19}
              color={sensor.color || COLORS.primary}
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
          <View
            style={[
              styles.statusPill,
              isDanger ? styles.pillDanger : isWarning ? styles.pillWarning : styles.pillNormal,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isDanger ? styles.textDanger : isWarning ? styles.textWarning : styles.textNormal,
              ]}
            >
              {sensor.status || (isDanger ? 'NGUY HIỂM' : isWarning ? 'CẢNH BÁO' : 'AN TOÀN')}
            </Text>
          </View>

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
            Ngưỡng: {sensor.warningThreshold} / {sensor.dangerThreshold} {sensor.unit}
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
                  ? COLORS.warning
                  : sensor.color || COLORS.primary,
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
    borderRadius: SIZES.radiusMd,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    ...SHADOWS.small,
  },
  cardWarning: {
    borderColor: COLORS.warningBorder,
    backgroundColor: '#FFFBEB',
  },
  cardDanger: {
    borderColor: COLORS.dangerBorder,
    backgroundColor: '#FEF2F2',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  locationText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  pillNormal: {
    backgroundColor: COLORS.successMuted,
  },
  pillWarning: {
    backgroundColor: COLORS.warningMuted,
  },
  pillDanger: {
    backgroundColor: COLORS.dangerMuted,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textNormal: {
    color: COLORS.success,
  },
  textWarning: {
    color: COLORS.warning,
  },
  textDanger: {
    color: COLORS.danger,
  },
  deleteBtn: {
    padding: 4,
  },
  body: {
    gap: 7,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  valueLarge: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  unitText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rangeText: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
