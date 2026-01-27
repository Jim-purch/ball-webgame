-- 台球游戏房间表
-- 在 Supabase SQL Editor 中运行此脚本

CREATE TABLE IF NOT EXISTS game_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code VARCHAR(6) UNIQUE NOT NULL,
  host_id TEXT NOT NULL,
  guest_id TEXT,
  game_state JSONB DEFAULT '{}',
  status VARCHAR(20) DEFAULT 'waiting',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建索引以加速房间代码查询
CREATE INDEX IF NOT EXISTS idx_game_rooms_room_code ON game_rooms(room_code);
CREATE INDEX IF NOT EXISTS idx_game_rooms_status ON game_rooms(status);

-- 启用 Realtime 订阅
ALTER PUBLICATION supabase_realtime ADD TABLE game_rooms;

-- 自动更新 updated_at 字段
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_game_rooms_updated_at
    BEFORE UPDATE ON game_rooms
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 清理旧房间的函数（可选）
-- 可以设置定时任务运行此函数
CREATE OR REPLACE FUNCTION cleanup_old_rooms()
RETURNS void AS $$
BEGIN
    DELETE FROM game_rooms
    WHERE created_at < NOW() - INTERVAL '24 hours'
    AND status IN ('waiting', 'finished');
END;
$$ language 'plpgsql';
