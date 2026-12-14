// Công cụ lưới dùng chung: đường đi qua mọi ô (Hamilton) bằng thuật toán "backbite".

export const idx = (c, r, cols) => r * cols + c;
export const pos = (i, cols) => [i % cols, Math.floor(i / cols)];

export function neighbors(i, cols, rows) {
  const [c, r] = pos(i, cols);
  const out = [];
  if (r > 0) out.push(i - cols);
  if (c < cols - 1) out.push(i + 1);
  if (r < rows - 1) out.push(i + cols);
  if (c > 0) out.push(i - 1);
  return out;
}

export const adjacent = (a, b, cols) => {
  const [ac, ar] = pos(a, cols);
  const [bc, br] = pos(b, cols);
  return Math.abs(ac - bc) + Math.abs(ar - br) === 1;
};

// Đường rắn đi qua tất cả ô rồi xáo bằng backbite → đường Hamilton ngẫu nhiên.
export function hamiltonPath(cols, rows, rng, moves = 0) {
  let path = [];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) path.push(idx(r % 2 ? cols - 1 - k : k, r, cols));
  }
  const n = cols * rows;
  const total = moves || n * 12;
  const where = new Int32Array(n);
  const reindex = () => path.forEach((v, i) => (where[v] = i));
  reindex();
  for (let m = 0; m < total; m++) {
    const atEnd = rng.chance(0.5);
    const endIdx = atEnd ? n - 1 : 0;
    const cell = path[endIdx];
    const prev = path[atEnd ? n - 2 : 1];
    const opts = neighbors(cell, cols, rows).filter((x) => x !== prev);
    if (!opts.length) continue;
    const nb = rng.pick(opts);
    const j = where[nb];
    if (atEnd) {
      // nối đuôi vào nb, đảo đoạn sau nb
      const head = path.slice(0, j + 1);
      const tail = path.slice(j + 1).reverse();
      path = head.concat(tail);
    } else {
      const head = path.slice(0, j).reverse();
      path = head.concat(path.slice(j));
    }
    reindex();
  }
  return path;
}
