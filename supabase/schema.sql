-- 增肌紀錄 Nutrition Tracker 的資料表
-- 用法：Supabase 後台 → SQL Editor → 貼上全部內容 → Run
-- 只會建立 nutrition_tracker 這個 schema 裡的東西，不會動到其他專案的表。
-- 可以重複執行，已存在的表和資料不會被刪除。
--
-- 每張表共同的欄位：
--   user_id     資料是誰的
--   updated_at  最後修改時間（手機填），兩台裝置改到同一筆時，較晚的為準
--   synced_at   伺服器收到的時間（自動填），用來判斷哪些資料還沒下載
--   is_deleted  已刪除；只做標記不真的刪掉，刪除才能同步到其他裝置

begin;

create schema if not exists nutrition_tracker;

-- ─── 設定：每人一列 ───
create table if not exists nutrition_tracker.user_settings (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  protein_goal    numeric not null check (protein_goal >= 0),
  carbs_goal      numeric not null check (carbs_goal >= 0),
  fat_goal        numeric not null check (fat_goal >= 0),
  height          numeric not null check (height > 0),
  weight          numeric not null check (weight > 0),
  age             numeric not null check (age > 0),
  activity        numeric not null check (activity > 0),
  category_colors jsonb not null default '{}',
  updated_at      timestamptz not null default now(),
  synced_at       timestamptz not null default now(),
  is_deleted      boolean not null default false,
  primary key (user_id)
);

-- ─── 飲食 ───
create table if not exists nutrition_tracker.common_foods (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null,
  protein    numeric not null check (protein >= 0),
  carbs      numeric not null check (carbs >= 0),
  fat        numeric not null check (fat >= 0),
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, id)
);

create table if not exists nutrition_tracker.food_logs (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  date       date not null,
  meal       text not null,
  name       text not null,
  protein    numeric not null check (protein >= 0),
  carbs      numeric not null check (carbs >= 0),
  fat        numeric not null check (fat >= 0),
  calories   numeric not null check (calories >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, id)
);

-- ─── 運動 ───
create table if not exists nutrition_tracker.gym_moves (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null,
  part       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, id)
);

create table if not exists nutrition_tracker.swim_strokes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, id)
);

-- 7 種運動共用；用不到的欄位留空
create table if not exists nutrition_tracker.workout_logs (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  date       date not null,
  category   text not null,                            -- gym、run、swim、bike、hike、ball、other
  name       text not null,
  move_id    text,                                     -- 健身：gym_moves 的 id（離線上傳順序不固定，所以不設外鍵）
  part       text,                                     -- 健身：訓練部位
  sets       jsonb,                                    -- 健身：[{ "weight": 60, "reps": 8 }]
  strokes    text[],                                   -- 游泳：{自由式,蛙式}
  minutes    numeric check (minutes > 0),
  distance_m numeric check (distance_m >= 0),          -- 一律公尺
  elevation  numeric check (elevation >= 0),           -- 爬升高度，公尺
  calories   numeric check (calories >= 0),
  note       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, id)
);

-- 當天健身總時間：每人每天一列
create table if not exists nutrition_tracker.workout_sessions (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  minutes    numeric not null check (minutes >= 0),
  calories   numeric not null check (calories >= 0),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (user_id, date)
);

-- ─── 同步規則：每次寫入前執行 ───
create or replace function nutrition_tracker.before_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- 手機時間若設得比現在晚，以伺服器時間為準，避免之後怎麼改都被當成舊資料
  new.updated_at := least(new.updated_at, clock_timestamp());
  -- 比雲端舊的修改直接略過，保留較新的版本
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- ─── 每張表套用：同步規則、索引、RLS（每個人只能讀寫自己的資料）───
do $$
declare
  t text;
begin
  foreach t in array array['user_settings', 'common_foods', 'food_logs', 'gym_moves',
                           'swim_strokes', 'workout_logs', 'workout_sessions']
  loop
    execute format('drop trigger if exists before_sync on nutrition_tracker.%I', t);
    execute format('create trigger before_sync before insert or update on nutrition_tracker.%I
                    for each row execute function nutrition_tracker.before_sync()', t);
    execute format('create index if not exists %I on nutrition_tracker.%I (user_id, synced_at)', t || '_synced_idx', t);

    execute format('alter table nutrition_tracker.%I enable row level security', t);
    execute format('drop policy if exists "只能存取自己的資料" on nutrition_tracker.%I', t);
    execute format('create policy "只能存取自己的資料" on nutrition_tracker.%I
                    for all to authenticated
                    using ((select auth.uid()) = user_id)
                    with check ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- ─── 權限：只開放給已登入的使用者；不給 delete，刪除一律用 is_deleted ───
revoke all on schema nutrition_tracker from anon, public;
revoke all on all tables in schema nutrition_tracker from anon, authenticated;
grant usage on schema nutrition_tracker to authenticated;
grant select, insert, update on all tables in schema nutrition_tracker to authenticated;

commit;

-- 執行成功後會列出 7 張表，rls 都應該是 true
select tablename as "資料表", rowsecurity as rls
from pg_tables
where schemaname = 'nutrition_tracker'
order by tablename;
