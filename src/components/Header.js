import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

/**
 * Thanh tiêu đề tối giản: không gian thoáng, thông tin gọn, không lặp nút giữa Mobile & Desktop.
 */
function Header({ title, subtitle, onOpenAlerts, rightSlot }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 860;

  const { isHardwareConnected, connectionSource, lastSyncLatencyMs, alerts } = useIoT();
  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  const statusLabel = isHardwareConnected
    ? lastSyncLatencyMs && connectionSource === 'Wi-Fi LAN'
      ? `LAN ${lastSyncLatencyMs}ms`
      : 'Trực tuyến'
    : connectionSource === 'Mô phỏng'
    ? 'Mô phỏng'
    : 'Ngoại tuyến';

  const statusColor = isHardwareConnected
    ? COLORS.success
    : connectionSource === 'Mô phỏng'
    ? COLORS.warning
    : COLORS.textMuted;

  return (
    <View style={[styles.container, isWide && styles.containerWide]}>
      <View style={[styles.innerContainer, isWide && styles.innerContainerWide]}>
        <View style={styles.titleBlock}>
          <Text style={[styles.title, isWide && styles.titleWide]} numberOfLines={1}>
            {title || 'Nhà của tôi'}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.actionsRow}>
          {rightSlot}

          {/* Chấm trạng thái kết nối gọn gàng cho Mobile (Desktop hiển thị ở Sidebar) */}
          {!isWide && (
            <View style={styles.statusChip}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusText} numberOfLines={1}>
                {statusLabel}
              </Text>
            </View>
          )}

          {onOpenAlerts && (
            <ScalePressable
              style={styles.iconBtn}
              onPress={onOpenAlerts}
              scaleTo={0.92}
              accessibilityLabel="Mở thông báo"
            >
              <Ionicons name="notifications-outline" size={18} color={COLORS.textPrimary} />
              {unreadAlerts > 0 && <View style={styles.unreadDot} />}
            </ScalePressable>
          )}
        </View>
      </View>
    </View>
  );
}

export default React.memo(Header);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: COLORS.background,
  },
  containerWide: {
    backgroundColor: COLORS.background,
  },
  innerContainer: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 12,
  },
  innerContainerWide: {
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 10,
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.6,
  },
  titleWide: {
    fontSize: 28,
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: SIZES.radiusFull,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.danger,
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
});
