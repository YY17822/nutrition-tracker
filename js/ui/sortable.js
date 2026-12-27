// 長按清單項目後上下拖移排序
// makeSortable(容器, 項目選擇器, 放開後執行的函式(新的 id 順序))，項目要有 data-id
const HOLD_MS = 350;       // 按住多久開始拖移
const MOVE_TOLERANCE = 8;  // 開始前手指移動超過這個距離，視為捲動
const EDGE = 70;           // 拖到上下邊緣多近時自動捲動

export function makeSortable(list, selector, onReorder) {
  let pending = null; // 按住但還沒開始
  let drag = null;    // 拖移中

  list.addEventListener('pointerdown', e => {
    const item = e.target.closest(selector);
    if (!item || drag || e.button !== 0 || !e.isPrimary || e.target.closest('button')) return;
    cancelPending();
    pending = {
      x: e.clientX, y: e.clientY, pointerId: e.pointerId,
      timer: setTimeout(() => start(item, pending), HOLD_MS),
    };
  });

  function cancelPending() {
    clearTimeout(pending?.timer);
    pending = null;
  }

  function start(item, { y, pointerId }) {
    pending = null;
    if (!item.isConnected) return;
    const scroller = list.closest('.page');
    const items = [...list.querySelectorAll(selector)];
    const boxes = items.map(el => ({ top: el.offsetTop, height: el.offsetHeight }));
    const from = items.indexOf(item);
    drag = { item, items, boxes, from, to: from, y, startY: y, pointerId, scroller, startScroll: scroller.scrollTop };
    list.classList.add('sorting');
    item.classList.add('dragging');
    drag.frame = requestAnimationFrame(tick);
  }

  function tick() {
    if (!drag) return;
    const view = drag.scroller.getBoundingClientRect();
    if (drag.y < view.top + EDGE) drag.scroller.scrollTop -= 7;
    else if (drag.y > view.bottom - EDGE) drag.scroller.scrollTop += 7;
    layout();
    drag.frame = requestAnimationFrame(tick);
  }

  // 被拖的項目跟著手指，其他項目讓出位置
  function layout() {
    const { item, items, boxes, from, scroller } = drag;
    const last = boxes.at(-1);
    const own = boxes[from];
    const raw = drag.y - drag.startY + scroller.scrollTop - drag.startScroll;
    const dy = Math.max(boxes[0].top - own.top, Math.min(raw, last.top + last.height - own.top - own.height));
    item.style.transform = `translateY(${dy}px)`;

    const top = own.top + dy;
    const bottom = top + own.height;
    let to = from;
    boxes.forEach((b, i) => {
      const middle = b.top + b.height / 2;
      if (i > from && bottom > middle) to = i;
      if (i < from && top < middle) to = Math.min(to, i);
    });
    drag.to = to;
    items.forEach((el, i) => {
      if (el === item) return;
      const shift = i > from && i <= to ? -own.height : i < from && i >= to ? own.height : 0;
      el.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  }

  function finish(commit) {
    const { item, items, from, to, frame } = drag;
    cancelAnimationFrame(frame);
    drag = null;
    list.classList.remove('sorting');
    item.classList.remove('dragging');
    items.forEach(el => { el.style.transform = ''; });
    if (!commit || to === from) return;
    items.splice(to, 0, ...items.splice(from, 1));
    items.forEach(el => list.append(el));
    onReorder(items.map(el => el.dataset.id));
  }

  document.addEventListener('pointermove', e => {
    if (pending && e.pointerId === pending.pointerId
      && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > MOVE_TOLERANCE) cancelPending();
    if (drag && e.pointerId === drag.pointerId) drag.y = e.clientY;
  });
  document.addEventListener('pointerup', e => {
    cancelPending();
    if (drag && e.pointerId === drag.pointerId) { layout(); finish(true); }
  });
  document.addEventListener('pointercancel', () => { cancelPending(); if (drag) finish(false); });
  // 拖移中不讓頁面跟著捲動；必須是 passive: false，iPhone Safari 才擋得住
  list.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
  list.addEventListener('contextmenu', e => { if (pending || drag) e.preventDefault(); });
}
