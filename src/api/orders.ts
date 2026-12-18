import type { DeliveryInput, DeliveryMethod, DeliveryView } from './delivery';
import type { DonationStatus, PaymentSlipFileView } from './donations';
import type { DonorAddressFormat, DonorAddressView, DonorStatus } from './donors';
import type { OrderRatingView } from './liff-donor';
import type { OrderLabelLayout } from './order-label-layout';
import type { OrderParcelView } from './parcels';
import type { ApiListResponse } from './response';
import { formatSequenceCode } from './sequence-code';
import { SettingKey } from './settings';
import type { SouvenirStatus } from './souvenirs';

/**
 * ออเดอร์จัดส่งของที่ระลึกให้ผู้บริจาค + ใบแปะหน้ากล่อง (e-Donation) — `SV-CR-004` ข้อ 2 · `REQ-ORD-*` · FT-16 · SV-ADR-050/074 (สถานะ/สต็อก/ล็อก) · SV-ADR-051 (ใบแปะหน้า)
 * `T-077` (สัญญากลางนี้) · `T-079` (API `/orders`) · `T-081` (เว็บ `/orders/**` · `/print/orders-labels`)
 * enum / view / input / ค่าคงที่ที่ API และหน้าเว็บใช้ร่วมกัน — ห้ามประกาศซ้ำฝั่งใดฝั่งหนึ่ง
 */

/**
 * สถานะออเดอร์ (SV-ADR-074 · `T-110` — แทนตารางสถานะของ SV-ADR-050) — ลำดับ key = ลำดับงานซ้าย→ขวา (แท็บ/ตัวกรอง/timeline ใช้ลำดับนี้)
 * `DRAFT` รอยืนยัน (ค่าใน DB คงชื่อเดิม) · `CONFIRMED` ยืนยัน (ตัดสต็อกแล้ว) · `PREPARING` เตรียมจัดส่ง · `SHIPPED` จัดส่งแล้ว ·
 * `AWAITING_PICKUP` รอเข้ามารับ (เฉพาะรับเอง · SV-ADR-197 · `T-297`) · `RECEIVED` รับสินค้าแล้ว ·
 * `COMPLETED` เสร็จสิ้น (ขั้นท้ายสาย · ล็อกทุกทางเขียน · SV-ADR-149 · `T-202` — ย้อน/ยกเลิกได้เมื่อยืนยัน OTP · SV-ADR-220 · `T-352`) · `CANCELLED` ยกเลิก (คืนสต็อกถ้าถืออยู่)
 */
export const OrderStatus = {
  DRAFT: 'DRAFT',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  SHIPPED: 'SHIPPED',
  AWAITING_PICKUP: 'AWAITING_PICKUP',
  RECEIVED: 'RECEIVED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/**
 * สายงานของ**การจัดส่ง** (ไม่รวม `CANCELLED`) เรียงขั้น — เข้าสถานะ X = ตั้งเวลาของ X · ล้างเวลาของขั้น**หลัง** X ในสายของวิธีรับนั้น (ย้อนสถานะ) ·
 * ปุ่มหลักหน้า view = ขั้นถัดไปในสาย (`nextOrderStatus`) · สายของรับเอง = `orderStatusFlow('PICKUP')` (SV-ADR-197)
 * เวลาต่อขั้น: `DRAFT` = `createdAt` · `CONFIRMED` `confirmedAt` · `PREPARING` `preparingAt` · `SHIPPED` `shippedAt` · `AWAITING_PICKUP` `awaitingPickupAt` ·
 * `RECEIVED` `receivedAt` · `COMPLETED` `completedAt` (`SHIPPED → COMPLETED` ข้ามรับสินค้า = `receivedAt` คง `null` · `RECEIVED → COMPLETED` = `receivedAt` คงเดิม)
 */
export const ORDER_STATUS_FLOW: readonly OrderStatus[] = [
  OrderStatus.DRAFT,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.RECEIVED,
  OrderStatus.COMPLETED,
];

/** สายของ**รับเอง** (SV-ADR-197) — ไม่มี `PREPARING`/`SHIPPED` · ไม่มีปุ่มผู้บริจาคกด "ได้รับแล้ว" (เจ้าหน้าที่บันทึก `RECEIVED` ตอนมอบ) */
const ORDER_PICKUP_STATUS_FLOW: readonly OrderStatus[] = [
  OrderStatus.DRAFT,
  OrderStatus.CONFIRMED,
  OrderStatus.AWAITING_PICKUP,
  OrderStatus.RECEIVED,
  OrderStatus.COMPLETED,
];

const ORDER_STATUS_FLOWS: Readonly<Record<DeliveryMethod, readonly OrderStatus[]>> = {
  SHIPPING: ORDER_STATUS_FLOW,
  PICKUP: ORDER_PICKUP_STATUS_FLOW,
};

/** สายสถานะของวิธีรับ — `orderStatusFlow('PICKUP')` → `[DRAFT, CONFIRMED, AWAITING_PICKUP, RECEIVED, COMPLETED]` (timeline · ล้างเวลา · ปุ่มหลัก) */
export function orderStatusFlow(method: DeliveryMethod): readonly OrderStatus[] {
  return ORDER_STATUS_FLOWS[method] ?? ORDER_STATUS_FLOW;
}

/** สถานะอยู่ในสายของวิธีรับนั้น — `CANCELLED` = `false` (อยู่นอกทุกสาย แต่ไปได้เสมอ) · ออเดอร์รับเองเดิมที่ค้าง `PREPARING`/`SHIPPED` = `false` */
export function isOrderStatusInFlow(status: OrderStatus, method: DeliveryMethod): boolean {
  return orderStatusFlow(method).includes(status);
}

const ALL_ORDER_STATUSES: readonly OrderStatus[] = Object.values(OrderStatus);

/**
 * ขั้นถัดไปของสาย — `nextOrderStatus('CONFIRMED', 'SHIPPING')` → `'PREPARING'` · `nextOrderStatus('CONFIRMED', 'PICKUP')` → `'AWAITING_PICKUP'` ·
 * `COMPLETED`/`CANCELLED` → `null` · ต้นทางนอกสาย (รับเองเดิมที่ค้าง `PREPARING`/`SHIPPED`) = สถานะแรกในสายที่อยู่หลังต้นทางตามลำดับ `OrderStatus` (→ `AWAITING_PICKUP`)
 */
export function nextOrderStatus(status: OrderStatus, method: DeliveryMethod): OrderStatus | null {
  if (status === OrderStatus.CANCELLED) return null;
  const flow = orderStatusFlow(method);
  const index = flow.indexOf(status);
  if (index >= 0) return index === flow.length - 1 ? null : flow[index + 1];
  const rank = ALL_ORDER_STATUSES.indexOf(status);
  return flow.find((candidate) => ALL_ORDER_STATUSES.indexOf(candidate) > rank) ?? null;
}

/** สถานะที่ไป `COMPLETED` ได้ต่อวิธีรับ (SV-ADR-149 · SV-ADR-197) — จัดส่ง `SHIPPED`/`RECEIVED` (เดิม) · รับเอง `RECEIVED` เท่านั้น */
const ORDER_COMPLETABLE_FROM: Readonly<Record<DeliveryMethod, readonly OrderStatus[]>> = {
  SHIPPING: [OrderStatus.SHIPPED, OrderStatus.RECEIVED],
  PICKUP: [OrderStatus.RECEIVED],
};

/**
 * กติกาเปลี่ยนสถานะ (SV-ADR-074 · SV-ADR-197) — **API ตรวจ** (ไม่ผ่าน → 409 `ORDER_STATUS_INVALID` details `{ from, to, method }`) และ **ปุ่ม/ตัวเลือกหน้าเว็บ** ใช้ตัวเดียวกัน
 * ฐาน SV-BASE = ไปสถานะอื่นได้ทุกตัว (ข้ามขั้น/ย้อนได้ · ยกเลิกจากสถานะใดก็ได้ · ย้อนจากยกเลิกได้) ยกเว้นตัวเอง — ระบบลูกจำกัดเองที่ฟังก์ชันนี้ที่เดียว
 * e-Donation: ปลายทางต้องอยู่ใน**สายของวิธีรับ**ของออเดอร์ หรือ `CANCELLED` (จัดส่งไป `AWAITING_PICKUP` / รับเองไป `PREPARING`/`SHIPPED` ไม่ได้) ·
 * `COMPLETED` เข้าได้จาก `ORDER_COMPLETABLE_FROM` ของวิธีนั้น · ออกจาก `COMPLETED` = กติกาเดียวกับสถานะอื่น แต่ API บังคับ OTP (`orderStatusChangeNeedsOtp` · SV-ADR-220 · `T-352` — เดิม SV-ADR-149 ห้ามออก) ·
 * ต้นทางนอกสาย (ออเดอร์รับเองเดิมที่ค้าง `PREPARING`/`SHIPPED`) ไปสถานะในสายของตัวเองได้ (ไม่ติดตาย)
 * `canTransition('CONFIRMED', 'AWAITING_PICKUP', 'PICKUP')` → `true` · `canTransition('CONFIRMED', 'AWAITING_PICKUP', 'SHIPPING')` → `false`
 */
export function canTransition(from: OrderStatus, to: OrderStatus, method: DeliveryMethod): boolean {
  if (from === to) return false;
  if (to === OrderStatus.CANCELLED) return true;
  if (!isOrderStatusInFlow(to, method)) return false;
  return to !== OrderStatus.COMPLETED || (ORDER_COMPLETABLE_FROM[method] ?? []).includes(from);
}

// ── OTP ออกจาก "เสร็จสิ้น" (`SV-CR-038` §6 · SV-ADR-220 · `T-352`) ──────────────────────────────────────────────────

/**
 * เปลี่ยนสถานะครั้งนี้ต้องยืนยัน OTP ไหม — ออกจาก `COMPLETED` ไปสถานะอื่น (ทุกทางของ CMS: ทีละใบ · หลายใบ · ทางลัด confirm/ship/cancel) ·
 * `orderStatusChangeNeedsOtp('COMPLETED', 'RECEIVED')` → `true` · ต้นทางอื่น/ไปสถานะเดิม → `false` (ไปได้ไหม = `canTransition` แยกกัน)
 */
export function orderStatusChangeNeedsOtp(from: OrderStatus, to: OrderStatus): boolean {
  return from === OrderStatus.COMPLETED && to !== from;
}

/** จำนวนหลักของ OTP */
export const ORDER_STATUS_OTP_LENGTH = 6;
/** อายุ OTP (วินาที) */
export const ORDER_STATUS_OTP_TTL_SECONDS = 600;
/** ขอรหัสใหม่ของชุดเดิม (ผู้ใช้ + ออเดอร์ + สถานะปลายทาง) ได้เมื่อห่างจากครั้งก่อน ≥ เท่านี้ (วินาที) — เร็วกว่า = 429 `ORDER_STATUS_OTP_RATE_LIMITED` */
export const ORDER_STATUS_OTP_RESEND_SECONDS = 60;
/** เพดานจำนวนครั้งที่ขอ OTP ต่อผู้ใช้ใน 1 ชั่วโมง (ทุกชุดรวมกัน) — เกิน = 429 `ORDER_STATUS_OTP_RATE_LIMITED` */
export const ORDER_STATUS_OTP_HOURLY_MAX = 10;
/** ผิดครบจำนวนนี้ = ปิดรหัสชุดนั้น (ขอใหม่) */
export const ORDER_STATUS_OTP_MAX_ATTEMPTS = 5;

/**
 * ช่องยืนยัน OTP ที่แนบกับคำขอเปลี่ยนสถานะ (`/status` · `/bulk-status` · `/confirm` · `/ship` · `/cancel`) — ไม่บังคับ:
 * ใช้เฉพาะเมื่อมีออเดอร์ `COMPLETED` ที่จะเปลี่ยน · ไม่ส่ง = 409 `ORDER_COMPLETED_OTP_REQUIRED` `{ completedIds }` · ผิด = 422 `ORDER_STATUS_OTP_INVALID` `{ attemptsLeft }` ·
 * หมดอายุ/ใช้แล้ว/ผิดครบ/ของผู้ใช้อื่น/คนละชุด = 422 `ORDER_STATUS_OTP_EXPIRED` `{ reason }` · ส่งมาโดยไม่มีออเดอร์ `COMPLETED` = ไม่ใช้ (ไม่เสียรหัส)
 */
export interface OrderStatusOtpProof {
  /** ตัวเลข `ORDER_STATUS_OTP_LENGTH` หลัก */
  otp?: string;
  /** `challengeId` จาก `POST /orders/status-otp` */
  otpChallengeId?: string;
}

/**
 * body ของ `POST /orders/status-otp` (MAINTAIN) — ขอ OTP ทางอีเมลของผู้ใช้ที่ login อยู่ · ชุด = `orderIds` (ตัดซ้ำ · ≤ `BULK_STATUS_MAX_IDS`) + `status` —
 * ต้องส่ง id ชุดเดียวกับคำขอเปลี่ยนสถานะที่จะแนบรหัส (ทีละใบ = `[id]` · หลายใบ = `ids` ของคำขอนั้น) · ไม่มีใบที่ต้อง OTP = 422 `ORDER_STATUS_OTP_NOT_REQUIRED`
 */
export interface OrderStatusOtpRequestInput {
  orderIds: string[];
  status: OrderStatus;
}

/** คำตอบของ `POST /orders/status-otp` — ขอใหม่ = ปิดรหัสเดิมของชุดเดียวกัน */
export interface OrderStatusOtpChallenge {
  challengeId: string;
  /** ISO — รหัสหมดอายุ */
  expiresAt: string;
  /** ISO — ขอรหัสใหม่ของชุดนี้ได้ตั้งแต่เวลานี้ */
  resendAfter: string;
  /** อีเมลผู้รับแบบปิดบางส่วน เช่น `a***@example.com` */
  emailMasked: string;
  /** จำนวนออเดอร์ในชุดที่ต้อง OTP (สถานะ `COMPLETED` ณ ตอนขอ) */
  completedCount: number;
}

/** ปลายทางที่ไปได้ทั้งหมดจาก `from` ของวิธีรับนั้น (เรียงตาม `OrderStatus`) — `orderTransitionsFor('COMPLETED', 'PICKUP')` → `[DRAFT, CONFIRMED, AWAITING_PICKUP, RECEIVED, CANCELLED]` (ต้อง OTP) */
export function orderTransitionsFor(from: OrderStatus, method: DeliveryMethod): readonly OrderStatus[] {
  return ALL_ORDER_STATUSES.filter((to) => canTransition(from, to, method));
}

/**
 * กลุ่ม "ถือของ" (ตัดสต็อกแล้ว) — เข้ากลุ่ม = ตัด FIFO (422 `STOCK_INSUFFICIENT`/`SOUVENIR_SUSPENDED` = ไม่เปลี่ยนอะไร) ·
 * ออกจากกลุ่ม (ไป `DRAFT`/`CANCELLED`) = คืนยอดที่ถืออยู่ทั้งหมด (net · idempotent) · ย้ายภายในกลุ่ม = ไม่แตะสต็อก · `COMPLETED` ถือของถาวร (ออกไม่ได้ · SV-ADR-149)
 */
export const ORDER_STOCK_HELD_STATUSES: readonly OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.AWAITING_PICKUP,
  OrderStatus.RECEIVED,
  OrderStatus.COMPLETED,
];

/** สถานะที่นับว่า "ออเดอร์เปิดอยู่" — กันลบสินค้าที่ถูกอ้างถึง (409 `SOUVENIR_IN_USE` details `openOrders`) · ยกเลิกออเดอร์จากรายการบริจาคได้ (`T-108`) */
export const ORDER_OPEN_STATUSES: readonly OrderStatus[] = [OrderStatus.DRAFT, OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.AWAITING_PICKUP];

/**
 * สถานะที่ชื่อ/รหัสของที่ระลึกใน `order_items` **ตามเมนูของที่ระลึก** (write-through · SV-ADR-150 · `T-204`) — สถานะอื่น (`SHIPPED` `RECEIVED` `COMPLETED` `CANCELLED`)
 * = snapshot ไม่เปลี่ยนตาม · ย้อนจาก snapshot กลับสถานะในกลุ่มนี้ = ดึงชื่อ/รหัสปัจจุบัน · migration `0055` เติมครั้งเดียวให้แถวที่เพี้ยน
 */
export const ORDER_ITEM_NAME_SYNC_STATUSES: readonly OrderStatus[] = [
  OrderStatus.DRAFT,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.AWAITING_PICKUP,
];

/**
 * สีต่อสถานะ (SV-ADR-075 · `T-111` · `REQ-SET-050`) — ตั้งค่าได้ในเมนู ตั้งค่า → ออเดอร์ (8 key หมวด `order` · `COMPLETED` = `0055` · `AWAITING_PICKUP` = `0073` · `#RRGGBB` ตาม `SETTING_STRING_RULES`)
 * badge = จุดสี + พื้นสีจาง + ตัวอักษรสีปกติของธีม · แท็บที่เลือก = เส้นใต้ + ตัวเลขสีสถานะ · อ่านผ่าน `GET /orders/status-colors` (ค่าเสีย/ว่าง = ค่าเริ่มต้น)
 */
export const ORDER_STATUS_COLOR_KEYS: Readonly<Record<OrderStatus, SettingKey>> = {
  DRAFT: SettingKey.ORDER_STATUS_COLOR_DRAFT,
  CONFIRMED: SettingKey.ORDER_STATUS_COLOR_CONFIRMED,
  PREPARING: SettingKey.ORDER_STATUS_COLOR_PREPARING,
  SHIPPED: SettingKey.ORDER_STATUS_COLOR_SHIPPED,
  AWAITING_PICKUP: SettingKey.ORDER_STATUS_COLOR_AWAITING_PICKUP,
  RECEIVED: SettingKey.ORDER_STATUS_COLOR_RECEIVED,
  COMPLETED: SettingKey.ORDER_STATUS_COLOR_COMPLETED,
  CANCELLED: SettingKey.ORDER_STATUS_COLOR_CANCELLED,
};

/** ค่าเริ่มต้น (= seed `0022` · `COMPLETED` = `0055` · `AWAITING_PICKUP` = `0073`) — ใช้เมื่อแถวหาย/ค่าเสีย · หน้าเว็บที่ผู้ใช้ไม่มีสิทธิ์ออเดอร์ · ปุ่ม "คืนค่าเริ่มต้น" */
export const ORDER_STATUS_COLOR_DEFAULTS: Readonly<OrderStatusColors> = {
  DRAFT: '#64748B',
  CONFIRMED: '#2563EB',
  PREPARING: '#D97706',
  SHIPPED: '#7C3AED',
  AWAITING_PICKUP: '#0891B2',
  RECEIVED: '#16A34A',
  COMPLETED: '#065F46',
  CANCELLED: '#DC2626',
};

/** response ของ `GET /orders/status-colors` — `#RRGGBB` ตัวพิมพ์ใหญ่ครบทุกสถานะ */
export type OrderStatusColors = Record<OrderStatus, string>;

/**
 * ส่วนของออเดอร์ที่แก้ได้ (`PATCH /orders/:id`) — `items` รายการของที่ระลึก · `donation` อ้างอิงรายการบริจาค (`sourceDonationId` · `T-117` · SV-ADR-079 —
 * ยอด/วันที่/หมายเหตุสลิป/ไฟล์หลักฐานมาจากรายการบริจาคเท่านั้น แก้เองไม่ได้) · `recipient` ผู้รับ (ชื่อ/เบอร์) + ที่อยู่จัดส่ง ·
 * `delivery` วิธีรับ + รายละเอียดรับเอง (`T-298` · SV-ADR-197 — เปลี่ยน**วิธี**ได้เฉพาะ `canChangeOrderDeliveryMethod`) · `shipping` ขนส่ง/เลขพัสดุ · `note` หมายเหตุ
 */
export const OrderEditSection = {
  ITEMS: 'items',
  DONATION: 'donation',
  RECIPIENT: 'recipient',
  DELIVERY: 'delivery',
  SHIPPING: 'shipping',
  NOTE: 'note',
} as const;
export type OrderEditSection = (typeof OrderEditSection)[keyof typeof OrderEditSection];

const ALL_ORDER_EDIT_SECTIONS: readonly OrderEditSection[] = Object.values(OrderEditSection);

/**
 * ล็อกการแก้ไขตามสถานะ (SV-ADR-074) — API ตรวจ (ส่งช่องของส่วนที่ล็อก → 409 `ORDER_NOT_EDITABLE` details `{ status, section }` ·
 * สถานะที่ไม่มีส่วนแก้ได้เลย → 409 details `{ status }`) และฟอร์มหน้าเว็บแสดงส่วนที่ล็อกเป็นอ่านอย่างเดียวจากตัวเดียวกัน
 * แก้รายการ/อ้างอิงรายการบริจาคหลังยืนยัน = ย้อนสถานะเป็นรอยืนยันก่อน (คืนสต็อก) · มีอ้างอิงอยู่แล้ว = เปลี่ยนไม่ได้ทุกสถานะ (409 `ORDER_DONATION_ALREADY_LINKED` — ยกเลิกออเดอร์แทน)
 */
export const ORDER_EDITABLE_SECTIONS: Readonly<Record<OrderStatus, readonly OrderEditSection[]>> = {
  DRAFT: ALL_ORDER_EDIT_SECTIONS,
  CONFIRMED: [OrderEditSection.RECIPIENT, OrderEditSection.DELIVERY, OrderEditSection.SHIPPING, OrderEditSection.NOTE],
  PREPARING: [OrderEditSection.SHIPPING, OrderEditSection.NOTE],
  SHIPPED: [],
  /** รับเอง — รายละเอียดรับเอง (สถานที่/วัน/ช่วงเวลา/หมายเหตุ · เปลี่ยนวิธีไม่ได้ — ไม่มีในสายจัดส่ง · `T-298`) + หมายเหตุ (SV-ADR-197) */
  AWAITING_PICKUP: [OrderEditSection.DELIVERY, OrderEditSection.NOTE],
  RECEIVED: [],
  /** ล็อกถาวร (SV-ADR-149) — ไม่มีทางย้อนกลับไปแก้ */
  COMPLETED: [],
  CANCELLED: [],
};

/** `canEditOrderSection('PREPARING', 'recipient')` → `false` */
export function canEditOrderSection(status: OrderStatus, section: OrderEditSection): boolean {
  return ORDER_EDITABLE_SECTIONS[status].includes(section);
}

/**
 * เปลี่ยน**วิธีรับ**ของออเดอร์ได้ (`PATCH /orders/:id` `delivery.method` ≠ ค่าเดิม · `T-298` · SV-ADR-197) — สถานะต้องอยู่ในสายของทั้ง 2 วิธี + ส่วน `delivery` แก้ได้
 * (= `DRAFT` `CONFIRMED`) · อื่น → 409 `ORDER_DELIVERY_METHOD_LOCKED` `{ status, method }` · หน้าเว็บเสนอ "ย้อนเป็นยืนยัน" (`ORDER_DELIVERY_METHOD_UNLOCK_STATUS`)
 */
export function canChangeOrderDeliveryMethod(status: OrderStatus): boolean {
  return canEditOrderSection(status, OrderEditSection.DELIVERY) && Object.values(ORDER_STATUS_FLOWS).every((flow) => flow.includes(status));
}

/** สถานะที่หน้าเว็บย้อนไปก่อนเปลี่ยนวิธีรับ (`T-298`) — ยืนยันแล้ว (ถือสต็อกเหมือนเดิม · ย้อนในสายได้ทุกวิธี) */
export const ORDER_DELIVERY_METHOD_UNLOCK_STATUS: OrderStatus = OrderStatus.CONFIRMED;

/** ขนส่ง/เลขพัสดุส่งมากับ `POST /orders/:id/status` ได้เมื่อปลายทางเป็นสถานะเหล่านี้ (อื่น → 422 `VALIDATION_FAILED` `{ field, reason: 'STATUS_MISMATCH' }`) */
export const ORDER_SHIPPING_INPUT_STATUSES: readonly OrderStatus[] = [OrderStatus.PREPARING, OrderStatus.SHIPPED];

/** ตัวกรอง "พิมพ์ใบแปะหน้าแล้ว" ใน list (`GET /orders?printed=`) — `YES` มี `labelPrintedAt` · `NO` ยังไม่เคยพิมพ์ */
export const OrderPrintedFilter = {
  YES: 'YES',
  NO: 'NO',
} as const;
export type OrderPrintedFilter = (typeof OrderPrintedFilter)[keyof typeof OrderPrintedFilter];

/**
 * ตัวกรองสต็อกใน list (`GET /orders?stock=` · SV-ADR-098 · `T-142`) — `SHORT` = ออเดอร์ร่าง "รอของเข้า": `DRAFT` ที่มีสินค้าในใบซึ่ง Σ จำนวนของใบ > คงเหลือจริง
 * (= เงื่อนไข `STOCK_INSUFFICIENT` ตอนยืนยัน · นับเฉพาะสินค้า ACTIVE ไม่ถูกลบ) · ใช้กับ `statusCounts` ด้วย (แบบ `printed`)
 */
export const OrderStockFilter = {
  SHORT: 'SHORT',
} as const;
export type OrderStockFilter = (typeof OrderStockFilter)[keyof typeof OrderStockFilter];

/**
 * ตัวกรองแหล่งที่มาใน list (`GET /orders?source=` · `T-268` · SV-ADR-181) — `STAFF` เจ้าหน้าที่บันทึกใน CMS (`import_batch_id IS NULL` · สร้างจากเมนูออเดอร์/ออกจากรายการบริจาค) ·
 * `IMPORT` เจ้าหน้าที่นำเข้า (`import_batch_id` มีค่า · `SV-CR-035`) · ใช้กับ `statusCounts` ด้วย (แบบ `printed`)
 */
export const OrderSourceFilter = {
  STAFF: 'STAFF',
  IMPORT: 'IMPORT',
} as const;
export type OrderSourceFilter = (typeof OrderSourceFilter)[keyof typeof OrderSourceFilter];

/** ความยาวสูงสุดของช่องกรอก — ตรงกับคอลัมน์ใน `0008_souvenirs_orders.sql` (DOM-04) */
export const ORDER_RECIPIENT_NAME_MAX_LENGTH = 200;
/** ที่อยู่ผู้รับ snapshot เป็นข้อความหลายบรรทัด — เก็บเสมอ (แบบฟอร์ม → API แปลงด้วย `recipientAddressText` · SV-ADR-057) */
export const ORDER_RECIPIENT_ADDRESS_MAX_LENGTH = 1000;
export const ORDER_NOTE_MAX_LENGTH = 1000;
export const ORDER_SHIPPING_CARRIER_MAX_LENGTH = 100;
export const ORDER_TRACKING_NO_MAX_LENGTH = 100;
export const ORDER_CANCEL_REASON_MAX_LENGTH = 500;
export const ORDER_ITEM_NOTE_MAX_LENGTH = 500;
/** รายการต่อออเดอร์ ≥ 1 (422 `ORDER_ITEMS_EMPTY`) และ ≤ 50 */
export const ORDER_ITEMS_MAX = 50;
/** `GET /orders/labels?ids=` รับได้ครั้งละไม่เกิน 100 ออเดอร์ */
export const ORDER_LABELS_MAX = 100;

/**
 * เลขที่ออเดอร์ = `prefix + เลขลำดับเติม 0` (`order.noPrefix` · `order.noDigits` — REQ-SET-040) · ค่าด้านล่างเป็นค่าสำรองเมื่อ DB ยังไม่มีแถว
 * เลขลำดับจาก `running_numbers` แถว `ORDER_RUNNING_NUMBER_KEY` · ออกตอนสร้าง · unique รวมแถวที่ลบแล้ว
 */
export const ORDER_NO_PREFIX_DEFAULT = 'ORD';
export const ORDER_NO_DIGITS_DEFAULT = 6;
export const ORDER_RUNNING_NUMBER_KEY = 'order';

/** คำนำหน้าพื้นที่ที่ชื่อจากตารางอาจมีมาแล้ว — มีแล้วไม่เติมซ้ำ */
const AREA_PREFIX = /^(ต\.|ตำบล|แขวง|อ\.|อำเภอ|เขต|จ\.|จังหวัด)/;

function areaLabel(name: string | null, prefix: string): string | null {
  const trimmed = name?.trim() ?? '';
  if (!trimmed) return null;
  return AREA_PREFIX.test(trimmed) ? trimmed : `${prefix}${trimmed}`;
}

/** ส่วนของแบบฟอร์มที่ใช้สร้างข้อความ — ชื่อพื้นที่ภาษาไทย (`DonorAddressView` ส่งเข้าได้ตรง ๆ) */
export type RecipientAddressTextParts = Pick<
  DonorAddressView,
  'addressLine' | 'subdistrictNameTh' | 'districtNameTh' | 'provinceNameTh' | 'postcode'
>;

/**
 * แบบฟอร์มที่อยู่ → ข้อความหลายบรรทัด **ภาษาไทยเสมอ** (ใบแปะหน้า · list · ค้นหา ใช้ข้อความนี้) — SV-ADR-057
 * `<บรรทัดที่อยู่>\nต.<ตำบล> อ.<อำเภอ> จ.<จังหวัด> <รหัสไปรษณีย์>` (กรุงเทพฯ ใช้ แขวง/เขต และไม่ใส่ "จ.") · ส่วนที่ไม่มีข้อมูลข้าม · ว่างทั้งหมด = `null`
 * **API เป็นผู้สร้างข้อความที่บันทึก** (ข้อความที่ส่งมาพร้อมแบบฟอร์มไม่ถูกใช้) · หน้าเว็บเรียกตัวเดียวกันเพื่อแสดงตัวอย่างก่อนบันทึก
 */
export function recipientAddressText(parts: RecipientAddressTextParts): string | null {
  const province = parts.provinceNameTh?.trim() ?? '';
  const bangkok = province.includes('กรุงเทพ');
  const area = [
    areaLabel(parts.subdistrictNameTh, bangkok ? 'แขวง' : 'ต.'),
    areaLabel(parts.districtNameTh, bangkok ? 'เขต' : 'อ.'),
    province ? (bangkok ? province : areaLabel(province, 'จ.')) : null,
    parts.postcode?.trim() || null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(' ');
  const lines = [parts.addressLine?.trim() ?? '', area].filter((line) => line.length > 0);
  return lines.length > 0 ? lines.join('\n').slice(0, ORDER_RECIPIENT_ADDRESS_MAX_LENGTH) : null;
}

/** `formatOrderNo('ORD', 6, 1)` → `ORD000001` — alias ของ `formatSequenceCode` */
export function formatOrderNo(prefix: string, digits: number, n: number): string {
  return formatSequenceCode(prefix, digits, n);
}

// ── ใบแปะหน้ากล่อง (สติ๊กเกอร์ฉลากยา · REQ-ORD-010… · SV-ADR-051) ─────────────────────────────

/** ขนาดสติ๊กเกอร์สำเร็จรูป (mm) — ปุ่ม chip ในหน้าตั้งค่าเติม `order.labelWidthMm`/`labelHeightMm` · "กำหนดเอง" = พิมพ์ตัวเลขเอง */
export interface OrderLabelPreset {
  /** `"<w>x<h>"` ใช้เป็น id ของ chip และคีย์ i18n ได้ (ไม่มีจุด) */
  key: string;
  widthMm: number;
  heightMm: number;
}

/** 70×50 = ค่าเริ่มต้น (ฉลากยาร้านขายยาไทย · เครื่องพิมพ์ความร้อนทั่วไป) · 80×60 = `SV-CR-021` #4 (`T-206`) · 100×150 = ฉลากพัสดุขนส่ง */
export const ORDER_LABEL_PRESETS: readonly OrderLabelPreset[] = [
  { key: '50x30', widthMm: 50, heightMm: 30 },
  { key: '60x40', widthMm: 60, heightMm: 40 },
  { key: '70x50', widthMm: 70, heightMm: 50 },
  { key: '80x50', widthMm: 80, heightMm: 50 },
  { key: '80x60', widthMm: 80, heightMm: 60 },
  { key: '100x75', widthMm: 100, heightMm: 75 },
  { key: '100x150', widthMm: 100, heightMm: 150 },
];

/** ค่าสำรองของค่าตั้งค่าใบแปะหน้าเมื่อ DB ยังไม่มีแถว — ช่วงที่รับได้อยู่ใน `SETTING_NUMBER_BOUNDS` (`./settings.ts`) */
export const ORDER_LABEL_WIDTH_MM_DEFAULT = 70;
export const ORDER_LABEL_HEIGHT_MM_DEFAULT = 50;
export const ORDER_LABEL_MARGIN_MM_DEFAULT = 2;
/** จำนวนบรรทัดบนดวง (CR ข้อ 2.4) — ที่อยู่ผู้รับ ≤ 3 บรรทัด (ellipsis) · รายการของ ≤ 3 บรรทัด (เกิน = "+N รายการ") */
export const ORDER_LABEL_ADDRESS_MAX_LINES = 3;
export const ORDER_LABEL_ITEMS_MAX_LINES = 3;

/** ค่าตั้งค่าใบแปะหน้าที่ API อ่านจากหมวด `order` ส่งมาพร้อม `OrderLabelsResponse` — หน้าพิมพ์และตัวอย่างสดในหน้าตั้งค่าใช้ตัวเดียวกัน */
export interface OrderLabelSettings {
  widthMm: number;
  heightMm: number;
  marginMm: number;
  /** `''` = หน้าเว็บแสดงชื่อระบบแทน */
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  showItems: boolean;
  showBarcode: boolean;
  /** แบบใบแปะหน้า (`T-272`) — API รุ่นก่อนไม่มีช่องนี้ · ผู้ใช้ต้องผ่าน `normalizeOrderLabelLayout` เสมอ (ไม่มี/เสีย = หน้าตาเดิม) */
  layout?: OrderLabelLayout;
}

// ── โมเดล (`orders` + `order_items` · CR ข้อ 2.1) ───────────────────────────────────────────────

/** ผู้ใช้ที่สร้าง/แก้ล่าสุด (`system_users`) — แสดงชื่อในหน้า view */
export interface OrderActorView {
  id: string;
  /** `null` = ผู้ใช้ถูกลบ */
  displayName: string | null;
}

/**
 * 1 รายการในออเดอร์ — `souvenirCode` `souvenirName` `unit` `unitValue` `unitDonationThreshold` เป็น snapshot ตอนสร้าง/แก้ร่าง ·
 * ส่วน `souvenirValue` `souvenirDonationThreshold` `souvenirStatus` `stockOnHand` `imageVersion` เป็นค่าปัจจุบันของสินค้า
 */
export interface OrderItemView {
  id: string;
  souvenirId: string;
  souvenirCode: string;
  souvenirName: string;
  unit: string | null;
  /** snapshot มูลค่า/หน่วย (บาท · `"120.50"`) — migration `0012` (ออเดอร์เดิม backfill จากมูลค่าสินค้า ณ วันรัน) · T-094 */
  unitValue: string;
  qty: number;
  /** `qty × unitValue` คิดเป็นสตางค์แล้วจัดรูป (`"361.50"`) */
  lineTotal: string;
  /** snapshot เกณฑ์ยอดบริจาค/หน่วย (บาท · `"1500.00"`) — migration `0014` (รายการเดิม backfill จากเกณฑ์ของสินค้า ณ วันรัน) · T-099 */
  unitDonationThreshold: string;
  /** `qty × unitDonationThreshold` คิดเป็นสตางค์แล้วจัดรูป (`"4501.50"`) */
  lineDonationThreshold: string;
  note: string | null;
  sortOrder: number;
  /** มูลค่า/หน่วยปัจจุบันของสินค้า — ฟอร์มแก้ร่างใช้คิดยอด (บันทึกร่าง = snapshot ค่านี้ใหม่) · `null` = สินค้าถูกลบ */
  souvenirValue: string | null;
  /** เกณฑ์ยอดบริจาคปัจจุบันของสินค้า — ฟอร์มแก้ร่างใช้คิดยอด (บันทึกร่าง = snapshot ค่านี้ใหม่) · `null` = สินค้าถูกลบ (T-099) */
  souvenirDonationThreshold: string | null;
  /** ค่าปัจจุบัน — ฟอร์มแก้ร่างใช้เตือน "จำนวน > คงเหลือ" · badge ระงับ · thumb (`null` = ไม่มีรูป / สินค้าถูกลบ) */
  souvenirStatus: SouvenirStatus | null;
  stockOnHand: number | null;
  imageVersion: string | null;
}

/**
 * ลำดับของ `GET /orders` (`?sort=` · `T-287`) — ไม่ส่ง = `created_desc` = `created_at DESC, id DESC` (เดิม) · ค่าอื่น = 400 ·
 * `created_asc` = `created_at ASC, id ASC` · `donor_name_*` = ชื่อผู้บริจาคของออเดอร์ (`donors.full_name`) ตามพจนานุกรมไทย
 * (ชื่อว่าง = ท้ายสุดทั้ง 2 ทิศ · ค่าเท่ากัน `created_at DESC, id DESC`)
 */
export const OrderSort = {
  CREATED_DESC: 'created_desc',
  CREATED_ASC: 'created_asc',
  DONOR_NAME_ASC: 'donor_name_asc',
  DONOR_NAME_DESC: 'donor_name_desc',
  /** จำนวนของที่ระลึกในใบ (Σ `order_items.qty`) มาก→น้อย / น้อย→มาก — ค่าเท่ากัน = สร้างล่าสุดก่อน (`T-322`) */
  SOUVENIR_QTY_DESC: 'souvenir_qty_desc',
  SOUVENIR_QTY_ASC: 'souvenir_qty_asc',
} as const;
export type OrderSort = (typeof OrderSort)[keyof typeof OrderSort];
/** ลำดับตัวเลือกใน dropdown "เรียงตาม" (ตัวแรก = ค่าเริ่มต้น) */
export const ORDER_SORTS = Object.values(OrderSort) as readonly OrderSort[];
export const ORDER_SORT_DEFAULT: OrderSort = OrderSort.CREATED_DESC;

/** query ของ `GET /orders` — `q` ค้นเลขที่ · ชื่อผู้รับ · เบอร์ · เลขพัสดุ · รหัส/ชื่อผู้บริจาค · เรียงตาม `sort` (ไม่ส่ง = `created_at DESC, id DESC`) */
export interface OrderListQuery {
  q?: string;
  /** แท็บสถานะ (`?status=`) — กรองแถวเท่านั้น ไม่มีผลกับ `statusCounts` */
  status?: OrderStatus;
  printed?: OrderPrintedFilter;
  /** `SHORT` = ออเดอร์ร่างรอของเข้า (`awaitingStock` · SV-ADR-098) */
  stock?: OrderStockFilter;
  /** แหล่งที่มา (`T-268`) — `STAFF` บันทึกใน CMS · `IMPORT` นำเข้า */
  source?: OrderSourceFilter;
  /** วิธีรับของ (`T-307`) — `SHIPPING` / `PICKUP` (ค่าอื่นที่ไม่ใช่ `PICKUP` ในแถวเก่า = จัดส่ง) */
  delivery?: DeliveryMethod;
  /** ลิงก์จากหน้าผู้บริจาค (`/orders?donorId=`) */
  donorId?: string;
  /** ออเดอร์ที่มีของที่ระลึกชิ้นนี้ — ลิงก์จากการ์ดภาพรวมการใช้ในหน้า view ของที่ระลึก (`/orders?souvenirId=&status=` · `T-316`) */
  souvenirId?: string;
  /** ลำดับ (`T-287`) — `OrderSort` · ไม่ส่ง = `ORDER_SORT_DEFAULT` */
  sort?: OrderSort;
  page?: number;
  perPage?: number;
}

/** จำนวนออเดอร์ต่อสถานะตามตัวกรองเดียวกับ list **ยกเว้น `status`** (แท็บ · SV-ADR-075) + `total` = ทุกสถานะ */
export type OrderStatusCounts = Record<OrderStatus, number> & { total: number };

/** response ของ `GET /orders` — envelope list กลาง (`ApiListResponse`) + `statusCounts` ระดับบนสุด (แบบ `DonationListResponse`) */
export interface OrderListResponse extends ApiListResponse<OrderListItemView> {
  statusCounts: OrderStatusCounts;
}

/** แถวในหน้า list (`GET /orders`) */
export interface OrderListItemView {
  id: string;
  orderNo: string;
  status: OrderStatus;
  donorId: string;
  /** ข้อมูลผู้บริจาค ณ ปัจจุบัน · `null` = ผู้บริจาคถูกลบ (ออเดอร์ยังเปิดดูได้ · FK RESTRICT กัน hard delete) */
  donorCode: string | null;
  donorName: string | null;
  /** snapshot ผู้รับ — แก้เฉพาะออเดอร์นี้ ไม่กระทบผู้บริจาค */
  recipientName: string;
  /** ตัวเลขล้วนขึ้นต้น 0 — แสดงด้วย `formatThaiPhone()` */
  recipientPhone: string | null;
  /** วิธีรับของที่ระลึก (คัดลอกจากรายการบริจาค · `T-288` · SV-ADR-194) — ออเดอร์ก่อน `0072`/สร้างเอง = `SHIPPING` */
  deliveryMethod: DeliveryMethod;
  /** cache บนออเดอร์ — `2 รายการ · 5 ชิ้น` */
  itemCount: number;
  totalQty: number;
  /** ขนส่งที่เลือกจากรายการ (`T-096`) · `null` = ไม่ระบุ หรือข้อความเดิมก่อน 0013 ที่ไม่อยู่ในรายการ */
  shippingCarrierId: string | null;
  /** snapshot ชื่อขนส่ง ณ ตอนเลือก — ใบแปะหน้า / list / view / ค้นหา ใช้ข้อความนี้ (ไม่เปลี่ยนตามการแก้ชื่อในรายการ) */
  shippingCarrier: string | null;
  trackingNo: string | null;
  labelPrintedAt: string | null;
  labelPrintCount: number;
  /**
   * เวลาเข้าแต่ละขั้น (SV-ADR-074) — `null` = ยังไม่ถึง/ข้ามขั้น/ถูกล้างเพราะย้อนสถานะ (ย้อนไป X = ล้างเวลาของขั้นหลัง X) ·
   * ไป `CANCELLED` ไม่ล้างเวลาเดิม · ออกจาก `CANCELLED` = ล้าง `cancelledAt` + `cancelReason` (ประวัติอยู่ใน audit)
   */
  confirmedAt: string | null;
  /** เข้าสถานะเตรียมจัดส่ง — migration `0021` (`T-110`) */
  preparingAt: string | null;
  shippedAt: string | null;
  /** เข้าสถานะรอเข้ามารับ (รับเอง) — migration `0073` (`T-297` · SV-ADR-197) */
  awaitingPickupAt: string | null;
  /** เข้าสถานะรับสินค้าแล้ว — migration `0021` (`T-110`) */
  receivedAt: string | null;
  /** เข้าสถานะเสร็จสิ้น (สุดท้ายถาวร) — migration `0055` (`T-202` · SV-ADR-149) */
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  /**
   * รายการบริจาคที่ออเดอร์นี้ออกมาจาก (`orders.source_donation_id` · `T-108` · SV-ADR-072) — ตั้งตอนสร้าง แก้ไม่ได้ · `null` = สร้างจากเมนูออเดอร์
   * ออเดอร์ที่ยังไม่ยกเลิก = ออเดอร์ active ของรายการนั้น (รายการเป็น `ORDERED` ⇔ มี ≥ 1 ใบ · แยกหลายใบได้ `T-113`) · ยกเลิกแล้วยังเก็บไว้เป็นประวัติ · ลบออเดอร์ที่มีค่านี้ไม่ได้ (409 `ORDER_LINKED_TO_DONATION`)
   */
  sourceDonation: OrderSourceDonationRef | null;
  /** ชุดนำเข้า (`orders.import_batch_id` · `SV-CR-035` §3) — มีค่า = ป้าย "นำเข้า" (ออเดอร์จากการนำเข้ารายการบริจาคเก่า) · `null` = สร้างในระบบ */
  importBatchId: string | null;
  /**
   * ออเดอร์ร่าง "รอของเข้า" (Pre-order · SV-ADR-098 · `T-142`) — `true` เฉพาะ `DRAFT` ที่มีสินค้าในใบซึ่ง Σ จำนวนของใบ > คงเหลือจริง (ยืนยันตอนนี้ = `STOCK_INSUFFICIENT`) ·
   * สถานะอื่น = `false` · คำนวณต่อหน้าจาก SQL กลาง (ตรงกับ `?stock=SHORT` และ Dashboard) · list เท่านั้น
   */
  awaitingStock: boolean;
  /**
   * ของในใบแบบย่อ — ชื่อ ณ ตอนสั่ง (`order_items.souvenir_name`) × จำนวน + หน่วย เรียงตามลำดับในใบ (`SV-CR-013` · `T-161`) ·
   * query เดียวต่อหน้า · list เท่านั้น (หน้า view ใช้ `items` ตัวเต็ม) — การ์ดออเดอร์ในแผงผู้บริจาคของหน้า Chat
   */
  itemLines: OrderLabelItem[];
}

/** รายการบริจาคต้นทางของออเดอร์ — list/view แสดง "อ้างอิง DON…" (ลิงก์ `/donations/[id]`) + สถานะรายการบริจาคปัจจุบัน */
export interface OrderSourceDonationRef {
  id: string;
  donationNo: string;
  status: DonationStatus;
  /** รายการบริจาคถูกลบ (soft · หลังยกเลิกออเดอร์แล้ว) — แสดงเลขอย่างเดียวไม่ทำลิงก์ */
  deleted: boolean;
  /**
   * ชุดที่ออกพร้อมกัน (`T-113` · SV-ADR-077 · `0024`) — `batchNo` = ครั้งที่ออกออเดอร์จากรายการนั้น (1, 2, …) · `splitNo`/`splitTotal` = ใบที่ k จาก N ใบของชุด ·
   * ออกแบบไม่แยก = 1/1 · หน้าเว็บแสดง "แยก k/N" เมื่อ `splitTotal` > 1 · ยอดบริจาคของใบที่แยก = ยอดของทั้งรายการ (ไม่คิดงบคงเหลือต่อใบ)
   */
  batchNo: number;
  splitNo: number;
  splitTotal: number;
}

/** ออเดอร์อื่นในชุดเดียวกัน (`OrderView.siblings` · `T-113`) — รวมใบที่ยกเลิกแล้ว (ติดสถานะ) */
export interface OrderSplitSiblingView {
  id: string;
  orderNo: string;
  status: OrderStatus;
  splitNo: number;
  recipientName: string;
  totalQty: number;
}

/** แบบฟอร์มที่อยู่ผู้รับ (`OrderView.recipientStructuredAddress`) — รูปเดียวกับ `DonorAddressView` (ชื่อพื้นที่ th/en) ไม่รวม `format`/`text` */
export type OrderRecipientStructuredAddressView = Omit<DonorAddressView, 'format' | 'text'>;

/** หน้า view (`GET /orders/:id`) — ปุ่มที่ทำได้ = `orderTransitionsFor(status, deliveryMethod)` · ส่วนที่แก้ได้ = `ORDER_EDITABLE_SECTIONS[status]` (ไม่ส่งซ้ำ) */
export interface OrderView extends Omit<OrderListItemView, 'awaitingStock' | 'itemLines'> {
  /** สถานะผู้บริจาค ณ ปัจจุบัน (badge เตือนเมื่อ `SUSPENDED`) · `null` = ถูกลบ */
  donorStatus: DonorStatus | null;
  /** ข้อความล้วน — เก็บทุกรูปแบบ (`STRUCTURED` = ข้อความที่ API แปลงจากแบบฟอร์ม) · ใบแปะหน้า/list/ค้นหาใช้ตัวนี้ */
  recipientAddress: string | null;
  /** รูปแบบที่อยู่ของออเดอร์ (SV-ADR-057) — `null` = ออเดอร์ก่อน migration `0011` (ถือเป็น `TEXT` · แปลงภายหลังได้) */
  recipientAddressFormat: DonorAddressFormat | null;
  /** แบบฟอร์มที่บันทึกไว้ — มีค่าเฉพาะ `STRUCTURED` ที่กรอกแล้ว · `STRUCTURED` + `null` = ไม่มีที่อยู่ · `TEXT` = `null` เสมอ */
  recipientStructuredAddress: OrderRecipientStructuredAddressView | null;
  /** วิธีรับของที่ระลึก + ข้อมูลรับเอง (snapshot · `T-288`) */
  delivery: DeliveryView;
  note: string | null;
  cancelReason: string | null;
  items: OrderItemView[];
  /** Σ `lineTotal` (สตางค์ · `sumSouvenirValue`) — `"1440.00"` · ไม่มีรายการ = `"0.00"` */
  totalValue: string;
  /** Σ `lineDonationThreshold` (สตางค์ · integer — ไม่ผ่าน float) — `"4502.00"` · ไม่มีรายการ = `"0.00"` · T-099 */
  totalDonationThreshold: string;
  /**
   * ยอดบริจาคและหลักฐานการโอน (`T-105` · SV-ADR-069 · `0018`) — ชุดเดียวกับ `DonationView` (`amount`/`donationDate`/`slipFiles`/`slipNote`) ·
   * ตั้งแต่ `T-117` (SV-ADR-079) = snapshot จากรายการบริจาคที่อ้างอิง (`sourceDonation`) เท่านั้น · ไม่มีอ้างอิงแต่มีค่า = ข้อมูลเดิมที่กรอกเองก่อน `T-117` (อ่านอย่างเดียว)
   * ยอด `"1500.00"` / วันที่ `YYYY-MM-DD` มาคู่กัน (`null` ทั้งคู่ = ไม่ระบุ) · งบของที่ระลึก = ยอด − `totalDonationThreshold` (เตือนเท่านั้น)
   */
  donationAmount: string | null;
  donationDate: string | null;
  /** ไฟล์หลักฐานการโอน ≤ `PAYMENT_SLIP_FILES_MAX` (`order_slip_files` · `0023`) เรียงตามลำดับอัปโหลด/คัดลอก · `[]` = ไม่มี */
  slipFiles: PaymentSlipFileView[];
  /** หมายเหตุหลักฐานการโอน ≤ `DONATION_SLIP_NOTE_MAX_LENGTH` · `null` = ไม่มี (มีได้แม้ไม่มีไฟล์) */
  slipNote: string | null;
  createdBy: OrderActorView | null;
  updatedBy: OrderActorView | null;
  /** ใบอื่นในชุดแยกเดียวกัน (`sourceDonation.batchNo` เดียวกัน · ไม่รวมใบนี้ · เรียง `splitNo`) · ไม่ได้แยก/ไม่ได้ออกจากรายการบริจาค = `[]` (`T-113`) */
  siblings: OrderSplitSiblingView[];
  /** คะแนนความพึงพอใจที่ผู้รับให้ทาง LINE OA (`SV-CR-012` · SV-ADR-106) · ยังไม่ให้ = `null` */
  rating: OrderRatingView | null;
  /** พัสดุที่ผูกออเดอร์นี้ (เมนูข้อมูลพัสดุ · `SV-CR-036` §6 · `T-337`) เรียงผูกก่อน→หลัง · ไม่มี = `[]` — แสดงการ์ด "ข้อมูลพัสดุ" */
  parcels: OrderParcelView[];
}

/**
 * ผู้รับ + ที่อยู่จัดส่ง (snapshot) ชุดเดียวกับ `OrderView` — ใช้ร่วมกับรายการบริจาค (`DonationView` · SV-ADR-065 · `T-101`)
 * หน้าเว็บใช้ตั้งค่าเริ่มต้นของ `RecipientSection` ได้จากทั้ง 2 view
 */
export type OrderRecipientView = Pick<
  OrderView,
  'recipientName' | 'recipientPhone' | 'recipientAddress' | 'recipientAddressFormat' | 'recipientStructuredAddress'
>;

/** ผู้รับบนใบแปะหน้า — `addressLines` แยกบรรทัดแล้ว (หน้าเว็บตัดที่ `ORDER_LABEL_ADDRESS_MAX_LINES`) */
export interface OrderLabelRecipient {
  name: string;
  phone: string | null;
  addressLines: string[];
}

export interface OrderLabelItem {
  name: string;
  qty: number;
  unit: string | null;
}

/** 1 ออเดอร์ = 1 ดวง (`GET /orders/labels?ids=`) */
export interface OrderLabelView {
  id: string;
  orderNo: string;
  status: OrderStatus;
  createdAt: string;
  recipient: OrderLabelRecipient;
  /**
   * ออเดอร์ "เข้ามารับเอง" (`T-288` · SV-ADR-194) — ดวงแสดงข้อมูลรับเองแทนที่อยู่ · `null`/ไม่มี = จัดส่ง (ที่อยู่ตามเดิม)
   */
  pickup?: OrderLabelPickup | null;
  items: OrderLabelItem[];
  itemCount: number;
  totalQty: number;
}

/** ข้อมูลรับเองบนดวงใบแปะหน้า (snapshot ของออเดอร์) */
export interface OrderLabelPickup {
  locationName: string | null;
  timeSlot: string | null;
  /** วันที่เข้ามารับ `YYYY-MM-DD` (`T-294` · ดวงแสดงบรรทัด "รับ <วัน> · <ช่วงเวลา>" `T-300`) · ไม่ระบุ = `null` */
  date?: string | null;
}

/** ออเดอร์ที่ถูกข้ามตอนพิมพ์ — `CANCELLED` / `COMPLETED` (มีค่าครบ · SV-ADR-149) · ไม่พบ/ถูกลบ = `orderNo`/`status` เป็น `null` (หน้าพิมพ์แสดง `#id`) */
export interface OrderLabelSkipped {
  id: string;
  orderNo: string | null;
  status: OrderStatus | null;
}

/** response ของ `GET /orders/labels?ids=1,2,3` — `labels` เรียงตามลำดับ `ids` ที่ส่ง · ≤ `ORDER_LABELS_MAX` */
export interface OrderLabelsResponse {
  labels: OrderLabelView[];
  skipped: OrderLabelSkipped[];
  settings: OrderLabelSettings;
}

// ── input ─────────────────────────────────────────────────────────────────────────────────────

/** 1 รายการใน body — ห้ามซ้ำ `souvenirId` ในออเดอร์เดียว (422 `ORDER_ITEM_DUPLICATE`) · ลำดับใน array = `sortOrder` */
export interface OrderItemInput {
  souvenirId: string;
  /** ≥ 1 */
  qty: number;
  note?: string;
}

/**
 * แบบฟอร์มที่อยู่ผู้รับ (`recipient.structuredAddress`) — `subdistrictId` เป็นแหล่งความจริง (API หาอำเภอ/จังหวัดเอง ·
 * `districtId`/`provinceId` ส่งมาได้เพื่อตรวจว่าตรงกับตำบล) · `postcode` ว่าง = ของตำบล · ทุกช่อง `''` = ไม่มีที่อยู่
 */
export interface OrderRecipientStructuredInput {
  addressLine: string;
  subdistrictId: string;
  districtId?: string;
  provinceId?: string;
  postcode?: string;
}

/**
 * ผู้รับ — ไม่ส่งตอนสร้าง = คัดลอกจากผู้บริจาค (ชื่อ · เบอร์ · รูปแบบ + ชุดที่ใช้งานของที่อยู่) · `''` = ล้างเบอร์/ที่อยู่
 * ที่อยู่ตาม `addressFormat` (SV-ADR-057):
 * - `STRUCTURED` → ตรวจแบบฟอร์ม **ครบ** แบบชุดที่ใช้งานของผู้บริจาค (422 `recipient.addressLine` / `recipient.subdistrictId` / `recipient.postcode` …) ·
 *   API สร้างข้อความเองด้วย `recipientAddressText` (`address` ที่ส่งมาไม่ถูกใช้) · แบบฟอร์มว่างทั้งหมด = ไม่มีที่อยู่ (รูปแบบยังเป็น `STRUCTURED`)
 * - `TEXT` หรือไม่ส่ง (client เดิม) → ใช้ `address` · ช่องแบบฟอร์มถูกล้าง · PATCH ที่ไม่ส่งทั้ง `addressFormat` และ `address` = ไม่แตะที่อยู่
 */
export interface OrderRecipientInput {
  name: string;
  /** รับรูปแบบที่ผู้ใช้พิมพ์ · API normalize แบบผู้บริจาค */
  phone?: string;
  /** ข้อความ — ใช้เมื่อ `addressFormat` เป็น `TEXT`/ไม่ส่ง */
  address?: string;
  addressFormat?: DonorAddressFormat;
  /** ใช้เมื่อ `addressFormat` = `STRUCTURED` (ไม่ส่ง = ว่าง) */
  structuredAddress?: OrderRecipientStructuredInput;
}

/** body ของ `POST /orders` — ได้ `DRAFT` · `confirm: true` = สร้างแล้วยืนยัน (ตัดสต็อก) ใน transaction เดียว · ยอด/หลักฐานการโอนมาจาก `sourceDonationId` เท่านั้น (`T-117`) */
export interface OrderCreateInput {
  donorId: string;
  recipient?: OrderRecipientInput;
  items: OrderItemInput[];
  note?: string;
  /** ขนส่งจากรายการ (`GET /shipping-carriers/options`) · ไม่ส่ง = ไม่เปลี่ยน · `null` = ล้าง (id + ชื่อ) · id ที่ปิดใช้งาน/ไม่พบ = 422 `field: 'carrierId'` (ยกเว้นเท่ากับค่าปัจจุบันของออเดอร์) */
  carrierId?: string | null;
  trackingNo?: string;
  /** อ้างอิงรายการบริจาค (`T-117`) — กติกาเดียวกับ `OrderUpdateInput.sourceDonationId` */
  sourceDonationId?: string;
  confirm?: boolean;
  /**
   * เชื่อมข้อมูลพัสดุ (`SV-CR-037` §6 · SV-ADR-216) — id พัสดุจาก `GET /parcels/lookup` · transaction เดียวกับคำขอนี้: ผูกพัสดุ + เลขพัสดุ/ขนส่งของออเดอร์ = ของพัสดุ (ทับค่าเดิม) ·
   * ต้องมีสิทธิ์ `parcels` ≥ MAINTAIN (403) · ส่งคู่ `trackingNo`/`carrierId` = 422 `{ field: 'parcelId', reason: 'CONFLICT' }` ·
   * ไม่ `confirm` (ร่าง) = ผูกไม่ได้ → 409 `PARCEL_ORDER_NOT_LINKABLE` · ออเดอร์หลังเขียนผูกไม่ได้ (รับเอง/…) = 409 `PARCEL_ORDER_NOT_LINKABLE` · พัสดุผูกออเดอร์อื่น = 409 `PARCEL_ALREADY_LINKED` · ไม่พบ = 404 `PARCEL_NOT_FOUND`
   */
  parcelId?: string;
}

/**
 * body ของ `PATCH /orders/:id` — ส่งได้เฉพาะช่องของส่วนที่แก้ได้ในสถานะปัจจุบัน (`ORDER_EDITABLE_SECTIONS` · SV-ADR-074):
 * `items` → `items` · `sourceDonationId` → `donation` · `recipient` → `recipient` · `carrierId`/`trackingNo` → `shipping` · `note` → `note`
 * ส่งช่องของส่วนที่ล็อก (แม้ค่าเท่าเดิม) → 409 `ORDER_NOT_EDITABLE` `{ status, section }` · สถานะที่ไม่มีส่วนแก้ได้ → 409 `{ status }` · ตรวจซ้ำใต้ล็อก
 * `items` (เฉพาะ `DRAFT`): แทนทั้งชุด · snapshot ค่าปัจจุบันของสินค้าใหม่ทุกแถว · ไม่แตะสต็อก (ตัดตอนเข้าสถานะถือของ)
 */
export interface OrderUpdateInput {
  recipient?: OrderRecipientInput;
  /**
   * วิธีรับ + รายละเอียดรับเอง (ส่วน `delivery` · `T-298` · SV-ADR-197) — `DeliveryInput` เดิมของรายการบริจาค ตรวจแบบช่องทาง CMS (สถานที่/ช่วงเวลา/วันปิด/วันหยุด · ค่าเดิมส่งซ้ำได้ · 422 `delivery.*`) ·
   * `method` ≠ ค่าเดิม ได้เฉพาะ `canChangeOrderDeliveryMethod` (`DRAFT` `CONFIRMED`) อื่น → 409 `ORDER_DELIVERY_METHOD_LOCKED` `{ status, method }` (ตรวจก่อนล็อกส่วน + ซ้ำใต้ล็อก) ·
   * วิธีเดิม = แก้รายละเอียดได้ในสถานะที่ส่วน `delivery` แก้ได้ (`AWAITING_PICKUP` ด้วย) · เป็นรับเอง = ที่อยู่ผู้รับคงไว้ในแถว (ไม่ลบ) · เป็นจัดส่ง = ล้างข้อมูลรับเอง ·
   * ไม่แตะสต็อก · ออเดอร์ที่ออกจากรายการบริจาค = แก้ที่ออเดอร์เท่านั้น (รายการบริจาคไม่เปลี่ยน)
   */
  delivery?: DeliveryInput;
  items?: OrderItemInput[];
  note?: string;
  /** ขนส่งจากรายการ (`GET /shipping-carriers/options`) · ไม่ส่ง = ไม่เปลี่ยน · `null` = ล้าง (id + ชื่อ) · id ที่ปิดใช้งาน/ไม่พบ = 422 `field: 'carrierId'` (ยกเว้นเท่ากับค่าปัจจุบันของออเดอร์) */
  carrierId?: string | null;
  trackingNo?: string;
  /**
   * อ้างอิงรายการบริจาค (`T-117` · SV-ADR-079 · ส่วน `donation`) — id ของรายการ `CONFIRMED` ที่ไม่มีออเดอร์ active · ต้องมีสิทธิ์ `donations` MAINTAIN (ไม่มี → 403) ·
   * ไม่พบ/ถูกลบ → 404 · สถานะอื่น/มีออเดอร์แล้ว → 409 `DONATION_STATUS_INVALID` `{ from, to: 'ORDERED' }` · ผู้บริจาคไม่ตรงออเดอร์ → 422 `{ field: 'sourceDonationId', reason: 'DONOR_MISMATCH' }` ·
   * ออเดอร์มีอ้างอิงแล้ว → 409 `ORDER_DONATION_ALREADY_LINKED` · ไม่ใช่ `DRAFT` → 409 `ORDER_NOT_EDITABLE` `{ status, section: 'donation' }`
   * ผล (transaction เดียวกับการบันทึก): คัดลอกยอด/วันที่/หมายเหตุสลิป + ไฟล์หลักฐานทุกไฟล์ (แทนไฟล์เดิมของออเดอร์) · ชุดใหม่ 1/1 · รายการบริจาค → `ORDERED`
   * ของที่ระลึกของออเดอร์ = `items` ที่ส่งมา (ไม่บังคับให้เท่ารายการบริจาค) · ยอด/วันที่/หมายเหตุสลิปส่งเองไม่ได้ → 422 `{ field, reason: 'FROM_DONATION_ONLY' }`
   */
  sourceDonationId?: string;
  /**
   * เชื่อมข้อมูลพัสดุ (ส่วน `shipping` · `SV-CR-037` §6 · SV-ADR-216) — id พัสดุจาก `GET /parcels/lookup` · transaction เดียวกับคำขอนี้: ผูกพัสดุ + เลขพัสดุ/ขนส่งของออเดอร์ = ของพัสดุ (ทับค่าเดิม) ·
   * ต้องมีสิทธิ์ `parcels` ≥ MAINTAIN (403) · ส่งคู่ `trackingNo`/`carrierId` = 422 `{ field: 'parcelId', reason: 'CONFLICT' }` ·
   * ออเดอร์หลังเขียนผูกไม่ได้ (ร่าง/รับเอง/…) = 409 `PARCEL_ORDER_NOT_LINKABLE` · พัสดุผูกออเดอร์อื่น = 409 `PARCEL_ALREADY_LINKED` · ไม่พบ = 404 `PARCEL_NOT_FOUND`
   */
  parcelId?: string;
}

/**
 * body ของ `POST /orders/:id/status` (SV-ADR-074) — เปลี่ยน/ย้อนสถานะตาม `canTransition(from, to, deliveryMethod)` (ไม่ผ่าน → 409 `ORDER_STATUS_INVALID` `{ from, to, method }`) ใน transaction เดียว:
 * สต็อกตาม `ORDER_STOCK_HELD_STATUSES` · เวลาตาม `orderStatusFlow(deliveryMethod)` · ผูกรายการบริจาค (`T-113` · SV-ADR-077): ไป `CANCELLED` = ใบสุดท้ายที่ active → รายการกลับ `CONFIRMED` ·
 * ยังมีใบ active อื่น → รายการคง `ORDERED` · ออกจาก `CANCELLED` (มี `sourceDonation`) = รายการ `CONFIRMED` ไม่มีใบ active → `ORDERED` · รายการ `ORDERED` ที่ใบ active
 * ทั้งหมดอยู่ชุด (`batchNo`) เดียวกับใบนี้ → กลับเข้าชุด (รายการไม่เปลี่ยน) · อื่น ๆ (ชุดอื่น/ถูกลบ/สถานะอื่น) → 409 `ORDER_DONATION_RELINK_CONFLICT`
 * ทางลัดเดิม `/confirm` (→ CONFIRMED) · `/ship` (→ SHIPPED · `OrderShipInput`) · `/cancel` (→ CANCELLED · `OrderCancelInput`) เรียกตัวเดียวกัน
 */
export interface OrderStatusChangeInput extends OrderStatusOtpProof {
  status: OrderStatus;
  /** บังคับเมื่อ `status = CANCELLED` (≤ `ORDER_CANCEL_REASON_MAX_LENGTH` · ช่องว่างล้วน → 422 `{ field: 'reason', reason: 'REQUIRED' }`) · สถานะอื่นส่งมา → 422 `STATUS_MISMATCH` */
  reason?: string;
  /** ใช้ได้เมื่อ `status` ∈ `ORDER_SHIPPING_INPUT_STATUSES` (กติกาเดียวกับ `OrderShipInput`) · สถานะอื่นส่งมา → 422 `{ field: 'carrierId', reason: 'STATUS_MISMATCH' }` */
  carrierId?: string | null;
  /** ใช้ได้เมื่อ `status` ∈ `ORDER_SHIPPING_INPUT_STATUSES` · `''` = ล้าง · สถานะอื่นส่งมา → 422 `{ field: 'trackingNo', reason: 'STATUS_MISMATCH' }` */
  trackingNo?: string;
  /**
   * เชื่อมข้อมูลพัสดุ (ปลายทางต้องอยู่ใน `ORDER_SHIPPING_INPUT_STATUSES` · อื่น 422 `STATUS_MISMATCH` · `SV-CR-037` §6 · SV-ADR-216) — id พัสดุจาก `GET /parcels/lookup` · transaction เดียวกับคำขอนี้: ผูกพัสดุ + เลขพัสดุ/ขนส่งของออเดอร์ = ของพัสดุ (ทับค่าเดิม) ·
   * ต้องมีสิทธิ์ `parcels` ≥ MAINTAIN (403) · ส่งคู่ `trackingNo`/`carrierId` = 422 `{ field: 'parcelId', reason: 'CONFLICT' }` ·
   * ออเดอร์หลังเขียนผูกไม่ได้ (ร่าง/รับเอง/…) = 409 `PARCEL_ORDER_NOT_LINKABLE` · พัสดุผูกออเดอร์อื่น = 409 `PARCEL_ALREADY_LINKED` · ไม่พบ = 404 `PARCEL_NOT_FOUND`
   */
  parcelId?: string;
}

/** body ของ `POST /orders/:id/ship` (ทางลัดของ `/status` → `SHIPPED`) — ไม่บังคับเลขพัสดุ (ส่งเองได้) */
export interface OrderShipInput extends OrderStatusOtpProof {
  /** ขนส่งจากรายการ (`GET /shipping-carriers/options`) · ไม่ส่ง = ไม่เปลี่ยน · `null` = ล้าง (id + ชื่อ) · id ที่ปิดใช้งาน/ไม่พบ = 422 `field: 'carrierId'` (ยกเว้นเท่ากับค่าปัจจุบันของออเดอร์) */
  carrierId?: string | null;
  trackingNo?: string;
}

/** body ของ `POST /orders/:id/cancel` (ทางลัดของ `/status` → `CANCELLED`) — เหตุผลบังคับ ≤ `ORDER_CANCEL_REASON_MAX_LENGTH` */
export interface OrderCancelInput extends OrderStatusOtpProof {
  reason: string;
}


/** body ของ `POST /orders/labels/printed` — หน้าพิมพ์ส่งหลัง `afterprint` (MAINTAIN) → `labelPrintedAt = now` · `labelPrintCount += 1` */
export interface OrderLabelsPrintedInput {
  ids: string[];
}

// ── แจ้งเตือนผู้บริจาคทาง LINE เมื่อออเดอร์เปลี่ยนสถานะ (`SV-CR-038` §9 · SV-ADR-222 · `T-356`) ─────────────────────────────

/** ความยาวสูงสุดของข้อความต่อสถานะ (ตัวอักษร · ก่อนแทนตัวแปร) */
export const ORDER_LINE_NOTIFY_MESSAGE_MAX = 500;

/**
 * ตัวแปรในข้อความ — `{name}` ชื่อผู้บริจาค · `{orderNo}` เลขที่ออเดอร์ · `{status}` ชื่อสถานะแบบที่ผู้บริจาคเห็น (`ORDER_LINE_NOTIFY_STATUS_LABELS`) ·
 * `{trackingNo}` เลขพัสดุ · `{carrier}` ขนส่ง · `{pickupDate}` วันที่นัดรับ (+ ช่วงเวลา) · `{pickupPlace}` สถานที่รับ ·
 * ไม่มีชื่อหน่วยงานในระบบ (มีแต่ชื่อระบบ) จึงไม่มี `{orgName}` · ค่าว่าง = ตัดทั้งบรรทัด (`renderOrderLineNotifyMessage`)
 */
export const ORDER_LINE_NOTIFY_PLACEHOLDERS = ['name', 'orderNo', 'status', 'trackingNo', 'carrier', 'pickupDate', 'pickupPlace'] as const;
export type OrderLineNotifyPlaceholder = (typeof ORDER_LINE_NOTIFY_PLACEHOLDERS)[number];
export type OrderLineNotifyValues = Readonly<Record<OrderLineNotifyPlaceholder, string | null>>;

/** ค่าของ 1 สถานะ — `enabled` = ส่งเมื่อออเดอร์**เข้า**สถานะนี้ · `message` = ข้อความ (มีตัวแปรได้) */
export interface OrderLineNotifyRule {
  enabled: boolean;
  message: string;
}
/** ค่าของ `order.lineNotify` หลังอ่าน/ตรวจ — ครบทุก `OrderStatus` เสมอ */
export type OrderLineNotifySettings = Record<OrderStatus, OrderLineNotifyRule>;

/** ลำดับแถวในหน้าตั้งค่า = ลำดับ `OrderStatus` (ลำดับเดียวกับแท็บ/สีสถานะ) */
export const ORDER_LINE_NOTIFY_STATUSES: readonly OrderStatus[] = ALL_ORDER_STATUSES;

/** ชื่อสถานะที่ผู้บริจาคเห็น (หัวการ์ด + `{status}`) — ตรงกับป้ายขั้นของหน้า LINE OA (`liff.order.stage` ภาษาไทย) */
export const ORDER_LINE_NOTIFY_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  DRAFT: 'รอเจ้าหน้าที่ยืนยัน',
  CONFIRMED: 'ยืนยันแล้ว',
  PREPARING: 'กำลังจัดเตรียม',
  SHIPPED: 'จัดส่งแล้ว',
  AWAITING_PICKUP: 'รอเข้ามารับ',
  RECEIVED: 'ได้รับแล้ว',
  COMPLETED: 'เสร็จสิ้น',
  CANCELLED: 'ยกเลิกแล้ว',
};

/** ข้อความเริ่มต้นของระบบต่อสถานะ (ไม่มีแถว/ค่าเสีย/ช่องว่าง = ใช้ตัวนี้ · ปุ่ม "คืนค่าข้อความเริ่มต้น") */
export const ORDER_LINE_NOTIFY_DEFAULT_MESSAGES: Readonly<Record<OrderStatus, string>> = {
  DRAFT: 'เรียน คุณ{name}\nได้รับคำขอของที่ระลึก ออเดอร์ {orderNo} แล้ว เจ้าหน้าที่จะตรวจสอบและยืนยันโดยเร็ว',
  CONFIRMED: 'เรียน คุณ{name}\nออเดอร์ {orderNo} ได้รับการยืนยันแล้ว และกำลังเตรียมของที่ระลึกให้',
  PREPARING: 'เรียน คุณ{name}\nออเดอร์ {orderNo} กำลังจัดเตรียมของที่ระลึกเพื่อจัดส่ง',
  SHIPPED: 'เรียน คุณ{name}\nออเดอร์ {orderNo} จัดส่งแล้ว\nขนส่ง: {carrier}\nเลขพัสดุ: {trackingNo}\nได้รับของแล้ว กรุณากดยืนยันรับของในหน้าออเดอร์',
  AWAITING_PICKUP: 'เรียน คุณ{name}\nของที่ระลึกของออเดอร์ {orderNo} พร้อมให้เข้ามารับแล้ว\nสถานที่: {pickupPlace}\nวันที่นัดรับ: {pickupDate}',
  RECEIVED: 'เรียน คุณ{name}\nออเดอร์ {orderNo} ได้รับของเรียบร้อยแล้ว ขอบคุณที่ร่วมบริจาค',
  COMPLETED: 'เรียน คุณ{name}\nออเดอร์ {orderNo} เสร็จสิ้นแล้ว ขอบคุณที่ร่วมบริจาค',
  CANCELLED: 'เรียน คุณ{name}\nออเดอร์ {orderNo} ถูกยกเลิกแล้ว หากมีข้อสงสัย ติดต่อเจ้าหน้าที่ได้ทางแชทนี้',
};

/** ป้ายปุ่มของการ์ด (≤ 20 ตัวอักษรตามเพดานของ LINE) — เปิดหน้า detail ออเดอร์บนหน้า LINE OA */
export const ORDER_LINE_NOTIFY_BUTTON_LABEL = 'ดูออเดอร์';

/** `payload.card` ของข้อความ `CARD` ในห้อง Chat ที่ระบบส่งแจ้งสถานะออเดอร์ (แบบการ์ดของระบบลูก · `ChatCardPayload.card`) */
export const ORDER_LINE_NOTIFY_CARD_KIND = 'ORDER_STATUS';

/** ทุกสถานะปิด + ข้อความเริ่มต้น (= ไม่มีแถว/ค่าเสีย) */
export function defaultOrderLineNotify(): OrderLineNotifySettings {
  return Object.fromEntries(
    ALL_ORDER_STATUSES.map((status) => [status, { enabled: false, message: ORDER_LINE_NOTIFY_DEFAULT_MESSAGES[status] }]),
  ) as OrderLineNotifySettings;
}

/** `details.reason` ของ 422 ตอนบันทึก `order.lineNotify` (`details { field, reason, status, detail? }`) */
export const OrderLineNotifyProblem = {
  /** ไม่ใช่ object */
  NOT_OBJECT: 'NOT_OBJECT',
  /** key ไม่ใช่ `OrderStatus` */
  UNKNOWN_STATUS: 'UNKNOWN_STATUS',
  /** ค่าของสถานะไม่ใช่ `{ enabled: boolean, message?: string }` */
  INVALID_ENTRY: 'INVALID_ENTRY',
  /** เปิดแต่ข้อความว่าง */
  REQUIRED: 'REQUIRED',
  /** ยาวเกิน `ORDER_LINE_NOTIFY_MESSAGE_MAX` (`detail` = เพดาน) */
  TOO_LONG: 'TOO_LONG',
  /** มี `{ตัวแปร}` ที่ไม่รู้จัก (`detail` = ตัวแรกที่ผิด เช่น `{foo}`) */
  UNKNOWN_PLACEHOLDER: 'UNKNOWN_PLACEHOLDER',
} as const;
export type OrderLineNotifyProblem = (typeof OrderLineNotifyProblem)[keyof typeof OrderLineNotifyProblem];

export type OrderLineNotifyValidation =
  | { ok: true; value: OrderLineNotifySettings }
  | { ok: false; reason: OrderLineNotifyProblem; status: string | null; detail?: string | number };

const LINE_NOTIFY_PLACEHOLDER_PATTERN = /\{([^{}]*)\}/g;

function plainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * ปัญหาของข้อความ 1 สถานะ (หน้าเว็บแสดงใต้ช่องทันที · API ตรวจซ้ำ) — ว่าง: เปิด = `REQUIRED` · ปิด = ใช้ได้ (เก็บเป็นข้อความเริ่มต้น) ·
 * ยาวเกิน = `TOO_LONG` · ตัวแปรนอก `ORDER_LINE_NOTIFY_PLACEHOLDERS` = `UNKNOWN_PLACEHOLDER` (ตรวจแม้ปิด — ข้อความที่เก็บต้องส่งได้เสมอ)
 */
export function orderLineNotifyMessageProblem(
  message: string,
  enabled: boolean,
): { reason: OrderLineNotifyProblem; detail?: string | number } | null {
  const text = message.trim();
  if (!text) return enabled ? { reason: OrderLineNotifyProblem.REQUIRED } : null;
  if (text.length > ORDER_LINE_NOTIFY_MESSAGE_MAX) return { reason: OrderLineNotifyProblem.TOO_LONG, detail: ORDER_LINE_NOTIFY_MESSAGE_MAX };
  for (const match of text.matchAll(LINE_NOTIFY_PLACEHOLDER_PATTERN)) {
    if (!(ORDER_LINE_NOTIFY_PLACEHOLDERS as readonly string[]).includes(match[1].trim())) {
      return { reason: OrderLineNotifyProblem.UNKNOWN_PLACEHOLDER, detail: match[0] };
    }
  }
  return null;
}

/**
 * ตรวจค่าที่จะบันทึก (`PATCH /settings/order` · ตัวเดียวกับหน้าเว็บ) — สถานะที่ไม่ส่ง = ปิด + ข้อความเริ่มต้น · ข้อความ trim ·
 * ปิดและว่าง = เก็บข้อความเริ่มต้น · ผล = ครบทุกสถานะเสมอ
 */
export function validateOrderLineNotify(incoming: unknown): OrderLineNotifyValidation {
  if (!plainObject(incoming)) return { ok: false, reason: OrderLineNotifyProblem.NOT_OBJECT, status: null };
  const value = defaultOrderLineNotify();
  for (const [key, entry] of Object.entries(incoming)) {
    if (!ALL_ORDER_STATUSES.includes(key as OrderStatus)) return { ok: false, reason: OrderLineNotifyProblem.UNKNOWN_STATUS, status: key };
    const status = key as OrderStatus;
    if (!plainObject(entry) || typeof entry.enabled !== 'boolean' || (entry.message !== undefined && typeof entry.message !== 'string')) {
      return { ok: false, reason: OrderLineNotifyProblem.INVALID_ENTRY, status };
    }
    const message = typeof entry.message === 'string' ? entry.message.trim() : '';
    const problem = orderLineNotifyMessageProblem(message, entry.enabled);
    if (problem) return { ok: false, reason: problem.reason, status, ...(problem.detail !== undefined ? { detail: problem.detail } : {}) };
    value[status] = { enabled: entry.enabled, message: message || ORDER_LINE_NOTIFY_DEFAULT_MESSAGES[status] };
  }
  return { ok: true, value };
}

/**
 * อ่านค่าที่เก็บไว้แบบทนค่าเสีย (API ก่อนส่ง · หน้าตั้งค่า) — ไม่มีแถว/`null`/ไม่ใช่ object = ปิดทุกสถานะ + ข้อความเริ่มต้น ·
 * สถานะที่ค่าเสีย (ไม่ใช่ object · ข้อความผิดกติกา — แก้ตรง DB) = สถานะนั้นปิด + ข้อความเริ่มต้น · เปิดเฉพาะ `enabled === true`
 */
export function readOrderLineNotify(raw: unknown): OrderLineNotifySettings {
  const value = defaultOrderLineNotify();
  if (!plainObject(raw)) return value;
  for (const status of ALL_ORDER_STATUSES) {
    const entry = raw[status];
    if (!plainObject(entry) || (entry.message !== undefined && typeof entry.message !== 'string')) continue;
    const enabled = entry.enabled === true;
    const message = typeof entry.message === 'string' ? entry.message.trim() : '';
    if (orderLineNotifyMessageProblem(message, enabled)) continue;
    value[status] = { enabled, message: message || ORDER_LINE_NOTIFY_DEFAULT_MESSAGES[status] };
  }
  return value;
}

const THAI_SHORT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/** `YYYY-MM-DD` → `20 ธ.ค. 2569` (พ.ศ.) · รูปแบบอื่น = คืนตามเดิม */
export function orderLineNotifyDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date.trim());
  if (!match) return date.trim();
  const month = THAI_SHORT_MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${Number(match[1]) + 543}` : date.trim();
}

/** ค่าตัวแปรจากออเดอร์ (หลังเปลี่ยนสถานะ) — ช่องว่าง/ไม่มี = `null` · `{pickupDate}` = วันที่ (พ.ศ.) + ช่วงเวลา */
export function orderLineNotifyValues(order: {
  orderNo: string;
  status: OrderStatus;
  donorName: string | null;
  trackingNo: string | null;
  shippingCarrier: string | null;
  delivery?: { pickup: { date: string | null; timeSlot: string | null; locationName: string | null } | null } | null;
}): OrderLineNotifyValues {
  const text = (value: string | null | undefined) => (value ?? '').trim() || null;
  const pickup = order.delivery?.pickup ?? null;
  const date = text(pickup?.date);
  const when = [date ? orderLineNotifyDate(date) : null, text(pickup?.timeSlot)].filter(Boolean).join(' · ');
  return {
    name: text(order.donorName),
    orderNo: text(order.orderNo),
    status: ORDER_LINE_NOTIFY_STATUS_LABELS[order.status] ?? null,
    trackingNo: text(order.trackingNo),
    carrier: text(order.shippingCarrier),
    pickupDate: when || null,
    pickupPlace: text(pickup?.locationName),
  };
}

/**
 * แทนตัวแปร — **บรรทัดที่มีตัวแปรไม่มีค่า = ตัดทั้งบรรทัด** (เช่น "เลขพัสดุ: {trackingNo}" ตอนยังไม่มีเลข · ไม่เหลือ `{…}` หรือป้ายลอย) ·
 * ตัดทุกบรรทัดจนว่าง = แทนค่าว่างทั้งข้อความแล้วรวมช่องว่างซ้ำ · บรรทัดว่างติดกันเกิน 1 = เหลือ 1
 */
export function renderOrderLineNotifyMessage(template: string, values: OrderLineNotifyValues): string {
  const valueOf = (name: string) => ((values as Readonly<Record<string, string | null>>)[name.trim()] ?? '').trim();
  const kept: string[] = [];
  for (const line of template.split(/\r?\n/)) {
    let missing = false;
    const rendered = line.replace(LINE_NOTIFY_PLACEHOLDER_PATTERN, (_, name: string) => {
      const value = valueOf(name);
      if (!value) missing = true;
      return value;
    });
    if (!missing) kept.push(rendered.trimEnd());
  }
  const text = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text) return text;
  return template
    .replace(LINE_NOTIFY_PLACEHOLDER_PATTERN, (_, name: string) => valueOf(name))
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** หน้า detail ออเดอร์บนหน้า LINE OA — `https://liff.line.me/<LIFF ID>/profile/orders/<id>` · ไม่มี LIFF ID = `null` (การ์ดไม่มีปุ่ม) */
export function orderLineNotifyLiffUrl(liffId: string | null | undefined, orderId: string): string | null {
  const id = (liffId ?? '').trim();
  return id ? `https://liff.line.me/${encodeURIComponent(id)}/profile/orders/${encodeURIComponent(orderId)}` : null;
}
