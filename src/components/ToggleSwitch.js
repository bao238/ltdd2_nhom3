import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Platform, StyleSheet } from 'react-native';

/**
 * Công tắc gạt tối giản theo phong cách Smart Home (iOS / HomeKit).
 * Hỗ trợ mượt mà trên cả Mobile (iOS/Android) và Web với hoạt ảnh trượt lò xo.
 */
export default function ToggleSwitch({
  value = false,
  onValueChange,
  activeColor = '#F59E0B',
  inactiveColor = '#E2E4E9',
  disabled = false,
  size = 'md',
  accessibilityLabel,
}) {
  // Giá trị hoạt ảnh từ 0 (tắt) đến 1 (bật)
  const animVal = useRef(new Animated.Value(value ? 1 : 0)).current;
  const useNative = Platform.OS !== 'web';

  const dimensions =
    size === 'sm'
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

  const handlePress = (event) => {
    // Ngăn sự kiện bấm lan ra thẻ cha nếu công tắc nằm bên trong 1 nút bấm lớn
    if (event && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
    if (!disabled && onValueChange) {
      onValueChange(!value);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.track,
        {
          width: dimensions.width,
          height: dimensions.height,
          borderRadius: dimensions.height / 2,
          padding: dimensions.padding,
          backgroundColor: value ? activeColor : inactiveColor,
          opacity: disabled ? 0.5 : 1,
        },
        Platform.OS === 'web' && !disabled ? { cursor: 'pointer', userSelect: 'none' } : null,
      ]}
    >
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
});
