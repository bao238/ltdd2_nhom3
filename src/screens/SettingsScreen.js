import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Switch, Alert, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import AddSensorModal from '../components/AddSensorModal';
import ScalePressable from '../components/ScalePressable';

export default function SettingsScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 820;

  const {
    networkConfig,
    detectedEsp32Ip,
    isSimulating,
    setIsSimulating,
    testLanConnection,
    updateSettings,
    resetToDefaults,
  } = useIoT();

  const [hardwareServerUrl, setHardwareServerUrl] = useState(
    networkConfig?.hardwareServerUrl || 'http://192.168.1.6'
  );
  const [firebaseUrl, setFirebaseUrl] = useState(
    networkConfig?.firebaseUrl || 'https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app'
  );
  const [useFirebase, setUseFirebase] = useState(networkConfig?.useFirebase !== false);
  const [modalVisible, setModalVisible] = useState(false);
  const [lanTestStatus, setLanTestStatus] = useState(null);

  useEffect(() => {
    if (detectedEsp32Ip && (!hardwareServerUrl || hardwareServerUrl.includes('192.168.1.6'))) {
      setHardwareServerUrl(detectedEsp32Ip);
    }
  }, [detectedEsp32Ip]);

  const notify = (title, message) => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.alert(message);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleSaveSettings = () => {
    const trimmedFirebase = (firebaseUrl || '').trim();
    const trimmedLan = (hardwareServerUrl || '').trim();

    if (useFirebase && trimmedFirebase && !/^https?:\/\/.+/i.test(trimmedFirebase)) {
      notify('URL không hợp lệ', 'URL Firebase phải bắt đầu bằng http:// hoặc https://');
      return;
    }

    if (trimmedLan && !/^https?:\/\/.+/i.test(trimmedLan) && !/^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(trimmedLan)) {
      notify('Địa chỉ LAN không hợp lệ', 'Vui lòng nhập đúng IP (ví dụ 192.168.1.100) hoặc URL http://...');
      return;
    }

    updateSettings({
      hardwareServerUrl: trimmedLan,
      firebaseUrl: trimmedFirebase,
      useFirebase,
    });
    notify('Thành công', 'Đã lưu cấu hình kết nối.');
  };

  const handleTestLan = async () => {
    setLanTestStatus('Đang kiểm tra...');
    const res = await testLanConnection(hardwareServerUrl);
    if (res.ok) {
      setLanTestStatus(`Kết nối LAN thành công (${res.latency}ms)`);
    } else {
      setLanTestStatus(`Không phản hồi LAN (${res.error})`);
    }
  };

  const handleReset = () => {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm('Đặt lại toàn bộ cấu hình về mặc định?') : true;
      if (ok) {
        resetToDefaults().then(() => notify('Đã khôi phục', 'Hệ thống đã trở về trạng thái gốc.'));
      }
    } else {
      Alert.alert('Khôi phục mặc định', 'Đặt lại toàn bộ cấu hình về mặc định?', [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Khôi phục',
          style: 'destructive',
          onPress: async () => {
            await resetToDefaults();
            Alert.alert('Đã khôi phục', 'Hệ thống đã trở về trạng thái gốc.');
          },
        },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title="Cài Đặt"
        subtitle="Kết nối thiết bị & Hệ thống"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.twoColGrid, isWide && styles.twoColGridWide]}>
            {/* Cột trái: Kết nối */}
            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.sectionHeader}>Kết Nối Thiết Bị</Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="cloud-done-outline" size={18} color={COLORS.primary} />
                      <Text style={styles.cardTitle}>Đồng bộ Cloud (Firebase)</Text>
                    </View>
                  </View>
                  <Switch
                    value={useFirebase}
                    onValueChange={setUseFirebase}
                    trackColor={{ false: COLORS.border, true: COLORS.primary }}
                    thumbColor={COLORS.white}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Địa chỉ Firebase</Text>
                  <TextInput
                    style={styles.textInput}
                    value={firebaseUrl}
                    onChangeText={setFirebaseUrl}
                    placeholder="https://..."
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                  />
                </View>

                <ScalePressable style={styles.saveBtn} onPress={handleSaveSettings} scaleTo={0.97}>
                  <Text style={styles.saveBtnText}>Lưu Cấu Hình</Text>
                </ScalePressable>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.cardTitleRow}>
                    <Ionicons name="wifi-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.cardTitle}>Kết nối Wi-Fi LAN</Text>
                  </View>
                  {detectedEsp32Ip ? (
                    <Text style={styles.ipDetectedTag}>{detectedEsp32Ip}</Text>
                  ) : null}
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Địa chỉ IP thiết bị</Text>
                  <TextInput
                    style={styles.textInput}
                    value={hardwareServerUrl}
                    onChangeText={setHardwareServerUrl}
                    placeholder="http://192.168.1.6"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                  />
                </View>

                {lanTestStatus && <Text style={styles.lanTestResult}>{lanTestStatus}</Text>}

                <View style={styles.lanButtonsRow}>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.autoDetectBtn}
                    onPress={handleTestLan}
                    scaleTo={0.96}
                  >
                    <Text style={styles.autoDetectBtnText}>Kiểm tra LAN</Text>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.saveLanBtn}
                    onPress={handleSaveSettings}
                    scaleTo={0.96}
                  >
                    <Text style={styles.saveLanBtnText}>Lưu IP</Text>
                  </ScalePressable>
                </View>
              </View>
            </View>

            {/* Cột phải: Hệ thống */}
            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.sectionHeader}>Hệ Thống</Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Chế độ Mô phỏng</Text>
                    <Text style={styles.cardSubtitle}>Dùng khi chưa kết nối mạch thật</Text>
                  </View>
                  <Switch
                    value={isSimulating}
                    onValueChange={setIsSimulating}
                    trackColor={{ false: COLORS.border, true: COLORS.primary }}
                    thumbColor={COLORS.white}
                  />
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Thiết bị mở rộng</Text>
                    <Text style={styles.cardSubtitle}>Thêm cảm biến mới vào nhà</Text>
                  </View>

                  <ScalePressable
                    style={styles.addSensorCompactBtn}
                    onPress={() => setModalVisible(true)}
                    scaleTo={0.94}
                  >
                    <Ionicons name="add" size={16} color={COLORS.white} />
                    <Text style={styles.addSensorCompactBtnText}>Thêm</Text>
                  </ScalePressable>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Tài khoản (Sắp ra mắt)</Text>
                    <Text style={styles.cardSubtitle}>Đang dùng chế độ Khách • Đăng nhập sẽ được bổ sung sau</Text>
                  </View>

                  <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: COLORS.primaryMuted }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.primary }}>Khách</Text>
                  </View>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[styles.cardTitle, { color: COLORS.danger }]}>Khôi phục mặc định</Text>
                    <Text style={styles.cardSubtitle}>Đặt lại cấu hình về ban đầu</Text>
                  </View>

                  <ScalePressable style={styles.resetCompactBtn} onPress={handleReset} scaleTo={0.94}>
                    <Text style={styles.resetCompactBtnText}>Đặt Lại</Text>
                  </ScalePressable>
                </View>
              </View>
            </View>
          </View>

          <AddSensorModal visible={modalVisible} onClose={() => setModalVisible(false)} />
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
  twoColGrid: {
    flexDirection: 'column',
    gap: 12,
  },
  twoColGridWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  colStack: {
    gap: 10,
  },
  sectionHeader: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  ipDetectedTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.success,
    backgroundColor: COLORS.successMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  inputGroup: {
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 4,
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  saveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 11,
    marginTop: 12,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  lanTestResult: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 8,
  },
  lanButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  autoDetectBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  autoDetectBtnText: {
    color: COLORS.primary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  saveLanBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  saveLanBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '800',
  },
  addSensorCompactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: SIZES.radiusSm,
  },
  addSensorCompactBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  resetCompactBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: SIZES.radiusSm,
  },
  resetCompactBtnText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '800',
  },
});
