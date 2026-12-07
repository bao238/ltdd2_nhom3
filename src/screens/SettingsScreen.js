import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT } from '../context/IoTContext';
import Header from '../components/Header';
import AddSensorModal from '../components/AddSensorModal';
import ScalePressable from '../components/ScalePressable';
import ToggleSwitch from '../components/ToggleSwitch';

export default function SettingsScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = Platform.OS === 'web' && width >= 860;

  const {
    networkConfig,
    detectedEsp32Ip,
    isSimulating,
    setIsSimulating,
    testLanConnection,
    triggerSimulationEvent,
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

    if (
      trimmedLan &&
      !/^https?:\/\/.+/i.test(trimmedLan) &&
      !/^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(trimmedLan)
    ) {
      notify('Địa chỉ LAN không hợp lệ', 'Vui lòng nhập đúng IP (ví dụ 192.168.1.6) hoặc URL http://...');
      return;
    }

    updateSettings({
      hardwareServerUrl: trimmedLan,
      firebaseUrl: trimmedFirebase,
      useFirebase,
    });
    notify('Đã lưu', 'Cấu hình kết nối đã được cập nhật.');
  };

  const handleTestLan = async () => {
    setLanTestStatus('Đang kiểm tra...');
    const res = await testLanConnection(hardwareServerUrl);
    if (res.ok) {
      setLanTestStatus(`Kết nối thành công (${res.latency}ms)`);
    } else {
      setLanTestStatus(`Không phản hồi (${res.error})`);
    }
  };

  const handleReset = () => {
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' ? window.confirm('Đặt lại toàn bộ cấu hình về mặc định?') : true;
      if (ok) {
        resetToDefaults().then(() => notify('Đã khôi phục', 'Hệ thống đã trở về mặc định.'));
      }
    } else {
      Alert.alert('Khôi phục mặc định', 'Đặt lại toàn bộ cấu hình về mặc định?', [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đặt lại',
          style: 'destructive',
          onPress: async () => {
            await resetToDefaults();
            Alert.alert('Đã khôi phục', 'Hệ thống đã trở về mặc định.');
          },
        },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title="Cài đặt"
        subtitle="Kết nối thiết bị & hệ thống"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            {/* Cột trái: Kết nối */}
            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.groupTitle}>Kết nối</Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Đồng bộ Cloud (Firebase)</Text>
                    <Text style={styles.cardSub}>Điều khiển nhà từ xa qua Internet</Text>
                  </View>
                  <ToggleSwitch
                    value={useFirebase}
                    onValueChange={setUseFirebase}
                    activeColor={COLORS.primary}
                    accessibilityLabel="Bật tắt đồng bộ Cloud"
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

                <ScalePressable style={styles.primaryBtn} onPress={handleSaveSettings} scaleTo={0.98}>
                  <Text style={styles.primaryBtnText}>Lưu cấu hình</Text>
                </ScalePressable>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Wi-Fi LAN trực tiếp</Text>
                  {detectedEsp32Ip ? <Text style={styles.ipPill}>{detectedEsp32Ip}</Text> : null}
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Địa chỉ IP ESP32</Text>
                  <TextInput
                    style={styles.textInput}
                    value={hardwareServerUrl}
                    onChangeText={setHardwareServerUrl}
                    placeholder="http://192.168.1.6"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                  />
                </View>

                {lanTestStatus ? <Text style={styles.lanStatus}>{lanTestStatus}</Text> : null}

                <View style={styles.btnRow}>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.secondaryBtn}
                    onPress={handleTestLan}
                    scaleTo={0.97}
                  >
                    <Text style={styles.secondaryBtnText}>Kiểm tra</Text>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.primaryBtnCompact}
                    onPress={handleSaveSettings}
                    scaleTo={0.97}
                  >
                    <Text style={styles.primaryBtnText}>Lưu IP</Text>
                  </ScalePressable>
                </View>
              </View>
            </View>

            {/* Cột phải: Hệ thống */}
            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.groupTitle}>Hệ thống</Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Chế độ mô phỏng</Text>
                    <Text style={styles.cardSub}>Thử nghiệm giao diện khi chưa cắm ESP32</Text>
                  </View>
                  <ToggleSwitch
                    value={isSimulating}
                    onValueChange={setIsSimulating}
                    activeColor={COLORS.primary}
                    accessibilityLabel="Bật tắt chế độ mô phỏng"
                  />
                </View>

                {/* Nút thử nghiệm nhanh chỉ hiện khi bật mô phỏng */}
                {isSimulating && (
                  <View style={styles.simActionsRow}>
                    <ScalePressable
                      style={styles.simChip}
                      onPress={() => triggerSimulationEvent('fire_alert')}
                      scaleTo={0.96}
                    >
                      <Text style={styles.simChipText}>Test báo cháy</Text>
                    </ScalePressable>
                    <ScalePressable
                      style={styles.simChip}
                      onPress={() => triggerSimulationEvent('clear_fire')}
                      scaleTo={0.96}
                    >
                      <Text style={styles.simChipText}>Tắt cháy</Text>
                    </ScalePressable>
                    <ScalePressable
                      style={styles.simChip}
                      onPress={() => triggerSimulationEvent('motion_detected')}
                      scaleTo={0.96}
                    >
                      <Text style={styles.simChipText}>Test chuyển động</Text>
                    </ScalePressable>
                    <ScalePressable
                      style={styles.simChip}
                      onPress={() => triggerSimulationEvent('loud_sound')}
                      scaleTo={0.96}
                    >
                      <Text style={styles.simChipText}>Test vỗ tay</Text>
                    </ScalePressable>
                  </View>
                )}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.cardTitle}>Thiết bị mở rộng</Text>
                    <Text style={styles.cardSub}>Thêm cảm biến mới vào ngôi nhà</Text>
                  </View>
                  <ScalePressable
                    style={styles.smallDarkBtn}
                    onPress={() => setModalVisible(true)}
                    scaleTo={0.95}
                  >
                    <Ionicons name="add" size={15} color={COLORS.white} />
                    <Text style={styles.smallDarkBtnText}>Thêm</Text>
                  </ScalePressable>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[styles.cardTitle, { color: COLORS.danger }]}>Khôi phục mặc định</Text>
                    <Text style={styles.cardSub}>Đặt lại toàn bộ dữ liệu và cấu hình</Text>
                  </View>
                  <ScalePressable style={styles.resetBtn} onPress={handleReset} scaleTo={0.95}>
                    <Text style={styles.resetBtnText}>Đặt lại</Text>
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
  twoCol: {
    gap: 16,
  },
  twoColWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  colStack: {
    gap: 12,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    ...SHADOWS.small,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  ipPill: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.success,
    backgroundColor: COLORS.successMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  inputGroup: {
    marginTop: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  textInput: {
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  lanStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 11,
    marginTop: 12,
  },
  primaryBtnCompact: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  simActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  simChip: {
    backgroundColor: COLORS.cardSubtle,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: SIZES.radiusFull,
  },
  simChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  smallDarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
  },
  smallDarkBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '600',
  },
  resetBtn: {
    backgroundColor: COLORS.dangerMuted,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
  },
  resetBtnText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: '600',
  },
});
