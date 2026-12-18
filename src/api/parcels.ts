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

/**
 * สถานะออเดอร์ที่ผูกพัสดุได้**จากฝั่งพัสดุ** (popup ผูก · `POST /parcels/:id/link` · แนะนำ/ค้นหา) (+ ยังไม่ลบ + `delivery_method = SHIPPING`) —
 * นอกนี้ 409 `PARCEL_ORDER_NOT_LINKABLE { status, deliveryMethod }` · `DRAFT` เพิ่มใน `SV-CR-038` §7 (`T-350` · SV-ADR-219)
 */
export const PARCEL_LINKABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.DRAFT,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.RECEIVED,
];

/**
 * สถานะที่ผูกพัสดุได้**จากฝั่งออเดอร์** (`parcelId` ใน create/update/status · SV-ADR-216) — คงกติกาเดิม (ร่างผูกไม่ได้ · เว็บซ่อน/บล็อกตัวเลือกตอนเป็นร่าง) ·
 * แยกจาก `PARCEL_LINKABLE_ORDER_STATUSES` เพื่อไม่ให้การเพิ่ม `DRAFT` ฝั่งพัสดุเปลี่ยนพฤติกรรมฝั่งออเดอร์ (`T-350`)
 */
export const ORDER_PARCEL_LINKABLE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.RECEIVED,
];

/** สถานะ "ปิดแล้ว" ที่ `order-search` คืน**ท้ายสุด**ให้เห็นแต่ผูกไม่ได้ (`linkable: false` · ผูก = 409 · `T-350`) — `CANCELLED` = "ปฏิเสธ" ในคำสั่งเจ้าของ (Q-187) */
export const PARCEL_CLOSED_ORDER_STATUSES: readonly OrderStatus[] = [OrderStatus.COMPLETED, OrderStatus.CANCELLED];

/** `GET /parcels/:id/order-suggestions` ≤ 3 ใบ */
export const PARCEL_ORDER_SUGGESTIONS_MAX = 3;
/** `GET /parcels/:id/order-search?q=` ≤ 20 ใบ**รวม** (ผูกได้ก่อนเต็มที่ · ปิดแล้วเติมช่องที่เหลือ — ไม่เบียดกลุ่มผูกได้) · q ≥ 2 ตัว */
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
  /** ผูกได้ไหม (`T-350`) — `false` = สถานะใน `PARCEL_CLOSED_ORDER_STATUSES` (อยู่ท้ายผลค้นหา · เว็บแสดงจาง + ปุ่มผูก disabled) · แนะนำ = `true` เสมอ */
  linkable: boolean;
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

// ── แก้ไข/เพิ่มพัสดุรายชิ้น (`SV-CR-038` §3–§4 · SV-ADR-219 · `T-349`) ─────────────────────────────

/** ค่าบริการ (บาท) สูงสุดในหน่วยสตางค์ — กติกาเดียวกับตอนนำเข้า */
export const PARCEL_SERVICE_FEE_MAX_MINOR = 9_999_999_999;
/** น้ำหนัก (กก.) สูงสุดในหน่วยกรัม — กติกาเดียวกับตอนนำเข้า */
export const PARCEL_WEIGHT_MAX_MINOR = 99_999_999;
/** ความยาวข้อความต่อช่องของฟอร์มที่ API รับ (กันข้อความยาวผิดปกติ · 400) — เกินกติกาของช่องแต่ไม่ถึงนี้ = 422 ใต้ช่อง */
export const PARCEL_INPUT_TEXT_MAX = 1000;

const ZERO_WIDTH = /[​-‍﻿]/g;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** ข้อความบรรทัดเดียว — ตัด zero-width · ช่องว่าง/ขึ้นบรรทัดหลายตัว = 1 · trim (เซลล์ในไฟล์นำเข้า + ฟอร์ม) */
export function cleanParcelText(text: string): string {
  return text.replace(ZERO_WIDTH, ' ').replace(/\s+/g, ' ').trim();
}

/** เลขพัสดุแบบที่เก็บ — ตัดช่องว่าง/zero-width ทุกตัว + ตัวพิมพ์ใหญ่ (นำเข้า · ฟอร์มแก้/เพิ่ม · ตรวจเลขซ้ำ) */
export function normalizeParcelTrackingNo(text: string): string {
  return text.replace(ZERO_WIDTH, '').replace(/\s+/g, '').toUpperCase();
}

/** ตัวเลข → หน่วยย่อย (× 10^scale ปัดครึ่งขึ้น) · ติดลบ/ไม่ใช่ตัวเลข/เกินเพดาน = `null` */
export function parcelMinorOf(num: number, scale: number, maxMinor: number): number | null {
  if (!Number.isFinite(num) || num < 0) return null;
  const minor = Math.round(num * 10 ** scale + 1e-7);
  return minor > maxMinor ? null : minor;
}

/** ข้อความทศนิยม ≥ 0 → หน่วยย่อย · ตัด `,`/ช่องว่าง/zero-width · ว่าง = `'BLANK'` · อ่านไม่ได้/ติดลบ/เกินเพดาน = `null` */
export function parcelDecimalMinor(text: string, scale: number, maxMinor: number): number | 'BLANK' | null {
  const cleaned = text.replace(ZERO_WIDTH, '').replace(/[,\s]/g, '');
  if (cleaned === '') return 'BLANK';
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(cleaned)) return null;
  return parcelMinorOf(Number(cleaned), scale, maxMinor);
}

/** รหัสไปรษณีย์ 5 หลักจากข้อความ (`10260` · `10260.0`) — อ่านไม่ได้ = `null` */
export function parcelPostcodeOf(text: string): string | null {
  const cleaned = text.replace(ZERO_WIDTH, '').trim().replace(/\.0+$/, '');
  return /^\d{5}$/.test(cleaned) ? cleaned : null;
}

/** หน่วยย่อย → ข้อความทศนิยม (`4300, 2` → `"43.00"`) */
export function formatParcelMinor(minor: number, scale: number): string {
  const sign = minor < 0 ? '-' : '';
  const digits = String(Math.abs(Math.round(minor))).padStart(scale + 1, '0');
  return `${sign}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

/**
 * `PATCH /parcels/:id` (แก้ · parcels MAINTAIN → 200) · `POST /parcel-imports/:id/parcels` (เพิ่มในชุด · MAINTAIN → 201) — ตอบ `ParcelView`
 * ค่าเป็นข้อความตามที่กรอก ตรวจด้วย `checkParcelInput` (กติกาเดียวกับตอนนำเข้า · ใช้ทั้งเว็บและ API) · ขนส่ง = ของชุดนำเข้า (ส่งไม่ได้ · SV-ADR-219)
 * ไม่ผ่าน = 422 `VALIDATION_FAILED { field, reason, issues: ParcelPreviewIssue[] }` · เลขซ้ำกับพัสดุอื่นที่ยังไม่ลบ = 409 `PARCEL_TRACKING_NO_TAKEN`
 * แก้: ไม่มีช่องเปลี่ยน = ไม่เขียน/ไม่ audit · เปลี่ยนเลขของชิ้นที่ผูก → เลขในออเดอร์ตามเฉพาะเมื่อชิ้นนี้เป็นคน sync และค่ายังเท่าเลขเดิม
 */
export interface ParcelInput {
  trackingNo: string;
  recipientName: string;
  postcode: string;
  /** บาท (`"43"` · `"43.50"`) */
  serviceFee: string;
  /** กก. (`"0.5"`) */
  weightKg: string;
  /** วันเวลาฝากส่ง ISO 8601 (มี timezone) */
  postedAt: string;
}

/** ผลตรวจ `ParcelInput` — ค่าหลังทำความสะอาด (ช่องที่ผิด = ข้อความดิบ/`null`) + ปัญหาเรียงตามลำดับช่องแบบตอนนำเข้า */
export interface ParcelInputCheck {
  trackingNo: string;
  recipientName: string;
  postcode: string;
  serviceFeeMinor: number | null;
  weightMinor: number | null;
  postedAt: Date | null;
  issues: ParcelPreviewIssue[];
}

/** วันเวลาฝากส่งจาก ISO — ว่าง `REQUIRED` · รูปแบบผิด/ปีนอก 1900–9999 `FORMAT` */
export function parcelPostedAtOf(iso: string): Date | ParcelPreviewIssueReason {
  const text = iso.trim();
  if (text === '') return ParcelPreviewIssueReason.REQUIRED;
  const date = ISO_DATE_TIME.test(text) ? new Date(text) : null;
  if (!date || Number.isNaN(date.getTime())) return ParcelPreviewIssueReason.FORMAT;
  const year = date.getUTCFullYear();
  return year < 1900 || year > 9999 ? ParcelPreviewIssueReason.FORMAT : date;
}

/** ตรวจฟอร์มพัสดุ 1 ชิ้น (กติกาเดียวกับแถวในไฟล์นำเข้า · ลำดับปัญหาเดียวกัน) — ไม่ตรวจเลขซ้ำ (ต้องถาม API) */
export function checkParcelInput(input: ParcelInput): ParcelInputCheck {
  const issues: ParcelPreviewIssue[] = [];
  const flag = (field: ParcelField, reason: ParcelPreviewIssueReason) => {
    if (!issues.some((entry) => entry.field === field)) issues.push({ field, reason });
  };
  const rawTracking = cleanParcelText(input.trackingNo);
  const tracking = normalizeParcelTrackingNo(rawTracking);
  if (!tracking) flag(ParcelField.TRACKING_NO, ParcelPreviewIssueReason.REQUIRED);
  else if (!PARCEL_TRACKING_NO_PATTERN.test(tracking)) flag(ParcelField.TRACKING_NO, ParcelPreviewIssueReason.FORMAT);

  const fee = parcelDecimalMinor(input.serviceFee, 2, PARCEL_SERVICE_FEE_MAX_MINOR);
  if (fee === 'BLANK') flag(ParcelField.SERVICE_FEE, ParcelPreviewIssueReason.REQUIRED);
  else if (fee === null) flag(ParcelField.SERVICE_FEE, ParcelPreviewIssueReason.FORMAT);

  const weight = parcelDecimalMinor(input.weightKg, 3, PARCEL_WEIGHT_MAX_MINOR);
  if (weight === 'BLANK') flag(ParcelField.WEIGHT_KG, ParcelPreviewIssueReason.REQUIRED);
  else if (weight === null) flag(ParcelField.WEIGHT_KG, ParcelPreviewIssueReason.FORMAT);

  const name = cleanParcelText(input.recipientName);
  if (!name) flag(ParcelField.RECIPIENT_NAME, ParcelPreviewIssueReason.REQUIRED);
  else if (name.length > PARCEL_RECIPIENT_NAME_MAX) flag(ParcelField.RECIPIENT_NAME, ParcelPreviewIssueReason.FORMAT);

  const postcodeText = cleanParcelText(input.postcode);
  const postcode = parcelPostcodeOf(input.postcode);
  if (!postcodeText) flag(ParcelField.POSTCODE, ParcelPreviewIssueReason.REQUIRED);
  else if (postcode === null) flag(ParcelField.POSTCODE, ParcelPreviewIssueReason.FORMAT);

  const postedAt = parcelPostedAtOf(input.postedAt);
  if (!(postedAt instanceof Date)) flag(ParcelField.POSTED_AT, postedAt);

  return {
    trackingNo: issues.some((entry) => entry.field === ParcelField.TRACKING_NO) ? rawTracking : tracking,
    recipientName: name,
    postcode: postcode ?? postcodeText,
    serviceFeeMinor: typeof fee === 'number' ? fee : null,
    weightMinor: typeof weight === 'number' ? weight : null,
    postedAt: postedAt instanceof Date ? postedAt : null,
    issues,
  };
}

/** `GET /parcels/tracking-check?trackingNo=&excludeId=` (parcels READ_ONLY) — ฟอร์มตรวจเลขซ้ำตอนพิมพ์ (debounce) · บันทึกจริงตรวจซ้ำอีกครั้ง */
export interface ParcelTrackingCheckQuery {
  trackingNo: string;
  /** พัสดุที่กำลังแก้ (ไม่นับว่าซ้ำกับตัวเอง) */
  excludeId?: string;
}

/** พัสดุที่ใช้เลขนั้นอยู่ (ยังไม่ลบ) — ผลตรวจตอนพิมพ์ + `details.existing` ของ 409 `PARCEL_TRACKING_NO_TAKEN` */
export interface ParcelTrackingOwner {
  id: string;
  importId: string;
  fileName: string;
}

export interface ParcelTrackingCheckResult {
  /** เลขหลัง normalize */
  trackingNo: string;
  /** รูปแบบผ่าน `PARCEL_TRACKING_NO_PATTERN` (ไม่ผ่าน = ไม่ค้น · `taken: false`) */
  valid: boolean;
  taken: boolean;
  existing: ParcelTrackingOwner | null;
}
