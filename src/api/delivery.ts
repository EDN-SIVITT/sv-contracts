/**
 * วิธีรับของที่ระลึก — จัดส่งทางไปรษณีย์ (ค่าเริ่มต้น · แบบเดิม) / เข้ามารับเอง (`T-288`…`T-292` · SV-ADR-194 · `REQ-DNT-046…`)
 * schema: `sv-api/migrations/0072_delivery_pickup.sql` — `donations` + `orders` มี `delivery_method` (DEFAULT 'SHIPPING') + snapshot `pickup_*`
 * ตั้งค่า (หมวด `order` · หน้า ตั้งค่า → การรับของที่ระลึก `/settings/pickup`): เปิด/ปิดรับเองในหน้า LINE OA (CMS เลือกได้เสมอ · SV-ADR-196) · สถานที่ (ค่าเริ่มต้น/เปิดใช้) ·
 * ช่วงเวลา (+ เปิด/ปิดช่อง) · วันที่เข้ามารับ (+ เปิด/ปิดช่อง · `0073` · `T-294`) · ข้อความแจ้งผู้บริจาค
 * parser ตัวเดียวกันทั้ง API (ตรวจตอนบันทึก + อ่านค่า) และหน้าเว็บ (ตรวจก่อนส่ง) — ค่าเสีย/ไม่มีแถว = ค่าเริ่มต้น (ไม่พัง)
 */
import { isYmd, ymdAddDays, ymdDiffDays } from './dashboard';
import { SettingKey } from './settings';

export const DeliveryMethod = {
  /** จัดส่งทางไปรษณีย์ — ค่าเริ่มต้นของทุกรายการ (รายการ/ออเดอร์ก่อน `0072` = ค่านี้) */
  SHIPPING: 'SHIPPING',
  /** เข้ามารับเอง — ไม่ต้องมีที่อยู่จัดส่ง · สถานที่/ช่วงเวลา/หมายเหตุไม่บังคับ */
  PICKUP: 'PICKUP',
} as const;
export type DeliveryMethod = (typeof DeliveryMethod)[keyof typeof DeliveryMethod];
export const DELIVERY_METHODS = Object.values(DeliveryMethod) as readonly DeliveryMethod[];
export const DELIVERY_METHOD_DEFAULT: DeliveryMethod = DeliveryMethod.SHIPPING;

export function isDeliveryMethod(value: unknown): value is DeliveryMethod {
  return typeof value === 'string' && (DELIVERY_METHODS as readonly string[]).includes(value);
}

export const PICKUP_LOCATIONS_MAX = 20;
export const PICKUP_LOCATION_NAME_MAX_LENGTH = 200;
export const PICKUP_LOCATION_DETAIL_MAX_LENGTH = 500;
/** id ของสถานที่ (สุ่มตอนเพิ่ม · `a-z0-9` 6–32 ตัว) — รายการ/ออเดอร์เก็บ id + snapshot ชื่อ/รายละเอียด */
export const PICKUP_LOCATION_ID_PATTERN = /^[a-z0-9]{6,32}$/;
export const PICKUP_TIME_SLOTS_MAX = 30;
export const PICKUP_TIME_SLOT_MAX_LENGTH = 50;
/** หมายเหตุของผู้บริจาค/เจ้าหน้าที่ต่อรายการ */
export const PICKUP_NOTE_MAX_LENGTH = 500;
/** ข้อความแจ้งผู้บริจาค (ประกาศในฟอร์ม/หน้า view · ว่าง = ไม่แสดง) */
export const PICKUP_NOTICE_MAX_LENGTH = 1000;

/** คีย์ตั้งค่าทั้งหมดของหน้า "การรับของที่ระลึก" (หมวด `order` — ไม่ตกไปฟอร์มทั่วไปของ ตั้งค่า → ออเดอร์) */
export const PICKUP_SETTING_KEYS: readonly string[] = [
  SettingKey.ORDER_PICKUP_ENABLED,
  SettingKey.ORDER_PICKUP_TIME_SLOT_ENABLED,
  SettingKey.ORDER_PICKUP_NOTICE,
  SettingKey.ORDER_PICKUP_LOCATIONS,
  SettingKey.ORDER_PICKUP_TIME_SLOTS,
  // `0073` · SV-ADR-196 — วันที่เข้ามารับ (`T-294`) · วันปิดรับ/วันหยุด/จำกัดล่วงหน้า (`T-295` `T-296`)
  SettingKey.ORDER_PICKUP_DATE_ENABLED,
  SettingKey.ORDER_PICKUP_CLOSED_WEEKDAYS,
  SettingKey.ORDER_PICKUP_HOLIDAYS,
  SettingKey.ORDER_PICKUP_MAX_DAYS_AHEAD_ENABLED,
  SettingKey.ORDER_PICKUP_MAX_DAYS_AHEAD,
];

/** 1 สถานที่ในค่าตั้งค่า `order.pickupLocations` (JSON array เรียงตามที่ตั้ง) */
export interface PickupLocation {
  id: string;
  name: string;
  /** รายละเอียด/ที่อยู่/วิธีเดินทาง (หลายบรรทัด) · `null` = ไม่มี */
  detail: string | null;
  /** ปิด = ไม่ขึ้นในตัวเลือก (รายการเดิมยังแสดงชื่อเดิม — snapshot) */
  isActive: boolean;
  /** เลือกให้อัตโนมัติในฟอร์ม (มีได้ ≤ 1 ที่ และต้องเปิดใช้) */
  isDefault: boolean;
}

/** ตัวเลือกสถานที่ของฟอร์ม (เปิดใช้เท่านั้น) */
export type PickupLocationOption = Pick<PickupLocation, 'id' | 'name' | 'detail'>;

/**
 * ค่าที่ฟอร์ม CMS (`GET /delivery/pickup-options` — ทุกคนที่ login) และหน้า LINE OA (`GET …/donate/options` field `pickup`) ใช้ (ค่าเดียวกันทั้ง 2 ฝั่ง)
 * `enabled` = ให้**ผู้บริจาคในหน้า LINE OA** เลือก "เข้ามารับเอง" (`false` = LINE OA ไม่เห็นตัวเลือก + API ช่องทาง LINE OA ตอบ 422 `PICKUP_DISABLED`) ·
 * ฟอร์ม CMS เห็น/เลือก/แก้รับเองได้เสมอ ไม่ว่าค่านี้เป็นอะไร (`T-293` · SV-ADR-196)
 */
export interface PickupConfig {
  enabled: boolean;
  /** แสดงช่อง "ช่วงเวลาที่เข้ามารับ" (ปิด = ไม่ถาม · ค่าที่บันทึกไว้แล้วยังแสดง) */
  timeSlotEnabled: boolean;
  /** แสดงช่อง "วันที่เข้ามารับ" (`order.pickupDateEnabled` · ปิด = ไม่ถาม/ไม่สนใจค่าที่ส่ง · ค่าที่บันทึกไว้แล้วยังแสดง · `T-294`) */
  dateEnabled: boolean;
  /** ข้อความแจ้งผู้บริจาค · `null` = ไม่แสดงกล่องประกาศ */
  notice: string | null;
  /** สถานที่ที่เปิดใช้ ตามลำดับที่ตั้ง */
  locations: PickupLocationOption[];
  /** สถานที่ค่าเริ่มต้น (อยู่ใน `locations` เสมอ) · `null` = ไม่มี */
  defaultLocationId: string | null;
  /** ช่วงเวลาที่เลือกได้ ตามลำดับที่ตั้ง (`[]` = ไม่มีช่อง) */
  timeSlots: string[];
  /** วันปิดรับประจำสัปดาห์ (0=อา.…6=ส. · เรียง · ไม่ครบ 7) — ปิดทั้ง CMS และ LINE OA (`T-295`) */
  closedWeekdays: number[];
  /** วันหยุดพิเศษทั้งหมด (เรียงตามวันที่ · ช่วงวันได้) — ปิดทั้ง CMS และ LINE OA (`T-295`) */
  holidays: PickupHoliday[];
  /** LINE OA เลือกได้ไม่เกินวันนี้ + N วัน (รวมวันสุดท้าย) · `null` = ไม่จำกัด · CMS ไม่ล็อก (`T-296`) */
  maxDaysAhead: number | null;
}

/** ส่วน `pickup` ของ input — ทุกช่องไม่บังคับ · ไม่ส่ง/`null`/`''` = ไม่ระบุ */
export interface DeliveryPickupInput {
  /** id จาก `PickupConfig.locations` (เลือกใหม่ต้องเปิดใช้ · ค่าเดิมของรายการส่งซ้ำได้แม้ถูกปิด/ลบแล้ว) */
  locationId?: string | null;
  /** ต้องตรงกับ `PickupConfig.timeSlots` (หรือค่าเดิมของรายการ) · ปิดช่องช่วงเวลา = ไม่สนใจค่าที่ส่ง (คงค่าเดิม) */
  timeSlot?: string | null;
  /** ≤ `PICKUP_NOTE_MAX_LENGTH` (หลัง trim) */
  note?: string | null;
  /**
   * วันที่เข้ามารับ `YYYY-MM-DD` (วันไทย · `T-294`) — ไม่บังคับ · กติกา = `pickupDateProblem` (422 `{ field: 'delivery.pickup.date', reason: PickupDateProblem }`) ·
   * ค่าเดิมของรายการส่งซ้ำได้เสมอ · ปิดช่องวันที่ (`dateEnabled = false`) = ไม่สนใจค่าที่ส่ง (คงค่าเดิม)
   */
  date?: string | null;
}

/**
 * body `delivery` ของ `POST/PATCH /donations` และการแจ้งจากหน้า LINE OA — ไม่ส่ง = จัดส่ง (สร้าง) / คงเดิม (แก้ไข) ·
 * `SHIPPING` = ล้างข้อมูลรับเอง · `PICKUP` = ไม่ต้องมีที่อยู่ (ผู้รับ = ชื่อ/เบอร์ผู้มารับ) ·
 * ช่องทาง LINE OA + ปิดรับเอง (`enabled = false`) แล้วเลือกใหม่ = 422 `{ field: 'delivery.method', reason: 'PICKUP_DISABLED' }` · ช่องทาง CMS ไม่ตรวจข้อนี้ (SV-ADR-196)
 */
export interface DeliveryInput {
  method: DeliveryMethod;
  pickup?: DeliveryPickupInput;
}

/** snapshot ข้อมูลรับเองของรายการ/ออเดอร์ (ชื่อ/รายละเอียดสถานที่ ณ ตอนเลือก) */
export interface PickupView {
  locationId: string | null;
  locationName: string | null;
  locationDetail: string | null;
  timeSlot: string | null;
  /** วันที่เข้ามารับ `YYYY-MM-DD` (วันไทย) · `null` = ไม่ระบุ (รายการก่อน `0073` = `null` เสมอ) */
  date: string | null;
  note: string | null;
}

/** วิธีรับของ (view) — `pickup` มีค่าเฉพาะ `PICKUP` */
export interface DeliveryView {
  method: DeliveryMethod;
  pickup: PickupView | null;
}

/** `details.reason` ของ 422 ช่อง `delivery.*` */
export const DeliveryProblem = {
  PICKUP_DISABLED: 'PICKUP_DISABLED',
  LOCATION_UNAVAILABLE: 'LOCATION_UNAVAILABLE',
  TIME_SLOT_UNAVAILABLE: 'TIME_SLOT_UNAVAILABLE',
  TOO_LONG: 'TOO_LONG',
} as const;
export type DeliveryProblem = (typeof DeliveryProblem)[keyof typeof DeliveryProblem];

/** `details.reason` ของ 422 ตอนบันทึกตั้งค่าสถานที่/ช่วงเวลา (`field` = คีย์ · `index` = แถว) */
export const PickupSettingProblem = {
  NOT_ARRAY: 'NOT_ARRAY',
  TOO_MANY: 'TOO_MANY',
  REQUIRED: 'REQUIRED',
  TOO_LONG: 'TOO_LONG',
  DUPLICATE: 'DUPLICATE',
  INVALID_CHARACTERS: 'INVALID_CHARACTERS',
  /** วันหยุด: `date`/`endDate` ไม่ใช่ `YYYY-MM-DD` ที่มีจริง (`T-295`) */
  INVALID_DATE: 'INVALID_DATE',
  /** วันหยุด: `endDate` ก่อน `date` */
  INVALID_RANGE: 'INVALID_RANGE',
  /** วันหยุด: ช่วงวันซ้อนกับแถวอื่น (`index` = แถวที่เริ่มทีหลัง) — ไม่รวมให้เอง (ชื่อจะหาย) */
  OVERLAP: 'OVERLAP',
  /** วันปิดประจำสัปดาห์: ไม่ใช่จำนวนเต็ม 0–6 */
  INVALID_WEEKDAY: 'INVALID_WEEKDAY',
  /** วันปิดประจำสัปดาห์ครบ 7 วัน (ปฏิทินจะว่างทั้งหมด — ปิดรับเองใช้สวิตช์แทน) */
  ALL_CLOSED: 'ALL_CLOSED',
} as const;
export type PickupSettingProblem = (typeof PickupSettingProblem)[keyof typeof PickupSettingProblem];

// eslint-disable-next-line no-control-regex
const CONTROL_SINGLE_LINE = /[\u0000-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_MULTI_LINE = /[\u0000-\u0009\u000B-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_ALL = /[\u0000-\u001F\u007F]/g;

function cleanText(value: unknown, multiline: boolean): string {
  if (typeof value !== 'string') return '';
  return (multiline ? value.replace(/\r\n?/g, '\n') : value).trim();
}

function charCount(value: string): number {
  return Array.from(value).length;
}

/** id สุ่ม 12 ตัว (`a-z0-9`) สำหรับสถานที่ที่เพิ่มใหม่ — API เติมให้แถวที่ไม่มี id/ id ผิดรูป/ id ซ้ำ */
export function newPickupLocationId(random: () => number = Math.random): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 12; i += 1) id += chars[Math.floor(random() * chars.length) % chars.length];
  return id;
}

/**
 * อ่านค่า `order.pickupLocations` แบบผ่อนปรน (ค่าที่เก็บไว้/แก้ตรง DB) — ข้ามแถวเสีย · ตัดที่ `PICKUP_LOCATIONS_MAX` · id ซ้ำ = ข้ามแถวหลัง ·
 * ค่าเริ่มต้น ≤ 1 ที่ (ที่แรกที่เปิดใช้และติ๊ก) · ไม่ใช่ array = `[]`
 */
export function readPickupLocations(raw: unknown): PickupLocation[] {
  if (!Array.isArray(raw)) return [];
  const out: PickupLocation[] = [];
  const ids = new Set<string>();
  let hasDefault = false;
  for (const entry of raw) {
    if (out.length >= PICKUP_LOCATIONS_MAX) break;
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    const name = cleanText(row.name, false);
    if (!PICKUP_LOCATION_ID_PATTERN.test(id) || ids.has(id) || !name || charCount(name) > PICKUP_LOCATION_NAME_MAX_LENGTH) continue;
    const detail = cleanText(row.detail, true);
    const isActive = row.isActive !== false;
    const isDefault = isActive && row.isDefault === true && !hasDefault;
    if (isDefault) hasDefault = true;
    ids.add(id);
    out.push({ id, name, detail: detail && charCount(detail) <= PICKUP_LOCATION_DETAIL_MAX_LENGTH ? detail : null, isActive, isDefault });
  }
  return out;
}

export type PickupSettingResult<T> = { ok: true; value: T } | { ok: false; reason: PickupSettingProblem; index?: number; field?: string };

/**
 * ตรวจค่า `order.pickupLocations` ตอนบันทึก (เข้มงวด) — ชื่อบังคับ ≤ `PICKUP_LOCATION_NAME_MAX_LENGTH` ไม่ซ้ำ (ไม่สนตัวพิมพ์) · รายละเอียด ≤ `PICKUP_LOCATION_DETAIL_MAX_LENGTH` ·
 * ≤ `PICKUP_LOCATIONS_MAX` แถว · id ว่าง/ผิดรูป/ซ้ำ = สุ่มใหม่ (`newId`) · ค่าเริ่มต้น: เก็บเฉพาะแถวแรกที่เปิดใช้และติ๊ก (ปิดใช้ = ไม่เป็นค่าเริ่มต้น)
 */
export function validatePickupLocations(raw: unknown, newId: () => string = () => newPickupLocationId()): PickupSettingResult<PickupLocation[]> {
  if (!Array.isArray(raw)) return { ok: false, reason: PickupSettingProblem.NOT_ARRAY };
  if (raw.length > PICKUP_LOCATIONS_MAX) return { ok: false, reason: PickupSettingProblem.TOO_MANY };
  const out: PickupLocation[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  let hasDefault = false;
  for (const [index, entry] of raw.entries()) {
    const row = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const name = cleanText(row.name, false);
    if (!name) return { ok: false, reason: PickupSettingProblem.REQUIRED, index, field: 'name' };
    if (CONTROL_SINGLE_LINE.test(name)) return { ok: false, reason: PickupSettingProblem.INVALID_CHARACTERS, index, field: 'name' };
    if (charCount(name) > PICKUP_LOCATION_NAME_MAX_LENGTH) return { ok: false, reason: PickupSettingProblem.TOO_LONG, index, field: 'name' };
    const key = name.toLocaleLowerCase();
    if (names.has(key)) return { ok: false, reason: PickupSettingProblem.DUPLICATE, index, field: 'name' };
    names.add(key);
    const detail = cleanText(row.detail, true);
    if (CONTROL_MULTI_LINE.test(detail)) return { ok: false, reason: PickupSettingProblem.INVALID_CHARACTERS, index, field: 'detail' };
    if (charCount(detail) > PICKUP_LOCATION_DETAIL_MAX_LENGTH) return { ok: false, reason: PickupSettingProblem.TOO_LONG, index, field: 'detail' };
    let id = typeof row.id === 'string' ? row.id : '';
    while (!PICKUP_LOCATION_ID_PATTERN.test(id) || ids.has(id)) id = newId();
    ids.add(id);
    const isActive = row.isActive !== false;
    const isDefault = isActive && row.isDefault === true && !hasDefault;
    if (isDefault) hasDefault = true;
    out.push({ id, name, detail: detail || null, isActive, isDefault });
  }
  return { ok: true, value: out };
}

/** อ่านค่า `order.pickupTimeSlots` แบบผ่อนปรน — ข้อความที่ไม่ว่าง ≤ `PICKUP_TIME_SLOT_MAX_LENGTH` ไม่ซ้ำ ≤ `PICKUP_TIME_SLOTS_MAX` · ไม่ใช่ array = `[]` */
export function readPickupTimeSlots(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    if (out.length >= PICKUP_TIME_SLOTS_MAX) break;
    const value = cleanText(entry, false);
    if (!value || charCount(value) > PICKUP_TIME_SLOT_MAX_LENGTH || CONTROL_SINGLE_LINE.test(value) || out.includes(value)) continue;
    out.push(value);
  }
  return out;
}

/** ตรวจค่า `order.pickupTimeSlots` ตอนบันทึก — แถวว่าง/ยาวเกิน/ซ้ำ = 422 พร้อม `index` · ≤ `PICKUP_TIME_SLOTS_MAX` */
export function validatePickupTimeSlots(raw: unknown): PickupSettingResult<string[]> {
  if (!Array.isArray(raw)) return { ok: false, reason: PickupSettingProblem.NOT_ARRAY };
  if (raw.length > PICKUP_TIME_SLOTS_MAX) return { ok: false, reason: PickupSettingProblem.TOO_MANY };
  const out: string[] = [];
  for (const [index, entry] of raw.entries()) {
    const value = cleanText(entry, false);
    if (!value) return { ok: false, reason: PickupSettingProblem.REQUIRED, index };
    if (CONTROL_SINGLE_LINE.test(value)) return { ok: false, reason: PickupSettingProblem.INVALID_CHARACTERS, index };
    if (charCount(value) > PICKUP_TIME_SLOT_MAX_LENGTH) return { ok: false, reason: PickupSettingProblem.TOO_LONG, index };
    if (out.includes(value)) return { ok: false, reason: PickupSettingProblem.DUPLICATE, index };
    out.push(value);
  }
  return { ok: true, value: out };
}

/** ค่าเริ่มต้นเมื่อไม่มีแถวตั้งค่า (ยังไม่รัน `0072`) / ค่าเสีย */
export const PICKUP_ENABLED_DEFAULT = true;
export const PICKUP_TIME_SLOT_ENABLED_DEFAULT = true;
/** ค่าเริ่มต้นของช่องวันที่เมื่อไม่มีแถว (ยังไม่รัน `0073`) / ค่าเสีย */
export const PICKUP_DATE_ENABLED_DEFAULT = true;
export const PICKUP_MAX_DAYS_AHEAD_ENABLED_DEFAULT = false;

function readBool(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === 'boolean') return raw;
  if (raw === 'true' || raw === 1 || raw === '1') return true;
  if (raw === 'false' || raw === 0 || raw === '0') return false;
  return fallback;
}

/** ค่าดิบจากตาราง settings (ตามคีย์) → `PickupConfig` ที่ฟอร์มใช้ (สถานที่เปิดใช้เท่านั้น) — API/เว็บใช้ตัวเดียวกัน */
export function pickupConfigOf(raw: {
  enabled?: unknown;
  timeSlotEnabled?: unknown;
  dateEnabled?: unknown;
  notice?: unknown;
  locations?: unknown;
  timeSlots?: unknown;
  closedWeekdays?: unknown;
  holidays?: unknown;
  maxDaysAheadEnabled?: unknown;
  maxDaysAhead?: unknown;
}): PickupConfig {
  const locations = readPickupLocations(raw.locations).filter((location) => location.isActive);
  const notice = cleanText(raw.notice, true);
  return {
    enabled: readBool(raw.enabled, PICKUP_ENABLED_DEFAULT),
    timeSlotEnabled: readBool(raw.timeSlotEnabled, PICKUP_TIME_SLOT_ENABLED_DEFAULT),
    dateEnabled: readBool(raw.dateEnabled, PICKUP_DATE_ENABLED_DEFAULT),
    notice: notice ? notice : null,
    locations: locations.map(({ id, name, detail }) => ({ id, name, detail })),
    defaultLocationId: locations.find((location) => location.isDefault)?.id ?? null,
    timeSlots: readPickupTimeSlots(raw.timeSlots),
    closedWeekdays: readPickupClosedWeekdays(raw.closedWeekdays),
    holidays: readPickupHolidays(raw.holidays),
    maxDaysAhead: readBool(raw.maxDaysAheadEnabled, PICKUP_MAX_DAYS_AHEAD_ENABLED_DEFAULT) ? readPickupMaxDaysAhead(raw.maxDaysAhead) : null,
  };
}

/** ค่าเริ่มต้นของสถานที่ในฟอร์มใหม่ — ค่าเริ่มต้นที่ตั้งไว้ · ไม่มีแต่มีที่เดียว = ที่นั้น · อื่น ๆ = ไม่เลือก */
export function initialPickupLocationId(config: Pick<PickupConfig, 'locations' | 'defaultLocationId'>): string | null {
  if (config.defaultLocationId) return config.defaultLocationId;
  return config.locations.length === 1 ? config.locations[0].id : null;
}

// ── วันที่เข้ามารับ (`T-294` · SV-ADR-196) ─────────────────────────────────────────────────────

/** ช่องทางที่บันทึก — กติกาวันที่ต่างกัน (LINE OA ห้ามวันที่ผ่านมาแล้ว · CMS ไม่ล็อก) และ `PICKUP_DISABLED` ตรวจเฉพาะ LINE OA */
export const PickupChannel = {
  CMS: 'cms',
  LIFF: 'liff',
} as const;
export type PickupChannel = (typeof PickupChannel)[keyof typeof PickupChannel];

/** `details.reason` ของ 422 `delivery.pickup.date` */
export const PickupDateProblem = {
  /** ไม่ใช่ `YYYY-MM-DD` ที่เป็นวันจริง */
  INVALID: 'INVALID',
  /** ก่อนวันนี้ (เวลาไทย) — เฉพาะช่องทาง LINE OA */
  PAST: 'PAST',
  /** เกินวันนี้ + `maxDaysAhead` — เฉพาะช่องทาง LINE OA (`T-296`) */
  TOO_FAR: 'TOO_FAR',
  /** ตรงวันปิดรับประจำสัปดาห์ — ทั้ง 2 ช่องทาง (`T-295`) */
  CLOSED_WEEKDAY: 'CLOSED_WEEKDAY',
  /** อยู่ในวันหยุดพิเศษ — ทั้ง 2 ช่องทาง (`T-295`) */
  HOLIDAY: 'HOLIDAY',
} as const;
export type PickupDateProblem = (typeof PickupDateProblem)[keyof typeof PickupDateProblem];

/** ส่วนของ `PickupConfig` ที่กติกาวันที่ใช้ — กฎวันปิด/วันหยุด/จำกัดล่วงหน้าไม่ส่ง = ไม่มีกฎนั้น */
export type PickupDateRules = Pick<PickupConfig, 'dateEnabled'> & Partial<Pick<PickupConfig, 'closedWeekdays' | 'holidays' | 'maxDaysAhead'>>;

export interface PickupDateContext {
  /** วันนี้ตามเวลาไทย (`thaiTodayYmd()`) */
  today: string;
  channel: PickupChannel;
  /** ค่าเดิมของรายการ — ส่งซ้ำได้เสมอ (แม้วันนั้นผ่านไปแล้ว/ถูกปิดภายหลัง) */
  current?: string | null;
}

/** ค้นวันแรกที่เลือกได้ไม่เกินกี่วันนับจากวันนี้ (รวมวันนี้) */
export const PICKUP_DATE_SEARCH_DAYS = 366;

/**
 * ตรวจวันที่เข้ามารับ 1 ค่า (`YYYY-MM-DD` ที่ไม่ว่าง) — `null` = เลือกได้ · ใช้ทั้ง API (ตอนบันทึก) และปฏิทิน (วันที่กดไม่ได้ + เหตุผล) ·
 * ลำดับ: รูปแบบ → ค่าเดิมของรายการ (ผ่านเสมอ) → LINE OA: ห้ามก่อนวันนี้ (`PAST`) · ห้ามเกินวันนี้ + `maxDaysAhead` (`TOO_FAR`) (CMS ไม่ล็อกทั้งคู่) →
 * ทั้ง 2 ช่องทาง: วันปิดประจำสัปดาห์ (`CLOSED_WEEKDAY`) → วันหยุดพิเศษ (`HOLIDAY`) ·
 * ไม่ดู `dateEnabled` (ปิดช่อง = ผู้เรียกไม่สนใจค่าที่ส่งตั้งแต่แรก)
 */
export function pickupDateProblem(ymd: string, config: PickupDateRules, context: PickupDateContext): PickupDateProblem | null {
  if (!isYmd(ymd)) return PickupDateProblem.INVALID;
  if (context.current && ymd === context.current) return null;
  if (context.channel === PickupChannel.LIFF) {
    if (ymd < context.today) return PickupDateProblem.PAST;
    const last = pickupLastSelectableDate(config, context.today, context.channel);
    if (last && ymd > last) return PickupDateProblem.TOO_FAR;
  }
  if (config.closedWeekdays?.includes(ymdWeekday(ymd))) return PickupDateProblem.CLOSED_WEEKDAY;
  if (pickupHolidayOn(ymd, config.holidays)) return PickupDateProblem.HOLIDAY;
  return null;
}

/** วันสุดท้ายที่เลือกได้ (รวม) — เฉพาะ LINE OA ที่เปิดจำกัดล่วงหน้า: วันนี้ + `maxDaysAhead` (วันที่ 5 ตั้ง 7 → วันที่ 12) · อื่น ๆ = `null` (ไม่จำกัด) */
export function pickupLastSelectableDate(config: PickupDateRules, today: string, channel: PickupChannel): string | null {
  if (channel !== PickupChannel.LIFF || !config.maxDaysAhead || !isYmd(today)) return null;
  return ymdAddDays(today, config.maxDaysAhead);
}

/**
 * ค่าเริ่มต้นของวันที่ในฟอร์มใหม่ / ตอนสลับเป็นรับเอง — วันนี้ ถ้าวันนี้เลือกไม่ได้ = วันแรกที่เลือกได้ภายใน `PICKUP_DATE_SEARCH_DAYS` วัน ·
 * ไม่มีวันไหนเลือกได้ / ปิดช่องวันที่ = `null` (ไม่เติม)
 */
export function initialPickupDate(config: PickupDateRules, today: string, channel: PickupChannel): string | null {
  if (!config.dateEnabled || !isYmd(today)) return null;
  for (let offset = 0; offset < PICKUP_DATE_SEARCH_DAYS; offset += 1) {
    const ymd = ymdAddDays(today, offset);
    const problem = pickupDateProblem(ymd, config, { today, channel });
    if (problem === null) return ymd;
    if (problem === PickupDateProblem.TOO_FAR) return null;
  }
  return null;
}

// ── วันปิดรับ (`T-295`) + จำกัดวันล่วงหน้า (`T-296`) · SV-ADR-196 ─────────────────────────────────

/** วันหยุดพิเศษไม่เกิน 200 แถว · ชื่อไม่เกิน 100 ตัวอักษร */
export const PICKUP_HOLIDAYS_MAX = 200;
export const PICKUP_HOLIDAY_NAME_MAX_LENGTH = 100;
/** จำกัดวันล่วงหน้า 1–365 (เท่า `SETTING_NUMBER_BOUNDS[order.pickupMaxDaysAhead]`) · ค่าเริ่มต้น 7 (`0073`) */
export const PICKUP_MAX_DAYS_AHEAD_MIN = 1;
export const PICKUP_MAX_DAYS_AHEAD_MAX = 365;
export const PICKUP_MAX_DAYS_AHEAD_DEFAULT = 7;
/** ลำดับแสดงวันในหน้าตั้งค่า (จันทร์ → อาทิตย์) */
export const PICKUP_WEEKDAY_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

/** 1 แถวของ `order.pickupHolidays` */
export interface PickupHoliday {
  /** วันแรก `YYYY-MM-DD` */
  date: string;
  /** วันสุดท้าย (รวม · หลัง `date`) · `null` = วันเดียว */
  endDate: string | null;
  /** ชื่อวันหยุด (ปฏิทินแสดงเป็นเหตุผล) · `null` = "วันหยุด" */
  name: string | null;
}

/** วันในสัปดาห์ของ `YYYY-MM-DD` — 0=อาทิตย์ … 6=เสาร์ (ไม่ผ่านเขตเวลาของเครื่อง) */
export function ymdWeekday(ymd: string): number {
  // 1970-01-04 = วันอาทิตย์
  return (((ymdDiffDays('1970-01-04', ymd) % 7) + 7) % 7);
}

/** วันหยุดแถวแรกที่ครอบ `ymd` (รวมวันแรก/วันสุดท้าย) · ไม่มี = `null` */
export function pickupHolidayOn(ymd: string, holidays: readonly PickupHoliday[] | undefined): PickupHoliday | null {
  return holidays?.find((holiday) => holiday.date <= ymd && ymd <= (holiday.endDate ?? holiday.date)) ?? null;
}

/** วันหยุดสิ้นสุดแล้ว (วันสุดท้ายก่อนวันนี้) — หน้าตั้งค่าแสดงจาง + ปุ่มลบ */
export function pickupHolidayPast(holiday: PickupHoliday, today: string): boolean {
  return (holiday.endDate ?? holiday.date) < today;
}

function isWeekday(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;
}

function compareHolidays(a: PickupHoliday, b: PickupHoliday): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const endA = a.endDate ?? a.date;
  const endB = b.endDate ?? b.date;
  return endA === endB ? 0 : endA < endB ? -1 : 1;
}

/** อ่าน `order.pickupClosedWeekdays` แบบผ่อนปรน — เก็บเฉพาะจำนวนเต็ม 0–6 ไม่ซ้ำ (เรียง) · ไม่ใช่ array / ครบ 7 วัน (ค่าเสีย) = `[]` (ไม่ปิดวันไหน) */
export function readPickupClosedWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const days = [...new Set(raw.filter(isWeekday))].sort((a, b) => a - b);
  return days.length >= 7 ? [] : days;
}

/** ตรวจ `order.pickupClosedWeekdays` ตอนบันทึก — จำนวนเต็ม 0–6 (`INVALID_WEEKDAY`) ไม่ซ้ำ (`DUPLICATE`) พร้อม `index` · ครบ 7 วัน = `ALL_CLOSED` · ผลเรียงแล้ว */
export function validatePickupClosedWeekdays(raw: unknown): PickupSettingResult<number[]> {
  if (!Array.isArray(raw)) return { ok: false, reason: PickupSettingProblem.NOT_ARRAY };
  const out: number[] = [];
  for (const [index, value] of raw.entries()) {
    if (!isWeekday(value)) return { ok: false, reason: PickupSettingProblem.INVALID_WEEKDAY, index };
    if (out.includes(value)) return { ok: false, reason: PickupSettingProblem.DUPLICATE, index };
    out.push(value);
  }
  if (out.length >= 7) return { ok: false, reason: PickupSettingProblem.ALL_CLOSED };
  return { ok: true, value: out.sort((a, b) => a - b) };
}

/**
 * อ่าน `order.pickupHolidays` แบบผ่อนปรน — ข้ามแถวเสีย (ไม่ใช่ object · `date` ไม่ใช่วันจริง · `endDate` ผิดรูป/ก่อน `date`) ·
 * `endDate` ว่าง/เท่า `date` = `null` · ชื่อ trim ตัดอักขระควบคุม ตัดที่ `PICKUP_HOLIDAY_NAME_MAX_LENGTH` · ไม่เกิน `PICKUP_HOLIDAYS_MAX` แถว · เรียงตามวันที่
 */
export function readPickupHolidays(raw: unknown): PickupHoliday[] {
  if (!Array.isArray(raw)) return [];
  const out: PickupHoliday[] = [];
  for (const item of raw) {
    if (out.length >= PICKUP_HOLIDAYS_MAX) break;
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const date = typeof row.date === 'string' ? row.date.trim() : '';
    if (!isYmd(date)) continue;
    const end = typeof row.endDate === 'string' ? row.endDate.trim() : '';
    if (end && (!isYmd(end) || end < date)) continue;
    const name = Array.from(cleanText(row.name, false).replace(CONTROL_ALL, ' ')).slice(0, PICKUP_HOLIDAY_NAME_MAX_LENGTH).join('').trim();
    out.push({ date, endDate: end && end !== date ? end : null, name: name || null });
  }
  return out.sort(compareHolidays);
}

/**
 * ตรวจ `order.pickupHolidays` ตอนบันทึก (เข้มงวด) — 422 พร้อม `index` (แถวในค่าที่ส่ง) + `field`:
 * `date` ว่าง = `REQUIRED` · ผิดรูป = `INVALID_DATE` · `endDate` ผิดรูป = `INVALID_DATE` · ก่อน `date` = `INVALID_RANGE` ·
 * ชื่อมีอักขระควบคุม = `INVALID_CHARACTERS` · ยาวเกิน = `TOO_LONG` · ช่วงเดียวกันซ้ำ = `DUPLICATE` · ช่วงซ้อน = `OVERLAP` (`field: 'date'` แถวที่เริ่มทีหลัง) ·
 * เกิน `PICKUP_HOLIDAYS_MAX` = `TOO_MANY` · ผล = เรียงตามวันที่ (`endDate` เท่า `date` → `null` · ชื่อว่าง → `null`)
 */
export function validatePickupHolidays(raw: unknown): PickupSettingResult<PickupHoliday[]> {
  if (!Array.isArray(raw)) return { ok: false, reason: PickupSettingProblem.NOT_ARRAY };
  if (raw.length > PICKUP_HOLIDAYS_MAX) return { ok: false, reason: PickupSettingProblem.TOO_MANY };
  const rows: { index: number; holiday: PickupHoliday }[] = [];
  for (const [index, item] of raw.entries()) {
    const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const date = typeof row.date === 'string' ? row.date.trim() : '';
    if (!date) return { ok: false, reason: PickupSettingProblem.REQUIRED, index, field: 'date' };
    if (!isYmd(date)) return { ok: false, reason: PickupSettingProblem.INVALID_DATE, index, field: 'date' };
    if (row.endDate !== undefined && row.endDate !== null && typeof row.endDate !== 'string') {
      return { ok: false, reason: PickupSettingProblem.INVALID_DATE, index, field: 'endDate' };
    }
    const end = typeof row.endDate === 'string' ? row.endDate.trim() : '';
    if (end && !isYmd(end)) return { ok: false, reason: PickupSettingProblem.INVALID_DATE, index, field: 'endDate' };
    if (end && end < date) return { ok: false, reason: PickupSettingProblem.INVALID_RANGE, index, field: 'endDate' };
    const name = cleanText(row.name, false);
    if (CONTROL_SINGLE_LINE.test(name)) return { ok: false, reason: PickupSettingProblem.INVALID_CHARACTERS, index, field: 'name' };
    if (charCount(name) > PICKUP_HOLIDAY_NAME_MAX_LENGTH) return { ok: false, reason: PickupSettingProblem.TOO_LONG, index, field: 'name' };
    rows.push({ index, holiday: { date, endDate: end && end !== date ? end : null, name: name || null } });
  }
  const sorted = [...rows].sort((a, b) => compareHolidays(a.holiday, b.holiday) || a.index - b.index);
  let lastEnd = '';
  for (const [at, { index, holiday }] of sorted.entries()) {
    if (at > 0) {
      if (compareHolidays(sorted[at - 1].holiday, holiday) === 0) return { ok: false, reason: PickupSettingProblem.DUPLICATE, index, field: 'date' };
      if (holiday.date <= lastEnd) return { ok: false, reason: PickupSettingProblem.OVERLAP, index, field: 'date' };
    }
    const end = holiday.endDate ?? holiday.date;
    if (end > lastEnd) lastEnd = end;
  }
  return { ok: true, value: sorted.map((row) => row.holiday) };
}

/** อ่าน `order.pickupMaxDaysAhead` — จำนวนเต็ม 1–365 (ตัวเลข/ข้อความตัวเลข) · อื่น ๆ (ค่าเสีย) = `null` (ไม่จำกัด) */
export function readPickupMaxDaysAhead(raw: unknown): number | null {
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,3}$/.test(raw.trim()) ? Number(raw) : Number.NaN;
  return Number.isInteger(value) && value >= PICKUP_MAX_DAYS_AHEAD_MIN && value <= PICKUP_MAX_DAYS_AHEAD_MAX ? value : null;
}

/** snapshot ว่าง (SHIPPING) */
export const NO_PICKUP: PickupView = { locationId: null, locationName: null, locationDetail: null, timeSlot: null, date: null, note: null };

/** แถว DB → view (`delivery_method` ที่ไม่รู้จัก/NULL = จัดส่ง) */
export function deliveryViewOf(row: {
  deliveryMethod?: string | null;
  pickupLocationId?: string | null;
  pickupLocationName?: string | null;
  pickupLocationDetail?: string | null;
  pickupTimeSlot?: string | null;
  pickupDate?: string | null;
  pickupNote?: string | null;
}): DeliveryView {
  if (row.deliveryMethod !== DeliveryMethod.PICKUP) return { method: DeliveryMethod.SHIPPING, pickup: null };
  return {
    method: DeliveryMethod.PICKUP,
    pickup: {
      locationId: row.pickupLocationId ?? null,
      locationName: row.pickupLocationName ?? null,
      locationDetail: row.pickupLocationDetail ?? null,
      timeSlot: row.pickupTimeSlot ?? null,
      date: row.pickupDate ?? null,
      note: row.pickupNote ?? null,
    },
  };
}

/** ตัวกรองวิธีรับของในหน้า list รายการบริจาค (`?delivery=`) — นับเฉพาะรายการที่มีของที่ระลึก (ไม่มีของ = ไม่มีอะไรต้องรับ) */
export const DeliveryFilter = DeliveryMethod;
export type DeliveryFilter = DeliveryMethod;
