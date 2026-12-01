// ====================================================================
// HỆ THỐNG THIẾT KẾ MOBILE SMART HOME (MODERN LIGHT • APPLE HOME STYLE)
// Tối ưu độ tương phản cao, bo góc mềm mại, đổ bóng tinh tế trên App & Web
// ====================================================================

export const COLORS = {
  // Màu thương hiệu chính (Brand & Primary)
  primary: '#2563EB',        // Xanh dương chủ đạo (Blue 600)
  primaryLight: '#3B82F6',   // Xanh sáng (Blue 500)
  primaryDark: '#1D4ED8',    // Xanh đậm (Blue 700)
  primaryMuted: '#EFF6FF',   // Nền tag xanh nhạt (Blue 50)
  primaryBorder: '#BFDBFE',  // Viền xanh nhạt (Blue 200)

  // Màu phụ trợ (Secondary & Accent)
  secondary: '#0D9488',      // Xanh ngọc (Teal 600)
  secondaryLight: '#14B8A6',
  secondaryMuted: '#F0FDFA',
  secondaryBorder: '#99F6E4',

  accent: '#4F46E5',         // Tím chàm (Indigo 600)
  accentMuted: '#EEF2FF',
  accentBorder: '#C7D2FE',

  // Màu trạng thái ngữ nghĩa (Semantic Status)
  success: '#059669',        // Xanh lá an toàn (Emerald 600)
  successLight: '#10B981',
  successMuted: '#ECFDF5',   // Nền xanh dịu (Emerald 50)
  successBorder: '#A7F3D0',

  warning: '#D97706',        // Cam vàng cảnh báo (Amber 600)
  warningLight: '#F59E0B',
  warningMuted: '#FFFBEB',   // Nền cảnh báo nhạt (Amber 50)
  warningBorder: '#FDE68A',

  danger: '#DC2626',         // Đỏ nguy hiểm (Red 600)
  dangerLight: '#EF4444',
  dangerMuted: '#FEF2F2',    // Nền đỏ nhạt (Red 50)
  dangerBorder: '#FECACA',

  info: '#0284C7',           // Xanh biển thông tin (Sky 600)
  infoLight: '#0EA5E9',
  infoMuted: '#F0F9FF',
  infoBorder: '#BAE6FD',

  // Màu riêng cho từng loại thiết bị & cảm biến
  water: '#0284C7',
  waterLight: '#E0F2FE',
  sound: '#DB2777',          // Hồng tím âm thanh (Pink 600)
  soundLight: '#FCE7F3',
  temperature: '#E11D48',    // Đỏ hồng nhiệt độ (Rose 600)
  temperatureLight: '#FFE4E6',
  humidity: '#0284C7',       // Xanh ẩm (Sky 600)
  humidityLight: '#E0F2FE',
  gate: '#4F46E5',           // Cổng an ninh (Indigo 600)
  gateLight: '#EEF2FF',
  lightBulb: '#CA8A04',      // Đèn chiếu sáng (Yellow 600)
  lightBulbBg: '#FEF9C3',
  flame: '#EA580C',          // Cảm biến lửa (Orange 600)
  flameLight: '#FFEDD5',
  motion: '#7C3AED',         // Chuyển động PIR (Violet 600)
  motionLight: '#EDE9FE',

  // Hệ màu nền sáng tinh tế kiểu iOS / Apple Home
  desktopBackdrop: '#E8EEF5', // Nền ngoài khung mobile khi xem trên trình duyệt PC
  background: '#F3F6FA',      // Nền chính bên trong App di động
  cardBg: '#FFFFFF',          // Nền thẻ Card trắng tinh khiết
  cardBgHover: '#F8FAFC',
  cardSubtle: '#F8FAFC',      // Nền khối con bên trong thẻ
  surface: '#FFFFFF',
  border: '#E5EAF2',          // Viền mảnh 1px tinh tế
  borderLight: '#F1F5F9',
  borderFocus: '#93C5FD',

  // Hệ màu chữ tương phản cao
  textPrimary: '#0F172A',     // Slate 900
  textSecondary: '#475569',   // Slate 600
  textMuted: '#64748B',       // Slate 500
  textInverse: '#FFFFFF',

  // Cơ bản
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(15, 23, 42, 0.45)',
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
  radiusMd: 16,
  radiusLg: 20,
  radiusXl: 26,
  radiusFull: 9999,
  mobileMaxWidth: 430, // Chiều rộng chuẩn của khung App di động trên Web Desktop
};

// Hiệu ứng bóng đổ mượt mà chuẩn Mobile App
export const SHADOWS = {
  small: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  medium: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
  },
  large: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
};
