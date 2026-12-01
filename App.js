import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { IoTProvider, useIoT } from './src/context/IoTContext';
import { COLORS, SIZES, SHADOWS } from './src/constants/theme';
import ScalePressable from './src/components/ScalePressable';

import DashboardScreen from './src/screens/DashboardScreen';
import GateScreen from './src/screens/GateScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import SettingsScreen from './src/screens/SettingsScreen';

function MainApp() {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState('Dashboard');
  // Giữ các màn hình đã mở trong bộ nhớ để chuyển tab tức thì 0ms
  const [mountedTabs, setMountedTabs] = useState({ Dashboard: true });

  const {
    alerts,
    gateState,
    isLightOn,
    isHardwareConnected,
    connectionSource,
    lastSyncLatencyMs,
  } = useIoT();

  // Trên màn hình rộng (Desktop/Laptop/Tablet ngang): dùng bố cục Full-Screen có Sidebar trái
  // Trên điện thoại hoặc cửa sổ hẹp: dùng bố cục Mobile App + Bottom Tab Bar
  const isWideLayout = Platform.OS === 'web' && width >= 820;

  // Tiêm CSS Web giúp tràn full màn hình và khử delay 300ms khi chạm
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'smart-home-full-web-polish';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      html, body, #root {
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        background-color: ${COLORS.background};
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      * {
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        box-sizing: border-box;
      }
      ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.45);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
    `;
  }, []);

  const handleSelectTab = useCallback((tabKey) => {
    setMountedTabs(prev => (prev[tabKey] ? prev : { ...prev, [tabKey]: true }));
    setActiveTab(tabKey);
  }, []);

  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  const tabs = [
    { key: 'Dashboard', label: 'Trang chủ', icon: 'home-outline', activeIcon: 'home' },
    {
      key: 'Gate',
      label: 'Cổng vào',
      icon: 'lock-closed-outline',
      activeIcon: 'lock-closed',
      badge: gateState.isOpen ? 'Mở' : null,
      badgeColor: COLORS.warning,
    },
    { key: 'History', label: 'Thống kê', icon: 'bar-chart-outline', activeIcon: 'bar-chart' },
    {
      key: 'Alerts',
      label: 'Thông báo',
      icon: 'notifications-outline',
      activeIcon: 'notifications',
      badge: unreadAlerts > 0 ? (unreadAlerts > 9 ? '9+' : String(unreadAlerts)) : null,
      badgeColor: COLORS.danger,
    },
    { key: 'Settings', label: 'Cài đặt', icon: 'settings-outline', activeIcon: 'settings' },
  ];

  const statusText = isHardwareConnected
    ? lastSyncLatencyMs && connectionSource === 'Wi-Fi LAN'
      ? `LAN ${lastSyncLatencyMs}ms`
      : connectionSource || 'Cloud Live'
    : 'Chờ ESP32';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor={COLORS.background} />

      <View style={[styles.rootLayout, isWideLayout && styles.rootLayoutWide]}>
        {/* SIDEBAR TRÁI KHI XEM TRÊN MÀN HÌNH RỘNG (FULL MÀN HÌNH DESKTOP / TABLET) */}
        {isWideLayout && (
          <View style={styles.sidebar}>
            {/* Thương hiệu */}
            <View style={styles.sidebarBrand}>
              <View style={styles.brandLogoBox}>
                <Ionicons name="home" size={20} color={COLORS.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>Smart Home</Text>
                <Text style={styles.brandSub}>NHÓM 3 • ESP32 IOT</Text>
              </View>
            </View>

            {/* Thẻ trạng thái kết nối trực tiếp */}
            <View
              style={[
                styles.sidebarConnCard,
                isHardwareConnected ? styles.sidebarConnOn : styles.sidebarConnOff,
              ]}
            >
              <View
                style={[
                  styles.connPulseDot,
                  { backgroundColor: isHardwareConnected ? COLORS.success : COLORS.danger },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.connTitle}>{statusText}</Text>
                <Text style={styles.connSub}>
                  {isHardwareConnected ? 'Đang đồng bộ thời gian thực' : 'Đang dò tín hiệu phần cứng'}
                </Text>
              </View>
            </View>

            {/* Danh sách 5 mục điều hướng */}
            <Text style={styles.sidebarSectionLabel}>ĐIỀU HƯỚNG</Text>
            <View style={styles.sidebarNavList}>
              {tabs.map(tab => {
                const isActive = activeTab === tab.key;
                return (
                  <ScalePressable
                    key={tab.key}
                    style={[styles.sidebarNavItem, isActive && styles.sidebarNavItemActive]}
                    onPress={() => handleSelectTab(tab.key)}
                    scaleTo={0.97}
                  >
                    <View style={[styles.sidebarIconBox, isActive && styles.sidebarIconBoxActive]}>
                      <Ionicons
                        name={isActive ? tab.activeIcon : tab.icon}
                        size={19}
                        color={isActive ? COLORS.white : COLORS.textSecondary}
                      />
                    </View>
                    <Text
                      style={[
                        styles.sidebarNavLabel,
                        isActive && styles.sidebarNavLabelActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                    {tab.badge && (
                      <View
                        style={[
                          styles.sidebarBadge,
                          { backgroundColor: tab.badgeColor || COLORS.danger },
                        ]}
                      >
                        <Text style={styles.sidebarBadgeText}>{tab.badge}</Text>
                      </View>
                    )}
                  </ScalePressable>
                );
              })}
            </View>

            {/* Tóm tắt trạng thái thiết bị ở chân Sidebar */}
            <View style={styles.sidebarFooterCard}>
              <Text style={styles.footerHeading}>Trạng thái nhanh</Text>
              <View style={styles.footerStatusLine}>
                <Ionicons
                  name={gateState.isOpen ? 'lock-open' : 'lock-closed'}
                  size={14}
                  color={gateState.isOpen ? COLORS.warning : COLORS.success}
                />
                <Text style={styles.footerStatusText}>
                  Cổng: {gateState.isOpen ? 'Đang mở (90°)' : 'Đã khóa (0°)'}
                </Text>
              </View>
              <View style={styles.footerStatusLine}>
                <Ionicons
                  name={isLightOn ? 'bulb' : 'bulb-outline'}
                  size={14}
                  color={isLightOn ? '#CA8A04' : COLORS.textMuted}
                />
                <Text style={styles.footerStatusText}>
                  Đèn D2: {isLightOn ? 'Đang bật' : 'Đang tắt'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* VÙNG NỘI DUNG CHÍNH TRÀN MÀN HÌNH */}
        <View style={styles.mainStage}>
          <View style={styles.contentArea}>
            {mountedTabs.Dashboard && (
              <View
                style={[styles.tabPage, activeTab === 'Dashboard' ? styles.tabPageVisible : styles.tabPageHidden]}
                pointerEvents={activeTab === 'Dashboard' ? 'auto' : 'none'}
              >
                <DashboardScreen onNavigateTab={handleSelectTab} />
              </View>
            )}
            {mountedTabs.Gate && (
              <View
                style={[styles.tabPage, activeTab === 'Gate' ? styles.tabPageVisible : styles.tabPageHidden]}
                pointerEvents={activeTab === 'Gate' ? 'auto' : 'none'}
              >
                <GateScreen onNavigateTab={handleSelectTab} />
              </View>
            )}
            {mountedTabs.History && (
              <View
                style={[styles.tabPage, activeTab === 'History' ? styles.tabPageVisible : styles.tabPageHidden]}
                pointerEvents={activeTab === 'History' ? 'auto' : 'none'}
              >
                <HistoryScreen onNavigateTab={handleSelectTab} />
              </View>
            )}
            {mountedTabs.Alerts && (
              <View
                style={[styles.tabPage, activeTab === 'Alerts' ? styles.tabPageVisible : styles.tabPageHidden]}
                pointerEvents={activeTab === 'Alerts' ? 'auto' : 'none'}
              >
                <AlertsScreen onNavigateTab={handleSelectTab} />
              </View>
            )}
            {mountedTabs.Settings && (
              <View
                style={[styles.tabPage, activeTab === 'Settings' ? styles.tabPageVisible : styles.tabPageHidden]}
                pointerEvents={activeTab === 'Settings' ? 'auto' : 'none'}
              >
                <SettingsScreen onNavigateTab={handleSelectTab} />
              </View>
            )}
          </View>

          {/* THANH ĐIỀU HƯỚNG ĐÁY KHI DÙNG TRÊN ĐIỆN THOẠI / MÀN HÌNH NHỎ */}
          {!isWideLayout && (
            <View style={styles.tabBarContainer}>
              <View style={styles.tabBarInner}>
                {tabs.map(tab => {
                  const isActive = activeTab === tab.key;
                  return (
                    <ScalePressable
                      key={tab.key}
                      containerStyle={styles.tabPressable}
                      style={styles.tabItem}
                      onPress={() => handleSelectTab(tab.key)}
                      scaleTo={0.92}
                    >
                      <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                        <Ionicons
                          name={isActive ? tab.activeIcon : tab.icon}
                          size={21}
                          color={isActive ? COLORS.primary : COLORS.textMuted}
                        />
                        {tab.badge && (
                          <View style={[styles.tabBadge, { backgroundColor: tab.badgeColor || COLORS.danger }]}>
                            <Text style={styles.tabBadgeText}>{tab.badge}</Text>
                          </View>
                        )}
                      </View>

                      <Text
                        style={[
                          styles.tabLabel,
                          isActive ? styles.tabLabelActive : styles.tabLabelInactive,
                        ]}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <IoTProvider>
      <MainApp />
    </IoTProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 28) : 0,
  },
  rootLayout: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  rootLayoutWide: {
    flexDirection: 'row',
  },
  // Sidebar bên trái cho Web Desktop / Tablet ngang
  sidebar: {
    width: 248,
    backgroundColor: COLORS.cardBg,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 20,
    justifyContent: 'flex-start',
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  brandLogoBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.small,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 1,
  },
  sidebarConnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: SIZES.radiusMd,
    borderWidth: 1,
    marginBottom: 20,
  },
  sidebarConnOn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  sidebarConnOff: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  connPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  connTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  connSub: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  sidebarSectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  sidebarNavList: {
    gap: 6,
    flex: 1,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: SIZES.radiusMd,
  },
  sidebarNavItemActive: {
    backgroundColor: COLORS.primaryMuted,
  },
  sidebarIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarIconBoxActive: {
    backgroundColor: COLORS.primary,
  },
  sidebarNavLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  sidebarNavLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
  sidebarBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: SIZES.radiusFull,
    minWidth: 22,
    alignItems: 'center',
  },
  sidebarBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },
  sidebarFooterCard: {
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  footerHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  footerStatusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  footerStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  mainStage: {
    flex: 1,
    height: '100%',
    backgroundColor: COLORS.background,
  },
  contentArea: {
    flex: 1,
    position: 'relative',
  },
  tabPage: {
    ...StyleSheet.absoluteFillObject,
  },
  tabPageVisible: {
    opacity: 1,
    zIndex: 1,
    display: 'flex',
  },
  tabPageHidden: {
    opacity: 0,
    zIndex: 0,
    display: 'none',
  },
  // Bottom Tab Bar cho màn hình Mobile
  tabBarContainer: {
    width: '100%',
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 22 : 10,
    ...SHADOWS.medium,
  },
  tabBarInner: {
    width: '100%',
    flexDirection: 'row',
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  tabPressable: {
    flex: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconPill: {
    position: 'relative',
    width: 46,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: COLORS.primaryMuted,
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 2,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  tabLabelInactive: {
    color: COLORS.textMuted,
  },
  tabBadge: {
    position: 'absolute',
    top: -2,
    right: 2,
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
  tabBadgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
});
