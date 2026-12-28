import type { DonationStatus } from './donations';
import type { DonorGroupRef } from './donor-groups';
import { OrderStatus } from './orders';
import type { SatisfactionPeriod } from './reports';
import type { StockFilter } from './souvenirs';

/**
 * Dashboard ของ e-Donation (`T-121` API · `T-122` เว็บ · FT-12 · SV-ADR-083) — `GET /dashboard/summary?from&to`
 * วันที่ทุกตัว = `YYYY-MM-DD` **ตามวันไทย** (Asia/Bangkok) · ช่วงรวมปลายทาง · ฟังก์ชันวันที่ในไฟล์นี้คิดจากตัวเลขปฏิทินล้วน (ไม่พึ่ง timezone ของเครื่อง)
 * เงินทุกช่อง = ข้อความ DECIMAL `"1234.50"` (รวมใน SQL · ไม่ผ่าน float — `parseMoneyToSatang` / `formatSatang`)
 * แต่ละส่วน (`donations` · `fundraising` · `donors` · `orders` · `satisfaction` · `souvenirs` · `chat`) = `null` เมื่อผู้ใช้ไม่มีสิทธิ์อ่านเมนูนั้น (ไม่ใช่ 403 · API ไม่ query ส่วนนั้นเลย)
 * v2 (`T-144` · SV-ADR-099): `fundraising` (สิทธิ์ `donations`) · `souvenirs.preorder` · `orders.awaitingStock` — ตัวเลขทุกตัวนิยามเดียวกับหน้าปลายทางที่ลิงก์ไป
 * `SV-CR-016` §4 (`T-173` · SV-ADR-122): `donorGroups` (สิทธิ์ `donors` · ยอดต้องมี `donations`)
 * `SV-CR-016` §6 (`T-176` · SV-ADR-124): `satisfaction` (สิทธิ์ `orders` · นิยามกลางใน `reports.ts` — `satisfactionStatsOf`)
 */

/** ช่วงยาวสุดที่ขอได้ (วัน · รวมปลายทาง) — 1 ปีอธิกสุรทิน · เกิน → 422 `{ field: 'to', reason: 'TOO_LONG', max }` */
export const DASHBOARD_RANGE_MAX_DAYS = 366;
/** วันที่เก่าสุด/ไกลสุดที่รับ — กันพิมพ์ปีผิด (พ.ศ. · ปีหลักร้อย) · นอกช่วง → 422 `{ field, reason: 'OUT_OF_RANGE', min, max }` */
export const DASHBOARD_DATE_MIN = '1900-01-01';
export const DASHBOARD_DATE_MAX = '2999-12-31';
/** จำนวนแถวสูงสุดของรายการอันดับ (ผู้บริจาค · ของที่ระลึกที่ถูกเลือก · ของใกล้หมด · กองทุน · แคมเปญ · ขาดตามที่จัดสรร) */
export const DASHBOARD_TOP_LIMIT = 5;
/** lot ที่หมดอายุภายในกี่วันนับจากวันนี้ (วันไทย) ถึงนับเป็น "ใกล้หมดอายุ" */
export const DASHBOARD_EXPIRING_WITHIN_DAYS = 30;
/** bucket ของกราฟแนวโน้ม: ≤ 31 วัน = รายวัน · ≤ 120 วัน = รายสัปดาห์ (เริ่มวันจันทร์) · มากกว่านั้น = รายเดือน */
export const DASHBOARD_DAY_BUCKET_MAX_DAYS = 31;
export const DASHBOARD_WEEK_BUCKET_MAX_DAYS = 120;

export const DashboardBucket = {
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month',
} as const;
export type DashboardBucket = (typeof DashboardBucket)[keyof typeof DashboardBucket];

/** ปุ่มช่วงเวลาสำเร็จรูปของหน้าเว็บ — `CUSTOM` = เลือกวันเอง (`dashboardPresetRange` คืน `null`) */
export const DashboardRangePreset = {
  TODAY: 'TODAY',
  LAST_7_DAYS: 'LAST_7_DAYS',
  LAST_30_DAYS: 'LAST_30_DAYS',
  THIS_MONTH: 'THIS_MONTH',
  THIS_YEAR: 'THIS_YEAR',
  CUSTOM: 'CUSTOM',
} as const;
export type DashboardRangePreset = (typeof DashboardRangePreset)[keyof typeof DashboardRangePreset];

/** ไม่ส่ง `from`/`to` ทั้งคู่ = ช่วงนี้ (ต้นเดือนนี้ถึงวันนี้ ตามวันไทย) */
export const DASHBOARD_DEFAULT_PRESET = DashboardRangePreset.THIS_MONTH;

/**
 * สถานะออเดอร์ที่ "ควรพิมพ์ใบแปะหน้าแล้ว" — `orders.labelsPending` นับเฉพาะสถานะเหล่านี้ที่ `labelPrintedAt = null`
 * ลิงก์ให้เลขตรง: `/orders?printed=NO&status=<สถานะ>` (แท็บของหน้า list นับตามตัวกรอง `printed` เดียวกัน)
 */
export const DASHBOARD_LABEL_PENDING_STATUSES: readonly OrderStatus[] = [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.AWAITING_PICKUP];

// ── วันที่แบบ YYYY-MM-DD ล้วน ───────────────────────────────────────────────────────────────

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** เลขวันนับจาก 1970-01-01 (ปฏิทินล้วน · ไม่มีเวลา/timezone) */
function dayNumber(ymd: string): number {
  const match = YMD_PATTERN.exec(ymd);
  if (!match) return Number.NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS;
}

function fromDayNumber(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** `'2024-02-29'` → `true` · `'2026-02-29'` / `'2026-2-1'` / `'2026-13-01'` / `''` → `false` (รูปแบบ + วันมีจริงในปฏิทิน) */
export function isYmd(value: unknown): value is string {
  if (typeof value !== 'string' || !YMD_PATTERN.test(value)) return false;
  const day = dayNumber(value);
  return Number.isFinite(day) && fromDayNumber(day) === value;
}

/** `ymdAddDays('2024-02-28', 1)` → `'2024-02-29'` · ติดลบได้ */
export function ymdAddDays(ymd: string, days: number): string {
  return fromDayNumber(dayNumber(ymd) + days);
}

/** จำนวนวันจาก `from` ถึง `to` (`to - from` · วันเดียวกัน = 0) */
export function ymdDiffDays(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** วันจันทร์ของสัปดาห์ที่ `ymd` อยู่ (สัปดาห์เริ่มจันทร์) */
function mondayOf(ymd: string): string {
  const day = dayNumber(ymd);
  // 1970-01-01 = วันพฤหัส → (day + 3) mod 7 = 0 คือวันจันทร์
  return fromDayNumber(day - (((day + 3) % 7) + 7) % 7);
}

function firstOfMonth(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

function nextMonthFirst(ymd: string): string {
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  return month === 12 ? `${String(year + 1).padStart(4, '0')}-01-01` : `${ymd.slice(0, 4)}-${String(month + 1).padStart(2, '0')}-01`;
}

/** bucket ของกราฟจากความยาวช่วง (วัน · รวมปลายทาง) */
export function dashboardBucketOf(days: number): DashboardBucket {
  if (days <= DASHBOARD_DAY_BUCKET_MAX_DAYS) return DashboardBucket.DAY;
  if (days <= DASHBOARD_WEEK_BUCKET_MAX_DAYS) return DashboardBucket.WEEK;
  return DashboardBucket.MONTH;
}

function calendarBucketStart(ymd: string, bucket: DashboardBucket): string {
  return bucket === DashboardBucket.DAY ? ymd : bucket === DashboardBucket.WEEK ? mondayOf(ymd) : firstOfMonth(ymd);
}

/** วันแรกของ bucket ที่ `ymd` อยู่ — ไม่ก่อน `from` (bucket แรกของช่วงถูกตัดให้เริ่มที่ `from`) */
export function dashboardBucketStartOf(ymd: string, bucket: DashboardBucket, from: string): string {
  const start = calendarBucketStart(ymd, bucket);
  return start < from ? from : start;
}

/** วันแรกของทุก bucket ในช่วง เรียงต่อเนื่องไม่ขาดไม่ซ้ำ — ตัวแรก = `from` เสมอ */
export function dashboardBucketStarts(from: string, to: string, bucket: DashboardBucket): string[] {
  const starts: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    starts.push(cursor);
    const base = calendarBucketStart(cursor, bucket);
    cursor = bucket === DashboardBucket.DAY ? ymdAddDays(base, 1) : bucket === DashboardBucket.WEEK ? ymdAddDays(base, 7) : nextMonthFirst(base);
  }
  return starts;
}

export interface DashboardDateRange {
  from: string;
  to: string;
}

/** ช่วงก่อนหน้า = ยาวเท่ากัน ติดกันก่อน `from` (`2026-10-01..2026-10-21` → `2026-09-10..2026-09-30`) */
export function dashboardPreviousRange(from: string, to: string): DashboardDateRange {
  const days = ymdDiffDays(from, to) + 1;
  return { from: ymdAddDays(from, -days), to: ymdAddDays(from, -1) };
}

/** ช่วงของปุ่มสำเร็จรูป (ปลายทาง = วันนี้เสมอ) · `CUSTOM` → `null` */
export function dashboardPresetRange(preset: DashboardRangePreset, todayYmd: string): DashboardDateRange | null {
  switch (preset) {
    case DashboardRangePreset.TODAY:
      return { from: todayYmd, to: todayYmd };
    case DashboardRangePreset.LAST_7_DAYS:
      return { from: ymdAddDays(todayYmd, -6), to: todayYmd };
    case DashboardRangePreset.LAST_30_DAYS:
      return { from: ymdAddDays(todayYmd, -29), to: todayYmd };
    case DashboardRangePreset.THIS_MONTH:
      return { from: firstOfMonth(todayYmd), to: todayYmd };
    case DashboardRangePreset.THIS_YEAR:
      return { from: `${todayYmd.slice(0, 4)}-01-01`, to: todayYmd };
    default:
      return null;
  }
}

/** ปุ่มที่ตรงกับช่วงนี้ (ไล่ตามลำดับ key — วันที่ 1 ของเดือน `TODAY` มาก่อน `THIS_MONTH`) · ไม่ตรงปุ่มใด = `CUSTOM` */
export function dashboardPresetOf(from: string, to: string, todayYmd: string): DashboardRangePreset {
  for (const preset of Object.values(DashboardRangePreset)) {
    const range = dashboardPresetRange(preset, todayYmd);
    if (range && range.from === from && range.to === to) return preset;
  }
  return DashboardRangePreset.CUSTOM;
}

/** เหตุผลของ 422 `VALIDATION_FAILED` ของ query `from`/`to` — หน้าเว็บใช้ตรวจก่อนยิงด้วยตัวเดียวกัน */
export type DashboardRangeReason = 'REQUIRED' | 'INVALID_FORMAT' | 'OUT_OF_RANGE' | 'DATE_RANGE' | 'TOO_LONG';

export interface DashboardRangeProblem {
  field: 'from' | 'to';
  reason: DashboardRangeReason;
}

/**
 * ตรวจ query ช่วงวันที่ (ค่าว่าง = ไม่ส่ง) — ไม่ส่งทั้งคู่ = ผ่าน (ใช้ `DASHBOARD_DEFAULT_PRESET`) · ส่งตัวเดียว → อีกตัว `REQUIRED` ·
 * รูปแบบผิด/วันไม่มีจริง `INVALID_FORMAT` · นอก `DASHBOARD_DATE_MIN..MAX` `OUT_OF_RANGE` · `from > to` → `to` `DATE_RANGE` ·
 * ยาวเกิน `DASHBOARD_RANGE_MAX_DAYS` → `to` `TOO_LONG` (366 วันพอดีผ่าน)
 */
export function dashboardRangeProblem(from: string | null | undefined, to: string | null | undefined): DashboardRangeProblem | null {
  const start = from ?? '';
  const end = to ?? '';
  if (start === '' && end === '') return null;
  if (start === '') return { field: 'from', reason: 'REQUIRED' };
  if (end === '') return { field: 'to', reason: 'REQUIRED' };
  for (const [field, value] of [['from', start], ['to', end]] as const) {
    if (!isYmd(value)) return { field, reason: 'INVALID_FORMAT' };
    if (value < DASHBOARD_DATE_MIN || value > DASHBOARD_DATE_MAX) return { field, reason: 'OUT_OF_RANGE' };
  }
  if (start > end) return { field: 'to', reason: 'DATE_RANGE' };
  if (ymdDiffDays(start, end) + 1 > DASHBOARD_RANGE_MAX_DAYS) return { field: 'to', reason: 'TOO_LONG' };
  return null;
}

// ── response ของ `GET /dashboard/summary` ─────────────────────────────────────────────────

/** query — ส่งคู่กันหรือไม่ส่งเลย (ดู `dashboardRangeProblem`) */
export interface DashboardSummaryQuery {
  from?: string;
  to?: string;
}

export interface DashboardRangeView {
  from: string;
  to: string;
  /** จำนวนวัน (รวมปลายทาง) */
  days: number;
  /** ช่วงก่อนหน้ายาวเท่ากัน (`dashboardPreviousRange`) — ใช้เทียบ % */
  prevFrom: string;
  prevTo: string;
  bucket: DashboardBucket;
}

export interface DashboardCountAmount {
  count: number;
  /** DECIMAL ข้อความ */
  amount: string;
}

/** รายรับ = รายการที่สถานะ ∈ `DONATION_COUNTED_STATUSES` (CONFIRMED + ORDERED) ตาม `donationDate` ในช่วง (SV-ADR-081) */
export interface DashboardRevenueView {
  amount: string;
  count: number;
  /** `amount / count` ปัดครึ่งขึ้นที่สตางค์ · `count = 0` → `"0.00"` */
  average: string;
  prevAmount: string;
  prevCount: number;
}

export interface DashboardDonationStatusRow extends DashboardCountAmount {
  status: DonationStatus;
}

export interface DashboardTrendPoint extends DashboardCountAmount {
  /** วันแรกของ bucket (`dashboardBucketStarts`) */
  bucketStart: string;
}

export interface DashboardTopSouvenir {
  souvenirId: string;
  /** snapshot จากแถวรายการล่าสุดของสินค้านั้น (ชื่อตอนแจก — สินค้าที่ถูกลบภายหลังยังมีชื่อ) */
  code: string;
  name: string;
  qty: number;
}

/**
 * ของที่ระลึกที่ได้รับความสนใจ (`T-281` · SV-ADR-191) — จากรายการบริจาค**ทุกสถานะยกเว้น `REJECTED`** (ไม่ถูกลบ) ตาม `donation_date` ในช่วง
 * เห็นความต้องการตั้งแต่คำขอเข้ามา ไม่ต้องรอเจ้าหน้าที่ยืนยัน · `qty` = ทั้งหมด · `pendingQty` = ส่วนที่ยังไม่ตรวจ (`PENDING` + `ONSITE` หน้างาน) ·
 * ส่วนที่เหลือ (`qty - pendingQty`) = ยืนยันแล้ว/ออกออเดอร์แล้ว (ชุดเดียวกับ `topSouvenirs`)
 */
export interface DashboardInterestSouvenir extends DashboardTopSouvenir {
  pendingQty: number;
}

export interface DashboardDonationsSection {
  revenue: DashboardRevenueView;
  /** ทุกสถานะของ `DonationStatus` เสมอ (ตามลำดับ key) — รายการในช่วงตาม `donationDate` */
  byStatus: DashboardDonationStatusRow[];
  /** รายรับต่อ bucket ต่อเนื่องครบทุก bucket (ไม่มีรายการ = 0) */
  trend: DashboardTrendPoint[];
  /** งานค้างทั้งหมดตอนนี้ (ไม่ขึ้นกับช่วง) — ลิงก์ `/donations?status=ONSITE` (`SV-CR-042`) · `/donations?status=PENDING` · `/donations?status=CONFIRMED` */
  queue: { onsite: DashboardCountAmount; pending: DashboardCountAmount; confirmedNotOrdered: DashboardCountAmount };
  /** ของที่ระลึกที่ถูกเลือกมากสุด (`donation_items` — ไม่ใช่การแจกของ R5 · SV-ADR-099) ≤ `DASHBOARD_TOP_LIMIT` — จากรายการที่นับรายรับในช่วง */
  topSouvenirs: DashboardTopSouvenir[];
  /** ชิ้นของที่ระลึกรวมของรายการที่นับรายรับในช่วง */
  souvenirQty: number;
  /**
   * ของที่ระลึกที่ได้รับความสนใจ ≤ `DASHBOARD_TOP_LIMIT` (`T-281`) — ทุกสถานะยกเว้นปฏิเสธ · เรียงชิ้นมาก → id
   * เพิ่มทีหลัง: หน้าเว็บที่คุยกับ API รุ่นก่อน `T-281` ได้ `undefined` → ไม่แสดงการ์ด (ไม่พัง)
   */
  interestSouvenirs: DashboardInterestSouvenir[];
  /** ชิ้นรวม (ทุกสถานะยกเว้นปฏิเสธ) ในช่วง · `interestPendingQty` = ส่วนที่รอการยืนยัน */
  interestQty: number;
  interestPendingQty: number;
  /** ส่วนของ `interestPendingQty` ที่เป็นรายการหน้างาน (`ONSITE` · `SV-CR-042`) — ลิงก์แยกจากรอการยืนยันให้เลขตรงกับ list */
  interestOnsiteQty: number;
  /**
   * วิธีรับของที่ระลึก (`T-292` · SV-ADR-194) — รายการที่มีของในช่วง ทุกสถานะยกเว้นปฏิเสธ · เพิ่มทีหลัง: API รุ่นก่อนได้ `undefined` → ไม่แสดงการ์ด
   */
  delivery?: DashboardDeliverySplit;
}

/** จำนวนรายการของวิธีรับหนึ่ง — `qty` = ชิ้นของที่ระลึกรวม · `pendingCount` = ส่วนที่ยังไม่ตรวจ (รอการยืนยัน + หน้างาน) · `onsiteCount` = เฉพาะหน้างาน (`SV-CR-042`) */
export interface DashboardDeliveryCount {
  count: number;
  qty: number;
  pendingCount: number;
  onsiteCount: number;
}

/** สรุปจัดส่ง/รับเอง + รับเองแยกสถานที่ (≤ `DASHBOARD_TOP_LIMIT` · `locationId = null` = ไม่ระบุสถานที่) */
export interface DashboardDeliverySplit {
  shipping: DashboardDeliveryCount;
  pickup: DashboardDeliveryCount;
  pickupLocations: { locationId: string | null; name: string | null; count: number }[];
}

// ── กองทุน/แคมเปญ (`T-144` · SV-ADR-099 · สิทธิ์ `donations`) ─────────────────────────────

/** กองทุนของแถวยอด — join กองทุน**ไม่กรองที่ลบ** (ยอดยังผูกกับของเดิม · แบบ R1) · `deleted` = กองทุนถูกลบแล้ว */
export interface DashboardFundRef {
  id: string;
  code: string | null;
  name: string;
  deleted: boolean;
}

/** ยอดนับรายรับของกองทุนหนึ่งในช่วง — ลิงก์ R1 `fundId=<id>` (สถานะ `COUNTED` · ช่วงเดียวกัน) */
export interface DashboardFundRow extends DashboardCountAmount {
  fund: DashboardFundRef;
  /** โปรแกรมปัจจุบันของกองทุน (รายการบริจาคไม่เก็บโปรแกรม — SV-ADR-086) · กองทุนไม่มีโปรแกรม / ชั้นโปรแกรมปิด (SV-ADR-090) = `null` */
  program: { id: string; name: string } | null;
}

/**
 * แคมเปญที่เปิดรับบริจาค = เกณฑ์เดียวกับตัวเลือก `GET /programs/options` (ไม่รวมที่ปิด: แคมเปญเปิด + ไม่ลบ · กองทุนเปิด + ไม่ลบ ·
 * กองทุนมีโปรแกรม → โปรแกรมไม่ลบ และเปิด (เฉพาะชั้นโปรแกรมเปิด)) · **ไม่กรองวันที่** (REQ-FND-003 ไม่มี logic วันที่ — แสดงอย่างเดียว)
 */
export interface DashboardCampaignProgress {
  id: string;
  code: string | null;
  name: string;
  fund: { id: string; name: string };
  /** `YYYY-MM-DD` | `null` */
  startDate: string | null;
  endDate: string | null;
  /** DECIMAL ข้อความ · ไม่ตั้งเป้า = `null` */
  targetAmount: string | null;
  /** ยอด/จำนวนนับรายรับ**ทุกช่วงเวลา** = `stats.donationTotal` / `stats.donationCount` ของหน้า view แคมเปญ */
  raised: string;
  count: number;
  /** ยอดนับรายรับในช่วงที่เลือก (`donation_date`) */
  rangeAmount: string;
  /** `raised / targetAmount × 100` ทศนิยม 1 ตำแหน่ง ปัดครึ่งขึ้น (คิดด้วยสตางค์จำนวนเต็ม · เกิน 100 ได้) · ไม่มีเป้า = `null` */
  progressPercent: number | null;
}

/**
 * ยอดตามกองทุน (รายรับในช่วง = นิยามเดียวกับ `donations.revenue`) + แคมเปญที่เปิดรับบริจาค —
 * **Σ `byFund` + `otherFunds` + `unassigned` = `donations.revenue`** (ทั้งยอดและจำนวน · รวมด้วยสตางค์จำนวนเต็ม)
 */
export interface DashboardFundraisingSection {
  /** กองทุน (`fund_id` ไม่ว่าง) เรียงยอดมาก → จำนวนมาก → id ≤ `DASHBOARD_TOP_LIMIT` */
  byFund: DashboardFundRow[];
  /** กองทุนที่เหลือหลังอันดับ — `fundCount` = จำนวนกองทุนที่รวมไว้ในแถวนี้ */
  otherFunds: DashboardCountAmount & { fundCount: number };
  /** ไม่ระบุกองทุน (`fund_id IS NULL`) — ลิงก์ R1 `fundId=none` */
  unassigned: DashboardCountAmount;
  /** มีวันสิ้นสุดก่อน (ใกล้สุดก่อน) → ไม่มีวันสิ้นสุด → ชื่อ → id ≤ `DASHBOARD_TOP_LIMIT` */
  campaigns: DashboardCampaignProgress[];
  /** แคมเปญที่เปิดรับบริจาคทั้งหมด (เกณฑ์เดียวกับ `campaigns`) */
  activeCampaignCount: number;
}

export interface DashboardTopDonor {
  id: string;
  donorCode: string;
  /** `null` = ผู้บริจาคที่สมัครเองแต่ยังไม่กรอกชื่อ */
  fullName: string | null;
  amount: string;
  count: number;
}

export interface DashboardDonorsSection {
  /** ผู้บริจาคที่สร้างในช่วง (`createdAt` ตามวันไทย · ไม่นับที่ลบ) */
  newCount: number;
  prevNewCount: number;
  /** ทั้งหมดตอนนี้ (ไม่นับที่ลบ) — ลิงก์ `/donors` · `/donors?lineStatus=LINKED` */
  total: number;
  withLine: number;
  /** ผู้บริจาค (ที่ยังไม่ถูกลบ) ที่มีรายการนับรายรับในช่วง — ต้องมีสิทธิ์ `donations` ด้วย ไม่มี = `null` */
  activeCount: number | null;
  /** อันดับยอดรายรับในช่วง ≤ `DASHBOARD_TOP_LIMIT` (ไม่รวมผู้บริจาคที่ถูกลบ) — ต้องมีสิทธิ์ `donations` ด้วย ไม่มี = `null` */
  top: DashboardTopDonor[] | null;
}

export interface DashboardOrderStatusRow {
  status: OrderStatus;
  count: number;
}

export interface DashboardOrdersSection {
  /** ทุกสถานะของ `OrderStatus` เสมอ — ทั้งหมดตอนนี้ (ไม่นับที่ลบ) = ตัวเลขแท็บของ `/orders` */
  byStatus: DashboardOrderStatusRow[];
  /** ออเดอร์ที่ส่งถึงมือ (จัดส่ง `shippedAt` · รับเอง `receivedAt` · SV-ADR-197) / `receivedAt` อยู่ในช่วง (วันไทย) และไม่ถูกยกเลิก */
  shipped: { count: number; prevCount: number };
  received: { count: number; prevCount: number };
  /** ยังไม่พิมพ์ใบแปะหน้า ในสถานะ `DASHBOARD_LABEL_PENDING_STATUSES` — `byStatus` ครบทุกสถานะในรายการนั้น */
  labelsPending: { count: number; byStatus: DashboardOrderStatusRow[] };
  /** ชั่วโมงเฉลี่ย `confirmedAt` → `shippedAt` ของที่ส่งในช่วง — เฉพาะจัดส่ง (ทศนิยม 1 ตำแหน่ง) · ไม่มี = `null` */
  avgLeadTimeHours: number | null;
  /** ออเดอร์ร่างรอของเข้า (ไม่ลบ · SV-ADR-098) = `meta.total` ของ `/orders?status=DRAFT&stock=SHORT` */
  awaitingStock: { count: number };
}

export interface DashboardLowStockItem {
  id: string;
  code: string;
  name: string;
  stockOnHand: number;
  lowStockThreshold: number | null;
  /** `stockLevelOf` — `OUT` | `LOW` */
  stockLevel: StockFilter;
}

export interface DashboardSouvenirsSection {
  /** สินค้า ACTIVE ที่ยังไม่ลบ ตามกติกา `stockLevelOf` — ลิงก์ `/souvenirs?stock=OUT&status=ACTIVE` · `/souvenirs?stock=LOW&status=ACTIVE` */
  outOfStockCount: number;
  lowStockCount: number;
  /** `OUT` ก่อน แล้วคงเหลือน้อยสุด ≤ `DASHBOARD_TOP_LIMIT` */
  lowStock: DashboardLowStockItem[];
  /**
   * lot ที่ยังมีของ (`qtyRemaining > 0`) ของสินค้าที่ยังไม่ลบ (ทุกสถานะ) — `count` หมดอายุวันนี้ถึง +`withinDays` วัน · `expiredCount` เลยวันหมดอายุแล้ว
   * = จำนวนแถว R6 `/reports/stock?tab=lots&expiry=EXPIRING` / `…&expiry=EXPIRED` (ไม่ใส่ตัวกรองสินค้า · `stockLotExpiryOf`)
   */
  expiringLots: { count: number; expiredCount: number; withinDays: number };
  /**
   * ขาดตามที่จัดสรร / pre-order (สินค้าไม่ลบ ทุกสถานะ · SV-ADR-098) — `count` = จำนวนสินค้า = `meta.total` ของ `/souvenirs?allocation=SHORT` ·
   * `qty` = Σ `shortage` · `items` เรียงขาดมาก → รหัส ≤ `DASHBOARD_TOP_LIMIT`
   */
  preorder: { count: number; qty: number; items: DashboardShortageItem[] };
}

/** ของที่ระลึกที่ขาดตามที่จัดสรร (SV-ADR-098) — `shortage` = `allocatedRemaining − stockOnHand` (> 0) */
export interface DashboardShortageItem {
  id: string;
  code: string;
  name: string;
  unit: string | null;
  stockOnHand: number;
  /** Σ ที่จัดสรรให้แคมเปญแล้วยังไม่ใช้ (ทุกแคมเปญ) */
  allocatedRemaining: number;
  shortage: number;
}

/**
 * ตัวเลขของกลุ่มผู้บริจาค 1 กลุ่ม (หรือ "ไม่มีกลุ่ม") ใน Dashboard (`SV-CR-016` §4 · SV-ADR-122 · `REQ-DSH-031`) —
 * ช่องยอด (`revenue` · `activeDonors` · `averagePerDonor` · `sharePercent`) ต้องมีสิทธิ์ `donations` ด้วย ไม่มี = `null` (ไม่ query)
 */
export interface DashboardDonorGroupStats {
  /** ผู้บริจาคทั้งหมดตอนนี้ (ไม่นับที่ลบ) — ไม่ขึ้นกับช่วง */
  donorCount: number;
  /** ผู้บริจาคที่สร้างในช่วง (`createdAt` ตามวันไทย · ไม่นับที่ลบ) */
  newCount: number;
  /**
   * รายรับในช่วง (นิยามเดียวกับ `donations.revenue`) แยกตามกลุ่มของผู้บริจาค **ณ ตอนนี้** —
   * Σ ทุกกลุ่ม + `ungrouped` = `donations.revenue` (สตางค์) · รายการของผู้บริจาคที่ถูกลบ/กลุ่มที่ถูกลบ นับใน `ungrouped`
   */
  revenue: DashboardCountAmount | null;
  /** ผู้บริจาค (ที่ยังไม่ลบ) ที่มีรายการนับรายรับในช่วง — Σ ทุกกลุ่ม + `ungrouped` = `donors.activeCount` */
  activeDonors: number | null;
  /** `revenue.amount / activeDonors` ปัดครึ่งขึ้นที่สตางค์ · ไม่มีผู้บริจาค = `"0.00"` */
  averagePerDonor: string | null;
  /** `revenue.amount / donations.revenue.amount × 100` ทศนิยม 1 ตำแหน่ง · รายรับรวม 0 = `null` */
  sharePercent: number | null;
}

export interface DashboardDonorGroupRow extends DashboardDonorGroupStats {
  group: DonorGroupRef;
}

/**
 * ผู้บริจาคตามกลุ่ม (สิทธิ์ `donors` · ยอดต้องมี `donations` ด้วย) — `groups` = ทุกกลุ่มที่ยังไม่ลบ (รวมกลุ่มที่ยังไม่มีคน)
 * เรียงยอดในช่วงมาก → ผู้บริจาคมาก → ชื่อ → id (ไม่มีสิทธิ์ `donations` = ผู้บริจาคมาก → ชื่อ → id) · ลิงก์ `/donors?groupId=<id>` / `none`
 */
export interface DashboardDonorGroupsSection {
  groups: DashboardDonorGroupRow[];
  ungrouped: DashboardDonorGroupStats;
}

/**
 * ความพึงพอใจผู้บริจาค (`SV-CR-016` §6 · SV-ADR-124 · `REQ-DSH-032`) — สิทธิ์ `orders` · คะแนนจากหน้า LINE OA หลังรับของ (`order_ratings`) ตามวันไทยของเวลาให้คะแนนครั้งแรก ·
 * ตัวเลขชุดเดียวกับ KPI ของรายงาน R7 (`/reports/satisfaction` — SQL ตัวเดียวกัน)
 */
export interface DashboardSatisfactionSection extends SatisfactionPeriod {
  /** คะแนน ≤ `SATISFACTION_LOW_MAX_RATING` ในช่วง — "คะแนนต่ำ ควรติดตาม" → R7 `?rating=1,2` */
  lowCount: number;
  /** ช่วงก่อน (`dashboardPreviousRange`) — นิยามเดียวกัน */
  previous: SatisfactionPeriod;
}

/** นิยามเดียวกับ `GET /chat/unread` (`threads` · `messages`) */
export interface DashboardChatSection {
  unreadThreads: number;
  unreadMessages: number;
}

export interface DashboardSummaryView {
  range: DashboardRangeView;
  /** ISO เวลาที่คำนวณ (ตัวเลขสด ไม่ cache) */
  generatedAt: string;
  donations: DashboardDonationsSection | null;
  /** สิทธิ์ `donations` (ชื่อกองทุน/แคมเปญเห็นใน list รายการบริจาคอยู่แล้ว — SV-ADR-099) */
  fundraising: DashboardFundraisingSection | null;
  donors: DashboardDonorsSection | null;
  /** กลุ่มผู้บริจาค (`SV-CR-016` §4) — สิทธิ์ `donors` (เหมือนส่วน `donors`) */
  donorGroups: DashboardDonorGroupsSection | null;
  orders: DashboardOrdersSection | null;
  /** ความพึงพอใจผู้บริจาค (`SV-CR-016` §6) — สิทธิ์ `orders` (เหมือนส่วน `orders`) */
  satisfaction: DashboardSatisfactionSection | null;
  souvenirs: DashboardSouvenirsSection | null;
  chat: DashboardChatSection | null;
}
