import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useIoT, DEFAULT_FIREBASE_URL, DEFAULT_LAN_URL } from '../context/IoTContext';
import Header from '../components/Header';
import AddSensorModal from '../components/AddSensorModal';
import ScalePressable from '../components/ScalePressable';
import ToggleSwitch from '../components/ToggleSwitch';

export default function SettingsScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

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
    networkConfig?.hardwareServerUrl || DEFAULT_LAN_URL
  );
  const [firebaseUrl, setFirebaseUrl] = useState(
    networkConfig?.firebaseUrl || DEFAULT_FIREBASE_URL
  );
  const [useFirebase, setUseFirebase] = useState(networkConfig?.useFirebase !== false);
  const [modalVisible, setModalVisible] = useState(false);

  // Trạng thái kiểm tra LAN (khóa nút trong khi chạy và phân màu thành công/lỗi)
  const [isTestingLan, setIsTestingLan] = useState(false);
  const [lanTestResult, setLanTestResult] = useState(null); // { status: 'testing'|'success'|'error', text: string }

  // Biểu ngữ phản hồi nội tuyến không chặn luồng (tự ẩn sau 3 giây, thay thế window.alert)
  const [feedbackMsg, setFeedbackMsg] = useState(null); // { type: 'success'|'error'|'info', text: string }
  const feedbackTimerRef = useRef(null);

  // Phản hồi nội tuyến cho các nút thử nghiệm nhanh trong chế độ mô phỏng
  const [simFeedback, setSimFeedback] = useState('');
  const simFeedbackTimerRef = useRef(null);

  // Trạng thái xác nhận 2 bước nội tuyến cho nút Khôi phục mặc định (không dùng window.confirm)
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Đồng bộ lại các ô nhập bất cứ khi nào networkConfig thay đổi (tải từ AsyncStorage hoặc khôi phục mặc định)
  useEffect(() => {
    if (!networkConfig) return;
    setHardwareServerUrl(networkConfig.hardwareServerUrl || DEFAULT_LAN_URL);
    setFirebaseUrl(networkConfig.firebaseUrl || DEFAULT_FIREBASE_URL);
    setUseFirebase(networkConfig.useFirebase !== false);
  }, [networkConfig]);

  // Tự điền IP ESP32 phát hiện từ Cloud nếu ô IP đang trống hoặc vẫn là giá trị mặc định
  useEffect(() => {
    if (!detectedEsp32Ip) return;
    setHardwareServerUrl(prev => (!prev || prev.includes('192.168.1.6') ? detectedEsp32Ip : prev));
  }, [detectedEsp32Ip]);

  // Dọn dẹp các timer thông báo khi rời màn hình
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (simFeedbackTimerRef.current) clearTimeout(simFeedbackTimerRef.current);
    };
  }, []);

  // Hiển thị thanh phản hồi nội tuyến tự động ẩn sau 3 giây
  const showFeedback = useCallback((text, type = 'success') => {
    setFeedbackMsg({ text, type });
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackMsg(null);
      feedbackTimerRef.current = null;
    }, 3000);
  }, []);

  // Bật / tắt đồng bộ Cloud Firebase có hiệu lực ngay lập tức mà không cần bấm Lưu
  const handleToggleFirebase = useCallback(
    (next) => {
      const enabled = Boolean(next);
      setUseFirebase(enabled);
      updateSettings({ useFirebase: enabled });
      showFeedback(
        enabled ? 'Đã bật đồng bộ Cloud Firebase.' : 'Đã tắt đồng bộ Cloud, chỉ dùng Wi-Fi LAN.',
        'info'
      );
    },
    [updateSettings, showFeedback]
  );

  // Lưu riêng địa chỉ Firebase Realtime Database
  const handleSaveFirebase = useCallback(() => {
    const trimmedFirebase = (firebaseUrl || '').trim().replace(/\/+$/, '');
    if (!trimmedFirebase || !/^https?:\/\/.+/i.test(trimmedFirebase)) {
      showFeedback('URL Firebase không hợp lệ. Vui lòng nhập bắt đầu bằng http:// hoặc https://', 'error');
      return;
    }

    setFirebaseUrl(trimmedFirebase);
    updateSettings({
      firebaseUrl: trimmedFirebase,
      useFirebase,
    });
    showFeedback('Đã lưu địa chỉ Firebase Cloud.', 'success');
  }, [firebaseUrl, useFirebase, updateSettings, showFeedback]);

  // Lưu riêng địa chỉ IP LAN ESP32 (tự chuẩn hóa http:// cho IP trần)
  const handleSaveLanIp = useCallback(() => {
    const trimmedLan = (hardwareServerUrl || '').trim().replace(/\/+$/, '');
    const isFullUrl = /^https?:\/\/.+/i.test(trimmedLan);
    const isBareIp = /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(trimmedLan);

    if (!trimmedLan || (!isFullUrl && !isBareIp)) {
      showFeedback('Địa chỉ LAN không hợp lệ. Nhập IP (ví dụ 192.168.1.6) hoặc URL http://...', 'error');
      return;
    }

    const normalizedLan = isFullUrl ? trimmedLan : `http://${trimmedLan}`;
    setHardwareServerUrl(normalizedLan);
    setLanTestResult(null);
    updateSettings({ hardwareServerUrl: normalizedLan });
    showFeedback(`Đã lưu địa chỉ ESP32 LAN (${normalizedLan}).`, 'success');
  }, [hardwareServerUrl, updateSettings, showFeedback]);

  // Kiểm tra kết nối trực tiếp tới ESP32 qua LAN với khóa chống bấm lặp
  const handleTestLan = useCallback(async () => {
    if (isTestingLan) return;
    const trimmedLan = (hardwareServerUrl || '').trim();
    if (!trimmedLan) {
      setLanTestResult({ status: 'error', text: 'Vui lòng nhập địa chỉ IP ESP32 trước khi kiểm tra.' });
      return;
    }

    setIsTestingLan(true);
    setLanTestResult({ status: 'testing', text: 'Đang kiểm tra kết nối ESP32...' });
    try {
      const res = await testLanConnection(trimmedLan);
      if (res.ok) {
        setLanTestResult({
          status: 'success',
          text: `Kết nối thành công (${res.latency}ms)`,
        });
      } else {
        setLanTestResult({
          status: 'error',
          text: `Không phản hồi (${res.error})`,
        });
      }
    } finally {
      setIsTestingLan(false);
    }
  }, [isTestingLan, hardwareServerUrl, testLanConnection]);

  // Kích hoạt các kịch bản test mô phỏng kèm dòng phản hồi ngay trong thẻ Mô phỏng
  const handleTriggerSim = useCallback(
    (eventType, feedbackText) => {
      triggerSimulationEvent(eventType);
      setSimFeedback(feedbackText);
      if (simFeedbackTimerRef.current) {
        clearTimeout(simFeedbackTimerRef.current);
      }
      simFeedbackTimerRef.current = setTimeout(() => {
        setSimFeedback('');
        simFeedbackTimerRef.current = null;
      }, 3000);
    },
    [triggerSimulationEvent]
  );

  // Thực thi khôi phục mặc định sau bước xác nhận nội tuyến
  const handleConfirmReset = useCallback(async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await resetToDefaults();
      setConfirmingReset(false);
      setLanTestResult(null);
      setSimFeedback('');
      showFeedback('Đã khôi phục toàn bộ dữ liệu và cấu hình về mặc định.', 'success');
    } finally {
      setIsResetting(false);
    }
  }, [isResetting, resetToDefaults, showFeedback]);

  const feedbackStyles =
    feedbackMsg?.type === 'error'
      ? {
          bg: COLORS.dangerMuted,
          border: COLORS.dangerBorder,
          color: COLORS.danger,
          icon: 'alert-circle',
        }
      : feedbackMsg?.type === 'info'
      ? {
          bg: COLORS.infoMuted,
          border: COLORS.infoBorder,
          color: COLORS.info,
          icon: 'information-circle',
        }
      : {
          bg: COLORS.successMuted,
          border: COLORS.successBorder,
          color: COLORS.success,
          icon: 'checkmark-circle',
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
          {/* Biểu ngữ phản hồi nội tuyến không chặn UI */}
          {feedbackMsg ? (
            <View
              style={[
                styles.feedbackBanner,
                {
                  backgroundColor: feedbackStyles.bg,
                  borderColor: feedbackStyles.border,
                },
              ]}
              accessibilityLiveRegion="polite"
            >
              <Ionicons name={feedbackStyles.icon} size={17} color={feedbackStyles.color} />
              <Text style={[styles.feedbackText, { color: feedbackStyles.color }]}>
                {feedbackMsg.text}
              </Text>
              <ScalePressable
                onPress={() => setFeedbackMsg(null)}
                style={styles.feedbackCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Đóng thông báo"
              >
                <Ionicons name="close" size={15} color={feedbackStyles.color} />
              </ScalePressable>
            </View>
          ) : null}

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
                    onValueChange={handleToggleFirebase}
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
                    autoCorrect={false}
                    keyboardType="url"
                  />
                </View>

                <ScalePressable
                  style={styles.primaryBtn}
                  onPress={handleSaveFirebase}
                  scaleTo={0.98}
                  accessibilityLabel="Lưu địa chỉ Firebase"
                >
                  <Text style={styles.primaryBtnText}>Lưu địa chỉ Firebase</Text>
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
                    autoCorrect={false}
                    keyboardType="url"
                  />
                </View>

                {lanTestResult ? (
                  <View style={styles.lanStatusRow}>
                    <Ionicons
                      name={
                        lanTestResult.status === 'success'
                          ? 'checkmark-circle'
                          : lanTestResult.status === 'error'
                          ? 'close-circle'
                          : 'sync'
                      }
                      size={14}
                      color={
                        lanTestResult.status === 'success'
                          ? COLORS.success
                          : lanTestResult.status === 'error'
                          ? COLORS.danger
                          : COLORS.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.lanStatus,
                        lanTestResult.status === 'success' && { color: COLORS.success },
                        lanTestResult.status === 'error' && { color: COLORS.danger },
                      ]}
                    >
                      {lanTestResult.text}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.btnRow}>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={[styles.secondaryBtn, isTestingLan && styles.btnDisabled]}
                    onPress={handleTestLan}
                    disabled={isTestingLan}
                    scaleTo={0.97}
                    accessibilityLabel="Kiểm tra kết nối LAN ESP32"
                  >
                    <Text style={styles.secondaryBtnText}>
                      {isTestingLan ? 'Đang kiểm tra...' : 'Kiểm tra'}
                    </Text>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.primaryBtnCompact}
                    onPress={handleSaveLanIp}
                    scaleTo={0.97}
                    accessibilityLabel="Lưu địa chỉ IP ESP32"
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
                    onValueChange={next => {
                      setIsSimulating(next);
                      setSimFeedback('');
                      showFeedback(
                        next ? 'Đã bật chế độ mô phỏng.' : 'Đã tắt mô phỏng, quay lại kết nối thiết bị thật.',
                        'info'
                      );
                    }}
                    activeColor={COLORS.primary}
                    accessibilityLabel="Bật tắt chế độ mô phỏng"
                  />
                </View>

                {/* Các nút thử nghiệm nhanh chỉ hiện khi bật mô phỏng */}
                {isSimulating && (
                  <View style={styles.simActionsWrap}>
                    <View style={styles.simActionsRow}>
                      <ScalePressable
                        style={styles.simChip}
                        onPress={() =>
                          handleTriggerSim('fire_alert', 'Đã kích hoạt báo cháy mô phỏng (Đèn cảnh báo bật).')
                        }
                        scaleTo={0.96}
                      >
                        <Text style={styles.simChipText}>Test báo cháy</Text>
                      </ScalePressable>
                      <ScalePressable
                        style={styles.simChip}
                        onPress={() =>
                          handleTriggerSim('clear_fire', 'Đã tắt cảnh báo cháy và đưa cảm biến lửa về an toàn.')
                        }
                        scaleTo={0.96}
                      >
                        <Text style={styles.simChipText}>Tắt cháy</Text>
                      </ScalePressable>
                      <ScalePressable
                        style={styles.simChip}
                        onPress={() =>
                          handleTriggerSim('motion_detected', 'Đã đảo trạng thái chuyển động PIR & Đèn lối đi.')
                        }
                        scaleTo={0.96}
                      >
                        <Text style={styles.simChipText}>Test chuyển động</Text>
                      </ScalePressable>
                      <ScalePressable
                        style={styles.simChip}
                        onPress={() =>
                          handleTriggerSim('loud_sound', 'Đã mô phỏng tiếng vỗ tay 92 dB & đảo Đèn phòng khách.')
                        }
                        scaleTo={0.96}
                      >
                        <Text style={styles.simChipText}>Test vỗ tay</Text>
                      </ScalePressable>
                    </View>

                    {simFeedback ? (
                      <Text style={styles.simFeedbackText} accessibilityLiveRegion="polite">
                        {simFeedback}
                      </Text>
                    ) : null}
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
                    accessibilityLabel="Thêm cảm biến mới"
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
                  {!confirmingReset ? (
                    <ScalePressable
                      style={styles.resetBtn}
                      onPress={() => setConfirmingReset(true)}
                      scaleTo={0.95}
                      accessibilityLabel="Khôi phục mặc định"
                    >
                      <Text style={styles.resetBtnText}>Đặt lại</Text>
                    </ScalePressable>
                  ) : null}
                </View>

                {confirmingReset ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmText}>
                      Đặt lại toàn bộ cảm biến, nhật ký và cấu hình mạng về mặc định?
                    </Text>
                    <View style={styles.confirmActions}>
                      <ScalePressable
                        containerStyle={{ flex: 1 }}
                        style={styles.secondaryBtn}
                        onPress={() => setConfirmingReset(false)}
                        disabled={isResetting}
                        scaleTo={0.97}
                      >
                        <Text style={styles.secondaryBtnText}>Hủy</Text>
                      </ScalePressable>
                      <ScalePressable
                        containerStyle={{ flex: 1 }}
                        style={[styles.dangerConfirmBtn, isResetting && styles.btnDisabled]}
                        onPress={handleConfirmReset}
                        disabled={isResetting}
                        scaleTo={0.97}
                      >
                        <Text style={styles.primaryBtnText}>
                          {isResetting ? 'Đang đặt lại...' : 'Xác nhận đặt lại'}
                        </Text>
                      </ScalePressable>
                    </View>
                  </View>
                ) : null}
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
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: SIZES.radiusMd,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 14,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  feedbackCloseBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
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
  lanStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 9,
  },
  lanStatus: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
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
  btnDisabled: {
    opacity: 0.6,
  },
  simActionsWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  simActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  simChip: {
    backgroundColor: COLORS.cardSubtle,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
  },
  simChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  simFeedbackText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.info,
    lineHeight: 17,
  },
  smallDarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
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
    paddingVertical: 9,
    borderRadius: SIZES.radiusFull,
  },
  resetBtnText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: '600',
  },
  confirmBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 10,
  },
  confirmText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 8,
  },
  dangerConfirmBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.danger,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
});
