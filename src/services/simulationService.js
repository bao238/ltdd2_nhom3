import { SENSOR_TYPES } from '../constants/initialSensors';

/**
 * Tạo biến động dữ liệu cảm biến mượt mà và ổn định cho Chế độ Mô phỏng.
 * Đảm bảo cảm biến nhị phân/an ninh (Lửa, Chuyển động) không tự trôi gây báo động giả.
 */
export function simulateSensorStep(sensors) {
  return sensors.map(sensor => {
    let newVal = sensor.value;
    let newStatus = sensor.status;
    let isDetected = sensor.isDetected;

    switch (sensor.type) {
      case SENSOR_TYPES.TEMPERATURE: {
        // Nhiệt độ biến thiên nhẹ +/- 0.2°C mỗi chu kỳ mô phỏng
        const delta = (Math.random() - 0.5) * 0.4;
        newVal = Math.round((Number(newVal) + delta) * 10) / 10;
        // Giữ trong dải 22°C - 38°C ở chế độ mô phỏng bình thường
        newVal = Math.max(22, Math.min(38, newVal));

        if (newVal >= sensor.dangerThreshold) {
          newStatus = 'Quá nhiệt!';
        } else if (newVal >= sensor.warningThreshold) {
          newStatus = 'Hơi nóng';
        } else if (newVal < 25) {
          newStatus = 'Mát mẻ';
        } else {
          newStatus = 'Dễ chịu';
        }
        break;
      }

      case SENSOR_TYPES.HUMIDITY: {
        // Độ ẩm biến thiên nhẹ +/- 1%, giới hạn trong khoảng [45, 92]% để phản ánh sát thực tế
        const delta = Math.floor((Math.random() - 0.5) * 3);
        newVal = Math.max(45, Math.min(92, Math.round(Number(newVal) + delta)));

        if (newVal >= sensor.dangerThreshold) {
          newStatus = 'Độ ẩm quá cao';
        } else if (newVal >= sensor.warningThreshold) {
          newStatus = 'Khá ẩm';
        } else if (newVal < 50) {
          newStatus = 'Khô ráo';
        } else {
          newStatus = 'Lý tưởng';
        }
        break;
      }

      case SENSOR_TYPES.FLAME: {
        // Giữ nguyên trạng thái cảm biến lửa, tuyệt đối không trôi ngẫu nhiên gây báo cháy giả
        const dangerLimit = Number.isFinite(Number(sensor.dangerThreshold))
          ? Number(sensor.dangerThreshold)
          : 1000;
        const currentNum = Number(sensor.value) || 0;
        const isFire = currentNum >= dangerLimit;
        newVal = isFire ? currentNum : 0;
        isDetected = isFire;
        newStatus = isFire ? 'Phát hiện LỬA!' : 'An toàn';
        break;
      }

      case SENSOR_TYPES.MOTION: {
        // Giữ ổn định trạng thái nhị phân 0/1 của PIR, chỉ đổi khi người dùng bấm nút test mô phỏng
        const hasMotion = Number(sensor.value) >= 1;
        newVal = hasMotion ? 1 : 0;
        isDetected = hasMotion;
        newStatus = hasMotion ? 'Có chuyển động' : 'Yên tĩnh';
        break;
      }

      case SENSOR_TYPES.SOUND: {
        // Âm thanh dB dao động nền 35-65 dB, thỉnh thoảng có đỉnh tiếng nói 65-90 dB
        const isSpike = Math.random() < 0.15;
        if (isSpike) {
          newVal = Math.floor(65 + Math.random() * 25);
        } else {
          const delta = (Math.random() - 0.5) * 6;
          newVal = Math.round(Number(newVal) + delta);
          newVal = Math.max(35, Math.min(65, newVal));
        }

        if (newVal >= sensor.dangerThreshold) {
          newStatus = 'Báo động ồn!';
        } else if (newVal >= sensor.warningThreshold) {
          newStatus = 'Ồn ào';
        } else if (newVal < 50) {
          newStatus = 'Yên tĩnh';
        } else {
          newStatus = 'Bình thường';
        }
        break;
      }

      case SENSOR_TYPES.WATER: {
        // Cảm biến nước mặc định 0 trừ khi đang có nước
        if (Number(sensor.value) > 0) {
          const delta = (Math.random() - 0.5) * 4;
          newVal = Math.max(0, Math.min(100, Math.round(Number(newVal) + delta)));
        }
        isDetected = newVal > 5;
        if (newVal >= sensor.dangerThreshold) {
          newStatus = 'Báo động ngập!';
        } else if (newVal >= sensor.warningThreshold) {
          newStatus = 'Có nước ẩm';
        } else {
          newStatus = 'Khô ráo an toàn';
        }
        break;
      }

      case SENSOR_TYPES.GAS: {
        // Khí gas dao động nhẹ trong ngưỡng an toàn trừ khi tăng cao
        const delta = (Math.random() - 0.5) * 8;
        newVal = Math.max(sensor.min, Math.min(sensor.max, Math.round(Number(newVal) + delta)));
        if (newVal >= sensor.dangerThreshold) newStatus = 'Khí rò rỉ nguy hiểm!';
        else if (newVal >= sensor.warningThreshold) newStatus = 'Cảnh báo nồng độ';
        else newStatus = 'An toàn';
        break;
      }

      case SENSOR_TYPES.LIGHT: {
        // Cảm biến ánh sáng LDR dùng ngưỡng đảo (giá trị càng thấp trời càng tối)
        const delta = (Math.random() - 0.5) * 20;
        newVal = Math.max(sensor.min, Math.min(sensor.max, Math.round(Number(newVal) + delta)));
        if (newVal <= sensor.dangerThreshold) newStatus = 'Rất tối';
        else if (newVal <= sensor.warningThreshold) newStatus = 'Ánh sáng yếu';
        else newStatus = 'Đủ sáng';
        break;
      }

      case SENSOR_TYPES.SOIL: {
        // Độ ẩm đất dùng ngưỡng đảo (giá trị thấp nghĩa là đất khô)
        const delta = (Math.random() - 0.5) * 2;
        newVal = Math.max(sensor.min, Math.min(sensor.max, Math.round(Number(newVal) + delta)));
        if (newVal <= sensor.dangerThreshold) newStatus = 'Đất khô cằn - Cần tưới';
        else if (newVal <= sensor.warningThreshold) newStatus = 'Độ ẩm thấp';
        else newStatus = 'Đất đủ ẩm';
        break;
      }

      default: {
        // Cảm biến tùy chọn do người dùng tự thêm: hỗ trợ cả ngưỡng thuận và ngưỡng đảo
        const minBound = Number.isFinite(Number(sensor.min)) ? Number(sensor.min) : 0;
        const maxBound = Number.isFinite(Number(sensor.max)) ? Number(sensor.max) : 100;
        const range = maxBound - minBound || 100;
        const delta = (Math.random() - 0.5) * (range * 0.05);
        newVal = Math.max(minBound, Math.min(maxBound, Math.round((Number(newVal) + delta) * 10) / 10));

        const warnVal = Number(sensor.warningThreshold);
        const dangerVal = Number(sensor.dangerThreshold);
        const isInverted = Number.isFinite(warnVal) && Number.isFinite(dangerVal) && dangerVal < warnVal;

        if (isInverted) {
          if (newVal <= dangerVal) newStatus = 'Vượt ngưỡng!';
          else if (newVal <= warnVal) newStatus = 'Cảnh báo';
          else newStatus = 'Bình thường';
        } else {
          if (Number.isFinite(dangerVal) && newVal >= dangerVal) newStatus = 'Vượt ngưỡng!';
          else if (Number.isFinite(warnVal) && newVal >= warnVal) newStatus = 'Cảnh báo';
          else newStatus = 'Bình thường';
        }
        break;
      }
    }

    // Lưu lịch sử 10 điểm gần nhất cho biểu đồ mini
    const currentHistory = Array.isArray(sensor.history) ? sensor.history : [];
    const updatedHistory = [...currentHistory.slice(-9), newVal];

    return {
      ...sensor,
      value: newVal,
      status: newStatus,
      isDetected,
      history: updatedHistory,
    };
  });
}
