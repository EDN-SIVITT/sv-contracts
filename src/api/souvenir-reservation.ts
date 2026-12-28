import { DonationStatus } from './donations';
import { ORDER_STOCK_HELD_STATUSES, OrderStatus } from './orders';
import { SouvenirReservationPoint } from './settings';
import type { SouvenirStatus } from './souvenirs';

/**
 * ยอดจองของที่ระลึก (`T-318`–`T-320` · SV-ADR-207 · FT-15 `REQ-SVN-022`) — จุดเริ่มนับ = `souvenir.reservationPoint` (`SouvenirReservationPoint` ใน `./settings.ts`)
 *
 * ต่อของ 1 ชิ้น (นับเฉพาะรายการบริจาค/ออเดอร์ที่ไม่ถูกลบ · ไม่นับปฏิเสธ/ยกเลิก):
 *   - ตัดสต็อกแล้ว `held` = ออเดอร์ `ORDER_STOCK_HELD_STATUSES` (ยืนยัน → เสร็จสิ้น) — อยู่ใน "คงเหลือ" ที่ลดไปแล้ว
 *   - ยังไม่ตัดสต็อก (`pipeline`) ตามโหมด: ออเดอร์รอยืนยัน (`DRAFT`) · รายการบริจาคยืนยันแล้ว/รอการยืนยันที่ยังไม่ออกออเดอร์
 *     (รายการที่ออกออเดอร์แล้วนับที่ออเดอร์ — ไม่นับซ้ำ · ออเดอร์ที่สร้างตรงไม่มีรายการบริจาคก็นับ)
 *   - ยอดจอง = held + pipeline · สต็อกรวม = คงเหลือ + held · **จองได้ = คงเหลือ − pipeline** (= สต็อกรวม − ยอดจอง · ติดลบ = จองเกิน)
 * หน้า LINE OA/picker ยังหักโควตาที่จัดสรรให้แคมเปญอื่นที่ยังไม่ถูกใช้ด้วย (สมการเต็มอยู่ฝั่ง API `souvenir-availability.ts`) · Pre-order (`RESERVED`) ใช้โควตาแคมเปญ
 */

/**
 * สถานะรายการบริจาคที่ถือยอดจองในโหมดนี้ (เฉพาะที่ยังไม่ออกออเดอร์ — `ORDERED` นับที่ออเดอร์) ·
 * `ONSITE` (หน้างาน) ถือยอดจอง**ทุกโหมด** — จุดประสงค์ของช่องทางนี้คือกันของให้ตรงกับหน้างานทันที (`SV-CR-042` · SV-ADR-231)
 */
export function reservationDonationStatuses(point: SouvenirReservationPoint): readonly DonationStatus[] {
  if (point === SouvenirReservationPoint.DONATION_CREATED) return [DonationStatus.ONSITE, DonationStatus.PENDING, DonationStatus.CONFIRMED];
  if (point === SouvenirReservationPoint.DONATION_CONFIRMED) return [DonationStatus.ONSITE, DonationStatus.CONFIRMED];
  return [DonationStatus.ONSITE];
}

/** ออเดอร์รอยืนยัน (`DRAFT`) ถือยอดจองในโหมดนี้ — ทุกโหมดยกเว้น `ORDER_CONFIRMED` */
export function reservationCountsDraftOrders(point: SouvenirReservationPoint): boolean {
  return point !== SouvenirReservationPoint.ORDER_CONFIRMED;
}

/** สถานะออเดอร์ที่ถือยอดจองในโหมดนี้ (ตัดสต็อกแล้วเสมอ + `DRAFT` ตามโหมด) */
export function orderHoldsReservation(point: SouvenirReservationPoint, status: OrderStatus): boolean {
  return ORDER_STOCK_HELD_STATUSES.includes(status) || (status === OrderStatus.DRAFT && reservationCountsDraftOrders(point));
}

/** ตัวเลขดิบของ 1 ของ (ทุกโหมดคำนวณจากชุดนี้) */
export interface SouvenirReservationCounts {
  /** คงเหลือ (`stock_on_hand`) */
  onHand: number;
  /** ออเดอร์ที่ตัดสต็อกแล้ว (ยืนยัน → เสร็จสิ้น) */
  heldQty: number;
  /** ออเดอร์รอยืนยัน (`DRAFT`) */
  draftQty: number;
  /** รายการบริจาคยืนยันแล้ว รอออกออเดอร์ */
  confirmedQty: number;
  /** รายการบริจาครอการยืนยัน */
  pendingQty: number;
  /** รายการบริจาคหน้างาน (`ONSITE`) — นับทุกโหมด */
  onsiteQty: number;
}

export interface SouvenirReservationTotals {
  /** สต็อกรวม = คงเหลือ + ตัดสต็อกแล้ว */
  stock: number;
  /** ยอดจอง = ตัดสต็อกแล้ว + ที่ยังไม่ตัดสต็อกตามโหมด */
  reserved: number;
  /** ยังไม่ตัดสต็อกตามโหมด */
  pipeline: number;
  /** จองได้ = คงเหลือ − pipeline (ติดลบ = จองเกิน) */
  reservable: number;
}

/** ยอดจอง/จองได้ของ 1 ของในโหมดนี้ (pure — API การ์ดภาพรวม + หน้าตั้งค่าใช้ตัวเดียวกัน) */
export function reservationTotals(counts: SouvenirReservationCounts, point: SouvenirReservationPoint): SouvenirReservationTotals {
  const statuses = reservationDonationStatuses(point);
  const pipeline =
    (reservationCountsDraftOrders(point) ? counts.draftQty : 0) +
    (statuses.includes(DonationStatus.CONFIRMED) ? counts.confirmedQty : 0) +
    (statuses.includes(DonationStatus.PENDING) ? counts.pendingQty : 0) +
    (statuses.includes(DonationStatus.ONSITE) ? counts.onsiteQty : 0);
  return {
    stock: counts.onHand + counts.heldQty,
    reserved: counts.heldQty + pipeline,
    pipeline,
    reservable: counts.onHand - pipeline,
  };
}

/**
 * สรุปยอดจองของ 1 ของในโหมดปัจจุบัน (`GET /souvenirs` ทุกแถว · `T-323` · SV-ADR-208) — ตัวเลขชุดเดียวกับตาราง ตั้งค่า → ยอดจองของที่ระลึก ·
 * `heldQty` = ตัดสต็อกแล้ว (ออเดอร์ `ORDER_STOCK_HELD_STATUSES` ที่ไม่ลบ) → `stock` (รับเข้ารวม) − `heldQty` = คงเหลือ เสมอ
 */
export interface SouvenirReservationSummary extends SouvenirReservationTotals, Partial<SouvenirStockSource> {
  heldQty: number;
}

/**
 * ที่มาของสต็อกจากสมุดบัญชี (`T-329` · SV-ADR-209) — ตอบ "รับเข้ารวมมาจากไหน" ให้ตรงกับหน้า lot ·
 * ปรับยอด = **แก้ยอดรับเข้าที่กรอกผิด** (เจ้าของ 2026-12-14 · `T-332` · SV-ADR-210) → หน้าเว็บแสดง **รับเข้ารวม (สุทธิ) = RECEIVE + ADJUST** และ
 * **รับเข้ารวม − ตัดสต็อกแล้ว = คงเหลือ** (ตัดสต็อกแล้ว = `heldQty` ของออเดอร์ = −Σ ISSUE/RETURN เมื่อข้อมูลตรงกัน) · ค่าดิบ 2 ช่องยังแยกกันเหมือนเดิม
 * ⚠️ optional ในทุก view — API รุ่นก่อนไม่ส่ง → หน้าเว็บกลับไปใช้ `stock` (คงเหลือ + ตัดสต็อกแล้ว) แบบเดิม (`stockSourceOf`)
 */
export interface SouvenirStockSource {
  /** รับเข้ารวม = Σ movement `RECEIVE` (= Σ `lot.qty_received` — ไม่เปลี่ยนเมื่อปรับยอด) */
  receivedQty: number;
  /** ปรับยอดสุทธิ = Σ movement `ADJUST` (± · ตรวจนับ/เสียหาย/แก้ยอดรับผิด) */
  adjustedQty: number;
}

/** สรุปยอดจองจากตัวเลขดิบ (pure — API list ใช้ · หน้าเว็บอ่านค่าที่ API ส่งมา) · แถวมีที่มาของสต็อก = ส่งต่อ */
export function reservationSummaryOf(
  counts: SouvenirReservationCounts & Partial<SouvenirStockSource>,
  point: SouvenirReservationPoint,
): SouvenirReservationSummary {
  const summary: SouvenirReservationSummary = { ...reservationTotals(counts, point), heldQty: counts.heldQty };
  if (counts.receivedQty !== undefined && counts.adjustedQty !== undefined) {
    summary.receivedQty = counts.receivedQty;
    summary.adjustedQty = counts.adjustedQty;
  }
  return summary;
}

/** ตัวเลข "รับเข้ารวม" ที่หน้าเว็บแสดง + สมการตรวจสอบ (pure · `T-329` → `T-332`/`T-334` รับเข้าสุทธิ) */
export interface SouvenirStockSourceDisplay {
  /** รับเข้ารวม (สุทธิ) — มีที่มา = Σ RECEIVE + Σ ADJUST (ปรับยอด = แก้ยอดรับเข้า · SV-ADR-210) · ไม่มี (API เก่า) = `stock` เดิม */
  received: number;
  /** ปรับยอดสุทธิที่**รวมอยู่ในรับเข้าแล้ว** (ไว้อธิบายใน tooltip — ไม่แสดงเป็นบรรทัดแยก) · `null` = API ไม่ส่ง */
  adjusted: number | null;
  /** รับเข้ารวม (สุทธิ) − ตัดสต็อกแล้ว ตรงกับคงเหลือ — `false` = ข้อมูลไม่ลงตัว (หน้า view มีจุดตรวจละเอียด) · ไม่มีที่มา = `true` เสมอ */
  balanced: boolean;
}

export function stockSourceOf(
  source: Partial<SouvenirStockSource> & { stock: number; heldQty: number },
  onHand: number,
): SouvenirStockSourceDisplay {
  if (source.receivedQty === undefined || source.adjustedQty === undefined) return { received: source.stock, adjusted: null, balanced: true };
  const received = source.receivedQty + source.adjustedQty + 0; // `+ 0` กัน -0
  return { received, adjusted: source.adjustedQty, balanced: received - source.heldQty === onHand };
}

/** ระดับของ "จองได้" — `OVER` จองเกินสต็อก · `FULL` จองเต็ม (= หมดชั่วคราวบนหน้า LINE OA) · `OK` ยังจองได้ */
export const SouvenirReservationLevel = {
  OVER: 'OVER',
  FULL: 'FULL',
  OK: 'OK',
} as const;
export type SouvenirReservationLevel = (typeof SouvenirReservationLevel)[keyof typeof SouvenirReservationLevel];

export function reservationLevelOf(reservable: number): SouvenirReservationLevel {
  if (reservable < 0) return SouvenirReservationLevel.OVER;
  return reservable === 0 ? SouvenirReservationLevel.FULL : SouvenirReservationLevel.OK;
}

/** แถวตัวอย่างผลกระทบในหน้าตั้งค่า — ของที่ไม่ถูกลบทุกชิ้น (รวมระงับ) */
export interface SouvenirReservationPreviewRow extends SouvenirReservationCounts, Partial<SouvenirStockSource> {
  id: string;
  code: string;
  name: string;
  unit: string | null;
  status: SouvenirStatus;
  imageVersion: string | null;
}

/** `GET /settings/souvenir/reservation` (settings READ_ONLY) */
export interface SouvenirReservationSettingsView {
  point: SouvenirReservationPoint;
  /** มีแถวค่าตั้งค่าแล้ว (รัน `0074`) — `false` = ใช้ค่าเริ่มต้นอยู่และบันทึกไม่ได้ (ต้อง migrate ก่อน) */
  installed: boolean;
  /** ตัวเลขดิบต่อของ ณ ตอนนี้ (เรียงรหัส) — หน้าเว็บคำนวณทุกโหมดด้วย `reservationTotals` */
  rows: SouvenirReservationPreviewRow[];
}

/** `PUT /settings/souvenir/reservation` (settings MAINTAIN · audit before/after `{ point }`) — ไม่ได้รัน `0074` = 503 `SETTING_NOT_INSTALLED` */
export interface SouvenirReservationUpdateRequest {
  point: SouvenirReservationPoint;
}

/** บริบทของ picker ที่ขอ "จองได้" (`GET /souvenirs?reservationFor=` · `T-320`) — ฟอร์มรายการบริจาค / ฟอร์มออเดอร์ */
export const SouvenirReservationFor = {
  DONATION: 'DONATION',
  ORDER: 'ORDER',
} as const;
export type SouvenirReservationFor = (typeof SouvenirReservationFor)[keyof typeof SouvenirReservationFor];
export const SOUVENIR_RESERVATION_FORS: readonly SouvenirReservationFor[] = Object.values(SouvenirReservationFor);

/**
 * การสร้างจากฟอร์มนั้นถือยอดจองทันทีในโหมดนี้ไหม (picker ปิดปุ่มเพิ่มของที่จองเต็ม) — รายการบริจาคใหม่ = `PENDING` → เฉพาะ `DONATION_CREATED` ·
 * ออเดอร์ใหม่ = `DRAFT` → ทุกโหมดยกเว้น `ORDER_CONFIRMED` (สถานะอื่นที่บันทึกพร้อมกัน API ตรวจเอง)
 */
export function reservationGatesCreate(point: SouvenirReservationPoint, target: SouvenirReservationFor): boolean {
  return target === SouvenirReservationFor.DONATION
    ? reservationDonationStatuses(point).includes(DonationStatus.PENDING)
    : reservationCountsDraftOrders(point);
}

/** meta ของ picker เมื่อส่ง `reservationFor` */
export interface SouvenirReservationMeta {
  point: SouvenirReservationPoint;
  /** `reservationGatesCreate(point, reservationFor)` */
  gated: boolean;
}
