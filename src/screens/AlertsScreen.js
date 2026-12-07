import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import ScalePressable from '../components/ScalePressable';

export default function AlertsScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const { alerts, clearAlerts, dismissAlert } = useIoT();
  const [filter, setFilter] = useState('all');

  const handleOpenSettings = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Settings');
  }, [onNavigateTab]);

  const dangerCount = alerts.filter(a => a.type === 'danger').length;
  const warningCount = alerts.filter(a => a.type === 'warning').length;
  const infoCount = alerts.filter(a => a.type === 'info').length;

  const filteredAlerts = alerts.filter(a => (filter === 'all' ? true : a.type === filter));

  const confirmClearAll = () => {
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined'
          ? window.confirm('Bạn có chắc muốn xóa toàn bộ thông báo không?')
          : true;
      if (ok) clearAlerts();
    } else {
      Alert.alert('Xóa thông báo', 'Bạn có chắc muốn xóa toàn bộ thông báo không?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa tất cả', style: 'destructive', onPress: clearAlerts },
      ]);
    }
  };

  const filters = [
    { key: 'all', label: `Tất cả (${alerts.length})` },
    { key: 'danger', label: `Khẩn cấp (${dangerCount})` },
    { key: 'warning', label: `Cảnh báo (${warningCount})` },
    { key: 'info', label: `Hoạt động (${infoCount})` },
  ];

  // Thông điệp trống phù hợp ngữ cảnh theo bộ lọc đang chọn
  const emptySubtitle =
    filter === 'all' || alerts.length === 0
      ? 'Hệ thống nhà thông minh đang vận hành ổn định.'
      : 'Không có thông báo nào thuộc nhóm lọc đang chọn.';

  return (
    <View style={styles.container}>
      <Header
        title="Thông báo"
        subtitle={dangerCount > 0 ? `${dangerCount} cảnh báo khẩn cấp` : 'Mọi thiết bị đang ổn định'}
        onOpenSettings={handleOpenSettings}
        rightSlot={
          alerts.length > 0 ? (
            <ScalePressable
              onPress={confirmClearAll}
              style={styles.clearAllBtn}
              scaleTo={0.95}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Xóa toàn bộ thông báo"
            >
              <Text style={styles.clearAllText}>Xóa hết</Text>
            </ScalePressable>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          {/* Thanh lọc tối giản với khoảng đệm phải chống cắt chip trên màn hình nhỏ */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
            contentContainerStyle={styles.filterRow}
            accessibilityRole="tablist"
          >
            {filters.map(item => {
              const isSelected = filter === item.key;
              return (
                <ScalePressable
                  key={item.key}
                  style={[styles.filterChip, isSelected && styles.filterChipActive]}
                  onPress={() => setFilter(item.key)}
                  scaleTo={0.96}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={item.label}
                >
                  <Text style={[styles.filterText, isSelected && styles.filterTextActive]}>
                    {item.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </ScrollView>

          {filteredAlerts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="checkmark-circle-outline" size={34} color={COLORS.success} />
              <Text style={styles.emptyTitle}>Không có thông báo</Text>
              <Text style={styles.emptySub}>{emptySubtitle}</Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {filteredAlerts.map((alert, idx) => {
                const isDanger = alert.type === 'danger';
                const isWarning = alert.type === 'warning';
                const isLast = idx === filteredAlerts.length - 1;
                const timeMeta = alert.date ? `${alert.time} • ${alert.date}` : alert.time;

                return (
                  <View
                    key={alert.id}
                    style={[styles.alertRow, isLast && { borderBottomWidth: 0 }]}
                  >
                    <View
                      style={[
                        styles.alertDot,
                        {
                          backgroundColor: isDanger
                            ? COLORS.danger
                            : isWarning
                            ? COLORS.warningLight
                            : COLORS.textMuted,
                        },
                      ]}
                    />

                    <View style={{ flex: 1 }}>
                      <View style={styles.alertTop}>
                        <Text style={styles.alertTitle} numberOfLines={2}>
                          {alert.title}
                        </Text>
                        <Text style={styles.alertTime}>{timeMeta}</Text>
                      </View>
                      {alert.message ? <Text style={styles.alertMessage}>{alert.message}</Text> : null}
                    </View>

                    <ScalePressable
                      onPress={() => dismissAlert(alert.id)}
                      style={styles.dismissBtn}
                      scaleTo={0.88}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa thông báo ${alert.title}`}
                    >
                      <Ionicons name="close" size={16} color={COLORS.textMuted} />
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
  clearAllBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.danger,
  },
  filterScroll: {
    marginBottom: 14,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 16,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.white,
  },
  emptyCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusXl,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 46,
    paddingHorizontal: 20,
    alignItems: 'center',
    ...SHADOWS.small,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  listCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  alertTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  alertTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  alertTime: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  alertMessage: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  dismissBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
