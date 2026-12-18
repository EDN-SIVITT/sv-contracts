import type { DeliveryInput, DeliveryMethod, DeliveryView, PickupConfig, PickupView } from './delivery';
import type { DonationEvidenceKind, DonationSource, DonationStatus, SlipFileKind } from './donations';
import type { SouvenirEligibilityMode } from './fundraising-souvenirs';
import type { OrderStatus } from './orders';
import type { LiffOrderParcelView } from './parcels';
import type { SouvenirImageView } from './souvenirs';

/**
 * หน้า LINE OA ของผู้บริจาค 4 เมนู (`SV-CR-012` · SV-ADR-103…107) — บัญชีของฉัน (สรุป · ประวัติ · ติดตามของที่ระลึก · กดรับ · ให้คะแนน) ·
 * แจ้งการบริจาค · แคตตาล็อกของที่ระลึก — ทุก endpoint อยู่ใต้ `/liff/:channel/…` (LINE ID token · ไม่มี session CMS)
 *
 * กติกาข้อมูลที่ผู้บริจาคเห็น (SV-ADR-105): เงิน = DECIMAL เป็นข้อความ `"1234.50"` (คิดเป็นสตางค์ด้วย `./money`) · วันที่ `YYYY-MM-DD` · เวลา ISO UTC ·
 * **ไม่มี** หมายเหตุของเจ้าหน้าที่ · `slipNote` · `cancelReason` · มูลค่าของที่ระลึก (`value`) · จำนวนสต็อกจริง (ส่งเป็นระดับ `LiffStockLevel` + เพดานที่เลือกได้)
 * ของคนอื่น/ลบแล้ว/ไม่มี = 404 `NOT_FOUND` เดียวกันทุกกรณี
 */

// ── ค่าคงที่ ──────────────────────────────────────────────────────────────────────────────────────

/** ไฟล์หลักฐานการโอนต่อการแจ้ง 1 ครั้ง — อย่างน้อย 1 (SV-ADR-103 · Q-103) · มากสุด 5 (ผู้บริจาคไม่ต้องจัดการไฟล์เยอะ · CMS เพิ่มได้ถึง `PAYMENT_SLIP_FILES_MAX`) */
export const LIFF_DONATION_SLIP_FILES_MIN = 1;
export const LIFF_DONATION_SLIP_FILES_MAX = 5;
/** หมายเหตุถึงเจ้าหน้าที่ (เก็บใน `donations.note`) */
export const LIFF_DONATION_NOTE_MAX_LENGTH = 500;
/** ของที่ระลึกต่อการแจ้ง 1 ครั้ง (ชนิด) — เท่ากับเพดานของ CMS */
export const LIFF_DONATION_ITEMS_MAX = 50;
/** `requestId` ของการแจ้ง (UUID v4 ที่หน้าเว็บสุ่มตอนเปิดฟอร์ม) — ส่งซ้ำ = คืนรายการเดิม (กันกดซ้ำ/เน็ตหลุดแล้วลองใหม่) */
export const LIFF_REQUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** หน้า list ของบัญชีของฉัน — ค่าเริ่มต้น/เพดานต่อหน้า */
export const LIFF_LIST_PAGE_SIZE = 20;
export const LIFF_LIST_PAGE_SIZE_MAX = 50;

/** คะแนนความพึงพอใจของผู้รับ (SV-ADR-106) — 1 ไม่พอใจมาก … 5 พอใจมาก · ความเห็นไม่บังคับ */
export const ORDER_RATING_MIN = 1;
export const ORDER_RATING_MAX = 5;
export const ORDER_RATING_COMMENT_MAX_LENGTH = 500;

// ── ของที่ระลึก (ใช้ร่วมฟอร์มแจ้งบริจาค + แคตตาล็อก) ─────────────────────────────────────────────────

/** ระดับของที่พร้อมส่ง (ไม่บอกจำนวนจริง) — `OUT` คงเหลือ ≤ 0 · `LOW` ≤ `low_stock_threshold` ของชิ้นนั้น · `AVAILABLE` อื่น ๆ */
export const LiffStockLevel = {
  AVAILABLE: 'AVAILABLE',
  LOW: 'LOW',
  OUT: 'OUT',
} as const;
export type LiffStockLevel = (typeof LiffStockLevel)[keyof typeof LiffStockLevel];

// ── ② แจ้งการบริจาค: ตัวเลือกปลายทาง (`GET …/donate/options`) ─────────────────────────────────────

/** แคมเปญที่เปิดรับ = เกณฑ์ `OPEN_CAMPAIGNS` เดิม + วันนี้ (Asia/Bangkok) อยู่ในช่วงวันที่ของแคมเปญ (null = ไม่จำกัด · SV-ADR-104) */
export interface LiffCampaignOption {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  /** ไอคอนที่อัปโหลด (`campaignIconUrl` — public เฉพาะที่เปิดรับ) · `null` = ไม่มี (หน้ารายการใช้ไอคอนกองทุน → ไอคอนพื้นฐาน) — `T-192` */
  iconUrl: string | null;
  /** สัดส่วนรูปแคมเปญ กว้าง/สูง (`SV-CR-027` · SV-ADR-167 · `campaignImageRatio`) · `null` = ไม่มีรูป/รูปเดิมจัตุรัส */
  iconRatio: number | null;
  /** ป้าย "มีของที่ระลึก" (`T-192` · SV-ADR-140) = โหมดของที่ระลึกไม่ใช่ `NONE` + มีกฎที่มีผลวันนี้ของของ `ACTIVE` ไม่ลบ ≥ 1 (ไม่ดูสต็อก) */
  hasSouvenirs: boolean;
  /** ลำดับปักหมุด (`SV-CR-029` · SV-ADR-170) — มีค่า = ขึ้นก่อนตามเลขน้อย → มาก · `null` = เรียงอัตโนมัติต่อท้าย (วันสิ้นสุดใกล้ก่อน) */
  displayRank: number | null;
}

/** กองทุนที่เปิดรับ (active ตลอดสาย) · `campaigns` ว่าง = บริจาคเข้ากองทุนโดยไม่ระบุแคมเปญ · `program` = `null` เมื่อไม่มีโปรแกรมหรือชั้นโปรแกรมปิด */
export interface LiffFundOption {
  id: string;
  name: string;
  description: string | null;
  /** ไอคอนที่อัปโหลด (`fundIconUrl`) · `null` = ไม่มี — `T-192` */
  iconUrl: string | null;
  program: { id: string; name: string } | null;
  campaigns: LiffCampaignOption[];
}

/** เรียง: (ชั้นโปรแกรมเปิด) ชื่อโปรแกรม → ชื่อกองทุน → id · แคมเปญ: ปักหมุด (`displayRank`) ก่อน → วันสิ้นสุดใกล้ก่อน (null ท้าย) → ชื่อ → id · `today` = วันนี้ของ Bangkok (ค่าเริ่มต้นวันโอน + ห้ามอนาคต) */
export const LiffDonorMode = { MULTI: 'MULTI', SINGLE: 'SINGLE' } as const;
export type LiffDonorMode = (typeof LiffDonorMode)[keyof typeof LiffDonorMode];

/**
 * ตั้งค่า → รูปแบบการรับบริจาค (`T-256` · SV-ADR-175) — `GET|PUT /settings/liff/donor-mode` (สิทธิ์ `settings` READ_ONLY ดู · MAINTAIN บันทึก)
 * `primaryCampaignId` = แคมเปญหลักของโหมดกองทุนเดี่ยว · MULTI ไม่ล้างค่าเดิม (สลับกลับแล้วยังจำ)
 */
export interface LiffDonorModeSettingsView {
  donorMode: LiffDonorMode;
  primaryCampaignId: string | null;
}

/** `PUT /settings/liff/donor-mode` — SINGLE ต้องส่ง `primaryCampaignId` (แคมเปญที่ยังไม่ถูกลบ) · MULTI ไม่ต้องส่ง */
export interface LiffDonorModeUpdateRequest {
  donorMode: LiffDonorMode;
  primaryCampaignId?: string | null;
}

export interface LiffDonateOptionsView {
  donorMode?: LiffDonorMode;
  primaryCampaignId?: string | null;
  programEnabled: boolean;
  today: string;
  funds: LiffFundOption[];
  /**
   * ตัวเลือก "เข้ามารับเอง" ของขั้นที่อยู่ (`T-290` · SV-ADR-194) — `enabled = false` = ไม่มีตัวเลือก (จัดส่งอย่างเดียวแบบเดิม) ·
   * ไม่มีค่า = API ก่อน `T-290` (ถือว่าปิด)
   */
  pickup?: PickupConfig;
}

/** query ของ `GET …/donate/souvenirs` — `date` = วันโอน (กฎมีผลตามวันนั้น · ไม่ส่ง = วันนี้) */
export interface LiffDonateSouvenirsQuery {
  fundId?: string;
  campaignId?: string;
  date?: string;
}

/**
 * ของที่ระลึกที่เลือกได้ในบริบทนี้ (กติกาเดียวกับฟอร์ม CMS — `resolveSouvenirEligibility`) · `minAmount` = เกณฑ์ต่อชิ้น (`"0.00"` = ไม่มีเกณฑ์) ·
 * งบ: Σ qty × minAmount ≤ ยอดบริจาค (`DONATION_SOUVENIR_OVER_AMOUNT`) · `maxQty` = เพดานจากของที่พร้อมส่งในบริบทนี้ — 0 = หมด ·
 * ชนิดสต็อกของ (แคมเปญ, ของ) (`T-194` · SV-ADR-143): `RESERVED` = max(0, ที่จองเหลือ − ร่าง − รอออกออเดอร์) **ไม่ตัดด้วยคงเหลือจริง** (pre-order เลือกได้ถึงโควตา) ·
 * `CENTRAL`/ไม่มีแคมเปญ = แบบเดิม (≤ คงเหลือจริง) − รอออกออเดอร์ · รอออกออเดอร์ = Σ qty ของรายการบริจาค `PENDING`/`CONFIRMED` (ไม่ลบ) ในบริบทเดียวกัน
 */
export interface LiffEligibleSouvenirView {
  id: string;
  name: string;
  unit: string;
  description: string | null;
  images: SouvenirImageView[];
  minAmount: string;
  stockLevel: LiffStockLevel;
  maxQty: number;
  /** ของจองของแคมเปญนี้ (`RESERVED`) ที่ยังไม่มีของจริงพอ (Σ ที่จองเหลือทุกแคมเปญ > คงเหลือจริง) → ป้าย "Pre-order · จัดส่งเมื่อของเข้า" (`T-196`) */
  preorder: boolean;
}

/** `mode` = `NONE` → แคมเปญไม่แจกของ (ซ่อนส่วนของที่ระลึก) · เรียงตามกฎ (`sort_order`) แล้วชื่อ */
export interface LiffDonateSouvenirsView {
  mode: SouvenirEligibilityMode;
  items: LiffEligibleSouvenirView[];
}

/**
 * body ของ `POST …/donor/donations` (multipart: field `payload` = JSON นี้ · field `files` = ไฟล์หลักฐาน 1–5) — `ACTIVE` เท่านั้น
 * ผู้บริจาค = จาก token · สถานะ `PENDING` · `source = LINE_OA` · ผู้รับ = ที่อยู่ในบัญชี (มีของแต่ไม่มีที่อยู่ = 422 `DONATION_RECIPIENT_ADDRESS_REQUIRED`)
 * ตรวจเหมือน `POST /donations` + วันที่ของแคมเปญ + ของพร้อมส่ง (`DONATION_SOUVENIR_OUT_OF_STOCK`) · `requestId` ซ้ำ (ผู้บริจาคเดิม) = 200 คืนรายการเดิม
 */
export interface LiffDonationReportInput {
  requestId: string;
  amount: string;
  donationDate: string;
  fundId: string | null;
  campaignId: string | null;
  items: { souvenirId: string; qty: number }[];
  note?: string | null;
  /** วิธีรับของที่ระลึก (`T-290`) — ไม่ส่ง = จัดส่ง (ต้องมีที่อยู่ เมื่อมีของ) · `PICKUP` = ไม่ต้องมีที่อยู่ */
  delivery?: DeliveryInput;
}

// ── ③ แคตตาล็อกของที่ระลึก (`GET …/souvenirs` · `GET …/souvenirs/:id`) ──────────────────────────────

/** ของชิ้นนี้รับได้จากแคมเปญไหน — กฎที่มีผลวันนี้ · `untilDate` = วันที่สิ้นสุดที่มาก่อนระหว่างกฎกับแคมเปญ (null = ไม่จำกัด) */
export interface LiffSouvenirOfferView {
  campaignId: string;
  campaignName: string;
  fundId: string;
  fundName: string;
  /** `null` = ไม่มีโปรแกรม / ชั้นโปรแกรมปิด */
  programName: string | null;
  minAmount: string;
  untilDate: string | null;
  /** ของชิ้นนี้ในแคมเปญนี้เป็น pre-order (นิยามเดียวกับ `LiffEligibleSouvenirView.preorder`) */
  preorder: boolean;
  /**
   * ลำดับการแสดงผลของชิ้นนี้ในแคมเปญนี้ (`fundraising_souvenir_rules.sort_order` · จัดที่ CMS แคมเปญ → ของที่ระลึก · `T-327` · SV-ADR-209) —
   * หน้าเว็บเรียงการ์ดตามค่านี้เมื่อกรองแคมเปญเดียว · ไม่มี (API รุ่นเก่า) = คงลำดับที่ API ส่งมา
   */
  sortOrder?: number;
}

/** การ์ดในแคตตาล็อก — เฉพาะของ `ACTIVE` ที่ผูกด้วยกฎกับแคมเปญที่เปิดรับ (SV-ADR-104) · `minAmountFrom` = เกณฑ์ต่ำสุดของทุก offer */
export interface LiffSouvenirCardView {
  id: string;
  name: string;
  unit: string;
  images: SouvenirImageView[];
  stockLevel: LiffStockLevel;
  minAmountFrom: string;
  offers: LiffSouvenirOfferView[];
  /** offer ที่ให้ระดับพร้อมส่งดีที่สุดเป็น pre-order (`offers[].preorder`) */
  preorder: boolean;
}

/**
 * `campaigns` = แคมเปญที่มีของในแคตตาล็อกอย่างน้อย 1 ชิ้น (ชิปกรอง) · การ์ดเรียงตามลำดับที่จัดใน CMS (`T-327` · SV-ADR-209):
 * แคมเปญแรก (ลำดับ LINE OA) ที่ของชิ้นนั้นอยู่ → ลำดับในแคมเปญนั้น → ชื่อ → id
 */
export interface LiffSouvenirCatalogView {
  donorMode?: LiffDonorMode;
  campaigns: { id: string; name: string; fundName: string }[];
  items: LiffSouvenirCardView[];
}

export interface LiffSouvenirDetailView extends LiffSouvenirCardView {
  description: string | null;
}

// ── ① บัญชีของฉัน: สรุป (`GET …/donor/summary`) ─────────────────────────────────────────────────────

/**
 * ยอดสะสม = สถานะ `DONATION_COUNTED_STATUSES` (CONFIRMED + ORDERED · ตรงกับ `donors.donation_total` ของ CMS) · รอตรวจสอบ = `PENDING` (แยก · ไม่รวม) ·
 * `years` = นับยอดเท่านั้น ปีของ `donation_date` (ค.ศ. — หน้าเว็บแสดง พ.ศ.) ใหม่ → เก่า · `fundCount`/`campaignCount` = ที่ไม่ซ้ำในรายการนับยอด
 */
export interface LiffDonorSummaryView {
  totalAmount: string;
  donationCount: number;
  firstDonationDate: string | null;
  lastDonationDate: string | null;
  fundCount: number;
  campaignCount: number;
  pendingCount: number;
  pendingAmount: string;
  years: { year: number; amount: string; count: number }[];
  /** Σ จำนวนของในออเดอร์ที่ได้รับแล้ว (`RECEIVED` + `COMPLETED`) */
  souvenirReceivedQty: number;
  /** ออเดอร์ `SHIPPED` (รอกดรับ) */
  ordersToReceive: number;
  /** ออเดอร์ `RECEIVED` ที่ยังไม่มีคะแนน (`COMPLETED` ไม่นับ — ให้คะแนนไม่ได้แล้ว · SV-ADR-149) */
  ordersToRate: number;
  /** ออเดอร์ `DRAFT` · `CONFIRMED` · `PREPARING` · `SHIPPED` · `AWAITING_PICKUP` (รับเอง · SV-ADR-197) */
  ordersInProgress: number;
}

// ── ① บัญชีของฉัน: รายการบริจาค ───────────────────────────────────────────────────────────────────

/**
 * ความคืบหน้าของของที่ระลึกของรายการบริจาค (คำนวณที่ API) — `NONE` ไม่ได้ขอของ · `WAITING` ขอแล้ว ยังไม่ออกการจัดส่ง ·
 * `PREPARING` มีการจัดส่งที่ยังไม่ส่ง (DRAFT/CONFIRMED/PREPARING) · `SHIPPED` ส่งแล้วอย่างน้อย 1 และยังไม่ได้รับครบ ·
 * `AWAITING_PICKUP` รับเอง — มีใบที่รอเข้ามารับ (SV-ADR-197 · `T-297`) · `RECEIVED` ได้รับครบทุกใบที่ไม่ยกเลิก (ใบ `COMPLETED` นับเป็นรับแล้ว · SV-ADR-149) ·
 * `CANCELLED` ทุกใบถูกยกเลิก
 */
export const LiffSouvenirProgress = {
  NONE: 'NONE',
  WAITING: 'WAITING',
  PREPARING: 'PREPARING',
  SHIPPED: 'SHIPPED',
  AWAITING_PICKUP: 'AWAITING_PICKUP',
  RECEIVED: 'RECEIVED',
  CANCELLED: 'CANCELLED',
} as const;
export type LiffSouvenirProgress = (typeof LiffSouvenirProgress)[keyof typeof LiffSouvenirProgress];

export interface LiffRefView {
  id: string;
  name: string;
}

/** แถวรายการบริจาคของตัวเอง — เรียง `donation_date` ใหม่ → เก่า แล้ว id ใหม่ → เก่า · ไม่รวมที่ลบ */
export interface LiffDonationListItem {
  id: string;
  donationNo: string;
  amount: string;
  donationDate: string;
  status: DonationStatus;
  source: DonationSource;
  program: LiffRefView | null;
  fund: LiffRefView | null;
  campaign: LiffRefView | null;
  /** Σ จำนวนของที่ขอ (0 = ไม่ได้ขอ) */
  souvenirQty: number;
  souvenirProgress: LiffSouvenirProgress;
  createdAt: string;
}

/** ไฟล์หลักฐานของตัวเอง — อ่านที่ `GET …/donor/donations/:id/slips/:fileId/:size?v=<version>` (PDF มีแค่ `full`) */
export interface LiffSlipFileView {
  id: string;
  kind: SlipFileKind;
  version: string;
}

/** หลักฐานแบบลิงก์/ข้อความ 1 แถว (`donation_evidence_entries`) — ลิงก์เปิดแท็บใหม่ */
export interface LiffEvidenceEntryView {
  id: string;
  kind: DonationEvidenceKind;
  value: string;
}

export interface LiffRecipientView {
  name: string;
  /** แสดงผลแบบมีขีด */
  phone: string;
  /** ที่อยู่ข้อความเต็ม (snapshot) */
  address: string;
}

export interface LiffDonationDetailView extends LiffDonationListItem {
  /** เหตุผลที่เจ้าหน้าที่ปฏิเสธ (เฉพาะ `REJECTED` — ผู้บริจาคเห็น · CMS เตือนตอนกรอก) */
  rejectReason: string | null;
  /** เวลาที่เจ้าหน้าที่ยืนยัน/ปฏิเสธ */
  reviewedAt: string | null;
  /** หมายเหตุที่ผู้บริจาคเขียนเอง (`source = LINE_OA` เท่านั้น · รายการของเจ้าหน้าที่ = `null` เสมอ) */
  note: string | null;
  slips: LiffSlipFileView[];
  /** หลักฐานแบบลิงก์/ข้อความที่เจ้าหน้าที่เพิ่ม (`SV-CR-035` §1) เรียงตามฟอร์ม · `[]` = ไม่มี — แสดงต่อจากรูป */
  evidenceEntries: LiffEvidenceEntryView[];
  /** ข้อมูลประกอบจากเจ้าหน้าที่ — **เฉพาะที่เปิดให้ผู้บริจาคเห็น** (ปิด/ไม่มี = `null` · API ไม่ส่งค่าเลย · `SV-CR-035` §2) */
  additionalInfo: string | null;
  items: LiffOrderItemView[];
  recipient: LiffRecipientView | null;
  /** วิธีรับของที่ระลึก (`T-290`) — `PICKUP` = แสดงข้อมูลรับเองแทนที่อยู่ */
  delivery: DeliveryView;
  /** ข้อความแจ้งผู้มารับเอง (ตั้งค่า `order.pickupNotice`) — เฉพาะ `PICKUP` ที่ตั้งข้อความไว้ · อื่น = `null` */
  pickupNotice: string | null;
  /** การจัดส่งที่ออกจากรายการนี้ (ไม่รวมที่ลบ) เรียงชุด → ใบที่ */
  orders: LiffOrderListItem[];
}

// ── ① บัญชีของฉัน: การจัดส่งของที่ระลึก (ออเดอร์) ─────────────────────────────────────────────────────

export interface LiffOrderItemView {
  souvenirId: string;
  name: string;
  unit: string;
  qty: number;
  /** รูปของชิ้นนั้นตอนนี้ (ของที่ลบ/ระงับ = ว่าง — รูปสาธารณะเปิดเฉพาะ ACTIVE) */
  images: SouvenirImageView[];
}

export interface LiffOrderRatingView {
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

/** ออเดอร์ทั้งหมดของผู้บริจาค (ทุกที่มา · ไม่รวมที่ลบ) — เรียง: SHIPPED/AWAITING_PICKUP (ผู้บริจาคต้องทำ) → DRAFT/CONFIRMED/PREPARING → RECEIVED/COMPLETED/CANCELLED แล้ว `created_at` ใหม่ → เก่า */
export interface LiffOrderListItem {
  id: string;
  orderNo: string;
  status: OrderStatus;
  /** วิธีรับ (สายสถานะ · timeline · SV-ADR-197) — `SHIPPING` | `PICKUP` */
  deliveryMethod: DeliveryMethod;
  /** `DRAFT` ที่ของยังไม่พอ (นิยามเดียวกับ `OrderListItem.awaitingStock`) */
  awaitingStock: boolean;
  createdAt: string;
  confirmedAt: string | null;
  preparingAt: string | null;
  shippedAt: string | null;
  /** เข้าสถานะรอเข้ามารับ (รับเอง · `0073` · `T-297`) */
  awaitingPickupAt: string | null;
  receivedAt: string | null;
  /** เข้าสถานะเสร็จสิ้น (`0055` · SV-ADR-149) */
  completedAt: string | null;
  cancelledAt: string | null;
  shippingCarrier: string | null;
  trackingNo: string | null;
  totalQty: number;
  items: LiffOrderItemView[];
  /** มาจากรายการบริจาค (`source_donation_id`) · แยกส่ง = `splitNo`/`splitTotal` (ใบที่ k จาก N) */
  donation: { id: string; donationNo: string; splitNo: number | null; splitTotal: number | null } | null;
  rating: LiffOrderRatingView | null;
}

/**
 * กลุ่มของหน้า LIFF "สถานะออเดอร์" (`SV-CR-038` §1 · SV-ADR-218 · `T-353`) — `GET …/donor/orders?group=` (ไม่ส่ง = list เดิมทุกไบต์ รวม `CANCELLED`) ·
 * `active` = กำลังดำเนินการ · `received` = ได้รับแล้ว · **`CANCELLED` ไม่อยู่กลุ่มไหน** (ไม่ออกจาก API เมื่อขอแบบมีกลุ่ม)
 */
export const LiffOrderGroup = { ACTIVE: 'active', RECEIVED: 'received' } as const;
export type LiffOrderGroup = (typeof LiffOrderGroup)[keyof typeof LiffOrderGroup];

/** สถานะในแต่ละกลุ่ม (ค่าเดียวกับ `OrderStatus` — เขียนเป็นข้อความกัน import วน) */
export const LIFF_ORDER_GROUP_STATUSES = {
  active: ['DRAFT', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'AWAITING_PICKUP'],
  received: ['RECEIVED', 'COMPLETED'],
} as const satisfies Record<LiffOrderGroup, readonly OrderStatus[]>;

/**
 * จำนวนออเดอร์ของผู้บริจาคต่อกลุ่ม (ไม่รวมที่ลบ · ไม่รวม `CANCELLED`) — `meta.groups` ของ list แบบมีกลุ่ม ·
 * `toRate` = `RECEIVED` ที่ยังไม่มีคะแนน (badge แท็บ "ได้รับแล้ว" · `SV-CR-039` §1 · `T-357` — `COMPLETED`/ให้คะแนนแล้ว ไม่นับ)
 */
export type LiffOrderGroupCounts = Record<LiffOrderGroup, number> & { toRate: number };

/** แถวของ list แบบมีกลุ่ม — แถวเดิม + ที่นัดรับ (บรรทัดชวนทำของการ์ด "รอเข้ามารับ") · จัดส่ง = `null` */
export interface LiffOrderStatusItem extends LiffOrderListItem {
  pickup: PickupView | null;
}

export interface LiffOrderDetailView extends LiffOrderListItem {
  recipient: LiffRecipientView;
  /** วิธีรับของที่ระลึก (`T-290`) */
  delivery: DeliveryView;
  /** ข้อความแจ้งผู้มารับเอง — เฉพาะ `PICKUP` ที่ตั้งข้อความไว้ · อื่น = `null` */
  pickupNotice: string | null;
  /** ใบอื่นในชุดแยกส่งเดียวกัน (ไม่รวมใบนี้ · ไม่รวมที่ลบ) */
  siblings: { id: string; orderNo: string; status: OrderStatus; splitNo: number | null }[];
  /** พัสดุที่ผูกออเดอร์ (`SV-CR-036` §6 · `T-337`) — เลขพัสดุ · ขนส่ง · วันฝากส่ง (ไม่มีค่าบริการ/น้ำหนัก) · เรียงผูกก่อน→หลัง · ไม่มี = `[]` */
  parcels: LiffOrderParcelView[];
}

/** body ของ `PUT …/donor/orders/:id/rating` — `RECEIVED` เท่านั้น (อื่น รวม `COMPLETED` ที่คะแนนถูกล็อก = 409 `ORDER_RATING_NOT_ALLOWED` `{ status }`) · ส่งซ้ำ = แก้คะแนนเดิม · `comment` `''`/`null` = ไม่มี */
export interface OrderRatingInput {
  rating: number;
  comment?: string | null;
}

/** คะแนนในหน้า view ออเดอร์ของ CMS (`OrderView.rating`) */
export interface OrderRatingView {
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  /** ผู้ให้คะแนน = ผู้บริจาคของออเดอร์ (ชื่อ/รหัสปัจจุบันจากเมนูผู้บริจาค) — ผ่าน LINE OA เท่านั้น */
  donorCode: string;
  donorName: string | null;
}
