// Kho emoji dùng chung. Ảnh emoji Apple lấy từ CDN jsDelivr giống Nối Emoji;
// nếu ảnh không tải được thì hiện emoji của máy thay thế.

export const EMOJI_CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/';

export function emojiUrl(char) {
  const hex = Array.from(char)
    .map((ch) => ch.codePointAt(0).toString(16))
    .join('-');
  return `${EMOJI_CDN}${hex}.png`;
}

// Tạo 1 hình emoji. cls thêm lớp CSS (vd 'sil' để thành bóng đen).
export function emo(char, cls = '') {
  const img = document.createElement('img');
  img.className = `emo ${cls}`.trim();
  img.alt = char;
  img.draggable = false;
  img.decoding = 'async';
  img.src = emojiUrl(char);
  img.onerror = () => {
    const span = document.createElement('span');
    span.className = `emo emo-text ${cls}`.trim();
    span.textContent = char;
    img.replaceWith(span);
  };
  return img;
}

const cache = new Map();
// Tải trước ảnh của 1 danh sách emoji (tối đa chờ 2,5 giây)
export function preload(chars) {
  const jobs = [...new Set(chars)].map((ch) => {
    if (cache.has(ch)) return cache.get(ch);
    const p = new Promise((res) => {
      const im = new Image();
      im.onload = im.onerror = () => res();
      im.src = emojiUrl(ch);
    });
    cache.set(ch, p);
    return p;
  });
  return Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 2500))]);
}

const split = (s) => Array.from(s.replace(/\s+/g, ''));

export const ANIMALS = split(`
  🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐤🦆🦅🦉🦇🐺🐗🐴🦄
  🐝🐛🦋🐌🐞🐢🐍🦖🐙🦀🐠🐬🐳🦈🐊🦓🦒🐘🦛🐪🦘🦥🦦🦩🦚🦜`);
export const FOODS = split(`
  🍔🍟🍕🌭🥪🌮🌯🍳🥞🧇🥓🍗🍖🍝🍜🍲🍛🍣🍱🥟🍤🍙🍚🍥🥠🍡
  🍧🍨🍦🥧🧁🍰🎂🍮🍭🍬🍫🍿🍩🍪🥨🥐🥯🍞🧀🥚🥛🍯☕🍵🧃🥤🧋`);
export const PLANTS = split(`
  🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌽🥕🧄🧅
  🥔🍠🌰🥜🍄🌵🌲🌳🌴🌱🌿🍀🍁🍂🌷🌹🌻🌼🌸💐🌺`);
export const SPORTS = split(`
  ⚽⚾🏀🏐🏈🏉🎾🥏🎳🏏🏑🏒🥍🏓🏸🥊🥋🥅⛳🎣🤿🎽🎿🛷🥌🎯
  🪀🪁🎱🔮🎮🎰🎲🧩🧸🎨🎬🎤🎧🎹🥁🎷🎺🎸🪕🎻🏆🥇🥈🥉🏅🎪🛹`);
export const VEHICLES = split(`
  🚗🚕🚙🚌🚎🚓🚑🚒🚐🛻🚚🚛🚜🛵🚲🛴🚨🚔🚍🚘🚖🚡🚠🚃🚋🚝
  🚄🚅🚂🚆🚇🛫🛬🚀🛸🚁🛶⛵🚤🚢`);
export const OBJECTS = split(`⚓💡🔦📱💻⌚⏰📷📺📻🔋🔑🔒🎁🎈📚`);
export const FACES = split(`
  😀😃😄😁😆😅🤣😂🙂🙃😉😊😇🥰😍🤩😘😗😚😙😋😛😜🤪😝🤑
  🤗🤭🤫🤔🤐🤨😐😑😶😏😒🙄😬🤥😌😔😪🤤😴😷🤒🤕🤢🤮🤧🥵
  🥶🥴😵🤯🤠🥳😎🤓🧐😕😟🙁😮😯😲😳🥺😦😧😨😰😥😢😭😱😖
  😣😞😓😩😫🥱😤😡😠🤬😈👿`);

// Các chủ đề lần lượt cho Nối Emoji và những trò cần "1 nhóm emoji"
export const THEMES = [
  { name: 'Động vật', emojis: ANIMALS },
  { name: 'Đồ ăn', emojis: FOODS },
  { name: 'Trái cây & cây cỏ', emojis: PLANTS },
  { name: 'Thể thao & giải trí', emojis: SPORTS },
  { name: 'Xe cộ & đồ vật', emojis: [...VEHICLES, ...OBJECTS] },
  { name: 'Mặt cười', emojis: FACES },
];

// Không có mặt cười: dùng cho trò cần hình dáng khác nhau rõ (bóng đen, đếm…)
export const SHAPES = [...ANIMALS, ...FOODS, ...PLANTS, ...SPORTS, ...VEHICLES, ...OBJECTS];

// 40 emoji đại diện cho người chơi
export const AVATARS = split(`
  🦊🐼🐯🦁🐸🐵🐧🐙🦄🐲🐶🐱🐰🐻🐨🐷🐮🐔🦉🐢
  🦖🐳🦈🦋🐝🌵🍄🌈🔥⚡🍕🍩🍉🥑🚀🛸⚽🎸👻🤖`);

// Cặp emoji na ná nhau, chia 3 mức khó
export const LOOKALIKE = {
  easy: [
    ['🐶', '🐱'], ['🍎', '🍊'], ['🚗', '🚌'], ['⚽', '🏀'], ['🌻', '🌹'], ['🐸', '🐢'],
    ['🍕', '🍔'], ['🐼', '🐨'], ['🍩', '🍪'], ['🐝', '🐛'], ['🎸', '🎻'], ['🚀', '🛸'],
  ],
  mid: [
    ['🍎', '🍅'], ['🐶', '🐺'], ['🐯', '🦁'], ['🚗', '🚙'], ['🐭', '🐹'], ['🌲', '🌳'],
    ['🐞', '🐝'], ['🍇', '🫐'], ['🍦', '🍧'], ['🐬', '🐳'], ['🍋', '🍐'], ['🚌', '🚎'],
    ['🐮', '🐷'], ['🌷', '🌹'], ['🥐', '🥨'], ['🍑', '🍊'], ['🦆', '🐤'], ['🎾', '🥎'],
  ],
  hard: [
    ['😀', '😃'], ['😄', '😁'], ['😐', '😑'], ['🙂', '😊'], ['😗', '😙'], ['😚', '😙'],
    ['😟', '🙁'], ['😮', '😯'], ['😥', '😢'], ['😓', '😥'], ['😣', '😖'], ['😫', '😩'],
    ['🚓', '🚔'], ['🚌', '🚍'], ['🚕', '🚖'], ['🚗', '🚘'], ['😦', '😧'], ['😨', '😰'],
    ['😕', '😟'], ['😔', '😞'], ['😲', '😮'], ['😡', '😠'],
  ],
};

// Tên người Việt (dùng cho Nhớ tên emoji)
export const NAMES = [
  'An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà', 'Hải', 'Hân', 'Hiếu', 'Hoa', 'Hùng', 'Huy',
  'Khánh', 'Khoa', 'Lan', 'Linh', 'Long', 'Mai', 'Minh', 'My', 'Nam', 'Ngân', 'Ngọc', 'Nhi',
  'Phong', 'Phúc', 'Quân', 'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Thư', 'Trang', 'Trung', 'Tú',
  'Tuấn', 'Uyên', 'Vân', 'Vy', 'Yến',
];
// Nhóm tên na ná nhau (để làm khó)
export const NAME_GROUPS = [
  ['Lan', 'Linh', 'Long', 'Loan'],
  ['Hà', 'Hải', 'Hân', 'Hoa'],
  ['Minh', 'My', 'Mai', 'Mạnh'],
  ['Nam', 'Ngân', 'Ngọc', 'Nhi'],
  ['Tú', 'Tuấn', 'Tâm', 'Thư'],
  ['Huy', 'Hùng', 'Hiếu', 'Hương'],
  ['Quân', 'Quỳnh', 'Quang', 'Quyên'],
  ['Phong', 'Phúc', 'Phương', 'Phát'],
];

export const PEOPLE = split(`👶👧🧒👦👩🧑👨👵🧓👴👲👳🧔👱🧕👸🤴🎅🤶🧙🧛🧝🧞🧟👮👷💂🤵👰🦸🦹🧚🧜🤠🥷`);
