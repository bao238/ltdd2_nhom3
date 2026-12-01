import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function AlertsScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const { alerts, clearAlerts, dismissAlert, triggerSimulationEvent } = useIoT();
  const [filter, setFilter] = useState('all');

  const dangerCount = alerts.filter(a => a.type === 'danger').length;
  const warningCount = alerts.filter(a => a.type === 'warning').length;
  const infoCount = alerts.filter(a => a.type === 'info').length;

  const filteredAlerts = alerts.filter(a => {
    if (filter === 'all') return true;
    return a.type === filter;
  });

  const confirmClearAll = () => {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm('Bạn có chắc chắn muốn xóa toàn bộ thông báo không?') : true;
      if (ok) clearAlerts();
    } else {
      Alert.alert('Xóa thông báo', 'Bạn có chắc chắn muốn xóa toàn bộ danh sách thông báo không?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa sạch', style: 'destructive', onPress: clearAlerts },
      ]);
    }
  };

  const clearGateLogsOnly = () => {
    const runClean = () => {
      alerts.forEach(a => {
        if (a.id.startsWith('alert_gate_')) dismissAlert(a.id);
      });
    };
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm('Dọn dẹp các thông báo đóng/mở cổng thông thường?') : true;
      if (ok) runClean();
    } else {
      Alert.alert('Dọn thông báo cổng', 'Dọn dẹp các thông báo đóng/mở cổng thông thường?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Dọn dẹp', onPress: runClean },
      ]);
    }
  };

  const gateAlertsCount = alerts.filter(a => a.id.startsWith('alert_gate_')).length;

  const summaryItems = [
    {
      label: 'Trạng thái nhà',
      value: dangerCount > 0 ? 'Nguy cấp' : 'An toàn',
      color: dangerCount > 0 ? COLORS.danger : COLORS.success,
      bg: dangerCount > 0 ? '#FEF2F2' : '#ECFDF5',
      icon: dangerCount > 0 ? 'shield-outline' : 'shield-checkmark',
    },
    {
      label: 'Báo động',
      value: String(dangerCount),
      color: COLORS.danger,
      bg: '#FEF2F2',
      icon: 'alert-circle',
    },
    {
      label: 'Cảnh báo',
      value: String(warningCount),
      color: COLORS.warning,
      bg: '#FFFBEB',
      icon: 'warning',
    },
    {
      label: 'Hoạt động',
      value: String(infoCount),
      color: COLORS.primary,
      bg: '#EFF6FF',
      icon: 'information-circle',
    },
  ];

  return (
    <View style={styles.container}>
      <Header
        title="Thông Báo"
        subtitle="AN NINH & NHẬT KÝ"
        onOpenSettings={() => onNavigateTab && onNavigateTab('Settings')}
        rightSlot={
          alerts.length > 0 ? (
            <ScalePressable onPress={confirmClearAll} style={styles.headerClearBtn} scaleTo={0.92}>
              <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
              <Text style={styles.headerClearText}>Xóa tất cả</Text>
            </ScalePressable>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.summaryGrid, isWide && styles.summaryGridWide]}>
            {summaryItems.map((item, idx) => (
              <View key={idx} style={[styles.summaryCard, isWide ? styles.summaryCardWide : styles.summaryCardMobile]}>
                <View style={[styles.summaryIconBox, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={18} color={item.color} />
                </View>
                <View>
                  <Text style={[styles.summaryValue, { color: item.color }]}>{item.value}</Text>
                  <Text style={styles.summaryLabel}>{item.label}</Text>
                </View>
              </View>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
            <ScalePressable
              style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
              onPress={() => setFilter('all')}
              scaleTo={0.95}
            >
              <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
                Tất cả ({alerts.length})
              </Text>
            </ScalePressable>

            <ScalePressable
              style={[styles.filterChip, filter === 'danger' && styles.filterChipDanger]}
              onPress={() => setFilter('danger')}
              scaleTo={0.95}
            >
              <View style={[styles.filterDot, { backgroundColor: COLORS.danger }]} />
              <Text style={[styles.filterText, filter === 'danger' && styles.filterTextDanger]}>
                Báo động ({dangerCount})
              </Text>
            </ScalePressable>

            <ScalePressable
              style={[styles.filterChip, filter === 'warning' && styles.filterChipWarning]}
              onPress={() => setFilter('warning')}
              scaleTo={0.95}
            >
              <View style={[styles.filterDot, { backgroundColor: COLORS.warning }]} />
              <Text style={[styles.filterText, filter === 'warning' && styles.filterTextWarning]}>
                Cảnh báo ({warningCount})
              </Text>
            </ScalePressable>

            <ScalePressable
              style={[styles.filterChip, filter === 'info' && styles.filterChipInfo]}
              onPress={() => setFilter('info')}
              scaleTo={0.95}
            >
              <View style={[styles.filterDot, { backgroundColor: COLORS.primary }]} />
              <Text style={[styles.filterText, filter === 'info' && styles.filterTextInfo]}>
                Hoạt động ({infoCount})
              </Text>
            </ScalePressable>
          </ScrollView>

          <View style={styles.demoCard}>
            <View style={styles.demoHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="flask-outline" size={15} color={COLORS.primary} />
                <Text style={styles.demoTitle}>Kiểm thử cảnh báo nhanh</Text>
              </View>
              {gateAlertsCount > 2 && (
                <ScalePressable onPress={clearGateLogsOnly} style={styles.clearGateBtn}>
                  <Text style={styles.clearGateText}>Dọn cổng ({gateAlertsCount})</Text>
                </ScalePressable>
              )}
            </View>

            <View style={[styles.demoGrid, isWide && styles.demoGridWide]}>
              <ScalePressable
                containerStyle={isWide ? styles.demoFlexWide : styles.demoFlexMobile}
                style={styles.demoBtn}
                onPress={() => triggerSimulationEvent('fire_alert')}
                scaleTo={0.95}
              >
                <View style={[styles.demoBtnIcon, { backgroundColor: '#FFEDD5' }]}>
                  <Ionicons name="flame" size={15} color={COLORS.flame} />
                </View>
                <Text style={styles.demoBtnText}>Báo cháy</Text>
              </ScalePressable>

              <ScalePressable
                containerStyle={isWide ? styles.demoFlexWide : styles.demoFlexMobile}
                style={styles.demoBtn}
                onPress={() => triggerSimulationEvent('loud_sound')}
                scaleTo={0.95}
              >
                <View style={[styles.demoBtnIcon, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="volume-high" size={15} color={COLORS.warning} />
                </View>
                <Text style={styles.demoBtnText}>Tiếng ồn 95dB</Text>
              </ScalePressable>

              <ScalePressable
                containerStyle={isWide ? styles.demoFlexWide : styles.demoFlexMobile}
                style={styles.demoBtn}
                onPress={() => triggerSimulationEvent('high_temp')}
                scaleTo={0.95}
              >
                <View style={[styles.demoBtnIcon, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="thermometer" size={15} color={COLORS.danger} />
                </View>
                <Text style={styles.demoBtnText}>Quá nhiệt 41.5°</Text>
              </ScalePressable>

              <ScalePressable
                containerStyle={isWide ? styles.demoFlexWide : styles.demoFlexMobile}
                style={styles.demoBtn}
                onPress={() => triggerSimulationEvent('invalid_rfid')}
                scaleTo={0.95}
              >
                <View style={[styles.demoBtnIcon, { backgroundColor: '#F3E8FF' }]}>
                  <Ionicons name="card" size={15} color={COLORS.gate} />
                </View>
                <Text style={styles.demoBtnText}>Thẻ RFID lạ</Text>
              </ScalePressable>
            </View>
          </View>

          {filteredAlerts.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="shield-checkmark" size={34} color={COLORS.success} />
              </View>
              <Text style={styles.emptyTitle}>Hệ thống an toàn</Text>
              <Text style={styles.emptyDesc}>
                {filter === 'all'
                  ? 'Chưa có thông báo hoặc cảnh báo nào.'
                  : 'Không có thông báo nào trong mục này.'}
              </Text>
            </View>
          ) : (
            <View style={styles.alertsList}>
              {filteredAlerts.map(alert => {
                const isDanger = alert.type === 'danger';
                const isWarning = alert.type === 'warning';

                return (
                  <View
                    key={alert.id}
                    style={[
                      styles.alertCard,
                      isDanger && styles.alertCardDanger,
                      isWarning && styles.alertCardWarning,
                      !isDanger && !isWarning && styles.alertCardInfo,
                    ]}
                  >
                    <View
                      style={[
                        styles.alertIconCircle,
                        isDanger
                          ? { backgroundColor: '#FEE2E2' }
                          : isWarning
                          ? { backgroundColor: '#FEF3C7' }
                          : { backgroundColor: '#E0F2FE' },
                      ]}
                    >
                      <Ionicons
                        name={isDanger ? 'alert-circle' : isWarning ? 'warning' : 'information-circle'}
                        size={19}
                        color={isDanger ? COLORS.danger : isWarning ? COLORS.warning : COLORS.primary}
                      />
                    </View>

                    <View style={styles.alertContent}>
                      <View style={styles.alertMetaRow}>
                        <View
                          style={[
                            styles.badgePill,
                            isDanger
                              ? styles.badgeDanger
                              : isWarning
                              ? styles.badgeWarning
                              : styles.badgeInfo,
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgePillText,
                              isDanger
                                ? styles.badgeDangerText
                                : isWarning
                                ? styles.badgeWarningText
                                : styles.badgeInfoText,
                            ]}
                          >
                            {isDanger ? 'BÁO ĐỘNG' : isWarning ? 'CẢNH BÁO' : 'HOẠT ĐỘNG'}
                          </Text>
                        </View>
                        <Text style={styles.alertTime}>{alert.time}</Text>
                      </View>

                      <Text style={styles.alertTitle} numberOfLines={2}>
                        {alert.title}
                      </Text>
                      {alert.message ? <Text style={styles.alertMessage}>{alert.message}</Text> : null}
                    </View>

                    <ScalePressable
                      onPress={() => dismissAlert(alert.id)}
                      style={styles.dismissBtn}
                      scaleTo={0.85}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close" size={15} color={COLORS.textMuted} />
                    </ScalePressable>
                  </View>
                );
              })}
            </View>
          )}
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
  headerClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: SIZES.radiusFull,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  headerClearText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.danger,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  summaryGridWide: {
    flexWrap: 'nowrap',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  summaryCardMobile: {
    width: '48.5%',
  },
  summaryCardWide: {
    flex: 1,
  },
  summaryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryValue: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  filterScroll: {
    marginBottom: 14,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  filterChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  filterChipDanger: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  filterChipWarning: {
    borderColor: '#FCD34D',
    backgroundColor: '#FFFBEB',
  },
  filterChipInfo: {
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  filterText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  filterTextActive: {
    color: COLORS.white,
  },
  filterTextDanger: {
    color: COLORS.danger,
  },
  filterTextWarning: {
    color: COLORS.warning,
  },
  filterTextInfo: {
    color: COLORS.primary,
  },
  demoCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  demoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  demoTitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '800',
  },
  clearGateBtn: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.primaryMuted,
  },
  clearGateText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoGridWide: {
    flexWrap: 'nowrap',
  },
  demoFlexMobile: {
    width: '48.5%',
  },
  demoFlexWide: {
    flex: 1,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoBtnIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    backgroundColor: '#F0FDF4',
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#166534',
    textAlign: 'center',
    marginTop: 4,
  },
  alertsList: {
    gap: 10,
  },
  alertCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'flex-start',
    gap: 11,
    ...SHADOWS.small,
  },
  alertCardDanger: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  alertCardWarning: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
  },
  alertCardInfo: {
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBg,
  },
  alertIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertContent: {
    flex: 1,
  },
  alertMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  badgeDanger: {
    backgroundColor: '#FEE2E2',
  },
  badgeDangerText: {
    color: COLORS.danger,
  },
  badgeWarning: {
    backgroundColor: '#FEF3C7',
  },
  badgeWarningText: {
    color: '#B45309',
  },
  badgeInfo: {
    backgroundColor: '#E0F2FE',
  },
  badgeInfoText: {
    color: COLORS.primary,
  },
  badgePillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  alertTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  alertTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  alertMessage: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  dismissBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(241, 245, 249, 0.9)',
  },
});
