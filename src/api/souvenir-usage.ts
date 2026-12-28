import { DonationStatus } from './donations';
import { OrderStatus } from './orders';
import type { SouvenirReservationPoint } from './settings';
import type { SouvenirReservationCounts, SouvenirReservationTotals } from './souvenir-reservation';

/**
 * สรุปการใช้ของที่ระลึก + ตรวจความถูกต้องของสต็อก — `GET /souvenirs/:id/usage` (`T-314` · FT-15 `REQ-SVN-021` · SV-ADR-206)
 * หน้า view ของที่ระลึก (`T-315`) โหลดแบบ AJAX · อ่านอย่างเดียว · ทุกตัวเลขคำนวณจากตารางจริงใน snapshot เดียว (ไม่มี cache/คอลัมน์ใหม่)
 * - นับเฉพาะรายการบริจาค/ออเดอร์ที่**ไม่ถูกลบ** (= สิ่งที่ list ของเมนูนั้นแสดง) · "ใบ" = จำนวนรายการ/ออเดอร์ที่มีของชิ้นนี้ (ของซ้ำในใบเดียวไม่ได้ — unique key)
 * - "ชิ้น" = Σ `qty` ของของชิ้นนี้ในใบเหล่านั้น
 */

/** ลำดับแถวของตารางสถานะรายการบริจาค (= ลำดับแท็บของ list) */
export const SOUVENIR_USAGE_DONATION_STATUSES: readonly DonationStatus[] = [
  DonationStatus.ONSITE,
  DonationStatus.PENDING,
  DonationStatus.CONFIRMED,
  DonationStatus.ORDERED,
  DonationStatus.REJECTED,
];

/** สถานะรายการบริจาคที่**ไม่นับ**เข้า "ความต้องการ" (`demandQty`) */
export const SOUVENIR_USAGE_DONATION_EXCLUDED: readonly DonationStatus[] = [DonationStatus.REJECTED];

/** รายการบริจาคที่ยังไม่ออกออเดอร์ = ของที่ยังไม่ถูกตัดสต็อก (หน้างาน · รอยืนยัน · ยืนยันแล้ว — ยืนยันแล้วไม่มีออเดอร์ active เสมอ · SV-ADR-077) */
export const SOUVENIR_USAGE_DONATION_PIPELINE: readonly DonationStatus[] = [DonationStatus.ONSITE, DonationStatus.PENDING, DonationStatus.CONFIRMED];

/** ลำดับแถวของตารางสถานะออเดอร์ (= ลำดับแท็บของ list) */
export const SOUVENIR_USAGE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.DRAFT,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.AWAITING_PICKUP,
  OrderStatus.RECEIVED,
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
];

/** สถานะออเดอร์ที่**ไม่นับ**เข้า "ออกออเดอร์ทั้งหมด" (`totalQty`) */
export const SOUVENIR_USAGE_ORDER_EXCLUDED: readonly OrderStatus[] = [OrderStatus.CANCELLED];

/** ออเดอร์ที่ของในออเดอร์ไม่ตรงกับยอดที่สมุดสต็อกถืออยู่ — ส่งรายละเอียดสูงสุดเท่านี้ (จำนวนทั้งหมดอยู่ใน `orderMismatchCount`) */
export const SOUVENIR_USAGE_MISMATCH_LIMIT = 20;

/** 1 แถวของตารางสถานะ — ทุกสถานะมีแถวเสมอ (ไม่มี = 0) */
export interface SouvenirUsageStatusRow<S extends string> {
  status: S;
  /** Σ จำนวนของชิ้นนี้ (ชิ้น) */
  qty: number;
  /** จำนวนใบที่มีของชิ้นนี้ — = ตัวเลขแท็บสถานะของ list ที่กรอง `?souvenirId=` (`T-316`) */
  records: number;
}

export interface SouvenirUsageDonations {
  /** เรียงตาม `SOUVENIR_USAGE_DONATION_STATUSES` */
  rows: SouvenirUsageStatusRow<DonationStatus>[];
  /** ความต้องการ = Σ ชิ้นทุกสถานะยกเว้นปฏิเสธ (เจ้าของสั่ง #1.1) */
  demandQty: number;
  demandRecords: number;
  /** ยังไม่ออกออเดอร์ (`SOUVENIR_USAGE_DONATION_PIPELINE`) = ยังไม่ตัดสต็อก */
  pipelineQty: number;
}

export interface SouvenirUsageOrders {
  /** เรียงตาม `SOUVENIR_USAGE_ORDER_STATUSES` */
  rows: SouvenirUsageStatusRow<OrderStatus>[];
  /** ออกออเดอร์ทั้งหมด = Σ ชิ้นทุกสถานะยกเว้นยกเลิก (เจ้าของสั่ง #1.2) */
  totalQty: number;
  totalRecords: number;
  /** ตัดสต็อกแล้ว = Σ ชิ้นในกลุ่มถือของ (`ORDER_STOCK_HELD_STATUSES` ยืนยัน → เสร็จสิ้น) */
  stockHeldQty: number;
  /** รอยืนยัน = ยังไม่ตัดสต็อก */
  draftQty: number;
  /** ที่มา (ไม่รวมยกเลิก): ออกจากรายการบริจาค (`source_donation_id`) */
  fromDonationQty: number;
  /** ที่มา (ไม่รวมยกเลิก): สร้างในเมนูออเดอร์ / นำเข้า */
  directQty: number;
}

/** สมุดบัญชีสต็อกแยกชนิด — จำนวนมีเครื่องหมาย (รับเข้า `+` · ปรับยอด `±` · ตัดออก `−` · คืน `+`) · `net` = Σ ทั้งหมด */
export interface SouvenirUsageLedger {
  receive: number;
  adjust: number;
  issue: number;
  return: number;
  net: number;
}

export interface SouvenirUsageStock {
  /** คงเหลือที่ระบบแสดง (`souvenirs.stock_on_hand`) */
  onHand: number;
  /** lot ทั้งหมด (รวมที่หมดแล้ว) */
  lotCount: number;
  /** lot ที่ยังมีของ */
  activeLotCount: number;
  /** Σ รับเข้าของทุก lot (เจ้าของสั่ง #1.5 — = แถวรวมตาราง lot หน้าสต็อก `T-317`) */
  receivedQty: number;
  /** Σ คงเหลือของทุก lot */
  remainingQty: number;
  ledger: SouvenirUsageLedger;
  /** ใช้กับออเดอร์สุทธิตามสมุด = −Σ qty ของ movement ที่อ้างออเดอร์ (`ORDER_STOCK_REF_TYPES` · ตัด − คืน) */
  orderNetQty: number;
  /** ตัดเกินสต็อกจากการนำเข้าที่ยังไม่หักกลบ (movement ไม่มี lot · SV-ADR-179) — ≥ 0 · หักกลบเองเมื่อรับ lot ใหม่ */
  unlottedQty: number;
}

/** ของที่ยังต้องใช้แต่ยังไม่ตัดสต็อก — รายการบริจาคที่ยังไม่ออกออเดอร์ + ออเดอร์รอยืนยัน (ไม่นับซ้ำกัน) */
export interface SouvenirUsagePipeline {
  donationQty: number;
  draftOrderQty: number;
  totalQty: number;
  /** คงเหลือหลังหักของที่รอใช้ = `onHand − totalQty` (ติดลบ = ต้องรับเข้าเพิ่มเท่านั้น) */
  balanceAfter: number;
}

/**
 * ข้อตรวจ — `expected` = ค่าจากต้นทาง (สมุด/เอกสาร) · `actual` = ค่าที่เทียบ (ยอดที่แสดง/lot/สมุด) · `ok` = เท่ากัน
 * `LEDGER_ON_HAND` คงเหลือที่แสดง = Σ สมุด · `LOTS_REMAINING` Σ คงเหลือ lot = Σ สมุดที่มี lot · `LOTS_RECEIVED` Σ รับเข้า lot = Σ `RECEIVE` ·
 * `ORDERS_STOCK` ของในออเดอร์ที่ตัดสต็อกแล้ว = ยอดใช้สุทธิตามสมุด **และ**ทุกออเดอร์ตรงรายใบ · `DONATIONS_ORDERS` ของในรายการที่ออกออเดอร์แล้ว = ของในออเดอร์ (ไม่ยกเลิก) ที่ออกจากรายการเหล่านั้น
 */
export const SouvenirUsageCheckKey = {
  LEDGER_ON_HAND: 'LEDGER_ON_HAND',
  LOTS_REMAINING: 'LOTS_REMAINING',
  LOTS_RECEIVED: 'LOTS_RECEIVED',
  ORDERS_STOCK: 'ORDERS_STOCK',
  DONATIONS_ORDERS: 'DONATIONS_ORDERS',
} as const;
export type SouvenirUsageCheckKey = (typeof SouvenirUsageCheckKey)[keyof typeof SouvenirUsageCheckKey];

/** `ERROR` = ไม่ตรง = สต็อกผิดจริง · `INFO` = ต่างได้ตามการใช้งาน (เจ้าหน้าที่แก้ของในออเดอร์รอยืนยันได้) */
export const SouvenirUsageCheckLevel = {
  ERROR: 'ERROR',
  INFO: 'INFO',
} as const;
export type SouvenirUsageCheckLevel = (typeof SouvenirUsageCheckLevel)[keyof typeof SouvenirUsageCheckLevel];

export interface SouvenirUsageCheck {
  key: SouvenirUsageCheckKey;
  level: SouvenirUsageCheckLevel;
  ok: boolean;
  expected: number;
  actual: number;
}

/** ออเดอร์ที่ของในออเดอร์ (ที่ควรถือ) ≠ ยอดที่สมุดสต็อกบันทึกว่าถืออยู่ */
export interface SouvenirUsageOrderMismatch {
  orderId: string;
  /** `null` = ไม่พบแถวออเดอร์ (ไม่ควรเกิด — ออเดอร์ลบแบบ soft) */
  orderNo: string | null;
  status: OrderStatus | null;
  deleted: boolean;
  /** ของชิ้นนี้ที่ออเดอร์ควรถือ — 0 เมื่อรอยืนยัน/ยกเลิก/ถูกลบ */
  expectedQty: number;
  /** ยอดที่สมุดบันทึกว่าออเดอร์นี้ถืออยู่ */
  ledgerQty: number;
}

export interface SouvenirUsageView {
  souvenirId: string;
  /** เวลาที่คำนวณ (ISO) */
  generatedAt: string;
  donations: SouvenirUsageDonations;
  orders: SouvenirUsageOrders;
  stock: SouvenirUsageStock;
  pipeline: SouvenirUsagePipeline;
  /** เรียงตาม `SouvenirUsageCheckKey` */
  checks: SouvenirUsageCheck[];
  /** ใหม่สุดก่อน (id ออเดอร์มาก → น้อย) · ≤ `SOUVENIR_USAGE_MISMATCH_LIMIT` */
  orderMismatches: SouvenirUsageOrderMismatch[];
  orderMismatchCount: number;
  /** ยอดจองตามจุดเริ่มนับปัจจุบัน (`T-320` · SV-ADR-207) — API ก่อน `T-320` ไม่ส่ง (หน้าเว็บซ่อนกลุ่มนี้) */
  reservation?: SouvenirUsageReservation;
}

/** ยอดจองของของชิ้นนี้ในโหมดปัจจุบัน = `reservationTotals(counts, point)` · ภาพรวมทั้งระบบ (ไม่แยกแคมเปญ/โควตา) */
export interface SouvenirUsageReservation extends SouvenirReservationTotals {
  point: SouvenirReservationPoint;
  counts: SouvenirReservationCounts;
}
