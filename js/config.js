// 常數與預設值。要調整預設內容，改這個檔案就好。

// 雲端資料庫。這兩個值本來就會公開，資料由登入與 RLS 保護；secret key 絕對不能放進來
export const SUPABASE_URL = 'https://ojjplngsnovqeyuvagzi.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_aghJ5ZyZnxphMiVri6zZcQ_Fm92pmMq';
export const SUPABASE_SCHEMA = 'nutrition_tracker';

export const MEALS = ['早餐', '午餐', '晚餐', '點心', '其他'];

export const DEFAULT_GOALS = { protein: 160, carbs: 350, fat: 70 }; // 熱量由三者算出，不另外設定
export const DEFAULT_PROFILE = { height: 175, weight: 70, age: 25, activity: 1.55 };
export const BULK_SURPLUS = 300;

export const DEFAULT_COMMON_FOODS = [
  { id: 'cf1', name: '雞胸肉', protein: 31, carbs: 0, fat: 3.6 },
  { id: 'cf2', name: '白飯', protein: 2.7, carbs: 28, fat: 0.3 },
  { id: 'cf3', name: '蛋白飲', protein: 35, carbs: 40, fat: 10 },
  { id: 'cf4', name: '茶葉蛋', protein: 7, carbs: 1, fat: 5 },
  { id: 'cf5', name: '地瓜', protein: 1.6, carbs: 20, fat: 0.1 },
];

// ─── 運動 ───
export const GYM = 'gym';

// 運動類別。color 是預設顏色，使用者可在「運動種類」更換。
// met 是運動強度係數，用來粗估熱量；健身含組間休息，取偏保守的值。
export const CATEGORIES = [
  { id: 'gym', label: '健身', color: '#35c27d', met: 3.5 },
  { id: 'run', label: '跑步', color: '#ff9533', met: 8.3, distanceUnit: 'km' },
  { id: 'swim', label: '游泳', color: '#4c8dff', met: 5.8, distanceUnit: 'm' },
  { id: 'bike', label: '騎單車', color: '#c79bff', met: 7, distanceUnit: 'km' },
  { id: 'hike', label: '爬山', color: '#96602f', met: 6, distanceUnit: 'km', elevation: true },
  { id: 'ball', label: '打球', color: '#f2465f', met: 6, nameLabel: '球類', namePlaceholder: '例：籃球' },
  { id: 'other', label: '其他', color: '#8f98a5', met: 4, nameLabel: '運動名稱', namePlaceholder: '例：瑜珈' },
];
// 可選顏色（挑過彼此分得開的色，前 7 個是各類別的預設色）
export const CATEGORY_COLORS = [
  '#35c27d', '#ff9533', '#4c8dff', '#c79bff', '#96602f',
  '#f2465f', '#8f98a5', '#25b8bd', '#f5cf3d', '#ff9ccb',
];

export const BODY_PARTS = ['胸', '背', '腿', '肩', '手臂', '臀', '核心'];
export const DEFAULT_GYM_MOVES = [
  { id: 'ex1', name: '臥推', part: '胸' },
  { id: 'ex2', name: '上斜臥推', part: '胸' },
  { id: 'ex3', name: '硬舉', part: '背' },
  { id: 'ex4', name: '槓鈴划船', part: '背' },
  { id: 'ex5', name: '滑輪下拉', part: '背' },
  { id: 'ex6', name: '引體向上', part: '背' },
  { id: 'ex7', name: '深蹲', part: '腿' },
  { id: 'ex8', name: '腿推', part: '腿' },
  { id: 'ex9', name: '羅馬尼亞硬舉', part: '腿' },
  { id: 'ex10', name: '肩推', part: '肩' },
  { id: 'ex11', name: '側平舉', part: '肩' },
  { id: 'ex12', name: '二頭彎舉', part: '手臂' },
  { id: 'ex13', name: '三頭下壓', part: '手臂' },
  { id: 'ex15', name: '臀推', part: '臀' },
  { id: 'ex14', name: '捲腹', part: '核心' },
];
export const DEFAULT_SWIM_STROKES = [
  { id: 'sw1', name: '自由式' },
  { id: 'sw2', name: '蛙式' },
  { id: 'sw3', name: '仰式' },
  { id: 'sw4', name: '蝶式' },
];

// 拍照辨識的模型：先用第一個，沒回應、忙線或額度用完才換下一個
// （2026-12 實測：免費方案的 3.8-flash、3.6-flash 常常沒有回應，3.5-flash-lite 約 1 秒）
export const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
