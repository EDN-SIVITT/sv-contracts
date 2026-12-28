import { DONATION_OPEN_STATUSES, DonationStatus } from './donations';
import type { DeliveryMethod } from './delivery';
import { OrderStatus, canTransition, type OrderStatusConfirmProof } from './orders';

/**
 * เปลี่ยนสถานะหลายรายการพร้อมกันจากหน้า list (`T-269` รายการบริจาค · `T-270` ออเดอร์ · SV-ADR-182)
 * API ทำทีละใบผ่านเส้นทางเดิมของปุ่มเดี่ยว (transaction ของใบเอง · กติกาสถานะ/สต็อก/สิทธิ์เดิม) — ใบที่ไม่ผ่านถูกรายงานในผล ไม่ล้มทั้งชุด
 */

/** เพดานจำนวน id ต่อคำขอ — เกิน = 400 (ด่านกันขนาด body) */
export const BULK_STATUS_MAX_IDS = 100;
/** หน้าเว็บส่งทีละชุดเท่านี้เพื่อแสดงแถบความคืบหน้า (ไม่ใช่กติกาของ API) */
export const BULK_STATUS_CHUNK_SIZE = 20;

/** ผลต่อ 1 รายการ — `ok: false` มี `code` (ErrorCode) + `messageKey` (`error.<CODE>`) ให้หน้าเว็บแปล */
export interface BulkStatusItemResult<S extends string> {
  id: string;
  /** เลขที่ (`donationNo` / `orderNo`) · `null` = ไม่พบ/ถูกลบ */
  refNo: string | null;
  ok: boolean;
  /** สถานะก่อนเปลี่ยน (`null` = ไม่พบ) */
  from: S | null;
  /** สำเร็จ = สถานะใหม่ · ไม่สำเร็จ = `null` */
  to: S | null;
  code: string | null;
  messageKey: string | null;
  /** รายละเอียดของ error เดิม (เช่น `{ from, to }`) — ใช้แสดงเหตุผลให้ตรงขึ้น */
  details: Record<string, unknown> | null;
}

export interface BulkStatusResult<S extends string> {
  status: S;
  succeeded: number;
  failed: number;
  /** เรียงตาม `ids` ที่ส่งมา (ตัดซ้ำแล้ว) */
  results: BulkStatusItemResult<S>[];
}

// ── รายการบริจาค ──────────────────────────────────────────────────────────────────────────────

/**
 * สถานะปลายทางที่เปลี่ยนพร้อมกันได้ — เฉพาะการเปลี่ยนสถานะล้วน (ไม่สร้าง/ยกเลิกออเดอร์):
 * CONFIRMED (จาก PENDING/ONSITE · "ยืนยัน") · REJECTED (จาก PENDING/ONSITE · "ปฏิเสธ" เหตุผลบังคับ) — ONSITE ข้อมูลไม่ครบ = ใบนั้นล้ม `DONATION_ONSITE_INCOMPLETE` · PENDING (จาก CONFIRMED · "ยกเลิกการยืนยัน" · donations FULL · เหตุผลบังคับ)
 * ORDERED/ยกเลิกออเดอร์ = ต้องเลือกผู้รับ/ของต่อรายการ → ทำทีละรายการเหมือนเดิม
 */
export const DONATION_BULK_STATUSES = [DonationStatus.CONFIRMED, DonationStatus.REJECTED, DonationStatus.PENDING] as const;
export type DonationBulkStatus = (typeof DONATION_BULK_STATUSES)[number];

/** สถานะต้นทางที่ไปสถานะปลายทางแบบ bulk ได้ */
export const DONATION_BULK_FROM: Readonly<Record<DonationBulkStatus, readonly DonationStatus[]>> = {
  [DonationStatus.CONFIRMED]: DONATION_OPEN_STATUSES,
  [DonationStatus.REJECTED]: DONATION_OPEN_STATUSES,
  [DonationStatus.PENDING]: [DonationStatus.CONFIRMED],
};

/** ปลายทางที่ต้องมีเหตุผล (trim ไม่ว่าง ≤ `DONATION_REJECT_REASON_MAX_LENGTH`) */
export const DONATION_BULK_REASON_REQUIRED: readonly DonationBulkStatus[] = [DonationStatus.REJECTED, DonationStatus.PENDING];

/** `donationBulkApplicable('PENDING', 'CONFIRMED')` → `true` — หน้าเว็บใช้นับ "ใช้ได้กับ N รายการ" · API ตรวจซ้ำใต้ล็อก */
export function donationBulkApplicable(from: DonationStatus, to: DonationBulkStatus): boolean {
  return DONATION_BULK_FROM[to].includes(from);
}

/** body ของ `POST /donations/bulk-status` */
export interface DonationBulkStatusInput {
  ids: string[];
  status: DonationBulkStatus;
  reason?: string;
}

export type DonationBulkStatusResult = BulkStatusResult<DonationStatus>;

// ── ออเดอร์ ────────────────────────────────────────────────────────────────────────────────────

/** ปลายทางที่ต้องมีเหตุผล — เท่ากับปุ่มเดี่ยว (ยกเลิก) */
export const ORDER_BULK_REASON_REQUIRED: readonly OrderStatus[] = [OrderStatus.CANCELLED];

/**
 * `orderBulkApplicable('DRAFT', 'CONFIRMED', 'SHIPPING')` → `true` — กติกาเดียวกับปุ่มเดี่ยว `canTransition` ต่อวิธีรับของ**แต่ละใบ** (SV-ADR-197) ·
 * ไปสถานะเดิม/ออกจากเสร็จสิ้น/ปลายทางนอกสายของวิธีนั้น (จัดส่ง → รอเข้ามารับ · รับเอง → เตรียมจัดส่ง/จัดส่งแล้ว) = ไม่ได้ · API ตรวจซ้ำต่อใบ (ใบที่ไม่ผ่านอยู่ใน `results`)
 */
export function orderBulkApplicable(from: OrderStatus, to: OrderStatus, method: DeliveryMethod): boolean {
  return canTransition(from, to, method);
}

/**
 * body ของ `POST /orders/bulk-status` — ขนส่ง/เลขพัสดุต่างกันทุกใบ จึงไม่รับในแบบหลายใบ (แก้ทีละใบได้เหมือนเดิม) ·
 * มีใบ `COMPLETED` ที่จะเปลี่ยน (สถานะตอนอ่านก่อนเริ่ม · SV-ADR-226) = ต้องแนบรหัสยืนยัน (`OrderStatusConfirmProof` · 1 รหัสครอบทั้งชุด) —
 * ไม่แนบ/ไม่ตรง = ปฏิเสธทั้งคำขอก่อนเปลี่ยนใบไหน (409 `ORDER_COMPLETED_CONFIRM_REQUIRED` `{ completedIds }` · 422 `VALIDATION_FAILED` `{ field: 'confirmationCode' }`) ·
 * ใบที่กลายเป็น `COMPLETED` หลังอ่านโดยไม่แนบรหัส = ใบนั้นไม่สำเร็จ (409 ใน `results`) ใบอื่นทำต่อ · หน้าเว็บส่งใบ `COMPLETED` เป็นคำขอแยก (ไม่แบ่งชุด)
 */
export interface OrderBulkStatusInput extends OrderStatusConfirmProof {
  ids: string[];
  status: OrderStatus;
  reason?: string;
}

export type OrderBulkStatusResult = BulkStatusResult<OrderStatus>;
