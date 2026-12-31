'use strict';
/* ===== DỮ LIỆU GAME =====
   Muốn thêm món, nguyên liệu, khách, phòng: chỉ sửa file này.
   Ảnh: đặt file vào thư mục assets/ rồi ghi đường dẫn vào trường img. */

const CONFIG = {
  daysPerSeason: 7,      // mỗi mùa kéo dài bao nhiêu ngày (bản thử: 7 cho nhanh thấy đổi mùa)
  startSeason: 0,        // 0 = Xuân
  startWeekday: 0,       // 0 = Thứ Hai (ngày 1 của game rơi vào thứ mấy)
  startMoney: 300,
  startMood: 15,         // thanh "chữa lành" 0-100
  startHygiene: 40,      // vệ sinh tiệm lúc đầu (khi dọn xong gian trước nhà sẽ lên 70)
  startWare: 6,          // số bộ chén bát ban đầu
  onlineDelayDays: 2,
  plots: 4,
  fishPerDay: 3,         // số lần thả cần tối đa mỗi ngày
  unit: 'xu',
  hygiene: { perDay: 8, perCustomer: 1.2, mopGain: 30, afterRoom: 70 },
  /* Phục vụ 12:00 đến 21:00 = 18 bước x 30 phút. Hai đợt đông: trưa 12:30-13:30, tối 18:30-19:30.
     rushScale giữ tổng số khách mỗi ngày bằng thời 10 bước (tổng đường cũ 10,2 / tổng đường mới 15,4). */
  /* độ thân thiết với khách quen: mức = [tên, điểm cần để đạt]; mỗi lần ghé +visit, gọi đúng món yêu thích +fav; khách đã gặp ghé tiệm mỗi ngày với xác suất visitChance */
  bond: { levels: [['Người lạ', 0], ['Quen mặt', 8], ['Quen thân', 25], ['Thân thiết', 50], ['Tri kỷ', 90]], visit: 2, fav: 4, favChance: 0.7, visitChance: 0.45, giftQty: 3 },
  service: { steps: 18, startHour: 12, baseRate: 0.6, repDiv: 30, rushScale: 0.662, seats: 6,
             rush: [0.5, 1, 1.3, 1.1, 0.7, 0.45, 0.3, 0.3, 0.35, 0.5, 0.7, 0.9, 1.3, 1.6, 1.6, 1.3, 0.9, 0.6] }
};

const PHASES = [
  { id: 'chuanbi', name: 'Chuẩn bị' },
  { id: 'phucvu',  name: 'Phục vụ' },
  { id: 'don',     name: 'Dọn dẹp' }
];

const GAME_TITLE = 'Góc Phố Chưa Lên Đèn';
const DEFAULT_NAME = '{ten}';   // chỉ dùng để hiện thử khi chưa có tên

const SEASONS = [
  { id: 'xuan', name: 'Xuân',   note: 'Rau non mọc nhanh, trời dịu.', desc: 'Mưa phùn lất phất, cây trong sân đâm chồi. Buổi sáng mát, buổi tối dịu. Người ta thèm những món nhẹ và thơm mùi rau.' },
  { id: 'ha',   name: 'Hạ',   temp: -1,  note: 'Nắng gắt, món mát được ưa chuộng.', desc: 'Nắng đổ xuống con phố, tiếng ve kéo dài đến tận chiều. Khách vào quán tìm chỗ mát và những món lạnh.' },
  { id: 'thu',  name: 'Thu',  temp: 0.4, note: 'Gió se lạnh, nguyên liệu dồi dào.', desc: 'Gió se lạnh, lá vàng rơi trước hiên. Vườn và ao cho nhiều nhất, bếp lên lửa sớm hơn.' },
  { id: 'dong', name: 'Đông', note: 'Ao ít cá, ai cũng muốn món nóng.', desc: 'Trời tối sớm, hơi thở thành khói trắng. Ao ít cá, nhưng ai ghé quán cũng muốn một bát nóng cầm trong tay.' }
];

/* customers: hệ số lượng khách; rain: mưa */
const WEATHER = [
  { id: 'nang', name: 'Nắng',      customers: 1.2, desc: 'Trời trong, nắng chiếu thẳng xuống mái hiên. Người ta ra đường nhiều, quán đông khách hơn thường lệ.' },
  { id: 'may',  name: 'Nhiều mây', customers: 1.0, desc: 'Mây phủ kín, ánh sáng dịu và không gắt. Một ngày bình thường, khách đến đều đều.' },
  { id: 'mua',  name: 'Mưa',       customers: 0.6, rain: true, desc: 'Mưa rả rích trên mái ngói. Phố vắng, không ra ao câu được, nhưng vườn được tưới và rau lớn nhanh hơn.' },
  { id: 'lanh', name: 'Trời lạnh', customers: 0.9, desc: 'Gió lạnh luồn qua khe cửa. Ít người ra ngoài, nhưng ai ghé quán cũng muốn một món nóng.' }
];
const WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

/* Nhiệt độ cao nhất trong ngày (°C) = nền theo mùa + chênh theo thời tiết + dao động ngẫu nhiên.
   Nhiệt độ này quyết định khách chuộng món nóng hay món mát. */
const TEMP = {
  base:    { xuan: 22, ha: 32, thu: 21, dong: 11 },
  weather: { nang: 3, may: 0, mua: -3, lanh: -6 },
  swing: 2,
  timeOffset: { sang: -3, chieu: 0, toi: -3, dem: -6 }
};

const WEATHER_BY_SEASON = {
  xuan: { nang: 35, may: 35, mua: 30 },
  ha:   { nang: 55, may: 20, mua: 25 },
  thu:  { nang: 30, may: 45, mua: 25 },
  dong: { may: 40, mua: 25, lanh: 35 }
};

/* Ảnh cảnh do bạn vẽ: key = mùa_thờitiết_buổi, ví dụ 'xuan_nang_sang': 'assets/scene/xuan_nang_sang.png'
   Buổi: sang, chieu, toi, dem. Khi chưa có ảnh, game dùng cảnh vẽ tạm. */
const SCENE_IMAGES = {};

/* source: market (siêu thị, mua ngay) | online (đặt, giao sau vài ngày) | garden | coop | pond */
const ITEMS = [
  { id: 'gao_nep',   name: 'Gạo nếp',    source: 'market', price: 5, desc: 'Hạt tròn, dẻo và thơm. Nền của rất nhiều món bà từng nấu.' },
  { id: 'banh_trang',name: 'Bánh tráng', source: 'market', price: 4, desc: 'Những tấm bánh mỏng phơi nắng, nhúng nước là mềm. Dùng để cuốn.' },
  { id: 'gao_te',    name: 'Gạo tẻ',     source: 'market', price: 4, desc: 'Hạt gạo trắng dài, nấu cơm hay nấu cháo đều mềm. Món nào cần nền gạo nhẹ thì dùng loại này.' },
  { id: 'trung_muoi', name: 'Trứng muối', source: 'market', price: 7, desc: 'Trứng vịt muối lâu ngày, lòng đỏ sánh màu cam, vị mặn bùi. Bổ đôi đặt lên bát cháo nóng là đủ đậm đà.' },
  { id: 'bun',       name: 'Bún',        source: 'market', price: 4, desc: 'Sợi bún trắng mịn, ăn mát. Hợp với ngày nắng.' },
  { id: 'mi',        name: 'Mì trứng',   source: 'market', price: 6, desc: 'Sợi mì vàng làm từ trứng, dai và thơm.' },
  { id: 'thit',      name: 'Thịt heo',   source: 'market', price: 8, desc: 'Thịt heo tươi mua ở chợ buổi sáng. Dùng cho phần nhân và nước dùng.' },
  { id: 'tra_den',   name: 'Trà đen',    source: 'market', price: 5, desc: 'Trà đen đậm vị, nền của ly trà sữa.' },
  { id: 'sua',       name: 'Sữa',        source: 'market', price: 6, desc: 'Sữa tươi béo nhẹ. Hợp với trà và kem phô mai.' },
  { id: 'nuoc_rua_chen', name: 'Nước rửa chén', source: 'market', price: 3, desc: 'Dùng để rửa chén bát sau mỗi buổi phục vụ. Hết thì chén bẩn không rửa được.' },
  { id: 'nuoc_lau',  name: 'Nước lau sàn', source: 'market', price: 4, desc: 'Dùng để lau dọn tiệm. Tiệm sạch thì khách mới muốn ghé.' },
  { id: 'tran_chau', name: 'Trân châu',  source: 'online', price: 12, desc: 'Trân châu dai ngọt, phải đặt online nên giao chậm vài ngày.' },
  { id: 'kem_pho_mai', name: 'Kem phô mai', source: 'online', price: 15, desc: 'Lớp kem mặn béo phủ trên ly trà. Hàng đặt online, giao chậm.' },
  { id: 'cai_thia',  name: 'Cải thìa',   source: 'garden', desc: 'Cải thìa xanh, ngọt nước. Trồng được vào mùa mát.' },
  { id: 'hanh_la',   name: 'Hành lá',    source: 'garden', desc: 'Hành lá mọc nhanh, cắt xong lại mọc. Món nào cũng cần một nhúm.' },
  { id: 'rau_thom',  name: 'Rau thơm',   source: 'garden', desc: 'Rau thơm cho mùi dậy lên. Hợp với món cuốn.' },
  { id: 'trung',     name: 'Trứng gà',   source: 'coop', desc: 'Trứng gà do gà nhà đẻ. Cho gà ăn hôm nay, sáng mai có trứng.' },
  { id: 'banh_mi', name: 'Bánh mì', source: 'market', price: 5, desc: 'Ổ bánh mì vỏ giòn, ruột xốp. Ăn kèm nước sốt hay nhân mặn đều hợp.' },
  { id: 'banh_pho', name: 'Bánh phở', source: 'market', price: 5, desc: 'Sợi bánh phở trắng mềm, bản to. Nền của tô phở nóng.' },
  { id: 'nui', name: 'Nui', source: 'market', price: 5, desc: 'Nui ống uốn cong, nấu nhanh, xào hay nấu nước đều được.' },
  { id: 'thit_bo', name: 'Thịt bò', source: 'market', price: 14, desc: 'Thịt bò tươi, dùng thái lát mỏng cho phở hay xào nhanh trên lửa lớn.' },
  { id: 'thit_ga', name: 'Thịt gà', source: 'market', price: 10, desc: 'Thịt gà ta chắc thịt, luộc lên ngọt nước.' },
  { id: 'nam_huong', name: 'Nấm hương', source: 'market', price: 8, desc: 'Nấm hương khô thơm, ngâm mềm rồi mới nấu. Thêm vị đậm cho nước dùng.' },
  { id: 'dau_hu', name: 'Đậu hũ', source: 'market', price: 4, desc: 'Đậu hũ trắng mềm, chiên vàng hay thả vào nước dùng đều ngon.' },
  { id: 'dau_phong', name: 'Đậu phộng', source: 'market', price: 5, desc: 'Đậu phộng rang giã nhỏ, rắc lên món để thêm bùi.' },
  { id: 'nuoc_tuong', name: 'Nước tương lên men', source: 'market', price: 6, desc: 'Nước tương ủ lâu ngày, màu nâu đậm, vị mặn dịu và thơm.' },
  { id: 'gung', name: 'Gừng', source: 'market', price: 4, desc: 'Củ gừng thơm cay, khử mùi tanh và làm ấm bụng.' },
  { id: 'dau_xanh', name: 'Đậu xanh', source: 'market', price: 5, desc: 'Đậu xanh đã tách vỏ, nấu lên bở và thơm. Nền của các món chè.' },
  { id: 'khoai', name: 'Khoai', source: 'market', price: 5, desc: 'Khoai lang và khoai môn, nấu chè thì mềm dẻo, ngọt bùi.' },
  { id: 'nuoc_cot_dua', name: 'Nước cốt dừa', source: 'market', price: 6, desc: 'Nước cốt dừa béo ngậy, rưới lên chè cho thơm.' },
  { id: 'ca_chua', name: 'Cà chua', source: 'garden', desc: 'Cà chua chín đỏ, chua ngọt tự nhiên. Trồng được vào mùa ấm.' },
  { id: 'tom',       name: 'Tôm',        source: 'pond', sell: 8, desc: 'Tôm nhỏ câu được ở ao. Dùng nấu hoặc đem bán lại.' },
  { id: 'ca',        name: 'Cá',         source: 'pond', sell: 12, desc: 'Cá câu được ở ao, mùa đông ít hơn. Có thể đem bán lại.' }
];

const WARE_PRICE = 12;   // giá thêm 1 bộ chén bát
const START_INV = { gao_nep: 4, hanh_la: 2, trung: 2, banh_trang: 2, bun: 2, rau_thom: 1, tom: 1, nuoc_rua_chen: 3, nuoc_lau: 2 };

const CROPS = [
  { id: 'cai_thia', name: 'Cải thìa', seasons: ['xuan', 'thu', 'dong'],       days: 3, yield: 2, seed: 3, best: ['dong'] },
  { id: 'hanh_la',  name: 'Hành lá',  seasons: ['xuan', 'ha', 'thu', 'dong'], days: 2, yield: 3, seed: 2, best: ['xuan'] },
  { id: 'rau_thom', name: 'Rau thơm', seasons: ['xuan', 'ha', 'thu'],         days: 2, yield: 2, seed: 3, best: ['ha'] },
  { id: 'ca_chua',  name: 'Cà chua',  seasons: ['xuan', 'ha', 'thu'],         days: 4, yield: 2, seed: 4, best: ['ha'] }
];

const COOP = { feedCost: 2, eggs: 2, streak: 3 };
/* chăm sóc: tưới nước, bón phân, mùa hợp; chất lượng 0 thường, 1 ngon, 2 tuyệt hảo; mỗi bậc cộng % giá món */
/* các hành động nấu: g = kiểu thao tác nhỏ; zone = độ rộng vùng chín tốt (càng nhỏ càng khó) */
const COOK_ACTS = {
  cat:   { n: 'Cắt, thái', g: 'cut' },
  xao:   { n: 'Xào', g: 'stir' },
  hap:   { n: 'Hấp', g: 'heat', zone: 0.30, secs: 5 },
  luoc:  { n: 'Luộc', g: 'heat', zone: 0.26, secs: 4.5 },
  nuong: { n: 'Nướng', g: 'heat', zone: 0.18, secs: 3.6 },
  tron:  { n: 'Trộn, bày', g: 'prep' }
};
const COOK_PASS = 0.6;   // điểm trung bình các bước từ mức này trở lên tính là nấu tốt (cảnh nấu trong sự kiện)
const COOK_DEFAULT = [{ a: 'cat', t: 'Sơ chế nguyên liệu' }, { a: 'xao', t: 'Nấu món trên bếp' }, { a: 'tron', t: 'Bày ra đĩa' }];
const CARE = { flopPct: 40,  fertCost: 3, priceUp: 15, tiers: ['Thường', 'Ngon', 'Tuyệt hảo'], stages: ['Hạt', 'Nảy mầm', 'Đang lớn', 'Chín'] };
const POND_DESC = 'Cái ao sau nhà, nước phẳng và có tôm cá. Ngồi thả cần là cách nghỉ ngơi bà hay dùng.';

/* trọng số khi câu cá theo mùa */
const POND = {
  xuan: { tom: 35, ca: 40, none: 25 },
  ha:   { tom: 45, ca: 35, none: 20 },
  thu:  { tom: 35, ca: 45, none: 20 },
  dong: { tom: 15, ca: 45, none: 40 }
};

const ROOMS = [
  { id: 'bep', desc: 'Căn bếp củi của bà, tủ bát còn vài thứ bà để lại. Dọn xong là có chỗ nấu.',      name: 'Bếp của bà',      steps: 2, unlock: 'Nấu ăn',           img: null },
  { id: 'san', desc: 'Sân gạch rêu phủ, góc vườn bỏ hoang và chuồng gà cũ. Dọn xong là trồng rau, nuôi gà được.',      name: 'Sân vườn',        steps: 2, unlock: 'Trồng rau, nuôi gà', img: null },
  { id: 'tiem', desc: 'Gian trước nhà nhìn ra phố, có cánh cửa gỗ kẹt. Đây sẽ là chỗ mở quán.',     name: 'Gian trước nhà',  steps: 3, unlock: 'Mở tiệm',           img: null },
  { id: 'phong_ba', desc: 'Phòng riêng của bà, mọi thứ vẫn giữ nguyên như ngày bà đi. Có điều gì đó bà để lại.', name: 'Phòng của bà',    steps: 2, unlock: 'Trang công thức cuối của bà', img: null,
    reward: { unlock: 'tra_sua', mood: 8, text: 'Dưới gối của bà có một trang sổ gấp lại: công thức trà sữa kem phô mai.' } }
];

const RECIPES = [
  { id: 'xoi_nep_nuong', desc: 'Xôi nếp nướng vàng giòn ngoài, dẻo thơm trong. Món bà hay làm cho cả xóm vào buổi sáng lạnh.', name: 'Xôi nếp nướng', warm: 1, cook: [{ a: 'cat', t: 'Thái hành lá thành khúc nhỏ' }, { a: 'hap', t: 'Hấp xôi cho chín dẻo' }, { a: 'nuong', t: 'Nướng xôi cho vàng giòn' }], price: 28, seasons: ['xuan', 'thu', 'dong'],
    needs: { gao_nep: 2, hanh_la: 1, trung: 1 }, img: null, how: 'Có sẵn trong sổ của bà.' },
  { id: 'goi_cuon', desc: 'Gỏi cuốn tôm rau thơm, chấm nước mắm chua ngọt. Món mát cho những ngày nắng.', name: 'Gỏi cuốn', warm: -1, cook: [{ a: 'cat', t: 'Thái rau thơm' }, { a: 'luoc', t: 'Luộc tôm vừa chín tới' }, { a: 'tron', t: 'Cuốn gỏi cuốn' }], price: 32, seasons: ['xuan', 'ha', 'thu'],
    needs: { banh_trang: 1, bun: 1, tom: 1, rau_thom: 1 }, img: null, how: 'Có sẵn trong sổ của bà.' },
  { id: 'mi_hoanh_thanh', desc: 'Bát mì hoành thánh nước trong, vị đậm. Công thức thuộc về một người khách đặc biệt.', name: 'Mì hoành thánh', warm: 1, cook: [{ a: 'cat', t: 'Thái thịt và cải thìa' }, { a: 'xao', t: 'Xào nhân hoành thánh' }, { a: 'luoc', t: 'Luộc mì và hoành thánh' }, { a: 'tron', t: 'Bày ra bát' }], price: 48, seasons: ['thu', 'dong'],
    needs: { mi: 1, thit: 1, tom: 1, cai_thia: 1 }, img: null, how: 'Học từ một vị khách đặc biệt, hoặc mua sách ở chợ.' },
  { id: 'tra_sua', desc: 'Trà sữa phủ kem phô mai khè lửa. Trang công thức cuối cùng bà giấu dưới gối.', name: 'Trà sữa kem phô mai', warm: -1, cook: [{ a: 'luoc', t: 'Nấu trà đen' }, { a: 'tron', t: 'Trộn sữa và trân châu' }, { a: 'nuong', t: 'Khè lửa kem phô mai' }], price: 40, seasons: ['xuan', 'ha', 'thu', 'dong'],
    needs: { tra_den: 1, sua: 1, tran_chau: 1, kem_pho_mai: 1 }, img: null, how: 'Dọn phòng của bà để tìm thấy.' },
  { id: 'chao_trang_trung_muoi', desc: 'Bát cháo trắng nấu nhừ, thêm nửa quả trứng muối lòng đào, hành lá và chút hành phi. Món Anh Thi tự tay nấu lần đầu.', name: 'Cháo trắng trứng muối', warm: 1, cook: [{ a: 'cat', t: 'Thái hành lá' }, { a: 'luoc', t: 'Nấu cháo cho nhừ' }, { a: 'tron', t: 'Thêm trứng muối, hành lá, bày ra bát' }], price: 30, seasons: ['xuan', 'ha', 'thu', 'dong'],
    needs: { gao_te: 1, trung_muoi: 1, hanh_la: 1 }, img: null, how: 'Anh Thi nấu lần đầu cùng Ngữ Ninh trong một buổi chiều ở quán.' },
  { id: 'banh_mi_xiu_mai', desc: 'Những viên xíu mại thịt heo sốt cà chua nóng hổi, ăn kèm bánh mì giòn để chấm.', name: 'Bánh mì xíu mại', warm: 1, cook: [{ a: 'cat', t: 'Thái hành lá và cà chua' }, { a: 'hap', t: 'Hấp xíu mại cho chín mềm' }, { a: 'tron', t: 'Rưới sốt, bày bánh mì kèm bên' }], price: 36, seasons: ['xuan', 'thu', 'dong'],
    needs: { banh_mi: 1, thit: 1, ca_chua: 1, hanh_la: 1 }, img: null, how: 'Mua sách ở chợ (70 xu).' },
  { id: 'bun_moc', desc: 'Tô bún nước trong, mọc viên nấm hương, giò thái lát và sườn mềm. Vị thanh mà đậm.', name: 'Bún mọc', warm: 1, cook: [{ a: 'cat', t: 'Thái giò và nấm' }, { a: 'luoc', t: 'Nấu nước dùng và mọc' }, { a: 'tron', t: 'Bày bún, mọc, giò ra tô' }], price: 46, seasons: ['xuan', 'thu', 'dong'],
    needs: { bun: 1, thit: 2, nam_huong: 1, hanh_la: 1 }, img: null, how: 'Mua sách ở chợ (90 xu).' },
  { id: 'bun_rieu', desc: 'Bún riêu nước chua ngọt màu cà chua, riêu tôm xốp, đậu hũ chiên vàng, ăn kèm rau sống và mắm tôm.', name: 'Bún riêu', warm: 1, cook: [{ a: 'cat', t: 'Thái cà chua và hành' }, { a: 'xao', t: 'Xào cà chua, đậu hũ lên màu' }, { a: 'luoc', t: 'Nấu riêu với nước dùng' }, { a: 'tron', t: 'Chan nước, bày bún' }], price: 50, seasons: ['xuan', 'thu', 'dong'],
    needs: { bun: 1, tom: 1, ca_chua: 1, dau_hu: 1, hanh_la: 1 }, img: null, how: 'Mua sách ở chợ (100 xu).' },
  { id: 'bun_thit_nuong', desc: 'Bún tươi, thịt nướng thơm, chả giò vàng giòn, rau sống và đậu phộng, chan nước mắm chua ngọt.', name: 'Bún thịt nướng', warm: -1, cook: [{ a: 'cat', t: 'Thái thịt và rau sống' }, { a: 'nuong', t: 'Nướng thịt cho thơm cháy cạnh' }, { a: 'tron', t: 'Bày bún, rau, rắc đậu phộng' }], price: 52, seasons: ['xuan', 'ha', 'thu'],
    needs: { bun: 1, thit: 2, rau_thom: 1, dau_phong: 1, banh_trang: 1 }, img: null, how: 'Mua sách ở chợ (100 xu).' },
  { id: 'ca_hap_nuoc_tuong_len_men', desc: 'Cá câu ở ao hấp gừng, rưới nước tương lên men đậm đà. Món mâm cơm bà hay làm khi nhà có khách.', name: 'Cá hấp nước tương lên men', warm: 1, cook: [{ a: 'cat', t: 'Thái gừng, hành, ớt' }, { a: 'hap', t: 'Hấp cá cho chín tới' }, { a: 'tron', t: 'Rưới nước tương nóng, rắc hành' }], price: 60, seasons: ['xuan', 'thu', 'dong'],
    needs: { ca: 1, nuoc_tuong: 1, gung: 1, hanh_la: 1 }, img: null, how: 'Mua sách ở chợ (130 xu).' },
  { id: 'che_ba_ba', desc: 'Chè ngọt dịu nấu từ đậu xanh, khoai và nước cốt dừa, thơm mùi lá dứa. Ăn ấm vào ngày se lạnh.', name: 'Chè ba ba', warm: 1, cook: [{ a: 'luoc', t: 'Nấu đậu xanh cho bở' }, { a: 'luoc', t: 'Nấu khoai cho mềm' }, { a: 'tron', t: 'Múc ra bát, rưới nước cốt dừa' }], price: 34, seasons: ['xuan', 'thu', 'dong'],
    needs: { dau_xanh: 1, khoai: 1, nuoc_cot_dua: 1 }, img: null, how: 'Mua sách ở chợ (60 xu).' },
  { id: 'nui_xao_bo', desc: 'Nui xào bò mềm với cà chua và cải thìa, ăn kèm tương ớt cay nhẹ.', name: 'Nui xào bò', warm: 1, cook: [{ a: 'cat', t: 'Thái bò và cà chua' }, { a: 'xao', t: 'Xào bò lửa lớn' }, { a: 'xao', t: 'Xào nui với rau' }, { a: 'tron', t: 'Bày ra đĩa' }], price: 56, seasons: ['xuan', 'ha', 'thu', 'dong'],
    needs: { nui: 1, thit_bo: 1, ca_chua: 1, cai_thia: 1 }, img: null, how: 'Mua sách ở chợ (110 xu).' },
  { id: 'pho_bo', desc: 'Tô phở bò nước trong ngọt xương, bò tái và gầu, rau thơm, giá, chanh ớt. Món sáng lạnh kinh điển.', name: 'Phở bò', warm: 1, cook: [{ a: 'cat', t: 'Thái bò và hành' }, { a: 'luoc', t: 'Chần bánh phở, nấu nước dùng' }, { a: 'tron', t: 'Xếp bò, rau thơm lên tô' }], price: 58, seasons: ['thu', 'dong', 'xuan'],
    needs: { banh_pho: 1, thit_bo: 1, hanh_la: 1, rau_thom: 1 }, img: null, how: 'Mua sách ở chợ (140 xu).' },
  { id: 'pho_ga', desc: 'Phở gà nước trong vàng nhạt, thịt gà xé mềm, da vàng bóng, chấm muối tiêu chanh.', name: 'Phở gà', warm: 1, cook: [{ a: 'cat', t: 'Xé gà, thái hành' }, { a: 'luoc', t: 'Luộc gà, chần bánh phở' }, { a: 'tron', t: 'Xếp gà, rau thơm lên tô' }], price: 50, seasons: ['thu', 'dong', 'xuan'],
    needs: { banh_pho: 1, thit_ga: 1, hanh_la: 1, rau_thom: 1 }, img: null, how: 'Mua sách ở chợ (120 xu).' }
];
const START_RECIPES = ['xoi_nep_nuong', 'goi_cuon'];
const PORTIONS_PER_BATCH = 3;

const BOOKS = [
  { id: 'sach_mi', name: 'Sách "Mì và hoành thánh"', price: 80, unlock: 'mi_hoanh_thanh' },
  { id: 'sach_banh_mi_xiu_mai', name: 'Sách "Bánh mì xíu mại"', price: 70, unlock: 'banh_mi_xiu_mai' },
  { id: 'sach_bun_moc', name: 'Sách "Bún mọc"', price: 90, unlock: 'bun_moc' },
  { id: 'sach_bun_rieu', name: 'Sách "Bún riêu"', price: 100, unlock: 'bun_rieu' },
  { id: 'sach_bun_thit_nuong', name: 'Sách "Bún thịt nướng"', price: 100, unlock: 'bun_thit_nuong' },
  { id: 'sach_ca_hap_nuoc_tuong_len_men', name: 'Sách "Cá hấp nước tương lên men"', price: 130, unlock: 'ca_hap_nuoc_tuong_len_men' },
  { id: 'sach_che_ba_ba', name: 'Sách "Chè ba ba"', price: 60, unlock: 'che_ba_ba' },
  { id: 'sach_nui_xao_bo', name: 'Sách "Nui xào bò"', price: 110, unlock: 'nui_xao_bo' },
  { id: 'sach_pho_bo', name: 'Sách "Phở bò"', price: 140, unlock: 'pho_bo' },
  { id: 'sach_pho_ga', name: 'Sách "Phở gà"', price: 120, unlock: 'pho_ga' }
];

/* ===== KHÁCH ĐẶC BIỆT (mẫu) =====
   Bạn vẽ khách rồi điền img. Mỗi lựa chọn: text, next (id nút kế, null = kết thúc),
   fx = hiệu ứng: mood, money, rep, unlock (id món), flag (tên route). */
const GUESTS = [
  { id: 'khach_la', name: 'Khách lạ (mẫu)', desc: 'Một vị khách lớn tuổi, ăn nói nhẹ nhàng, biết công thức mì hoành thánh của nhà. Đây là khách mẫu, bạn sẽ thay bằng khách do bạn vẽ.', img: null, exprs: [] },
  { id: 'trac_chi_quan', file: 'trac_chi_quan', name: 'Trác Chỉ Quân', alias: '', age: '28 tuổi', job: 'Bác sĩ', desc: 'Trác Chỉ Quân là một nữ bác sĩ ở Quan Châu. Cô ghé tiệm dần dần rồi thành khách quen của Ngữ Ninh.', img: null, exprs: [{ id: 'binh_thuong', name: 'Bình thường' }, { id: 'buon', name: 'Buồn' }, { id: 'vui', name: 'Vui' }, { id: 'ngac_nhien', name: 'Ngạc nhiên' }, { id: 'ngai_ngung', name: 'Ngại ngùng' }] },
  { id: 'nguyen_dinh_anh_thi', file: 'nguyen_dinh_anh_thi', name: 'Nguyễn Đình Anh Thi', alias: '', age: '16 tuổi', desc: 'Nguyễn Đình Anh Thi, 16 tuổi, sống gần căn nhà cũ của bà. Cô bé tò mò về người mới dọn về và hay sang xem Ngữ Ninh nấu ăn.', img: null, exprs: [{ id: 'binh_thuong', name: 'Bình thường' }, { id: 'buon', name: 'Buồn' }, { id: 'vui', name: 'Vui' }, { id: 'ngac_nhien', name: 'Ngạc nhiên' }, { id: 'gian', name: 'Giận' }, { id: 'ngai_ngung', name: 'Ngại ngùng' }] }
];

/* ===== NÂNG CẤP QUÁN =====
   group: banghe, bep, mattien, trangtri. price: giá (xu). rep: danh tiếng cần có (bỏ trống = không cần). story: mã sự kiện phải xảy ra trước (bỏ trống = không cần).
   fx: cust = % khách thêm mỗi ngày; price = % giá bán thêm; mood = chữa lành cộng mỗi đêm; ware = số bộ chén bát thêm (một lần khi mua); hyg = % giảm độ bẩn do khách. */
const UP_GROUPS = [['banghe', 'Bàn ghế'], ['bep', 'Bếp'], ['mattien', 'Bảng hiệu, mặt tiền'], ['trangtri', 'Trang trí']];
const UPGRADES = [
  { id: 'dem_coi', name: 'Đệm ngồi bằng cói', group: 'banghe', price: 120, desc: 'Đệm cói đan tay, ngồi êm nên khách ngồi lâu hơn.', fx: { cust: 4 } },
  { id: 'ban_go', name: 'Bộ bàn gỗ mới', group: 'banghe', price: 300, rep: 10, desc: 'Bàn gỗ chắc, lau chùi dễ, trông ra dáng quán thật.', fx: { cust: 8 } },
  { id: 'ban_hien', name: 'Bàn nhỏ ngoài hiên', group: 'banghe', price: 500, rep: 25, desc: 'Vài chiếc bàn con ngoài hiên cho người qua đường ghé ngồi.', fx: { cust: 10 } },
  { id: 'chao_gang', name: 'Chảo gang của bà', group: 'bep', price: 150, desc: 'Chảo gang cũ của bà, nấu món nào cũng đậm vị hơn.', fx: { price: 3 } },
  { id: 'tu_chen', name: 'Tủ úp chén', group: 'bep', price: 200, desc: 'Tủ gỗ có lưới để úp chén bát cho ráo và sạch.', fx: { ware: 2 } },
  { id: 'lo_than', name: 'Lò than mới', group: 'bep', price: 400, rep: 15, desc: 'Lò than đượm lửa đều, món nướng và kho ngon hẳn lên.', fx: { price: 5 } },
  { id: 'bang_hieu', name: 'Bảng hiệu sơn lại', group: 'mattien', price: 180, desc: 'Bảng hiệu được sơn lại tên quán, thấy từ đầu ngõ.', fx: { cust: 5 } },
  { id: 'mai_hien', name: 'Mái hiên che nắng mưa', group: 'mattien', price: 350, rep: 12, desc: 'Mái hiên mới, khách đứng chờ không sợ nắng mưa.', fx: { cust: 8 } },
  { id: 'den_long', name: 'Dãy đèn lồng treo hiên', group: 'mattien', price: 450, rep: 20, desc: 'Một dãy đèn lồng đỏ, tối đến cả con ngõ sáng ấm.', fx: { cust: 6, mood: 1 } },
  { id: 'chau_cay', name: 'Chậu cây trước cửa', group: 'trangtri', price: 90, desc: 'Vài chậu cây xanh đặt trước cửa cho dịu mắt.', fx: { mood: 1 } },
  { id: 'rem_ren', name: 'Rèm cửa sổ bằng ren', group: 'trangtri', price: 160, desc: 'Rèm ren trắng chắn bụi, quán ít bẩn hơn.', fx: { hyg: 8 } },
  { id: 'goc_anh', name: 'Góc ảnh của bà', group: 'trangtri', price: 280, desc: 'Khung ảnh cũ của bà treo trên tường, nhìn mà thấy lòng yên.', fx: { mood: 2 } }
];

/* ===== THÀNH TỰU VÀ MỤC TIÊU THEO MÙA =====
   kind 'ach' = thành tựu (mốc một lần, đo từ đầu game); kind 'goal' = mục tiêu mùa (đo trong mùa hiện tại, sang mùa là làm lại).
   metric: served khách đã phục vụ, income xu đã thu từ khách, cook lần nấu, fish cá câu được, harvest lần thu hoạch, plant lần gieo;
   chỉ thành tựu mới có: rep danh tiếng, mood chữa lành, day ngày, ups số nâng cấp đã mua, recipes số món biết, guests số khách đã gặp,
   bondlv mức thân thiết cao nhất, album số ảnh kỷ niệm. se (chỉ mục tiêu): mã mùa hoặc 'all'. reward: money xu, mood chữa lành. */
const ACHS = [
  { id: 'a_khach1', kind: 'ach', name: 'Vị khách đầu tiên', desc: 'Phục vụ khách lần đầu tiên.', metric: 'served', target: 1, reward: { money: 20, mood: 1 } },
  { id: 'a_khach10', kind: 'ach', name: 'Quán bắt đầu có tiếng', desc: 'Phục vụ 10 khách.', metric: 'served', target: 10, reward: { money: 50, mood: 2 } },
  { id: 'a_khach50', kind: 'ach', name: 'Khách quen khắp phố', desc: 'Phục vụ 50 khách.', metric: 'served', target: 50, reward: { money: 120, mood: 3 } },
  { id: 'a_khach200', kind: 'ach', name: 'Cả con ngõ biết tên quán', desc: 'Phục vụ 200 khách.', metric: 'served', target: 200, reward: { money: 300, mood: 5 } },
  { id: 'a_thu500', kind: 'ach', name: 'Gom được năm trăm xu', desc: 'Thu tổng cộng 500 xu từ khách.', metric: 'income', target: 500, reward: { money: 40, mood: 1 } },
  { id: 'a_thu3000', kind: 'ach', name: 'Quán đã có của để dành', desc: 'Thu tổng cộng 3000 xu từ khách.', metric: 'income', target: 3000, reward: { money: 150, mood: 3 } },
  { id: 'a_nau10', kind: 'ach', name: 'Bếp luôn đỏ lửa', desc: 'Nấu 10 lần.', metric: 'cook', target: 10, reward: { money: 30, mood: 1 } },
  { id: 'a_nau50', kind: 'ach', name: 'Tay nấu của bà', desc: 'Nấu 50 lần.', metric: 'cook', target: 50, reward: { money: 100, mood: 3 } },
  { id: 'a_ca5', kind: 'ach', name: 'Cần câu của bà', desc: 'Câu được 5 con cá.', metric: 'fish', target: 5, reward: { money: 30, mood: 1 } },
  { id: 'a_vuon5', kind: 'ach', name: 'Tay làm vườn', desc: 'Thu hoạch 5 lần.', metric: 'harvest', target: 5, reward: { money: 30, mood: 1 } },
  { id: 'a_tieng20', kind: 'ach', name: 'Danh tiếng bắt đầu lan', desc: 'Đạt danh tiếng 20.', metric: 'rep', target: 20, reward: { money: 50, mood: 2 } },
  { id: 'a_tieng60', kind: 'ach', name: 'Người trong phố nhắc tên', desc: 'Đạt danh tiếng 60.', metric: 'rep', target: 60, reward: { money: 150, mood: 4 } },
  { id: 'a_up3', kind: 'ach', name: 'Sửa sang quán', desc: 'Mua 3 nâng cấp cho quán.', metric: 'ups', target: 3, reward: { money: 60, mood: 2 } },
  { id: 'a_up12', kind: 'ach', name: 'Quán đẹp như mới', desc: 'Mua 12 nâng cấp cho quán.', metric: 'ups', target: 12, reward: { money: 300, mood: 5 } },
  { id: 'a_mon8', kind: 'ach', name: 'Sổ công thức dày lên', desc: 'Biết nấu 8 món.', metric: 'recipes', target: 8, reward: { money: 60, mood: 2 } },
  { id: 'a_gap2', kind: 'ach', name: 'Có người bầu bạn', desc: 'Gặp 2 vị khách.', metric: 'guests', target: 2, reward: { money: 60, mood: 2 } },
  { id: 'a_than2', kind: 'ach', name: 'Quen thân', desc: 'Thân thiết với một khách đến mức "Quen thân".', metric: 'bondlv', target: 2, reward: { money: 80, mood: 3 } },
  { id: 'a_trik', kind: 'ach', name: 'Tri kỷ', desc: 'Có một người bạn thân đến mức "Tri kỷ".', metric: 'bondlv', target: 4, reward: { money: 250, mood: 6 } },
  { id: 'a_album3', kind: 'ach', name: 'Những ký ức đầu tiên', desc: 'Có 3 ảnh trong Album.', metric: 'album', target: 3, reward: { money: 60, mood: 3 } },
  { id: 'a_mua1', kind: 'ach', name: 'Qua mùa đầu tiên', desc: 'Sống đến ngày thứ 8 ở Quan Châu.', metric: 'day', target: 8, reward: { money: 50, mood: 2 } },
  { id: 'a_nam1', kind: 'ach', name: 'Tròn một năm ở Quan Châu', desc: 'Sống đến ngày thứ 29, qua đủ bốn mùa.', metric: 'day', target: 29, reward: { money: 300, mood: 8 } },
  { id: 'g_khach', kind: 'goal', se: 'all', name: 'Mùa này đông khách', desc: 'Phục vụ 25 khách trong mùa.', metric: 'served', target: 25, reward: { money: 40, mood: 1 } },
  { id: 'g_nau', kind: 'goal', se: 'all', name: 'Bếp bận rộn', desc: 'Nấu 12 lần trong mùa.', metric: 'cook', target: 12, reward: { money: 30, mood: 1 } },
  { id: 'g_thu', kind: 'goal', se: 'all', name: 'Có của ăn của để', desc: 'Thu 600 xu từ khách trong mùa.', metric: 'income', target: 600, reward: { money: 50, mood: 1 } },
  { id: 'g_xuan', kind: 'goal', se: 'xuan', name: 'Gieo hạt đầu xuân', desc: 'Gieo 4 luống trong mùa xuân.', metric: 'plant', target: 4, reward: { money: 40, mood: 2 } },
  { id: 'g_ha', kind: 'goal', se: 'ha', name: 'Câu cá ngày hè', desc: 'Câu 5 con cá trong mùa hè.', metric: 'fish', target: 5, reward: { money: 40, mood: 2 } },
  { id: 'g_thu2', kind: 'goal', se: 'thu', name: 'Mùa gặt', desc: 'Thu hoạch 4 lần trong mùa thu.', metric: 'harvest', target: 4, reward: { money: 40, mood: 2 } },
  { id: 'g_dong', kind: 'goal', se: 'dong', name: 'Bếp ấm mùa đông', desc: 'Nấu 18 lần trong mùa đông.', metric: 'cook', target: 18, reward: { money: 60, mood: 2 } }
];

const INTRO = [
  'Vân Trạch, mười một giờ đêm. {ten}, 25 tuổi, đặt tờ đơn xin nghỉ lên bàn. Lần đầu sau nhiều tháng, lồng ngực cô nhẹ đi một chút.',
  'Sáng hôm sau, cô lên chuyến xe về Quan Châu (關州), về ngôi nhà cũ của bà đã bỏ trống nhiều năm.',
  'Cửa kẹt, bụi phủ dày. Nhưng trong bếp, cuốn sổ công thức của bà vẫn còn đó.'
];

/* Cốt truyện: danh sách sự kiện do người dùng tạo trong Xưởng. Mặc định trống.
   { id, title, text, when:[{t:'day'|'room'|'guest'|'mood'|'rep'|'served'|'story', v, f}], reward:{recipes:[], items:[], mood, money} } */
const STORY = [
  /* Sự kiện mẫu: gặp vị khách lạ giữa buổi phục vụ. Mỗi sự kiện là một cảnh nhiều câu thoại.
     who: '' (lời kể) | 'nv' (nhân vật chính) | mã khách; next: câu kế tiếp khi câu không có lựa chọn; fx.flag: ghi nhớ lựa chọn */
  { id: 'sk_khach_la', title: 'Vị khách lạ', guest: 'khach_la', time: 'service', when: [{ t: 'day', v: 3 }, { t: 'served', v: 1 }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: 'khach_la', text: 'Quán nhỏ mà thơm quá. Cháu là người mới về à? Trông cháu mệt lắm đấy.', choices: [
      { text: 'Dạ, cháu về đây để nghỉ ngơi một thời gian.', next: 'nA' },
      { text: 'Dạ, cháu chỉ đang trốn thôi ạ...', next: 'nB' }] },
    nA: { who: 'khach_la', text: 'Nghỉ ngơi là phải rồi. Cô có công thức mì hoành thánh của nhà, cháu muốn học không?', choices: [
      { text: 'Cháu muốn học ạ.', next: 'e_coi_mo', fx: { unlock: 'mi_hoanh_thanh', mood: 8, flag: 'coi_mo' } },
      { text: 'Để khi nào cháu thấy khỏe hơn ạ.', next: 'e_cham_rai', fx: { unlock: 'mi_hoanh_thanh', mood: 5, flag: 'cham_rai' } }] },
    nB: { who: 'khach_la', text: 'Trốn cũng không sao. Có lúc phải dừng lại thì mới đi tiếp được.', choices: [
      { text: 'Vâng... cháu cũng hy vọng vậy.', next: 'e_that_long', fx: { unlock: 'mi_hoanh_thanh', mood: 6, flag: 'that_long' } },
      { text: 'Cháu chưa muốn nói chuyện này.', next: 'e_khep_kin', fx: { mood: -2, flag: 'khep_kin' } }] },
    e_coi_mo: { who: '', text: 'Vị khách mỉm cười, viết công thức lên tờ giấy nhỏ. {ten} học thêm món Mì hoành thánh.', choices: [] },
    e_cham_rai: { who: '', text: 'Vị khách gật đầu, vẫn để lại công thức cho {ten}. Mì hoành thánh đã vào sổ.', choices: [] },
    e_that_long: { who: '', text: 'Vị khách vỗ nhẹ vai {ten} rồi để lại công thức. Mì hoành thánh đã vào sổ.', choices: [] },
    e_khep_kin: { who: '', text: 'Vị khách im lặng, trả tiền rồi đi. Có lẽ lần sau sẽ khác.', choices: [] } } },

  /* ===== Trác Chỉ Quân: 5 sự kiện theo 5 mức thân thiết (thêm 2026-12-31) =====
     Mỗi sự kiện mở khi đủ mức thân thiết và sau sự kiện trước. Lựa chọn cộng điểm thân thiết (fx.bondG, fx.bondN) và ghi nhớ (fx.flag). */
  { id: 'sk_chiquan_1', title: 'Một phần, mang đi', guest: 'trac_chi_quan', time: 'service', when: [{ t: 'day', v: 4 }, { t: 'served', v: 3 }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chiều xuống, cửa quán bật mở. Một người phụ nữ khoác áo blouse trắng, tay xách túi khám, nhìn quanh như đang tính giờ.', choices: [], next: 'n2' },
    n2: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Một phần. Mang đi.', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô không nhìn thực đơn. Cô liếc đồng hồ treo tường hai lần.', choices: [
      { text: 'Chị làm bác sĩ ạ? Nhìn chị gấp lắm.', next: 'n4a', fx: { flag: 'cq_hoi_han', bondG: 'trac_chi_quan', bondN: 2 } },
      { text: '(Im lặng, gói thật cẩn thận, thêm một chai nước.)', next: 'n4b', fx: { flag: 'cq_lang_im', bondG: 'trac_chi_quan', bondN: 4 } }] },
    n4a: { who: 'trac_chi_quan', expr: 'binh_thuong', text: '...Ừ. Có ca.', choices: [], next: 'n5' },
    n4b: { who: 'trac_chi_quan', expr: 'ngac_nhien', text: 'Cái này tôi không gọi.', choices: [], next: 'n4c' },
    n4c: { who: '', text: '{ten} chỉ mỉm cười, không đáp.', choices: [], next: 'n4d' },
    n4d: { who: 'trac_chi_quan', expr: 'binh_thuong', text: '...Cảm ơn.', choices: [], next: 'n5' },
    n5: { who: '', text: 'Cô nhận túi đồ ăn, hơi khựng lại vì hơi ấm. Trên túi áo blouse có thẻ tên: Trác Chỉ Quân.', choices: [], next: 'n6' },
    n6: { who: '', text: 'Cô dừng ở cửa, không quay đầu lại.', choices: [], next: 'n7' },
    n7: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Mai... quán còn mở không?', choices: [], next: 'n8' },
    n8: { who: 'nv', text: 'Dạ còn ạ.', choices: [], next: 'n9' },
    n9: { who: '', text: 'Cửa đóng lại. Mùi thuốc sát trùng còn ở lại một lúc.', choices: [] } } },

  { id: 'sk_chiquan_2', title: 'Cô thiếu ngủ', guest: 'trac_chi_quan', time: 'service', when: [{ t: 'bond', v: 'trac_chi_quan', f: 1 }, { t: 'story', v: 'sk_chiquan_1' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Quán vắng. Chỉ Quân đứng ở cửa, lần này không nhìn đồng hồ. Cô chọn một bàn sát tường.', choices: [], next: 'n2' },
    n2: { who: 'trac_chi_quan', expr: 'ngai_ngung', text: 'Hôm nay... ăn ở đây.', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô ăn chậm, từng thìa, hết sạch bát. Đặt đũa xuống, cô nhìn {ten} lâu hơn bình thường.', choices: [], next: 'n4' },
    n4: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Cô thiếu ngủ.', choices: [
      { text: 'Dạ... mấy hôm nay em cũng khó ngủ thật.', next: 'n5a', fx: { flag: 'cq_nhan_met', bondG: 'trac_chi_quan', bondN: 3, mood: 5 } },
      { text: 'Em ổn mà chị.', next: 'n5b', fx: { flag: 'cq_gat_di', bondG: 'trac_chi_quan', bondN: 2, mood: 2 } }] },
    n5a: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Quán nhỏ. Không ai ép cô mở sớm.', choices: [], next: 'n6' },
    n5b: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Ừ. Tôi chỉ nói một lần.', choices: [], next: 'n6' },
    n6: { who: '', text: 'Cô để lại tiền và một gói trà nhỏ buộc dây gai cạnh bát.', choices: [], next: 'n7' },
    n7: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Pha lúc tối. Đừng uống quá đặc.', choices: [] } } },

  { id: 'sk_chiquan_3', title: 'Phần ăn bị bỏ dở', guest: 'trac_chi_quan', time: 'service', when: [{ t: 'bond', v: 'trac_chi_quan', f: 2 }, { t: 'story', v: 'sk_chiquan_2' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chỉ Quân đang ăn dở thì điện thoại rung. Cô nghe máy, sắc mặt đổi.', choices: [], next: 'n2' },
    n2: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Tôi phải đi. Có người ngã.', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô vơ vội túi khám. Bát còn gần đầy, còn bốc khói. Rồi cô đã ở ngoài cửa.', choices: [
      { text: '(Đặt một phần ấm trong bếp, đậy kỹ.)', next: 'n4a', fx: { flag: 'cq_giu_phan', bondG: 'trac_chi_quan', bondN: 4, mood: 3 } },
      { text: '(Dọn bát đi, mai nấu bát mới.)', next: 'n4b', fx: { flag: 'cq_don_di', bondG: 'trac_chi_quan', bondN: 1 } }] },
    n4a: { who: '', text: 'Tối hôm sau, Chỉ Quân quay lại. {ten} đặt bát ấm trước mặt cô.', choices: [], next: 'n5a' },
    n5a: { who: 'trac_chi_quan', expr: 'ngac_nhien', text: '...Em giữ cho chị?', choices: [], next: 'n6' },
    n4b: { who: '', text: 'Tối hôm sau, Chỉ Quân quay lại, nhìn chiếc bàn trống rồi ngồi xuống ăn bát mới.', choices: [], next: 'n5b' },
    n5b: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Ừ. Bàn trống. Là chị bỏ đi trước.', choices: [], next: 'n6' },
    n6: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Sao em lại về đây?', choices: [
      { text: 'Em... mệt quá, nên về.', next: 'n7a', fx: { flag: 'cq_ke_chuyen', bondG: 'trac_chi_quan', bondN: 5, mood: 6 } },
      { text: 'Em về nghỉ một thời gian thôi ạ.', next: 'n7b', fx: { flag: 'cq_chua_ke', bondG: 'trac_chi_quan', bondN: 2 } }] },
    n7a: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Ừ. Ở đây thì nghỉ được.', choices: [], next: 'n8' },
    n7b: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Khi nào muốn nói thì nói. Chị nghe.', choices: [], next: 'n8' },
    n8: { who: '', text: 'Tối đó cô ăn hết bát. Ở cửa, cô quay lại: "Mai chị lại ghé."', choices: [] } } },

  { id: 'sk_chiquan_4', title: 'Ngủ gục', guest: 'trac_chi_quan', time: 'end', when: [{ t: 'bond', v: 'trac_chi_quan', f: 3 }, { t: 'story', v: 'sk_chiquan_3' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Quán sắp đóng. {ten} đang lau bàn thì cửa khẽ mở. Chỉ Quân bước vào, áo blouse nhăn, mắt rã rời.', choices: [], next: 'n2' },
    n2: { who: 'trac_chi_quan', expr: 'buon', text: 'Còn gì ăn được không?', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô ngồi vào bàn quen. {ten} bưng ra một bát cháo nóng. Cô ăn được ba thìa, rồi thìa dừng lại. Đầu cô nghiêng dần, gục xuống cánh tay. Cô đã ngủ.', choices: [
      { text: '(Tắt bớt đèn, phủ lên vai cô chiếc chăn mỏng.)', next: 'n4a', fx: { flag: 'cq_de_ngu', bondG: 'trac_chi_quan', bondN: 6, mood: 8 } },
      { text: 'Chị ơi, về nhà ngủ đi ạ.', next: 'n4b', fx: { flag: 'cq_danh_thuc', bondG: 'trac_chi_quan', bondN: 2, mood: 2 } }] },
    n4a: { who: '', text: 'Một tiếng trôi qua. {ten} ngồi đọc sổ công thức của bà, thỉnh thoảng nhìn sang. Chỉ Quân tỉnh dậy, thấy chiếc chăn trên vai.', choices: [], next: 'n5' },
    n4b: { who: '', text: 'Chỉ Quân giật mình tỉnh, không đứng lên ngay.', choices: [], next: 'n5' },
    n5: { who: 'trac_chi_quan', expr: 'ngai_ngung', text: '...Chị ngủ quên mất.', choices: [], next: 'n6' },
    n6: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Cả phố này chị biết từ nhỏ. Ai ốm, nhà ở đâu, chị đều biết.', choices: [], next: 'n7' },
    n7: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Có lần chị định đi học thêm ở Vân Trạch. Rồi nghĩ: nếu chị đi, đêm nào có người sốt cao, ai gõ cửa?', choices: [], next: 'n8' },
    n8: { who: 'trac_chi_quan', expr: 'buon', text: 'Thế là ở lại. Không hối hận. Chỉ là lâu rồi chị quên mất mình cũng cần nghỉ.', choices: [
      { text: 'Ở đây chị cứ nghỉ. Em luôn để phần ấm.', next: 'n9', fx: { bondG: 'trac_chi_quan', bondN: 4, mood: 5 } },
      { text: 'Chị đã làm rất nhiều rồi.', next: 'n9', fx: { bondG: 'trac_chi_quan', bondN: 4, mood: 5 } }] },
    n9: { who: '', text: 'Cô gật đầu thật khẽ. Quán yên, chỉ còn tiếng đèn lồng đung đưa ngoài hiên.', choices: [] } } },

  { id: 'sk_chiquan_5', title: 'Ngày nghỉ đầu tiên', guest: 'trac_chi_quan', time: 'service', when: [{ t: 'bond', v: 'trac_chi_quan', f: 4 }, { t: 'story', v: 'sk_chiquan_4' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chiều nay Chỉ Quân vào quán mà không mang gì của bác sĩ. Không áo blouse, không túi khám. Cô mặc một chiếc áo dài tay màu trắng thêu hoa văn xanh chàm, tay áo loe viền ren, quần short xanh đậm, vai đeo một chiếc túi da nâu. {ten} suýt không nhận ra.', choices: [], next: 'n2' },
    n2: { who: 'trac_chi_quan', expr: 'vui', text: 'Hôm nay chị nghỉ.', choices: [
      { text: 'Thật ạ? Lần đầu em thấy chị nghỉ!', next: 'n3', fx: { bondG: 'trac_chi_quan', bondN: 4 } },
      { text: 'Chị ngồi chỗ quen nhé, em mang ra.', next: 'n3', fx: { bondG: 'trac_chi_quan', bondN: 4 } }] },
    n3: { who: '', text: 'Cô ngồi rất lâu. Rồi tự đứng dậy, xắn tay áo, ra bồn rửa chồng bát.', choices: [], next: 'n4' },
    n4: { who: 'trac_chi_quan', expr: 'vui', text: 'Tay chị khâu được vết thương, rửa được cái bát.', choices: [], next: 'n5' },
    n5: { who: '', text: 'Lần đầu {ten} thấy cô cười.', choices: [], next: 'n6' },
    n6: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Đóng quán rồi, đi với chị một chỗ.', choices: [], next: 'n7' },
    n7: { who: '', text: 'Họ đi qua con ngõ cuối phố, lên những bậc đá phủ rêu sau chợ, đến một chỗ nhìn xuống cả Quan Châu.', choices: [], next: 'n8' },
    n8: { who: 'trac_chi_quan', expr: 'binh_thuong', text: 'Hồi nhỏ chị hay trốn lên đây. Chưa ai biết, ngoài chị.', choices: [
      { text: 'Em rất vui vì chị cho em biết.', next: 'n10', fx: { bondG: 'trac_chi_quan', bondN: 6, mood: 10 } },
      { text: 'Chị tin em thế ạ?', next: 'n9', fx: { bondG: 'trac_chi_quan', bondN: 6, mood: 10 } }] },
    n9: { who: 'trac_chi_quan', expr: 'vui', text: 'Chị không biết nữa. Nhưng muốn chỉ cho em.', choices: [], next: 'n10' },
    n10: { who: '', text: 'Đèn đường lần lượt sáng lên. Hai người ngồi im, và không ai thấy cần phải nói gì.', choices: [] } } },

  /* ===== Nguyễn Đình Anh Thi: 5 sự kiện theo 5 mức thân thiết (thêm 2026-12-31) =====
     Sự kiện 2 có hai biến thể (a: đã hứa giữ kín ở sự kiện 1, b: chưa hứa). Mẹ và bạn thân chỉ xuất hiện qua lời kể. */
  { id: 'sk_anhthi_1', title: 'Cô bé ngoài rào', guest: 'nguyen_dinh_anh_thi', time: 'service', when: [{ t: 'day', v: 3 }, { t: 'served', v: 2 }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chiều muộn, {ten} đang nấu ở gian trước nhà thì thấy một chiếc cặp thò ra sau hàng rào. Một cô bé mặc đồng phục đang kiễng chân nhìn vào.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'ngac_nhien', text: 'A! Em... em chỉ đi ngang qua thôi ạ!', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô bé nói vậy, nhưng mắt vẫn không rời nồi nước đang sôi.', choices: [], next: 'n4' },
    n4: { who: 'nv', text: 'Em muốn vào xem không? Đứng ngoài đó mỏi chân lắm.', choices: [], next: 'n5' },
    n5: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Dạ... em vào được ạ?', choices: [], next: 'n6' },
    n6: { who: '', text: 'Cô bé chui qua cổng, đặt cặp xuống cạnh bếp, ngồi lên chiếc ghế đẩu. Cô bé nhìn {ten} đảo chảo như xem một màn ảo thuật.', choices: [], next: 'n7' },
    n7: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Chị ơi... lẽ ra giờ này em phải ở lớp học thêm. Chị đừng nói với mẹ em nhé?', choices: [
      { text: 'Chị hứa. Nhưng em nhớ về nhà đúng giờ nhé.', next: 'n8a', fx: { flag: 'at_hua_kin', bondG: 'nguyen_dinh_anh_thi', bondN: 4 } },
      { text: 'Chị không hứa được. Nhưng chị cũng sẽ không tự đi kể.', next: 'n8b', fx: { flag: 'at_khong_hua', bondG: 'nguyen_dinh_anh_thi', bondN: 2 } }] },
    n8a: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Chị là nhất!', choices: [], next: 'n9' },
    n8b: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: '...Vậy cũng được.', choices: [], next: 'n9' },
    n9: { who: '', text: 'Cô bé ngồi đến khi nồi nước cạn quá nửa, rồi giật mình nhìn trời, chộp cặp chạy biến. Chiếc ghế đẩu còn ấm.', choices: [], next: 'n10' },
    n10: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Em là Anh Thi! Mai em lại sang nha chị!', choices: [] } } },

  { id: 'sk_anhthi_2a', title: 'Bài kiểm tra', guest: 'nguyen_dinh_anh_thi', time: 'service', when: [{ t: 'bond', v: 'nguyen_dinh_anh_thi', f: 1 }, { t: 'story', v: 'sk_anhthi_1', f: 'at_hua_kin' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Anh Thi ghé quán sau giờ học, lần này không nhìn quanh nữa. Cô bé đặt cặp xuống rồi ngồi thẳng vào chiếc ghế đẩu quen.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'binh_thuong', text: 'Chị, hôm nay em không trốn đâu nhé. Em chỉ... chưa muốn về nhà sớm.', choices: [], next: 'n3' },
    n3: { who: '', text: 'Từ trong cặp, một tờ giấy kiểm tra lòi ra một góc. Điểm đỏ chói. Cô bé vội nhét nó vào lại.', choices: [], next: 'n4' },
    n4: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Chị hồi 16 tuổi có hay bị điểm thấp không?', choices: [
      { text: 'Có chứ. Có hôm chị còn giấu bài như em.', next: 'n5a', fx: { flag: 'at_ke_that', bondG: 'nguyen_dinh_anh_thi', bondN: 3, mood: 3 } },
      { text: 'Điểm không nói hết được em đâu.', next: 'n5b', fx: { flag: 'at_dong_vien', bondG: 'nguyen_dinh_anh_thi', bondN: 2 } }] },
    n5a: { who: 'nguyen_dinh_anh_thi', expr: 'ngac_nhien', text: 'Thật ạ? Chị mà cũng...?', choices: [], next: 'n6' },
    n5b: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Ừ... nhưng mẹ em không nghĩ vậy.', choices: [], next: 'n6' },
    n6: { who: '', text: 'Ngoài cổng vọng vào tiếng một người phụ nữ gọi với: "Anh Thi! Con có ở bên đó không?" Cô bé cứng người, nhìn {ten} van lơn.', choices: [
      { text: '(Ra cổng) Dạ cô, em ấy sang xem cháu nấu thôi ạ. Cháu đưa em về ngay.', next: 'n7a', fx: { flag: 'at_che_cho', bondG: 'nguyen_dinh_anh_thi', bondN: 3 } },
      { text: '(Khẽ) Em ra nói với mẹ đi. Chị đi cùng em.', next: 'n7b', fx: { flag: 'at_cung_ra', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 3 } }] },
    n7a: { who: '', text: '{ten} đứng giữa cổng, giọng nhẹ nhàng như chuyện chẳng có gì. Người mẹ nhìn con gái rồi thở dài: "Về ăn cơm." Anh Thi làm mặt xấu với {ten}, rồi chạy theo.', choices: [], next: 'n8' },
    n7b: { who: '', text: 'Hai người ra cổng. Anh Thi nói lí nhí vài câu. Người mẹ im lặng một lúc lâu, rồi chỉ nói: "Về nhà rồi nói." Bà không to tiếng.', choices: [], next: 'n8' },
    n8: { who: '', text: 'Trước khi đi, Anh Thi ngoái lại, mỉm cười gượng. Trên ghế đẩu, cô bé để quên một cây bút.', choices: [] } } },

  { id: 'sk_anhthi_2b', title: 'Bài kiểm tra', guest: 'nguyen_dinh_anh_thi', time: 'service', when: [{ t: 'bond', v: 'nguyen_dinh_anh_thi', f: 1 }, { t: 'story', v: 'sk_anhthi_1', f: 'at_khong_hua' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Anh Thi ghé quán sau giờ học. Cô bé đứng ở cửa lưỡng lự một lúc rồi mới bước vào, ôm khư khư chiếc cặp.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Chị... chị chưa kể gì với mẹ em đúng không?', choices: [], next: 'n2b' },
    n2b: { who: 'nv', text: 'Chưa. Chị nói rồi mà.', choices: [], next: 'n3' },
    n3: { who: '', text: 'Từ trong cặp, một tờ giấy kiểm tra lòi ra một góc. Điểm đỏ chói. Cô bé vội nhét nó vào lại.', choices: [], next: 'n4' },
    n4: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Chị hồi 16 tuổi có hay bị điểm thấp không?', choices: [
      { text: 'Có chứ. Có hôm chị còn giấu bài như em.', next: 'n5a', fx: { flag: 'at_ke_that', bondG: 'nguyen_dinh_anh_thi', bondN: 3, mood: 3 } },
      { text: 'Điểm không nói hết được em đâu.', next: 'n5b', fx: { flag: 'at_dong_vien', bondG: 'nguyen_dinh_anh_thi', bondN: 2 } }] },
    n5a: { who: 'nguyen_dinh_anh_thi', expr: 'ngac_nhien', text: 'Thật ạ? Chị mà cũng...?', choices: [], next: 'n6' },
    n5b: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Ừ... nhưng mẹ em không nghĩ vậy.', choices: [], next: 'n6' },
    n6: { who: '', text: 'Ngoài cổng vọng vào tiếng một người phụ nữ gọi với: "Anh Thi! Con có ở bên đó không?" Cô bé cứng người, nhìn {ten} van lơn.', choices: [
      { text: '(Ra cổng) Dạ cô, em ấy sang xem cháu nấu thôi ạ. Cháu đưa em về ngay.', next: 'n7a', fx: { flag: 'at_che_cho', bondG: 'nguyen_dinh_anh_thi', bondN: 3 } },
      { text: '(Khẽ) Em ra nói với mẹ đi. Chị đi cùng em.', next: 'n7b', fx: { flag: 'at_cung_ra', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 3 } }] },
    n7a: { who: '', text: '{ten} đứng giữa cổng, giọng nhẹ nhàng như chuyện chẳng có gì. Người mẹ nhìn con gái rồi thở dài: "Về ăn cơm." Anh Thi làm mặt xấu với {ten}, rồi chạy theo.', choices: [], next: 'n8' },
    n7b: { who: '', text: 'Hai người ra cổng. Anh Thi nói lí nhí vài câu. Người mẹ im lặng một lúc lâu, rồi chỉ nói: "Về nhà rồi nói." Bà không to tiếng.', choices: [], next: 'n8' },
    n8: { who: '', text: 'Trước khi đi, Anh Thi ngoái lại, mỉm cười gượng. Trên ghế đẩu, cô bé để quên một cây bút.', choices: [] } } },

  { id: 'sk_anhthi_3', title: 'Bạn thân giận nhau', guest: 'nguyen_dinh_anh_thi', time: 'service', when: [{ t: 'bond', v: 'nguyen_dinh_anh_thi', f: 2 }, { t: 'story', v: 'sk_anhthi_1' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chiều nay Anh Thi không chạy vào như mọi hôm. Cô bé đi chậm, mắt đỏ hoe, cặp kéo lê trên đất.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Chị ơi... em ngồi đây một chút được không? Em chưa muốn về.', choices: [], next: 'n3' },
    n3: { who: '', text: '{ten} đặt trước mặt cô bé một ly nước ấm. Cô bé không uống, chỉ xoay xoay cái ly.', choices: [
      { text: '(Ngồi xuống cạnh, không hỏi gì.)', next: 'n4a', fx: { flag: 'at_ngoi_im', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 3 } },
      { text: 'Có chuyện gì với bạn em à?', next: 'n4b', fx: { flag: 'at_hoi_chuyen', bondG: 'nguyen_dinh_anh_thi', bondN: 3 } }] },
    n4a: { who: '', text: 'Một lúc lâu sau, cô bé tự lên tiếng.', choices: [], next: 'n5' },
    n4b: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Sao chị biết...?', choices: [], next: 'n5' },
    n5: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Bạn thân em giận em rồi. Bạn ấy tưởng em nói xấu bạn ấy với cả lớp.', choices: [], next: 'n6' },
    n6: { who: 'nguyen_dinh_anh_thi', expr: 'gian', text: 'Em nhắn trong nhóm: "Cậu ấy khó hiểu quá." Là em nói cái bài toán! Nhưng bạn ấy tưởng em nói bạn ấy.', choices: [], next: 'n7' },
    n7: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Giờ bạn ấy chặn em rồi. Em phải làm sao hả chị?', choices: [
      { text: 'Viết một tin nhắn giải thích thật, rồi gửi đi.', next: 'n8a', fx: { flag: 'at_viet_tin', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 4 } },
      { text: 'Mai em gặp bạn ấy nói trực tiếp thì sao?', next: 'n8b', fx: { flag: 'at_gap_truc_tiep', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 4 } }] },
    n8a: { who: '', text: 'Hai chị em ngồi nặn từng câu. Xóa đi viết lại ba lần. Cuối cùng tin nhắn chỉ còn ba câu ngắn.', choices: [], next: 'n9' },
    n8b: { who: '', text: 'Cô bé ngẫm nghĩ rất lâu, rồi gật mạnh: "Mai em sẽ chờ bạn ấy trước cổng trường."', choices: [], next: 'n9' },
    n9: { who: 'nguyen_dinh_anh_thi', expr: 'binh_thuong', text: 'Cảm ơn chị. Chị không bảo em "chuyện nhỏ thôi mà".', choices: [], next: 'n10' },
    n10: { who: '', text: 'Cô bé uống hết ly nước ấm, rồi mới chịu về.', choices: [] } } },

  { id: 'sk_anhthi_4', title: 'Chưa biết mình muốn gì', guest: 'nguyen_dinh_anh_thi', time: 'end', when: [{ t: 'bond', v: 'nguyen_dinh_anh_thi', f: 3 }, { t: 'story', v: 'sk_anhthi_1' }], reward: {}, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Quán đã tắt bớt đèn. Ngoài cổng vang lên tiếng bước chân gấp, rồi Anh Thi lao vào, tóc rối, mắt đỏ.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'gian', text: 'Em không về nhà đâu! Mẹ bắt em đăng ký ngành mẹ chọn. Em nói không thích thì mẹ bảo em còn nhỏ, biết gì!', choices: [], next: 'n3' },
    n3: { who: '', text: 'Cô bé thả người xuống ghế, vai run lên. {ten} lặng lẽ đặt một bát cơm nóng trước mặt.', choices: [
      { text: '(Để em ăn, không hỏi gì cho đến khi em bớt giận.)', next: 'n4a', fx: { flag: 'at_cho_nguoi', bondG: 'nguyen_dinh_anh_thi', bondN: 5, mood: 4 } },
      { text: 'Ăn đi đã. Ăn xong chị nghe em nói.', next: 'n4b', fx: { flag: 'at_an_roi_noi', bondG: 'nguyen_dinh_anh_thi', bondN: 4, mood: 3 } }] },
    n4a: { who: '', text: 'Cô bé ăn nhanh rồi chậm dần. Đến thìa cuối, nước mắt rơi vào bát. {ten} vẫn không nói gì.', choices: [], next: 'n5' },
    n4b: { who: '', text: 'Cô bé ăn xong, đặt đũa xuống, và lần này giọng đã bớt gắt.', choices: [], next: 'n5' },
    n5: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Em nghe người ta nói chị bỏ việc ở thành phố về đây. Chị có sợ không?', choices: [], next: 'n6' },
    n6: { who: 'nv', text: 'Sợ chứ. Đêm nào chị cũng nghĩ mình đã sai.', choices: [], next: 'n7' },
    n7: { who: 'nguyen_dinh_anh_thi', expr: 'ngac_nhien', text: 'Chị mà cũng vậy ạ?', choices: [], next: 'n8' },
    n8: { who: 'nv', text: 'Chị không biết lựa chọn nào đúng đâu. Chị chỉ biết em nên được thử.', choices: [
      { text: 'Em cứ thử nói với mẹ điều em thật sự muốn.', next: 'n9a', fx: { flag: 'at_khuyen_thu', bondG: 'nguyen_dinh_anh_thi', bondN: 3 } },
      { text: 'Đừng bỏ qua cảm giác của mẹ, cũng đừng bỏ qua cảm giác của em.', next: 'n9b', fx: { flag: 'at_giu_ca_hai', bondG: 'nguyen_dinh_anh_thi', bondN: 3 } }] },
    n9a: { who: 'nguyen_dinh_anh_thi', expr: 'binh_thuong', text: '...Chị không bảo em phải làm gì. Nhưng em thấy dễ thở hơn.', choices: [], next: 'n10' },
    n9b: { who: 'nguyen_dinh_anh_thi', expr: 'buon', text: 'Em sợ làm mẹ buồn. Nhưng em cũng sợ làm mình buồn.', choices: [], next: 'n10' },
    n10: { who: '', text: 'Cánh cổng bật mở. Người mẹ đứng đó thở dốc, áo khoác khoác lệch. Bà nhìn con gái đang ngồi ăn cơm giữa quán, rồi dịu hẳn đi.', choices: [], next: 'n11' },
    n11: { who: '', text: 'Bà chỉ nói: "Cô cảm ơn cháu." Rồi nắm tay con gái. Anh Thi ngoái lại: "Mai em lại sang nhé chị."', choices: [] } } },

  { id: 'sk_anhthi_5', title: 'Món đầu tiên của Anh Thi', guest: 'nguyen_dinh_anh_thi', time: 'service', when: [{ t: 'bond', v: 'nguyen_dinh_anh_thi', f: 4 }, { t: 'story', v: 'sk_anhthi_1' }], reward: { recipes: ['chao_trang_trung_muoi'] }, bgs: [], start: 'n1', nodes: {
    n1: { who: '', text: 'Chiều nay Anh Thi đến sớm hơn thường lệ, tay ôm một túi nguyên liệu, mắt sáng rực.', choices: [], next: 'n2' },
    n2: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Chị ơi, cho em nấu một món cho quán nhé! Em nghĩ ra rồi!', choices: [
      { text: 'Được chứ. Bếp hôm nay là của em, chị phụ em.', next: 'n3', fx: { flag: 'at_giao_bep', bondG: 'nguyen_dinh_anh_thi', bondN: 5, mood: 5 } },
      { text: 'Để chị đứng cạnh chỉ em từng bước nhé.', next: 'n3', fx: { flag: 'at_dung_canh', bondG: 'nguyen_dinh_anh_thi', bondN: 5, mood: 5 } }] },
    n3: { who: '', text: 'Cô bé xắn tay áo, tay hơi run lúc cầm dao.', choices: [], next: 'n3b' },
    n3b: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Chị chỉ em với nhé? Em sợ hỏng lắm.', choices: [], next: 'n4' },
    n4: { who: '', text: '{ten} đứng sát bên, cùng cô bé làm từng bước. Món này là của Anh Thi, nhưng hôm nay hai người nấu chung.', cook: 'chao_trang_trung_muoi', choices: [
      { text: 'Nấu tốt', next: 'n4a', fx: { flag: 'at_nau_tot' } },
      { text: 'Nấu dở', next: 'n4b', fx: { flag: 'at_nau_do' } }] },
    n4a: { who: '', text: 'Hơi nóng bốc lên. Mùi thơm lan ra tận con ngõ.', choices: [], next: 'n5' },
    n4b: { who: 'nguyen_dinh_anh_thi', expr: 'ngai_ngung', text: 'Khét rồi... Chị ơi, hỏng rồi phải không? Hơi cháy chút thôi, chắc vẫn ăn được nhỉ?', choices: [], next: 'n4c' },
    n4c: { who: '', text: 'Mùi khét nhẹ bay lên. Hai chị em nhìn nhau rồi cùng phì cười.', choices: [], next: 'n5' },
    n5: { who: '', text: 'Cửa quán bật mở. Một cô bạn mặc đồng phục đứng ngập ngừng ngoài ngưỡng. Anh Thi cứng đờ cái muôi.', choices: [], next: 'n6' },
    n6: { who: 'nguyen_dinh_anh_thi', expr: 'ngac_nhien', text: '...Cậu đến đây làm gì?', choices: [], next: 'n7' },
    n7: { who: '', text: 'Cô bạn đứng đó, hai tay nắm quai cặp. "Mình hiểu nhầm cậu rồi. Cho mình ăn thử món cậu nấu được không?"', choices: [], next: 'n8' },
    n8: { who: '', text: 'Anh Thi bật cười, mắt long lanh, bê ra một bát nhỏ còn bốc khói.', choices: [], next: 'n9' },
    n9: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Cháo trắng trứng muối. Hồi em ốm, mẹ hay nấu cho em ăn. Hôm cãi nhau với mẹ xong, em chỉ muốn nấu đúng món này.', choices: [], next: 'n10' },
    n10: { who: '', text: 'Người mẹ đứng ngoài cổng từ lúc nào, không nói gì, chỉ nhìn con gái đứng giữa bếp với cái muôi trong tay.', choices: [
      { text: 'Ở đây có chỗ cho cả cô nữa. Mời cô vào ăn thử ạ.', next: 'n11a', fx: { flag: 'at_moi_me', bondG: 'nguyen_dinh_anh_thi', bondN: 6, mood: 10 } },
      { text: '(Nhìn Anh Thi, để em tự quyết có mời mẹ hay không.)', next: 'n11b', fx: { flag: 'at_de_tu_moi', bondG: 'nguyen_dinh_anh_thi', bondN: 6, mood: 10 } }] },
    n11a: { who: '', text: '{ten} mở cửa cho bà vào. Anh Thi hơi ngượng, rồi cũng kéo ghế ra.', choices: [], next: 'n12' },
    n11b: { who: 'nguyen_dinh_anh_thi', expr: 'vui', text: 'Mẹ! Mẹ vào ăn thử món con nấu đi!', choices: [], next: 'n12' },
    n12: { who: '', text: 'Người mẹ ngồi xuống bên cạnh cô bạn của con gái. Bà nếm thử, rất lâu không nói gì, rồi khẽ gật đầu.', choices: [], next: 'n13' },
    n13: { who: '', text: 'Hôm đó, ba người ăn chung một bàn ở góc quán. Anh Thi vẫn chưa biết sau này mình muốn làm gì. Nhưng hôm nay, cô bé biết mình đã nấu được một món cho người khác ăn.', choices: [] } } }
];
