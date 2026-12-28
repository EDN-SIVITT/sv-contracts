import type { PickupLocationOption, DeliveryMethod } from './delivery';
import { DonationStatus, type DonationItemInput, type DonationStatusColors } from './donations';

/**
 * ช่องทาง `/mobile` ของเจ้าหน้าที่หน้างาน (`SV-CR-042` · SV-ADR-230…232 · `T-369` API `/mobile/*` · `T-371` เว็บ `/mobile/**`)
 * บัญชีเดียวกับ CMS แต่ session คนละชุด · สร้าง/แก้/ลบได้เฉพาะรายการบริจาคสถานะ "หน้างาน" (`ONSITE`) · สถานะอื่นดูอย่างเดียวตามที่ตั้งค่าเปิดไว้
 */

/** ช่องทางของ session (`refresh_tokens.channel`) — token ของช่องทางหนึ่งใช้กับอีกช่องทางไม่ได้ */
export const SessionChannel = {
  CMS: 'CMS',
  MOBILE: 'MOBILE',
} as const;
export type SessionChannel = (typeof SessionChannel)[keyof typeof SessionChannel];

/** ค่าเริ่มต้นของ `mobile.sessionHours` (7 วัน) — ใช้เมื่อแถวหาย/ค่าเสีย */
export const MOBILE_SESSION_HOURS_DEFAULT = 168;

/** ลำดับของสถานะที่เลือกได้ในตั้งค่า (= ลำดับแท็บ) */
export const MOBILE_STATUS_OPTIONS = Object.values(DonationStatus) as readonly DonationStatus[];
/** สถานะที่ `/mobile` เห็นเสมอ (ปิดไม่ได้ — เป็นงานของช่องทางนี้) */
export const MOBILE_REQUIRED_STATUS: DonationStatus = DonationStatus.ONSITE;

/** ค่าที่เก็บ → รายการสถานะ (เรียงตามแท็บ · ตัดค่าที่ไม่รู้จัก/ซ้ำ · มี `ONSITE` เสมอ) — ไม่มีแถว/ไม่ใช่ array = ทุกสถานะ */
export function readMobileVisibleStatuses(raw: unknown): DonationStatus[] {
  if (!Array.isArray(raw)) return [...MOBILE_STATUS_OPTIONS];
  return MOBILE_STATUS_OPTIONS.filter((status) => status === MOBILE_REQUIRED_STATUS || raw.includes(status));
}

/** ตรวจค่าที่ส่งมาบันทึก — ต้องเป็น array ของสถานะที่รู้จัก · คืนชุดที่จัดลำดับแล้ว หรือ `null` = รูปแบบผิด */
export function normalizeMobileVisibleStatuses(raw: unknown): DonationStatus[] | null {
  if (!Array.isArray(raw) || !raw.every((value) => (MOBILE_STATUS_OPTIONS as readonly unknown[]).includes(value))) return null;
  return readMobileVisibleStatuses(raw);
}

/** การเลือกกองทุนของฟอร์ม — `FIXED` = กองทุนเดี่ยว (ตั้งค่า → รูปแบบการรับบริจาค) ไม่ต้องเลือก · `SELECT` = เลือกกองทุน/แคมเปญก่อน */
export const MobileFundMode = {
  FIXED: 'FIXED',
  SELECT: 'SELECT',
} as const;
export type MobileFundMode = (typeof MobileFundMode)[keyof typeof MobileFundMode];

export interface MobileFundRef {
  id: string;
  name: string;
}

/** `GET /mobile/config` — ค่าที่หน้า `/mobile` ต้องใช้ทุกหน้า */
export interface MobileConfigView {
  /** สถานะที่เห็น (เรียงตามแท็บ · มี `ONSITE` เสมอ) */
  visibleStatuses: DonationStatus[];
  fundMode: MobileFundMode;
  /** กองทุน/แคมเปญหลักของโหมด `FIXED` (`SELECT` = `null`) */
  fixedFund: MobileFundRef | null;
  fixedCampaign: MobileFundRef | null;
  /** สถานที่รับที่เปิดใช้ + ค่าเริ่มต้นของ mobile (`null` = ไม่บันทึกสถานที่) */
  pickupLocations: PickupLocationOption[];
  defaultPickupLocationId: string | null;
  maxUploadSizeMb: number;
  /** สีต่อสถานะ (ตั้งค่า → รายการบริจาค · ค่าเดียวกับ CMS) */
  statusColors: DonationStatusColors;
  /** วันนี้ตามเวลาไทย `YYYY-MM-DD` — วันที่บริจาคของรายการใหม่ */
  today: string;
}

/** แคมเปญ/กองทุนที่เลือกได้ (`GET /mobile/funds` · เฉพาะที่เปิดใช้งานทั้งสาย) */
export interface MobileFundOption extends MobileFundRef {
  /** ชื่อโปรแกรมของกองทุน (เฉพาะเมื่อเปิดชั้นโปรแกรม) */
  programName: string | null;
  campaigns: MobileFundRef[];
}

/** 1 แถวของตัวเลือกของที่ระลึก (`GET /mobile/souvenirs?campaignId=`) — กฎเดียวกับฟอร์ม CMS (ไม่ดูสวิตช์จองออนไลน์ของแคมเปญ) */
export interface MobileSouvenirOption {
  id: string;
  code: string;
  name: string;
  unit: string | null;
  imageVersion: string | null;
  /** เกณฑ์ยอดบริจาคต่อหน่วยที่ใช้จริงในบริบทนี้ (`"1500.00"`) */
  donationThreshold: string;
  /** จองเพิ่มได้ตอนนี้ (≥ 0 · หักยอดจองทุกช่องทางแล้ว) */
  available: number;
}

/** ผู้บริจาคจากการค้นหา (`GET /mobile/donors?q=`) */
export interface MobileDonorOption {
  id: string;
  donorCode: string;
  fullName: string | null;
  phone: string | null;
}

/** ผู้บริจาคที่ส่งกลับต่อการค้นหา */
export const MOBILE_DONOR_SEARCH_LIMIT = 20;

/**
 * body ของ `POST /mobile/donations` และ `PATCH /mobile/donations/:id` (ส่งทั้งฟอร์ม) — สถานะ/ช่องทาง/วันที่บริจาค API ตั้งเอง ·
 * `items` ≥ 1 แถว · ยอด ≥ Σ (จำนวน × เกณฑ์) (422 `DONATION_SOUVENIR_OVER_AMOUNT`) · จองเกิน = 422 `SOUVENIR_RESERVATION_EXCEEDED`
 */
export interface MobileDonationInput {
  /** กันสร้างซ้ำเมื่อเน็ตหลุดแล้วกดบันทึกอีกครั้ง — ค่าเดิม = ได้รายการเดิม (เฉพาะตอนสร้าง) */
  requestId?: string;
  amount: string;
  items: DonationItemInput[];
  /** โหมด `FIXED` ไม่ต้องส่ง (API ใช้กองทุนหลัก) */
  fundId?: string | null;
  campaignId?: string | null;
  deliveryMethod: DeliveryMethod;
  /** รับเอง: id สถานที่ · `null`/ไม่ส่ง = ไม่บันทึกสถานที่ */
  pickupLocationId?: string | null;
  /** จัดส่ง: ที่อยู่แบบข้อความ (บังคับ → 422 `{ field: 'address', reason: 'REQUIRED' }`) */
  address?: string | null;
  slipNote?: string | null;
  /** `null` = ข้ามข้อมูลผู้บริจาค */
  donorId?: string | null;
  recipientPhone?: string | null;
}
