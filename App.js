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

const VALID_TABS = ['Dashboard', 'Gate', 'History', 'Alerts', 'Settings'];

// Đọc tab ban đầu từ URL hash trên Web để giữ nguyên trang khi F5
const getInitialTab = () => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'Dashboard';
  const hash = window.location.hash.replace('#', '').toLowerCase();
  const matched = VALID_TABS.find(t => t.toLowerCase() === hash);
  return matched || 'Dashboard';
};

function MainApp() {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [mountedTabs, setMountedTabs] = useState(() => ({ [getInitialTab()]: true }));

  const {
    alerts,
    gateState,
    isHardwareConnected,
    connectionSource,
    lastSyncLatencyMs,
  } = useIoT();

  const isWideLayout = Platform.OS === 'web' && width >= 820;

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
        width: 5px;
        height: 5px;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.38);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
    `;
  }, []);

  // Đồng bộ URL hash khi người dùng bấm Back/Forward trên trình duyệt
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleHashChange = () => {
      const nextTab = getInitialTab();
      setMountedTabs(prev => (prev[nextTab] ? prev : { ...prev, [nextTab]: true }));
      setActiveTab(nextTab);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleSelectTab = useCallback((tabKey) => {
    setMountedTabs(prev => (prev[tabKey] ? prev : { ...prev, [tabKey]: true }));
    setActiveTab(tabKey);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const targetHash = `#${tabKey.toLowerCase()}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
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
    : 'Chờ thiết bị';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor={COLORS.background} />

      <View style={[styles.rootLayout, isWideLayout && styles.rootLayoutWide]}>
        {/* Sidebar gọn gàng cho Desktop Web */}
        {isWideLayout && (
          <View style={styles.sidebar}>
            <View style={styles.sidebarBrand}>
              <View style={styles.brandLogoBox}>
                <Ionicons name="home" size={19} color={COLORS.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>Smart Home</Text>
                <Text style={styles.brandSub}>Nhóm 3 • IoT</Text>
              </View>
            </View>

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
                    <Ionicons
                      name={isActive ? tab.activeIcon : tab.icon}
                      size={19}
                      color={isActive ? COLORS.primary : COLORS.textSecondary}
                    />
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

            {/* Thẻ trạng thái kết nối duy nhất ở đáy Sidebar */}
            <View
              style={[
                styles.sidebarConnPill,
                isHardwareConnected ? styles.sidebarConnOn : styles.sidebarConnOff,
              ]}
            >
              <View
                style={[
                  styles.connPulseDot,
                  { backgroundColor: isHardwareConnected ? COLORS.success : COLORS.danger },
                ]}
              />
              <Text
                style={[
                  styles.connTitle,
                  { color: isHardwareConnected ? '#065F46' : '#991B1B' },
                ]}
                numberOfLines={1}
              >
                {statusText}
              </Text>
            </View>
          </View>
        )}

        {/* Vùng nội dung chính */}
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

          {/* Bottom Tab Bar cho Mobile */}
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
  sidebar: {
    width: 224,
    backgroundColor: COLORS.cardBg,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 20,
    justifyContent: 'space-between',
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
    marginBottom: 22,
  },
  brandLogoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.small,
  },
  brandTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  sidebarNavList: {
    gap: 4,
    flex: 1,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: SIZES.radiusMd,
  },
  sidebarNavItemActive: {
    backgroundColor: COLORS.primaryMuted,
  },
  sidebarNavLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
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
  sidebarConnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: SIZES.radiusMd,
    borderWidth: 1,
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
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  connTitle: {
    fontSize: 12,
    fontWeight: '800',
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
