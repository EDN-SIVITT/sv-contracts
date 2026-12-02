/** ทิศทางข้อความในบทสนทนา LINE OA — FT-10 */
export const ChatMessageDirection = {
  INBOUND: 'INBOUND',
  OUTBOUND: 'OUTBOUND',
} as const;
export type ChatMessageDirection = (typeof ChatMessageDirection)[keyof typeof ChatMessageDirection];

/** ชนิดข้อความขั้นต่ำที่ UI Chat ต้องแสดงได้ (`REQ-CHT-004`) */
export const ChatMessageType = {
  TEXT: 'TEXT',
  IMAGE: 'IMAGE',
  STICKER: 'STICKER',
  /**
   * การ์ด (LINE Flex) ที่ระบบส่งจาก CMS — ขาออกเท่านั้น (`SV-CR-032` · SV-ADR-172) · `body` = altText · `payload` = `ChatCardPayload` (การ์ดที่ส่งจริง)
   * ตอนนี้มีแบบเดียว: ชวนเชื่อมบัญชี (`ChatCardKind.ACCOUNT_LINK_INVITE`)
   */
  CARD: 'CARD',
  UNKNOWN: 'UNKNOWN',
} as const;
export type ChatMessageType = (typeof ChatMessageType)[keyof typeof ChatMessageType];

/**
 * ข้อความที่**ระบบส่งเองอัตโนมัติ** (ไม่มีเจ้าหน้าที่กดส่ง) แล้วลงห้องแชทให้เห็น (`T-275` · `REQ-CHT-038` · SV-ADR-186) — เก็บใน `chat_messages.payload.auto`
 * ตอนนี้มีชนิดเดียว: ข้อความต้อนรับตอนเพิ่มเพื่อน (`follow` · แม่แบบ `welcome` · SV-ADR-014) · Broadcast / ส่งจาก CMS **ไม่ใช่** (มีคนกดส่ง)
 */
export const ChatAutoKind = {
  WELCOME: 'WELCOME',
} as const;
export type ChatAutoKind = (typeof ChatAutoKind)[keyof typeof ChatAutoKind];
export const CHAT_AUTO_KINDS = Object.values(ChatAutoKind) as readonly ChatAutoKind[];

/** ชนิดข้อความอัตโนมัติของข้อความนี้ (`payload.auto`) — ไม่ใช่ / ค่านอก enum = `null` */
export function chatAutoKindOf(message: { payload?: Record<string, unknown> | null } | null | undefined): ChatAutoKind | null {
  const value = message?.payload?.auto;
  return CHAT_AUTO_KINDS.find((kind) => kind === value) ?? null;
}
