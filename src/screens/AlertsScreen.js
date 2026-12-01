import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function AlertsScreen() {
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

  return (
    <View style={styles.container}>
      <Header
        title="Thông Báo"
        subtitle="AN NINH & NHẬT KÝ"
        rightSlot={
          alerts.length > 0 ? (
            <ScalePressable onPress={confirmClearAll} style={styles.headerClearBtn} scaleTo={0.92}>
              <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
              <Text style={styles.headerClearText}>Xóa</Text>
            </ScalePressable>
          ) : null
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Tóm tắt nhanh dạng lưới 2x2 cân đối cho màn hình Mobile */}
        <View style={styles.summaryGrid}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: dangerCount > 0 ? '#FEF2F2' : '#ECFDF5' }]}>
                <Ionicons
                  name={dangerCount > 0 ? 'shield-outline' : 'shield-checkmark'}
                  size={18}
                  color={dangerCount > 0 ? COLORS.danger : COLORS.success}
                />
              </View>
              <View>
                <Text style={styles.summaryValue}>{dangerCount > 0 ? 'Nguy cấp' : 'An toàn'}</Text>
                <Text style={styles.summaryLabel}>Trạng thái nhà</Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: '#FEF2F2' }]}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              </View>
              <View>
                <Text style={[styles.summaryValue, { color: COLORS.danger }]}>{dangerCount}</Text>
                <Text style={styles.summaryLabel}>Báo động</Text>
              </View>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="warning" size={18} color={COLORS.warning} />
              </View>
              <View>
                <Text style={[styles.summaryValue, { color: COLORS.warning }]}>{warningCount}</Text>
                <Text style={styles.summaryLabel}>Cảnh báo</Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="information-circle" size={18} color={COLORS.primary} />
              </View>
              <View>
                <Text style={[styles.summaryValue, { color: COLORS.primary }]}>{infoCount}</Text>
                <Text style={styles.summaryLabel}>Hoạt động</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Thanh bộ lọc ngang */}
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

        {/* Khung thử nghiệm sự cố nhanh */}
        <View style={styles.demoCard}>
          <View style={styles.demoHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="flask-outline" size={14} color={COLORS.primary} />
              <Text style={styles.demoTitle}>Kiểm thử cảnh báo nhanh</Text>
            </View>
            {gateAlertsCount > 2 && (
              <ScalePressable onPress={clearGateLogsOnly} style={styles.clearGateBtn}>
                <Text style={styles.clearGateText}>Dọn cổng ({gateAlertsCount})</Text>
              </ScalePressable>
            )}
          </View>

          <View style={styles.demoRow}>
            <ScalePressable
              containerStyle={styles.demoFlex}
              style={styles.demoBtn}
              onPress={() => triggerSimulationEvent('fire_alert')}
              scaleTo={0.95}
            >
              <View style={[styles.demoBtnIcon, { backgroundColor: '#FFEDD5' }]}>
                <Ionicons name="flame" size={14} color={COLORS.flame} />
              </View>
              <Text style={styles.demoBtnText}>Báo cháy</Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.demoFlex}
              style={styles.demoBtn}
              onPress={() => triggerSimulationEvent('loud_sound')}
              scaleTo={0.95}
            >
              <View style={[styles.demoBtnIcon, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="volume-high" size={14} color={COLORS.warning} />
              </View>
              <Text style={styles.demoBtnText}>Tiếng ồn 95dB</Text>
            </ScalePressable>
          </View>

          <View style={[styles.demoRow, { marginTop: 6 }]}>
            <ScalePressable
              containerStyle={styles.demoFlex}
              style={styles.demoBtn}
              onPress={() => triggerSimulationEvent('high_temp')}
              scaleTo={0.95}
            >
              <View style={[styles.demoBtnIcon, { backgroundColor: '#FEE2E2' }]}>
                <Ionicons name="thermometer" size={14} color={COLORS.danger} />
              </View>
              <Text style={styles.demoBtnText}>Quá nhiệt 41.5°</Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={styles.demoFlex}
              style={styles.demoBtn}
              onPress={() => triggerSimulationEvent('invalid_rfid')}
              scaleTo={0.95}
            >
              <View style={[styles.demoBtnIcon, { backgroundColor: '#F3E8FF' }]}>
                <Ionicons name="card" size={14} color={COLORS.gate} />
              </View>
              <Text style={styles.demoBtnText}>Thẻ RFID lạ</Text>
            </ScalePressable>
          </View>
        </View>

        {/* Danh sách thông báo */}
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
    paddingTop: 12,
    paddingBottom: 24,
  },
  headerClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: SIZES.radiusFull,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  headerClearText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.danger,
  },
  summaryGrid: {
    gap: 8,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  summaryIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryLabel: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  filterScroll: {
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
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
    fontSize: 11.5,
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
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  demoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  demoTitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '800',
  },
  clearGateBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.primaryMuted,
  },
  clearGateText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 6,
  },
  demoFlex: {
    flex: 1,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 9,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoBtnIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 38,
    backgroundColor: '#F0FDF4',
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 12,
    color: '#166534',
    textAlign: 'center',
    marginTop: 4,
  },
  alertsList: {
    gap: 9,
  },
  alertCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'flex-start',
    gap: 10,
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
    width: 34,
    height: 34,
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
    gap: 7,
    marginBottom: 3,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  badgeDanger: {
    backgroundColor: '#FEE2E2',
  },
  badgeDangerText: {
    color: COLORS.danger,
    fontSize: 9,
    fontWeight: '800',
  },
  badgeWarning: {
    backgroundColor: '#FEF3C7',
  },
  badgeWarningText: {
    color: '#B45309',
    fontSize: 9,
    fontWeight: '800',
  },
  badgeInfo: {
    backgroundColor: '#E0F2FE',
  },
  badgeInfoText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: '800',
  },
  badgePillText: {
    fontSize: 9,
    fontWeight: '800',
  },
  alertTime: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  alertMessage: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  dismissBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(241, 245, 249, 0.9)',
  },
});
