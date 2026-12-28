/**
 * RBAC — DOM-03
 * SV-BASE เหลือ 6 เมนู (SVB-KEEP-07) · เพิ่มเมนูใหม่ในระบบลูก → เพิ่ม key ที่นี่ + `nav.<key>` ใน locale (สูตรใน T-053)
 * ระบบลูก e-Donation เพิ่ม `donors` (ผู้บริจาค · `SV-CR-003` · SV-ADR-043) · `souvenirs` + `orders` (`SV-CR-004` · SV-ADR-050 · `T-077`)
 * · `donations` (รายการบริจาค · `SV-CR-005` · SV-ADR-053 · `T-084`) · `programs` + `funds` + `campaigns` (โครงสร้างการรับบริจาค · `SV-CR-006` · SV-ADR-086/087 · `T-125`) · `contact_channels` (`SV-CR-009` · SV-ADR-094 · `T-136`) · `reports` (`SV-CR-009` · SV-ADR-095 · `T-138`)
 * · `parcels` (ข้อมูลพัสดุ · ต่อจาก `orders` · `SV-CR-036` · SV-ADR-211 · `T-336`)
 * · `donor_groups` (กลุ่มผู้บริจาค · `SV-CR-016` §4 · SV-ADR-121 · `T-173` — `T-186` ย้ายจากต่อ `donors` ไปต่อ `reports` · SV-ADR-134)
 * — ลำดับที่นี่ = ลำดับแถวในเมทริกซ์สิทธิ์ (ตรงกับ sidebar: Dashboard → Chat → ผู้บริจาค → รายการบริจาค → ออเดอร์ → [โปรแกรม → กองทุน → แคมเปญ] → [ของที่ระลึก] → รายงาน →
 *   กลุ่มผู้บริจาค → [ช่องทางติดต่อ] → … · SV-ADR-089 → SV-ADR-093 · `T-135` → SV-ADR-134 · `T-186`)
 * กลุ่ม root admin ได้สิทธิ์เต็มอัตโนมัติผ่าน flag `isSuperAdmin` ไม่ใช่ permission rows (REQ-GRP-011)
 */
export const PermissionSubject = {
  DASHBOARD: 'dashboard',
  CHAT: 'chat',
  /** ผู้บริจาค (e-Donation) — READ_ONLY ดู · MAINTAIN เพิ่ม/แก้/ยกเลิกผูก LINE · FULL ลบ (`REQ-DNR-*`) */
  DONORS: 'donors',
  /** รายการบริจาค (e-Donation) — READ_ONLY ดู list/view/สลิป · MAINTAIN สร้าง/แก้/ยืนยัน/ปฏิเสธ/อัปโหลด-ลบสลิป · FULL ลบ (soft · ทุกสถานะ) (`REQ-DNT-*` · `SV-CR-005` ข้อ 3.1) */
  DONATIONS: 'donations',
  /**
   * Mobile หน้างาน (e-Donation · `/mobile` · ไม่มีเมนูใน sidebar ของ CMS — `SV-CR-042` · SV-ADR-232) — READ_ONLY ดูรายการบริจาคตามสถานะที่เปิดในตั้งค่า ·
   * MAINTAIN สร้าง/แก้รายการสถานะ "หน้างาน" + ไฟล์หลักฐาน · FULL ลบรายการสถานะ "หน้างาน" · ไม่เกี่ยวกับสิทธิ์ `donations` ของ CMS · migration `0081` ให้กลุ่มเดิมได้ระดับเท่า `donations`
   */
  MOBILE: 'mobile',
  /** ออเดอร์จัดส่งของที่ระลึก (e-Donation) — READ_ONLY ดู/พิมพ์ใบแปะหน้า · MAINTAIN สร้าง/แก้/ยืนยัน/จัดส่ง/ยกเลิก/บันทึกว่าพิมพ์แล้ว · FULL ลบ (ร่างเท่านั้น) (`REQ-ORD-*`) */
  ORDERS: 'orders',
  /**
   * ข้อมูลพัสดุ (e-Donation · หน้าใต้ `/orders/parcels` · ยังไม่อยู่ใน sidebar — `SV-CR-036` §2 · SV-ADR-211) — READ_ONLY ดู list/view/ประวัติ ·
   * MAINTAIN นำเข้ารายงานขนส่ง · แก้หมายเหตุ · ผูก/เลิกผูกออเดอร์ · FULL ลบพัสดุ + ลบชุดนำเข้า ·
   * การกระทำที่เขียนออเดอร์ต้องมี `orders` ≥ MAINTAIN ด้วย · migration `0075` ให้กลุ่มเดิมได้ระดับเท่า `orders`
   */
  PARCELS: 'parcels',
  /** โปรแกรม (e-Donation · ภารกิจ 1→N กองทุน) — READ_ONLY ดู/ประวัติ · MAINTAIN เพิ่ม/แก้/เปิด-ปิดใช้งาน · FULL ลบ (soft · ไม่มีกองทุนอ้าง) (`REQ-FND-*` · SV-ADR-087) */
  PROGRAMS: 'programs',
  /** กองทุน (e-Donation · ตัวรับเงิน 1→N แคมเปญ) — READ_ONLY ดู/ประวัติ · MAINTAIN เพิ่ม/แก้/เปิด-ปิดใช้งาน · FULL ลบ (soft · ไม่มีแคมเปญ/รายการบริจาคอ้าง) (`REQ-FND-*`) */
  FUNDS: 'funds',
  /** แคมเปญ (e-Donation · รอบ/กิจกรรมของกองทุน) — READ_ONLY ดู/ประวัติ · MAINTAIN เพิ่ม/แก้/เปิด-ปิดใช้งาน · FULL ลบ (soft · ไม่มีรายการบริจาคอ้าง) (`REQ-FND-*`) */
  CAMPAIGNS: 'campaigns',
  /** ของที่ระลึก (e-Donation) — READ_ONLY ดู · MAINTAIN เพิ่ม/แก้/รูป/สต็อก (lot)/หมวดหมู่ · FULL ลบ สินค้า · หมวดหมู่ · lot (`REQ-SVN-*` · `SV-CR-004` ข้อ 0) */
  SOUVENIRS: 'souvenirs',
  /** รายงาน (e-Donation · `SV-CR-009` ข้อ 2 · SV-ADR-095) — READ_ONLY ดู + ส่งออก Excel/PDF · ไม่มีการเขียน (MAINTAIN/FULL = เท่า READ_ONLY) · ทุกรายงานต้องมี READ_ONLY ของเมนูต้นทางด้วย (`REPORT_SOURCE_SUBJECTS`) */
  REPORTS: 'reports',
  /**
   * กลุ่มผู้บริจาค (e-Donation · เมนูเดี่ยว ไม่ใช่กลุ่มเมนู · ต่อจาก "รายงาน" ก่อนกลุ่ม "จัดการเนื้อหา" — `SV-CR-018` §1 · SV-ADR-134 · เดิมต่อจาก "ผู้บริจาค") —
   * READ_ONLY ดู list/view · MAINTAIN เพิ่ม/แก้/ไอคอน/ตั้ง-เลิก default · FULL ลบ (soft · ผู้บริจาคในกลุ่ม → ไม่มีกลุ่ม) ·
   * รายชื่อผู้บริจาคในกลุ่มต้องมี `donors` ≥ READ_ONLY ด้วย · ตัวเลือกในฟอร์มผู้บริจาคใช้สิทธิ์ `donors` (`REQ-DGR-*` · `SV-CR-016` §4 · SV-ADR-121)
   */
  DONOR_GROUPS: 'donor_groups',
  /** ช่องทางติดต่อ (e-Donation · กลุ่มเมนู "จัดการเนื้อหา") — READ_ONLY ดู · MAINTAIN เพิ่ม/แก้/จัดลำดับ/ไอคอน/แสดง-ซ่อน · FULL ลบ (soft) (`REQ-CNT-*` · `SV-CR-009` ข้อ 3 · SV-ADR-094) */
  CONTACT_CHANNELS: 'contact_channels',
  /**
   * นโยบายความเป็นส่วนตัว + ข้อกำหนดการใช้งาน (e-Donation · กลุ่มเมนู "จัดการเนื้อหา" · 2 เมนูย่อยใช้สิทธิ์นี้ร่วมกัน — `SV-CR-024` §2 · SV-ADR-160) —
   * READ_ONLY ดู · MAINTAIN เพิ่ม/แก้**ฉบับร่าง** · FULL เผยแพร่ + แก้เวอร์ชันที่เผยแพร่อยู่ (หน้าสาธารณะเปลี่ยนทันที) (`REQ-LGL-*`)
   */
  LEGAL_DOCUMENTS: 'legal_documents',
  /**
   * ข่าวสาร (e-Donation · กลุ่มเมนู "จัดการเนื้อหา" · `SV-CR-025` §3 · SV-ADR-163) — READ_ONLY ดู/ประวัติ · MAINTAIN เพิ่ม + แก้ข่าวที่**ยังไม่เผยแพร่** ·
   * FULL เผยแพร่/เลิกเผยแพร่ + แก้ข่าวที่เผยแพร่อยู่ + ลบ (soft) (`REQ-NWS-*`)
   */
  NEWS: 'news',
  SYSTEM_USERS: 'system_users',
  USER_GROUPS: 'user_groups',
  AUDIT_LOGS: 'audit_logs',
  SETTINGS: 'settings',
} as const;
export type PermissionSubject = (typeof PermissionSubject)[keyof typeof PermissionSubject];

export const PERMISSION_SUBJECTS = Object.values(PermissionSubject) as readonly PermissionSubject[];

/**
 * ระดับสิทธิ์ต่อเมนู — DOM-03 §3.1 · REQ-GRP-010 [MUST]
 *
 * `FULL` เพิ่มเข้ามาตามคำตอบ `Q-045` (2026-09-04): เจ้าของงานต้องการให้ "ลบเรคคอร์ด"
 * เป็นสิทธิ์ที่กำหนดแยกจาก "แก้ไข" ได้ — คนที่มีแค่ `MAINTAIN` จึงแก้ไข/ยกเลิกได้แต่ลบไม่ได้
 * ⚠️ คอลัมน์ `group_permissions.level` เป็น VARCHAR(20) จึง**ไม่ต้อง migration**
 *    และแถวเดิมที่เป็น `MAINTAIN` ยังคงเป็น `MAINTAIN` (= เสียสิทธิ์ลบ ต้องไปตั้งใหม่เอง)
 */
export const PermissionLevel = {
  NONE: 'NONE',
  READ_ONLY: 'READ_ONLY',
  MAINTAIN: 'MAINTAIN',
  FULL: 'FULL',
} as const;
export type PermissionLevel = (typeof PermissionLevel)[keyof typeof PermissionLevel];

const LEVEL_RANK: Record<PermissionLevel, number> = {
  NONE: 0,
  READ_ONLY: 1,
  MAINTAIN: 2,
  FULL: 3,
};

/** เทียบว่าสิทธิ์ที่มีถึงระดับที่ต้องการหรือยัง — ใช้ทั้ง API guard และการซ่อนปุ่มฝั่ง UI */
export function satisfiesLevel(held: PermissionLevel, required: PermissionLevel): boolean {
  return LEVEL_RANK[held] >= LEVEL_RANK[required];
}

export type PermissionMap = Partial<Record<PermissionSubject, PermissionLevel>>;
