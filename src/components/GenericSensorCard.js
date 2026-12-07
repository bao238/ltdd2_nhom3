import React from 'react';
import { View, Text, StyleSheet, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

// Phân tích ngưỡng số an toàn, bảo toàn giá trị 0 thay vì bỏ qua do falsy
const toValidNumber = (val) => {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
};

/**
 * Thẻ cảm biến mở rộng theo phong cách tối giản đồng bộ với Trang chủ.
 * Hỗ trợ đúng cả cảm biến ngưỡng thuận (Gas: cao là nguy hiểm) và ngưỡng nghịch (Ánh sáng LDR: thấp là tối/nguy hiểm).
 */
function GenericSensorCardInner({ sensor, onRemove }) {
  if (!sensor) return null;

  const parsedValue = toValidNumber(sensor.value);
  const value = parsedValue !== null ? parsedValue : 0;
  const warnThreshold = toValidNumber(sensor.warningThreshold);
  const dangerThreshold = toValidNumber(sensor.dangerThreshold);

  // Nhận diện cảm biến ngưỡng nghịch (ví dụ LDR: cảnh báo 100 lux, nguy hiểm 50 lux)
  const isInverted =
    warnThreshold !== null && dangerThreshold !== null && dangerThreshold < warnThreshold;

  const isDanger =
    dangerThreshold !== null
      ? isInverted
        ? value <= dangerThreshold
        : value >= dangerThreshold
      : false;

  const isWarning =
    !isDanger && warnThreshold !== null
      ? isInverted
        ? value <= warnThreshold
        : value >= warnThreshold
      : false;

  const minVal = toValidNumber(sensor.min) ?? 0;
  const maxVal = toValidNumber(sensor.max) ?? 100;
  const percent =
    maxVal > minVal
      ? Math.min(100, Math.max(0, ((value - minVal) / (maxVal - minVal)) * 100))
      : 50;

  // Nhãn trạng thái luôn khớp màu ngữ nghĩa thực tế
  const displayStatus =
    sensor.status && !(isDanger && sensor.status === 'Bình thường')
      ? sensor.status
      : isDanger
      ? 'Nguy hiểm'
      : isWarning
      ? 'Cảnh báo'
      : 'An toàn';

  const confirmDelete = () => {
    if (!onRemove) return;
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined' ? window.confirm(`Xóa cảm biến "${sensor.name}"?`) : true;
      if (ok) onRemove(sensor.id);
    } else {
      Alert.alert('Xóa cảm biến', `Bạn có chắc chắn muốn xóa cảm biến "${sensor.name}" không?`, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: () => onRemove(sensor.id) },
      ]);
    }
  };

  const thresholdSummary =
    warnThreshold !== null || dangerThreshold !== null
      ? `Ngưỡng ${warnThreshold ?? '--'}/${dangerThreshold ?? '--'}`
      : 'Theo dõi tự do';

  return (
    <View
      style={[
        styles.card,
        isDanger && styles.cardDanger,
        !isDanger && isWarning && styles.cardWarning,
      ]}
    >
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
              isDanger
                ? { color: COLORS.danger }
                : isWarning
                ? { color: COLORS.warning }
                : { color: COLORS.success },
            ]}
          >
            {displayStatus}
          </Text>

          {sensor.isCustom && (
            <ScalePressable
              onPress={confirmDelete}
              style={styles.deleteBtn}
              scaleTo={0.88}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={`Xóa cảm biến ${sensor.name}`}
            >
              <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
            </ScalePressable>
          )}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.valueRow}>
          <Text style={styles.valueLarge}>
            {value}
            {sensor.unit ? <Text style={styles.unitText}> {sensor.unit}</Text> : null}
          </Text>
          <Text style={styles.rangeText}>{thresholdSummary}</Text>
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

const MemoGenericSensorCard = React.memo(GenericSensorCardInner);

// Lớp tương thích ngược: chỉ đăng ký IoTContext nếu màn hình cha không truyền prop onRemove
function GenericSensorCardWithContext({ sensor }) {
  const { removeSensor } = useIoT();
  return <MemoGenericSensorCard sensor={sensor} onRemove={removeSensor} />;
}

export default function GenericSensorCard({ sensor, onRemove }) {
  if (onRemove) {
    return <MemoGenericSensorCard sensor={sensor} onRemove={onRemove} />;
  }
  return <GenericSensorCardWithContext sensor={sensor} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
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
    gap: 6,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 8,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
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
    fontSize: 11.5,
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
