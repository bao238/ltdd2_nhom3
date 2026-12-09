import React, { useEffect, useRef, useCallback } from 'react';
import { Animated, Pressable, View, Platform, StyleSheet } from 'react-native';

/**
 * Công tắc gạt tối giản theo phong cách Smart Home (iOS / HomeKit).
 * - Hỗ trợ prop `nonInteractive` để hiển thị thuần trực quan khi nằm bên trong thẻ bấm lớn,
 *   tránh lồng 2 phần tử tương tác gây trùng Tab stop và vi phạm chuẩn WCAG 4.1.2.
 * - Khi tương tác trực tiếp (`nonInteractive={false}`), hỗ trợ phím Space trên Web và hover mượt.
 */
function ToggleSwitch({
  value = false,
  onValueChange,
  activeColor = '#F59E0B',
  inactiveColor = '#E2E4E9',
  disabled = false,
  size = 'md',
  accessibilityLabel,
  nonInteractive = false,
}) {
  // Giá trị hoạt ảnh từ 0 (tắt) đến 1 (bật)
  const animVal = useRef(new Animated.Value(value ? 1 : 0)).current;
  const useNative = Platform.OS !== 'web';

  // Kích thước linh hoạt cho từng ngữ cảnh: xs (ô đèn gọn mobile), sm (ô lưới), md (cài đặt)
  const dimensions =
    size === 'xs'
      ? { width: 34, height: 20, thumb: 14, padding: 3 }
      : size === 'sm'
      ? { width: 42, height: 24, thumb: 18, padding: 3 }
      : { width: 50, height: 28, thumb: 22, padding: 3 };

  const travelDistance = dimensions.width - dimensions.thumb - dimensions.padding * 2;

  useEffect(() => {
    Animated.spring(animVal, {
      toValue: value ? 1 : 0,
      useNativeDriver: useNative,
      speed: 28,
      bounciness: 5,
    }).start();
  }, [value, animVal, useNative]);

  const translateX = animVal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, travelDistance],
  });

  const handlePress = useCallback(
    (event) => {
      // Ngăn sự kiện bấm lan ra thẻ cha nếu vẫn được đặt trong container có onPress
      if (event && typeof event.stopPropagation === 'function') {
        event.stopPropagation();
      }
      if (!disabled && onValueChange) {
        onValueChange(!value);
      }
    },
    [disabled, onValueChange, value]
  );

  // Hỗ trợ phím Space trên Web vì RNW mặc định chỉ kích hoạt Space cho role="button"
  const handleKeyDown = useCallback(
    (event) => {
      if (Platform.OS !== 'web' || disabled) return;
      const key = event?.key || event?.nativeEvent?.key;
      if (key === ' ' || key === 'Spacebar') {
        if (typeof event.preventDefault === 'function') event.preventDefault();
        if (typeof event.stopPropagation === 'function') event.stopPropagation();
        if (onValueChange) onValueChange(!value);
      }
    },
    [disabled, onValueChange, value]
  );

  const trackDynamicStyle = {
    width: dimensions.width,
    height: dimensions.height,
    borderRadius: dimensions.height / 2,
    padding: dimensions.padding,
    backgroundColor: value ? activeColor : inactiveColor,
    opacity: disabled ? 0.5 : 1,
  };

  const thumbNode = (
    <Animated.View
      style={[
        styles.thumb,
        {
          width: dimensions.thumb,
          height: dimensions.thumb,
          borderRadius: dimensions.thumb / 2,
          transform: [{ translateX }],
        },
      ]}
    />
  );

  // Chế độ chỉ hiển thị trạng thái (dùng bên trong thẻ ScalePressable mang role="switch")
  if (nonInteractive) {
    return (
      <View pointerEvents="none" style={[styles.track, trackDynamicStyle]}>
        {thumbNode}
      </View>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      onKeyDown={Platform.OS === 'web' ? handleKeyDown : undefined}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      style={({ hovered }) => [
        styles.track,
        trackDynamicStyle,
        Platform.OS === 'web' && !disabled ? styles.webInteractive : null,
        Platform.OS === 'web' && disabled ? styles.webDisabled : null,
        Platform.OS === 'web' && hovered && !disabled ? styles.webHover : null,
      ]}
    >
      {thumbNode}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    justifyContent: 'center',
  },
  thumb: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.16,
    shadowRadius: 3,
    elevation: 2,
  },
  webInteractive: {
    cursor: 'pointer',
    userSelect: 'none',
  },
  webDisabled: {
    cursor: 'not-allowed',
    userSelect: 'none',
  },
  webHover: {
    opacity: 0.9,
  },
});

export default React.memo(ToggleSwitch);
