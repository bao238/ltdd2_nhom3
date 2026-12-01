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

  const { alerts, clearAlerts, dismissAlert } = useIoT();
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

  return (
    <View style={styles.container}>
      <Header
        title="Thông Báo"
        subtitle={dangerCount > 0 ? `${dangerCount} cảnh báo khẩn cấp` : 'Hệ thống đang an toàn'}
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
          {/* Thanh lọc gọn gàng */}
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

          {filteredAlerts.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="shield-checkmark" size={32} color={COLORS.success} />
              </View>
              <Text style={styles.emptyTitle}>Không có thông báo</Text>
              <Text style={styles.emptyDesc}>Mọi thiết bị đang hoạt động ổn định.</Text>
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
                        <Text
                          style={[
                            styles.badgeText,
                            { color: isDanger ? COLORS.danger : isWarning ? '#B45309' : COLORS.primary },
                          ]}
                        >
                          {isDanger ? 'BÁO ĐỘNG' : isWarning ? 'CẢNH BÁO' : 'HOẠT ĐỘNG'}
                        </Text>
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
    paddingTop: 12,
    paddingBottom: 28,
  },
  contentWide: {
    paddingHorizontal: 28,
    paddingTop: 14,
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
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 20,
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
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
    gap: 8,
    marginBottom: 2,
  },
  badgeText: {
    fontSize: 10,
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
    backgroundColor: COLORS.cardSubtle,
  },
});
