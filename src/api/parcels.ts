import type { DonationActorView } from './donations';
import { OrderStatus } from './orders';
import type { ApiListResponse } from './response';

/**
 * จัดการข้อมูลพัสดุ (`SV-CR-036` · SV-ADR-211…214 · `T-336` API นำเข้า · `T-337` ผูก/ลบ/sync · `T-338`/`T-339` เว็บ)
 *
 * subject `parcels` (ต่อจาก `orders`): READ_ONLY ดู list/view/ประวัติ · MAINTAIN นำเข้า · แก้หมายเหตุ · ผูก/เลิกผูก · FULL ลบพัสดุ + ลบชุด ·
 *   การกระทำที่เขียนออเดอร์ (ผูก · เลิกผูก · ลบพัสดุที่ผูกอยู่) ต้องมี `orders` ≥ MAINTAIN ด้วย · แนะนำ/ค้นหาออเดอร์ต้องมี `orders` ≥ READ_ONLY
 * API: `/parcel-imports/*` (ชุดนำเข้า) · `/parcels/*` (พัสดุรายตัว)
 * เงิน/น้ำหนัก = ข้อความทศนิยม (`"43.00"` · `"0.932"`) · เวลา = ISO (UTC)
 */

/** ขนส่งต้นทางของไฟล์ (`parcel_imports.carrier` VARCHAR(30)) */
export const ParcelCarrier = {
  THAILAND_POST: 'THAILAND_POST',
} as const;
export type ParcelCarrier = (typeof ParcelCarrier)[keyof typeof ParcelCarrier];
export const PARCEL_CARRIERS = Object.values(ParcelCarrier) as readonly ParcelCarrier[];

/**
 * หน้าเว็บติดตามสถานะพัสดุของขนส่ง (**ลิงก์ภายนอก** · SV-ADR-215 · `T-340`) — `{trackingNo}` = เลขพัสดุ (encode แล้ว) ·
 * ไปรษณีย์ไทย: เปิดหน้าแล้วค้นเลขให้ทันที (ตรวจ 2026-12-16) · เพิ่มขนส่งใหม่ = เพิ่ม enum + URL ที่นี่
 */
export const PARCEL_CARRIER_TRACKING_URL: Readonly<Record<ParcelCarrier, string>> = {
  [ParcelCarrier.THAILAND_POST]: 'https://track.thailandpost.co.th/?trackNumber={trackingNo}',
};

/** URL ติดตามพัสดุของขนส่งนั้น — ขนส่งที่ไม่รู้จัก / เลขว่าง = `null` (ไม่แสดงลิงก์) */
export function parcelTrackingUrl(carrier: string, trackingNo: string): string | null {
  const value = trackingNo.trim();
  if (!value || !Object.prototype.hasOwnProperty.call(PARCEL_CARRIER_TRACKING_URL, carrier)) return null;
  return PARCEL_CARRIER_TRACKING_URL[carrier as ParcelCarrier].replace('{trackingNo}', encodeURIComponent(value));
}

/**
 * รูปแบบรายงาน (`parcel_imports.format` VARCHAR(40) · SV-ADR-212) —
 * `THAILAND_POST_BOX` = แบบกล่อง (หัวแถว 1 · "หมายเลขสิ่งของ" · ไม่มีวันที่ → กรอกวันเวลาฝากส่งในฟอร์ม ใช้กับทุกแถว) ·
 * `THAILAND_POST_ENVELOPE` = แบบซอง (หัวตารางใต้ชื่อรายงาน · "หมายเลข Barcode" · วันที่ฝากส่ง พ.ศ. + เวลา ต่อแถว · ท้ายมีแถว "รวม")
 */
export const ParcelImportFormat = {
  THAILAND_POST_BOX: 'THAILAND_POST_BOX',
  THAILAND_POST_ENVELOPE: 'THAILAND_POST_ENVELOPE',
} as const;
export type ParcelImportFormat = (typeof ParcelImportFormat)[keyof typeof ParcelImportFormat];
export const PARCEL_IMPORT_FORMATS = Object.values(ParcelImportFormat) as readonly ParcelImportFormat[];

/** ขนส่งของแต่ละรูปแบบ — ส่ง `carrier` ไม่ตรงกับ `format` = 422 `VALIDATION_FAILED { field: 'format', reason: 'CARRIER_MISMATCH' }` */
export const PARCEL_IMPORT_FORMAT_CARRIER: Readonly<Record<ParcelImportFormat, ParcelCarrier>> = {
  THAILAND_POST_BOX: ParcelCarrier.THAILAND_POST,
  THAILAND_POST_ENVELOPE: ParcelCarrier.THAILAND_POST,
};

/** รูปแบบที่ไม่มีวันที่ในไฟล์ → ต้องส่ง `postedAt` (ISO) มาพร้อมไฟล์ */
export const PARCEL_IMPORT_FORMAT_REQUIRES_POSTED_AT: Readonly<Record<ParcelImportFormat, boolean>> = {
  THAILAND_POST_BOX: true,
  THAILAND_POST_ENVELOPE: false,
};

/** ชนิดไฟล์ที่เก็บ (`parcel_imports.file_type`) — ตัดสินจากนามสกุล + เนื้อไฟล์ (zip = xlsx) */
export const ParcelImportFileType = {
  XLSX: 'XLSX',
  CSV: 'CSV',
} as const;
export type ParcelImportFileType = (typeof ParcelImportFileType)[keyof typeof ParcelImportFileType];

export const PARCEL_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
/** แถวข้อมูล (ไม่นับหัว/แถวว่าง/แถวรวม) */
export const PARCEL_IMPORT_MAX_ROWS = 5000;
/** หาหัวตารางใน N แถวแรกของชีต */
export const PARCEL_IMPORT_HEADER_SCAN_ROWS = 30;
export const PARCEL_IMPORT_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
/** หมายเหตุของชุดนำเข้า (`parcel_imports.note` VARCHAR(1000)) */
export const PARCEL_IMPORT_NOTE_MAX = 1000;
export const PARCEL_IMPORT_FILE_NAME_MAX = 255;
/** เลขพัสดุหลังตัดช่องว่าง + ตัวพิมพ์ใหญ่ (`parcels.tracking_no` VARCHAR(40)) */
export const PARCEL_TRACKING_NO_PATTERN = /^[A-Z0-9-]{6,40}$/;
export const PARCEL_RECIPIENT_NAME_MAX = 200;
/** ช่องของพัสดุ 1 แถว — ใช้เป็น `field` ของปัญหาในหน้า review (เว็บแปลด้วยป้ายคอลัมน์ของตัวเอง) */
export const ParcelField = {
  TRACKING_NO: 'trackingNo',
  SERVICE_FEE: 'serviceFee',
  WEIGHT_KG: 'weightKg',
  RECIPIENT_NAME: 'recipientName',
  POSTCODE: 'postcode',
  POSTED_AT: 'postedAt',
} as const;
export type ParcelField = (typeof ParcelField)[keyof typeof ParcelField];

/** คอลัมน์ในไฟล์ — วันที่/เวลาฝากส่งแยก 2 คอลัมน์ (แบบซอง) รวมเป็น `postedAt` */
export const ParcelImportColumn = {
  TRACKING_NO: 'trackingNo',
  SERVICE_FEE: 'serviceFee',
  WEIGHT_KG: 'weightKg',
  RECIPIENT_NAME: 'recipientName',
  POSTCODE: 'postcode',
  POSTED_DATE: 'postedDate',
  POSTED_TIME: 'postedTime',
} as const;
export type ParcelImportColumn = (typeof ParcelImportColumn)[keyof typeof ParcelImportColumn];

/**
 * หัวคอลัมน์ที่รับต่อรูปแบบ (ทุกคอลัมน์ในนี้บังคับ) — ตัวแรก = ชื่อที่แสดง (`missingColumns`) · เทียบแบบ normalize (`normalizeParcelHeader`)
 * คอลัมน์อื่นในไฟล์ (ลำดับ · หมายเลข TR · บริการ · ฯลฯ) ไม่ใช้
 */
export const PARCEL_IMPORT_COLUMNS: Readonly<Record<ParcelImportFormat, Partial<Record<ParcelImportColumn, readonly string[]>>>> = {
  THAILAND_POST_BOX: {
    trackingNo: ['หมายเลขสิ่งของ'],
    serviceFee: ['ค่าบริการ (บ.)', 'ค่าบริการ [บ.]', 'ค่าบริการ (บาท)'],
    weightKg: ['น้ำหนัก (กก.)', 'น้ำหนัก (กก)', 'น้ำหนัก'],
    recipientName: ['ชื่อผู้รับ'],
    postcode: ['ที่ทำการปลายทางผู้รับ', 'รหัสไปรษณีย์ปลายทาง', 'รหัสไปรษณีย์'],
  },
  THAILAND_POST_ENVELOPE: {
    trackingNo: ['หมายเลข Barcode', 'หมายเลขบาร์โค้ด'],
    serviceFee: ['ค่าบริการ (บาท)', 'ค่าบริการ (บ.)', 'ค่าบริการ [บ.]'],
    weightKg: ['น้ำหนัก', 'น้ำหนัก (กก.)', 'น้ำหนัก (กก)'],
    recipientName: ['ชื่อผู้รับ'],
    postcode: ['รหัสไปรษณีย์ปลายทาง', 'ที่ทำการปลายทางผู้รับ', 'รหัสไปรษณีย์'],
    postedDate: ['วันที่ฝากส่ง'],
    postedTime: ['เวลา'],
  },
};

/** หัวคอลัมน์แบบเทียบได้ — ตัดช่องว่างทุกตัว · `[]` → `()` · ตัด `.` · ตัวพิมพ์เล็ก */
export function normalizeParcelHeader(label: string): string {
  return label.replace(/[\s\u200b-\u200d\ufeff]+/g, '').replace(/\[/g, '(').replace(/\]/g, ')').replace(/\./g, '').toLowerCase();
}

/** เหตุที่ปฏิเสธทั้งไฟล์ — 422 `PARCEL_IMPORT_FILE_INVALID { reason, missingColumns?, detectedFormat?, maxBytes?, maxRows? }` */
export const ParcelImportFileInvalidReason = {
  FILE_REQUIRED: 'FILE_REQUIRED',
  UNSUPPORTED_TYPE: 'UNSUPPORTED_TYPE',
  TOO_LARGE: 'TOO_LARGE',
  UNREADABLE: 'UNREADABLE',
  HEADER_NOT_FOUND: 'HEADER_NOT_FOUND',
  NO_DATA_ROWS: 'NO_DATA_ROWS',
  TOO_MANY_ROWS: 'TOO_MANY_ROWS',
} as const;
export type ParcelImportFileInvalidReason = (typeof ParcelImportFileInvalidReason)[keyof typeof ParcelImportFileInvalidReason];

/** `details` ของ `PARCEL_IMPORT_FILE_INVALID` */
export interface ParcelImportFileInvalidDetails {
  reason: ParcelImportFileInvalidReason;
  /** `HEADER_NOT_FOUND` — ชื่อหัวคอลัมน์ (ตัวแรกของ `PARCEL_IMPORT_COLUMNS`) ที่ไม่พบในแถวที่ใกล้เคียงที่สุด */
  missingColumns?: string[];
  /** `HEADER_NOT_FOUND` — หัวตารางตรงกับ**อีก**รูปแบบ (ให้เว็บเสนอสลับรูปแบบ) */
  detectedFormat?: ParcelImportFormat;
  maxBytes?: number;
  maxRows?: number;
}

export const ParcelPreviewRowStatus = {
  OK: 'OK',
  DUPLICATE_IN_FILE: 'DUPLICATE_IN_FILE',
  DUPLICATE_IN_SYSTEM: 'DUPLICATE_IN_SYSTEM',
  INVALID: 'INVALID',
} as const;
export type ParcelPreviewRowStatus = (typeof ParcelPreviewRowStatus)[keyof typeof ParcelPreviewRowStatus];

export const ParcelPreviewIssueReason = {
  REQUIRED: 'REQUIRED',
  FORMAT: 'FORMAT',
} as const;
export type ParcelPreviewIssueReason = (typeof ParcelPreviewIssueReason)[keyof typeof ParcelPreviewIssueReason];

export interface ParcelPreviewIssue {
  field: ParcelField;
  reason: ParcelPreviewIssueReason;
}

/** แถวในไฟล์ (หลังหัวตาราง) — ค่าที่อ่านได้แล้ว · อ่านไม่ได้ = ข้อความดิบ (เลขพัสดุ/ชื่อ/รหัสไปรษณีย์) หรือ `null` (เงิน/น้ำหนัก/เวลา) */
export interface ParcelPreviewRow {
  /** แถวในชีต (1 = แถวแรกของไฟล์) */
  rowNo: number;
  trackingNo: string;
  recipientName: string;
  postcode: string;
  serviceFee: string | null;
  weightKg: string | null;
  /** ISO (UTC) */
  postedAt: string | null;
  status: ParcelPreviewRowStatus;
  issues: ParcelPreviewIssue[];
  /** `DUPLICATE_IN_SYSTEM` — ชุดนำเข้าที่มีเลขนี้อยู่แล้ว (พัสดุที่ยังไม่ลบ) */
  existing?: { importId: string; fileName: string };
}

export interface ParcelImportPreviewTotals {
  rows: number;
  importable: number;
  duplicateInFile: number;
  duplicateInSystem: number;
  invalid: number;
}

/** `POST /parcel-imports/preview` (ไม่เขียน DB) */
export interface ParcelImportPreview {
  /** SHA-256 hex ของไฟล์ — ส่งกลับตอนยืนยัน */
  sha256: string;
  fileName: string;
  fileType: ParcelImportFileType;
  carrier: ParcelCarrier;
  format: ParcelImportFormat;
  /** วันเวลาฝากส่งที่กรอก (แบบกล่อง) ISO · แบบซอง = `null` */
  postedAt: string | null;
  totals: ParcelImportPreviewTotals;
  /** Σ ของแถวที่นำเข้าได้ */
  sums: { serviceFee: string; weightKg: string };
  /** ช่วงวันเวลาฝากส่งของแถวที่นำเข้าได้ (ISO) · ไม่มีแถว = `null` */
  postedRange: { from: string | null; to: string | null };
  rows: ParcelPreviewRow[];
}

/** `POST /parcel-imports` → 201 */
export interface ParcelImportCreated {
  id: string;
}

/** `GET /parcel-imports/options` */
export interface ParcelImportOptions {
  /** เวลา server (ISO) — ค่าเริ่มของวันเวลาฝากส่ง (แบบกล่อง) */
  now: string;
  carriers: ParcelCarrier[];
  formats: { code: ParcelImportFormat; carrier: ParcelCarrier; requiresPostedAt: boolean }[];
}

/** เรียง list ชุดนำเข้า (ตั้งชื่อแบบ `OrderSort`) — ค่าเท่ากัน = id ล่าสุดก่อน */
export const ParcelImportSort = {
  IMPORTED_DESC: 'imported_desc',
  IMPORTED_ASC: 'imported_asc',
  FILE_NAME_ASC: 'file_name_asc',
  FILE_NAME_DESC: 'file_name_desc',
} as const;
export type ParcelImportSort = (typeof ParcelImportSort)[keyof typeof ParcelImportSort];
/** ลำดับตัวเลือกใน dropdown "เรียงตาม" (ตัวแรก = ค่าเริ่มต้น) */
export const PARCEL_IMPORT_SORTS = Object.values(ParcelImportSort) as readonly ParcelImportSort[];
export const PARCEL_IMPORT_SORT_DEFAULT: ParcelImportSort = ParcelImportSort.IMPORTED_DESC;

/** query ของ `GET /parcel-imports` — `q` ค้นชื่อไฟล์ + หมายเหตุ */
export interface ParcelImportListQuery {
  /** ชื่อไฟล์/หมายเหตุ · `12` หรือ `#12` = รหัสชุดด้วย (`SV-CR-037` §4) */
  q?: string;
  carrier?: ParcelCarrier;
  format?: ParcelImportFormat;
  sort?: ParcelImportSort;
  page?: number;
  perPage?: number;
}

/** แถวใน list ชุดนำเข้า — ตัวนับ/ผลรวมนับเฉพาะพัสดุที่ยังไม่ลบ */
export interface ParcelImportListItem {
  id: string;
  /** = `created_at` */
  importedAt: string;
  importedBy: DonationActorView | null;
  carrier: ParcelCarrier;
  format: ParcelImportFormat;
  fileName: string;
  fileType: ParcelImportFileType;
  note: string | null;
  parcelCount: number;
  linkedCount: number;
  totalServiceFee: string;
  totalWeightKg: string;
}

export interface ParcelImportSummary {
  parcelCount: number;
  linkedCount: number;
  unlinkedCount: number;
  totalServiceFee: string;
  totalWeightKg: string;
  /** ISO · ไม่มีพัสดุ = `null` */
  postedFrom: string | null;
  postedTo: string | null;
}

/** สถิติ ณ ตอนนำเข้า (ไม่เปลี่ยนตามการลบภายหลัง) */
export interface ParcelImportStats {
  rowsTotal: number;
  rowsImported: number;
  rowsDuplicate: number;
  rowsInvalid: number;
}

/** `GET /parcel-imports/:id` (ชุดที่ลบ = 404 `PARCEL_IMPORT_NOT_FOUND`) */
export interface ParcelImportView extends ParcelImportListItem {
  /** วันเวลาฝากส่งที่กรอกตอนนำเข้า (แบบกล่อง) ISO · แบบซอง = `null` */
  postedAtInput: string | null;
  updatedAt: string;
  updatedBy: DonationActorView | null;
  summary: ParcelImportSummary;
  stats: ParcelImportStats;
}

/** `PATCH /parcel-imports/:id` — ว่าง/`null` = ล้างหมายเหตุ */
export interface ParcelImportNoteInput {
  note: string | null;
}

/** `DELETE /parcel-imports/:id` */
export interface ParcelImportDeleteResult {
  id: string;
  deleted: true;
}

/** แท็บของตารางพัสดุในชุด */
export const ParcelLinkFilter = {
  ALL: 'ALL',
  LINKED: 'LINKED',
  UNLINKED: 'UNLINKED',
} as const;
export type ParcelLinkFilter = (typeof ParcelLinkFilter)[keyof typeof ParcelLinkFilter];
export const PARCEL_LINK_FILTERS = Object.values(ParcelLinkFilter) as readonly ParcelLinkFilter[];

/** query ของ `GET /parcel-imports/:id/parcels` — `q` ค้นเลขพัสดุ · ชื่อผู้รับ · รหัสไปรษณีย์ · เลขออเดอร์ */
export interface ParcelListQuery {
  link?: ParcelLinkFilter;
  q?: string;
  page?: number;
  perPage?: number;
}

/** ออเดอร์ที่พัสดุผูกอยู่ (join สด) */
export interface ParcelOrderRef {
  id: string;
  orderNo: string;
  status: OrderStatus;
  recipientName: string;
  /** จำนวนพัสดุ (ยังไม่ลบ) ที่ผูกออเดอร์นี้ รวมชิ้นนี้ — ≥ 2 = ตารางแสดง `ORD-… (2)` (`SV-CR-037` §1 · `T-342`) */
  parcelCount: number;
}

/** พัสดุ 1 ชิ้นในชุด — เรียง `row_no` */
export interface ParcelView {
  id: string;
  importId: string;
  rowNo: number;
  trackingNo: string;
  recipientName: string;
  postcode: string;
  serviceFee: string;
  weightKg: string;
  postedAt: string;
  order: ParcelOrderRef | null;
  linkedAt: string | null;
  linkedBy: DonationActorView | null;
  /** ขนส่งของชุดนำเข้า (`SV-CR-037` · `T-342` — หน้ารายการพัสดุทั้งหมดใช้ทำลิงก์ติดตามต่อแถว) */
  carrier: ParcelCarrier;
}

/** จำนวนต่อแท็บตามตัวกรองเดียวกับ list **ยกเว้น `link`** */
export interface ParcelLinkCounts {
  all: number;
  linked: number;
  unlinked: number;
}

export interface ParcelListResponse extends ApiListResponse<ParcelView> {
  counts: ParcelLinkCounts;
}

// ── ผูก/เลิกผูก/ลบ (`T-337` · SV-ADR-213) ─────────────────────────────────────────────────────────

/** สถานะออเดอร์ที่ผูกพัสดุได้ (+ ยังไม่ลบ + `delivery_method = SHIPPING`) — นอกนี้ 409 `PARCEL_ORDER_NOT_LINKABLE { status, deliveryMethod }` */
export const PARCEL_LINKABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.RECEIVED,
];

/** `GET /parcels/:id/order-suggestions` ≤ 3 ใบ */
export const PARCEL_ORDER_SUGGESTIONS_MAX = 3;
/** `GET /parcels/:id/order-search?q=` ≤ 20 ใบ · q ≥ 2 ตัว */
export const PARCEL_ORDER_SEARCH_MAX = 20;
export const PARCEL_ORDER_SEARCH_MIN_QUERY = 2;
export const PARCEL_ORDER_SEARCH_MAX_QUERY = 100;
/** ที่อยู่สั้นในแถวผลลัพธ์ */
export const PARCEL_ADDRESS_SHORT_MAX = 80;
/** `POST /parcels/bulk-delete` */
export const PARCEL_BULK_DELETE_MAX = 500;

export const ParcelNameMatch = {
  EXACT: 'EXACT',
  PARTIAL: 'PARTIAL',
  NONE: 'NONE',
} as const;
export type ParcelNameMatch = (typeof ParcelNameMatch)[keyof typeof ParcelNameMatch];

/** แถวผลลัพธ์แนะนำ/ค้นหาออเดอร์ */
export interface ParcelOrderCandidate {
  id: string;
  orderNo: string;
  status: OrderStatus;
  recipientName: string;
  postcode: string | null;
  addressShort: string | null;
  createdAt: string;
  totalQty: number;
  /** พัสดุที่ผูกออเดอร์นี้อยู่แล้ว (ไม่ว่าง = แสดงจาง + ยืนยัน "ผูกเพิ่ม") */
  linkedParcels: { trackingNo: string }[];
  match: { firstName: ParcelNameMatch; postcode: boolean };
}

/**
 * `POST /parcels/:id/link` — ออเดอร์มีพัสดุอื่นแล้ว + ไม่ส่ง `confirmAdditional: true` → 409 `PARCEL_ORDER_HAS_PARCEL { trackingNos }` ·
 * `replaceOrderId` (`SV-CR-037` §3 · `T-342`) = **ย้ายผูก**: พัสดุต้องผูกใบนี้อยู่ (ไม่ตรง/ไม่ได้ผูก = 409 `PARCEL_ALREADY_LINKED` / `PARCEL_NOT_LINKED`) →
 * transaction เดียว เลิกผูกใบเดิม (คืนค่าตาม SV-ADR-213) แล้วผูกใบใหม่ · `orderId` = ใบเดิม = 422
 */
export interface ParcelLinkInput {
  orderId: string;
  confirmAdditional?: boolean;
  replaceOrderId?: string;
}

/** `POST /parcels/bulk-delete` */
export interface ParcelBulkDeleteInput {
  ids: string[];
}

/** ผลลบพัสดุ (รายตัว · หลายตัว · ทั้งชุด) — `unlinked` = จำนวนที่เลิกผูกออเดอร์ก่อนลบ */
export interface ParcelDeleteResult {
  deleted: number;
  unlinked: number;
}

/** พัสดุที่ผูกออเดอร์ — `GET /orders/:id` ช่อง `parcels` (`T-337` · ไม่มี = `[]`) */
export interface OrderParcelView {
  id: string;
  importId: string;
  trackingNo: string;
  carrier: ParcelCarrier;
  serviceFee: string;
  weightKg: string;
  recipientName: string;
  postcode: string;
  postedAt: string;
  linkedAt: string | null;
  linkedBy: DonationActorView | null;
}

/** หน้า LINE OA รายละเอียดออเดอร์ (`T-337`) — **ไม่ส่ง** ค่าบริการ/น้ำหนัก */
export interface LiffOrderParcelView {
  trackingNo: string;
  carrier: ParcelCarrier;
  postedAt: string;
}

// ── เมนู "จัดการพัสดุ" (`SV-CR-037` · SV-ADR-216/217 · `T-342`) ─────────────────────────────────

/** ลำดับของ `GET /parcels` (รายการพัสดุทั้งหมด) — ค่าเริ่ม ฝากส่งล่าสุด */
export const ParcelSort = {
  POSTED_DESC: 'POSTED_DESC',
  POSTED_ASC: 'POSTED_ASC',
  IMPORTED_DESC: 'IMPORTED_DESC',
  TRACKING_ASC: 'TRACKING_ASC',
} as const;
export type ParcelSort = (typeof ParcelSort)[keyof typeof ParcelSort];
export const PARCEL_SORTS = Object.values(ParcelSort) as readonly ParcelSort[];
export const PARCEL_SORT_DEFAULT: ParcelSort = ParcelSort.POSTED_DESC;

/**
 * query ของ `GET /parcels` + `GET /parcels/ids` — พัสดุทุกชุดที่ยังไม่ลบ · `q` = เลขพัสดุ/ชื่อผู้รับ/รหัสไปรษณีย์/เลขออเดอร์ ·
 * `dateFrom`/`dateTo` = วันฝากส่ง `YYYY-MM-DD` (เวลาไทย · รวมวันปลาย) · `importId` = เฉพาะชุดนั้น · `counts` ตามตัวกรองทั้งหมดยกเว้น `link`
 */
export interface ParcelAllListQuery extends ParcelListQuery {
  carrier?: ParcelCarrier;
  dateFrom?: string;
  dateTo?: string;
  importId?: string;
  sort?: ParcelSort;
}

/** ids ของรายการเพื่อไล่ ‹ › ใน popup ผูก (snapshot ตอนเปิด) — ลำดับเดียวกับ list · เกิน `PARCEL_NAV_IDS_MAX` = ตัด + `truncated` */
export const PARCEL_NAV_IDS_MAX = 5000;
export interface ParcelIdsResponse {
  ids: string[];
  total: number;
  truncated: boolean;
}

/** `GET /parcels/lookup` ฝั่งออเดอร์ — แนะนำ ≤ 5 (ยังไม่ผูก + ชื่อต้น + รหัสไปรษณีย์ตรง · ใหม่ก่อน) · ค้นหา ≤ 20 (q ≥ 2 ตัว · ที่ผูกออเดอร์อื่นอยู่ท้าย) */
export const PARCEL_LOOKUP_SUGGESTIONS_MAX = 5;
export const PARCEL_LOOKUP_SEARCH_MAX = 20;

/**
 * query ของ `GET /parcels/lookup` (parcels READ_ONLY + orders READ_ONLY) — `orderId` = ออเดอร์ที่กำลังแก้ (ชิ้นที่ผูกใบนี้ = `linkedHere`) ·
 * `name`/`postcode` = ผู้รับตามฟอร์ม (ไม่ส่ง + มี `orderId` = ใช้ของออเดอร์) · มี `q` = โหมดค้นหา · ไม่มี = โหมดแนะนำ
 */
export interface ParcelLookupQuery {
  orderId?: string;
  name?: string;
  postcode?: string;
  q?: string;
}

/** สถานะของพัสดุเทียบกับออเดอร์ที่กำลังแก้ — `LINKED_OTHER` = เลือกไม่ได้ (1 พัสดุ = 1 ออเดอร์) */
export const ParcelLookupState = {
  AVAILABLE: 'AVAILABLE',
  LINKED_HERE: 'LINKED_HERE',
  LINKED_OTHER: 'LINKED_OTHER',
} as const;
export type ParcelLookupState = (typeof ParcelLookupState)[keyof typeof ParcelLookupState];

export interface ParcelLookupRow {
  id: string;
  importId: string;
  carrier: ParcelCarrier;
  trackingNo: string;
  recipientName: string;
  postcode: string;
  weightKg: string;
  serviceFee: string;
  postedAt: string;
  state: ParcelLookupState;
  /** ออเดอร์ที่ผูกอยู่ (`LINKED_HERE` / `LINKED_OTHER`) */
  order: { id: string; orderNo: string } | null;
  match: { firstName: ParcelNameMatch; postcode: boolean };
}

export interface ParcelLookupResponse {
  /** ชิ้นที่ผูกออเดอร์นี้อยู่แล้ว (มี `orderId`) — แสดงบนสุด */
  linkedHere: ParcelLookupRow[];
  /** โหมดแนะนำ (ไม่มี `q`) */
  suggestions: ParcelLookupRow[];
  /** โหมดค้นหา (มี `q`) — `AVAILABLE` → `LINKED_HERE` → `LINKED_OTHER` */
  results: ParcelLookupRow[];
}
