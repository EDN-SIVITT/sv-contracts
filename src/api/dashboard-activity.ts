import type { DashboardRangeView, DashboardSummaryQuery } from './dashboard';

/**
 * Dashboard: ช่วงเวลาที่มีการส่งรายการบริจาค (`T-283` · FT-12 `REQ-DSH-034` · SV-ADR-192) — `GET /dashboard/activity?from&to&sources`
 * endpoint แยกจาก `/dashboard/summary` (การ์ดโหลดเองเมื่อเลื่อนถึง · ไม่ทำให้ Dashboard เดิมช้าลง) · สิทธิ์ `dashboard` + `donations` ≥ READ_ONLY
 * นับตาม **เวลาที่บันทึกรายการเข้าระบบ** (`donations.created_at` → เวลาไทย) ไม่ใช่วันที่บริจาค · ไม่นับแถวที่ลบ · ทุกสถานะ (รวมปฏิเสธ = ภาระของ server เหมือนกัน)
 * ช่วงวันที่ใช้กติกาเดียวกับ summary (`dashboardRangeProblem` · ไม่ส่ง = เดือนนี้)
 */

/** แหล่งที่มาของรายการ — นำเข้าจากไฟล์ (`import_batch_id`) แยกออกก่อน (เวลา = เวลาในไฟล์ต้นฉบับ) แล้วจึงดู `source` */
export const DashboardActivitySource = {
  /** ผู้บริจาคแจ้งเองผ่านหน้า LINE OA */
  LINE_OA: 'LINE_OA',
  /** เจ้าหน้าที่บันทึกในระบบหลังบ้าน (รวมช่องทางหน้างาน `/mobile` — เจ้าหน้าที่เป็นผู้บันทึก) */
  STAFF: 'STAFF',
  /** นำเข้าจากไฟล์ข้อมูลเดิม (`SV-CR-035`) — เวลา = timestamp ในไฟล์ ไม่ใช่เวลาที่กดนำเข้า */
  IMPORT: 'IMPORT',
} as const;
export type DashboardActivitySource = (typeof DashboardActivitySource)[keyof typeof DashboardActivitySource];

/** ลำดับคงที่ = ลำดับช่องใน `DashboardActivityMinute` + ลำดับสี/legend บนหน้าเว็บ (ห้ามสลับ) */
export const DASHBOARD_ACTIVITY_SOURCES: readonly DashboardActivitySource[] = [
  DashboardActivitySource.LINE_OA,
  DashboardActivitySource.STAFF,
  DashboardActivitySource.IMPORT,
];

/** 1 วัน = 1,440 นาที (เวลาไทยไม่มี DST) */
export const DASHBOARD_ACTIVITY_MINUTES_PER_DAY = 1440;

/** เวลาสูงสุดต่อคำสั่ง SQL ของ endpoint นี้ (วินาที · MariaDB `max_statement_time`) — เกิน = 503 `DASHBOARD_ACTIVITY_TIMEOUT` (ไม่กิน DB นาน) */
export const DASHBOARD_ACTIVITY_TIMEOUT_SECONDS = 8;

/** query — `sources` = รายการคั่นจุลภาค เช่น `LINE_OA,STAFF` · ไม่ส่ง/ว่าง = ทุกแหล่ง · ค่าที่ไม่รู้จัก → 422 `{ field: 'sources' }` */
export interface DashboardActivityQuery extends DashboardSummaryQuery {
  sources?: string;
}

/**
 * `"LINE_OA,STAFF"` → แหล่งที่เลือก (เรียงตาม `DASHBOARD_ACTIVITY_SOURCES` · ตัดซ้ำ) · ไม่ส่ง/ว่าง = ทุกแหล่ง · มีค่าที่ไม่รู้จัก = `null` (→ 422)
 * ใช้ทั้ง API (ตรวจ query) และหน้าเว็บ (สร้าง query) ให้กติกาตรงกัน
 */
export function dashboardActivitySourcesOf(raw: string | null | undefined): DashboardActivitySource[] | null {
  const tokens = (raw ?? '')
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token !== '');
  if (tokens.length === 0) return [...DASHBOARD_ACTIVITY_SOURCES];
  if (tokens.some((token) => !(DASHBOARD_ACTIVITY_SOURCES as readonly string[]).includes(token))) return null;
  return DASHBOARD_ACTIVITY_SOURCES.filter((source) => tokens.includes(source));
}

/**
 * จำนวนรายการต่อ "นาทีของวัน" (เวลาไทย · รวมทุกวันในช่วง) — tuple เพื่อให้ payload เล็ก (สูงสุด 1,440 แถว):
 * `[minuteOfDay 0–1439, LINE_OA, STAFF, IMPORT]` · ส่งเฉพาะนาทีที่มีอย่างน้อย 1 รายการ · เรียงตาม minuteOfDay
 * **นับทุกแหล่งเสมอ** (ไม่ขึ้นกับ `sources`) — หน้าเว็บกรองแท่งเองและแสดงจำนวนบนปุ่มแหล่งที่ไม่ได้เลือกได้
 */
export type DashboardActivityMinute = readonly [minuteOfDay: number, lineOa: number, staff: number, imported: number];

/** ช่วงเวลาจริงที่มีรายการมากที่สุด (ไม่ใช่ผลรวมหลายวัน) — `at` = เวลาไทย `YYYY-MM-DD HH:mm` (ต่อชั่วโมง: นาที = `00`) */
export interface DashboardActivityPeak {
  at: string;
  count: number;
}

export interface DashboardActivityView {
  range: DashboardRangeView;
  /** ISO เวลาที่คำนวณ (ไม่ cache) */
  generatedAt: string;
  /** แหล่งที่นับใน `total` / `peakHour` / `peakMinute` (หลังกรองด้วย `sources`) */
  sources: DashboardActivitySource[];
  /** จำนวนรายการของแหล่งที่เลือก ในช่วง */
  total: number;
  /** จำนวนรายการแยกแหล่ง (ทุกแหล่ง ไม่ขึ้นกับ `sources`) */
  bySource: Record<DashboardActivitySource, number>;
  /** จำนวนวันที่ใช้หารค่าเฉลี่ยต่อวัน = `from` → `min(to, วันนี้)` (ไม่นับวันในอนาคต · อย่างน้อย 1) */
  averageDays: number;
  minutes: DashboardActivityMinute[];
  /** ชั่วโมงจริงที่มีรายการมากที่สุด (แหล่งที่เลือก · เสมอกัน = เวลาก่อน) · ไม่มีรายการ = `null` */
  peakHour: DashboardActivityPeak | null;
  /** นาทีจริงที่มีรายการมากที่สุด (แหล่งที่เลือก · เสมอกัน = เวลาก่อน) · ไม่มีรายการ = `null` */
  peakMinute: DashboardActivityPeak | null;
}
