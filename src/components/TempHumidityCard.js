import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import ScalePressable from './ScalePressable';

/**
 * Thẻ môi trường phòng khách (Nhiệt độ & Độ ẩm) tối giản, chỉ giữ thông số cốt lõi.
 */
function TempHumidityCard({ tempSensor, humSensor, onPress }) {
  const tempVal = tempSensor ? tempSensor.value : 26.2;
  const humVal = humSensor ? humSensor.value : 87;

  const isHighTemp = tempSensor && tempVal >= (tempSensor.warningThreshold || 34);
  const isDangerTemp = tempSensor && tempVal >= (tempSensor.dangerThreshold || 38);

  return (
    <ScalePressable style={styles.card} onPress={onPress} scaleTo={0.99} disabled={!onPress}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <Ionicons name="thermometer" size={18} color={COLORS.temperature} />
          </View>
          <Text style={styles.widgetTitle}>Phòng Khách</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>Nhiệt độ</Text>
          <View style={styles.metricValueRow}>
            <Text style={[styles.metricBigNumber, { color: isDangerTemp ? COLORS.danger : COLORS.textPrimary }]}>
              {tempVal}
            </Text>
            <Text style={styles.metricUnit}>°C</Text>
          </View>

          <View style={styles.gaugeTrack}>
            <View
              style={[
                styles.gaugeFill,
                {
                  width: `${Math.min(100, Math.max(12, (tempVal / 50) * 100))}%`,
                  backgroundColor: isDangerTemp ? COLORS.danger : isHighTemp ? COLORS.warning : '#E11D48',
                },
              ]}
            />
          </View>

          <Text style={[styles.statusLabel, { color: isDangerTemp ? COLORS.danger : '#BE123C' }]}>
            {tempSensor?.status || (isDangerTemp ? 'Quá nhiệt' : isHighTemp ? 'Hơi nóng' : 'Mát mẻ')}
          </Text>
        </View>

        <View style={styles.columnDivider} />

        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>Độ ẩm</Text>
          <View style={styles.metricValueRow}>
            <Text style={[styles.metricBigNumber, { color: COLORS.textPrimary }]}>
              {humVal}
            </Text>
            <Text style={styles.metricUnit}>%</Text>
          </View>

          <View style={[styles.gaugeTrack, { backgroundColor: '#E0F2FE' }]}>
            <View
              style={[
                styles.gaugeFill,
                {
                  width: `${Math.min(100, Math.max(12, humVal))}%`,
                  backgroundColor: '#0284C7',
                },
              ]}
            />
          </View>

          <Text style={[styles.statusLabel, { color: '#0369A1' }]}>
            {humSensor?.status || (humVal > 85 ? 'Khá ẩm' : 'Thoải mái')}
          </Text>
        </View>
      </View>
    </ScalePressable>
  );
}

export default React.memo(TempHumidityCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  columnDivider: {
    width: 1,
    height: 70,
    backgroundColor: COLORS.borderLight,
    marginHorizontal: 10,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  metricBigNumber: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1,
  },
  metricUnit: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginLeft: 2,
  },
  gaugeTrack: {
    width: '80%',
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFE4E6',
    overflow: 'hidden',
    marginBottom: 7,
  },
  gaugeFill: {
    height: '100%',
    borderRadius: 3,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
});
