// Chống zoom trên điện thoại và iPad. Máy tính không bị ảnh hưởng.
// 1. Thẻ viewport trong index.html khoá tỉ lệ 100%: đủ cho Chrome Android, trình duyệt trong
//    Zalo / Messenger / Facebook và web đã thêm ra màn hình chính.
// 2. Safari trên iPhone/iPad vẫn cho kéo 2 ngón và chạm 2 lần bất chấp thẻ viewport, nên chặn
//    thêm bằng CSS (touch-action trong style.css) và bằng các sự kiện chạm bên dưới.
// 3. Phòng hờ: nếu trang vẫn lỡ bị phóng to (vd. máy bật "Luôn cho phép thu phóng" trong
//    Trợ năng), game tự thu về khi được, đồng thời mở lại kéo 2 ngón và nhắc người chơi chụm
//    tay để thu nhỏ. Nhờ vậy không bao giờ bị kẹt ở trạng thái phóng to.
import { emo } from './emoji.js';

const viewportMeta = document.querySelector('meta[name="viewport"]');
const VIEWPORT = viewportMeta?.content ?? '';
const VIEWPORT_UNLOCKED = 'width=device-width, initial-scale=1, viewport-fit=cover';
const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
// Có màn cảm ứng (điện thoại, iPad kể cả khi Safari giả làm máy Mac). Máy Mac không có.
const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
// Thiết bị điều khiển chính bằng tay (điện thoại, máy tính bảng), không phải laptop cảm ứng
const touchFirst = hasTouch && matchMedia('(pointer: coarse)').matches;

// Ghi lại thẻ viewport buộc trình duyệt tính lại tỉ lệ: nơi nào tôn trọng khoá zoom thì thu về 100%
export function snapZoomBack() {
  if (!viewportMeta || !isZoomed()) return;
  viewportMeta.content = VIEWPORT_UNLOCKED;
  requestAnimationFrame(() => {
    viewportMeta.content = VIEWPORT;
  });
}

// Lời nhắc nằm trong phần đang nhìn thấy của màn hình, cỡ chữ bình thường dù trang đang phóng to
let hintEl = null;
function placeHint() {
  const vv = window.visualViewport;
  if (!hintEl || !vv) return;
  const x = vv.offsetLeft + vv.width / 2;
  const y = vv.offsetTop + vv.height - 16 / vv.scale;
  hintEl.style.transform = `translate(${x}px, ${y}px) scale(${1 / vv.scale}) translate(-50%, -100%)`;
}
function showHint(show) {
  if (!show) {
    hintEl?.remove();
    hintEl = null;
    return;
  }
  if (!hintEl) {
    hintEl = document.createElement('div');
    hintEl.className = 'zoom-hint';
    hintEl.setAttribute('role', 'status');
    hintEl.append(emo('🤏'), 'Chụm 2 ngón tay để thu nhỏ lại');
    document.body.append(hintEl);
  }
  placeHint();
}

let timer = 0;
function onViewportChange() {
  const zoomed = isZoomed();
  document.documentElement.classList.toggle('zoomed', zoomed); // CSS tạm mở lại kéo 2 ngón
  clearTimeout(timer);
  if (!zoomed) {
    showHint(false);
    return;
  }
  placeHint();
  // Đợi tay buông hẳn rồi mới thử thu về; vẫn còn phóng to thì hiện lời nhắc
  timer = setTimeout(() => {
    snapZoomBack();
    setTimeout(() => showHint(isZoomed()), 450);
  }, 350);
}

export function installNoZoom() {
  window.visualViewport?.addEventListener('resize', onViewportChange);
  window.visualViewport?.addEventListener('scroll', placeHint);
  if (!hasTouch) return;
  // Chỉ chặn khi đang ở 100%; đang bị phóng to thì để người chơi tự thu nhỏ
  const block = (e) => {
    if (e.cancelable && !isZoomed()) e.preventDefault();
  };
  // Safari (iPhone, iPad, cả trackpad của iPad): cử chỉ 2 ngón
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, block, { passive: false });
  // Mọi trình duyệt: 2 ngón trở lên cùng di chuyển trên màn hình
  document.addEventListener('touchmove', (e) => e.touches.length > 1 && block(e), { passive: false });
  // Phòng khi trình duyệt bỏ qua touch-action: lần chạm thứ 2 quá nhanh ở chỗ không phải nút bấm
  // hay ô nhập thì không cho hiểu là "chạm 2 lần để zoom". Nút bấm vẫn bấm nhanh liên tiếp được,
  // các trò nhận chạm bằng pointerdown (chạy trước touchend) nên không bị ảnh hưởng.
  let lastTouchEnd = -Infinity;
  document.addEventListener(
    'touchend',
    (e) => {
      const quick = e.timeStamp - lastTouchEnd < 350;
      lastTouchEnd = e.timeStamp;
      if (quick && !e.target.closest?.('button, input, textarea, select, a, label')) block(e);
    },
    { passive: false }
  );
  // Máy tính bảng gắn bàn phím có trackpad: Ctrl + lăn là zoom
  if (touchFirst) document.addEventListener('wheel', (e) => e.ctrlKey && block(e), { passive: false });
  // Bàn phím ảo đóng lại mà trang vẫn bị đẩy lên (iPhone): kéo về chỗ cũ
  document.addEventListener('focusout', (e) => {
    if (!e.target.matches?.('input, textarea')) return;
    setTimeout(() => {
      if (!document.activeElement?.matches?.('input, textarea')) window.scrollTo(0, 0);
    }, 80);
  });
}
