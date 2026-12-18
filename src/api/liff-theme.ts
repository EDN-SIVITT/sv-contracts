import { LIFF_LOCALES, type LiffLocale } from './liff';
import { readLiffThemeColors, type LiffThemeColors } from './liff-color-theme';

/**
 * ธีมหน้า LINE OA ผู้บริจาค (`SV-CR-017` §6 · SV-ADR-132 · `T-184`) — ตั้งค่า → หมวด `liff` "LINE OA ผู้บริจาค"
 * - รูป 3 ช่อง (ปกโปรไฟล์ · พื้นหลังหน้าบัญชีของฉัน · พื้นหลังการ์ดยอดสะสม `T-355`) = managed image แบบไอคอนระบบ (SV-ADR-036): descriptor ใน settings · ไฟล์ผ่าน `StorageService` ·
 *   แก้ได้ทาง `POST/DELETE /settings/liff/images/:slot` เท่านั้น · อ่านสาธารณะ `GET /branding/liff/:slot?v=` (เว็บ proxy `/liff-theme/<slot>.webp?v=`)
 * - ภาษา: ปุ่มเปลี่ยนภาษาบนหัวหน้า LIFF (เปิด/ปิด) + ภาษาหลัก (ปิดปุ่ม = ใช้เสมอ · เปิดปุ่ม = ภาษาเริ่มต้นก่อนผู้บริจาคเลือกเอง) — มีผลกับหน้า `/liff/` เท่านั้น (CMS ไม่กระทบ · Q-128)
 * ⚠️ ไฟล์นี้ห้าม import `./settings` (settings import `LIFF_LOCALES` จาก `./liff` ตอนโหลดโมดูล — กัน import วน) → key เขียนเป็นตัวอักษรตรงกับ `SettingKey.LIFF_*`
 */

/** ช่องรูป (ค่าใน URL) — เพิ่มช่อง = เพิ่มที่นี่ + key ใน `LIFF_THEME_SLOT_SETTING_KEY` + migration แถว settings */
export const LiffThemeSlot = {
  /** ปก section แรกของ "บัญชีของฉัน" (แถบรูปบนการ์ดรูปโปรไฟล์ + ชื่อ) */
  PROFILE_COVER: 'profile-cover',
  /** พื้นหลังทั้งจอของ "บัญชีของฉัน" (เฉพาะหน้านี้ — Q-123) */
  PAGE_BACKGROUND: 'page-background',
  /** พื้นหลังการ์ดยอดบริจาคสะสมของ "บัญชีของฉัน" (`SV-CR-038` §8 · SV-ADR-221 · `0078`) */
  SUMMARY_CARD: 'summary-card',
} as const;
export type LiffThemeSlot = (typeof LiffThemeSlot)[keyof typeof LiffThemeSlot];
export const LIFF_THEME_SLOTS: readonly LiffThemeSlot[] = Object.values(LiffThemeSlot);

export function isLiffThemeSlot(value: unknown): value is LiffThemeSlot {
  return typeof value === 'string' && (LIFF_THEME_SLOTS as readonly string[]).includes(value);
}

/** ช่อง → key ของ descriptor (JSON · อยู่ใน `MANAGED_SETTING_KEYS`) — ต้องตรงกับ `SettingKey.LIFF_PROFILE_COVER_IMAGE` / `LIFF_PAGE_BACKGROUND_IMAGE` */
export const LIFF_THEME_SLOT_SETTING_KEY = {
  [LiffThemeSlot.PROFILE_COVER]: 'liff.profileCoverImage',
  [LiffThemeSlot.PAGE_BACKGROUND]: 'liff.pageBackgroundImage',
  [LiffThemeSlot.SUMMARY_CARD]: 'liff.summaryCardImage',
} as const satisfies Record<LiffThemeSlot, string>;

/** ชนิดไฟล์ที่รับ — API ตรวจจากเนื้อไฟล์ (magic bytes) ไม่เชื่อ MIME ที่ประกาศ · ผลลัพธ์เก็บเป็น WebP เสมอ (ตัด EXIF/metadata) */
export const LIFF_THEME_ACCEPTED_MIME = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const LIFF_THEME_OUTPUT_MIME = 'image/webp';

/**
 * ขนาดต่อช่อง (px) — `max*` = API ย่อลงให้ไม่เกินนี้ (ไม่ขยายรูปเล็ก) · `recommended*` = คำแนะนำบนหน้าตั้งค่า ·
 * `minShortSide` = ด้านสั้นต่ำกว่านี้ปฏิเสธ (ย่อ/ขยายบนจอแล้วแตกจนใช้ไม่ได้) · `maxInputSide` = ด้านยาวของต้นฉบับสูงสุด (กันภาพระเบิด/กินหน่วยความจำ)
 */
export interface LiffThemeImageSpec {
  maxWidth: number;
  maxHeight: number;
  recommendedWidth: number;
  recommendedHeight: number;
}
export const LIFF_THEME_IMAGE_SPECS: Readonly<Record<LiffThemeSlot, LiffThemeImageSpec>> = {
  // แถบปกบนจอมือถือสูง ~136 px กว้างเต็มการ์ด (~343 px) ≈ 2.5:1 → แนะนำ 1200×480 · ย่อเก็บกว้างไม่เกิน 1600 (คมบนจอ 3x)
  [LiffThemeSlot.PROFILE_COVER]: { maxWidth: 1600, maxHeight: 1600, recommendedWidth: 1200, recommendedHeight: 480 },
  // ทั้งจอมือถือแนวตั้ง 9:16 → แนะนำ 1080×1920 · เก็บไม่เกิน 1440×2560
  [LiffThemeSlot.PAGE_BACKGROUND]: { maxWidth: 1440, maxHeight: 2560, recommendedWidth: 1080, recommendedHeight: 1920 },
  // การ์ดกว้างเต็มจอมือถือ (~343 px) สูง ~200–240 px ≈ 3:2 → แนะนำ 1200×800 · เก็บกว้างไม่เกิน 1600 (คมบนจอ 3x)
  [LiffThemeSlot.SUMMARY_CARD]: { maxWidth: 1600, maxHeight: 1600, recommendedWidth: 1200, recommendedHeight: 800 },
};
/** ขนาดแนะนำเมื่อรูปเต็มการ์ด (การ์ดโปรไฟล์โหมด "เต็มการ์ด"/"เห็นทั้งรูป" — ช่อง `profile-cover` แนะนำแถบ 1200×480 ตามโหมดเดิม) */
export const LIFF_CARD_FULL_RECOMMENDED = { width: 1200, height: 800 } as const;
export const LIFF_THEME_MIN_SHORT_SIDE_PX = 200;
export const LIFF_THEME_MAX_INPUT_SIDE_PX = 8000;

/** สรุปรูปที่ส่งออกทาง HTTP (`GET /settings/liff` · ผลอัปโหลด) — ไม่มี storage key / driver (รายละเอียดภายใน) */
export interface LiffThemeImageSummary {
  slot: LiffThemeSlot;
  /** เปลี่ยนทุกครั้งที่อัปโหลดใหม่ — ใช้เป็น `?v=` ของ URL รูป (cache แบบ immutable ได้) */
  version: string;
  /** ขนาดที่เก็บจริงหลังย่อ (px) */
  width: number;
  height: number;
  bytes: number;
  uploadedAt: string;
}

/** ค่าเริ่มต้น (ไม่มีแถว · ค่าเสีย) — ต้องตรงกับ `0046` */
export const LIFF_LANGUAGE_SWITCHER_DEFAULT_ENABLED = true;
export const LIFF_DEFAULT_LOCALE: LiffLocale = 'th';
/** แถบเมนูล่างของหน้า LINE OA — ค่าเริ่มต้น **ปิด** (ไม่มีแถว · ค่าเสีย) · ต้องตรงกับ `0057` (`SV-CR-023` §1 · SV-ADR-155) */
export const LIFF_BOTTOM_NAV_DEFAULT_ENABLED = false;

// ── พื้นหลังการ์ดหน้า "บัญชีของฉัน" (`SV-CR-038` §8 · SV-ADR-221 · `T-355`) ─────────────────────────────────────────────

/** 2 การ์ดบนสุดของ "บัญชีของฉัน" — โปรไฟล์ (รูป + ชื่อ) · ยอดบริจาคสะสม */
export const LIFF_CARD_KINDS = ['profile', 'summary'] as const;
export type LiffCardKind = (typeof LIFF_CARD_KINDS)[number];
/** การ์ด → ช่องรูป (การ์ดโปรไฟล์ใช้ช่องปกเดิม) */
export const LIFF_CARD_IMAGE_SLOT: Readonly<Record<LiffCardKind, LiffThemeSlot>> = {
  profile: LiffThemeSlot.PROFILE_COVER,
  summary: LiffThemeSlot.SUMMARY_CARD,
};

/** การจัดรูป — `band` = แถบรูปด้านบน (แบบเดิม · การ์ดโปรไฟล์เท่านั้น) · `cover` = เต็มการ์ด (ไม่บิด อาจครอปขอบ) · `contain` = เห็นทั้งรูป (เติมด้วยสีพื้น) */
export const LIFF_CARD_FITS = ['band', 'cover', 'contain'] as const;
export type LiffCardFit = (typeof LIFF_CARD_FITS)[number];
/** การจัดรูปที่การ์ดแต่ละใบรับ */
export const LIFF_CARD_FITS_OF: Readonly<Record<LiffCardKind, readonly LiffCardFit[]>> = {
  profile: ['band', 'cover', 'contain'],
  summary: ['cover', 'contain'],
};
/** จุดโฟกัสของรูป 9 จุด (เรียงแถวบน → ล่าง) */
export const LIFF_CARD_POSITIONS = ['top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right'] as const;
export type LiffCardPosition = (typeof LIFF_CARD_POSITIONS)[number];
/** ชั้นทับ — ไม่มี · สีเดียว · ไล่ 2 สีแนวตั้ง (บน → ล่าง) · แนวนอน (ซ้าย → ขวา) */
export const LIFF_CARD_OVERLAYS = ['none', 'solid', 'gradient-v', 'gradient-h'] as const;
export type LiffCardOverlay = (typeof LIFF_CARD_OVERLAYS)[number];
/** โทนตัวอักษร — `auto` = สีตามธีม (เดิม) · `dark`/`light` = บังคับให้อ่านออกบนรูป */
export const LIFF_CARD_TEXT_TONES = ['auto', 'dark', 'light'] as const;
export type LiffCardTextTone = (typeof LIFF_CARD_TEXT_TONES)[number];

export interface LiffCardStyle {
  fit: LiffCardFit;
  position: LiffCardPosition;
  /** ความทึบรูป 0–100 (%) */
  imageOpacity: number;
  /** สีพื้นการ์ด `#RRGGBB` (เห็นเมื่อรูปโปร่ง/`contain`) · `null` = สีการ์ดของธีม */
  backgroundColor: string | null;
  overlay: LiffCardOverlay;
  /** สีชั้นทับ (สีเดียว / ต้นของไล่สี) */
  overlayColor: string;
  /** ปลายของไล่สี */
  overlayColor2: string;
  /** ความทึบของสีเริ่ม 0–100 (%) — เฉพาะไล่สี · 100 = ทึบ (เดิม) · SV-ADR-223 */
  overlayColorAlpha: number;
  /** ความทึบของสีปลาย 0–100 (%) — เฉพาะไล่สี · 100 = ทึบ (เดิม) */
  overlayColor2Alpha: number;
  /** จุดกึ่งกลางของไล่สี 0–100 (%) จากต้นทาง (บน/ซ้าย) — 50 = กลาง (เดิม) · CSS color hint */
  overlayMidpoint: number;
  /** ความทึบชั้นทับ 0–100 (%) */
  overlayOpacity: number;
  textTone: LiffCardTextTone;
}
export type LiffCardStyles = Record<LiffCardKind, LiffCardStyle>;

const LIFF_CARD_STYLE_BASE: Omit<LiffCardStyle, 'fit'> = {
  position: 'center',
  imageOpacity: 100,
  backgroundColor: null,
  overlay: 'none',
  overlayColor: '#000000',
  overlayColor2: '#FFFFFF',
  overlayColorAlpha: 100,
  overlayColor2Alpha: 100,
  overlayMidpoint: 50,
  overlayOpacity: 40,
  textTone: 'auto',
};
/**
 * ค่าเริ่มต้น = หน้าตาเดิมทุกพิกเซล — การ์ดโปรไฟล์ `band` (มีรูปปกเดิม = แถบด้านบนแบบเดิม · ไม่มีรูป = gradient เดิม) ·
 * การ์ดยอดสะสม `cover` (ไม่มีรูป + ค่าเริ่มต้น = gradient เดิม)
 */
export const LIFF_CARD_STYLE_DEFAULTS: Readonly<Record<LiffCardKind, Readonly<LiffCardStyle>>> = {
  profile: { fit: 'band', ...LIFF_CARD_STYLE_BASE },
  summary: { fit: 'cover', ...LIFF_CARD_STYLE_BASE },
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const isPercent = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

type CardStyleField = keyof LiffCardStyle;
/** ตัวตรวจต่อช่อง — คืนค่าที่จัดรูปแล้ว หรือ `undefined` = ค่าเสีย */
const CARD_STYLE_FIELDS: { [K in CardStyleField]: (v: unknown, kind: LiffCardKind) => LiffCardStyle[K] | undefined } = {
  fit: (v, kind) => (oneOf(LIFF_CARD_FITS_OF[kind], v) ? v : undefined),
  position: (v) => (oneOf(LIFF_CARD_POSITIONS, v) ? v : undefined),
  imageOpacity: (v) => (isPercent(v) ? v : undefined),
  backgroundColor: (v) => (v === null ? null : typeof v === 'string' && HEX_COLOR.test(v) ? v.toUpperCase() : undefined),
  overlay: (v) => (oneOf(LIFF_CARD_OVERLAYS, v) ? v : undefined),
  overlayColor: (v) => (typeof v === 'string' && HEX_COLOR.test(v) ? v.toUpperCase() : undefined),
  overlayColor2: (v) => (typeof v === 'string' && HEX_COLOR.test(v) ? v.toUpperCase() : undefined),
  overlayColorAlpha: (v) => (isPercent(v) ? v : undefined),
  overlayColor2Alpha: (v) => (isPercent(v) ? v : undefined),
  overlayMidpoint: (v) => (isPercent(v) ? v : undefined),
  overlayOpacity: (v) => (isPercent(v) ? v : undefined),
  textTone: (v) => (oneOf(LIFF_CARD_TEXT_TONES, v) ? v : undefined),
};
const CARD_STYLE_FIELD_NAMES = Object.keys(CARD_STYLE_FIELDS) as CardStyleField[];

export type LiffCardStylesResult =
  | { ok: true; value: LiffCardStyles }
  | { ok: false; reason: 'NOT_OBJECT' | 'INVALID_VALUE'; card?: LiffCardKind; field?: CardStyleField };

/**
 * ตรวจ `liff.cardStyles` ตอนบันทึก (API = 422 · เว็บก่อนส่ง) — object `{ profile?, summary? }` · การ์ดที่ไม่ส่ง/ช่องที่ไม่ส่ง = ค่าเริ่มต้น ·
 * ช่องที่ส่งมาต้องถูกต้องทุกช่อง (สี `#RRGGBB` · จำนวนเต็ม 0–100 · ค่าในชุด · `band` เฉพาะการ์ดโปรไฟล์) · key อื่นถูกตัดทิ้ง · สีเก็บตัวพิมพ์ใหญ่
 */
export function validateLiffCardStyles(raw: unknown): LiffCardStylesResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, reason: 'NOT_OBJECT' };
  const input = raw as Record<string, unknown>;
  const value = {} as LiffCardStyles;
  for (const card of LIFF_CARD_KINDS) {
    const source = input[card];
    if (source === undefined || source === null) {
      value[card] = { ...LIFF_CARD_STYLE_DEFAULTS[card] };
      continue;
    }
    if (typeof source !== 'object' || Array.isArray(source)) return { ok: false, reason: 'NOT_OBJECT', card };
    const fields = source as Record<string, unknown>;
    const style = { ...LIFF_CARD_STYLE_DEFAULTS[card] } as Record<CardStyleField, unknown>;
    for (const field of CARD_STYLE_FIELD_NAMES) {
      if (fields[field] === undefined) continue;
      const next = CARD_STYLE_FIELDS[field](fields[field], card);
      if (next === undefined) return { ok: false, reason: 'INVALID_VALUE', card, field };
      style[field] = next;
    }
    value[card] = style as unknown as LiffCardStyle;
  }
  return { ok: true, value };
}

/** อ่านแบบทนค่าเสียทีละช่อง (ไม่มีแถว / `null` / แก้ตรง DB / API รุ่นเก่า) — ช่องเสีย = ค่าเริ่มต้นของช่องนั้น · ไม่ throw */
export function readLiffCardStyles(raw: unknown): LiffCardStyles {
  const input = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const value = {} as LiffCardStyles;
  for (const card of LIFF_CARD_KINDS) {
    const source = input[card];
    const fields = typeof source === 'object' && source !== null && !Array.isArray(source) ? (source as Record<string, unknown>) : {};
    const style = { ...LIFF_CARD_STYLE_DEFAULTS[card] } as Record<CardStyleField, unknown>;
    for (const field of CARD_STYLE_FIELD_NAMES) {
      const next = CARD_STYLE_FIELDS[field](fields[field], card);
      if (next !== undefined) style[field] = next;
    }
    value[card] = style as unknown as LiffCardStyle;
  }
  return value;
}

/**
 * ค่าเท่าค่าเริ่มต้นทุกช่อง (บันทึก = `null` · การ์ดไม่มีรูป + ค่าเริ่มต้น = หน้าตาเดิม) ·
 * ช่องที่ไม่มีมาเลย (`undefined` — ค่าจาก API รุ่นก่อนเพิ่มช่อง) = ค่าเริ่มต้น
 */
export function isLiffCardStyleDefault(card: LiffCardKind, style: LiffCardStyle): boolean {
  return CARD_STYLE_FIELD_NAMES.every((field) => style[field] === undefined || style[field] === LIFF_CARD_STYLE_DEFAULTS[card][field]);
}

/** จุดโฟกัส → `background-position` / `object-position` */
export function liffCardPositionCss(position: LiffCardPosition): string {
  const [first, second] = position.split('-');
  if (position === 'center') return 'center center';
  if (second) return `${second} ${first}`;
  return first === 'top' || first === 'bottom' ? `center ${first}` : `${first} center`;
}

/** สีจุดหนึ่งของไล่สี — ทึบ 100 = hex เดิม · น้อยกว่า = `rgba(r, g, b, a)` (a = % / 100) */
function overlayStopCss(hex: string, alpha: number): string {
  if (alpha >= 100 || !HEX_COLOR.test(hex)) return hex;
  const rgb = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(rgb >> 16) & 255}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${alpha / 100})`;
}

/**
 * พื้นของชั้นทับ (`background`) — `none` = `null` (ไม่วาดชั้นทับ) · `solid` = สีเดียวทึบ (เดิม) ·
 * ไล่สี: สีเริ่ม/ปลายตามความทึบต่อสี + จุดกึ่งกลาง (color hint `P%`) — SV-ADR-223 ·
 * ค่าเริ่มต้น (ทึบ 100 · กลาง 50) / ไม่มีช่อง / ค่าเสีย = CSS เดิมทุกตัวอักษร (`linear-gradient(to bottom, C1, C2)`)
 */
export function liffCardOverlayCss(
  style: Pick<LiffCardStyle, 'overlay' | 'overlayColor' | 'overlayColor2'> &
    Partial<Pick<LiffCardStyle, 'overlayColorAlpha' | 'overlayColor2Alpha' | 'overlayMidpoint'>>,
): string | null {
  if (style.overlay === 'solid') return style.overlayColor;
  if (style.overlay !== 'gradient-v' && style.overlay !== 'gradient-h') return null;
  const percentOr = (v: unknown, fallback: number) => (isPercent(v) ? v : fallback);
  const from = overlayStopCss(style.overlayColor, percentOr(style.overlayColorAlpha, LIFF_CARD_STYLE_BASE.overlayColorAlpha));
  const to = overlayStopCss(style.overlayColor2, percentOr(style.overlayColor2Alpha, LIFF_CARD_STYLE_BASE.overlayColor2Alpha));
  const midpoint = percentOr(style.overlayMidpoint, LIFF_CARD_STYLE_BASE.overlayMidpoint);
  const hint = midpoint === LIFF_CARD_STYLE_BASE.overlayMidpoint ? '' : ` ${midpoint}%,`;
  return `linear-gradient(${style.overlay === 'gradient-v' ? 'to bottom' : 'to right'}, ${from},${hint} ${to})`;
}

/**
 * โทนตัวอักษรบนรูป → ค่า CSS variable ที่ทับเฉพาะภายในการ์ด (ตัวอักษรหลัก/รอง · เส้นแบ่งเมื่อสว่าง) — `auto` = ไม่ทับ (สีตามธีม) ·
 * ไม่แตะสีปุ่ม/ไอคอน/ป้ายของ widget ภายใน
 */
export const LIFF_CARD_TONE_VARS: Readonly<Record<Exclude<LiffCardTextTone, 'auto'>, Readonly<Record<string, string>>>> = {
  dark: { '--color-text-primary': '#111827', '--color-text-secondary': '#374151' },
  light: { '--color-text-primary': '#FFFFFF', '--color-text-secondary': 'rgb(255 255 255 / 0.88)', '--color-border': 'rgb(255 255 255 / 0.32)' },
};

/** `BrandingView.liff` (`GET /branding` · public · ไม่มีข้อมูลลับ) — ไม่มีแถว/ค่าเสีย = ค่าเริ่มต้น (หน้าตาเดิม) */
export interface BrandingLiffView {
  languageSwitcherEnabled: boolean;
  defaultLocale: LiffLocale;
  /** แสดงแถบเมนูล่าง 4 ปุ่ม (`liff.bottomNavEnabled` · ค่าเริ่มต้นปิด) */
  bottomNavEnabled: boolean;
  topBarEnabled: boolean;
  profileCover: { version: string } | null;
  pageBackground: { version: string } | null;
  /** รูปพื้นหลังการ์ดยอดบริจาคสะสม (SV-ADR-221) */
  summaryCard: { version: string } | null;
  /** ค่าแสดงผลของ 2 การ์ดบนสุด (`liff.cardStyles` · SV-ADR-221) — อ่านผ่าน `readLiffCardStyles` แล้ว (ไม่มี/เสีย = ค่าเริ่มต้น) */
  cardStyles: LiffCardStyles;
  /** สีของธีมที่ใช้อยู่ (`T-279` · SV-ADR-189) — `null` = ธีมเริ่มต้น (สีของ `globals.css`) */
  colors: LiffThemeColors | null;
}

export const BRANDING_LIFF_DEFAULTS: BrandingLiffView = {
  languageSwitcherEnabled: LIFF_LANGUAGE_SWITCHER_DEFAULT_ENABLED,
  defaultLocale: LIFF_DEFAULT_LOCALE,
  bottomNavEnabled: LIFF_BOTTOM_NAV_DEFAULT_ENABLED,
  topBarEnabled: true,
  profileCover: null,
  pageBackground: null,
  summaryCard: null,
  cardStyles: { profile: LIFF_CARD_STYLE_DEFAULTS.profile, summary: LIFF_CARD_STYLE_DEFAULTS.summary },
  colors: null,
};

export function isLiffLocale(value: unknown): value is LiffLocale {
  return typeof value === 'string' && (LIFF_LOCALES as readonly string[]).includes(value);
}

/** `liff.defaultLocale` — ค่านอกชุด/ไม่มีแถว = `th` */
export function readLiffDefaultLocale(raw: unknown): LiffLocale {
  return isLiffLocale(raw) ? raw : LIFF_DEFAULT_LOCALE;
}

/** `liff.languageSwitcherEnabled` — ไม่ใช่ boolean (ไม่มีแถว · ค่าเสีย) = เปิด (เหมือนก่อนมีค่านี้) */
export function readLiffLanguageSwitcherEnabled(raw: unknown): boolean {
  return typeof raw === 'boolean' ? raw : LIFF_LANGUAGE_SWITCHER_DEFAULT_ENABLED;
}

/** `liff.bottomNavEnabled` — ไม่ใช่ boolean (ไม่มีแถว · ค่าเสีย) = ปิด (ค่าเริ่มต้นของ `SV-CR-023`) */
export function readLiffBottomNavEnabled(raw: unknown): boolean {
  return typeof raw === 'boolean' ? raw : LIFF_BOTTOM_NAV_DEFAULT_ENABLED;
}

/** อ่าน `BrandingView.liff` แบบระวัง (API รุ่นเก่าไม่ส่ง · ค่าเสีย) — เว็บใช้ตัวนี้ตัวเดียว */
export function readBrandingLiff(raw: unknown): BrandingLiffView {
  if (typeof raw !== 'object' || raw === null) return BRANDING_LIFF_DEFAULTS;
  const value = raw as Record<string, unknown>;
  const image = (v: unknown): { version: string } | null => {
    const version = typeof v === 'object' && v !== null ? (v as { version?: unknown }).version : null;
    return typeof version === 'string' && version.length > 0 ? { version } : null;
  };
  return {
    languageSwitcherEnabled: readLiffLanguageSwitcherEnabled(value.languageSwitcherEnabled),
    defaultLocale: readLiffDefaultLocale(value.defaultLocale),
    bottomNavEnabled: readLiffBottomNavEnabled(value.bottomNavEnabled),
    topBarEnabled: value.topBarEnabled !== false,
    profileCover: image(value.profileCover),
    pageBackground: image(value.pageBackground),
    summaryCard: image(value.summaryCard),
    cardStyles: readLiffCardStyles(value.cardStyles),
    colors: readLiffThemeColors(value.colors),
  };
}

/**
 * ภาษาของคำขอหน้าเว็บ (`sv-web/src/i18n/request.ts` · SV-ADR-132) — pure เพื่อทดสอบได้
 * 1. ขอภาษาเจาะจง (`getTranslations({ locale })`) = ภาษานั้นเสมอ
 * 2. หน้า LINE OA (`liff` ไม่ใช่ null): ปิดปุ่มเปลี่ยนภาษา = ภาษาหลักเสมอ (ไม่สน cookie) · เปิดปุ่ม = cookie ถ้ามี ไม่งั้นภาษาหลัก
 * 3. หน้าอื่น (CMS · login) = cookie ถ้ามี ไม่งั้น `fallback` — ค่าของ LINE OA ไม่มีผล
 */
export function resolveRequestLocale<L extends string>(input: {
  locales: readonly L[];
  fallback: L;
  explicit?: string | null;
  cookie?: string | null;
  liff: Pick<BrandingLiffView, 'languageSwitcherEnabled' | 'defaultLocale'> | null;
}): L {
  const known = (value: string | null | undefined): value is L =>
    typeof value === 'string' && (input.locales as readonly string[]).includes(value);
  if (known(input.explicit)) return input.explicit;
  if (input.liff) {
    const primary = known(input.liff.defaultLocale) ? input.liff.defaultLocale : input.fallback;
    if (!input.liff.languageSwitcherEnabled) return primary;
    return known(input.cookie) ? input.cookie : primary;
  }
  return known(input.cookie) ? input.cookie : input.fallback;
}

/** path ของ proxy รูปบนเว็บ — ลงท้าย `.webp` → middleware ไม่ทำงาน (เปิดสาธารณะ: หน้า LIFF ไม่มี cookie ของ CMS) */
export const LIFF_THEME_IMAGE_PATH = '/liff-theme';

export function liffThemeImageUrl(slot: LiffThemeSlot, version: string): string {
  return `${LIFF_THEME_IMAGE_PATH}/${slot}.webp?v=${encodeURIComponent(version)}`;
}
