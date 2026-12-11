import type { DonorGroupRef } from './donor-groups';
import { formatSequenceCode } from './sequence-code';

/**
 * ผู้บริจาค (e-Donation) — `SV-CR-003` ข้อ 1 · `REQ-DNR-*` · SV-ADR-043 · `T-072`
 * enum / view / ตัวช่วยที่ API (`/donors`) และหน้าเว็บ (ฟอร์ม · list · view) ใช้ร่วมกัน — ห้ามประกาศซ้ำฝั่งใดฝั่งหนึ่ง
 */

/** สถานะบัญชี — `SUSPENDED` = ใช้หน้า LINE OA ไม่ได้ (`SV-CR-003` ข้อ 2.5) */
export const DonorStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type DonorStatus = (typeof DonorStatus)[keyof typeof DonorStatus];

/** สถานะ LINE — **ไม่เก็บเป็นคอลัมน์** คำนวณจาก `line_user_id` (มี = `LINKED`) · ผูกได้จากหน้า LINE OA เท่านั้น */
export const DonorLineStatus = {
  LINKED: 'LINKED',
  UNLINKED: 'UNLINKED',
} as const;
export type DonorLineStatus = (typeof DonorLineStatus)[keyof typeof DonorLineStatus];

/** ช่องทางการสมัคร — `STAFF` สร้างใน CMS / นำเข้า · `SELF` สมัครเองผ่าน LINE OA (`T-074`) */
export const DonorRegistrationChannel = {
  STAFF: 'STAFF',
  SELF: 'SELF',
} as const;
export type DonorRegistrationChannel = (typeof DonorRegistrationChannel)[keyof typeof DonorRegistrationChannel];

/** รูปแบบที่อยู่จัดส่งของที่ระลึกที่ใช้งาน — `TEXT` ข้อความล้วน (ข้อมูลเดิม/นำเข้า) · `STRUCTURED` ที่อยู่ + ตำบล/อำเภอ/จังหวัด/รหัสไปรษณีย์ */
export const DonorAddressFormat = {
  TEXT: 'TEXT',
  STRUCTURED: 'STRUCTURED',
} as const;
export type DonorAddressFormat = (typeof DonorAddressFormat)[keyof typeof DonorAddressFormat];

/** ความยาวสูงสุดของช่องกรอก — ตรงกับคอลัมน์ใน `0006_donors.sql` (DOM-04) */
export const DONOR_FULL_NAME_MAX_LENGTH = 200;
export const DONOR_EMAIL_MAX_LENGTH = 255;
export const DONOR_LINE_ID_MAX_LENGTH = 100;
export const DONOR_ADDRESS_LINE_MAX_LENGTH = 500;
export const DONOR_ADDRESS_TEXT_MAX_LENGTH = 1000;
/** ช่องเบอร์โทรรับตัวอักษรจัดรูปแบบได้ (`+66 81-234-5678`) — ยาวสุดก่อน normalize */
export const DONOR_PHONE_INPUT_MAX_LENGTH = 30;

/** LINE ID ที่ผู้บริจาคตั้งเองใน LINE — ห้ามมีช่องว่าง (คนละอย่างกับ LINE userId ที่ได้จากการผูก) */
export const DONOR_LINE_ID_PATTERN = /^\S+$/;

/**
 * รหัสผู้บริจาค = `prefix + เลขลำดับเติม 0 ซ้ายให้ครบ N หลัก` (ขั้นต่ำ N หลัก — เกินแล้วยาวขึ้นได้)
 * prefix / N มาจากเมนูตั้งค่า (`donor.codePrefix` · `donor.codeDigits` — REQ-SET-031/032) ค่าด้านล่างเป็นค่าสำรองเมื่อ DB ยังไม่มีแถว
 * เลขลำดับมาจาก `running_numbers` แถว `DONOR_RUNNING_NUMBER_KEY` · ออกครั้งเดียวตอนสร้าง ไม่คำนวณใหม่เมื่อแก้ตั้งค่า
 */
export const DONOR_CODE_PREFIX_DEFAULT = 'DNR';
export const DONOR_CODE_DIGITS_DEFAULT = 6;
export const DONOR_RUNNING_NUMBER_KEY = 'donor';
// กฎของค่าตั้งค่า (คำนำหน้า 0–10 ตัว `A–Z a–z 0–9 - _` · จำนวนหลัก 1–12) อยู่ที่ `SETTING_STRING_RULES` / `SETTING_NUMBER_BOUNDS`
// ใน `./settings.ts` — แหล่งเดียวที่ API ใช้ปฏิเสธและหน้าเว็บใช้ตรวจ/แสดงคำอธิบาย

/** `formatDonorCode('DNR', 6, 12)` → `DNR000012` · เลขยาวกว่า N หลักไม่ถูกตัด (`DNR1234567`) — alias ของ `formatSequenceCode` กลาง (`T-077`) */
export function formatDonorCode(prefix: string, digits: number, n: number): string {
  return formatSequenceCode(prefix, digits, n);
}

/** อักขระจัดรูปแบบที่ผู้ใช้พิมพ์ปนเบอร์ได้ — ตัดทิ้งก่อนเทียบ */
const PHONE_FORMAT_CHARS = /[\s\-().]/g;
/** เบอร์ไทยหลัง normalize: ขึ้นต้น 0 ตามด้วยตัวเลข 8–9 หลัก (บ้าน 9 · มือถือ 10) */
const THAI_PHONE_NORMALIZED = /^0\d{8,9}$/;
/** มือถือไทย 06/08/09 + 8 หลัก — ผูก LINE ด้วย OTP ทาง SMS ได้เฉพาะเบอร์นี้ (`T-074` · กัน SMS ต่างประเทศ) */
const THAI_MOBILE = /^0[689]\d{8}$/;

/**
 * เบอร์โทรไทย → ตัวเลขล้วนขึ้นต้น 0 (รูปที่เก็บใน DB และใช้จับคู่ตอนผูก LINE) · ไม่ใช่เบอร์ไทยที่รับได้ → `null`
 * `+66 81-234-5678` · `66812345678` · `(081) 234.5678` · `+66 (0) 81 234 5678` → `0812345678`
 * ใช้ตัวเดียวกันทั้ง API และฟอร์มเว็บ (SV-ADR-043 ข้อ 2)
 */
export function normalizeThaiPhone(input: string): string | null {
  let value = input.trim().replace(PHONE_FORMAT_CHARS, '');
  let international = false;
  if (value.startsWith('+')) {
    if (!value.startsWith('+66')) return null;
    value = value.slice(3);
    international = true;
  } else if (value.startsWith('66')) {
    value = value.slice(2);
    international = true;
  }
  if (!/^\d+$/.test(value)) return null;
  if (international && !value.startsWith('0')) value = `0${value}`;
  return THAI_PHONE_NORMALIZED.test(value) ? value : null;
}

/** มือถือไทยหรือไม่ (รับทั้งรูปที่ normalize แล้วและรูปที่ผู้ใช้พิมพ์) */
export function isThaiMobilePhone(input: string): boolean {
  const phone = normalizeThaiPhone(input);
  return phone !== null && THAI_MOBILE.test(phone);
}

/**
 * รูปแสดงผลแบบมีขีด — มือถือ `081-234-5678` · กรุงเทพฯ `02-123-4567` · ต่างจังหวัด `053-123-456`
 * ค่าที่ normalize ไม่ได้คืนตามเดิม (ข้อมูลเก่าที่ผิดรูปยังอ่านได้)
 */
export function formatThaiPhone(input: string): string {
  const phone = normalizeThaiPhone(input);
  if (!phone) return input;
  if (phone.length === 10) return `${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}`;
  if (phone.startsWith('02')) return `${phone.slice(0, 2)}-${phone.slice(2, 5)}-${phone.slice(5)}`;
  return `${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}`;
}

/**
 * เลขประจำตัวผู้เสียภาษี (ไม่บังคับ · ใช้ออกใบกำกับภาษี — `T-120` · SV-ADR-082) = ตัวเลข 13 หลัก ·
 * หลักที่ 13 = check digit: `(11 − (Σ หลักที่ i × (14 − i), i = 1..12) mod 11) mod 10` — กฎเดียวกันทั้งเลขบัตรประชาชนและเลขนิติบุคคล
 * เก็บเป็นตัวเลขล้วน (`donors.tax_id` VARCHAR(13)) · แสดงแบบ `x-xxxx-xxxxx-xx-x` · ไม่ unique
 */
export const DONOR_TAX_ID_LENGTH = 13;
/** ช่องกรอกรับขีด/ช่องว่างได้ (`1-2345-67890-12-1`) — ยาวสุดก่อน normalize */
export const DONOR_TAX_ID_INPUT_MAX_LENGTH = 30;
/** อักขระจัดรูปแบบที่ผู้ใช้พิมพ์ปนเลขได้ — ตัดทิ้งก่อนตรวจ */
const TAX_ID_FORMAT_CHARS = /[\s-]/g;
const TAX_ID_DIGITS = new RegExp(`^\\d{${DONOR_TAX_ID_LENGTH}}$`);

/**
 * เลขประจำตัวผู้เสียภาษี → ตัวเลขล้วน 13 หลัก (รูปที่เก็บใน DB) · ไม่ใช่ 13 หลัก / มีตัวอักษร / check digit ผิด → `null`
 * `1-2345-67890-12-1` · `1 2345 67890 12 1` → `1234567890121` · ใช้ตัวเดียวกันทั้ง API และฟอร์มเว็บ (แบบ `normalizeThaiPhone`)
 */
export function normalizeThaiTaxId(input: string): string | null {
  const digits = input.trim().replace(TAX_ID_FORMAT_CHARS, '');
  if (!TAX_ID_DIGITS.test(digits)) return null;
  let sum = 0;
  for (let i = 0; i < DONOR_TAX_ID_LENGTH - 1; i += 1) sum += Number(digits[i]) * (DONOR_TAX_ID_LENGTH - i);
  return (11 - (sum % 11)) % 10 === Number(digits[DONOR_TAX_ID_LENGTH - 1]) ? digits : null;
}

/** เลข 13 หลักที่ถูกต้อง (รับทั้งรูปตัวเลขล้วนและรูปที่มีขีด/ช่องว่าง) */
export function isValidThaiTaxId(input: string): boolean {
  return normalizeThaiTaxId(input) !== null;
}

/** รูปแสดงผล `x-xxxx-xxxxx-xx-x` (`1-2345-67890-12-1`) · ค่าที่ไม่ใช่ตัวเลข 13 หลักคืนตามเดิม (ไม่ตรวจ check digit — ข้อมูลเก่ายังอ่านได้) */
export function formatThaiTaxId(input: string): string {
  const digits = input.trim().replace(TAX_ID_FORMAT_CHARS, '');
  if (!TAX_ID_DIGITS.test(digits)) return input;
  return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

/**
 * ที่อยู่จัดส่งที่ส่งเข้า API (`POST`/`PATCH /donors` · ช่อง `address`) — ส่งทั้งก้อน: ข้อความ (`text`) + แบบฟอร์ม เก็บได้ทั้ง 2 ชุด ·
 * `format` = ชุดที่ใช้งาน (ใช้ส่งของ) · อีกชุดเก็บไว้อ้างอิง เช่น ข้อความต้นฉบับขณะแปลงเป็นแบบฟอร์ม (SV-ADR-056)
 * - ชุดที่เลือกต้องครบ — `TEXT`: `text` · `STRUCTURED`: `addressLine` + `subdistrictId` (API หาอำเภอ/จังหวัดเอง) · `postcode` ว่าง = ของตำบล ·
 *   `districtId`/`provinceId` ส่งมาได้เพื่อตรวจว่าตรงกับตำบล
 * - ชุดที่ไม่ได้เลือกกรอกค้างได้ แต่ค่าที่มีต้องถูกต้อง (id มีจริง · สัมพันธ์กัน · รหัสไปรษณีย์ 5 หลัก) · ช่องที่ไม่ส่ง = ว่าง
 * - ว่างทั้ง 2 ชุด = ไม่มีที่อยู่ · ชุดที่เลือกว่างแต่อีกชุดมี = 422 ที่ `address.text` / `address.addressLine`
 * - `address: null` = ล้างที่อยู่ · ไม่ส่ง key = ไม่แตะที่อยู่เดิม (PATCH)
 */
export interface DonorAddressInput {
  format: DonorAddressFormat;
  text?: string;
  addressLine?: string;
  subdistrictId?: string;
  districtId?: string;
  provinceId?: string;
  postcode?: string;
}

/** body ของ `POST /donors` — `PATCH /donors/:id` = ทุกช่องไม่บังคับ (ส่งเฉพาะช่องที่แก้ · `''` = ล้างค่าของช่องที่ไม่บังคับ) */
export interface DonorCreateInput {
  fullName: string;
  phone: string;
  email?: string;
  lineId?: string;
  /** เลขประจำตัวผู้เสียภาษี (ไม่บังคับ) — มีขีด/ช่องว่างได้ (`normalizeThaiTaxId`) · `''`/`null` = ไม่มี · ผิด = 422 `{ field: 'taxId', reason: 'INVALID_FORMAT' }` */
  taxId?: string | null;
  status?: DonorStatus;
  address?: DonorAddressInput | null;
  /**
   * กลุ่มผู้บริจาค (`SV-CR-016` §4 · SV-ADR-121/122) — id ของกลุ่มที่ยังไม่ลบ · `null` = ไม่มีกลุ่ม · ไม่ส่ง = ไม่มีกลุ่ม (สร้าง) / ไม่แตะค่าเดิม (แก้) ·
   * กลุ่มไม่มี/ถูกลบ = 422 `DONOR_GROUP_UNAVAILABLE { field: 'groupId' }` · ฟอร์มสร้างเลือก default ให้ก่อน (`GET /donors/group-options` → `isDefault`)
   */
  groupId?: string | null;
}

/**
 * ที่อยู่ที่ส่งออก — ชื่อพื้นที่ th/en มาด้วยเพื่อให้ list/view ไม่ต้องยิงซ้ำ · มีทั้ง 2 ชุด (SV-ADR-056) →
 * จุดที่ "แสดง/ใช้" ที่อยู่ต้องเลือกตาม `format` (`formatDonorAddress` · `recipientFromDonor` · `donorAddressText`) ไม่ใช่ดูว่าช่องไหนมีค่า
 */
export interface DonorAddressView {
  format: DonorAddressFormat;
  text: string | null;
  addressLine: string | null;
  subdistrictId: string | null;
  subdistrictNameTh: string | null;
  subdistrictNameEn: string | null;
  districtId: string | null;
  districtNameTh: string | null;
  districtNameEn: string | null;
  provinceId: string | null;
  provinceNameTh: string | null;
  provinceNameEn: string | null;
  postcode: string | null;
}

/**
 * ลำดับของ `GET /donors` (`?sort=`) — ไม่ส่ง = `created_desc` = `created_at DESC, id DESC` (เดิม) · ค่าอื่น = 400 ·
 * `created_asc` = `created_at ASC, id ASC` (`T-286`) · `name_*` = ชื่อ-นามสกุลตามพจนานุกรมไทย (`T-286` · ยังไม่กรอกชื่อ = ท้ายสุดทั้ง 2 ทิศ) ·
 * `last_donation_*` = วันที่บริจาคล่าสุด (ยังไม่เคยบริจาค = ท้ายสุดเสมอทั้ง 2 ทิศ · `SV-CR-017` §4 · `T-182`) — ค่าเท่ากันเรียง `created_at DESC, id DESC` ต่อ
 */
export const DonorSort = {
  CREATED_DESC: 'created_desc',
  CREATED_ASC: 'created_asc',
  LAST_DONATION_DESC: 'last_donation_desc',
  LAST_DONATION_ASC: 'last_donation_asc',
  NAME_ASC: 'name_asc',
  NAME_DESC: 'name_desc',
} as const;
export type DonorSort = (typeof DonorSort)[keyof typeof DonorSort];
/** ลำดับตัวเลือกใน dropdown "เรียงตาม" (ตัวแรก = ค่าเริ่มต้น · `T-286`) */
export const DONOR_SORTS = Object.values(DonorSort) as readonly DonorSort[];
export const DONOR_SORT_DEFAULT: DonorSort = DonorSort.CREATED_DESC;

/** เพดานของตัวกรอง `inactiveDaysMin` / `inactiveDaysMax` (จำนวนวัน · ~100 ปี) — เกิน = 400 */
export const DONOR_INACTIVE_DAYS_MAX = 36_500;

/** แถวในหน้า list (`GET /donors`) */
export interface DonorListItemView {
  id: string;
  donorCode: string;
  /** `null` = ผู้บริจาคที่สมัครเองแต่ยังไม่กรอกฟอร์มสมัคร (แสดง "รอผู้บริจาคกรอกข้อมูล") */
  fullName: string | null;
  /** ตัวเลขล้วนขึ้นต้น 0 — แสดงด้วย `formatThaiPhone()` */
  phone: string;
  email: string | null;
  lineId: string | null;
  status: DonorStatus;
  lineStatus: DonorLineStatus;
  registrationChannel: DonorRegistrationChannel;
  /** ชื่อ/รูปโปรไฟล์ LINE ล่าสุดของบัญชีที่ผูก · ยังไม่ผูก = `null` */
  lineDisplayName: string | null;
  linePictureUrl: string | null;
  address: DonorAddressView | null;
  donationCount: number;
  /** DECIMAL(15,2) เป็นข้อความ (`"0.00"`) — กันทศนิยมเพี้ยน · เว็บแสดง `1,234.00` */
  donationTotal: string;
  /**
   * วันที่บริจาคล่าสุด `YYYY-MM-DD` (`donors.last_donation_date` · `SV-CR-017` §4 · SV-ADR-131) = `MAX(donation_date)` ของรายการที่นับยอด
   * (`DONATION_COUNTED_STATUSES` · ไม่ถูกลบ — คำนวณพร้อม `donationCount`/`donationTotal`) · ยังไม่เคย = `null` · "n วันที่แล้ว" = `daysSince(…, thaiTodayYmd())`
   */
  lastDonationDate: string | null;
  /** กลุ่มผู้บริจาค (`SV-CR-016` §4) — chip สี + ไอคอน · ไม่มีกลุ่ม = `null` · ลิงก์ `/donor-groups/:id` ตามสิทธิ์ `donor_groups` */
  group: DonorGroupRef | null;
  /**
   * ห้องแชทของ LINE ที่ผูกอยู่ (`SV-CR-015` §8 · SV-ADR-119) — ปุ่ม "เปิดแชท" ในเมนูผู้บริจาค · ผูกแล้วแต่ยังไม่เคยแชท / ยังไม่ผูก = `null`
   * (ผูกแล้วแต่ยังไม่มีห้อง → `POST /chat/threads/for-donor/:donorId` สร้างห้องเปล่าให้)
   */
  chatThreadId: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * รูปที่ผู้บริจาคอัปโหลดเองจากหน้า LINE OA (`SV-CR-011` · SV-ADR-101) — **ไม่ใช่**รูป LINE (`linePictureUrl`) และไม่แทนที่รูปใน list/Chat ·
 * แสดงเฉพาะหน้า "บัญชีของฉัน" (LIFF) + section "รูปที่ผู้บริจาคอัปโหลด" ในหน้า view ของ CMS · `version` ใช้กับ `?v=` / ETag
 */
export interface DonorUploadedAvatarView {
  version: string;
  uploadedAt: string;
}

/** รูปที่อัปโหลด: WebP จัตุรัส (ตัดกลางภาพ) ขนาดนี้ · รับ PNG/JPEG/WebP (ตรวจจากเนื้อไฟล์) · ขนาดต้นฉบับต่อด้าน */
export const DONOR_AVATAR_PX = 512;
export const DONOR_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const DONOR_AVATAR_SOURCE_MIN_PX = 64;
export const DONOR_AVATAR_SOURCE_MAX_PX = 8000;
export const DONOR_AVATAR_VERSION_LENGTH = 8;
/** หน้าเว็บย่อรูปในเครื่องก่อนส่ง (ด้านยาวสุด · JPEG) — ส่งเร็วบนเน็ตมือถือ + รูป HEIC ที่เบราว์เซอร์ถอดได้กลายเป็น JPEG */
export const DONOR_AVATAR_CLIENT_MAX_PX = 1600;
/** proxy ของเว็บ CMS (cookie) — `/donor-avatar/<id>?v=<version>` */
export const DONOR_AVATAR_PATH = '/donor-avatar/';

export function donorAvatarUrl(donorId: string, version: string): string {
  return `${DONOR_AVATAR_PATH}${encodeURIComponent(donorId)}?v=${encodeURIComponent(version)}`;
}

/** หน้า view (`GET /donors/:id`) */
export interface DonorView extends DonorListItemView {
  /** เลขประจำตัวผู้เสียภาษี ตัวเลขล้วน 13 หลัก (แสดงด้วย `formatThaiTaxId()`) · ไม่มี = `null` — ไม่อยู่ในแถวของ list (ไม่แสดงในตาราง · ค้นด้วย `q` ได้) */
  taxId: string | null;
  lineUserId: string | null;
  lineLinkedAt: string | null;
  /** เวลายอมรับ consent ครั้งล่าสุด (`donor_consents` · ยอมรับตอนผูก/สมัครผ่านหน้า LINE OA — `T-074`) · ยังไม่เคย = `null` */
  latestConsentAt: string | null;
  /** รูปที่ผู้บริจาคอัปโหลดเอง (`SV-CR-011`) · ไม่มี = `null` — section แยกในหน้า view (ไม่แทน `DonorAvatar`) */
  uploadedAvatar: DonorUploadedAvatarView | null;
}

/** body ของ `PATCH /donors/:id/line-unlink` — รหัส 6 หลักที่หน้าเว็บสุ่มแสดง + ที่ผู้ใช้พิมพ์ (แบบ `ConfirmCodeDialog` · HST) */
export interface DonorLineUnlinkInput {
  displayedCode: string;
  confirmationCode: string;
}
