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
  // Trạng thái tab đang hoạt động (mặc định là Dashboard)
  const [activeTab, setActiveTab] = useState('Dashboard');
  // Ghi nhớ các tab đã mở để giữ trạng thái cuộn và chuyển tab tức thì không giật
  const [mountedTabs, setMountedTabs] = useState({ Dashboard: true });
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  );

  const { alerts, gateState, isHardwareConnected } = useIoT();

  // Xác định giao diện desktop web để bọc khung App di động ~430px căn giữa
  const isDesktopWeb = Platform.OS === 'web' && width > 520;

  // Tiêm CSS tối ưu cảm ứng và cuộn mượt trên nền Web (khử delay 300ms khi chạm)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'smart-home-mobile-web-polish';
    if (document.getElementById(styleId)) return;
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      html, body, #root {
        height: 100%;
        margin: 0;
        padding: 0;
        background-color: ${COLORS.desktopBackdrop};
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
        width: 4px;
        height: 4px;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.45);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  // Cập nhật đồng hồ thanh trạng thái cho khung mô phỏng điện thoại trên desktop web
  useEffect(() => {
    if (!isDesktopWeb) return;
    const timer = setInterval(() => {
      setClockText(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => clearInterval(timer);
  }, [isDesktopWeb]);

  const handleSelectTab = useCallback((tabKey) => {
    setMountedTabs(prev => (prev[tabKey] ? prev : { ...prev, [tabKey]: true }));
    setActiveTab(tabKey);
  }, []);

  // Đếm các cảnh báo nguy hiểm hoặc chú ý chưa xử lý
  const unreadAlerts = alerts.filter(a => a.type === 'danger' || a.type === 'warning').length;

  // Cấu hình 5 tab điều hướng chính chuẩn Mobile App
  const tabs = [
    { key: 'Dashboard', label: 'Trang chủ', icon: 'home-outline', activeIcon: 'home' },
    {
      key: 'Gate',
      label: 'Cổng',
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

  const appContent = (
    <SafeAreaView style={[styles.safeArea, isDesktopWeb && styles.safeAreaDesktop]}>
      <StatusBar style="dark" backgroundColor={COLORS.background} />

      {/* Thanh Status Bar tinh tế chỉ hiển thị khi bọc khung Mobile trên màn hình Desktop Web */}
      {isDesktopWeb && (
        <View style={styles.mockStatusBar}>
          <Text style={styles.mockClock}>{clockText}</Text>
          <View style={styles.mockDynamicIsland}>
            <View
              style={[
                styles.islandDot,
                { backgroundColor: isHardwareConnected ? '#10B981' : '#94A3B8' },
              ]}
            />
            <Text style={styles.islandText}>Smart Home</Text>
          </View>
          <View style={styles.mockStatusIcons}>
            <Ionicons name="wifi" size={13} color={COLORS.textPrimary} />
            <Ionicons name="battery-full" size={15} color={COLORS.textPrimary} />
          </View>
        </View>
      )}

      {/* Vùng hiển thị màn hình (giữ mounted để chuyển tab 0ms mượt mà) */}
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

      {/* Thanh điều hướng đáy chuẩn Mobile App (iOS / Android Bottom Tab Bar) */}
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
        {isDesktopWeb && <View style={styles.homeIndicatorBar} />}
      </View>
    </SafeAreaView>
  );

  // Trên máy tính (Desktop Web), đặt App di động vào khung 430px căn giữa màn hình
  if (isDesktopWeb) {
    return (
      <View style={styles.desktopViewport}>
        <View style={styles.mobileDeviceShell}>{appContent}</View>
      </View>
    );
  }

  // Trên điện thoại thật (Mobile Web / Expo Go iOS & Android), hiển thị tràn màn hình tự nhiên
  return appContent;
}

export default function App() {
  return (
    <IoTProvider>
      <MainApp />
    </IoTProvider>
  );
}

const styles = StyleSheet.create({
  desktopViewport: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.desktopBackdrop,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  mobileDeviceShell: {
    width: '100%',
    maxWidth: SIZES.mobileMaxWidth,
    height: '100%',
    maxHeight: 880,
    minHeight: 580,
    backgroundColor: COLORS.background,
    borderRadius: 36,
    overflow: 'hidden',
    borderWidth: 6,
    borderColor: '#FFFFFF',
    ...SHADOWS.large,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 28) : 0,
  },
  safeAreaDesktop: {
    paddingTop: 0,
  },
  mockStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: COLORS.cardBg,
  },
  mockClock: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    width: 48,
  },
  mockDynamicIsland: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  islandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  islandText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  mockStatusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    width: 48,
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
    paddingBottom: Platform.OS === 'ios' ? 22 : 8,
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
  homeIndicatorBar: {
    width: 112,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginTop: 6,
  },
});
