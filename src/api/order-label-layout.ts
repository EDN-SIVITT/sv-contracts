/**
 * แบบใบแปะหน้ากล่อง (`T-272` · SV-ADR-183) — ค่าเดียว (JSON) ในคีย์ `order.labelLayout` · `null`/ค่าเสีย = `ORDER_LABEL_LAYOUT_DEFAULT` = หน้าตาเดิมก่อนมีเมนูนี้
 * `normalizeOrderLabelLayout` = ตัวตีความกลาง: API ใช้ปรับค่าก่อนเก็บ (เก็บเฉพาะช่องที่รู้จัก → ขนาดคงที่) และตอนส่งให้หน้าพิมพ์ · หน้าเว็บใช้ตอนอ่าน (API รุ่นเก่าไม่มีช่องนี้ = ค่าเริ่มต้น)
 */

/** แม่แบบการจัดวาง */
export const OrderLabelTemplate = {
  /** บน → ล่าง: ผู้ส่ง · ผู้รับ · รายการ · ท้าย (เลขที่ + บาร์โค้ด) — แบบเดิม */
  STANDARD: 'STANDARD',
  /** ผู้รับคอลัมน์ซ้าย (กว้าง) · ผู้ส่ง/รายการ/ท้ายคอลัมน์ขวา — คุ้มพื้นที่บนดวงแนวนอน */
  TWO_COLUMN: 'TWO_COLUMN',
  /** ผู้รับเต็มดวง · ผู้ส่งย่อเหลือบรรทัดเดียวรวมกับเลขที่ · ไม่มีป้ายหัวข้อ — ดวงเล็ก 50×30 / 60×40 */
  COMPACT: 'COMPACT',
  /** ฉลากพัสดุ: กรอบแยก "ผู้ส่ง" / "ผู้รับ" · บาร์โค้ดเต็มความกว้าง — ดวงใหญ่ 100×150 */
  PARCEL: 'PARCEL',
} as const;
export type OrderLabelTemplate = (typeof OrderLabelTemplate)[keyof typeof OrderLabelTemplate];
export const ORDER_LABEL_TEMPLATES: readonly OrderLabelTemplate[] = Object.values(OrderLabelTemplate);

/** หมุนเนื้อหาบนกระดาษ (องศาตามเข็ม) — ใช้เมื่อม้วนฉลากป้อนแนวหนึ่งแต่อยากได้เนื้อหาอีกแนว · ขนาดกระดาษ (`@page`) ไม่เปลี่ยน */
export const ORDER_LABEL_ROTATIONS = [0, 90, 270] as const;
export type OrderLabelRotation = (typeof ORDER_LABEL_ROTATIONS)[number];

/** บล็อกที่สลับลำดับได้ */
export const OrderLabelBlock = {
  SENDER: 'sender',
  RECIPIENT: 'recipient',
  ITEMS: 'items',
  FOOTER: 'footer',
} as const;
export type OrderLabelBlock = (typeof OrderLabelBlock)[keyof typeof OrderLabelBlock];
export const ORDER_LABEL_BLOCKS: readonly OrderLabelBlock[] = Object.values(OrderLabelBlock);

/** ชนิดข้อมูลที่ตั้งขนาด/ความหนาแยกได้ */
export const OrderLabelTextField = {
  /** ป้ายหัวข้อ "ผู้ส่ง" "ผู้รับ" "โทร" */
  CAPTIONS: 'captions',
  SENDER_NAME: 'senderName',
  SENDER_DETAIL: 'senderDetail',
  RECIPIENT_NAME: 'recipientName',
  ADDRESS: 'address',
  PHONE: 'phone',
  ITEMS: 'items',
  ORDER_NO: 'orderNo',
  /** วันที่ · จำนวนชิ้น */
  META: 'meta',
} as const;
export type OrderLabelTextField = (typeof OrderLabelTextField)[keyof typeof OrderLabelTextField];
export const ORDER_LABEL_TEXT_FIELDS: readonly OrderLabelTextField[] = Object.values(OrderLabelTextField);

export const OrderLabelFontWeight = { NORMAL: 'NORMAL', BOLD: 'BOLD' } as const;
export type OrderLabelFontWeight = (typeof OrderLabelFontWeight)[keyof typeof OrderLabelFontWeight];

export const OrderLabelAlign = { LEFT: 'LEFT', CENTER: 'CENTER' } as const;
export type OrderLabelAlign = (typeof OrderLabelAlign)[keyof typeof OrderLabelAlign];

export const OrderLabelBarcodePosition = {
  /** ล่างขวาข้างเลขที่ (แบบเดิม) */
  INLINE: 'INLINE',
  /** แถวของตัวเองเต็มความกว้าง · สูงขึ้น — สแกนง่ายกว่า */
  FULL_WIDTH: 'FULL_WIDTH',
} as const;
export type OrderLabelBarcodePosition = (typeof OrderLabelBarcodePosition)[keyof typeof OrderLabelBarcodePosition];

export interface OrderLabelTextStyle {
  /** `null` = อัตโนมัติ (คำนวณจากความสูงดวง × `fontScale`) · ตัวเลข = pt ตายตัว (`ORDER_LABEL_FONT_PT_BOUNDS`) */
  sizePt: number | null;
  weight: OrderLabelFontWeight;
}

export interface OrderLabelLayout {
  template: OrderLabelTemplate;
  rotation: OrderLabelRotation;
  /** % ของขนาดอัตโนมัติ (`ORDER_LABEL_FONT_SCALE_BOUNDS`) — ไม่มีผลกับช่องที่ตั้ง pt เอง */
  fontScale: number;
  /** ลำดับบล็อกบน → ล่าง (ครบ 4 ไม่ซ้ำ) — สองคอลัมน์: ผู้รับอยู่ซ้ายเสมอ ที่เหลือเรียงในคอลัมน์ขวาตามลำดับนี้ */
  blockOrder: OrderLabelBlock[];
  /**
   * จัดข้อความทั้งดวง (`T-273` · SV-ADR-184) — ดวงกำหนดเอง ไม่สืบทอดจากหน้าที่วางดวง (ตัวอย่างในตั้งค่า = หน้าพิมพ์)
   * `CENTER` = ผู้ส่ง · ผู้รับ · รายการ · เลขที่/วันที่ กึ่งกลางทุกบรรทัด (ผู้รับกึ่งกลางด้วยไม่ว่า `recipientAlign` จะเป็นอะไร)
   */
  textAlign: OrderLabelAlign;
  /** จัดเฉพาะบล็อกผู้รับ — มีผลเมื่อ `textAlign = LEFT` */
  recipientAlign: OrderLabelAlign;
  barcodePosition: OrderLabelBarcodePosition;
  showCaptions: boolean;
  showDividers: boolean;
  showSenderDetail: boolean;
  showDate: boolean;
  showTotalQty: boolean;
  text: Record<OrderLabelTextField, OrderLabelTextStyle>;
}

export const ORDER_LABEL_FONT_PT_BOUNDS = { min: 4, max: 36 } as const;
export const ORDER_LABEL_FONT_SCALE_BOUNDS = { min: 70, max: 160 } as const;

const auto = (weight: OrderLabelFontWeight = OrderLabelFontWeight.NORMAL): OrderLabelTextStyle => ({ sizePt: null, weight });

/** ค่าเริ่มต้น = หน้าตาใบแปะหน้าก่อนมีเมนูออกแบบ (ความหนาตรงกับของเดิมทุกช่อง) */
export const ORDER_LABEL_LAYOUT_DEFAULT: OrderLabelLayout = Object.freeze({
  template: OrderLabelTemplate.STANDARD,
  rotation: 0,
  fontScale: 100,
  blockOrder: [OrderLabelBlock.SENDER, OrderLabelBlock.RECIPIENT, OrderLabelBlock.ITEMS, OrderLabelBlock.FOOTER],
  textAlign: OrderLabelAlign.LEFT,
  recipientAlign: OrderLabelAlign.LEFT,
  barcodePosition: OrderLabelBarcodePosition.INLINE,
  showCaptions: true,
  showDividers: true,
  showSenderDetail: true,
  showDate: true,
  showTotalQty: true,
  text: {
    captions: auto(),
    senderName: auto(OrderLabelFontWeight.BOLD),
    senderDetail: auto(),
    recipientName: auto(OrderLabelFontWeight.BOLD),
    address: auto(),
    phone: auto(OrderLabelFontWeight.BOLD),
    items: auto(),
    orderNo: auto(OrderLabelFontWeight.BOLD),
    meta: auto(),
  },
}) as OrderLabelLayout;

function pick<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampInt(value: unknown, bounds: { min: number; max: number }, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(value)));
}

/** ขนาด pt ปัดทีละ 0.5 · นอกช่วง = บีบเข้าช่วง · ไม่ใช่ตัวเลข = อัตโนมัติ */
function sizeOf(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const clamped = Math.min(ORDER_LABEL_FONT_PT_BOUNDS.max, Math.max(ORDER_LABEL_FONT_PT_BOUNDS.min, value));
  return Math.round(clamped * 2) / 2;
}

/** ลำดับบล็อก: เก็บตัวที่รู้จักไม่ซ้ำตามลำดับที่ส่งมา แล้วเติมตัวที่ขาดตามลำดับเริ่มต้น */
function blockOrderOf(value: unknown): OrderLabelBlock[] {
  const seen: OrderLabelBlock[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (ORDER_LABEL_BLOCKS.includes(item as OrderLabelBlock) && !seen.includes(item as OrderLabelBlock)) seen.push(item as OrderLabelBlock);
    }
  }
  for (const block of ORDER_LABEL_LAYOUT_DEFAULT.blockOrder) if (!seen.includes(block)) seen.push(block);
  return seen;
}

/**
 * ค่าใดก็ได้ (JSON จาก DB/คำขอ · ข้อความ JSON · `null`) → แบบที่ใช้ได้เสมอ — ช่องที่ไม่รู้จักถูกทิ้ง · ช่องผิดชนิด = ค่าเริ่มต้นของช่องนั้น
 * ไม่ throw (หน้าพิมพ์ต้องพิมพ์ได้เสมอแม้ค่าใน DB ถูกแก้ผิด)
 * ข้อยกเว้นเดียว `textAlign` (`T-273` · SV-ADR-184): แบบที่ **ไม่มีช่องนี้เลย** = บันทึกก่อนมีช่อง → ผู้ออกแบบเห็นตัวอย่างกึ่งกลางทั้งดวง
 * (กรอบตัวอย่างเดิมไหลเข้าดวง) จึงตีความเป็น `CENTER` ให้พิมพ์ตรงกับที่เห็น · `null`/ค่าเสียทั้งก้อน = ค่าเริ่มต้น (`LEFT` = หน้าพิมพ์เดิม) · ช่องมีแต่ค่าผิด = `LEFT`
 */
export function normalizeOrderLabelLayout(raw: unknown): OrderLabelLayout {
  let source: unknown = raw;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  const d = ORDER_LABEL_LAYOUT_DEFAULT;
  const saved = typeof source === 'object' && source !== null && !Array.isArray(source);
  const o = (saved ? source : {}) as Record<string, unknown>;
  const rawText = (typeof o.text === 'object' && o.text !== null && !Array.isArray(o.text) ? o.text : {}) as Record<string, unknown>;
  const text = {} as Record<OrderLabelTextField, OrderLabelTextStyle>;
  for (const field of ORDER_LABEL_TEXT_FIELDS) {
    const entry = (typeof rawText[field] === 'object' && rawText[field] !== null ? rawText[field] : {}) as Record<string, unknown>;
    text[field] = {
      sizePt: sizeOf(entry.sizePt),
      weight: pick(entry.weight, Object.values(OrderLabelFontWeight), d.text[field].weight),
    };
  }
  return {
    template: pick(o.template, ORDER_LABEL_TEMPLATES, d.template),
    rotation: pick(o.rotation, ORDER_LABEL_ROTATIONS, d.rotation),
    fontScale: clampInt(o.fontScale, ORDER_LABEL_FONT_SCALE_BOUNDS, d.fontScale),
    blockOrder: blockOrderOf(o.blockOrder),
    textAlign: pick(o.textAlign, Object.values(OrderLabelAlign), saved && !('textAlign' in o) ? OrderLabelAlign.CENTER : d.textAlign),
    recipientAlign: pick(o.recipientAlign, Object.values(OrderLabelAlign), d.recipientAlign),
    barcodePosition: pick(o.barcodePosition, Object.values(OrderLabelBarcodePosition), d.barcodePosition),
    showCaptions: bool(o.showCaptions, d.showCaptions),
    showDividers: bool(o.showDividers, d.showDividers),
    showSenderDetail: bool(o.showSenderDetail, d.showSenderDetail),
    showDate: bool(o.showDate, d.showDate),
    showTotalQty: bool(o.showTotalQty, d.showTotalQty),
    text,
  };
}

/** ค่าเท่ากับค่าเริ่มต้นทุกช่องหรือไม่ — หน้าออกแบบใช้ซ่อนปุ่ม "คืนค่าเริ่มต้น" */
export function isDefaultOrderLabelLayout(layout: OrderLabelLayout): boolean {
  return JSON.stringify(normalizeOrderLabelLayout(layout)) === JSON.stringify(normalizeOrderLabelLayout(null));
}
