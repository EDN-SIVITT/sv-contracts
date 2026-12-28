import type { DashboardRangeView, DashboardSummaryQuery } from './dashboard';
import { DashboardActivitySource, dashboardActivitySourcesOf } from './dashboard-activity';

/**
 * Dashboard: ความเร็วในการตอบสนองผู้บริจาค (`T-303` · FT-12 `REQ-DSH-036` · SV-ADR-199) — `GET /dashboard/service-times?from&to&sources`
 * endpoint แยกจาก `/dashboard/summary` (การ์ดโหลดเองเมื่อเลื่อนถึง แบบ `T-283`) · เวลานาฬิกาจริง (รวมวันหยุด/นอกเวลา · ไม่มีปฏิทินทำการ)
 * - แต่ละขั้นนับงานที่**จบขั้นนั้น**ในช่วง (เวลาสิ้นสุดของขั้นอยู่ใน `[from, to]` ตามวันไทย) · ข้ามแถวที่เวลาขาด/ติดลบ · ไม่นับที่ลบ/ปฏิเสธ/ออเดอร์ที่ยกเลิก
 * - ช่วงก่อนหน้า = ช่วงยาวเท่ากันติดกันก่อนหน้า (`range.prevFrom`–`prevTo`) · มัธยฐาน/P90 คำนวณที่ API (ไม่พึ่งฟังก์ชันเฉพาะรุ่นของ DB)
 * - ส่วนรายการบริจาค ต้องมีสิทธิ์ `donations` อ่าน · ส่วนออเดอร์ (+ ภาพรวม) ต้องมี `orders` อ่าน · ไม่มีทั้งคู่ = 403 · ส่วนที่ไม่มีสิทธิ์ = `null`
 */

/**
 * ขั้นของงาน (key ใน `DashboardServiceTimeStat.key`) — ลำดับ = ลำดับบนหน้าเว็บ
 * S4/S5 แยกตามวิธีรับของที่ระลึก (จัดส่ง / รับเอง · SV-ADR-197) · ภาพรวม (`E2E_*`) แยกเช่นกัน
 */
export const DashboardServiceTimeStage = {
  /** S1 รับรายการ (`donations.created_at`) → ยืนยันรายการ (`reviewed_at` · สถานะยืนยันแล้ว/ออกออเดอร์แล้ว — ไม่นับปฏิเสธ) */
  DONATION_CONFIRM: 'DONATION_CONFIRM',
  /** S2 ยืนยันรายการ (`reviewed_at`) → ออกออเดอร์ใบแรกของรายการ (`MIN(orders.created_at)` · เฉพาะรายการที่มีของที่ระลึก) */
  ORDER_ISSUE: 'ORDER_ISSUE',
  /** S3 ออกออเดอร์ (`orders.created_at`) → ยืนยันออเดอร์ (`confirmed_at`) */
  ORDER_CONFIRM: 'ORDER_CONFIRM',
  /** S4 จัดส่ง: ยืนยันออเดอร์ (`confirmed_at`) → จัดส่งแล้ว (`shipped_at`) */
  SHIP: 'SHIP',
  /** S4 รับเอง: ยืนยันออเดอร์ (`confirmed_at`) → พร้อมให้เข้ามารับ (`awaiting_pickup_at`) */
  PICKUP_READY: 'PICKUP_READY',
  /** S5 จัดส่ง: จัดส่งแล้ว (`shipped_at`) → ผู้รับได้รับ (`received_at`) */
  SHIP_RECEIVE: 'SHIP_RECEIVE',
  /** S5 รับเอง: พร้อมให้รับ (`awaiting_pickup_at`) → มารับของแล้ว (`received_at`) */
  PICKUP_RECEIVE: 'PICKUP_RECEIVE',
  /** ภาพรวม จัดส่ง: รับรายการ (`donations.created_at`) → ถึงมือ (`orders.received_at`) — 1 แถวต่อออเดอร์ */
  E2E_SHIPPING: 'E2E_SHIPPING',
  /** ภาพรวม รับเอง: รับรายการ → มารับของแล้ว */
  E2E_PICKUP: 'E2E_PICKUP',
} as const;
export type DashboardServiceTimeStage = (typeof DashboardServiceTimeStage)[keyof typeof DashboardServiceTimeStage];

/** ขั้นของส่วนรายการบริจาค (สิทธิ์ `donations`) — ลำดับคงที่ */
export const DASHBOARD_SERVICE_TIME_DONATION_STAGES: readonly DashboardServiceTimeStage[] = [
  DashboardServiceTimeStage.DONATION_CONFIRM,
  DashboardServiceTimeStage.ORDER_ISSUE,
];
/** ขั้นของส่วนออเดอร์ (สิทธิ์ `orders`) — ลำดับคงที่ */
export const DASHBOARD_SERVICE_TIME_ORDER_STAGES: readonly DashboardServiceTimeStage[] = [
  DashboardServiceTimeStage.ORDER_CONFIRM,
  DashboardServiceTimeStage.SHIP,
  DashboardServiceTimeStage.PICKUP_READY,
  DashboardServiceTimeStage.SHIP_RECEIVE,
  DashboardServiceTimeStage.PICKUP_RECEIVE,
];
/** ภาพรวมต้นจนจบ (สิทธิ์ `orders`) — ลำดับคงที่ */
export const DASHBOARD_SERVICE_TIME_E2E_STAGES: readonly DashboardServiceTimeStage[] = [
  DashboardServiceTimeStage.E2E_SHIPPING,
  DashboardServiceTimeStage.E2E_PICKUP,
];

/**
 * คิวงานค้าง ณ ตอนนี้ (ไม่ขึ้นกับช่วงวันที่/แหล่ง — จำนวน = งานจริงที่ค้าง) · อายุนับจากเวลาที่เข้าคิว
 * ลำดับ = ลำดับแถวบนหน้าเว็บ (ตามเส้นทางงาน)
 */
export const DashboardServiceTimeQueue = {
  /** รายการหน้างาน `ONSITE` รอเติมข้อมูล/ยืนยัน (`SV-CR-042`) — อายุจาก `created_at` (= แท็บหน้างานของ `/donations`) */
  ONSITE_DONATIONS: 'ONSITE_DONATIONS',
  /** รายการรอยืนยัน `PENDING` — อายุจาก `created_at` (= แท็บรอยืนยันของ `/donations`) */
  PENDING_DONATIONS: 'PENDING_DONATIONS',
  /** รอออกออเดอร์ = `CONFIRMED` ที่มีของที่ระลึก (นิยาม R3 `awaitingOrder`) — อายุจาก `COALESCE(reviewed_at, created_at)` */
  AWAITING_ORDER: 'AWAITING_ORDER',
  /** ออเดอร์รอยืนยัน `DRAFT` — อายุจาก `created_at` */
  DRAFT_ORDERS: 'DRAFT_ORDERS',
  /** รอจัดส่ง = `CONFIRMED`/`PREPARING` แบบจัดส่ง — อายุจาก `COALESCE(confirmed_at, created_at)` */
  AWAITING_SHIPMENT: 'AWAITING_SHIPMENT',
  /** รอเตรียมให้รับ = `CONFIRMED` แบบรับเอง (ยังไม่ตั้งเป็นรอเข้ามารับ) — อายุจาก `COALESCE(confirmed_at, created_at)` */
  AWAITING_PICKUP_READY: 'AWAITING_PICKUP_READY',
  /** จัดส่งแล้วรอถึงมือ `SHIPPED` — อายุจาก `COALESCE(shipped_at, confirmed_at, created_at)` */
  IN_TRANSIT: 'IN_TRANSIT',
  /** รอเข้ามารับ `AWAITING_PICKUP` — อายุจาก `COALESCE(awaiting_pickup_at, confirmed_at, created_at)` */
  AWAITING_PICKUP: 'AWAITING_PICKUP',
} as const;
export type DashboardServiceTimeQueue = (typeof DashboardServiceTimeQueue)[keyof typeof DashboardServiceTimeQueue];

export const DASHBOARD_SERVICE_TIME_DONATION_QUEUES: readonly DashboardServiceTimeQueue[] = [
  DashboardServiceTimeQueue.ONSITE_DONATIONS,
  DashboardServiceTimeQueue.PENDING_DONATIONS,
  DashboardServiceTimeQueue.AWAITING_ORDER,
];
export const DASHBOARD_SERVICE_TIME_ORDER_QUEUES: readonly DashboardServiceTimeQueue[] = [
  DashboardServiceTimeQueue.DRAFT_ORDERS,
  DashboardServiceTimeQueue.AWAITING_SHIPMENT,
  DashboardServiceTimeQueue.AWAITING_PICKUP_READY,
  DashboardServiceTimeQueue.IN_TRANSIT,
  DashboardServiceTimeQueue.AWAITING_PICKUP,
];

/**
 * ช่วงอายุงานค้าง (ชั่วโมงนาฬิกาจริง · ขอบล่างรวม ขอบบนไม่รวม) — `<1 วัน` `1–3 วัน` `3–7 วัน` `>7 วัน`
 * เวลาเข้าคิวในอนาคต (นาฬิกาเหลื่อม) = ช่วงแรก · ลำดับ = ลำดับคอลัมน์ของ `ages`
 */
export const DASHBOARD_SERVICE_TIME_AGES: readonly { key: DashboardServiceTimeAge; minHours: number; maxHours: number | null }[] = [
  { key: 'LT_1D', minHours: 0, maxHours: 24 },
  { key: 'D1_3', minHours: 24, maxHours: 72 },
  { key: 'D3_7', minHours: 72, maxHours: 168 },
  { key: 'GT_7D', minHours: 168, maxHours: null },
];
export type DashboardServiceTimeAge = 'LT_1D' | 'D1_3' | 'D3_7' | 'GT_7D';

/** อายุ (วินาที) → ช่วงอายุ — ใช้ร่วมกันทั้ง API (spec) และสคริปต์ตรวจ · ติดลบ = ช่วงแรก */
export function dashboardServiceTimeAgeOf(ageSeconds: number): DashboardServiceTimeAge {
  const hours = ageSeconds / 3600;
  const found = DASHBOARD_SERVICE_TIME_AGES.find((age) => hours < (age.maxHours ?? Number.POSITIVE_INFINITY));
  return (found ?? DASHBOARD_SERVICE_TIME_AGES[DASHBOARD_SERVICE_TIME_AGES.length - 1]).key;
}

/** เวลาสูงสุดต่อคำสั่ง SQL ของ endpoint นี้ (วินาที · MariaDB `max_statement_time`) — เกิน = 503 `DASHBOARD_SERVICE_TIMES_TIMEOUT` */
export const DASHBOARD_SERVICE_TIMES_TIMEOUT_SECONDS = 8;

/** แหล่งที่นับเมื่อไม่ส่ง `sources` — ไม่รวม "นำเข้า" (เวลาในไฟล์ต้นฉบับไม่ใช่เวลาทำงานจริง) */
export const DASHBOARD_SERVICE_TIMES_DEFAULT_SOURCES: readonly DashboardActivitySource[] = [
  DashboardActivitySource.LINE_OA,
  DashboardActivitySource.STAFF,
];

/**
 * query — `sources` = แหล่งของรายการต้นทาง คั่นจุลภาค (`DashboardActivitySource` · กติกาเดียวกับ `/dashboard/activity`) ·
 * ไม่ส่ง/ว่าง = `DASHBOARD_SERVICE_TIMES_DEFAULT_SOURCES` · ค่าที่ไม่รู้จัก → 422 `{ field: 'sources' }`
 */
export interface DashboardServiceTimesQuery extends DashboardSummaryQuery {
  sources?: string;
}

/** `"LINE_OA,STAFF,IMPORT"` → แหล่งที่เลือก (เรียงตามลำดับคงที่ · ตัดซ้ำ) · ไม่ส่ง/ว่าง = ค่าเริ่มต้น (ไม่รวมนำเข้า) · ค่าไม่รู้จัก = `null` (→ 422) */
export function dashboardServiceTimeSourcesOf(raw: string | null | undefined): DashboardActivitySource[] | null {
  if ((raw ?? '').split(',').every((token) => token.trim() === '')) return [...DASHBOARD_SERVICE_TIMES_DEFAULT_SOURCES];
  return dashboardActivitySourcesOf(raw);
}

/** ช่วงก่อนหน้าของขั้นเดียวกัน (เทียบความเร็ว) */
export interface DashboardServiceTimePrev {
  count: number;
  /** วินาที · ไม่มีรายการ = `null` */
  medianSec: number | null;
}

/**
 * ผลของ 1 ขั้น — วินาทีเต็ม (ปัดเศษ) · ไม่มีรายการ = `count 0` + ค่าเวลา `null`
 * มัธยฐาน/P90 = percentile แบบเชิงเส้น (เหมือน Excel `PERCENTILE.INC` · จำนวนคู่ = เฉลี่ย 2 ค่ากลาง)
 */
export interface DashboardServiceTimeStat {
  key: DashboardServiceTimeStage;
  count: number;
  medianSec: number | null;
  p90Sec: number | null;
  avgSec: number | null;
  prev: DashboardServiceTimePrev;
}

/** ปลายทางลิงก์ของแถวงานค้าง — หน้า list + query ที่ list รองรับจริง (คิวที่ list กรองให้ตรงไม่ได้ = แท็บสถานะแรกของคิว) */
export interface DashboardServiceTimeLink {
  path: '/donations' | '/orders';
  query: Record<string, string>;
}

/** แถวงานค้าง 1 คิว — `ages` = จำนวนต่อช่วงอายุ (ครบทุก key) · `oldestSec` = อายุงานที่ค้างนานสุด (ไม่มีงาน = `null`) */
export interface DashboardServiceTimeBacklogRow {
  key: DashboardServiceTimeQueue;
  ages: Record<DashboardServiceTimeAge, number>;
  total: number;
  oldestSec: number | null;
  link: DashboardServiceTimeLink;
}

/** ส่วนรายการบริจาค (สิทธิ์ `donations`) */
export interface DashboardServiceTimesDonationSection {
  /** ตามลำดับ `DASHBOARD_SERVICE_TIME_DONATION_STAGES` */
  stages: DashboardServiceTimeStat[];
  /** ตามลำดับ `DASHBOARD_SERVICE_TIME_DONATION_QUEUES` */
  backlog: DashboardServiceTimeBacklogRow[];
}

/** ส่วนออเดอร์ (สิทธิ์ `orders`) */
export interface DashboardServiceTimesOrderSection {
  /** ตามลำดับ `DASHBOARD_SERVICE_TIME_ORDER_STAGES` */
  stages: DashboardServiceTimeStat[];
  /** ตามลำดับ `DASHBOARD_SERVICE_TIME_E2E_STAGES` */
  endToEnd: DashboardServiceTimeStat[];
  /** ตามลำดับ `DASHBOARD_SERVICE_TIME_ORDER_QUEUES` */
  backlog: DashboardServiceTimeBacklogRow[];
}

export interface DashboardServiceTimesView {
  range: DashboardRangeView;
  /** ISO เวลาที่คำนวณ (ไม่ cache) — อายุงานค้างนับถึงเวลานี้ */
  generatedAt: string;
  /** แหล่งของรายการต้นทางที่นับในขั้นต่าง ๆ (งานค้างไม่กรองแหล่ง) */
  sources: DashboardActivitySource[];
  donations: DashboardServiceTimesDonationSection | null;
  orders: DashboardServiceTimesOrderSection | null;
}
