import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { SENSOR_PRESETS } from '../constants/initialSensors';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

// Hàm chuyển chuỗi sang số an toàn, giữ nguyên giá trị 0 thay vì thay bằng giá trị mặc định
const parseNumberSafe = (raw, fallback) => {
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Hộp thoại thêm cảm biến mở rộng:
 * - Căn giữa dạng Dialog trên Desktop/Tablet (>= 768px) và Bottom Sheet trên Mobile.
 * - Hỗ trợ bấm nền tối để đóng, tự reset biểu mẫu khi mở lại và báo lỗi trực tiếp khi thiếu tên.
 */
export default function AddSensorModal({ visible, onClose }) {
  const { width } = useWindowDimensions();
  const isCenteredDialog = width >= 768;

  const { addSensor } = useIoT();

  const defaultPreset = SENSOR_PRESETS[0];
  const [selectedPreset, setSelectedPreset] = useState(defaultPreset);
  const [name, setName] = useState(defaultPreset.name);
  const [location, setLocation] = useState('Phòng khách');
  const [unit, setUnit] = useState(defaultPreset.unit);
  const [min, setMin] = useState(String(defaultPreset.min));
  const [max, setMax] = useState(String(defaultPreset.max));
  const [warningThreshold, setWarningThreshold] = useState(String(defaultPreset.warningThreshold));
  const [dangerThreshold, setDangerThreshold] = useState(String(defaultPreset.dangerThreshold));
  const [nameError, setNameError] = useState('');

  // Đặt lại biểu mẫu sạch sẽ mỗi khi hộp thoại được mở lại
  useEffect(() => {
    if (visible) {
      const initial = SENSOR_PRESETS[0];
      setSelectedPreset(initial);
      setName(initial.name);
      setLocation('Phòng khách');
      setUnit(initial.unit);
      setMin(String(initial.min));
      setMax(String(initial.max));
      setWarningThreshold(String(initial.warningThreshold));
      setDangerThreshold(String(initial.dangerThreshold));
      setNameError('');
    }
  }, [visible]);

  const handleSelectPreset = (preset) => {
    setSelectedPreset(preset);
    setName(preset.name);
    setUnit(preset.unit);
    setMin(String(preset.min));
    setMax(String(preset.max));
    setWarningThreshold(String(preset.warningThreshold));
    setDangerThreshold(String(preset.dangerThreshold));
    setNameError('');
  };

  const handleNameChange = (text) => {
    setName(text);
    if (nameError && text.trim()) {
      setNameError('');
    }
  };

  const isSubmitDisabled = !name.trim();

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('Vui lòng nhập tên hiển thị cho cảm biến.');
      return;
    }

    addSensor({
      type: selectedPreset.type,
      name: trimmedName,
      location: location.trim() || 'Khu vực tự do',
      unit: unit.trim(),
      min: parseNumberSafe(min, selectedPreset.min),
      max: parseNumberSafe(max, selectedPreset.max),
      warningThreshold: parseNumberSafe(warningThreshold, selectedPreset.warningThreshold),
      dangerThreshold: parseNumberSafe(dangerThreshold, selectedPreset.dangerThreshold),
      icon: selectedPreset.icon,
      color: selectedPreset.color,
      description: selectedPreset.description,
    });

    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType={isCenteredDialog ? 'fade' : 'slide'}
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.overlay, isCenteredDialog && styles.overlayCentered]}
      >
        {/* Lớp nền tối cho phép chạm bên ngoài để đóng nhanh hộp thoại */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Đóng hộp thoại thêm cảm biến"
        />

        <View style={[styles.sheet, isCenteredDialog && styles.sheetCentered]}>
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.title}>Thêm cảm biến mới</Text>
              <Text style={styles.subtitle}>Mở rộng thiết bị cho ngôi nhà</Text>
            </View>
            <ScalePressable
              onPress={onClose}
              style={styles.closeBtn}
              scaleTo={0.9}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Đóng"
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </ScalePressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Loại cảm biến</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.presetsRow}
              contentContainerStyle={styles.presetsContent}
            >
              {SENSOR_PRESETS.map((preset) => {
                const isSelected = selectedPreset.type === preset.type;
                return (
                  <ScalePressable
                    key={preset.type}
                    style={[styles.presetChip, isSelected && styles.presetChipActive]}
                    onPress={() => handleSelectPreset(preset)}
                    scaleTo={0.96}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={preset.name}
                  >
                    <Ionicons
                      name={preset.icon}
                      size={16}
                      color={isSelected ? COLORS.white : COLORS.textSecondary}
                    />
                    <Text style={[styles.presetText, isSelected && styles.presetTextActive]}>
                      {preset.name.split(' (')[0]}
                    </Text>
                  </ScalePressable>
                );
              })}
            </ScrollView>

            <View style={styles.group}>
              <Text style={styles.label}>Tên hiển thị</Text>
              <TextInput
                style={[styles.input, nameError ? styles.inputError : null]}
                value={name}
                onChangeText={handleNameChange}
                placeholder="VD: Cảm biến Khí Gas MQ-2"
                placeholderTextColor={COLORS.textMuted}
              />
              {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
            </View>

            <View style={styles.group}>
              <Text style={styles.label}>Vị trí lắp đặt</Text>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="VD: Nhà bếp, Phòng ngủ"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.group, { flex: 1 }]}>
                <Text style={styles.label}>Đơn vị</Text>
                <TextInput
                  style={styles.input}
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="ppm, lux, %"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <View style={[styles.group, { flex: 1 }]}>
                <Text style={styles.label}>Giá trị tối đa</Text>
                <TextInput
                  style={styles.input}
                  value={max}
                  onChangeText={setMax}
                  keyboardType="numeric"
                  placeholder="1000"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.group, { flex: 1 }]}>
                <Text style={styles.label}>Ngưỡng cảnh báo</Text>
                <TextInput
                  style={styles.input}
                  value={warningThreshold}
                  onChangeText={setWarningThreshold}
                  keyboardType="numeric"
                  placeholder="300"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <View style={[styles.group, { flex: 1 }]}>
                <Text style={styles.label}>Ngưỡng nguy hiểm</Text>
                <TextInput
                  style={styles.input}
                  value={dangerThreshold}
                  onChangeText={setDangerThreshold}
                  keyboardType="numeric"
                  placeholder="500"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <ScalePressable
              containerStyle={{ flex: 1 }}
              style={styles.cancelBtn}
              onPress={onClose}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Hủy thêm cảm biến"
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={{ flex: 2 }}
              style={[styles.submitBtn, isSubmitDisabled && styles.submitBtnDisabled]}
              onPress={handleSave}
              disabled={isSubmitDisabled}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Thêm thiết bị"
            >
              <Text style={styles.submitText}>Thêm thiết bị</Text>
            </ScalePressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  overlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: SIZES.mobileMaxWidth,
    alignSelf: 'center',
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: SIZES.radiusXl,
    borderTopRightRadius: SIZES.radiusXl,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
    maxHeight: '88%',
    ...SHADOWS.large,
  },
  sheetCentered: {
    borderRadius: SIZES.radiusXl,
    paddingTop: 22,
    paddingHorizontal: 22,
    paddingBottom: 22,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingBottom: 12,
  },
  presetsRow: {
    marginTop: 6,
    marginBottom: 14,
  },
  presetsContent: {
    paddingRight: 16,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 36,
    borderRadius: SIZES.radiusFull,
    backgroundColor: COLORS.cardSubtle,
    marginRight: 8,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
  },
  presetText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetTextActive: {
    color: COLORS.white,
  },
  group: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  input: {
    backgroundColor: COLORS.cardSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  errorText: {
    fontSize: 11.5,
    color: COLORS.danger,
    marginTop: 4,
    fontWeight: '500',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  cancelBtn: {
    paddingVertical: 12,
    borderRadius: SIZES.radiusMd,
    backgroundColor: COLORS.cardSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  submitBtn: {
    paddingVertical: 12,
    borderRadius: SIZES.radiusMd,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.white,
  },
});
