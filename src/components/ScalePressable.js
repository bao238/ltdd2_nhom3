import React, { useRef } from 'react';
import { Animated, Pressable, Platform } from 'react-native';

/**
 * Nút bấm phản hồi xúc giác mượt mà (Spring Scale) thay thế TouchableOpacity thô.
 * Loại bỏ độ trễ click trên Web và tạo cảm giác chạm chuẩn App di động iOS/Android.
 */
export default function ScalePressable({
  children,
  onPress,
  onLongPress,
  style,
  containerStyle,
  scaleTo = 0.96,
  disabled = false,
  hitSlop,
  accessibilityLabel,
}) {
  // Giá trị hoạt ảnh thu phóng khi người dùng chạm vào
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const useNative = Platform.OS !== 'web';

  const handlePressIn = () => {
    if (disabled) return;
    Animated.spring(scaleAnim, {
      toValue: scaleTo,
      useNativeDriver: useNative,
      speed: 45,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: useNative,
      speed: 35,
      bounciness: 6,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      style={[
        containerStyle,
        Platform.OS === 'web' && !disabled ? { cursor: 'pointer', userSelect: 'none' } : null,
      ]}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
