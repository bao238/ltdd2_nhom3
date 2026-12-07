import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { SENSOR_PRESETS } from '../constants/initialSensors';
import { useIoT } from '../context/IoTContext';
import ScalePressable from './ScalePressable';

export default function AddSensorModal({ visible, onClose }) {
  const { addSensor } = useIoT();

  const [selectedPreset, setSelectedPreset] = useState(SENSOR_PRESETS[0]);
  const [name, setName] = useState(SENSOR_PRESETS[0].name);
  const [location, setLocation] = useState('Phòng khách');
  const [unit, setUnit] = useState(SENSOR_PRESETS[0].unit);
  const [min, setMin] = useState(String(SENSOR_PRESETS[0].min));
  const [max, setMax] = useState(String(SENSOR_PRESETS[0].max));
  const [warningThreshold, setWarningThreshold] = useState(String(SENSOR_PRESETS[0].warningThreshold));
  const [dangerThreshold, setDangerThreshold] = useState(String(SENSOR_PRESETS[0].dangerThreshold));

  const handleSelectPreset = (preset) => {
    setSelectedPreset(preset);
    setName(preset.name);
    setUnit(preset.unit);
    setMin(String(preset.min));
    setMax(String(preset.max));
    setWarningThreshold(String(preset.warningThreshold));
    setDangerThreshold(String(preset.dangerThreshold));
  };

  const handleSave = () => {
    if (!name.trim()) return;

    addSensor({
      type: selectedPreset.type,
      name: name.trim(),
      location: location.trim() || 'Khu vực tự do',
      unit: unit.trim() || '',
      min: parseFloat(min) || 0,
      max: parseFloat(max) || 100,
      warningThreshold: parseFloat(warningThreshold) || 70,
      dangerThreshold: parseFloat(dangerThreshold) || 90,
      icon: selectedPreset.icon,
      color: selectedPreset.color,
      description: selectedPreset.description,
    });

    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Thêm cảm biến mới</Text>
              <Text style={styles.subtitle}>Mở rộng thiết bị cho ngôi nhà</Text>
            </View>
            <ScalePressable onPress={onClose} style={styles.closeBtn} scaleTo={0.9}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </ScalePressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Text style={styles.label}>Loại cảm biến</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetsRow}>
              {SENSOR_PRESETS.map((preset, index) => {
                const isSelected = selectedPreset.type === preset.type;
                return (
                  <ScalePressable
                    key={index}
                    style={[styles.presetChip, isSelected && styles.presetChipActive]}
                    onPress={() => handleSelectPreset(preset)}
                    scaleTo={0.96}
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
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="VD: Cảm biến Khí Gas MQ-2"
                placeholderTextColor={COLORS.textMuted}
              />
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
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </ScalePressable>

            <ScalePressable
              containerStyle={{ flex: 2 }}
              style={styles.submitBtn}
              onPress={handleSave}
              scaleTo={0.97}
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
    width: 32,
    height: 32,
    borderRadius: 16,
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
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.white,
  },
});
