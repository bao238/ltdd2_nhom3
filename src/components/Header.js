import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

/**
 * Thanh tiêu đề tối giản, căn thẳng mép trái/phải pixel-perfect với nội dung thẻ bên dưới.
 * - Padding ngang đặt ở lớp container ngoài để vùng maxWidth trùng khớp 100% với pageInner.
 * - Đồng bộ trạng thái kết nối với Sidebar và cho phép bấm vào chip kết nối trên Mobile để mở Cài đặt.
 */
function Header({ title, subtitle, onOpenAlerts, onOpenSettings, rightSlot }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const { isHardwareConnected, connectionSource, lastSyncLatencyMs, alerts } = useIoT();
  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  // Đồng bộ nhãn trạng thái với thanh điều hướng bên trái trên Desktop
  const statusLabel = isHardwareConnected
    ? lastSyncLatencyMs && connectionSource === 'Wi-Fi LAN'
      ? `LAN • ${lastSyncLatencyMs}ms`
      : 'Trực tuyến'
    : connectionSource === 'Mô phỏng'
    ? 'Mô phỏng'
    : 'Chờ kết nối';

  const statusColor = isHardwareConnected
    ? COLORS.success
    : connectionSource === 'Mô phỏng'
    ? COLORS.warning
    : COLORS.textMuted;

  const statusChipContent = (
    <>
      <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
      <Text style={styles.statusText} numberOfLines={1}>
        {statusLabel}
      </Text>
    </>
  );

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

          {/* Chip trạng thái kết nối gọn gàng cho Mobile (Desktop hiển thị ở cuối Sidebar) */}
          {!isWide &&
            (onOpenSettings ? (
              <ScalePressable
                style={styles.statusChip}
                onPress={onOpenSettings}
                scaleTo={0.95}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel={`Trạng thái kết nối: ${statusLabel}. Nhấn để mở cài đặt`}
              >
                {statusChipContent}
              </ScalePressable>
            ) : (
              <View style={styles.statusChip}>{statusChipContent}</View>
            ))}

          {onOpenAlerts && (
            <ScalePressable
              style={styles.iconBtn}
              onPress={onOpenAlerts}
              scaleTo={0.92}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Mở thông báo"
            >
              <Ionicons name="notifications-outline" size={19} color={COLORS.textPrimary} />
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
  // Đặt paddingHorizontal ở vỏ ngoài để khớp chính xác 100% với ScrollView của các màn hình
  container: {
    width: '100%',
    backgroundColor: COLORS.background,
    paddingHorizontal: SIZES.lg,
  },
  containerWide: {
    paddingHorizontal: 32,
  },
  innerContainer: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 8,
    gap: 12,
  },
  innerContainerWide: {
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
    paddingVertical: 7,
    minHeight: 34,
    borderRadius: SIZES.radiusFull,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.danger,
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
});
