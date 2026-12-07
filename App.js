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
import { COLORS, SIZES } from './src/constants/theme';
import ScalePressable from './src/components/ScalePressable';

import DashboardScreen from './src/screens/DashboardScreen';
import GateScreen from './src/screens/GateScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const VALID_TABS = ['Dashboard', 'Gate', 'History', 'Alerts', 'Settings'];

// Đọc tab ban đầu từ URL hash trên Web để giữ nguyên màn hình khi tải lại hoặc điều hướng Back/Forward
const getInitialTab = () => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'Dashboard';
  const hash = window.location.hash.replace('#', '').toLowerCase();
  const matched = VALID_TABS.find(t => t.toLowerCase() === hash);
  return matched || 'Dashboard';
};

function MainApp() {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState(getInitialTab);

  const {
    alerts,
    gateState,
    isHardwareConnected,
    connectionSource,
    lastSyncLatencyMs,
  } = useIoT();

  // Kích hoạt bố cục thanh bên cho cả Desktop Web và Tablet có chiều rộng >= 860px
  const isWideLayout = width >= 860;

  // Tối ưu kiểu chữ hệ thống, cuộn trang, focus bàn phím và hiệu ứng chuyển mượt trên Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'smart-home-minimal-web-polish';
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
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", Roboto, sans-serif;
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
      [tabindex="0"], button, [role="button"], [role="switch"], [role="tab"] {
        transition: background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease;
      }
      [tabindex="0"]:focus-visible,
      button:focus-visible,
      input:focus-visible,
      textarea:focus-visible,
      [role="button"]:focus-visible,
      [role="switch"]:focus-visible,
      [role="tab"]:focus-visible {
        outline: 2px solid ${COLORS.borderFocus};
        outline-offset: 2px;
      }
      ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(17, 24, 39, 0.14);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
    `;
  }, []);

  // Đồng bộ URL hash khi bấm nút Back/Forward trên trình duyệt
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleLocationSync = () => {
      setActiveTab(getInitialTab());
    };
    window.addEventListener('hashchange', handleLocationSync);
    window.addEventListener('popstate', handleLocationSync);
    return () => {
      window.removeEventListener('hashchange', handleLocationSync);
      window.removeEventListener('popstate', handleLocationSync);
    };
  }, []);

  // Ghi nhận lịch sử trình duyệt bằng pushState để nút Back/Forward chuyển qua lại các tab
  const handleSelectTab = useCallback((tabKey) => {
    setActiveTab(tabKey);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const targetHash = `#${tabKey.toLowerCase()}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    }
  }, []);

  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  const tabs = [
    { key: 'Dashboard', label: 'Nhà', icon: 'home-outline', activeIcon: 'home' },
    {
      key: 'Gate',
      label: 'Cổng',
      icon: 'lock-closed-outline',
      activeIcon: 'lock-closed',
      dotColor: gateState.isOpen ? COLORS.warning : null,
    },
    { key: 'History', label: 'Thống kê', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
    {
      key: 'Alerts',
      label: 'Thông báo',
      icon: 'notifications-outline',
      activeIcon: 'notifications',
      badge: unreadAlerts > 0 ? (unreadAlerts > 9 ? '9+' : String(unreadAlerts)) : null,
    },
    { key: 'Settings', label: 'Cài đặt', icon: 'options-outline', activeIcon: 'options' },
  ];

  // Thống nhất nhãn trạng thái kết nối giữa Sidebar và Mobile Header
  const statusText = isHardwareConnected
    ? lastSyncLatencyMs && connectionSource === 'Wi-Fi LAN'
      ? `LAN • ${lastSyncLatencyMs}ms`
      : 'Trực tuyến'
    : connectionSource === 'Mô phỏng'
    ? 'Mô phỏng'
    : 'Chờ kết nối';

  const statusDotColor = isHardwareConnected
    ? COLORS.success
    : connectionSource === 'Mô phỏng'
    ? COLORS.warning
    : COLORS.textMuted;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor={COLORS.background} />

      <View style={[styles.rootLayout, isWideLayout && styles.rootLayoutWide]}>
        {/* Thanh điều hướng bên trái tối giản dành cho Desktop & Tablet */}
        {isWideLayout && (
          <View style={styles.sidebar}>
            <View>
              <View style={styles.brandRow}>
                <View style={styles.brandMark}>
                  <Ionicons name="home" size={17} color={COLORS.white} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.brandTitle}>Smart Home</Text>
                  <Text style={styles.brandSub}>Nhà thông minh</Text>
                </View>
              </View>

              <View style={styles.navList} accessibilityRole="tablist">
                {tabs.map(tab => {
                  const isActive = activeTab === tab.key;
                  return (
                    <ScalePressable
                      key={tab.key}
                      style={[styles.navItem, isActive && styles.navItemActive]}
                      onPress={() => handleSelectTab(tab.key)}
                      scaleTo={0.98}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={tab.label}
                    >
                      <Ionicons
                        name={isActive ? tab.activeIcon : tab.icon}
                        size={18}
                        color={isActive ? COLORS.textPrimary : COLORS.textSecondary}
                      />
                      <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                        {tab.label}
                      </Text>

                      {tab.badge ? (
                        <View style={styles.navBadge}>
                          <Text style={styles.navBadgeText}>{tab.badge}</Text>
                        </View>
                      ) : tab.dotColor ? (
                        <View style={[styles.navDot, { backgroundColor: tab.dotColor }]} />
                      ) : null}
                    </ScalePressable>
                  );
                })}
              </View>
            </View>

            {/* Chỉ báo kết nối tối giản có thể chạm nhanh để mở Cài đặt mạng */}
            <ScalePressable
              style={styles.sidebarFooter}
              onPress={() => handleSelectTab('Settings')}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={`Trạng thái kết nối: ${statusText}. Nhấn để mở cài đặt`}
            >
              <View style={[styles.connDot, { backgroundColor: statusDotColor }]} />
              <Text style={styles.connText} numberOfLines={1}>
                {statusText}
              </Text>
              <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
            </ScalePressable>
          </View>
        )}

        {/* Vùng hiển thị nội dung chính */}
        <View style={styles.mainStage}>
          <View style={styles.contentArea}>
            {activeTab === 'Dashboard' && <DashboardScreen onNavigateTab={handleSelectTab} />}
            {activeTab === 'Gate' && <GateScreen onNavigateTab={handleSelectTab} />}
            {activeTab === 'History' && <HistoryScreen onNavigateTab={handleSelectTab} />}
            {activeTab === 'Alerts' && <AlertsScreen onNavigateTab={handleSelectTab} />}
            {activeTab === 'Settings' && <SettingsScreen onNavigateTab={handleSelectTab} />}
          </View>

          {/* Thanh Tab dưới đáy tối giản cho Mobile */}
          {!isWideLayout && (
            <View style={styles.tabBar} accessibilityRole="tablist">
              <View style={styles.tabBarInner}>
                {tabs.map(tab => {
                  const isActive = activeTab === tab.key;
                  return (
                    <ScalePressable
                      key={tab.key}
                      containerStyle={styles.tabPressable}
                      style={styles.tabItem}
                      onPress={() => handleSelectTab(tab.key)}
                      scaleTo={0.93}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={tab.label}
                    >
                      <View style={styles.tabIconWrap}>
                        <Ionicons
                          name={isActive ? tab.activeIcon : tab.icon}
                          size={21}
                          color={isActive ? COLORS.textPrimary : COLORS.textMuted}
                        />
                        {tab.badge ? (
                          <View style={styles.tabBadge}>
                            <Text style={styles.tabBadgeText}>{tab.badge}</Text>
                          </View>
                        ) : tab.dotColor ? (
                          <View style={[styles.tabDot, { backgroundColor: tab.dotColor }]} />
                        ) : null}
                      </View>
                      <Text
                        style={[styles.tabLabel, isActive && styles.tabLabelActive]}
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
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 0,
  },
  rootLayout: {
    flex: 1,
    width: '100%',
  },
  rootLayoutWide: {
    flexDirection: 'row',
  },
  // Desktop & Tablet Sidebar tối giản
  sidebar: {
    width: 224,
    backgroundColor: COLORS.cardBg,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 24,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 8,
    marginBottom: 28,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  navList: {
    gap: 3,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    minHeight: 42,
  },
  navItemActive: {
    backgroundColor: COLORS.cardSubtle,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  navLabelActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  navBadge: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: SIZES.radiusFull,
    minWidth: 19,
    alignItems: 'center',
  },
  navBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  navDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  sidebarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: COLORS.cardSubtle,
  },
  connDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  connText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  // Main content
  mainStage: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentArea: {
    flex: 1,
  },
  // Mobile Bottom Tab Bar
  tabBar: {
    width: '100%',
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
  },
  tabBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  tabPressable: {
    flex: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 3,
  },
  tabIconWrap: {
    position: 'relative',
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: COLORS.danger,
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
  tabBadgeText: {
    color: COLORS.white,
    fontSize: 8.5,
    fontWeight: '700',
  },
  tabDot: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
    borderColor: COLORS.cardBg,
  },
});
