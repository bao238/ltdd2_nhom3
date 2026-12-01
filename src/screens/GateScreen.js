import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function GateScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const { gateState, toggleGate, updateGateMode, rfidInfo, clearGateLogs, triggerSimulationEvent } = useIoT();
  const isOpen = gateState.isOpen;

  const [selectedDelay, setSelectedDelay] = useState(gateState.autoCloseDelaySec || 10);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const delays = [5, 10, 15, 30, 60];

  const handleSelectDelay = (sec) => {
    setSelectedDelay(sec);
    updateGateMode('Auto-Close', sec);
  };

  const handleToggleAutoClose = () => {
    const newMode = gateState.mode === 'Auto-Close' ? 'Manual' : 'Auto-Close';
    updateGateMode(newMode, selectedDelay);
  };

  const handleClearLogs = () => {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm('Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?') : true;
      if (ok && clearGateLogs) clearGateLogs();
    } else {
      Alert.alert('Xóa nhật ký cổng', 'Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa sạch', style: 'destructive', onPress: clearGateLogs },
      ]);
    }
  };

  const allLogs = gateState.logs || [];
  const displayedLogs = showAllLogs ? allLogs : allLogs.slice(0, 6);

  return (
    <View style={styles.container}>
      <Header
        title="Kiểm Soát Cổng"
        subtitle="BẢO MẬT & RA VÀO"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
        onOpenSettings={() => onNavigateTab && onNavigateTab('Settings')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          {/* Bố cục 2 cột trên Desktop Web, 1 cột trên Mobile */}
          <View style={[styles.topGrid, isWide && styles.topGridWide]}>
            {/* Cột trái: Điều khiển cổng + Tự động đóng */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View style={[styles.gateVisualCard, isOpen ? styles.gateCardOpen : styles.gateCardClosed]}>
                <View style={styles.compactHeaderRow}>
                  <View style={[styles.compactIconCircle, { backgroundColor: isOpen ? '#FEF3C7' : '#DCFCE7' }]}>
                    <Ionicons
                      name={isOpen ? 'lock-open' : 'lock-closed'}
                      size={24}
                      color={isOpen ? '#B45309' : '#047857'}
                    />
                  </View>

                  <View style={styles.compactTextGroup}>
                    <Text style={styles.gateStatusTitle}>
                      {isOpen ? 'CỔNG ĐANG MỞ' : 'CỔNG ĐÃ KHÓA AN TOÀN'}
                    </Text>
                    <Text style={styles.gateStatusDesc}>
                      {isOpen
                        ? 'Đang mở • Bấm nút bên dưới để khóa ngay'
                        : 'Đang khóa • Quẹt thẻ RFID hoặc bấm mở'}
                    </Text>
                  </View>

                  <View style={styles.hardwareMiniTag}>
                    <Text style={styles.hardwareMiniTagText}>SG90 • {isOpen ? '90°' : '0°'}</Text>
                  </View>
                </View>

                <ScalePressable
                  style={[styles.compactGateBtn, isOpen ? styles.btnOpenState : styles.btnCloseState]}
                  onPress={() => toggleGate(isOpen ? 'Đóng qua App' : 'Mở qua App')}
                  scaleTo={0.97}
                >
                  <Ionicons name={isOpen ? 'lock-closed' : 'key'} size={18} color={COLORS.white} />
                  <Text style={styles.compactGateBtnText}>
                    {isOpen ? 'Nhấn để Khóa Cổng' : 'Nhấn để Mở Cổng'}
                  </Text>
                </ScalePressable>
              </View>

              <View style={styles.configCard}>
                <View style={styles.configHeader}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="timer-outline" size={17} color={COLORS.textPrimary} />
                      <Text style={styles.configTitle}>Tự động đóng cổng</Text>
                    </View>
                    <Text style={styles.configSubtitle}>
                      {gateState.mode === 'Auto-Close'
                        ? `Đang bật (tự động khóa sau ${selectedDelay}s)`
                        : 'Đang tắt (chỉ đóng thủ công)'}
                    </Text>
                  </View>

                  <ScalePressable
                    style={[
                      styles.switchToggle,
                      gateState.mode === 'Auto-Close' ? styles.switchOn : styles.switchOff,
                    ]}
                    onPress={handleToggleAutoClose}
                    scaleTo={0.92}
                  >
                    <View
                      style={[
                        styles.switchThumb,
                        gateState.mode === 'Auto-Close' ? styles.switchThumbOn : styles.switchThumbOff,
                      ]}
                    />
                  </ScalePressable>
                </View>

                {gateState.mode === 'Auto-Close' && (
                  <View style={styles.delaySelectorArea}>
                    <Text style={styles.delayLabel}>Thời gian chờ tự động đóng:</Text>
                    <View style={styles.delayChipsRow}>
                      {delays.map(sec => (
                        <ScalePressable
                          key={sec}
                          containerStyle={{ flex: 1 }}
                          style={[styles.delayChip, selectedDelay === sec && styles.delayChipActive]}
                          onPress={() => handleSelectDelay(sec)}
                          scaleTo={0.94}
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
                  </View>
                )}
              </View>
            </View>

            {/* Cột phải: RFID RC522 + Thao tác nhanh */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View style={styles.rfidHardwareCard}>
                <View style={styles.rfidHardwareHeader}>
                  <View style={styles.rfidHeaderLeft}>
                    <View style={styles.rfidChipIconBox}>
                      <Ionicons name="radio-outline" size={16} color={COLORS.accent} />
                    </View>
                    <Text style={styles.rfidHardwareTitle}>Đầu Đọc Thẻ RFID RC522</Text>
                  </View>

                  <View
                    style={[
                      styles.rfidLivePill,
                      {
                        backgroundColor: rfidInfo?.lastUid
                          ? rfidInfo.isValid
                            ? COLORS.successMuted
                            : COLORS.dangerMuted
                          : COLORS.primaryMuted,
                        borderColor: rfidInfo?.lastUid
                          ? rfidInfo.isValid
                            ? COLORS.successBorder
                            : COLORS.dangerBorder
                          : COLORS.primaryBorder,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.rfidLiveDot,
                        {
                          backgroundColor: rfidInfo?.lastUid
                            ? rfidInfo.isValid
                              ? COLORS.success
                              : COLORS.danger
                            : COLORS.primary,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.rfidLiveText,
                        {
                          color: rfidInfo?.lastUid
                            ? rfidInfo.isValid
                              ? COLORS.success
                              : COLORS.danger
                            : COLORS.primary,
                        },
                      ]}
                    >
                      {rfidInfo?.lastUid ? (rfidInfo.isValid ? 'HỢP LỆ' : 'TỪ CHỐI') : 'SẴN SÀNG'}
                    </Text>
                  </View>
                </View>

                <View style={styles.rfidGridRow}>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thẻ vừa quét</Text>
                    <Text style={[styles.rfidStatValue, { color: COLORS.primary }]} numberOfLines={1}>
                      {rfidInfo?.lastUid || 'Chưa quét'}
                    </Text>
                  </View>

                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thẻ Master</Text>
                    <Text style={[styles.rfidStatValue, { color: COLORS.accent }]} numberOfLines={1}>
                      {rfidInfo?.masterUid || '620F0307'}
                    </Text>
                  </View>

                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thời gian</Text>
                    <Text style={[styles.rfidStatValue, { color: COLORS.textPrimary }]} numberOfLines={1}>
                      {rfidInfo?.lastScanTime || 'Vừa xong'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionHeader}>Thao Tác Nhanh</Text>
                <Text style={styles.sectionHint}>4 phương thức</Text>
              </View>

              <View style={styles.quickActionsContainer}>
                <View style={styles.quickRow}>
                  <ScalePressable
                    containerStyle={styles.quickFlex}
                    style={styles.quickColCard}
                    onPress={() => toggleGate('Quẹt thẻ RFID Master')}
                    scaleTo={0.96}
                  >
                    <View style={[styles.gridIconBox, { backgroundColor: '#EFF6FF' }]}>
                      <Ionicons name="card" size={18} color={COLORS.primary} />
                    </View>
                    <View style={styles.gridTextBox}>
                      <Text style={styles.gridTitle} numberOfLines={1}>Thẻ Master</Text>
                      <Text style={styles.gridSub} numberOfLines={1}>Hợp lệ</Text>
                    </View>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={styles.quickFlex}
                    style={styles.quickColCard}
                    onPress={() => toggleGate('Nút bấm cơ học')}
                    scaleTo={0.96}
                  >
                    <View style={[styles.gridIconBox, { backgroundColor: '#ECFDF5' }]}>
                      <Ionicons name="radio-button-on" size={18} color={COLORS.success} />
                    </View>
                    <View style={styles.gridTextBox}>
                      <Text style={styles.gridTitle} numberOfLines={1}>Nút Bấm Tường</Text>
                      <Text style={styles.gridSub} numberOfLines={1}>Điều khiển cơ</Text>
                    </View>
                  </ScalePressable>
                </View>

                <View style={styles.quickRow}>
                  <ScalePressable
                    containerStyle={styles.quickFlex}
                    style={styles.quickColCard}
                    onPress={() => {
                      toggleGate('Mở nhanh 5 giây');
                      updateGateMode('Auto-Close', 5);
                      setSelectedDelay(5);
                    }}
                    scaleTo={0.96}
                  >
                    <View style={[styles.gridIconBox, { backgroundColor: '#EEF2FF' }]}>
                      <Ionicons name="flash" size={18} color={COLORS.accent} />
                    </View>
                    <View style={styles.gridTextBox}>
                      <Text style={styles.gridTitle} numberOfLines={1}>Mở Nhanh 5s</Text>
                      <Text style={styles.gridSub} numberOfLines={1}>Tự khóa sau 5s</Text>
                    </View>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={styles.quickFlex}
                    style={styles.quickColCard}
                    onPress={() => triggerSimulationEvent && triggerSimulationEvent('invalid_rfid')}
                    scaleTo={0.96}
                  >
                    <View style={[styles.gridIconBox, { backgroundColor: '#FEF2F2' }]}>
                      <Ionicons name="warning" size={18} color={COLORS.danger} />
                    </View>
                    <View style={styles.gridTextBox}>
                      <Text style={styles.gridTitle} numberOfLines={1}>Thẻ Lạ Đột Nhập</Text>
                      <Text style={styles.gridSub} numberOfLines={1}>Cảnh báo thử</Text>
                    </View>
                  </ScalePressable>
                </View>
              </View>
            </View>
          </View>

          {/* Nhật ký đóng/mở cổng */}
          <View style={styles.logSectionHeader}>
            <View>
              <Text style={styles.sectionHeader}>Nhật Ký Đóng / Mở</Text>
              <Text style={styles.logCountText}>{allLogs.length} lượt ghi nhận</Text>
            </View>

            <View style={styles.logHeaderActions}>
              {allLogs.length > 6 && (
                <ScalePressable onPress={() => setShowAllLogs(!showAllLogs)} style={styles.expandLogBtn}>
                  <Text style={styles.expandLogText}>{showAllLogs ? 'Thu gọn' : 'Xem tất cả'}</Text>
                </ScalePressable>
              )}

              {allLogs.length > 0 && (
                <ScalePressable onPress={handleClearLogs} style={styles.clearLogsBtn}>
                  <Ionicons name="trash-outline" size={13} color={COLORS.danger} />
                  <Text style={styles.clearLogsText}>Xóa</Text>
                </ScalePressable>
              )}
            </View>
          </View>

          <View style={styles.logsList}>
            {allLogs.length === 0 ? (
              <View style={styles.emptyLogsBox}>
                <Ionicons name="document-text-outline" size={28} color={COLORS.textMuted} />
                <Text style={styles.emptyLogsText}>Chưa có lượt đóng/mở nào được ghi nhận.</Text>
              </View>
            ) : (
              displayedLogs.map((log, idx) => {
                const isLogOpen = log.action.includes('Mở');
                return (
                  <View key={log.id || idx} style={styles.logItem}>
                    <View
                      style={[
                        styles.logDot,
                        { backgroundColor: isLogOpen ? COLORS.warning : COLORS.success },
                      ]}
                    />
                    <View style={styles.logDetails}>
                      <Text style={styles.logAction}>{log.action}</Text>
                      <Text style={styles.logMethod}>
                        {typeof log.method === 'string' ? log.method : 'Điều khiển qua App'}
                      </Text>
                    </View>
                    <View style={styles.logTimeCol}>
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
  topGrid: {
    flexDirection: 'column',
    gap: 14,
    marginBottom: 18,
  },
  topGridWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  gridCol: {
    gap: 14,
  },
  gateVisualCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  gateCardOpen: {
    borderColor: COLORS.warningBorder,
  },
  gateCardClosed: {
    borderColor: COLORS.successBorder,
  },
  compactHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    position: 'relative',
  },
  compactIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  compactTextGroup: {
    flex: 1,
    paddingRight: 72,
  },
  gateStatusTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  gateStatusDesc: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  hardwareMiniTag: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: COLORS.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  hardwareMiniTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  compactGateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 13,
    borderRadius: SIZES.radiusMd,
    ...SHADOWS.small,
  },
  btnCloseState: {
    backgroundColor: COLORS.primary,
  },
  btnOpenState: {
    backgroundColor: COLORS.danger,
  },
  compactGateBtnText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
  },
  rfidHardwareCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  rfidHardwareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  rfidHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rfidChipIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rfidHardwareTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  rfidLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: SIZES.radiusFull,
    borderWidth: 1,
    gap: 5,
  },
  rfidLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rfidLiveText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  rfidGridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rfidStatBox: {
    flex: 1,
    backgroundColor: COLORS.cardSubtle,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
  },
  rfidStatLabel: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginBottom: 2,
    fontWeight: '600',
  },
  rfidStatValue: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: -4,
  },
  sectionHeader: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  quickActionsContainer: {
    gap: 10,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickFlex: {
    flex: 1,
  },
  quickColCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  gridIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridTextBox: {
    flex: 1,
  },
  gridTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gridSub: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  configCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  configHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  configTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  configSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  switchToggle: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  switchOn: {
    backgroundColor: COLORS.primary,
  },
  switchOff: {
    backgroundColor: '#CBD5E1',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.white,
  },
  switchThumbOn: {
    transform: [{ translateX: 20 }],
  },
  switchThumbOff: {
    transform: [{ translateX: 0 }],
  },
  delaySelectorArea: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  delayLabel: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginBottom: 7,
    fontWeight: '600',
  },
  delayChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  delayChip: {
    paddingVertical: 7,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  delayChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  delayChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  delayChipTextActive: {
    color: COLORS.white,
    fontWeight: '800',
  },
  logSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  logCountText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  logHeaderActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  expandLogBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.primaryMuted,
  },
  expandLogText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  clearLogsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.dangerMuted,
  },
  clearLogsText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.danger,
  },
  logsList: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  emptyLogsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 6,
  },
  emptyLogsText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  logDetails: {
    flex: 1,
  },
  logAction: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  logMethod: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  logTimeCol: {
    alignItems: 'flex-end',
  },
  logTime: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  logDate: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
