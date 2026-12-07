import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';
import ToggleSwitch from '../components/ToggleSwitch';

export default function GateScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 860;

  const { gateState, toggleGate, updateGateMode, rfidInfo, clearGateLogs } = useIoT();
  const isOpen = gateState.isOpen;

  const [selectedDelay, setSelectedDelay] = useState(gateState.autoCloseDelaySec || 10);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const delays = [5, 10, 15, 30, 60];

  const handleSelectDelay = (sec) => {
    setSelectedDelay(sec);
    updateGateMode('Auto-Close', sec);
  };

  const handleToggleAutoClose = (nextEnabled) => {
    const newMode = nextEnabled ? 'Auto-Close' : 'Manual';
    updateGateMode(newMode, selectedDelay);
  };

  const handleClearLogs = () => {
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined'
          ? window.confirm('Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?')
          : true;
      if (ok && clearGateLogs) clearGateLogs();
    } else {
      Alert.alert('Xóa nhật ký cổng', 'Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: clearGateLogs },
      ]);
    }
  };

  const allLogs = gateState.logs || [];
  const displayedLogs = showAllLogs ? allLogs : allLogs.slice(0, 6);

  return (
    <View style={styles.container}>
      <Header
        title="Cổng ra vào"
        subtitle={isOpen ? 'Đang mở' : 'Đã khóa an toàn'}
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.topGrid, isWide && styles.topGridWide]}>
            {/* Điều khiển cổng chính */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View style={[styles.gateCard, isOpen && styles.gateCardOpen]}>
                <View style={styles.gateHeader}>
                  <View
                    style={[
                      styles.gateIconBox,
                      { backgroundColor: isOpen ? COLORS.warningLight : COLORS.cardSubtle },
                    ]}
                  >
                    <Ionicons
                      name={isOpen ? 'lock-open' : 'lock-closed'}
                      size={24}
                      color={isOpen ? COLORS.white : COLORS.textPrimary}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.gateTitle}>
                      {isOpen ? 'Cổng đang mở' : 'Cổng đã khóa'}
                    </Text>
                    <Text style={styles.gateSub}>
                      {isOpen ? 'Nhấn nút bên dưới để khóa ngay' : 'Quẹt thẻ RFID hoặc nhấn để mở'}
                    </Text>
                  </View>
                </View>

                <ScalePressable
                  style={[styles.gateActionBtn, isOpen && styles.gateActionBtnClose]}
                  onPress={() => toggleGate(isOpen ? 'Đóng qua App' : 'Mở qua App')}
                  scaleTo={0.98}
                >
                  <Ionicons name={isOpen ? 'lock-closed' : 'key-outline'} size={17} color={COLORS.white} />
                  <Text style={styles.gateActionText}>{isOpen ? 'Khóa cổng' : 'Mở cổng'}</Text>
                </ScalePressable>
              </View>
            </View>

            {/* Cài đặt tự đóng & thông tin thẻ RFID */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.cardTitle}>Tự động đóng cổng</Text>
                    <Text style={styles.cardSub}>
                      {gateState.mode === 'Auto-Close'
                        ? `Tự khóa sau ${selectedDelay} giây`
                        : 'Đóng thủ công'}
                    </Text>
                  </View>

                  <ToggleSwitch
                    value={gateState.mode === 'Auto-Close'}
                    onValueChange={handleToggleAutoClose}
                    activeColor={COLORS.primary}
                    accessibilityLabel="Bật tắt tự động đóng cổng"
                  />
                </View>

                {gateState.mode === 'Auto-Close' && (
                  <View style={styles.delayRow}>
                    {delays.map(sec => (
                      <ScalePressable
                        key={sec}
                        containerStyle={{ flex: 1 }}
                        style={[styles.delayChip, selectedDelay === sec && styles.delayChipActive]}
                        onPress={() => handleSelectDelay(sec)}
                        scaleTo={0.95}
                      >
                        <Text
                          style={[
                            styles.delayChipText,
                            selectedDelay === sec && styles.delayChipTextActive,
                          ]}
                        >
                          {sec}s
                        </Text>
                      </ScalePressable>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Thẻ từ RFID</Text>
                  <View
                    style={[
                      styles.rfidPill,
                      {
                        backgroundColor: rfidInfo?.lastUid
                          ? rfidInfo.isValid
                            ? COLORS.successMuted
                            : COLORS.dangerMuted
                          : COLORS.cardSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rfidPillText,
                        {
                          color: rfidInfo?.lastUid
                            ? rfidInfo.isValid
                              ? COLORS.success
                              : COLORS.danger
                            : COLORS.textSecondary,
                        },
                      ]}
                    >
                      {rfidInfo?.lastUid ? (rfidInfo.isValid ? 'Hợp lệ' : 'Từ chối') : 'Sẵn sàng'}
                    </Text>
                  </View>
                </View>

                <View style={styles.rfidStatsRow}>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Vừa quét</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {rfidInfo?.lastUid || '--'}
                    </Text>
                  </View>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thẻ chủ</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {rfidInfo?.masterUid || '620F0307'}
                    </Text>
                  </View>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thời gian</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {rfidInfo?.lastScanTime || '--'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Nhật ký đóng/mở cổng */}
          <View style={styles.logHeader}>
            <Text style={styles.sectionTitle}>Nhật ký ra vào ({allLogs.length})</Text>
            <View style={styles.logActions}>
              {allLogs.length > 6 && (
                <ScalePressable onPress={() => setShowAllLogs(!showAllLogs)} style={styles.textBtn}>
                  <Text style={styles.textBtnLabel}>{showAllLogs ? 'Thu gọn' : 'Xem tất cả'}</Text>
                </ScalePressable>
              )}
              {allLogs.length > 0 && (
                <ScalePressable onPress={handleClearLogs} style={styles.deleteBtn}>
                  <Text style={styles.deleteBtnLabel}>Xóa</Text>
                </ScalePressable>
              )}
            </View>
          </View>

          <View style={styles.logsCard}>
            {allLogs.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Chưa có lượt đóng/mở cổng nào.</Text>
              </View>
            ) : (
              displayedLogs.map((log, idx) => {
                const isLogOpen = log.action.includes('Mở');
                const isLast = idx === displayedLogs.length - 1;
                return (
                  <View key={log.id || idx} style={[styles.logRow, isLast && { borderBottomWidth: 0 }]}>
                    <View
                      style={[
                        styles.logDot,
                        { backgroundColor: isLogOpen ? COLORS.warningLight : COLORS.success },
                      ]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logAction}>{log.action}</Text>
                      <Text style={styles.logMethod}>
                        {typeof log.method === 'string' ? log.method : 'Điều khiển qua App'}
                      </Text>
                    </View>
                    <View style={styles.logTimeWrap}>
                      <Text style={styles.logTime}>{log.time}</Text>
                      <Text style={styles.logDate}>{log.date || 'Hôm nay'}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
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
  topGrid: {
    gap: 12,
    marginBottom: 22,
  },
  topGridWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  gridCol: {
    gap: 12,
  },
  gateCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusXl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    ...SHADOWS.small,
  },
  gateCardOpen: {
    backgroundColor: COLORS.lightWarmBg,
    borderColor: COLORS.lightWarmBorder,
  },
  gateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  gateIconBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  gateSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  gateActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 14,
  },
  gateActionBtnClose: {
    backgroundColor: COLORS.danger,
  },
  gateActionText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    ...SHADOWS.small,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  delayRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  delayChip: {
    paddingVertical: 8,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
  },
  delayChipActive: {
    backgroundColor: COLORS.primary,
  },
  delayChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  delayChipTextActive: {
    color: COLORS.white,
  },
  rfidPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
  },
  rfidPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  rfidStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  rfidStatBox: {
    flex: 1,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  rfidStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  rfidStatValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  logActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  textBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  deleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.dangerMuted,
  },
  deleteBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.danger,
  },
  logsCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  logAction: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  logMethod: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  logTimeWrap: {
    alignItems: 'flex-end',
  },
  logTime: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  logDate: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
