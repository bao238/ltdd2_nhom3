import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { SENSOR_TYPES } from '../constants/initialSensors';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

// Trích xuất mảng số lịch sử hợp lệ, tránh hoàn toàn lỗi -Infinity / Infinity / NaN khi mảng rỗng
const extractValidHistory = (sensor) => {
  if (Array.isArray(sensor?.history)) {
    const valid = sensor.history.map(Number).filter(Number.isFinite);
    if (valid.length > 0) return valid;
  }
  const fallbackVal = Number(sensor?.value);
  return Number.isFinite(fallbackVal) ? [fallbackVal] : [];
};

// Tính thống kê Cao / Thấp / Trung bình an toàn theo số chữ số thập phân
const computeStats = (values, decimals) => {
  if (!values || values.length === 0) {
    return { max: '--', min: '--', avg: '--' };
  }
  const max = Math.max(...values);
  const min = Math.min(...values);
  const avg = (values.reduce((acc, item) => acc + item, 0) / values.length).toFixed(decimals);
  return { max, min, avg };
};

export default function HistoryScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const { sensors, gateState, rfidInfo } = useIoT();

  // Tìm đúng cảm biến theo loại, không lấy nhầm cảm biến khác nếu thiếu
  const tempSensor = sensors.find(s => s.type === SENSOR_TYPES.TEMPERATURE);
  const humSensor = sensors.find(s => s.type === SENSOR_TYPES.HUMIDITY);

  const [activeChart, setActiveChart] = useState('temp');

  const handleOpenAlerts = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Alerts');
  }, [onNavigateTab]);

  const handleOpenSettings = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Settings');
  }, [onNavigateTab]);

  const tempHistory = extractValidHistory(tempSensor);
  const humHistory = extractValidHistory(humSensor);

  const tempStats = computeStats(tempHistory, 1);
  const humStats = computeStats(humHistory, 0);

  const history = activeChart === 'temp' ? tempHistory : humHistory;
  const hasChartData = history.length > 0;

  const minVal = hasChartData ? Math.min(...history) : 0;
  const maxVal = hasChartData ? Math.max(...history) : 1;
  const delta = maxVal - minVal;
  const chartMin = minVal - (delta > 0 ? delta * 0.25 : 1);
  const chartMax = maxVal + (delta > 0 ? delta * 0.25 : 1);
  const chartRange = chartMax - chartMin || 1;
  const unitLabel = activeChart === 'temp' ? '°C' : '%';

  return (
    <View style={styles.container}>
      <Header
        title="Thống kê"
        subtitle="Biểu đồ nhiệt độ & độ ẩm"
        onOpenAlerts={handleOpenAlerts}
        onOpenSettings={handleOpenSettings}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          {/* Chọn nhanh chỉ số Nhiệt độ / Độ ẩm */}
          <View style={styles.twinRow}>
            <ScalePressable
              containerStyle={{ flex: 1 }}
              style={[styles.metricCard, activeChart === 'temp' && styles.metricCardActive]}
              onPress={() => setActiveChart('temp')}
              scaleTo={0.98}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeChart === 'temp' }}
              accessibilityLabel={`Nhiệt độ hiện tại ${tempSensor?.value ?? '--'} độ C`}
            >
              <Text style={styles.metricLabel}>Nhiệt độ</Text>
              <Text style={styles.metricValue}>
                {tempSensor?.value ?? '--'}
                <Text style={styles.metricUnit}>°C</Text>
              </Text>
              <Text style={styles.metricStats} numberOfLines={1}>
                Cao {tempStats.max}° • Thấp {tempStats.min}° • TB {tempStats.avg}°
              </Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={{ flex: 1 }}
              style={[styles.metricCard, activeChart === 'hum' && styles.metricCardActive]}
              onPress={() => setActiveChart('hum')}
              scaleTo={0.98}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeChart === 'hum' }}
              accessibilityLabel={`Độ ẩm hiện tại ${humSensor?.value ?? '--'} phần trăm`}
            >
              <Text style={styles.metricLabel}>Độ ẩm</Text>
              <Text style={styles.metricValue}>
                {humSensor?.value ?? '--'}
                <Text style={styles.metricUnit}>%</Text>
              </Text>
              <Text style={styles.metricStats} numberOfLines={1}>
                Cao {humStats.max}% • Thấp {humStats.min}% • TB {humStats.avg}%
              </Text>
            </ScalePressable>
          </View>

          {/* Biểu đồ lịch sử các lần đo gần nhất */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartTitle}>
                  {activeChart === 'temp' ? 'Biến thiên nhiệt độ' : 'Biến thiên độ ẩm'}
                </Text>
                <Text style={styles.chartSub}>
                  {hasChartData ? `${history.length} lần đo gần nhất` : 'Đang chờ dữ liệu cảm biến'}
                </Text>
              </View>

              <View style={styles.segmentWrap} accessibilityRole="tablist">
                <ScalePressable
                  style={[styles.segmentBtn, activeChart === 'temp' && styles.segmentBtnActive]}
                  onPress={() => setActiveChart('temp')}
                  scaleTo={0.96}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeChart === 'temp' }}
                  accessibilityLabel="Biểu đồ nhiệt độ"
                >
                  <Text style={[styles.segmentText, activeChart === 'temp' && styles.segmentTextActive]}>
                    Nhiệt độ
                  </Text>
                </ScalePressable>
                <ScalePressable
                  style={[styles.segmentBtn, activeChart === 'hum' && styles.segmentBtnActive]}
                  onPress={() => setActiveChart('hum')}
                  scaleTo={0.96}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeChart === 'hum' }}
                  accessibilityLabel="Biểu đồ độ ẩm"
                >
                  <Text style={[styles.segmentText, activeChart === 'hum' && styles.segmentTextActive]}>
                    Độ ẩm
                  </Text>
                </ScalePressable>
              </View>
            </View>

            {!hasChartData ? (
              <View style={styles.emptyChartBox}>
                <Ionicons name="analytics-outline" size={28} color={COLORS.textMuted} />
                <Text style={styles.emptyChartText}>Chưa có dữ liệu lịch sử đo.</Text>
              </View>
            ) : (
              <View style={styles.chartArea}>
                {history.map((val, idx) => {
                  const heightPercent = Math.min(
                    100,
                    Math.max(16, ((val - chartMin) / chartRange) * 100)
                  );
                  const isLatest = idx === history.length - 1;
                  const barColor = activeChart === 'temp' ? COLORS.temperature : COLORS.humidity;
                  const timeTag = isLatest ? 'Nay' : `-${history.length - 1 - idx}`;

                  return (
                    <View
                      key={idx}
                      style={styles.barCol}
                      accessible={true}
                      accessibilityLabel={`Mốc ${timeTag}: ${val}${unitLabel}`}
                    >
                      <Text
                        style={[
                          styles.barVal,
                          !isWide && styles.barValCompact,
                          isLatest && { color: COLORS.textPrimary, fontWeight: '700' },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}
                      >
                        {val}
                      </Text>
                      <View style={[styles.barTrack, isWide && { width: 16 }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${heightPercent}%`,
                              backgroundColor: isLatest ? barColor : '#D4D6DC',
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.barIdx,
                          isLatest && { color: COLORS.textPrimary, fontWeight: '700' },
                        ]}
                        numberOfLines={1}
                      >
                        {timeTag}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Tóm tắt trạng thái cổng & RFID */}
          <ScalePressable
            style={styles.gateSummary}
            onPress={() => onNavigateTab && onNavigateTab('Gate')}
            scaleTo={0.99}
            accessibilityRole="button"
            accessibilityLabel={`Cổng ra vào ${gateState.isOpen ? 'đang mở' : 'đã khóa'}. Mở màn hình cổng`}
          >
            <View style={styles.gateLeft}>
              <View style={styles.gateIcon}>
                <Ionicons
                  name={gateState.isOpen ? 'lock-open-outline' : 'lock-closed-outline'}
                  size={19}
                  color={COLORS.textPrimary}
                />
              </View>
              <View>
                <Text style={styles.gateTitle}>Cổng ra vào</Text>
                <Text
                  style={[
                    styles.gateStatus,
                    { color: gateState.isOpen ? COLORS.warning : COLORS.success },
                  ]}
                >
                  {gateState.isOpen ? 'Đang mở' : 'Đã khóa an toàn'}
                </Text>
              </View>
            </View>

            <View style={styles.rfidRight}>
              <Text style={styles.rfidLabel}>RFID gần nhất</Text>
              <Text style={styles.rfidUid}>{rfidInfo?.lastUid || '--'}</Text>
            </View>
          </ScalePressable>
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
  content: {
    paddingHorizontal: SIZES.lg,
    paddingTop: 8,
    paddingBottom: 28,
  },
  contentWide: {
    paddingHorizontal: 32,
    paddingTop: 10,
    paddingBottom: 40,
  },
  pageInner: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
  },
  twinRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    ...SHADOWS.small,
  },
  metricCardActive: {
    borderColor: COLORS.primary,
  },
  metricLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  metricValue: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -1,
    marginVertical: 4,
  },
  metricUnit: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  metricStats: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  chartCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusXl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    marginBottom: 14,
    ...SHADOWS.small,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  chartSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusSm,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 32,
    justifyContent: 'center',
    borderRadius: 7,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.white,
    ...SHADOWS.small,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.textPrimary,
  },
  emptyChartBox: {
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyChartText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  chartArea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 174,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    paddingHorizontal: 1,
  },
  barVal: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  barValCompact: {
    fontSize: 9.5,
  },
  barTrack: {
    width: 12,
    height: 112,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barIdx: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 7,
  },
  gateSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    ...SHADOWS.small,
  },
  gateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gateIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gateStatus: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 1,
  },
  rfidRight: {
    alignItems: 'flex-end',
  },
  rfidLabel: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  rfidUid: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
});
