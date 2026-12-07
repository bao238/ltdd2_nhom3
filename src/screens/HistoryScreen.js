import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function HistoryScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 860;

  const { sensors, gateState, rfidInfo } = useIoT();

  const tempSensor = sensors.find(s => s.type === 'temperature') || sensors[0];
  const humSensor = sensors.find(s => s.type === 'humidity') || sensors[1];

  const [activeChart, setActiveChart] = useState('temp');

  const currentSensor = activeChart === 'temp' ? tempSensor : humSensor;
  const history =
    currentSensor?.history && currentSensor.history.length > 0 ? currentSensor.history : [25, 25, 25];

  const tempHistory = tempSensor?.history || [tempSensor?.value || 25];
  const tempMax = Math.max(...tempHistory);
  const tempMin = Math.min(...tempHistory);
  const tempAvg = (tempHistory.reduce((a, b) => a + b, 0) / tempHistory.length).toFixed(1);

  const humHistory = humSensor?.history || [humSensor?.value || 80];
  const humMax = Math.max(...humHistory);
  const humMin = Math.min(...humHistory);
  const humAvg = (humHistory.reduce((a, b) => a + b, 0) / humHistory.length).toFixed(0);

  const minVal = Math.min(...history);
  const maxVal = Math.max(...history);
  const delta = maxVal - minVal;
  const chartMin = minVal - (delta > 0 ? delta * 0.25 : 1);
  const chartMax = maxVal + (delta > 0 ? delta * 0.25 : 1);
  const chartRange = chartMax - chartMin || 1;

  return (
    <View style={styles.container}>
      <Header
        title="Thống kê"
        subtitle="Biểu đồ nhiệt độ & độ ẩm"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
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
            >
              <Text style={styles.metricLabel}>Nhiệt độ</Text>
              <Text style={styles.metricValue}>
                {tempSensor?.value ?? '--'}
                <Text style={styles.metricUnit}>°C</Text>
              </Text>
              <Text style={styles.metricStats}>
                Cao {tempMax}° • Thấp {tempMin}° • TB {tempAvg}°
              </Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={{ flex: 1 }}
              style={[styles.metricCard, activeChart === 'hum' && styles.metricCardActive]}
              onPress={() => setActiveChart('hum')}
              scaleTo={0.98}
            >
              <Text style={styles.metricLabel}>Độ ẩm</Text>
              <Text style={styles.metricValue}>
                {humSensor?.value ?? '--'}
                <Text style={styles.metricUnit}>%</Text>
              </Text>
              <Text style={styles.metricStats}>
                Cao {humMax}% • Thấp {humMin}% • TB {humAvg}%
              </Text>
            </ScalePressable>
          </View>

          {/* Biểu đồ lịch sử 10 lần đo gần nhất */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartTitle}>
                  {activeChart === 'temp' ? 'Biến thiên nhiệt độ' : 'Biến thiên độ ẩm'}
                </Text>
                <Text style={styles.chartSub}>{history.length} lần đo gần nhất</Text>
              </View>

              <View style={styles.segmentWrap}>
                <ScalePressable
                  style={[styles.segmentBtn, activeChart === 'temp' && styles.segmentBtnActive]}
                  onPress={() => setActiveChart('temp')}
                  scaleTo={0.96}
                >
                  <Text style={[styles.segmentText, activeChart === 'temp' && styles.segmentTextActive]}>
                    Nhiệt độ
                  </Text>
                </ScalePressable>
                <ScalePressable
                  style={[styles.segmentBtn, activeChart === 'hum' && styles.segmentBtnActive]}
                  onPress={() => setActiveChart('hum')}
                  scaleTo={0.96}
                >
                  <Text style={[styles.segmentText, activeChart === 'hum' && styles.segmentTextActive]}>
                    Độ ẩm
                  </Text>
                </ScalePressable>
              </View>
            </View>

            <View style={styles.chartArea}>
              {history.map((val, idx) => {
                const heightPercent = Math.min(100, Math.max(16, ((val - chartMin) / chartRange) * 100));
                const isLatest = idx === history.length - 1;
                const barColor = activeChart === 'temp' ? COLORS.temperature : COLORS.humidity;

                return (
                  <View key={idx} style={styles.barCol}>
                    <Text style={[styles.barVal, isLatest && { color: COLORS.textPrimary, fontWeight: '700' }]}>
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
                    <Text style={[styles.barIdx, isLatest && { color: COLORS.textPrimary, fontWeight: '700' }]}>
                      {isLatest ? 'Nay' : `-${history.length - 1 - idx}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Tóm tắt trạng thái cổng & RFID */}
          <ScalePressable
            style={styles.gateSummary}
            onPress={() => onNavigateTab && onNavigateTab('Gate')}
            scaleTo={0.99}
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
    paddingVertical: 6,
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
  chartArea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 170,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barVal: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginBottom: 6,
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
