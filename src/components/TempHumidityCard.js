import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import ScalePressable from './ScalePressable';

/**
 * Thẻ Hero hiển thị Nhiệt độ & Độ ẩm DHT11 theo phong cách Apple Home.
 */
function TempHumidityCard({ tempSensor, humSensor, onPress }) {
  const tempVal = tempSensor ? tempSensor.value : 26.2;
  const humVal = humSensor ? humSensor.value : 87;

  const isHighTemp = tempSensor && tempVal >= (tempSensor.warningThreshold || 34);
  const isDangerTemp = tempSensor && tempVal >= (tempSensor.dangerThreshold || 38);

  return (
    <ScalePressable style={styles.card} onPress={onPress} scaleTo={0.985} disabled={!onPress}>
      {/* Phần đầu thẻ */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <Ionicons name="home" size={16} color={COLORS.primary} />
          </View>
          <View>
            <Text style={styles.widgetTitle}>Không Gian Phòng Khách</Text>
            <Text style={styles.widgetSubtitle}>Cảm biến DHT11 • Theo thời gian thực</Text>
          </View>
        </View>

        <View style={styles.realtimePill}>
          <View style={styles.realtimeDot} />
          <Text style={styles.realtimeText}>LIVE</Text>
        </View>
      </View>

      {/* Hai chỉ số môi trường song song */}
      <View style={styles.metricsContainer}>
        {/* Nhiệt độ */}
        <View style={styles.metricColumn}>
          <View style={styles.metricLabelRow}>
            <Ionicons name="thermometer" size={14} color="#E11D48" />
            <Text style={styles.metricLabel}>Nhiệt độ</Text>
          </View>

          <View style={styles.metricValueRow}>
            <Text style={[styles.metricBigNumber, { color: isDangerTemp ? COLORS.danger : '#0F172A' }]}>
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
        <View style={styles.metricColumn}>
          <View style={styles.metricLabelRow}>
            <Ionicons name="water" size={14} color="#0284C7" />
            <Text style={styles.metricLabel}>Độ ẩm</Text>
          </View>

          <View style={styles.metricValueRow}>
            <Text style={[styles.metricBigNumber, { color: '#0F172A' }]}>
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

      {/* Dải tiện nghi gọn ở đáy */}
      <View style={styles.comfortNotice}>
        <Ionicons name="sparkles" size={13} color="#059669" />
        <Text style={styles.comfortNoticeText} numberOfLines={1}>
          {tempVal > 32
            ? 'Thời tiết nóng • Gợi ý bật làm mát'
            : tempVal < 20
            ? 'Thời tiết se lạnh • Nên giữ ấm'
            : 'Môi trường phòng khách đang rất dễ chịu'}
        </Text>
        <Ionicons name="chevron-forward" size={14} color="#059669" />
      </View>
    </ScalePressable>
  );
}

export default React.memo(TempHumidityCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    ...SHADOWS.small,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  widgetSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
    fontWeight: '500',
  },
  realtimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
    gap: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  realtimeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.success,
  },
  realtimeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.4,
  },
  metricsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  metricColumn: {
    flex: 1,
    alignItems: 'center',
  },
  columnDivider: {
    width: 1,
    height: 62,
    backgroundColor: COLORS.border,
    marginHorizontal: 6,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 7,
  },
  metricBigNumber: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  metricUnit: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginLeft: 2,
  },
  gaugeTrack: {
    width: '82%',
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
  statusTag: {
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: SIZES.radiusFull,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  comfortNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: SIZES.radiusSm,
  },
  comfortNoticeText: {
    fontSize: 11,
    color: '#065F46',
    fontWeight: '700',
    flex: 1,
  },
});
