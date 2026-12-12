/**
 * โหมดไล่ดูทีละรายการ (SV-ADR-198 · `T-301` รายการบริจาค · `T-302` ออเดอร์) — `GET /donations/nav` · `GET /orders/nav`
 * query = พารามิเตอร์ชุดเดียวกับ list ของเมนูนั้น (สถานะ/แท็บ · คำค้น · ตัวกรอง · `sort` · `page`/`perPage` ไม่มีผล) + `id` ของรายการที่เปิดอยู่ ·
 * ตัวกรอง + ลำดับ = ชุดเดียวกับ list (seek ด้วยค่าคีย์เรียงของรายการปัจจุบัน — ใช้ได้แม้รายการหลุดตัวกรองแล้ว) · ไม่พบ/ถูกลบ = 404 · สิทธิ์ = อ่านเมนูนั้น
 */

/** query เพิ่มจาก list — id ของรายการที่เปิดอยู่ (ตัวเลขล้วน · ผิดรูป/ไม่ส่ง = 400) */
export interface ListNavQuery {
  id: string;
}

/**
 * response — `position` = ลำดับที่ 1…`total` ของรายการปัจจุบันใน list ·
 * `null` = รายการปัจจุบันไม่ตรงตัวกรองแล้ว (เช่น เปลี่ยนสถานะจนหลุดแท็บ) → `prevId`/`nextId` = รายการที่ตรงตัวกรองที่อยู่ก่อน/หลังตำแหน่งของมันในลำดับเดียวกัน ·
 * `total` = จำนวนที่ตรงตัวกรอง (ไม่นับรายการปัจจุบันที่หลุดแล้ว) · หัว/ท้าย list = `null` · `*RefNo` = เลขที่ของรายการก่อน/ถัดไป (tooltip)
 */
export interface ListNavResponse {
  total: number;
  position: number | null;
  prevId: string | null;
  prevRefNo: string | null;
  nextId: string | null;
  nextRefNo: string | null;
}

/** เวลาสูงสุดต่อคำสั่ง SQL ของ endpoint นี้ (วินาที · MariaDB `max_statement_time`) — เกิน = 503 `LIST_NAV_TIMEOUT` (ไม่กิน DB นาน) */
export const LIST_NAV_TIMEOUT_SECONDS = 5;
