-- Cơ sở dữ liệu Về Đích (Cloudflare D1)
-- Dán toàn bộ nội dung này vào tab "Console" của database D1 rồi bấm Execute.

-- Mỗi lượt chơi xong (qua ít nhất 1 ải) là 1 dòng
CREATE TABLE IF NOT EXISTS runs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  name_key   TEXT    NOT NULL,
  avatar     TEXT    NOT NULL,
  levels     INTEGER NOT NULL,
  total_ms   INTEGER NOT NULL,
  level_ms   TEXT,
  games      TEXT,
  room       TEXT,
  ip_hash    TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_rank ON runs (levels DESC, total_ms ASC);
CREATE INDEX IF NOT EXISTS idx_runs_name ON runs (name_key, levels DESC, total_ms ASC);
CREATE INDEX IF NOT EXISTS idx_runs_ip   ON runs (ip_hash, created_at);

-- Phòng riêng
CREATE TABLE IF NOT EXISTS rooms (
  code       TEXT    PRIMARY KEY,
  host_id    TEXT    NOT NULL,
  seed       INTEGER NOT NULL,
  round      INTEGER NOT NULL DEFAULT 1,
  status     TEXT    NOT NULL DEFAULT 'lobby',
  start_at   INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS room_players (
  code      TEXT    NOT NULL,
  pid       TEXT    NOT NULL,
  name      TEXT    NOT NULL,
  avatar    TEXT    NOT NULL,
  joined_at INTEGER NOT NULL,
  seen_at   INTEGER NOT NULL,
  level     INTEGER NOT NULL DEFAULT 0,
  cleared   INTEGER NOT NULL DEFAULT 0,
  total_ms  INTEGER NOT NULL DEFAULT 0,
  state     TEXT    NOT NULL DEFAULT 'lobby',
  PRIMARY KEY (code, pid)
);
