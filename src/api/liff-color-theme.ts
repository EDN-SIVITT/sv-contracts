import { MIN_TEXT_CONTRAST, contrastRatio, parseHexColor, readableTextOn, relativeLuminance } from './color-contrast';

/**
 * ธีมสีหน้า LINE OA ผู้บริจาค (`T-279` · SV-ADR-189) — ตั้งค่า → ธีมสี LINE OA
 * - เก็บทั้งรายการ + ตัวที่ใช้อยู่ใน key เดียว `liff.colorThemes` (JSON · managed · `0070`) — แก้ได้ทาง `/settings/liff/themes` เท่านั้น
 * - ธีมเริ่มต้น (`LIFF_DEFAULT_THEME_ID`) อยู่ในโค้ด ไม่อยู่ใน DB = สีของ `globals.css` ทุกตัว · แก้/ลบไม่ได้ · ทำสำเนาได้
 * - หน้า LINE OA อ่านจาก `GET /branding` `liff.colors` (public · `null` = ธีมเริ่มต้น) → `liffThemeCss()` = CSS variables **เฉพาะ token ที่ต่างจากเดิม**
 * - สีสถานะ (เขียว/ส้ม/แดง) ไม่อยู่ในธีม — สื่อความหมาย (สำเร็จ/เตือน/ผิดพลาด) ต้องเหมือนกันทุกธีม
 * ⚠️ ค่าสีลง `<style>` ของหน้าสาธารณะ → ทุกทางเข้าต้องผ่าน `normalizeLiffColor` (`#RRGGBB` เท่านั้น) ห้ามต่อ string จากค่าดิบ
 * ⚠️ ไฟล์นี้ห้าม import `./settings` (เหตุผลเดียวกับ `./liff-theme`)
 */

/** ช่องสีที่ตั้งได้ (ลำดับ = ลำดับในฟอร์ม) — เพิ่มช่อง = เพิ่มที่นี่ + `LIFF_DEFAULT_COLORS` + `TOKENS` + i18n · ธีมเก่าที่ไม่มีช่องนั้นได้ค่าเริ่มต้นเอง */
export const LIFF_COLOR_KEYS = [
  'button',
  'buttonText',
  'accent',
  'accentSoft',
  'page',
  'surface',
  'surfaceMuted',
  'border',
  'textPrimary',
  'textSecondary',
] as const;
export type LiffColorKey = (typeof LIFF_COLOR_KEYS)[number];
export type LiffThemeColors = Record<LiffColorKey, string>;

/** สีปัจจุบันของหน้า LINE OA — ต้องตรงกับ `@theme` ใน `sv-web/src/app/globals.css` (มี spec เทียบ) */
export const LIFF_DEFAULT_COLORS: Readonly<LiffThemeColors> = Object.freeze({
  button: '#2563EB',
  buttonText: '#FFFFFF',
  accent: '#2563EB',
  accentSoft: '#EFF6FF',
  page: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F4F6',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
});

export const LIFF_DEFAULT_THEME_ID = 'default';
export const LIFF_COLOR_THEMES_MAX = 30;
export const LIFF_COLOR_THEME_NAME_MAX_LENGTH = 60;
export const LIFF_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/** ธีมที่สร้างเอง (ค่าที่เก็บ) */
export interface LiffColorTheme {
  id: string;
  name: string;
  colors: LiffThemeColors;
  createdAt: string;
  updatedAt: string;
}

/** ค่าใน `liff.colorThemes` */
export interface LiffColorThemeStore {
  v: 1;
  activeId: string;
  themes: LiffColorTheme[];
}

/** ธีมที่ส่งออก HTTP — ธีมเริ่มต้นอยู่ตัวแรกเสมอ (`name: null` = หน้าเว็บแปลชื่อเอง) */
export interface LiffColorThemeView {
  id: string;
  name: string | null;
  isDefault: boolean;
  isActive: boolean;
  colors: LiffThemeColors;
  createdAt: string | null;
  updatedAt: string | null;
}

/** `GET /settings/liff/themes` + ผลของทุกคำสั่งเขียน (ได้รายการล่าสุดทั้งชุด — หน้าเว็บไม่ต้องยิงซ้ำ) */
export interface LiffColorThemesView {
  /** `false` = ยังไม่ได้รัน `0070` (อ่านได้ · เขียนไม่ได้) */
  installed: boolean;
  activeId: string;
  themes: LiffColorThemeView[];
}

export interface LiffColorThemeCreateInput {
  name: string;
  colors: LiffThemeColors;
  /** `true` = สร้างแล้วใช้ทันที */
  activate?: boolean;
}
export type LiffColorThemeUpdateInput = Partial<LiffColorThemeCreateInput>;
/** ผลของสร้าง/แก้ — `id` = ธีมที่เพิ่งเขียน */
export interface LiffColorThemeSaveResult extends LiffColorThemesView {
  id: string;
}

/** `#RRGGBB` ตัวพิมพ์ใหญ่ · รูปแบบอื่น = `null` */
export function normalizeLiffColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return LIFF_COLOR_PATTERN.test(trimmed) ? trimmed.toUpperCase() : null;
}

/** อ่านชุดสีแบบระวัง — ไม่ใช่ object = `null` · ช่องที่ขาด/เสีย = สีเริ่มต้นของช่องนั้น */
export function readLiffThemeColors(raw: unknown): LiffThemeColors | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  return Object.fromEntries(LIFF_COLOR_KEYS.map((key) => [key, normalizeLiffColor(value[key]) ?? LIFF_DEFAULT_COLORS[key]])) as LiffThemeColors;
}

/** อ่าน `liff.colorThemes` — ไม่มีแถว/ค่าเสีย = ไม่มีธีมที่สร้างเอง · ตัวที่ใช้อยู่หาไม่เจอ = ธีมเริ่มต้น */
export function readLiffColorThemeStore(raw: unknown): LiffColorThemeStore {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as { activeId?: unknown; themes?: unknown };
  const themes: LiffColorTheme[] = [];
  for (const item of Array.isArray(value.themes) ? value.themes : []) {
    const theme = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const colors = readLiffThemeColors(theme.colors);
    const { id, name } = theme;
    if (!colors || typeof id !== 'string' || !id || id === LIFF_DEFAULT_THEME_ID || themes.some((other) => other.id === id)) continue;
    if (typeof name !== 'string' || !name.trim()) continue;
    const createdAt = typeof theme.createdAt === 'string' ? theme.createdAt : '';
    themes.push({ id, name, colors, createdAt, updatedAt: typeof theme.updatedAt === 'string' ? theme.updatedAt : createdAt });
  }
  const activeId = themes.some((theme) => theme.id === value.activeId) ? (value.activeId as string) : LIFF_DEFAULT_THEME_ID;
  return { v: 1, activeId, themes };
}

/** สีของธีมที่ใช้อยู่ — ธีมเริ่มต้น = `null` (หน้า LINE OA ไม่ต้องใส่อะไรเพิ่ม) */
export function activeLiffThemeColors(store: LiffColorThemeStore): LiffThemeColors | null {
  return store.themes.find((theme) => theme.id === store.activeId)?.colors ?? null;
}

export function liffColorThemesView(store: LiffColorThemeStore, installed: boolean): LiffColorThemesView {
  return {
    installed,
    activeId: store.activeId,
    themes: [
      {
        id: LIFF_DEFAULT_THEME_ID,
        name: null,
        isDefault: true,
        isActive: store.activeId === LIFF_DEFAULT_THEME_ID,
        colors: { ...LIFF_DEFAULT_COLORS },
        createdAt: null,
        updatedAt: null,
      },
      ...store.themes.map((theme) => ({
        ...theme,
        isDefault: false,
        isActive: theme.id === store.activeId,
        createdAt: theme.createdAt || null,
        updatedAt: theme.updatedAt || null,
      })),
    ],
  };
}

// ── สี → CSS variables ────────────────────────────────────────────────────────

/** ผสม 2 สี — `weight` = สัดส่วนของ `b` (0 = `a` ล้วน · 1 = `b` ล้วน) · สีผิดรูปแบบ = `a` */
export function mixHexColors(a: string, b: string, weight: number): string {
  const from = parseHexColor(a);
  const to = parseHexColor(b);
  if (!from || !to) return a;
  return `#${from.map((c, i) => Math.round(c + (to[i] - c) * weight).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const isDark = (color: string) => (relativeLuminance(color) ?? 1) < 0.05;
/** สีตอนกด/ชี้ — เข้มขึ้นเล็กน้อย (สีที่เข้มมากอยู่แล้ว = อ่อนขึ้นแทน ไม่งั้นมองไม่ออกว่ากด) */
const pressed = (color: string) => mixHexColors(color, isDark(color) ? '#FFFFFF' : '#000000', 0.16);

/**
 * token ของ `globals.css` ↔ ช่องสี — token ที่คำนวณ (hover · เส้นขอบเข้ม) ระบุค่าเดิมไว้ด้วย เพราะธีมเริ่มต้นใช้สีที่เลือกมือ ไม่ใช่สีจากสูตร
 * `--color-liff-*` = พื้นทึบที่มีตัวอักษรทับ (ปุ่ม · แท็บที่เลือก · วันที่ที่เลือก) แยกจาก `--color-brand` (ไอคอน · ลิงก์ · เส้นเน้น)
 */
const TOKENS: readonly { name: string; source: LiffColorKey; initial?: string; derive?: (color: string) => string }[] = [
  { name: '--color-liff-button', source: 'button' },
  { name: '--color-liff-button-hover', source: 'button', initial: '#1D4ED8', derive: pressed },
  { name: '--color-liff-on-button', source: 'buttonText' },
  { name: '--color-brand', source: 'accent' },
  { name: '--color-brand-hover', source: 'accent', initial: '#1D4ED8', derive: pressed },
  { name: '--color-brand-soft', source: 'accentSoft' },
  { name: '--color-page', source: 'page' },
  { name: '--color-surface', source: 'surface' },
  { name: '--color-surface-muted', source: 'surfaceMuted' },
  { name: '--color-border', source: 'border' },
  { name: '--color-border-strong', source: 'border', initial: '#D1D5DB', derive: (c) => mixHexColors(c, (relativeLuminance(c) ?? 1) < 0.2 ? '#FFFFFF' : '#000000', 0.12) },
  { name: '--color-text-primary', source: 'textPrimary' },
  { name: '--color-text-secondary', source: 'textSecondary' },
];

/** CSS variables ครบทุก token — ใช้กับกรอบตัวอย่างในหน้าตั้งค่า (ไม่ขึ้นกับสีของ CMS รอบนอก) */
export function liffThemeTokens(colors: LiffThemeColors): Record<string, string> {
  const safe = readLiffThemeColors(colors) ?? LIFF_DEFAULT_COLORS;
  return Object.fromEntries(
    TOKENS.map(({ name, source, initial, derive }) => {
      const color = safe[source];
      if (!derive) return [name, color];
      return [name, color === LIFF_DEFAULT_COLORS[source] && initial ? initial : derive(color)];
    }),
  );
}

/**
 * CSS ของหน้า LINE OA — เฉพาะ token ที่ช่องต้นทางต่างจากสีเริ่มต้น (สำเนาของธีมเริ่มต้นที่ยังไม่แก้ = `null` = หน้าเดิมทุกจุด)
 * อยู่ที่ `:root` เพราะเมนู/กล่องเลือกบางตัว portal ไปใต้ `<body>` · พื้นการ์ดมืด = `color-scheme: dark` (ช่องเลือก/ปฏิทินของเครื่องอ่านออก)
 */
export function liffThemeCss(colors: LiffThemeColors | null): string | null {
  const safe = readLiffThemeColors(colors);
  if (!safe) return null;
  const tokens = liffThemeTokens(safe);
  const declarations = TOKENS.filter(({ source }) => safe[source] !== LIFF_DEFAULT_COLORS[source]).map(({ name }) => `${name}:${tokens[name]}`);
  if (declarations.length === 0) return null;
  if ((relativeLuminance(safe.surface) ?? 1) < 0.18) declarations.push('color-scheme:dark');
  return `:root{${declarations.join(';')}}`;
}

// ── ความอ่านง่าย ──────────────────────────────────────────────────────────────

/** คู่ตัวอักษร/ไอคอน ↔ พื้นที่วางทับจริงบนหน้า LINE OA */
const READABLE_PAIRS: readonly { foreground: LiffColorKey; backgrounds: readonly LiffColorKey[] }[] = [
  { foreground: 'buttonText', backgrounds: ['button'] },
  { foreground: 'accent', backgrounds: ['surface', 'accentSoft'] },
  { foreground: 'textPrimary', backgrounds: ['surface', 'page', 'accentSoft'] },
  { foreground: 'textSecondary', backgrounds: ['surface', 'page'] },
];

export interface LiffContrastIssue {
  foreground: LiffColorKey;
  background: LiffColorKey;
  /** ปัดลงทศนิยม 1 ตำแหน่ง (4.49 ไม่แสดงเป็น 4.5) */
  ratio: number;
}

/** คู่สีที่อ่านยาก (ต่ำกว่า AA 4.5:1) — เตือนเท่านั้น ไม่กันการบันทึก · ธีมเริ่มต้น = ไม่มี */
export function liffContrastIssues(colors: LiffThemeColors): LiffContrastIssue[] {
  return READABLE_PAIRS.flatMap(({ foreground, backgrounds }) =>
    backgrounds
      .map((background) => ({ foreground, background, ratio: contrastRatio(colors[foreground], colors[background]) }))
      .filter(({ ratio }) => ratio < MIN_TEXT_CONTRAST)
      .map((issue) => ({ ...issue, ratio: Math.floor(issue.ratio * 10) / 10 })),
  );
}

/** สีที่ใกล้ `color` ที่สุดที่อ่านได้บนทุกพื้น — เข้ม/อ่อนขึ้นทีละ 4% · ไม่มีสีที่ผ่านทุกพื้น (พื้นมืดปนสว่าง) = ยึดพื้นแรก */
function readableVariant(color: string, backgrounds: readonly string[]): string {
  const passes = (candidate: string) => backgrounds.every((background) => contrastRatio(candidate, background) >= MIN_TEXT_CONTRAST);
  for (let step = 0; step <= 25; step += 1) {
    for (const target of ['#000000', '#FFFFFF']) {
      const candidate = mixHexColors(color, target, step / 25);
      if (passes(candidate)) return candidate;
    }
  }
  return readableTextOn(backgrounds[0]);
}

/** ปุ่ม "ปรับให้อ่านง่าย" — แก้เฉพาะสีตัวอักษร/ไอคอนของคู่ที่ไม่ผ่าน · พื้นหลังที่ผู้ใช้เลือกไม่ถูกแตะ */
export function fixLiffContrast(colors: LiffThemeColors): LiffThemeColors {
  const next = { ...colors };
  for (const { foreground, backgrounds } of READABLE_PAIRS) next[foreground] = readableVariant(colors[foreground], backgrounds.map((key) => colors[key]));
  return next;
}

/** ชุดสีสำเร็จ (สีหลัก) ของฟอร์ม — กดแล้วได้ทั้งชุดจาก `liffColorsFromMain` · ตัวแรก = สีเริ่มต้น */
export const LIFF_COLOR_PRESETS = [
  { id: 'blue', main: LIFF_DEFAULT_COLORS.button },
  { id: 'purple', main: '#7C3AED' },
  { id: 'pink', main: '#DB2777' },
  { id: 'maroon', main: '#9F1239' },
  { id: 'orange', main: '#C2410C' },
  { id: 'gold', main: '#A16207' },
  { id: 'green', main: '#15803D' },
  { id: 'teal', main: '#0F766E' },
  { id: 'navy', main: '#1E3A8A' },
  { id: 'charcoal', main: '#334155' },
] as const;

/** สีหลักสีเดียว → ครบทั้งชุด (ปุ่ม = สีหลัก · พื้นอ่อนย้อมสีหลักบาง ๆ · ตัวอักษรผ่าน AA เสมอ) · สีเริ่มต้น = ธีมเริ่มต้นเป๊ะ */
export function liffColorsFromMain(raw: string): LiffThemeColors {
  const main = normalizeLiffColor(raw) ?? LIFF_DEFAULT_COLORS.button;
  if (main === LIFF_DEFAULT_COLORS.button) return { ...LIFF_DEFAULT_COLORS };
  const tint = (weight: number) => mixHexColors('#FFFFFF', main, weight);
  return fixLiffContrast({
    ...LIFF_DEFAULT_COLORS,
    button: main,
    buttonText: readableTextOn(main, ['#FFFFFF', LIFF_DEFAULT_COLORS.textPrimary]),
    accent: main,
    accentSoft: tint(0.08),
    page: tint(0.035),
    surfaceMuted: mixHexColors(LIFF_DEFAULT_COLORS.surfaceMuted, main, 0.03),
    border: mixHexColors(LIFF_DEFAULT_COLORS.border, main, 0.06),
  });
}
