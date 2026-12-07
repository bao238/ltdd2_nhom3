// Vercel Serverless Function: Điều khiển Bật / Tắt độc lập 3 đèn LED qua Cloud Firebase
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Chỉ chấp nhận phương thức POST' });
  }

  const firebaseUrl = 'https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app';
  const body = req.body || {};
  const { led, light, on, led_sound, led_pir, led_flame } = body;

  // Xây dựng gói cập nhật hỗ trợ cả 3 công tắc độc lập, bật/tắt tất cả và API cũ
  const patchData = {};

  if (led === 'all') {
    const allState = Boolean(on !== undefined ? on : light);
    patchData.light = allState;
    patchData.led_sound = allState;
    patchData.led_pir = allState;
    patchData.led_flame = allState;
  } else if (led === 'sound') {
    const nextState = Boolean(on !== undefined ? on : light);
    patchData.light = nextState;
    patchData.led_sound = nextState;
  } else if (led === 'pir') {
    patchData.led_pir = Boolean(on !== undefined ? on : led_pir);
  } else if (led === 'flame') {
    patchData.led_flame = Boolean(on !== undefined ? on : led_flame);
  } else {
    if (led_sound !== undefined) {
      patchData.led_sound = Boolean(led_sound);
      patchData.light = Boolean(led_sound);
    }
    if (led_pir !== undefined) {
      patchData.led_pir = Boolean(led_pir);
    }
    if (led_flame !== undefined) {
      patchData.led_flame = Boolean(led_flame);
    }
    if (Object.keys(patchData).length === 0) {
      const nextState = light !== undefined ? Boolean(light) : Boolean(on);
      patchData.light = nextState;
      patchData.led_sound = nextState;
    }
  }

  try {
    // 1. Gửi lệnh điều khiển vào hàng đợi Firebase để ESP32 nhận tức thì qua SSE
    await fetch(`${firebaseUrl}/smart_home/commands.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...patchData, cmdAt: Date.now() }),
    });

    // 2. Cập nhật song song lên telemetry để giao diện phản hồi ngay lập tức
    await fetch(`${firebaseUrl}/smart_home/telemetry.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patchData),
    });

    return res.status(200).json({
      success: true,
      ...patchData,
      timestamp: Date.now(),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi điều khiển đèn', details: error.message });
  }
}
