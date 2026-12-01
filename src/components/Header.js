import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

/**
 * Header tràn đều toàn màn hình trên Web & Mobile.
 */
function Header({ title, subtitle, onOpenAlerts, onOpenSettings, rightSlot }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const { isHardwareConnected, connectionSource, lastSyncLatencyMs, alerts } = useIoT();
  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  const badgeLabel = isHardwareConnected
    ? lastSyncLatencyMs && connectionSource === 'Wi-Fi LAN'
      ? `LAN ${lastSyncLatencyMs}ms`
      : connectionSource || 'Cloud Live'
    : 'Chờ thiết bị';

  return (
    <View style={styles.container}>
      <View style={[styles.innerContainer, isWide && styles.innerContainerWide]}>
        <View style={styles.titleColumn}>
          <View style={styles.brandRow}>
            <View style={styles.brandDot} />
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle || 'NHÀ THÔNG MINH • NHÓM 3'}
            </Text>
          </View>
          <Text style={[styles.title, isWide && styles.titleWide]} numberOfLines={1}>
            {title || 'Trang Chủ'}
          </Text>
        </View>

        <View style={styles.actionsCluster}>
          {rightSlot}

          <View
            style={[
              styles.connectionBadge,
              isHardwareConnected ? styles.badgeConnected : styles.badgeDisconnected,
            ]}
          >
            <View
              style={[
                styles.connectionDot,
                { backgroundColor: isHardwareConnected ? COLORS.success : COLORS.danger },
              ]}
            />
            <Text
              style={[
                styles.connectionText,
                { color: isHardwareConnected ? '#065F46' : '#991B1B' },
              ]}
              numberOfLines={1}
            >
              {badgeLabel}
            </Text>
          </View>

          {onOpenAlerts && (
            <ScalePressable style={styles.circleButton} onPress={onOpenAlerts} scaleTo={0.9}>
              <Ionicons name="notifications-outline" size={18} color={COLORS.textPrimary} />
              {unreadAlerts > 0 && (
                <View style={styles.alertDotBadge}>
                  <Text style={styles.alertDotText}>
                    {unreadAlerts > 9 ? '9+' : unreadAlerts}
                  </Text>
                </View>
              )}
            </ScalePressable>
          )}

          {onOpenSettings && (
            <ScalePressable style={styles.circleButton} onPress={onOpenSettings} scaleTo={0.9}>
              <Ionicons name="settings-outline" size={17} color={COLORS.textPrimary} />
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
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  innerContainer: {
    width: '100%',
    maxWidth: SIZES.contentMaxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
  },
  innerContainerWide: {
    paddingHorizontal: 28,
    paddingTop: 16,
    paddingBottom: 16,
  },
  titleColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    marginRight: 6,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  titleWide: {
    fontSize: 24,
  },
  actionsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: SIZES.radiusFull,
    borderWidth: 1,
  },
  badgeConnected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  badgeDisconnected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  connectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  connectionText: {
    fontSize: 11,
    fontWeight: '800',
  },
  circleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
  },
  alertDotBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
  alertDotText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
});
