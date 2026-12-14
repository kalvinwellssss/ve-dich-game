// Danh sách trò. THỨ TỰ CỐ ĐỊNH, phải khớp GAME_IDS trong lib/server.js.
// Thêm trò mới thì thêm vào CUỐI ở cả 2 nơi.
import bangSo from './bang-so.js';
import giongKhac from './giong-khac.js';
import xepChong from './xep-chong.js';
import phanLoai from './phan-loai.js';
import denXanhDo from './den-xanh-do.js';
import mauChu from './mau-chu.js';
import dungVung from './dung-vung.js';
import latThe from './lat-the.js';
import nhoOSang from './nho-o-sang.js';
import nhoTen from './nho-ten.js';
import daThayChua from './da-thay-chua.js';
import xoayOng from './xoay-ong.js';
import noiMau from './noi-mau.js';
import sudoku from './sudoku.js';
import rotNuoc from './rot-nuoc.js';
import noiEmoji from './noi-emoji.js';
import xepHinh from './xep-hinh.js';
import truotO from './truot-o.js';
import tatDen from './tat-den.js';
import canBang from './can-bang.js';
import ghepManh from './ghep-manh.js';
import motNet from './mot-net.js';
import meCung from './me-cung.js';
import emojiLacLoai from './emoji-lac-loai.js';
import timDanhSach from './tim-danh-sach.js';
import ghepBong from './ghep-bong.js';
import timKhacNhau from './tim-khac-nhau.js';

export const CATS = {
  'phan-xa': { name: 'Phản xạ', color: 'var(--coral)' },
  'tri-nho': { name: 'Trí nhớ', color: 'var(--violet)' },
  logic: { name: 'Logic', color: 'var(--sky)' },
  'quan-sat': { name: 'Quan sát', color: 'var(--mint)' },
};

export const GAMES = [
  bangSo,
  giongKhac,
  xepChong,
  phanLoai,
  denXanhDo,
  mauChu,
  dungVung,
  latThe,
  nhoOSang,
  nhoTen,
  daThayChua,
  xoayOng,
  noiMau,
  sudoku,
  rotNuoc,
  noiEmoji,
  xepHinh,
  truotO,
  tatDen,
  canBang,
  ghepManh,
  motNet,
  meCung,
  emojiLacLoai,
  timDanhSach,
  ghepBong,
  timKhacNhau,
];

const byId = new Map(GAMES.map((g) => [g.id, g]));
export const gameById = (id) => byId.get(id);
