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
  const [showHardwareGuide, setShowHardwareGuide] = useState(false);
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
    updateSettings({
      hardwareServerUrl,
      firebaseUrl,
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
        subtitle="MẠNG & PHẦN CỨNG"
        onOpenAlerts={() => onNavigateTab && onNavigateTab('Alerts')}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.twoColGrid, isWide && styles.twoColGridWide]}>
            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.sectionHeader}>Chế Độ & Kết Nối Mạng</Text>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="pulse-outline" size={18} color={COLORS.primary} />
                      <Text style={styles.cardTitle}>Chế độ Mô phỏng (Demo)</Text>
                    </View>
                    <Text style={styles.cardSubtitle}>
                      Tự sinh số liệu cảm biến giả lập khi không có bo mạch ESP32
                    </Text>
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
                  <View style={styles.cardTitleRow}>
                    <Ionicons name="cloud-done-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.cardTitle}>Firebase Realtime SSE</Text>
                  </View>
                  <Switch
                    value={useFirebase}
                    onValueChange={setUseFirebase}
                    trackColor={{ false: COLORS.border, true: COLORS.primary }}
                    thumbColor={COLORS.white}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Firebase Realtime DB URL</Text>
                  <TextInput
                    style={styles.textInput}
                    value={firebaseUrl}
                    onChangeText={setFirebaseUrl}
                    placeholder="https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                  />
                </View>

                <ScalePressable style={styles.saveBtn} onPress={handleSaveSettings} scaleTo={0.97}>
                  <Ionicons name="cloud-upload-outline" size={16} color={COLORS.white} />
                  <Text style={styles.saveBtnText}>Lưu Cấu Hình Firebase</Text>
                </ScalePressable>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.cardTitleRow}>
                    <Ionicons name="wifi-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.cardTitle}>ESP32 Wi-Fi LAN Direct</Text>
                  </View>
                  {detectedEsp32Ip ? (
                    <View style={styles.ipFoundBadge}>
                      <View style={styles.ipFoundDot} />
                      <Text style={styles.ipFoundBadgeText}>Đã tìm thấy</Text>
                    </View>
                  ) : (
                    <View style={styles.ipSearchingBadge}>
                      <Ionicons name="radio-outline" size={12} color={COLORS.textMuted} />
                      <Text style={styles.ipSearchingBadgeText}>Đang dò</Text>
                    </View>
                  )}
                </View>

                {detectedEsp32Ip ? (
                  <View style={styles.ipFoundBox}>
                    <View style={{ flex: 1, paddingRight: 6 }}>
                      <Text style={styles.ipFoundBoxLabel}>IP ESP32 PHÁT HIỆN:</Text>
                      <Text style={styles.ipFoundBoxValue}>{detectedEsp32Ip}</Text>
                    </View>
                    <ScalePressable
                      style={styles.applyIpBtn}
                      onPress={() => {
                        setHardwareServerUrl(detectedEsp32Ip);
                        updateSettings({ hardwareServerUrl: detectedEsp32Ip });
                        notify('Thành công', `Đã tự động điền IP: ${detectedEsp32Ip}`);
                      }}
                      scaleTo={0.95}
                    >
                      <Ionicons name="flash" size={12} color={COLORS.white} />
                      <Text style={styles.applyIpBtnText}>Dùng IP này</Text>
                    </ScalePressable>
                  </View>
                ) : (
                  <View style={styles.ipWaitingBox}>
                    <Ionicons name="wifi-outline" size={15} color={COLORS.primary} />
                    <Text style={styles.ipWaitingBoxText}>
                      Đang chờ ESP32 gửi địa chỉ IP LAN qua Firebase...
                    </Text>
                  </View>
                )}

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Địa chỉ Web Server ESP32</Text>
                  <TextInput
                    style={styles.textInput}
                    value={hardwareServerUrl}
                    onChangeText={setHardwareServerUrl}
                    placeholder="http://192.168.1.23"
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
                    <Ionicons name="speedometer-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.autoDetectBtnText}>Test LAN</Text>
                  </ScalePressable>

                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.saveLanBtn}
                    onPress={handleSaveSettings}
                    scaleTo={0.96}
                  >
                    <Ionicons name="save-outline" size={16} color={COLORS.white} />
                    <Text style={styles.saveLanBtnText}>Lưu IP</Text>
                  </ScalePressable>
                </View>
              </View>
            </View>

            <View style={[styles.colStack, isWide && { flex: 1 }]}>
              <Text style={styles.sectionHeader}>Phần Cứng & Bảo Trì</Text>

              <View style={styles.card}>
                <ScalePressable
                  style={styles.guideHeaderRow}
                  onPress={() => setShowHardwareGuide(!showHardwareGuide)}
                  scaleTo={0.98}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="hardware-chip-outline" size={18} color={COLORS.primary} />
                      <Text style={styles.cardTitle}>Sơ đồ chân ESP32</Text>
                    </View>
                    <Text style={styles.cardSubtitle}>
                      {showHardwareGuide ? 'Chạm để thu gọn' : 'Chạm để xem chi tiết GPIO đấu nối'}
                    </Text>
                  </View>
                  <Ionicons
                    name={showHardwareGuide ? 'chevron-up-circle' : 'chevron-down-circle'}
                    size={20}
                    color={COLORS.primary}
                  />
                </ScalePressable>

                {showHardwareGuide && (
                  <View style={styles.guideBody}>
                    <View style={styles.guideItem}>
                      <View style={styles.pinTagBox}><Text style={styles.pinTagText}>GPIO 4</Text></View>
                      <Text style={styles.pinLabel}>Cảm biến DHT11 (Nhiệt độ & Độ ẩm)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#EFF6FF' }]}><Text style={[styles.pinTagText, { color: COLORS.primary }]}>GPIO 13</Text></View>
                      <Text style={styles.pinLabel}>Servo SG90 đóng/mở cổng (0° - 90°)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#FAF5FF' }]}><Text style={[styles.pinTagText, { color: COLORS.gate }]}>SPI</Text></View>
                      <Text style={styles.pinLabel}>RFID RC522 (SDA: 5, RST: 26, SCK: 18, MOSI: 23, MISO: 19)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#FEF3C7' }]}><Text style={[styles.pinTagText, { color: '#B45309' }]}>GPIO 2 / 27</Text></View>
                      <Text style={styles.pinLabel}>Đèn LED nhà (GPIO 2) & Còi Buzzer (GPIO 27)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#FFEDD5' }]}><Text style={[styles.pinTagText, { color: COLORS.flame }]}>GPIO 32</Text></View>
                      <Text style={styles.pinLabel}>Cảm biến Lửa (báo cháy tự động)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#EDE9FE' }]}><Text style={[styles.pinTagText, { color: COLORS.motion }]}>GPIO 17</Text></View>
                      <Text style={styles.pinLabel}>Cảm biến Chuyển động PIR HC-SR501</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#FCE7F3' }]}><Text style={[styles.pinTagText, { color: COLORS.sound }]}>GPIO 34 / 35</Text></View>
                      <Text style={styles.pinLabel}>Cảm biến Âm thanh LM393 (Vỗ tay bật/tắt đèn)</Text>
                    </View>
                    <View style={styles.guideItem}>
                      <View style={[styles.pinTagBox, { backgroundColor: '#ECFDF5' }]}><Text style={[styles.pinTagText, { color: COLORS.success }]}>I2C / IR</Text></View>
                      <Text style={styles.pinLabel}>LCD 16x2 (SDA: 21, SCL: 22) & Remote IR (GPIO 15)</Text>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.cardTitleRow}>
                    <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.cardTitle}>Thêm Cảm Biến Mới</Text>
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
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="code-slash-outline" size={18} color={COLORS.primary} />
                      <Text style={styles.cardTitle}>Tài Liệu Swagger UI</Text>
                    </View>
                    <Text style={styles.cardSubtitle}>
                      Xem đặc tả OpenAPI 3.0 và thử nghiệm trực tiếp API
                    </Text>
                  </View>

                  <ScalePressable
                    style={styles.swaggerBtn}
                    onPress={() => {
                      if (typeof window !== 'undefined' && window.open) {
                        window.open('/swagger.html', '_blank');
                      } else {
                        Alert.alert(
                          'Swagger API UI',
                          'Truy cập tài liệu Swagger tại:\nhttps://ltdd2nhom3.vercel.app/swagger.html'
                        );
                      }
                    }}
                    scaleTo={0.94}
                  >
                    <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                    <Text style={styles.swaggerBtnText}>Mở</Text>
                  </ScalePressable>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="refresh-circle-outline" size={18} color={COLORS.danger} />
                      <Text style={[styles.cardTitle, { color: COLORS.danger }]}>Khôi Phục Mặc Định</Text>
                    </View>
                    <Text style={styles.cardSubtitle}>
                      Xóa cache cục bộ và đưa danh sách cảm biến về mặc định
                    </Text>
                  </View>

                  <ScalePressable style={styles.resetCompactBtn} onPress={handleReset} scaleTo={0.94}>
                    <Ionicons name="refresh" size={14} color={COLORS.danger} />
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
    paddingTop: 14,
    paddingBottom: 28,
  },
  contentWide: {
    paddingHorizontal: 28,
    paddingTop: 20,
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
    padding: 15,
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
    marginTop: 3,
    lineHeight: 16,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
  ipFoundBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.successMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  ipFoundDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  ipFoundBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.success,
  },
  ipSearchingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ipSearchingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  ipFoundBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: SIZES.radiusSm,
    padding: 10,
    marginTop: 10,
  },
  ipFoundBoxLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  ipFoundBoxValue: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  applyIpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  applyIpBtnText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  ipWaitingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusSm,
    padding: 9,
    marginTop: 9,
  },
  ipWaitingBoxText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  saveLanBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '800',
  },
  guideHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  guideBody: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 6,
  },
  guideItem: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardSubtle,
    padding: 8,
    borderRadius: SIZES.radiusSm,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pinTagBox: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: '#FEE2E2',
  },
  pinTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.danger,
  },
  pinLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  swaggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: SIZES.radiusSm,
  },
  swaggerBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
  },
});
