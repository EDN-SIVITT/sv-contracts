/**
 * วิธีรับของที่ระลึก — จัดส่งทางไปรษณีย์ (ค่าเริ่มต้น · แบบเดิม) / เข้ามารับเอง (`T-288`…`T-292` · SV-ADR-194 · `REQ-DNT-046…`)
 * schema: `sv-api/migrations/0072_delivery_pickup.sql` — `donations` + `orders` มี `delivery_method` (DEFAULT 'SHIPPING') + snapshot `pickup_*`
 * ตั้งค่า (หมวด `order` · หน้า ตั้งค่า → การรับของที่ระลึก `/settings/pickup`): เปิด/ปิดรับเอง · สถานที่ (ค่าเริ่มต้น/เปิดใช้) · ช่วงเวลา (+ เปิด/ปิดช่อง) · ข้อความแจ้งผู้บริจาค
 * parser ตัวเดียวกันทั้ง API (ตรวจตอนบันทึก + อ่านค่า) และหน้าเว็บ (ตรวจก่อนส่ง) — ค่าเสีย/ไม่มีแถว = ค่าเริ่มต้น (ไม่พัง)
 */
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
 * ค่าที่ฟอร์ม CMS (`GET /delivery/pickup-options` — ทุกคนที่ login) และหน้า LINE OA (`GET …/donate/options` field `pickup`) ใช้
 * `enabled = false` = ไม่มีตัวเลือก "เข้ามารับเอง" สำหรับรายการใหม่ (รายการที่เป็นรับเองอยู่แล้วยังแก้/แสดงได้)
 */
export interface PickupConfig {
  enabled: boolean;
  /** แสดงช่อง "ช่วงเวลาที่เข้ามารับ" (ปิด = ไม่ถาม · ค่าที่บันทึกไว้แล้วยังแสดง) */
  timeSlotEnabled: boolean;
  /** ข้อความแจ้งผู้บริจาค · `null` = ไม่แสดงกล่องประกาศ */
  notice: string | null;
  /** สถานที่ที่เปิดใช้ ตามลำดับที่ตั้ง */
  locations: PickupLocationOption[];
  /** สถานที่ค่าเริ่มต้น (อยู่ใน `locations` เสมอ) · `null` = ไม่มี */
  defaultLocationId: string | null;
  /** ช่วงเวลาที่เลือกได้ ตามลำดับที่ตั้ง (`[]` = ไม่มีช่อง) */
  timeSlots: string[];
}

/** ส่วน `pickup` ของ input — ทุกช่องไม่บังคับ · ไม่ส่ง/`null`/`''` = ไม่ระบุ */
export interface DeliveryPickupInput {
  /** id จาก `PickupConfig.locations` (เลือกใหม่ต้องเปิดใช้ · ค่าเดิมของรายการส่งซ้ำได้แม้ถูกปิด/ลบแล้ว) */
  locationId?: string | null;
  /** ต้องตรงกับ `PickupConfig.timeSlots` (หรือค่าเดิมของรายการ) · ปิดช่องช่วงเวลา = ไม่สนใจค่าที่ส่ง (คงค่าเดิม) */
  timeSlot?: string | null;
  /** ≤ `PICKUP_NOTE_MAX_LENGTH` (หลัง trim) */
  note?: string | null;
}

/**
 * body `delivery` ของ `POST/PATCH /donations` และการแจ้งจากหน้า LINE OA — ไม่ส่ง = จัดส่ง (สร้าง) / คงเดิม (แก้ไข) ·
 * `SHIPPING` = ล้างข้อมูลรับเอง · `PICKUP` = ไม่ต้องมีที่อยู่ (ผู้รับ = ชื่อ/เบอร์ผู้มารับ) · ปิดรับเองแล้วเลือกใหม่ = 422 `{ field: 'delivery.method', reason: 'PICKUP_DISABLED' }`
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
} as const;
export type PickupSettingProblem = (typeof PickupSettingProblem)[keyof typeof PickupSettingProblem];

// eslint-disable-next-line no-control-regex
const CONTROL_SINGLE_LINE = /[\u0000-\u001F\u007F]/;
// eslint-disable-next-line no-control-regex
const CONTROL_MULTI_LINE = /[\u0000-\u0009\u000B-\u001F\u007F]/;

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
  notice?: unknown;
  locations?: unknown;
  timeSlots?: unknown;
}): PickupConfig {
  const locations = readPickupLocations(raw.locations).filter((location) => location.isActive);
  const notice = cleanText(raw.notice, true);
  return {
    enabled: readBool(raw.enabled, PICKUP_ENABLED_DEFAULT),
    timeSlotEnabled: readBool(raw.timeSlotEnabled, PICKUP_TIME_SLOT_ENABLED_DEFAULT),
    notice: notice ? notice : null,
    locations: locations.map(({ id, name, detail }) => ({ id, name, detail })),
    defaultLocationId: locations.find((location) => location.isDefault)?.id ?? null,
    timeSlots: readPickupTimeSlots(raw.timeSlots),
  };
}

/** ค่าเริ่มต้นของสถานที่ในฟอร์มใหม่ — ค่าเริ่มต้นที่ตั้งไว้ · ไม่มีแต่มีที่เดียว = ที่นั้น · อื่น ๆ = ไม่เลือก */
export function initialPickupLocationId(config: Pick<PickupConfig, 'locations' | 'defaultLocationId'>): string | null {
  if (config.defaultLocationId) return config.defaultLocationId;
  return config.locations.length === 1 ? config.locations[0].id : null;
}

/** snapshot ว่าง (SHIPPING) */
export const NO_PICKUP: PickupView = { locationId: null, locationName: null, locationDetail: null, timeSlot: null, note: null };

/** แถว DB → view (`delivery_method` ที่ไม่รู้จัก/NULL = จัดส่ง) */
export function deliveryViewOf(row: {
  deliveryMethod?: string | null;
  pickupLocationId?: string | null;
  pickupLocationName?: string | null;
  pickupLocationDetail?: string | null;
  pickupTimeSlot?: string | null;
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
      note: row.pickupNote ?? null,
    },
  };
}

/** ตัวกรองวิธีรับของในหน้า list รายการบริจาค (`?delivery=`) — นับเฉพาะรายการที่มีของที่ระลึก (ไม่มีของ = ไม่มีอะไรต้องรับ) */
export const DeliveryFilter = DeliveryMethod;
export type DeliveryFilter = DeliveryMethod;
