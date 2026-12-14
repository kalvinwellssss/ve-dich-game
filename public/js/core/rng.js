// Số ngẫu nhiên "có mã" (seed): cùng một mã thì ra cùng một dãy số.
// Nhờ vậy mọi người trong cùng phòng chơi chung 5 trò và chung bàn chơi.

export function hashSeed(...parts) {
  let h = 2166136261 >>> 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function randomSeed() {
  if (globalThis.crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 2 ** 32);
}

export class Rng {
  constructor(seed) {
    this.a = seed >>> 0;
  }
  next() {
    let t = (this.a = (this.a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // số nguyên trong [a, b]
  int(a, b) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  float(a, b) {
    return a + this.next() * (b - a);
  }
  chance(p) {
    return this.next() < p;
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  sample(arr, k) {
    return this.shuffle(arr.slice()).slice(0, k);
  }
  // hàm () => số trong [0, 1) để truyền cho code cần dạng Math.random
  fn() {
    return () => this.next();
  }
  fork(tag) {
    return new Rng(hashSeed(this.a, tag));
  }
}
