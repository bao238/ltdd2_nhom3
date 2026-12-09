#include <Arduino.h>
#include <SPI.h>
#define MFRC522_SPICLOCK 4000000u // Ép xung nhịp bus SPI lên 4MHz siêu tốc cho RC522 (tối đa 10MHz theo chuẩn phần cứng)
#include <MFRC522.h>
#include <ESP32Servo.h>
#include <Preferences.h>
#include <DHT.h>
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <IRrecv.h>
#include <IRutils.h>

/*
  ======================================================================
  ĐỒ ÁN LẬP TRÌNH DI ĐỘNG (LTDD) - NHÓM 3 (BẢN TỐI ƯU HOÀN CHỈNH)
  - HỆ THỐNG SMART HOME & KIỂM SOÁT CỔNG RA VÀO (ESP32)
  - TÍCH HỢP CẢM BIẾN LỬA TRÊN GPIO 32 (ADC1_CH4)
  - TÍCH HỢP CẢM BIẾN CHUYỂN ĐỘNG PIR HC-SR501 (GPIO 17) -> TỰ ĐỘNG BẬT ĐÈN
  - TÍCH HỢP CẢM BIẾN ÂM THANH LM393 (GPIO 35 NGẮT, GPIO 34 ANALOG)
  - TÍNH NĂNG CLAP-SWITCH: VỖ TAY 1 CÁI BẬT ĐÈN, VỖ TAY 2 CÁI TẮT ĐÈN
  - ĐO CƯỜNG ĐỘ ÂM THANH CHUẨN DECIBEL (dB): VỖ TAY NHẢY VỌT 85-95 dB
  - TỐI ƯU ĐỘ NHẠY RFID: KÍCH ANTEN 43DB + HẠ NGƯỠNG LỌC + WUPA BẮT THẺ TỨC THÌ
  - DUAL-CORE: NHÂN 0 CHẠY MẠNG FIREBASE, NHÂN 1 CHẠY PHẦN CỨNG & LAN
  ======================================================================
*/

// ==================================================
// 1. KHAI BÁO CHÂN KẾT NỐI PHẦN CỨNG
// ==================================================
#define SS_PIN    5   // Chân SDA / SS của module RFID RC522
#define RST_PIN   26  // Chân Reset của RC522
#define SCK_PIN   18  // Chân SCK SPI
#define MOSI_PIN  23  // Chân MOSI SPI
#define MISO_PIN  19  // Chân MISO SPI

#define SERVO_PIN 13  // Chân điều khiển Servo SG90 mở đóng cổng
#define BUZZER_PIN 27 // Chân còi báo động / phản hồi âm thanh
#define DHT_PIN 4     // Chân tín hiệu cảm biến nhiệt độ - độ ẩm DHT11
#define DHT_TYPE DHT11

#define LED_PIN 2           // Đèn LED Onboard ESP32 (đồng bộ theo đèn nhà tổng GPIO 14)
#define LED_LUA_PIN 25      // Đèn LED riêng cho cảm biến lửa (Khuyên dùng LED Đỏ - nháy khi báo cháy)
#define LED_PIR_PIN 33      // Đèn LED riêng cho cảm biến chuyển động PIR (Khuyên dùng LED Vàng/Trắng)
#define LED_AM_THANH_PIN 14 // Đèn Nhà tổng dùng chung với cảm biến âm thanh (Vỗ tay 1/2 cái & App/Web)
#define IR_PIN 15           // Chân OUT của mắt thu hồng ngoại Remote IR
#define BTN_BOOT 0    // Nút nhấn BOOT tích hợp trên bo mạch ESP32
#define FLAME_PIN 32  // Chân tín hiệu cảm biến lửa (GPIO 32 - ADC1_CH4)
#define PIR_PIN 17    // Chân tín hiệu OUT cảm biến chuyển động PIR HC-SR501 (GPIO 17)
#define SOUND_DO_PIN 35 // Chân tín hiệu số DO cảm biến âm thanh LM393 (GPIO 35)
#define SOUND_AO_PIN 34 // Chân tín hiệu tương tự AO cảm biến âm thanh LM393 (GPIO 34 - ADC1_CH6)


#define ACTIVE_BUZZER 0 // 0: Passive Buzzer dùng tone(); 1: Active Buzzer dùng HIGH/LOW

// ==================================================
// 2. CẤU HÌNH WI-FI & FIREBASE
// ==================================================
const char* ssid = "Kim Khom";
const char* password = "08012005@";
const char* firebaseUrl = "https://ltdd-945a5-default-rtdb.asia-southeast1.firebasedatabase.app";

// ==================================================
// 3. KHỞI TẠO ĐỐI TƯỢNG NGOẠI VI
// ==================================================
MFRC522 rfid(SS_PIN, RST_PIN);
Servo servoCua;
Preferences boNho;
DHT dht(DHT_PIN, DHT_TYPE);
WebServer server(80); // Khởi động Web Server nội bộ cổng 80 cho mạng LAN Direct

IRrecv irrecv(IR_PIN);
decode_results irResults;
unsigned long thoiGianBamIR = 0;
const unsigned long IR_DEBOUNCE = 250; // Chống dội phím Remote IR 250ms

// ==================================================
// 4. BIẾN TRẠNG THÁI HỆ THỐNG
// ==================================================
const int MAX_THE_RFID = 15;                       // Số lượng thẻ RFID hợp lệ tối đa lưu trong Flash
const unsigned long THOI_GIAN_HOC_THE_MS = 30000;  // Thời gian tự tắt chế độ quẹt học thẻ mới (30 giây)

SemaphoreHandle_t rfidMutex = NULL;                // Khóa đồng bộ danh sách thẻ giữa Nhân 0 (Mạng) và Nhân 1 (Phần cứng)
String danhSachThe[MAX_THE_RFID];                  // Danh sách UID thẻ RFID hợp lệ động
int soLuongThe = 0;                                // Số lượng thẻ đang được đăng ký

String uidTheMaster = "";                          // Thẻ đầu tiên trong danh sách (giữ tương thích)
String uidTheVuaQuet = "";                         // UID thẻ vừa quẹt gần nhất
String uidChongLapRFID = "";                       // Bộ đệm chống quẹt trùng liên tiếp trong 1.5s
bool theVuaQuetHopLe = false;                      // Kết quả kiểm tra hợp lệ của thẻ vừa quẹt
unsigned long demQuetRFID = 0;                     // Bộ đếm tăng mỗi lượt quẹt thẻ để App nhận biết tức thì

bool dangCheDoHocThe = false;                      // Cờ bật chế độ quẹt thẻ mới để đăng ký
unsigned long mocHetHanHocThe = 0;                 // Mốc millis() tự tắt chế độ học thẻ
String uidTheVuaDangKy = "";                       // UID thẻ vừa được đăng ký thành công gần nhất
unsigned long demDangKyRFID = 0;                   // Bộ đếm tăng mỗi khi có thẻ đăng ký mới
String lenhRfidChoXuLy = "";                       // Lệnh quản lý thẻ từ Firebase chuyển sang Nhân 1 xử lý an toàn

volatile float nhietDo = 0.0;
volatile float doAm = 0.0;
volatile bool trangThaiCua = false;
volatile bool trangThaiDen = false;
volatile bool trangThaiDenLua = false;      // Trạng thái thực tế đèn LED 3 - Cảnh báo lửa (GPIO 25)
volatile bool trangThaiDenPIR = false;      // Trạng thái thực tế đèn LED 2 - Chuyển động PIR (GPIO 33)
volatile bool trangThaiDenAmThanh = false;  // Trạng thái thực tế đèn LED 1 - Đèn chính / Âm thanh (GPIO 14)
volatile bool denLuaBatThuCong = false;     // Cờ bật/tắt thủ công từ App/Web cho LED 3 (GPIO 25)
volatile bool denPIRBatThuCong = false;     // Cờ bật/tắt thủ công từ App/Web cho LED 2 (GPIO 33)
volatile bool canhBaoLua = false;      // Cờ phát hiện ngọn lửa
volatile int giaTriLua = 0;           // Giá trị cảm biến lửa
volatile bool canGuiCloudNgay = false; // Cờ kích hoạt gửi đồng bộ Cloud tức thì
volatile bool phatHienChuyenDong = false; // Trạng thái phát hiện người chuyển động (PIR)
volatile bool phatHienAmThanh = false;    // Trạng thái phát hiện âm thanh / tiếng ồn
volatile int giaTriAmThanh = 0;           // Cường độ âm thanh đo được từ chân AO (0 - 4095)

// Cấu hình tính năng Tự Động Bật Đèn khi có chuyển động (PIR)
volatile unsigned long thoiGianPhatHienChuyenDong = 0; // Thời điểm phát hiện chuyển động gần nhất
volatile bool denBatBoiChuyenDong = false;            // Cờ đánh dấu đèn được bật bởi PIR
const unsigned long THOI_GIAN_SANG_DEN_PIR = 10000;   // Tự động giữ đèn sáng 10 giây khi có chuyển động

// Cấu hình tính năng Bắt Âm Thanh Siêu Nhạy & Clap Switch (LM393)
volatile bool daBatDuocXungAm = false; // Cờ ngắt phần cứng bắt xung âm thanh tức thì
int giaTriAOTinh = 1900;               // Mức điện áp tĩnh ban đầu của chân AO (khoảng VCC/2)
volatile int giaTriAmThanhDB = 48;     // Cường độ âm thanh tính theo Decibel (dB)
volatile unsigned long thoiGianGiuDinhDB = 0; // Thời điểm ghi nhận đỉnh dB khi vỗ tay
volatile int soLanVoTay = 0;           // Bộ đếm số tiếng vỗ tay (1 lần = BẬT, 2 lần = TẮT)
volatile unsigned long thoiGianVoTayDau = 0; // Thời điểm phát hiện tiếng vỗ tay đầu tiên
volatile unsigned long thoiGianVoTayCuoi = 0; // Thời điểm phát hiện tiếng vỗ tay gần nhất (chống dội)
const unsigned long CUA_SO_VO_TAY = 750;       // Cửa sổ 750ms chờ tiếng vỗ tay thứ hai
const unsigned long CHONG_DOI_VO_TAY = 180;    // Bỏ qua sóng âm dội lại trong 180ms
volatile unsigned long mocKhoaAmThanhDoCoi = 0; // Mốc khóa cảm biến âm thanh khi còi kêu (chống nghe nhầm còi)
const unsigned long TRE_MO_KHOA_SAU_COI = 600;  // Chờ 600ms sau khi còi tắt hẳn mới nghe vỗ tay lại

void IRAM_ATTR ngatCamBienAmThanh() {
  daBatDuocXungAm = true;
}

// ==================================================
// CẤU HÌNH CẢM BIẾN LỬA 2 CHÂN (PHOTODIODE ĐEN)
// ==================================================
// 0 = Chế độ Digital (Dùng INPUT_PULLDOWN nội): Chân ngắn -> 3.3V, Chân dài -> GPIO 32. Không cần trở ngoài.
// 1 = Chế độ Analog (Dùng trở 10k kéo GND): Ngưỡng kích hoạt > 1000.
#define CHE_DO_LUA_ANALOG 0

#if CHE_DO_LUA_ANALOG
  const int NGUONG_LUA = 1000;
#else
  const int NGUONG_LUA = 1;
#endif

// ==================================================
unsigned long thoiGianDocDHT = 0;
unsigned long thoiGianMoCuaTuDong = 0;
bool dangDemThoiGianDongCua = false;

const int GOC_DONG_CUA = 0;
const int GOC_MO_CUA = 90;
const unsigned long THOI_GIAN_MO_CUA = 4000; // Cửa tự động đóng sau 4s (chỉ áp dụng khi quẹt thẻ)

void guiDuLieuCloud();
void guiLenFirebase();

// ==================================================
// 5. ĐIỀU KHIỂN CÒI (CHỐNG RÒ XUNG TÍCH TÍCH 100%)
// ==================================================
void tatCoi() {
  #if !ACTIVE_BUZZER
    noTone(BUZZER_PIN);
  #endif
  digitalWrite(BUZZER_PIN, LOW); // Luôn ghim chân 27 xuống 0V (GND), loại bỏ triệt để tiếng tích tích
}

void phatCoi(int tanSo, int thoiGian) {
  // Nếu đang trong tình trạng báo động cháy thì nhường cho còi báo động liên tục
  if (canhBaoLua) return;

  // Khóa cảm biến âm thanh trong lúc phát còi xác nhận để tránh nghe nhầm tiếng beep
  mocKhoaAmThanhDoCoi = millis() + thoiGian + TRE_MO_KHOA_SAU_COI;

  #if ACTIVE_BUZZER
    digitalWrite(BUZZER_PIN, HIGH);
    delay(thoiGian);
    digitalWrite(BUZZER_PIN, LOW);
  #else
    tone(BUZZER_PIN, tanSo);
    delay(thoiGian);
    tatCoi();
  #endif

  // Xóa sạch cờ ngắt âm thanh phát sinh trong lúc còi kêu
  daBatDuocXungAm = false;
  soLanVoTay = 0;
  mocKhoaAmThanhDoCoi = millis() + TRE_MO_KHOA_SAU_COI;
}

void coiThanhCong() {
  phatCoi(1800, 100); // Tiếng beep thanh ngắn báo thành công
}

void coiThatBai() {
  phatCoi(500, 300); // Tiếng beep trầm dài báo lỗi
}

void coiDangKy() {
  phatCoi(1000, 80);
  delay(60);
  phatCoi(1800, 120); // 2 tiếng beep tăng cung bậc báo đăng ký thẻ mới
}

// ==================================================
// XỬ LÝ CÒI BÁO ĐỘNG LIÊN TỤC (NON-BLOCKING)
// ==================================================
void xuLyBaoDongCoi() {
  // CÒI HÚ LIÊN TỤC KHI CÓ LỬA (BÁO CHÁY KHẨN CẤP)
  bool dangBaoDong = canhBaoLua;
  static unsigned long thoiGianNhipCoi = 0;
  static bool trangThaiAmThanh = false;

  if (dangBaoDong) {
    // Liên tục khóa cảm biến âm thanh suốt lúc còi hú báo cháy + 600ms sau khi tắt
    mocKhoaAmThanhDoCoi = millis() + TRE_MO_KHOA_SAU_COI;

    // Nhịp còi báo cháy khẩn cấp: Hú dồn dập (150ms kêu - 100ms nghỉ, tần số 2500Hz)
    unsigned long chuKy = trangThaiAmThanh ? 150 : 100;

    if (millis() - thoiGianNhipCoi >= chuKy) {
      thoiGianNhipCoi = millis();
      trangThaiAmThanh = !trangThaiAmThanh;

      if (trangThaiAmThanh) {
        // Bật còi và bật sáng đèn LED báo cháy đồng bộ (GPIO 25)
        trangThaiDenLua = true;
        digitalWrite(LED_LUA_PIN, HIGH);
        #if ACTIVE_BUZZER
          digitalWrite(BUZZER_PIN, HIGH);
        #else
          tone(BUZZER_PIN, 2500);
        #endif
      } else {
        // Ngắt nhịp còi và tắt đèn LED báo cháy để tạo hiệu ứng nhấp nháy cảnh báo
        trangThaiDenLua = false;
        digitalWrite(LED_LUA_PIN, LOW);
        tatCoi();
      }
    }
  } else {
    // Trạng thái an toàn bình thường: Tắt còi tuyệt đối và trả LED 3 (GPIO 25) về đúng trạng thái công tắc thủ công
    if (trangThaiAmThanh) {
      trangThaiAmThanh = false;
      tatCoi();
      mocKhoaAmThanhDoCoi = millis() + TRE_MO_KHOA_SAU_COI;
      trangThaiDenLua = denLuaBatThuCong;
      digitalWrite(LED_LUA_PIN, denLuaBatThuCong ? HIGH : LOW);
      canGuiCloudNgay = true;
    } else if (trangThaiDenLua != denLuaBatThuCong) {
      trangThaiDenLua = denLuaBatThuCong;
      digitalWrite(LED_LUA_PIN, denLuaBatThuCong ? HIGH : LOW);
    }
  }
}

// ==================================================
// 7. XỬ LÝ RFID RC522 (CÂN BẰNG TỐI ƯU ĐỘ NHẠY & CHỐNG BÃO HÒA)
// ==================================================
void toiUuAntenRC522() {
  rfid.PCD_WriteRegister(rfid.TxModeReg, 0x00);
  rfid.PCD_WriteRegister(rfid.RxModeReg, 0x00);
  rfid.PCD_WriteRegister(rfid.ModWidthReg, 0x26);
  rfid.PCD_WriteRegister(rfid.TxASKReg, 0x40);
  rfid.PCD_SetAntennaGain(rfid.RxGain_43dB);
  rfid.PCD_WriteRegister(rfid.RxThresholdReg, 0x84);
  rfid.PCD_AntennaOn();
}

String docUID() {
  char buf[20];
  if (rfid.uid.size == 4) {
    snprintf(buf, sizeof(buf), "%02X%02X%02X%02X",
             rfid.uid.uidByte[0], rfid.uid.uidByte[1],
             rfid.uid.uidByte[2], rfid.uid.uidByte[3]);
  } else {
    int pos = 0;
    for (byte i = 0; i < rfid.uid.size && pos < 18; i++) {
      pos += snprintf(buf + pos, sizeof(buf) - pos, "%02X", rfid.uid.uidByte[i]);
    }
  }
  return String(buf);
}

// Chuẩn hóa chuỗi UID thành chữ HOA chỉ gồm ký tự thập lục phân (0-9, A-F), dài 4..20 ký tự
String chuanHoaUID(String raw) {
  raw.trim();
  raw.toUpperCase();
  String ketQua = "";
  for (size_t i = 0; i < raw.length(); i++) {
    char c = raw.charAt(i);
    if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'F')) {
      ketQua += c;
    }
  }
  if (ketQua.length() < 4 || ketQua.length() > 20) {
    return "";
  }
  return ketQua;
}

// Tìm vị trí UID trong danh sách động (trả về -1 nếu chưa đăng ký)
int timViTriTheKhongKhoa(const String& uid) {
  for (int i = 0; i < soLuongThe; i++) {
    if (danhSachThe[i].equals(uid)) {
      return i;
    }
  }
  return -1;
}

// Kiểm tra thẻ có thuộc danh sách hợp lệ động hay không (an toàn đa nhân)
bool laTheHopLe(const String& uid) {
  if (uid.length() == 0) return false;
  bool hopLe = false;
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  hopLe = (timViTriTheKhongKhoa(uid) >= 0);
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);
  return hopLe;
}

// Đồng bộ biến uidTheMaster tương ứng thẻ đầu tiên trong danh sách
void dongBoMasterKhongKhoa() {
  uidTheMaster = (soLuongThe > 0) ? danhSachThe[0] : "";
}

// Lưu toàn bộ danh sách thẻ động xuống bộ nhớ Flash (chỉ gọi trên Nhân 1)
void luuDanhSachTheRFID() {
  String csv = "";
  String masterCopy = "";
  int tongSo = 0;

  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  for (int i = 0; i < soLuongThe; i++) {
    if (i > 0) csv += ",";
    csv += danhSachThe[i];
  }
  dongBoMasterKhongKhoa();
  masterCopy = uidTheMaster;
  tongSo = soLuongThe;
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  boNho.begin("SmartLock", false);
  boNho.putString("cardsCSV", csv);
  boNho.putBool("cardsInit", true);
  boNho.putString("masterUID", masterCopy);
  boNho.end();

  Serial.printf("[RFID] Da luu %d the vao Flash: [%s]\n", tongSo, csv.c_str());
}

// Khôi phục danh sách thẻ động từ Flash khi khởi động (lần đầu tự nạp 2 thẻ mặc định để có thể xóa/sửa trên App)
void docDanhSachTheRFID() {
  boNho.begin("SmartLock", false);
  bool daKhoiTao = boNho.getBool("cardsInit", false);
  String csv = boNho.getString("cardsCSV", "");
  String masterCu = chuanHoaUID(boNho.getString("masterUID", ""));
  boNho.end();

  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  soLuongThe = 0;

  if (!daKhoiTao) {
    // Khởi tạo lần đầu: đưa thẻ cũ (nếu có) cùng 2 thẻ mặc định vào danh sách động để quản lý hoàn toàn trên App
    String macDinh[3] = { masterCu, "620F0307", "239A6C06" };
    for (int i = 0; i < 3; i++) {
      String uid = chuanHoaUID(macDinh[i]);
      if (uid.length() > 0 && timViTriTheKhongKhoa(uid) < 0 && soLuongThe < MAX_THE_RFID) {
        danhSachThe[soLuongThe++] = uid;
      }
    }
    dongBoMasterKhongKhoa();
    if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

    luuDanhSachTheRFID();
    Serial.println("[RFID] Da khoi tao danh sach the dong lan dau (co the them/xoa tren App).");
    return;
  }

  // Tách danh sách UID từ chuỗi CSV đã lưu (cho phép rỗng nếu người dùng xóa hết thẻ)
  int batDau = 0;
  while (batDau < (int)csv.length() && soLuongThe < MAX_THE_RFID) {
    int dauPhay = csv.indexOf(',', batDau);
    String phanTu = (dauPhay < 0) ? csv.substring(batDau) : csv.substring(batDau, dauPhay);
    String uid = chuanHoaUID(phanTu);
    if (uid.length() > 0 && timViTriTheKhongKhoa(uid) < 0) {
      danhSachThe[soLuongThe++] = uid;
    }
    if (dauPhay < 0) break;
    batDau = dauPhay + 1;
  }
  dongBoMasterKhongKhoa();
  int tongSo = soLuongThe;
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  Serial.printf("[RFID] Da tai %d the tu Flash.\n", tongSo);
}

// Bật hoặc tắt chế độ chờ quẹt thẻ mới để tự động đăng ký (30 giây)
void batCheDoHocThe(bool bat) {
  bool boQuaTrungLap = false;
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  if (!bat && !dangCheDoHocThe) {
    boQuaTrungLap = true;
  } else if (bat && dangCheDoHocThe && (long)(mocHetHanHocThe - millis()) > (long)(THOI_GIAN_HOC_THE_MS - 3000)) {
    // Chống kêu còi 2 lần khi cả LAN và Firebase cùng gửi lệnh ENROLL_START song song
    boQuaTrungLap = true;
  } else {
    dangCheDoHocThe = bat;
    mocHetHanHocThe = bat ? (millis() + THOI_GIAN_HOC_THE_MS) : 0;
    if (bat) {
      uidChongLapRFID = ""; // Cho phép quẹt lại ngay thẻ vừa bị từ chối trước đó
    }
  }
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (boQuaTrungLap) return;

  if (bat) {
    Serial.println("[RFID] >>> BAT CHE DO HOC THE (30 giay) - Hay dua the moi vao dau doc RC522!");
    coiDangKy();
  } else {
    Serial.println("[RFID] --- DA TAT CHE DO HOC THE.");
    phatCoi(800, 80);
  }
  canGuiCloudNgay = true;
}

// Thêm 1 thẻ UID mới vào danh sách động và lưu xuống Flash
bool themTheVaoDanhSach(String rawUid, bool phatAmBao) {
  static String uidVuaThemGanNhat = "";
  static unsigned long mocVuaThemGanNhat = 0;

  String uid = chuanHoaUID(rawUid);
  if (uid.length() == 0) {
    Serial.println("[RFID] UID khong hop le, bo qua lenh them the.");
    if (phatAmBao) coiThatBai();
    return false;
  }

  // Bỏ qua lệnh trùng từ cặp LAN + Firebase gửi song song trong vòng 2.5 giây
  if (uid.equals(uidVuaThemGanNhat) && (millis() - mocVuaThemGanNhat < 2500)) {
    return true;
  }

  bool daTonTai = false;
  bool daDay = false;

  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  if (timViTriTheKhongKhoa(uid) >= 0) {
    daTonTai = true;
    uidTheVuaDangKy = uid;
    demDangKyRFID++;
    if (uidTheVuaQuet.equals(uid)) theVuaQuetHopLe = true;
  } else if (soLuongThe >= MAX_THE_RFID) {
    daDay = true;
  } else {
    danhSachThe[soLuongThe++] = uid;
    dongBoMasterKhongKhoa();
    uidTheVuaDangKy = uid;
    demDangKyRFID++;
    if (uidTheVuaQuet.equals(uid)) theVuaQuetHopLe = true;
  }
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (daDay) {
    Serial.printf("[RFID] Danh sach da day (%d/%d the), khong the them: %s\n", MAX_THE_RFID, MAX_THE_RFID, uid.c_str());
    if (phatAmBao) coiThatBai();
    canGuiCloudNgay = true;
    return false;
  }

  uidVuaThemGanNhat = uid;
  mocVuaThemGanNhat = millis();

  if (daTonTai) {
    Serial.println("[RFID] The da co trong danh sach: " + uid);
    if (phatAmBao) coiThanhCong();
    canGuiCloudNgay = true;
    return true;
  }

  luuDanhSachTheRFID();
  Serial.println("[RFID] Da dang ky the moi thanh cong: " + uid);
  if (phatAmBao) coiDangKy();
  canGuiCloudNgay = true;
  return true;
}

// Xóa 1 thẻ cụ thể khỏi danh sách động và cập nhật Flash
bool xoaTheKhoiDanhSach(String rawUid, bool phatAmBao) {
  String uid = chuanHoaUID(rawUid);
  if (uid.length() == 0) return false;

  bool daXoa = false;

  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  int idx = timViTriTheKhongKhoa(uid);
  if (idx >= 0) {
    for (int i = idx; i < soLuongThe - 1; i++) {
      danhSachThe[i] = danhSachThe[i + 1];
    }
    danhSachThe[soLuongThe - 1] = "";
    soLuongThe--;
    dongBoMasterKhongKhoa();
    if (uidTheVuaQuet.equals(uid)) theVuaQuetHopLe = false;
    if (uidTheVuaDangKy.equals(uid)) uidTheVuaDangKy = "";
    daXoa = true;
  }
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (daXoa) {
    luuDanhSachTheRFID();
    Serial.println("[RFID] Da xoa the khoi danh sach: " + uid);
    if (phatAmBao) phatCoi(900, 90);
    canGuiCloudNgay = true;
  } else {
    Serial.println("[RFID] Khong tim thay the de xoa: " + uid);
  }
  return daXoa;
}

// Xóa toàn bộ danh sách thẻ trong Flash (tùy chọn bật luôn chế độ học thẻ mới)
void xoaTatCaTheRFID(bool batHocTheSauKhiXoa) {
  bool daRongSan = false;
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  daRongSan = (soLuongThe == 0);
  for (int i = 0; i < MAX_THE_RFID; i++) {
    danhSachThe[i] = "";
  }
  soLuongThe = 0;
  uidTheMaster = "";
  uidTheVuaDangKy = "";
  theVuaQuetHopLe = false;
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (!daRongSan) {
    luuDanhSachTheRFID();
    Serial.println("[RFID] Da xoa toan bo danh sach the RFID!");
  }

  if (batHocTheSauKhiXoa) {
    batCheDoHocThe(true);
  } else if (!daRongSan) {
    phatCoi(700, 140);
    canGuiCloudNgay = true;
  }
}

// Tự động tắt chế độ học thẻ khi hết 30 giây
void xuLyHetHanHocThe() {
  bool hetHan = false;
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  if (dangCheDoHocThe && (long)(millis() - mocHetHanHocThe) >= 0) {
    dangCheDoHocThe = false;
    mocHetHanHocThe = 0;
    hetHan = true;
  }
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (hetHan) {
    Serial.println("[RFID] Het thoi gian 30s hoc the -> Tu dong tat che do hoc the.");
    phatCoi(650, 150);
    canGuiCloudNgay = true;
  }
}

// Thực thi lệnh quản lý thẻ RFID nhận từ Firebase (chạy an toàn trên Nhân 1)
void xuLyLenhRfidCho() {
  String cmd = "";
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  if (lenhRfidChoXuLy.length() > 0) {
    cmd = lenhRfidChoXuLy;
    lenhRfidChoXuLy = "";
  }
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  if (cmd.length() == 0) return;

  Serial.println("[RFID CMD] Dang thuc thi lenh tu Firebase: " + cmd);

  if (cmd.equals("ENROLL_START")) {
    batCheDoHocThe(true);
  } else if (cmd.equals("ENROLL_STOP")) {
    batCheDoHocThe(false);
  } else if (cmd.equals("CLEAR")) {
    xoaTatCaTheRFID(false);
  } else if (cmd.equals("RESET")) {
    xoaTatCaTheRFID(true);
  } else if (cmd.startsWith("ADD:")) {
    themTheVaoDanhSach(cmd.substring(4), true);
  } else if (cmd.startsWith("REMOVE:")) {
    xoaTheKhoiDanhSach(cmd.substring(7), true);
  }
}

// ==================================================
// 8. ĐIỀU KHIỂN CỔNG & ĐÈN (0MS DELAY)
// ==================================================
void moCua(String nguonMo = "RFID", bool tuDongDong = true) {
  trangThaiCua = true;
  servoCua.write(GOC_MO_CUA);
  Serial.print("[CUA] Mo cua! Nguon: ");
  Serial.println(nguonMo);

  phatCoi(1800, 100);

  if (tuDongDong) {
    thoiGianMoCuaTuDong = millis();
    dangDemThoiGianDongCua = true;
  } else {
    dangDemThoiGianDongCua = false;
  }

  if (nguonMo != "Firebase App") {
    canGuiCloudNgay = true;
  }
}

void dongCua(String nguon = "HE THONG") {
  trangThaiCua = false;
  servoCua.write(GOC_DONG_CUA);
  dangDemThoiGianDongCua = false;
  Serial.printf("[CUA] Da dong va khoa an toan! Nguon: %s\n", nguon.c_str());

  phatCoi(1000, 100);

  if (nguon != "Firebase App") {
    canGuiCloudNgay = true;
  }
}

void datTrangThaiDen(bool batDen, String nguon = "APP") {
  // Đèn LED 1: Đèn chính / Âm thanh (GPIO 14) đồng bộ với LED Onboard (GPIO 2)
  trangThaiDen = batDen;
  trangThaiDenAmThanh = batDen;
  digitalWrite(LED_AM_THANH_PIN, batDen ? HIGH : LOW);
  digitalWrite(LED_PIN, batDen ? HIGH : LOW);
  Serial.printf("[LED 1 - DEN CHINH / AM THANH - GPIO 14] Trang thai: %s | Nguon: %s\n", trangThaiDen ? "BAT" : "TAT", nguon.c_str());

  if (nguon != "Firebase App") {
    canGuiCloudNgay = true;
  }
}

void datTrangThaiDenPIR(bool batDen, String nguon = "APP") {
  // Đèn LED 2: Đèn lối đi / Cảm biến chuyển động PIR (GPIO 33)
  trangThaiDenPIR = batDen;
  digitalWrite(LED_PIR_PIN, batDen ? HIGH : LOW);

  // Phân biệt bật/tắt thủ công từ App/Web với bật/tắt tự động từ cảm biến PIR
  if (nguon == "PIR Chuyen Dong") {
    denBatBoiChuyenDong = true;
  } else if (nguon == "PIR Het Nguoi") {
    denBatBoiChuyenDong = false;
  } else {
    denPIRBatThuCong = batDen;
    denBatBoiChuyenDong = false;
  }

  Serial.printf("[LED 2 - DEN LOI DI / PIR - GPIO 33] Trang thai: %s | Nguon: %s\n", trangThaiDenPIR ? "BAT" : "TAT", nguon.c_str());

  if (nguon != "Firebase App") {
    canGuiCloudNgay = true;
  }
}

void datTrangThaiDenLua(bool batDen, String nguon = "APP") {
  // Đèn LED 3: Đèn cảnh báo / Cảm biến lửa (GPIO 25)
  denLuaBatThuCong = batDen;

  // Khi không có cháy thật, áp dụng ngay trạng thái bật/tắt công tắc từ App/Web
  if (!canhBaoLua) {
    trangThaiDenLua = batDen;
    digitalWrite(LED_LUA_PIN, batDen ? HIGH : LOW);
  }

  Serial.printf("[LED 3 - DEN CANH BAO / LUA - GPIO 25] Trang thai: %s | Nguon: %s\n", denLuaBatThuCong ? "BAT" : "TAT", nguon.c_str());

  if (nguon != "Firebase App") {
    canGuiCloudNgay = true;
  }
}

void tuChoiThe(String uid) {
  Serial.print("[RFID] The khong hop le! UID: ");
  Serial.println(uid);
  phatCoi(500, 300);
  canGuiCloudNgay = true; // Đẩy ngay UID thẻ bị từ chối lên App để người dùng xem hoặc bấm duyệt thêm
}

void kiemTraRFID() {
  static unsigned long thoiGianKiemTraAnten = 0;
  if (millis() - thoiGianKiemTraAnten >= 3000) {
    thoiGianKiemTraAnten = millis();
    byte tx = rfid.PCD_ReadRegister(rfid.TxControlReg);
    if ((tx & 0x03) != 0x03) {
      rfid.PCD_Init();
      toiUuAntenRC522();
    }
  }

  byte bufferATQA[2];
  byte bufferSize = sizeof(bufferATQA);

  MFRC522::StatusCode status = rfid.PICC_WakeupA(bufferATQA, &bufferSize);
  if (status != MFRC522::STATUS_OK && status != MFRC522::STATUS_COLLISION) {
    if (!rfid.PICC_IsNewCardPresent()) {
      return;
    }
  }

  if (!rfid.PICC_ReadCardSerial()) {
    if (!rfid.PICC_ReadCardSerial()) return;
  }

  String uidHienTai = chuanHoaUID(docUID());
  if (uidHienTai.length() == 0) {
    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();
    return;
  }

  static unsigned long thoiGianQuetTruoc = 0;
  if (uidHienTai == uidChongLapRFID && (millis() - thoiGianQuetTruoc < 1500)) {
    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();
    return;
  }
  uidChongLapRFID = uidHienTai;
  thoiGianQuetTruoc = millis();

  // Kiểm tra trạng thái chế độ học thẻ và ghi nhận lượt quẹt mới
  bool dangHoc = false;
  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  uidTheVuaQuet = uidHienTai;
  demQuetRFID++;
  dangHoc = dangCheDoHocThe;
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  Serial.println("\n[RFID] PHAT HIEN THE: " + uidHienTai);

  if (dangHoc) {
    // Đang ở chế độ học thẻ mới -> tự động đăng ký UID này vào danh sách động và tắt chế độ học
    bool thanhCong = themTheVaoDanhSach(uidHienTai, true);
    if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
    dangCheDoHocThe = false;
    mocHetHanHocThe = 0;
    theVuaQuetHopLe = thanhCong;
    if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);
    canGuiCloudNgay = true;
  } else if (laTheHopLe(uidHienTai)) {
    // Kiểm tra hoàn toàn theo danh sách động (không còn mã thẻ cứng)
    if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
    theVuaQuetHopLe = true;
    if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);
    moCua("The RFID hop le", true);
  } else {
    if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
    theVuaQuetHopLe = false;
    if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);
    tuChoiThe(uidHienTai);
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

// ==================================================
// 9. BẮT SÓNG REMOTE HỒNG NGOẠI (0MS ZERO-DELAY)
// ==================================================
void kiemTraRemoteIR() {
  if (irrecv.decode(&irResults)) {
    unsigned long now = millis();
    if (now - thoiGianBamIR > IR_DEBOUNCE && irResults.value != 0xFFFFFFFFFFFFFFFF) {
      thoiGianBamIR = now;
      Serial.print("[REMOTE IR] Nhan ma: 0x");
      serialPrintUint64(irResults.value, HEX);
      Serial.println();

      if (!trangThaiCua) {
        moCua("Remote IR", false);
      } else {
        dongCua("Remote IR");
      }
    }
    irrecv.resume();
  }
}

// ==================================================
// 10. KIỂM TRA NÚT BOOT (GPIO 0 — GIỮ >= 1.5s ĐỂ XÓA HẾT THẺ & BẬT HỌC THẺ MỚI)
// ==================================================
void kiemTraNutBoot() {
  if (digitalRead(BTN_BOOT) == LOW) {
    unsigned long tBatDau = millis();
    bool daResetThe = false;

    while (digitalRead(BTN_BOOT) == LOW) {
      if (millis() - tBatDau >= 1500) {
        xoaTatCaTheRFID(true);
        Serial.println("[RESET] Da xoa danh sach the & bat che do hoc the 30s! Hay quet the moi.");
        daResetThe = true;

        while (digitalRead(BTN_BOOT) == LOW) {
          delay(10);
        }

        rfid.PCD_Init();
        toiUuAntenRC522();
        Serial.println("[RFID] Da kich hoat lai Anten RC522 sau khi reset!");
        delay(300);
        break;
      }
      delay(20);
    }

    // Nhấn nhanh nút BOOT: bật/tắt nhanh chế độ học thêm thẻ mới
    if (!daResetThe && (millis() - tBatDau >= 50) && (millis() - tBatDau < 1500)) {
      batCheDoHocThe(!dangCheDoHocThe);
      delay(200);
    }
  }
}

// ==================================================
// 11. ĐỌC CẢM BIẾN LỬA (GPIO 32)
// ==================================================
void docCamBienLua() {
  static unsigned long thoiGianDocLua = 0;
  if (millis() - thoiGianDocLua < 150) return;
  thoiGianDocLua = millis();

  bool phatHienChay = false;
  int val = 0;

  #if CHE_DO_LUA_ANALOG
    val = analogRead(FLAME_PIN);
    giaTriLua = val;
    phatHienChay = (val >= NGUONG_LUA);
  #else
    int docDigital = digitalRead(FLAME_PIN);
    val = (docDigital == HIGH) ? 3500 : 0;
    giaTriLua = val;
    phatHienChay = (docDigital == HIGH);
  #endif

  static int soLanKichHoat = 0;
  if (phatHienChay) {
    if (soLanKichHoat < 3) soLanKichHoat++;
  } else {
    soLanKichHoat = 0;
  }
  bool coLua = (soLanKichHoat >= 2);

  static unsigned long thoiGianInSerial = 0;
  if (millis() - thoiGianInSerial >= 3000) {
    thoiGianInSerial = millis();
    #if CHE_DO_LUA_ANALOG
      Serial.printf("[CAM BIEN LUA - ANALOG] Gia tri: %d | Trang thai: %s\n", val, coLua ? "NGUY HIEM LUA!" : "AN TOAN");
    #else
      Serial.printf("[CAM BIEN LUA - DIGITAL] Tin hieu: %s | Trang thai: %s\n", (val > 0) ? "HIGH (CO LUA)" : "LOW (AN TOAN)", coLua ? "NGUY HIEM LUA!" : "AN TOAN");
    #endif
  }

  if (coLua != canhBaoLua) {
    canhBaoLua = coLua;
    canGuiCloudNgay = true;
    if (canhBaoLua) {
      Serial.printf("\n[CANH BAO] PHAT HIEN LUA! Gia tri: %d\n", val);
    } else {
      Serial.printf("\n[AN TOAN] Da dap tat lua! Gia tri: %d\n", val);
      tatCoi();
    }
  }
}

// ==================================================
// 11b. ĐỌC CẢM BIẾN CHUYỂN ĐỘNG PIR HC-SR501 (GPIO 17)
// ==================================================
void docCamBienChuyenDong() {
  // Đọc trực tiếp mức logic chân OUT (0 delay để phát hiện tức thì dưới 1ms)
  int docPIR = digitalRead(PIR_PIN);
  bool coNguoi = (docPIR == HIGH);

  if (coNguoi) {
    thoiGianPhatHienChuyenDong = millis(); // Cập nhật mốc thời gian có người
    if (!trangThaiDenPIR) {
      // Tự động bật LED 2 (GPIO 33) khi phát hiện người di chuyển
      datTrangThaiDenPIR(true, "PIR Chuyen Dong");
      Serial.println("\n[PIR CHUYEN DONG] >> PHAT HIEN CO NGUOI -> TU DONG BAT DEN PIR (GPIO 33)!");
    }
  }

  // Chỉ tự động tắt LED 2 sau 10 giây nếu đèn do PIR bật (không tắt nếu người dùng bật công tắc thủ công)
  if (denBatBoiChuyenDong && !denPIRBatThuCong && !coNguoi && (millis() - thoiGianPhatHienChuyenDong >= THOI_GIAN_SANG_DEN_PIR)) {
    datTrangThaiDenPIR(false, "PIR Het Nguoi");
    Serial.println("\n[PIR CHUYEN DONG] -- Khong con nguoi sau 10 giay -> Tu dong TAT DEN PIR (GPIO 33)!");
  }

  if (coNguoi != phatHienChuyenDong) {
    phatHienChuyenDong = coNguoi;
    canGuiCloudNgay = true;
    if (phatHienChuyenDong) {
      Serial.println("[CHUYEN DONG] >> Phat hien nguoi di chuyen trong nha!");
    } else {
      Serial.println("[CHUYEN DONG] -- Khu vuc da yen tinh tro lai.");
    }
  }

  static unsigned long thoiGianInSerialPIR = 0;
  if (millis() - thoiGianInSerialPIR >= 2000) {
    thoiGianInSerialPIR = millis();
    Serial.printf("[CAM BIEN CHUYEN DONG - PIR GPIO 17] Tin hieu: %s | Trang thai: %s | Den PIR (GPIO 33): %s\n", 
                  coNguoi ? "HIGH (CO NGUOI)" : "LOW (YEN TINH)", 
                  coNguoi ? "CO NGUOI!" : "AN TOAN",
                  trangThaiDenPIR ? "DANG BAT" : "DANG TAT");
  }
}

// ==================================================
// 11c. ĐỌC CẢM BIẾN ÂM THANH: VỖ TAY 1 CÁI BẬT ĐÈN, 2 CÁI TẮT ĐÈN (CHỐNG NHIỄU CÒI & TIẾNG NÓI)
// ==================================================
void docCamBienAmThanh() {
  static int trangThaiDOTruoc = HIGH;
  static unsigned long mocBatDauLowDO = 0;
  static unsigned long mocVoTayHai = 0;
  static unsigned long mocKhoaTiengNoi = 0;

  int docDO = digitalRead(SOUND_DO_PIN);

  // CHỐNG NHẬN NHẦM TIẾNG CÒI: Đang báo cháy hoặc vừa phát còi chưa đủ 600ms -> bỏ qua hoàn toàn
  if (canhBaoLua || millis() < mocKhoaAmThanhDoCoi) {
    daBatDuocXungAm = false;
    soLanVoTay = 0;
    trangThaiDOTruoc = docDO;
    return;
  }

  int valAO = analogRead(SOUND_AO_PIN);
  giaTriAmThanh = valAO;

  int doLechAO = abs(valAO - giaTriAOTinh);

  // Theo dõi thời gian chân DO giữ mức LOW (tiếng nói/ồn kéo dài sẽ giữ LOW lâu hơn tiếng vỗ tay)
  if (trangThaiDOTruoc == HIGH && docDO == LOW) {
    mocBatDauLowDO = millis();
  }
  bool laTiengNoiKeoDai = (docDO == LOW) && (millis() - mocBatDauLowDO > 150);

  // Chỉ bắt vỗ tay theo chân DO (ngắt FALLING hoặc cạnh xuống HIGH -> LOW)
  bool canhXuongDO = (trangThaiDOTruoc == HIGH && docDO == LOW);
  trangThaiDOTruoc = docDO;

  bool coXungAm = daBatDuocXungAm || canhXuongDO;
  daBatDuocXungAm = false; // Xóa cờ ngắt sau khi đã kiểm tra

  // Nếu phát hiện âm thanh kéo dài liên tục -> hủy bộ đếm và khóa 1.5s để lọc tiếng nói
  if (laTiengNoiKeoDai) {
    soLanVoTay = 0;
    mocKhoaTiengNoi = millis() + 1500;
  }

  // Nếu đang trong thời gian khóa vì tiếng nói liên tục: gia hạn khóa thêm 1.5s nếu vẫn còn xung
  if (millis() < mocKhoaTiengNoi) {
    if (coXungAm) {
      mocKhoaTiengNoi = millis() + 1500;
    }
    soLanVoTay = 0;
  } else if (coXungAm && (millis() - thoiGianVoTayCuoi >= CHONG_DOI_VO_TAY)) {
    thoiGianVoTayCuoi = millis();
    soLanVoTay++;

    // Nhảy dB vọt lên mức vỗ tay (82 - 96 dB) và giữ trong 2.5 giây
    int dbMoi = constrain(82 + (doLechAO / 30), 82, 96);
    if (dbMoi > giaTriAmThanhDB) giaTriAmThanhDB = dbMoi;
    thoiGianGiuDinhDB = millis();
    phatHienAmThanh = true;
    canGuiCloudNgay = true; // Đồng bộ tức thì lên Firebase và App

    Serial.printf("\n[AM THANH] >> Bat duoc xung ngan! Lan thu %d | Raw AO: %d (Do lech: %d, DO: %d) -> %d dB\n", 
                  soLanVoTay, valAO, doLechAO, docDO, giaTriAmThanhDB);

    if (soLanVoTay == 1) {
      thoiGianVoTayDau = millis();
    } else if (soLanVoTay == 2) {
      // Ghi nhận mốc tiếng thứ 2, chờ 400ms yên tĩnh để chắc chắn không phải đang nói liên tục
      mocVoTayHai = millis();
    } else {
      // Từ 3 xung dồn dập trở lên -> đang nói liên tục -> hủy và khóa 1.5s
      soLanVoTay = 0;
      mocKhoaTiengNoi = millis() + 1500;
      Serial.println("[AM THANH] >> Phat hien noi lien tuc (>= 3 nhip), bo qua khong doi trang thai den.");
    }
  }

  // Xử lý VỖ TAY 1 CÁI (Single Clap) -> BẬT đèn nhà tổng chung với đèn âm thanh (GPIO 14)
  if (soLanVoTay == 1 && (millis() - thoiGianVoTayDau > CUA_SO_VO_TAY)) {
    soLanVoTay = 0;
    datTrangThaiDen(true, "Vo tay 1 cai (Single Clap)");
    Serial.println("=============================================================");
    Serial.println("  [VO TAY 1 CAI] >> PHAT HIEN SINGLE CLAP -> BAT DEN NHA / AM THANH (GPIO 14)!");
    Serial.println("=============================================================\n");
    coiThanhCong();
  }

  // Xử lý VỖ TAY 2 CÁI (Double Clap) -> TẮT đèn nhà tổng chung với đèn âm thanh (GPIO 14)
  if (soLanVoTay == 2 && (millis() - mocVoTayHai > 400)) {
    soLanVoTay = 0;
    datTrangThaiDen(false, "Vo tay 2 cai (Double Clap)");
    Serial.println("=============================================================");
    Serial.println("  [VO TAY 2 CAI] >> PHAT HIEN DOUBLE CLAP -> TAT DEN NHA / AM THANH (GPIO 14)!");
    Serial.println("=============================================================\n");
    coiThanhCong();
  }

  // Giữ mức đỉnh dB trong 2.5 giây để App / Web kịp hiển thị, sau đó hạ theo độ ồn nền thực tế
  if (millis() - thoiGianGiuDinhDB > 2500) {
    phatHienAmThanh = false;
    int dbNen = 44 + constrain(doLechAO / 8, 0, 28);
    giaTriAmThanhDB = constrain(dbNen, 44, 72);
  }

  static unsigned long thoiGianInSerialSound = 0;
  if (millis() - thoiGianInSerialSound >= 2000) {
    thoiGianInSerialSound = millis();
    Serial.printf("[CAM BIEN AM THANH - GPIO 35/34] DO: %s | Raw AO: %d (Do lech: %d) | dB: %d dB | Den14: %s\n",
                  (docDO == LOW) ? "LOW (CO AM)" : "HIGH (YEN TINH)",
                  valAO,
                  doLechAO,
                  giaTriAmThanhDB,
                  trangThaiDenAmThanh ? "BAT" : "TAT");
  }
}

void docCamBienDHT() {
  if (millis() - thoiGianDocDHT < 5000) return;
  thoiGianDocDHT = millis();

  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (!isnan(h) && !isnan(t) && h > 0 && t > 0) {
    doAm = h;
    nhietDo = t;
  }
}

// ==================================================
// 13. ĐÓNG GÓI JSON & ĐỒNG BỘ CLOUD FIREBASE SIÊU TỐC (SSE STREAM + KEEP-ALIVE)
// ==================================================
// Tái sử dụng kết nối TLS để tránh bắt tay SSL lại (~1000ms mỗi lần)
WiFiClientSecure fbSendClient;
HTTPClient fbSendHttp;
WiFiClientSecure fbStreamClient;
HTTPClient fbStreamHttp;
bool fbStreamActive = false;
unsigned long fbStreamLastActivity = 0;

// Trích xuất an toàn giá trị chuỗi của 1 khóa JSON (trả về "" nếu khóa không tồn tại hoặc bằng null)
String layGiaTriJsonString(const String& json, const String& key) {
  String mauKhoa = "\"" + key + "\"";
  int viTri = json.indexOf(mauKhoa);
  if (viTri < 0) return "";

  int dauHaiCham = json.indexOf(':', viTri + mauKhoa.length());
  if (dauHaiCham < 0) return "";

  int i = dauHaiCham + 1;
  while (i < (int)json.length() && (json.charAt(i) == ' ' || json.charAt(i) == '\t' || json.charAt(i) == '\n' || json.charAt(i) == '\r')) {
    i++;
  }
  if (i >= (int)json.length() || json.charAt(i) != '"') return "";

  int dauKetThuc = json.indexOf('"', i + 1);
  if (dauKetThuc < 0) return "";
  return json.substring(i + 1, dauKetThuc);
}

String taoChuoiJson() {
  // Đọc bản chụp trạng thái RFID an toàn dưới khóa mutex
  String rfidCopy = "";
  String masterCopy = "";
  String enrolledCopy = "";
  String cardsJson = "[";
  bool validCopy = false;
  bool enrollCopy = false;
  unsigned long enrollLeftSec = 0;
  unsigned long scanSeqCopy = 0;
  unsigned long enrollSeqCopy = 0;

  if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
  rfidCopy = uidTheVuaQuet;
  masterCopy = uidTheMaster;
  enrolledCopy = uidTheVuaDangKy;
  validCopy = theVuaQuetHopLe;
  enrollCopy = dangCheDoHocThe;
  scanSeqCopy = demQuetRFID;
  enrollSeqCopy = demDangKyRFID;
  if (dangCheDoHocThe) {
    long conLaiMs = (long)(mocHetHanHocThe - millis());
    enrollLeftSec = (conLaiMs > 0) ? (unsigned long)((conLaiMs + 999) / 1000) : 0;
  }
  for (int i = 0; i < soLuongThe; i++) {
    if (i > 0) cardsJson += ",";
    cardsJson += "\"" + danhSachThe[i] + "\"";
  }
  cardsJson += "]";
  if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);

  String json = "{";
  json += "\"temp\":" + String(nhietDo, 1) + ",";
  json += "\"hum\":" + String(doAm, 0) + ",";
  json += "\"dht_ok\":" + String((nhietDo > 0) ? "true" : "false") + ",";
  json += "\"gate\":" + String(trangThaiCua ? "true" : "false") + ",";
  json += "\"light\":" + String(trangThaiDen ? "true" : "false") + ",";
  json += "\"led_flame\":" + String(trangThaiDenLua ? "true" : "false") + ",";
  json += "\"led_pir\":" + String(trangThaiDenPIR ? "true" : "false") + ",";
  json += "\"led_sound\":" + String(trangThaiDenAmThanh ? "true" : "false") + ",";
  json += "\"flame\":" + String(canhBaoLua ? "true" : "false") + ",";
  json += "\"flame_val\":" + String(giaTriLua) + ",";
  json += "\"motion\":" + String(phatHienChuyenDong ? "true" : "false") + ",";
  json += "\"sound\":" + String(phatHienAmThanh ? "true" : "false") + ",";
  json += "\"sound_val\":" + String(giaTriAmThanhDB) + ",";
  json += "\"rfid\":\"" + rfidCopy + "\",";
  json += "\"rfid_valid\":" + String(validCopy ? "true" : "false") + ",";
  json += "\"rfid_seq\":" + String(scanSeqCopy) + ",";
  json += "\"rfid_enroll\":" + String(enrollCopy ? "true" : "false") + ",";
  json += "\"rfid_enroll_left\":" + String(enrollLeftSec) + ",";
  json += "\"rfid_enrolled\":\"" + enrolledCopy + "\",";
  json += "\"rfid_enroll_seq\":" + String(enrollSeqCopy) + ",";
  json += "\"rfid_max\":" + String(MAX_THE_RFID) + ",";
  json += "\"rfid_cards\":" + cardsJson + ",";
  json += "\"master\":\"" + masterCopy + "\",";
  json += "\"ip\":\"http://" + WiFi.localIP().toString() + "\",";
  json += "\"updatedAt\":" + String(millis());
  json += "}";
  return json;
}

void guiLenFirebase() {
  if (WiFi.status() != WL_CONNECTED) return;
  fbSendClient.setInsecure();
  fbSendClient.setTimeout(4000);
  fbSendHttp.setReuse(true);
  fbSendHttp.setConnectTimeout(4000);
  fbSendHttp.setTimeout(4000);

  String url = String(firebaseUrl) + "/smart_home/telemetry.json";
  if (fbSendHttp.begin(fbSendClient, url)) {
    fbSendHttp.addHeader("Content-Type", "application/json");
    int code = fbSendHttp.PUT(taoChuoiJson());
    if (code == 200) {
      Serial.println("[FIREBASE] Telemetry cap nhat thanh cong (Code 200)");
    } else if (code > 0) {
      Serial.printf("[FIREBASE] Telemetry phan hoi: Code %d\n", code);
    } else {
      Serial.printf("[FIREBASE] Gui that bai: %s (Code: %d)\n", fbSendHttp.errorToString(code).c_str(), code);
      fbSendHttp.end();
    }
  }
}

void guiDuLieuCloud() {
  guiLenFirebase();
}

void xoaLenhFirebase(bool xoaCong, bool xoaDenChinh, bool xoaDenSound, bool xoaDenPIR, bool xoaDenLua, bool xoaLenhRfid) {
  if (WiFi.status() != WL_CONNECTED) return;
  if (!xoaCong && !xoaDenChinh && !xoaDenSound && !xoaDenPIR && !xoaDenLua && !xoaLenhRfid) return;

  fbSendClient.setInsecure();
  fbSendClient.setTimeout(3000);
  fbSendHttp.setReuse(true);
  fbSendHttp.setConnectTimeout(3000);
  fbSendHttp.setTimeout(3000);

  String url = String(firebaseUrl) + "/smart_home/commands.json";
  if (fbSendHttp.begin(fbSendClient, url)) {
    fbSendHttp.addHeader("Content-Type", "application/json");
    String body = "{";
    bool canDauPhay = false;
    if (xoaCong) {
      body += "\"gate\":null";
      canDauPhay = true;
    }
    if (xoaDenChinh) {
      if (canDauPhay) body += ",";
      body += "\"light\":null";
      canDauPhay = true;
    }
    if (xoaDenSound) {
      if (canDauPhay) body += ",";
      body += "\"led_sound\":null";
      canDauPhay = true;
    }
    if (xoaDenPIR) {
      if (canDauPhay) body += ",";
      body += "\"led_pir\":null";
      canDauPhay = true;
    }
    if (xoaDenLua) {
      if (canDauPhay) body += ",";
      body += "\"led_flame\":null";
      canDauPhay = true;
    }
    if (xoaLenhRfid) {
      if (canDauPhay) body += ",";
      body += "\"rfid_cmd\":null";
      canDauPhay = true;
    }
    body += "}";
    int code = fbSendHttp.PATCH(body);
    if (code <= 0) {
      fbSendHttp.end();
    }
  }
}

void xuLyPayloadLenhFirebase(const String& payload) {
  if (payload == "null" || payload.length() <= 2) return;

  bool coLenhCong = false;
  bool coLenhDenChinh = false;
  bool coLenhDenSound = false;
  bool coLenhDenPIR = false;
  bool coLenhDenLua = false;
  bool coLenhRfid = false;

  // Hỗ trợ cả định dạng JSON tổng (GET / path:"/") lẫn SSE sub-path cho từng thiết bị
  bool isSubPathGate = (payload.indexOf("\"path\":\"/gate\"") >= 0);
  bool isSubPathLight = (payload.indexOf("\"path\":\"/light\"") >= 0);
  bool isSubPathLedSound = (payload.indexOf("\"path\":\"/led_sound\"") >= 0);
  bool isSubPathLedPir = (payload.indexOf("\"path\":\"/led_pir\"") >= 0);
  bool isSubPathLedFlame = (payload.indexOf("\"path\":\"/led_flame\"") >= 0);
  bool isSubPathRfidCmd = (payload.indexOf("\"path\":\"/rfid_cmd\"") >= 0);

  // 1. Xử lý lệnh điều khiển Cổng ra vào
  if (payload.indexOf("\"gate\":true") >= 0 || (isSubPathGate && payload.indexOf("\"data\":true") >= 0)) {
    coLenhCong = true;
    if (!trangThaiCua) moCua("Firebase App", false);
    canGuiCloudNgay = true;
  } else if (payload.indexOf("\"gate\":false") >= 0 || (isSubPathGate && payload.indexOf("\"data\":false") >= 0)) {
    coLenhCong = true;
    if (trangThaiCua) dongCua("Firebase App");
    canGuiCloudNgay = true;
  }

  // 2. Xử lý lệnh điều khiển LED 1 - Đèn chính / Âm thanh (GPIO 14 & GPIO 2)
  if (payload.indexOf("\"light\":true") >= 0 || (isSubPathLight && payload.indexOf("\"data\":true") >= 0)) {
    coLenhDenChinh = true;
    if (!trangThaiDen) datTrangThaiDen(true, "Firebase App");
    canGuiCloudNgay = true;
  } else if (payload.indexOf("\"light\":false") >= 0 || (isSubPathLight && payload.indexOf("\"data\":false") >= 0)) {
    coLenhDenChinh = true;
    if (trangThaiDen) datTrangThaiDen(false, "Firebase App");
    canGuiCloudNgay = true;
  }

  if (payload.indexOf("\"led_sound\":true") >= 0 || (isSubPathLedSound && payload.indexOf("\"data\":true") >= 0)) {
    coLenhDenSound = true;
    if (!trangThaiDen) datTrangThaiDen(true, "Firebase App");
    canGuiCloudNgay = true;
  } else if (payload.indexOf("\"led_sound\":false") >= 0 || (isSubPathLedSound && payload.indexOf("\"data\":false") >= 0)) {
    coLenhDenSound = true;
    if (trangThaiDen) datTrangThaiDen(false, "Firebase App");
    canGuiCloudNgay = true;
  }

  // 3. Xử lý lệnh điều khiển LED 2 - Đèn lối đi / PIR (GPIO 33)
  if (payload.indexOf("\"led_pir\":true") >= 0 || (isSubPathLedPir && payload.indexOf("\"data\":true") >= 0)) {
    coLenhDenPIR = true;
    if (!trangThaiDenPIR || !denPIRBatThuCong) datTrangThaiDenPIR(true, "Firebase App");
    canGuiCloudNgay = true;
  } else if (payload.indexOf("\"led_pir\":false") >= 0 || (isSubPathLedPir && payload.indexOf("\"data\":false") >= 0)) {
    coLenhDenPIR = true;
    if (trangThaiDenPIR || denPIRBatThuCong) datTrangThaiDenPIR(false, "Firebase App");
    canGuiCloudNgay = true;
  }

  // 4. Xử lý lệnh điều khiển LED 3 - Đèn cảnh báo / Lửa (GPIO 25)
  if (payload.indexOf("\"led_flame\":true") >= 0 || (isSubPathLedFlame && payload.indexOf("\"data\":true") >= 0)) {
    coLenhDenLua = true;
    if (!denLuaBatThuCong || !trangThaiDenLua) datTrangThaiDenLua(true, "Firebase App");
    canGuiCloudNgay = true;
  } else if (payload.indexOf("\"led_flame\":false") >= 0 || (isSubPathLedFlame && payload.indexOf("\"data\":false") >= 0)) {
    coLenhDenLua = true;
    if (denLuaBatThuCong || trangThaiDenLua) datTrangThaiDenLua(false, "Firebase App");
    canGuiCloudNgay = true;
  }

  // 5. Xử lý lệnh quản lý thẻ RFID nguyên tử ("ENROLL_START", "ENROLL_STOP", "ADD:<UID>", "REMOVE:<UID>", "CLEAR", "RESET")
  String rfidCmd = isSubPathRfidCmd
    ? layGiaTriJsonString(payload, "data")
    : layGiaTriJsonString(payload, "rfid_cmd");
  rfidCmd.trim();
  if (rfidCmd.length() > 0) {
    coLenhRfid = true;
    if (rfidMutex != NULL) xSemaphoreTake(rfidMutex, portMAX_DELAY);
    lenhRfidChoXuLy = rfidCmd;
    if (rfidMutex != NULL) xSemaphoreGive(rfidMutex);
  }

  if (coLenhCong || coLenhDenChinh || coLenhDenSound || coLenhDenPIR || coLenhDenLua || coLenhRfid) {
    xoaLenhFirebase(coLenhCong, coLenhDenChinh, coLenhDenSound, coLenhDenPIR, coLenhDenLua, coLenhRfid);
  }
}

void kiemTraLenhFirebase() {
  if (WiFi.status() != WL_CONNECTED) return;

  fbSendClient.setInsecure();
  fbSendClient.setTimeout(3000);
  fbSendHttp.setReuse(true);
  fbSendHttp.setConnectTimeout(3000);
  fbSendHttp.setTimeout(3000);

  String url = String(firebaseUrl) + "/smart_home/commands.json";
  if (fbSendHttp.begin(fbSendClient, url)) {
    int code = fbSendHttp.GET();
    if (code == 200) {
      xuLyPayloadLenhFirebase(fbSendHttp.getString());
    } else if (code <= 0) {
      fbSendHttp.end();
    }
  }
}

void dongStreamFirebase() {
  if (fbStreamActive) {
    fbStreamHttp.end();
    fbStreamClient.stop();
    fbStreamActive = false;
  }
}

bool ketNoiStreamFirebase() {
  if (WiFi.status() != WL_CONNECTED) return false;
  dongStreamFirebase();

  fbStreamClient.setInsecure();
  fbStreamClient.setTimeout(5000);
  fbStreamHttp.setConnectTimeout(5000);
  fbStreamHttp.setTimeout(5000);
  fbStreamHttp.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  fbStreamHttp.useHTTP10(true);

  String url = String(firebaseUrl) + "/smart_home/commands.json";
  if (fbStreamHttp.begin(fbStreamClient, url)) {
    fbStreamHttp.addHeader("Accept", "text/event-stream");
    const char* headerKeys[] = {"Location"};
    fbStreamHttp.collectHeaders(headerKeys, 1);
    int code = fbStreamHttp.GET();
    if (code == 200) {
      fbStreamActive = true;
      fbStreamLastActivity = millis();
      Serial.println("[FIREBASE STREAM] Da mo luong nhan lenh tuc thi (<150ms)!");
      return true;
    }
    fbStreamHttp.end();
  }
  return false;
}

void docStreamFirebase() {
  if (!fbStreamActive) return;

  WiFiClient* stream = fbStreamHttp.getStreamPtr();
  if (!stream || !fbStreamClient.connected()) {
    Serial.println("[FIREBASE STREAM] Mat ket noi, dang khoi phuc...");
    dongStreamFirebase();
    return;
  }

  // Đọc không chặn từng byte cho tới khi gặp ký tự xuống dòng
  static String sseLineBuffer = "";
  while (stream->available()) {
    char c = (char)stream->read();
    fbStreamLastActivity = millis();
    if (c == '\r') continue;
    if (c == '\n') {
      sseLineBuffer.trim();
      if (sseLineBuffer.startsWith("data:")) {
        String jsonData = sseLineBuffer.substring(5);
        jsonData.trim();
        if (jsonData != "null" && jsonData.length() > 2) {
          xuLyPayloadLenhFirebase(jsonData);
        }
      }
      sseLineBuffer = "";
    } else if (sseLineBuffer.length() < 1024) {
      sseLineBuffer += c;
    }
  }

  // Firebase gửi keep-alive mỗi 30s; quá 40s không thấy tín hiệu thì mở lại stream
  if (millis() - fbStreamLastActivity > 40000) {
    Serial.println("[FIREBASE STREAM] Timeout keep-alive, dang mo lai...");
    dongStreamFirebase();
  }
}

// ==================================================
// 14. API WEB SERVER NỘI BỘ (LAN DIRECT)
// ==================================================
void thietLapCORS() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void xuLyOptions() {
  thietLapCORS();
  server.send(204);
}

void xuLyLayCamBien() {
  thietLapCORS();
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyDieuKhienCua() {
  thietLapCORS();
  String body = server.arg("plain");
  // Kiểm tra chính xác giá trị JSON để tránh nhầm tên khóa "open" khi nhận {"open":false}
  bool yeuCauMo = (body.indexOf("\"open\":true") >= 0 || body.indexOf("\"action\":\"OPEN\"") >= 0 || body.indexOf("\"gate\":true") >= 0);
  bool yeuCauDong = (body.indexOf("\"open\":false") >= 0 || body.indexOf("\"action\":\"CLOSE\"") >= 0 || body.indexOf("\"gate\":false") >= 0);

  if (yeuCauMo && !yeuCauDong) {
    if (!trangThaiCua) moCua("Web App LAN", false);
  } else if (yeuCauDong) {
    if (trangThaiCua) dongCua("Web App LAN");
  }
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyDieuKhienDen() {
  thietLapCORS();
  String body = server.arg("plain");
  bool daXuLy = false;

  // Hỗ trợ bật/tắt đồng loạt cả 3 đèn khi nhận {"led":"all","on":true/false}
  if (body.indexOf("\"led\":\"all\"") >= 0) {
    bool batTatCa = (body.indexOf("\"on\":true") >= 0 || body.indexOf("\"light\":true") >= 0);
    datTrangThaiDen(batTatCa, "Web App LAN");
    datTrangThaiDenPIR(batTatCa, "Web App LAN");
    datTrangThaiDenLua(batTatCa, "Web App LAN");
    daXuLy = true;
  } else {
    // Kiểm tra lệnh riêng cho từng đèn trong 3 công tắc
    if (body.indexOf("\"led_flame\":true") >= 0 || (body.indexOf("\"led\":\"flame\"") >= 0 && body.indexOf("\"on\":true") >= 0)) {
      datTrangThaiDenLua(true, "Web App LAN");
      daXuLy = true;
    } else if (body.indexOf("\"led_flame\":false") >= 0 || (body.indexOf("\"led\":\"flame\"") >= 0 && body.indexOf("\"on\":false") >= 0)) {
      datTrangThaiDenLua(false, "Web App LAN");
      daXuLy = true;
    }

    if (body.indexOf("\"led_pir\":true") >= 0 || (body.indexOf("\"led\":\"pir\"") >= 0 && body.indexOf("\"on\":true") >= 0)) {
      datTrangThaiDenPIR(true, "Web App LAN");
      daXuLy = true;
    } else if (body.indexOf("\"led_pir\":false") >= 0 || (body.indexOf("\"led\":\"pir\"") >= 0 && body.indexOf("\"on\":false") >= 0)) {
      datTrangThaiDenPIR(false, "Web App LAN");
      daXuLy = true;
    }

    if (body.indexOf("\"led_sound\":true") >= 0 || (body.indexOf("\"led\":\"sound\"") >= 0 && body.indexOf("\"on\":true") >= 0)) {
      datTrangThaiDen(true, "Web App LAN");
      daXuLy = true;
    } else if (body.indexOf("\"led_sound\":false") >= 0 || (body.indexOf("\"led\":\"sound\"") >= 0 && body.indexOf("\"on\":false") >= 0)) {
      datTrangThaiDen(false, "Web App LAN");
      daXuLy = true;
    }

    // Giữ tương thích hoàn toàn với payload cũ {"light":true/false,"on":true/false}
    if (!daXuLy) {
      bool batDen = (body.indexOf("\"light\":true") >= 0 || body.indexOf("\"on\":true") >= 0);
      datTrangThaiDen(batDen, "Web App LAN");
    }
  }

  server.send(200, "application/json", taoChuoiJson());
}

void xuLyLayDanhSachThe() {
  thietLapCORS();
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyHocTheLAN() {
  thietLapCORS();
  String body = server.arg("plain");
  bool yeuCauTat = (body.indexOf("\"enable\":false") >= 0 || body.indexOf("\"enroll\":false") >= 0);
  batCheDoHocThe(!yeuCauTat);
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyThemTheLAN() {
  thietLapCORS();
  String body = server.arg("plain");
  String uid = layGiaTriJsonString(body, "uid");
  bool ok = themTheVaoDanhSach(uid, true);
  server.send(ok ? 200 : 400, "application/json", taoChuoiJson());
}

void xuLyXoaTheLAN() {
  thietLapCORS();
  String body = server.arg("plain");
  String uid = layGiaTriJsonString(body, "uid");
  xoaTheKhoiDanhSach(uid, true);
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyXoaTatCaTheLAN() {
  thietLapCORS();
  xoaTatCaTheRFID(false);
  server.send(200, "application/json", taoChuoiJson());
}

void xuLyResetMaster() {
  thietLapCORS();
  xoaTatCaTheRFID(true);
  Serial.println("[RESET] Da xoa danh sach the & bat hoc the qua Web LAN!");
  server.send(200, "application/json", taoChuoiJson());
}

// ==================================================
// 15. KẾT NỐI WI-FI & TASK MẠNG INTERNET
// ==================================================
void ketNoiWiFi() {
  WiFi.mode(WIFI_STA);
  // Tắt chế độ ngủ modem Wi-Fi để phản hồi LAN & Firebase tức thì không bị trễ beacon
  WiFi.setSleep(false);
  WiFi.begin(ssid, password);
  Serial.print("[WIFI] Dang ket noi toi ");
  Serial.println(ssid);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 15000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    WiFi.setSleep(false);
    Serial.println("\n[WIFI] Ket noi thanh cong!");
    Serial.print("[WIFI] Dia chi IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[WIFI] Ket noi that bai! He thong chay offline che do cuc bo.");
  }
  delay(1000);
}

void taskMangInternet(void *pvParameters) {
  unsigned long thoiGianGuiCloud = 0;
  unsigned long thoiGianKiemTraLenh = 0;
  unsigned long thoiGianThuMoStream = 0;

  for (;;) {
    if (WiFi.status() != WL_CONNECTED) {
      dongStreamFirebase();
      WiFi.reconnect();
      vTaskDelay(pdMS_TO_TICKS(5000));
      continue;
    }

    unsigned long hienTai = millis();

    // 1. Duy trì luồng nhận lệnh Firebase SSE thời gian thực (<150ms)
    if (!fbStreamActive && (hienTai - thoiGianThuMoStream >= 4000)) {
      thoiGianThuMoStream = millis();
      ketNoiStreamFirebase();
    }

    if (fbStreamActive) {
      docStreamFirebase();
    } else if (hienTai - thoiGianKiemTraLenh >= 500) {
      // Dự phòng nếu stream chưa mở được: dùng kết nối Keep-Alive tái sử dụng
      thoiGianKiemTraLenh = millis();
      kiemTraLenhFirebase();
    }

    // 2. Đẩy telemetry lên Firebase ngay khi có thay đổi phần cứng hoặc định kỳ mỗi 4 giây
    hienTai = millis();
    if (canGuiCloudNgay || (hienTai - thoiGianGuiCloud >= 4000)) {
      canGuiCloudNgay = false;
      thoiGianGuiCloud = millis();
      guiDuLieuCloud();
    }

    vTaskDelay(pdMS_TO_TICKS(10));
  }
}

// ==================================================
// 16. SETUP
// ==================================================
void setup() {
  Serial.begin(115200);
  delay(500);

  // Khởi tạo khóa mutex bảo vệ danh sách thẻ RFID dùng chung giữa 2 nhân ESP32
  rfidMutex = xSemaphoreCreateMutex();

  Serial.println("\n========================================================");
  Serial.println("  ESP32 SMART HOME - NHOM 3 (DUAL CORE + ZERO DELAY)    ");
  Serial.println("========================================================");

  pinMode(BUZZER_PIN, OUTPUT);
  tatCoi(); // Dập sạch xung rò rỉ ngay khi khởi động
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  // Cấu hình 3 chân đèn LED riêng cho Lửa (25), PIR (33), Âm thanh (14) và nháy test khởi động
  pinMode(LED_LUA_PIN, OUTPUT);
  pinMode(LED_PIR_PIN, OUTPUT);
  pinMode(LED_AM_THANH_PIN, OUTPUT);
  digitalWrite(LED_LUA_PIN, LOW);
  digitalWrite(LED_PIR_PIN, LOW);
  digitalWrite(LED_AM_THANH_PIN, LOW);

  digitalWrite(LED_LUA_PIN, HIGH);      delay(200); digitalWrite(LED_LUA_PIN, LOW);
  digitalWrite(LED_PIR_PIN, HIGH);      delay(200); digitalWrite(LED_PIR_PIN, LOW);
  digitalWrite(LED_AM_THANH_PIN, HIGH); delay(200); digitalWrite(LED_AM_THANH_PIN, LOW);
  pinMode(BTN_BOOT, INPUT_PULLUP);

  #if CHE_DO_LUA_ANALOG
    pinMode(FLAME_PIN, INPUT);
    analogReadResolution(12);
  #else
    pinMode(FLAME_PIN, INPUT_PULLDOWN);
  #endif

  // Cấu hình chân cảm biến chuyển động hồng ngoại PIR HC-SR501
  pinMode(PIR_PIN, INPUT_PULLDOWN);

  // Cấu hình chân cảm biến âm thanh LM393 (Digital DO & Analog AO)
  pinMode(SOUND_DO_PIN, INPUT);
  pinMode(SOUND_AO_PIN, INPUT);

  // Gắn ngắt phần cứng cực nhạy bắt xung âm thanh FALLING tức thì (< 1 microsecond)
  attachInterrupt(digitalPinToInterrupt(SOUND_DO_PIN), ngatCamBienAmThanh, FALLING);

  // Đo mức điện áp tĩnh ban đầu của chân AO
  long tongAO = 0;
  for (int i = 0; i < 20; i++) {
    tongAO += analogRead(SOUND_AO_PIN);
    delay(5);
  }
  giaTriAOTinh = tongAO / 20;
  if (giaTriAOTinh < 500 || giaTriAOTinh > 3500) giaTriAOTinh = 1900;

  ESP32PWM::allocateTimer(0);
  servoCua.setPeriodHertz(50);
  servoCua.attach(SERVO_PIN, 500, 2400);
  servoCua.write(GOC_DONG_CUA);

  dht.begin();
  delay(1000);
  float hBanDau = dht.readHumidity();
  float tBanDau = dht.readTemperature();
  if (!isnan(hBanDau) && !isnan(tBanDau) && hBanDau > 0 && tBanDau > 0) {
    doAm = hBanDau;
    nhietDo = tBanDau;
  }

  SPI.begin(SCK_PIN, MISO_PIN, MOSI_PIN, SS_PIN);
  rfid.PCD_Init();
  delay(20);
  toiUuAntenRC522();

  docDanhSachTheRFID();
  ketNoiWiFi();

  server.on("/api/sensors", HTTP_GET, xuLyLayCamBien);
  server.on("/api/gate", HTTP_POST, xuLyDieuKhienCua);
  server.on("/api/light", HTTP_POST, xuLyDieuKhienDen);
  server.on("/api/rfid/cards", HTTP_GET, xuLyLayDanhSachThe);
  server.on("/api/rfid/enroll", HTTP_POST, xuLyHocTheLAN);
  server.on("/api/rfid/add", HTTP_POST, xuLyThemTheLAN);
  server.on("/api/rfid/remove", HTTP_POST, xuLyXoaTheLAN);
  server.on("/api/rfid/clear", HTTP_POST, xuLyXoaTatCaTheLAN);
  server.on("/api/rfid/reset", HTTP_POST, xuLyResetMaster);
  server.on("/api/sensors", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/gate", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/light", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/cards", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/enroll", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/add", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/remove", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/clear", HTTP_OPTIONS, xuLyOptions);
  server.on("/api/rfid/reset", HTTP_OPTIONS, xuLyOptions);
  server.onNotFound(xuLyOptions);
  server.begin();

  irrecv.enableIRIn();

  xTaskCreatePinnedToCore(taskMangInternet, "TaskNet", 16384, NULL, 1, NULL, 0);

  if (soLuongThe == 0) {
    Serial.println("[RFID] Danh sach the dang trong -> Hay bat che do hoc the tren App hoac bam nut BOOT.");
  } else {
    Serial.printf("[RFID] He thong san sang voi %d the hop le -> Quet the RFID de mo cong.\n", soLuongThe);
  }

  phatCoi(1800, 100);
  Serial.println("[HE THONG] San sang hoat dong!");
}

// ==================================================
// 17. VÒNG LẶP LOOP (CHẠY TRÊN NHÂN 1)
// ==================================================
void loop() {

  // Xử lý còi báo động liên tục khi có cháy
  xuLyBaoDongCoi();

  // 0. Xử lý lệnh RFID từ Firebase & tự tắt chế độ học thẻ khi hết 30s (chạy trên Nhân 1 an toàn)
  xuLyLenhRfidCho();
  xuLyHetHanHocThe();

  // 0b. Quét thẻ RFID ưu tiên cao nhất
  kiemTraRFID();

  // 1. Quét cảm biến lửa
  docCamBienLua();

  // 1b. Quét cảm biến chuyển động PIR (HC-SR501)
  docCamBienChuyenDong();

  // 1c. Quét cảm biến âm thanh (LM393 Microphone)
  docCamBienAmThanh();

  // 2. Xử lý Web Server LAN nội bộ tức thì (< 5ms) trên Nhân 1
  server.handleClient();

  // 3. Kiểm tra nút BOOT reset Master
  kiemTraNutBoot();

  // 4. Bắt sóng Remote tức thì
  kiemTraRemoteIR();

  // 5. Quét kép RFID lần 2
  kiemTraRFID();

  // 6. Tự động đóng cửa sau 4s (chỉ khi mở bằng RFID)
  if (dangDemThoiGianDongCua && (millis() - thoiGianMoCuaTuDong >= THOI_GIAN_MO_CUA)) {
    dongCua("Tu dong dong sau 4s");
  }

  // 7. Đọc cảm biến DHT11 mỗi 5s
  docCamBienDHT();

  delayMicroseconds(200);
  yield();
}
