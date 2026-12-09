import React, { useState, useEffect, useRef, useCallback } from 'react';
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
import ScalePressable from '../components/ScalePressable';
import ToggleSwitch from '../components/ToggleSwitch';

export default function GateScreen({ onNavigateTab }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const {
    gateState,
    toggleGate,
    updateGateMode,
    rfidInfo,
    rfidLabels,
    startRfidEnroll,
    stopRfidEnroll,
    addRfidCard,
    removeRfidCard,
    renameRfidCard,
    clearAllRfidCards,
    clearGateLogs,
  } = useIoT();

  const isOpen = gateState.isOpen;
  // Đọc trực tiếp độ trễ từ gateState để luôn đồng bộ khi khôi phục hoặc đổi ngữ cảnh
  const selectedDelay = gateState.autoCloseDelaySec || 10;
  const [showAllLogs, setShowAllLogs] = useState(false);

  // Trạng thái thao tác quản lý danh sách thẻ RFID động
  const [enrollNameInput, setEnrollNameInput] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualUid, setManualUid] = useState('');
  const [manualLabel, setManualLabel] = useState('');

  // Trạng thái đổi tên và xác nhận xóa 2 bước nội tuyến cho từng thẻ
  const [editingUid, setEditingUid] = useState(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState(null);
  const [confirmClearAllCards, setConfirmClearAllCards] = useState(false);

  // Biểu ngữ phản hồi nội tuyến cho các thao tác thẻ RFID (tự ẩn sau 3.5 giây)
  const [rfidFeedback, setRfidFeedback] = useState(null); // { type: 'success'|'error'|'info', text: string }
  const feedbackTimerRef = useRef(null);
  const lastSeenEnrollSeqRef = useRef(rfidInfo?.lastEnrollSeq || 0);

  const delays = [5, 10, 15, 30, 60];

  const cards = Array.isArray(rfidInfo?.cards) ? rfidInfo.cards : [];
  const maxCards = rfidInfo?.maxCards || 15;
  const isEnrolling = Boolean(rfidInfo?.enrolling);
  const enrollLeftSec = rfidInfo?.enrollLeftSec || 0;
  const lastUid = rfidInfo?.lastUid || '';
  const isLastUidUnregistered = Boolean(lastUid && !cards.includes(lastUid));

  // Hiển thị thông báo phản hồi ngắn gọn ngay trong khu vực quản lý thẻ
  const showRfidFeedback = useCallback((text, type = 'success') => {
    setRfidFeedback({ text, type });
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setRfidFeedback(null);
      feedbackTimerRef.current = null;
    }, 3500);
  }, []);

  // Dọn dẹp timer thông báo khi rời màn hình
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Tự gắn tên thẻ (nếu người dùng đã nhập sẵn) và báo thành công ngay khi ESP32 vừa học xong thẻ mới
  useEffect(() => {
    const seq = rfidInfo?.lastEnrollSeq || 0;
    const enrolledUid = rfidInfo?.lastEnrolledUid || '';
    if (seq > lastSeenEnrollSeqRef.current && enrolledUid) {
      lastSeenEnrollSeqRef.current = seq;
      const pendingName = enrollNameInput.trim();
      if (pendingName) {
        renameRfidCard(enrolledUid, pendingName);
        setEnrollNameInput('');
      }
      const displayLabel = pendingName || rfidLabels?.[enrolledUid];
      showRfidFeedback(
        `Đã đăng ký thành công thẻ ${displayLabel ? `${displayLabel} (${enrolledUid})` : enrolledUid}.`,
        'success'
      );
    } else if (seq < lastSeenEnrollSeqRef.current) {
      lastSeenEnrollSeqRef.current = seq;
    }
  }, [rfidInfo?.lastEnrollSeq, rfidInfo?.lastEnrolledUid, enrollNameInput, rfidLabels, renameRfidCard, showRfidFeedback]);

  const handleOpenAlerts = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Alerts');
  }, [onNavigateTab]);

  const handleOpenSettings = useCallback(() => {
    if (onNavigateTab) onNavigateTab('Settings');
  }, [onNavigateTab]);

  const handleSelectDelay = (sec) => {
    updateGateMode('Auto-Close', sec);
  };

  const handleToggleAutoClose = (nextEnabled) => {
    const newMode = nextEnabled ? 'Auto-Close' : 'Manual';
    updateGateMode(newMode, selectedDelay);
  };

  // Bật hoặc hủy chế độ quẹt học thẻ mới trên đầu đọc RC522
  const handleToggleEnroll = () => {
    if (isEnrolling) {
      stopRfidEnroll();
      showRfidFeedback('Đã tắt chế độ chờ quẹt học thẻ.', 'info');
      return;
    }
    setShowManualForm(false);
    setConfirmClearAllCards(false);
    const res = startRfidEnroll(enrollNameInput);
    if (!res.ok) {
      showRfidFeedback(res.error || 'Không thể bật chế độ học thẻ.', 'error');
      return;
    }
    showRfidFeedback('Đã bật chế độ học thẻ (30s). Hãy đưa thẻ mới vào đầu đọc RC522.', 'info');
  };

  // Duyệt nhanh thẻ lạ vừa quẹt trên đầu đọc RC522 thành thẻ hợp lệ
  const handleQuickRegisterLastUid = () => {
    if (!lastUid) return;
    const res = addRfidCard(lastUid, '');
    if (!res.ok) {
      showRfidFeedback(res.error || 'Không thể đăng ký thẻ này.', 'error');
      return;
    }
    showRfidFeedback(`Đã thêm nhanh thẻ ${res.uid} vào danh sách mở cổng.`, 'success');
  };

  // Thêm thẻ mới bằng cách nhập mã UID thủ công
  const handleAddManualCard = () => {
    const res = addRfidCard(manualUid, manualLabel);
    if (!res.ok) {
      showRfidFeedback(res.error || 'Mã UID không hợp lệ.', 'error');
      return;
    }
    setManualUid('');
    setManualLabel('');
    setShowManualForm(false);
    showRfidFeedback(`Đã gửi lệnh đăng ký thẻ ${res.uid} tới ESP32.`, 'success');
  };

  // Bắt đầu đổi tên hiển thị cho 1 thẻ đã lưu
  const handleStartRename = (uid) => {
    setConfirmDeleteUid(null);
    setEditingUid(uid);
    setEditingLabel(rfidLabels?.[uid] || '');
  };

  // Lưu tên mới cho thẻ RFID
  const handleSaveRename = (uid) => {
    renameRfidCard(uid, editingLabel);
    setEditingUid(null);
    setEditingLabel('');
    showRfidFeedback(`Đã cập nhật tên cho thẻ ${uid}.`, 'success');
  };

  // Xác nhận xóa 1 thẻ cụ thể khỏi ESP32 và danh sách App
  const handleConfirmRemoveCard = (uid) => {
    removeRfidCard(uid);
    setConfirmDeleteUid(null);
    if (editingUid === uid) setEditingUid(null);
    showRfidFeedback(`Đã xóa thẻ ${uid} khỏi danh sách mở cổng.`, 'info');
  };

  // Xác nhận xóa toàn bộ danh sách thẻ RFID
  const handleConfirmClearAllCards = () => {
    clearAllRfidCards();
    setConfirmClearAllCards(false);
    setConfirmDeleteUid(null);
    setEditingUid(null);
    showRfidFeedback('Đã xóa toàn bộ danh sách thẻ RFID trên ESP32.', 'info');
  };

  const handleClearLogs = () => {
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined'
          ? window.confirm('Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?')
          : true;
      if (ok && clearGateLogs) clearGateLogs();
    } else {
      Alert.alert('Xóa nhật ký cổng', 'Bạn có muốn xóa toàn bộ lịch sử đóng/mở cổng không?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: clearGateLogs },
      ]);
    }
  };

  const allLogs = gateState.logs || [];
  const displayedLogs = showAllLogs ? allLogs : allLogs.slice(0, 6);

  // Xác định nhãn và màu trạng thái cho huy hiệu RFID
  const rfidBadge = isEnrolling
    ? {
        text: `Đang học ${enrollLeftSec}s`,
        bg: COLORS.infoMuted,
        color: COLORS.info,
      }
    : lastUid
    ? rfidInfo.isValid
      ? { text: 'Hợp lệ', bg: COLORS.successMuted, color: COLORS.success }
      : { text: 'Từ chối', bg: COLORS.dangerMuted, color: COLORS.danger }
    : { text: 'Sẵn sàng', bg: COLORS.cardSubtle, color: COLORS.textSecondary };

  const feedbackStyle =
    rfidFeedback?.type === 'error'
      ? { bg: COLORS.dangerMuted, border: COLORS.dangerBorder, color: COLORS.danger, icon: 'alert-circle' }
      : rfidFeedback?.type === 'info'
      ? { bg: COLORS.infoMuted, border: COLORS.infoBorder, color: COLORS.info, icon: 'information-circle' }
      : { bg: COLORS.successMuted, border: COLORS.successBorder, color: COLORS.success, icon: 'checkmark-circle' };

  return (
    <View style={styles.container}>
      <Header
        title="Cổng ra vào"
        subtitle={isOpen ? 'Đang mở' : 'Đã khóa an toàn'}
        onOpenAlerts={handleOpenAlerts}
        onOpenSettings={handleOpenSettings}
      />

      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageInner}>
          <View style={[styles.topGrid, isWide && styles.topGridWide]}>
            {/* Cột trái: Điều khiển cổng chính cân bằng chiều cao với cột phải trên Desktop */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View
                style={[
                  styles.gateCard,
                  isWide && styles.gateCardWide,
                  isOpen && styles.gateCardOpen,
                ]}
              >
                <View>
                  <View style={styles.gateHeader}>
                    <View
                      style={[
                        styles.gateIconBox,
                        { backgroundColor: isOpen ? COLORS.warningLight : COLORS.cardSubtle },
                      ]}
                    >
                      <Ionicons
                        name={isOpen ? 'lock-open' : 'lock-closed'}
                        size={24}
                        color={isOpen ? COLORS.white : COLORS.textPrimary}
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.gateTitle}>
                        {isOpen ? 'Cổng đang mở' : 'Cổng đã khóa'}
                      </Text>
                      <Text style={styles.gateSub}>
                        {isOpen ? 'Nhấn nút bên dưới để khóa ngay' : 'Quẹt thẻ RFID hoặc nhấn để mở'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.gateMetaRow}>
                    <View style={styles.gateMetaItem}>
                      <Text style={styles.gateMetaLabel}>Chế độ</Text>
                      <Text style={styles.gateMetaValue} numberOfLines={1}>
                        {gateState.mode === 'Auto-Close' ? `Tự khóa ${selectedDelay}s` : 'Thủ công'}
                      </Text>
                    </View>
                    <View style={styles.gateMetaDivider} />
                    <View style={styles.gateMetaItem}>
                      <Text style={styles.gateMetaLabel}>Cập nhật gần nhất</Text>
                      <Text style={styles.gateMetaValue} numberOfLines={1}>
                        {gateState.lastActionTime || '--'}
                      </Text>
                    </View>
                  </View>
                </View>

                <ScalePressable
                  style={[styles.gateActionBtn, isOpen && styles.gateActionBtnClose]}
                  onPress={() => toggleGate(isOpen ? 'Đóng qua App' : 'Mở qua App')}
                  scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={isOpen ? 'Khóa cổng ngay' : 'Mở cổng ra vào'}
                >
                  <Ionicons
                    name={isOpen ? 'lock-closed' : 'key-outline'}
                    size={17}
                    color={COLORS.white}
                  />
                  <Text style={styles.gateActionText}>{isOpen ? 'Khóa cổng' : 'Mở cổng'}</Text>
                </ScalePressable>
              </View>
            </View>

            {/* Cột phải: Cài đặt tự đóng & trạng thái quẹt thẻ RFID gần nhất */}
            <View style={[styles.gridCol, isWide && { flex: 1 }]}>
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.cardTitle}>Tự động đóng cổng</Text>
                    <Text style={styles.cardSub}>
                      {gateState.mode === 'Auto-Close'
                        ? `Tự khóa sau ${selectedDelay} giây`
                        : 'Đóng thủ công'}
                    </Text>
                  </View>

                  <ToggleSwitch
                    value={gateState.mode === 'Auto-Close'}
                    onValueChange={handleToggleAutoClose}
                    activeColor={COLORS.primary}
                    accessibilityLabel="Bật tắt tự động đóng cổng"
                  />
                </View>

                {gateState.mode === 'Auto-Close' && (
                  <View style={styles.delayRow}>
                    {delays.map(sec => (
                      <ScalePressable
                        key={sec}
                        containerStyle={{ flex: 1 }}
                        style={[styles.delayChip, selectedDelay === sec && styles.delayChipActive]}
                        onPress={() => handleSelectDelay(sec)}
                        scaleTo={0.95}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: selectedDelay === sec }}
                        accessibilityLabel={`Tự động đóng sau ${sec} giây`}
                      >
                        <Text
                          style={[
                            styles.delayChipText,
                            selectedDelay === sec && styles.delayChipTextActive,
                          ]}
                        >
                          {sec}s
                        </Text>
                      </ScalePressable>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Quét thẻ RFID gần nhất</Text>
                  <View style={[styles.rfidPill, { backgroundColor: rfidBadge.bg }]}>
                    <Text style={[styles.rfidPillText, { color: rfidBadge.color }]}>
                      {rfidBadge.text}
                    </Text>
                  </View>
                </View>

                <View style={styles.rfidStatsRow}>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Vừa quét</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {lastUid || '--'}
                    </Text>
                  </View>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thẻ đã lưu</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {cards.length}/{maxCards}
                    </Text>
                  </View>
                  <View style={styles.rfidStatBox}>
                    <Text style={styles.rfidStatLabel}>Thời gian</Text>
                    <Text style={styles.rfidStatValue} numberOfLines={1}>
                      {rfidInfo?.lastScanTime || '--'}
                    </Text>
                  </View>
                </View>

                {/* Gợi ý duyệt đăng ký 1 chạm nếu vừa quẹt 1 thẻ lạ chưa có trong danh sách */}
                {isLastUidUnregistered && (
                  <View style={styles.quickRegisterBanner}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quickRegisterTitle} numberOfLines={1}>
                        Thẻ mới chưa đăng ký: {lastUid}
                      </Text>
                      <Text style={styles.quickRegisterSub}>
                        Nhấn để cấp quyền mở cổng cho thẻ này
                      </Text>
                    </View>
                    <ScalePressable
                      style={styles.quickRegisterBtn}
                      onPress={handleQuickRegisterLastUid}
                      scaleTo={0.95}
                      accessibilityRole="button"
                      accessibilityLabel={`Đăng ký nhanh thẻ ${lastUid}`}
                    >
                      <Ionicons name="add" size={14} color={COLORS.white} />
                      <Text style={styles.quickRegisterBtnText}>Đăng ký</Text>
                    </ScalePressable>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* KHU VỰC QUẢN LÝ DANH SÁCH THẺ RFID ĐỘNG TRỰC TIẾP TRÊN APP */}
          <View style={styles.rfidManagerHeader}>
            <View style={styles.rfidTitleGroup}>
              <Text style={styles.sectionTitle}>Quản lý thẻ RFID</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>
                  {cards.length}/{maxCards} thẻ
                </Text>
              </View>
            </View>

            {cards.length > 0 && !confirmClearAllCards && (
              <ScalePressable
                onPress={() => setConfirmClearAllCards(true)}
                style={styles.deleteBtn}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Xóa toàn bộ thẻ RFID"
              >
                <Text style={styles.deleteBtnLabel}>Xóa hết thẻ</Text>
              </ScalePressable>
            )}
          </View>

          <View style={styles.rfidManagerCard}>
            {/* Biểu ngữ phản hồi thao tác đăng ký/xóa thẻ nội tuyến */}
            {rfidFeedback && (
              <View
                style={[
                  styles.feedbackBanner,
                  { backgroundColor: feedbackStyle.bg, borderColor: feedbackStyle.border },
                ]}
                accessibilityLiveRegion="polite"
              >
                <Ionicons name={feedbackStyle.icon} size={16} color={feedbackStyle.color} />
                <Text style={[styles.feedbackText, { color: feedbackStyle.color }]}>
                  {rfidFeedback.text}
                </Text>
                <ScalePressable
                  onPress={() => setRfidFeedback(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Đóng thông báo thẻ RFID"
                >
                  <Ionicons name="close" size={15} color={feedbackStyle.color} />
                </ScalePressable>
              </View>
            )}

            {/* 2 nút hành động chính: Quẹt học thẻ trực tiếp & Nhập mã UID thủ công */}
            <View style={styles.rfidActionRow}>
              <ScalePressable
                containerStyle={{ flex: 1.25 }}
                style={[styles.enrollBtn, isEnrolling && styles.enrollBtnActive]}
                onPress={handleToggleEnroll}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel={isEnrolling ? 'Hủy chờ quẹt học thẻ mới' : 'Quẹt học thẻ RFID mới'}
              >
                <Ionicons
                  name={isEnrolling ? 'close-circle-outline' : 'radio-outline'}
                  size={16}
                  color={COLORS.white}
                />
                <Text style={styles.enrollBtnText} numberOfLines={1}>
                  {isEnrolling ? `Hủy chờ quẹt (${enrollLeftSec}s)` : 'Quẹt học thẻ mới'}
                </Text>
              </ScalePressable>

              <ScalePressable
                containerStyle={{ flex: 1 }}
                style={[styles.manualBtn, showManualForm && styles.manualBtnActive]}
                onPress={() => {
                  setShowManualForm(prev => !prev);
                  setConfirmClearAllCards(false);
                }}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="Nhập mã UID thẻ RFID thủ công"
              >
                <Ionicons name="keypad-outline" size={15} color={COLORS.textPrimary} />
                <Text style={styles.manualBtnText} numberOfLines={1}>
                  Nhập mã UID
                </Text>
              </ScalePressable>
            </View>

            {/* Khung hướng dẫn khi ESP32 đang mở chế độ chờ quẹt học thẻ mới (30s) */}
            {isEnrolling && (
              <View style={styles.enrollActiveBox}>
                <View style={styles.enrollActiveTop}>
                  <View style={styles.enrollPulseDot} />
                  <Text style={styles.enrollActiveTitle}>
                    Đưa thẻ mới vào đầu đọc RC522 trong {enrollLeftSec} giây
                  </Text>
                </View>
                <TextInput
                  style={styles.rfidInput}
                  value={enrollNameInput}
                  onChangeText={setEnrollNameInput}
                  placeholder="Tên thẻ tùy chọn (VD: Thẻ Bố, Thẻ Xe)..."
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={32}
                />
              </View>
            )}

            {/* Form nhập tay mã UID thẻ RFID */}
            {showManualForm && (
              <View style={styles.manualFormBox}>
                <View style={[styles.manualInputRow, isWide && styles.manualInputRowWide]}>
                  <TextInput
                    style={[styles.rfidInput, isWide && { flex: 1 }]}
                    value={manualUid}
                    onChangeText={setManualUid}
                    placeholder="Mã UID HEX (VD: A1B2C3D4)"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={20}
                  />
                  <TextInput
                    style={[styles.rfidInput, isWide && { flex: 1 }]}
                    value={manualLabel}
                    onChangeText={setManualLabel}
                    placeholder="Tên thẻ (tùy chọn, VD: Thẻ Mẹ)"
                    placeholderTextColor={COLORS.textMuted}
                    maxLength={32}
                  />
                </View>
                <View style={styles.inlineBtnRow}>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.secondaryCompactBtn}
                    onPress={() => {
                      setShowManualForm(false);
                      setManualUid('');
                      setManualLabel('');
                    }}
                    scaleTo={0.97}
                  >
                    <Text style={styles.secondaryCompactText}>Hủy</Text>
                  </ScalePressable>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.primaryCompactBtn}
                    onPress={handleAddManualCard}
                    scaleTo={0.97}
                  >
                    <Text style={styles.primaryCompactText}>Lưu thẻ mới</Text>
                  </ScalePressable>
                </View>
              </View>
            )}

            {/* Hộp xác nhận 2 bước khi xóa toàn bộ danh sách thẻ */}
            {confirmClearAllCards && (
              <View style={styles.confirmClearBox}>
                <Text style={styles.confirmClearText}>
                  Xóa tất cả {cards.length} thẻ RFID? Sau khi xóa sẽ không thể mở cổng bằng thẻ cho tới khi đăng ký thẻ mới.
                </Text>
                <View style={styles.inlineBtnRow}>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.secondaryCompactBtn}
                    onPress={() => setConfirmClearAllCards(false)}
                    scaleTo={0.97}
                  >
                    <Text style={styles.secondaryCompactText}>Hủy</Text>
                  </ScalePressable>
                  <ScalePressable
                    containerStyle={{ flex: 1 }}
                    style={styles.dangerCompactBtn}
                    onPress={handleConfirmClearAllCards}
                    scaleTo={0.97}
                  >
                    <Text style={styles.primaryCompactText}>Xác nhận xóa hết</Text>
                  </ScalePressable>
                </View>
              </View>
            )}

            {/* Danh sách động tất cả các thẻ RFID đang có quyền mở cổng */}
            <View style={styles.cardListWrap}>
              {cards.length === 0 ? (
                <View style={styles.emptyCardList}>
                  <Ionicons name="card-outline" size={24} color={COLORS.textMuted} />
                  <Text style={styles.emptyText}>
                    Chưa có thẻ RFID nào. Nhấn "Quẹt học thẻ mới" hoặc "Nhập mã UID" để đăng ký.
                  </Text>
                </View>
              ) : (
                cards.map((uid, index) => {
                  const cardName = rfidLabels?.[uid] || `Thẻ cổng #${index + 1}`;
                  const isEditing = editingUid === uid;
                  const isConfirmingDel = confirmDeleteUid === uid;
                  const isLastItem = index === cards.length - 1;

                  return (
                    <View
                      key={uid}
                      style={[styles.rfidListRow, isLastItem && { borderBottomWidth: 0 }]}
                    >
                      {isEditing ? (
                        <View style={styles.renameInlineWrap}>
                          <TextInput
                            style={[styles.rfidInput, { flex: 1 }]}
                            value={editingLabel}
                            onChangeText={setEditingLabel}
                            placeholder={`Tên mới cho ${uid}`}
                            placeholderTextColor={COLORS.textMuted}
                            maxLength={32}
                            autoFocus
                          />
                          <ScalePressable
                            style={styles.saveTinyBtn}
                            onPress={() => handleSaveRename(uid)}
                            scaleTo={0.95}
                          >
                            <Text style={styles.saveTinyBtnText}>Lưu</Text>
                          </ScalePressable>
                          <ScalePressable
                            style={styles.cancelTinyBtn}
                            onPress={() => setEditingUid(null)}
                            scaleTo={0.95}
                          >
                            <Text style={styles.cancelTinyBtnText}>Hủy</Text>
                          </ScalePressable>
                        </View>
                      ) : (
                        <>
                          <View style={styles.cardRowIcon}>
                            <Ionicons name="card-outline" size={17} color={COLORS.textPrimary} />
                          </View>

                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.cardRowName} numberOfLines={1}>
                              {cardName}
                            </Text>
                            <Text style={styles.cardRowUid} numberOfLines={1}>
                              UID: {uid}
                            </Text>
                          </View>

                          {isConfirmingDel ? (
                            <View style={styles.rowActionGroup}>
                              <ScalePressable
                                style={styles.cancelTinyBtn}
                                onPress={() => setConfirmDeleteUid(null)}
                                scaleTo={0.95}
                              >
                                <Text style={styles.cancelTinyBtnText}>Hủy</Text>
                              </ScalePressable>
                              <ScalePressable
                                style={styles.dangerTinyBtn}
                                onPress={() => handleConfirmRemoveCard(uid)}
                                scaleTo={0.95}
                              >
                                <Text style={styles.saveTinyBtnText}>Xóa</Text>
                              </ScalePressable>
                            </View>
                          ) : (
                            <View style={styles.rowActionGroup}>
                              <ScalePressable
                                style={styles.iconActionBtn}
                                onPress={() => handleStartRename(uid)}
                                scaleTo={0.92}
                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                accessibilityRole="button"
                                accessibilityLabel={`Đổi tên thẻ ${cardName}`}
                              >
                                <Ionicons name="create-outline" size={16} color={COLORS.textSecondary} />
                              </ScalePressable>
                              <ScalePressable
                                style={[styles.iconActionBtn, styles.iconDeleteBtn]}
                                onPress={() => {
                                  setEditingUid(null);
                                  setConfirmDeleteUid(uid);
                                }}
                                scaleTo={0.92}
                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                accessibilityRole="button"
                                accessibilityLabel={`Xóa thẻ ${cardName}`}
                              >
                                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                              </ScalePressable>
                            </View>
                          )}
                        </>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </View>

          {/* Nhật ký đóng/mở cổng */}
          <View style={styles.logHeader}>
            <Text style={styles.sectionTitle}>Nhật ký ra vào ({allLogs.length})</Text>
            <View style={styles.logActions}>
              {allLogs.length > 6 && (
                <ScalePressable
                  onPress={() => setShowAllLogs(!showAllLogs)}
                  style={styles.textBtn}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={showAllLogs ? 'Thu gọn nhật ký cổng' : 'Xem tất cả nhật ký cổng'}
                >
                  <Text style={styles.textBtnLabel}>{showAllLogs ? 'Thu gọn' : 'Xem tất cả'}</Text>
                </ScalePressable>
              )}
              {allLogs.length > 0 && (
                <ScalePressable
                  onPress={handleClearLogs}
                  style={styles.deleteBtn}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel="Xóa toàn bộ nhật ký cổng"
                >
                  <Text style={styles.deleteBtnLabel}>Xóa</Text>
                </ScalePressable>
              )}
            </View>
          </View>

          <View style={styles.logsCard}>
            {allLogs.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Chưa có lượt đóng/mở cổng nào.</Text>
              </View>
            ) : (
              displayedLogs.map((log, idx) => {
                // Kiểm tra kiểu chuỗi an toàn tránh lỗi runtime nếu log khôi phục bị thiếu trường action
                const actionLabel = String(log?.action || 'Cập nhật cổng');
                const isLogOpen = actionLabel.includes('Mở');
                const isLast = idx === displayedLogs.length - 1;
                return (
                  <View key={log?.id || idx} style={[styles.logRow, isLast && { borderBottomWidth: 0 }]}>
                    <View
                      style={[
                        styles.logDot,
                        { backgroundColor: isLogOpen ? COLORS.warningLight : COLORS.success },
                      ]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logAction}>{actionLabel}</Text>
                      <Text style={styles.logMethod}>
                        {typeof log?.method === 'string' ? log.method : 'Điều khiển qua App'}
                      </Text>
                    </View>
                    <View style={styles.logTimeWrap}>
                      <Text style={styles.logTime}>{log?.time || '--'}</Text>
                      <Text style={styles.logDate}>{log?.date || 'Hôm nay'}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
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
  topGrid: {
    gap: 12,
    marginBottom: 20,
  },
  topGridWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
  },
  gridCol: {
    gap: 12,
  },
  gateCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusXl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 18,
    ...SHADOWS.small,
  },
  gateCardWide: {
    flex: 1,
    justifyContent: 'space-between',
  },
  gateCardOpen: {
    backgroundColor: COLORS.lightWarmBg,
    borderColor: COLORS.lightWarmBorder,
  },
  gateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  gateIconBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  gateSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  gateMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  gateMetaItem: {
    flex: 1,
  },
  gateMetaDivider: {
    width: 1,
    height: 26,
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
  gateMetaLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  gateMetaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gateActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 14,
    minHeight: 48,
  },
  gateActionBtnClose: {
    backgroundColor: COLORS.danger,
  },
  gateActionText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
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
  delayRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  delayChip: {
    paddingVertical: 9,
    minHeight: 36,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delayChipActive: {
    backgroundColor: COLORS.primary,
  },
  delayChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  delayChipTextActive: {
    color: COLORS.white,
  },
  rfidPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
  },
  rfidPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  rfidStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  rfidStatBox: {
    flex: 1,
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  rfidStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  rfidStatValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  // Gợi ý đăng ký nhanh thẻ lạ vừa quẹt
  quickRegisterBanner: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.warningMuted,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: SIZES.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quickRegisterTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickRegisterSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  quickRegisterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: SIZES.radiusFull,
  },
  quickRegisterBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  // Khu vực quản lý danh sách thẻ RFID động
  rfidManagerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  rfidTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: SIZES.radiusFull,
  },
  countPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rfidManagerCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 22,
    gap: 12,
    ...SHADOWS.small,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: SIZES.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  rfidActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  enrollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 11,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  enrollBtnActive: {
    backgroundColor: COLORS.info,
  },
  enrollBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 11,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  manualBtnActive: {
    borderColor: COLORS.primary,
  },
  manualBtnText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  enrollActiveBox: {
    backgroundColor: COLORS.infoMuted,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    gap: 9,
  },
  enrollActiveTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  enrollPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.info,
  },
  enrollActiveTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.info,
  },
  manualFormBox: {
    backgroundColor: COLORS.cardSubtle,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    gap: 10,
  },
  manualInputRow: {
    gap: 8,
  },
  manualInputRowWide: {
    flexDirection: 'row',
  },
  rfidInput: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  inlineBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryCompactBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  primaryCompactText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  secondaryCompactBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  secondaryCompactText: {
    color: COLORS.textPrimary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  dangerCompactBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.danger,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
  },
  confirmClearBox: {
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    gap: 10,
  },
  confirmClearText: {
    fontSize: 12.5,
    color: COLORS.danger,
    fontWeight: '600',
    lineHeight: 18,
  },
  cardListWrap: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: 4,
  },
  emptyCardList: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 6,
  },
  rfidListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  cardRowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardRowName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardRowUid: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  rowActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDeleteBtn: {
    backgroundColor: COLORS.dangerMuted,
  },
  renameInlineWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  saveTinyBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: SIZES.radiusSm,
  },
  dangerTinyBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: SIZES.radiusSm,
  },
  saveTinyBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  cancelTinyBtn: {
    backgroundColor: COLORS.cardSubtle,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: SIZES.radiusSm,
  },
  cancelTinyBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  // Nhật ký đóng/mở cổng
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  logActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  textBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.dangerMuted,
  },
  deleteBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.danger,
  },
  logsCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  logAction: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  logMethod: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  logTimeWrap: {
    alignItems: 'flex-end',
  },
  logTime: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  logDate: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
