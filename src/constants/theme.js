// ====================================================================
// HỆ THỐNG THIẾT KẾ NHÀ THÔNG MINH TỐI GIẢN (MINIMALIST SMART HOME)
// Tông trung tính ấm, khoảng thở rộng, điểm nhấn ánh sáng & độ tương phản WCAG AA
// ====================================================================

export const COLORS = {
  // Màu chủ đạo tối giản (Obsidian / Slate mực đậm)
  primary: '#111827',
  primaryLight: '#374151',
  primaryDark: '#030712',
  primaryMuted: '#F3F4F6',
  primaryBorder: '#D1D5DB',

  // Màu nhấn chức năng (dùng tiết chế cho liên kết, focus & biểu đồ)
  accent: '#2563EB',
  accentMuted: '#EFF6FF',
  accentBorder: '#BFDBFE',

  secondary: '#0F766E',
  secondaryLight: '#14B8A6',
  secondaryMuted: '#F0FDFA',
  secondaryBorder: '#99F6E4',

  // Màu trạng thái ngữ nghĩa (chỉ bật nổi khi thiết bị hoạt động hoặc cảnh báo)
  success: '#059669',
  successLight: '#10B981',
  successMuted: '#ECFDF5',
  successBorder: '#A7F3D0',

  warning: '#D97706',
  warningLight: '#F59E0B',
  warningMuted: '#FFFBEB',
  warningBorder: '#FDE68A',

  danger: '#DC2626',
  dangerLight: '#EF4444',
  dangerMuted: '#FEF2F2',
  dangerBorder: '#FECACA',

  info: '#0284C7',
  infoLight: '#0EA5E9',
  infoMuted: '#F0F9FF',
  infoBorder: '#BAE6FD',

  // Màu riêng cho từng thiết bị nhà thông minh (nhẹ nhàng, tinh tế)
  lightWarm: '#D97706',
  lightWarmBg: '#FFFDF4',
  lightWarmBorder: '#FDE68A',
  lightWarmIconBg: '#FEF3C7',

  water: '#0284C7',
  waterLight: '#E0F2FE',
  sound: '#0F766E',
  soundLight: '#F0FDFA',
  temperature: '#E11D48',
  temperatureLight: '#FFF1F2',
  humidity: '#0284C7',
  humidityLight: '#F0F9FF',
  gate: '#111827',
  gateLight: '#F3F4F6',
  lightBulb: '#D97706',
  lightBulbBg: '#FEF3C7',
  flame: '#DC2626',
  flameLight: '#FEF2F2',
  motion: '#4F46E5',
  motionLight: '#EEF2FF',

  // Hệ màu bề mặt sạch, tinh giản kiểu Apple Home / Aqara
  background: '#F5F5F7',
  cardBg: '#FFFFFF',
  cardBgHover: '#FAFAFB',
  cardSubtle: '#F4F4F6',
  surface: '#FFFFFF',
  border: '#E8E8ED',
  borderLight: '#F1F1F4',
  borderFocus: '#2563EB',

  // Hệ màu chữ tối ưu độ tương phản đạt chuẩn WCAG AA trên nền trắng & nền xám nhạt
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  textInverse: '#FFFFFF',

  // Cơ bản
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(17, 24, 39, 0.42)',
};

export const SIZES = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  radiusSm: 10,
  radiusMd: 14,
  radiusLg: 20,
  radiusXl: 24,
  radiusFull: 9999,
  contentMaxWidth: 1040, // Độ rộng tối ưu giúp mắt dễ quét trên Desktop Web
  mobileMaxWidth: 520,   // Độ rộng tối đa cho modal trên màn hình lớn
};

export const SHADOWS = {
  small: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  medium: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 3,
  },
  large: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6,
  },
};
