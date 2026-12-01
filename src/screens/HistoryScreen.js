import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function HistoryScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const { sensors, gateState, rfidInfo } = useIoT();

  const tempSensor = sensors.find(s => s.type === 'temperature') || sensors[0];
  const humSensor = sensors.find(s => s.type === 'humidity') || sensors[1];

  const [activeChart, setActiveChart] = useState('temp');

  const currentSensor = activeChart === 'temp' ? tempSensor : humSensor;
  const history = currentSensor?.history && currentSensor.history.length > 0 ? currentSensor.history : [25, 25, 25];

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
        title="Thống Kê"
        subtitle="BIỂU ĐỒ MÔI TRƯỜNG"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
        onOpenSettings={() => onNavigateTab && onNavigateTab('Settings')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          {/* Khối chọn nhanh Nhiệt độ / Độ ẩm */}
          <View style={styles.twinCard}>
            <ScalePressable
              containerStyle={styles.colFlex}
              style={[styles.sensorCol, activeChart === 'temp' && styles.sensorColActiveTemp]}
              onPress={() => setActiveChart('temp')}
              scaleTo={0.98}
            >
              <View style={styles.colHeaderRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="thermometer" size={18} color="#E11D48" />
                </View>
                <Text style={styles.colLabel}>Nhiệt độ</Text>
              </View>

              <Text style={styles.colValueLarge}>
                {tempSensor?.value ?? '--'}
                <Text style={styles.colUnit}> °C</Text>
              </Text>

              <View style={styles.miniStatsRow}>
                <Text style={styles.miniStatText}>Cao: {tempMax}°</Text>
                <Text style={styles.miniStatDot}>•</Text>
                <Text style={styles.miniStatText}>Thấp: {tempMin}°</Text>
                <Text style={styles.miniStatDot}>•</Text>
                <Text style={styles.miniStatText}>TB: {tempAvg}°</Text>
              </View>
            </ScalePressable>

            <View style={styles.colDivider} />

            <ScalePressable
              containerStyle={styles.colFlex}
              style={[styles.sensorCol, activeChart === 'hum' && styles.sensorColActiveHum]}
              onPress={() => setActiveChart('hum')}
              scaleTo={0.98}
            >
              <View style={styles.colHeaderRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#E0F2FE' }]}>
                  <Ionicons name="water" size={18} color="#0284C7" />
                </View>
                <Text style={styles.colLabel}>Độ ẩm</Text>
              </View>

              <Text style={[styles.colValueLarge, { color: '#0284C7' }]}>
                {humSensor?.value ?? '--'}
                <Text style={styles.colUnit}> %</Text>
              </Text>

              <View style={styles.miniStatsRow}>
                <Text style={styles.miniStatText}>Cao: {humMax}%</Text>
                <Text style={styles.miniStatDot}>•</Text>
                <Text style={styles.miniStatText}>Thấp: {humMin}%</Text>
                <Text style={styles.miniStatDot}>•</Text>
                <Text style={styles.miniStatText}>TB: {humAvg}%</Text>
              </View>
            </ScalePressable>
          </View>

          {/* Biểu đồ lịch sử 10 lần đo */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeaderRow}>
              <View>
                <Text style={styles.chartTitle}>
                  {activeChart === 'temp' ? 'Biến Thiên Nhiệt Độ (°C)' : 'Biến Thiên Độ Ẩm (%)'}
                </Text>
                <Text style={styles.chartSub}>
                  Lịch sử {history.length} lần đo gần nhất • Thấp: {activeChart === 'temp' ? `${tempMin}°C` : `${humMin}%`} • Cao: {activeChart === 'temp' ? `${tempMax}°C` : `${humMax}%`}
                </Text>
              </View>

              <View style={styles.chartToggleGroup}>
                <ScalePressable
                  style={[styles.toggleBtn, activeChart === 'temp' && styles.toggleBtnActive]}
                  onPress={() => setActiveChart('temp')}
                  scaleTo={0.95}
                >
                  <Text style={[styles.toggleBtnText, activeChart === 'temp' && styles.toggleBtnTextActive]}>
                    Nhiệt độ (°C)
                  </Text>
                </ScalePressable>
                <ScalePressable
                  style={[styles.toggleBtn, activeChart === 'hum' && styles.toggleBtnActive]}
                  onPress={() => setActiveChart('hum')}
                  scaleTo={0.95}
                >
                  <Text style={[styles.toggleBtnText, activeChart === 'hum' && styles.toggleBtnTextActive]}>
                    Độ ẩm (%)
                  </Text>
                </ScalePressable>
              </View>
            </View>

            <View style={styles.chartArea}>
              {history.map((val, idx) => {
                const heightPercent = Math.min(100, Math.max(18, ((val - chartMin) / chartRange) * 100));
                const isLatest = idx === history.length - 1;
                const barColor = activeChart === 'temp' ? '#E11D48' : '#0284C7';

                return (
                  <View key={idx} style={styles.barCol}>
                    <Text style={[styles.barValText, isLatest && { color: barColor, fontWeight: '800' }]}>
                      {val}
                    </Text>
                    <View style={[styles.barTrack, isWide && { width: 18 }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPercent}%`,
                            backgroundColor: isLatest ? barColor : '#CBD5E1',
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barIdxText, isLatest && { color: barColor, fontWeight: '800' }]}>
                      {isLatest ? 'Hiện tại' : `-${history.length - 1 - idx}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Tóm tắt an ninh cổng & RFID */}
          <ScalePressable
            style={styles.gateSummaryCard}
            onPress={() => onNavigateTab && onNavigateTab('Gate')}
            scaleTo={0.99}
          >
            <View style={styles.gateRow}>
              <View style={styles.gateLeft}>
                <View style={[styles.iconCircleBig, { backgroundColor: gateState.isOpen ? '#FEF3C7' : '#DCFCE7' }]}>
                  <Ionicons
                    name={gateState.isOpen ? 'lock-open' : 'lock-closed'}
                    size={21}
                    color={gateState.isOpen ? COLORS.warning : COLORS.success}
                  />
                </View>
                <View>
                  <Text style={styles.gateTitle}>Trạng Thái Cổng Ra Vào</Text>
                  <Text style={[styles.gateStatus, { color: gateState.isOpen ? COLORS.warning : COLORS.success }]}>
                    {gateState.isOpen ? 'Đang mở' : 'Đang khóa an toàn'}
                  </Text>
                </View>
              </View>

              <View style={styles.rfidRight}>
                <Text style={styles.rfidLabel}>Thẻ RFID gần nhất</Text>
                <Text style={styles.rfidUid}>{rfidInfo?.lastUid || 'Chưa quét'}</Text>
                <Text style={styles.rfidTime}>{rfidInfo?.lastScanTime || 'Sẵn sàng'}</Text>
              </View>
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
    paddingTop: 14,
    paddingBottom: 28,
  },
  contentWide: {
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 36,
  },
  pageInner: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
  },
  twinCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 14,
    ...SHADOWS.small,
  },
  colFlex: {
    flex: 1,
  },
  sensorCol: {
    padding: 14,
    borderRadius: SIZES.radiusMd,
  },
  sensorColActiveTemp: {
    backgroundColor: '#FFF1F2',
  },
  sensorColActiveHum: {
    backgroundColor: '#F0F9FF',
  },
  colDivider: {
    width: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 8,
    marginHorizontal: 6,
  },
  colHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleBig: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  colValueLarge: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginVertical: 2,
  },
  colUnit: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  miniStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  miniStatText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  miniStatDot: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  chartCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    ...SHADOWS.small,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    flexWrap: 'wrap',
    gap: 10,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  chartSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  chartToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: SIZES.radiusSm,
    padding: 3,
    gap: 2,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 7,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.white,
    ...SHADOWS.small,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  toggleBtnTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  chartArea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 168,
    paddingTop: 10,
    paddingBottom: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barValText: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginBottom: 5,
    fontWeight: '600',
  },
  barTrack: {
    width: 14,
    height: 108,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barIdxText: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 7,
    fontWeight: '600',
  },
  gateSummaryCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  gateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  gateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gateTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  gateStatus: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  rfidRight: {
    alignItems: 'flex-end',
  },
  rfidLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  rfidUid: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 1,
  },
  rfidTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
