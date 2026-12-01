import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import ScalePressable from './ScalePressable';

/**
 * Thẻ môi trường phòng khách (DHT11) thiết kế phẳng, tinh gọn, bỏ lồng khung dư thừa.
 */
function TempHumidityCard({ tempSensor, humSensor, onPress }) {
  const tempVal = tempSensor ? tempSensor.value : 26.2;
  const humVal = humSensor ? humSensor.value : 87;

  const isHighTemp = tempSensor && tempVal >= (tempSensor.warningThreshold || 34);
  const isDangerTemp = tempSensor && tempVal >= (tempSensor.dangerThreshold || 38);

  return (
    <ScalePressable style={styles.card} onPress={onPress} scaleTo={0.988} disabled={!onPress}>
      {/* Đầu thẻ */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <Ionicons name="thermometer" size={18} color={COLORS.temperature} />
          </View>
          <View>
            <Text style={styles.widgetTitle}>Môi Trường Phòng Khách</Text>
            <Text style={styles.widgetSubtitle}>Cảm biến DHT11 • GPIO 4</Text>
          </View>
        </View>

        <View style={styles.realtimePill}>
          <View style={styles.realtimeDot} />
          <Text style={styles.realtimeText}>LIVE</Text>
        </View>
      </View>

      {/* Hai chỉ số lớn thoáng đãng */}
      <View style={styles.metricsRow}>
        {/* Nhiệt độ */}
        <View style={styles.metricCol}>
          <View style={styles.metricLabelRow}>
            <Ionicons name="sunny" size={14} color="#E11D48" />
            <Text style={styles.metricLabel}>Nhiệt độ</Text>
          </View>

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

          <View style={[styles.statusTag, { backgroundColor: '#FFE4E6' }]}>
            <Text style={[styles.statusTagText, { color: '#BE123C' }]}>
              {tempSensor?.status || (isDangerTemp ? 'Quá nhiệt!' : isHighTemp ? 'Hơi nóng' : 'Mát mẻ')}
            </Text>
          </View>
        </View>

        <View style={styles.columnDivider} />

        {/* Độ ẩm */}
        <View style={styles.metricCol}>
          <View style={styles.metricLabelRow}>
            <Ionicons name="water" size={14} color="#0284C7" />
            <Text style={styles.metricLabel}>Độ ẩm không khí</Text>
          </View>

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

          <View style={[styles.statusTag, { backgroundColor: '#E0F2FE' }]}>
            <Text style={[styles.statusTagText, { color: '#0369A1' }]}>
              {humSensor?.status || (humVal > 85 ? 'Khá ẩm' : 'Thoải mái')}
            </Text>
          </View>
        </View>
      </View>

      {/* Dòng nhận xét gọn cuối thẻ */}
      <View style={styles.comfortFooter}>
        <View style={styles.comfortLeft}>
          <Ionicons name="sparkles" size={14} color="#059669" />
          <Text style={styles.comfortText} numberOfLines={1}>
            {tempVal > 32
              ? 'Thời tiết nóng • Gợi ý bật làm mát'
              : tempVal < 20
              ? 'Thời tiết se lạnh • Nên giữ ấm'
              : 'Môi trường phòng khách đang rất dễ chịu'}
          </Text>
        </View>
        <Text style={styles.comfortAction}>Xem biểu đồ →</Text>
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
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  widgetSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
    fontWeight: '500',
  },
  realtimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
    gap: 5,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  realtimeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  realtimeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.4,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  columnDivider: {
    width: 1,
    height: 76,
    backgroundColor: COLORS.border,
    marginHorizontal: 10,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  metricBigNumber: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  metricUnit: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginLeft: 2,
  },
  gaugeTrack: {
    width: '84%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFE4E6',
    overflow: 'hidden',
    marginBottom: 9,
  },
  gaugeFill: {
    height: '100%',
    borderRadius: 3,
  },
  statusTag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  statusTagText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  comfortFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  comfortLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  comfortText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '700',
    flex: 1,
  },
  comfortAction: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
