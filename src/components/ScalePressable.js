import React, { useRef, useCallback } from 'react';
import { Animated, Pressable, Platform, StyleSheet } from 'react-native';

/**
 * Nút bấm phản hồi xúc giác mượt mà (Spring Scale) hỗ trợ đầy đủ Mobile và Web.
 * - Chuyển tiếp đầy đủ accessibilityRole / accessibilityState cho trình đọc màn hình.
 * - Bổ sung phản hồi hover/focus tinh tế trên Web và hỗ trợ phím Space cho role switch/tab.
 */
function ScalePressable({
  children,
  onPress,
  onLongPress,
  onKeyDown,
  style,
  containerStyle,
  hoverStyle,
  scaleTo = 0.96,
  disabled = false,
  hitSlop,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  ...rest
}) {
  // Giá trị hoạt ảnh thu phóng khi người dùng chạm hoặc nhấn
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const useNative = Platform.OS !== 'web';

  const handlePressIn = useCallback(() => {
    if (disabled) return;
    Animated.spring(scaleAnim, {
      toValue: scaleTo,
      useNativeDriver: useNative,
      speed: 45,
      bounciness: 4,
    }).start();
  }, [disabled, scaleAnim, scaleTo, useNative]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: useNative,
      speed: 35,
      bounciness: 6,
    }).start();
  }, [scaleAnim, useNative]);

  // Hỗ trợ phím Space trên Web cho các vai trò không phải button (switch, tab, radio)
  // vì RNW PressResponder mặc định chỉ kích hoạt phím Space với role="button"
  const handleKeyDown = useCallback(
    (event) => {
      if (onKeyDown) {
        onKeyDown(event);
      }
      if (Platform.OS !== 'web' || disabled) return;
      const key = event?.key || event?.nativeEvent?.key;
      const isSpace = key === ' ' || key === 'Spacebar';
      if (isSpace && accessibilityRole !== 'button') {
        if (typeof event.preventDefault === 'function') event.preventDefault();
        if (typeof event.stopPropagation === 'function') event.stopPropagation();
        if (onPress) onPress(event);
      }
    },
    [onKeyDown, disabled, accessibilityRole, onPress]
  );

  const mergedAccessibilityState = accessibilityState
    ? { ...accessibilityState, disabled: Boolean(disabled || accessibilityState.disabled) }
    : disabled
    ? { disabled: true }
    : undefined;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onKeyDown={Platform.OS === 'web' ? handleKeyDown : undefined}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={mergedAccessibilityState}
      style={containerStyle}
      {...rest}
    >
      {({ hovered }) => (
        <Animated.View
          style={[
            style,
            Platform.OS === 'web' && !disabled ? styles.webInteractive : null,
            Platform.OS === 'web' && disabled ? styles.webDisabled : null,
            Platform.OS === 'web' && hovered && !disabled
              ? hoverStyle || styles.webDefaultHover
              : null,
            { transform: [{ scale: scaleAnim }] },
          ]}
        >
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  webInteractive: {
    cursor: 'pointer',
    userSelect: 'none',
  },
  webDisabled: {
    cursor: 'not-allowed',
    userSelect: 'none',
  },
  webDefaultHover: {
    opacity: 0.92,
  },
});

export default React.memo(ScalePressable);
