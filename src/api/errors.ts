/** Error code ที่ต้องมี — TEC-03 §3.6 */
export const ErrorCode = {
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_ACCOUNT_LOCKED: 'AUTH_ACCOUNT_LOCKED',
  AUTH_MUST_CHANGE_PASSWORD: 'AUTH_MUST_CHANGE_PASSWORD',
  AUTH_WEAK_PASSWORD: 'AUTH_WEAK_PASSWORD',
  /** OTP ไม่ถูกต้อง หมดอายุ ถูกใช้แล้ว หรือถูกยกเลิก — ใช้ข้อความกลางเดียวกัน (REQ-SEC-006) */
  AUTH_INVALID_OTP: 'AUTH_INVALID_OTP',
  /** public auth endpoint ถูกจำกัดตาม IP/username (REQ-SEC-004/005) */
  AUTH_RATE_LIMITED: 'AUTH_RATE_LIMITED',
  FORBIDDEN_NO_PERMISSION: 'FORBIDDEN_NO_PERMISSION',
  USER_GROUP_IN_USE: 'USER_GROUP_IN_USE',
  ROOT_USER_IMMUTABLE: 'ROOT_USER_IMMUTABLE',
  ROOT_GROUP_IMMUTABLE: 'ROOT_GROUP_IMMUTABLE',
  /** เพิ่ม/ย้ายผู้ใช้ที่ไม่ใช่ root เข้ากลุ่ม super admin (`root_admin`) — สงวนให้ Root Admin คนเดียว (`REQ-USR-012` · SV-ADR-035) · `details.field = userGroupId` */
  ROOT_GROUP_RESERVED: 'ROOT_GROUP_RESERVED',
  /** LINE webhook ไม่มี/ใช้ลายเซ็นที่ไม่ตรงกับ raw request body (REQ-SEC-027) */
  LINE_SIGNATURE_INVALID: 'LINE_SIGNATURE_INVALID',
  /** Messaging API ปฏิเสธ/ติดต่อไม่ได้ — ไม่ส่งรายละเอียด upstream ที่อาจมี credential ออกไป */
  LINE_MESSAGE_SEND_FAILED: 'LINE_MESSAGE_SEND_FAILED',
  /** ไม่มี template หรือข้อมูล template ผิดรูปแบบ — ป้องกัน fallback ไป hardcode ในโค้ด */
  MESSAGE_TEMPLATE_NOT_CONFIGURED: 'MESSAGE_TEMPLATE_NOT_CONFIGURED',
  /** ยังไม่ได้กรอก Channel Secret ของ OA ช่องทางนั้นในเมนูตั้งค่า */
  LINE_CHANNEL_NOT_CONFIGURED: 'LINE_CHANNEL_NOT_CONFIGURED',
  /** ยังไม่ได้ตั้งค่า SMTP ในเมนูตั้งค่า → ส่งเมลจริงไม่ได้ (REQ-SET-012) */
  MAIL_NOT_CONFIGURED: 'MAIL_NOT_CONFIGURED',
  /** ตั้งค่าแล้วแต่ SMTP server ปฏิเสธ/ติดต่อไม่ได้ — รายละเอียดอยู่ใน log ฝั่ง server เท่านั้น */
  MAIL_SEND_FAILED: 'MAIL_SEND_FAILED',
  /** ยังไม่ได้ตั้งค่า S3 ในเมนูตั้งค่า → เก็บไฟล์จริงไม่ได้ (REQ-NFR-004 · REQ-SET-006) */
  STORAGE_NOT_CONFIGURED: 'STORAGE_NOT_CONFIGURED',
  /** ตั้งค่าแล้วแต่ S3 ปฏิเสธ/ติดต่อไม่ได้ — รายละเอียดอยู่ใน log ฝั่ง server เท่านั้น */
  STORAGE_WRITE_FAILED: 'STORAGE_WRITE_FAILED',
  /** ไฟล์ใหญ่เกิน `s3.maxUploadSizeMb` — `details.maxMb` บอกเพดานที่ตั้งไว้ (เก็บไว้ให้ระบบลูก · SV-ADR-013) */
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  /** ชนิดไฟล์ไม่อยู่ในรายการที่ช่องอัปโหลดนั้นรับ — `details.accepted` บอกชนิดที่รับได้ (เก็บไว้ให้ระบบลูกที่อัปโหลดไฟล์ · SV-ADR-013) */
  FILE_TYPE_NOT_ALLOWED: 'FILE_TYPE_NOT_ALLOWED',
  /** ขนาดภาพ (px) อยู่นอกช่วงที่ช่องอัปโหลดนั้นรับ — `details: { field, minPx, maxPx, width, height }` (ไอคอนระบบ · SV-ADR-036) */
  IMAGE_DIMENSIONS_INVALID: 'IMAGE_DIMENSIONS_INVALID',
  /** แถวค่าตั้งค่าที่ฟีเจอร์ต้องใช้ยังไม่มีใน DB (ยังไม่ได้รัน migration) — `details.key` (SV-ADR-036) */
  SETTING_NOT_INSTALLED: 'SETTING_NOT_INSTALLED',
  /** เบอร์โทรนี้มีผู้บริจาคอื่น (ที่ยังไม่ถูกลบ) ใช้อยู่ — 422 · `details: { field: 'phone', donorCode, donorId }` ให้ฟอร์มบอกรหัส/ลิงก์ของคนที่ใช้อยู่ (`REQ-DNR-*` · SV-ADR-043 · `donorId` `T-158`) — ไม่ทราบผู้ถือ = ทั้งคู่ `null` */
  DONOR_PHONE_TAKEN: 'DONOR_PHONE_TAKEN',
  /** ยกเลิกการผูก LINE ของผู้บริจาคที่ไม่ได้ผูกอยู่ (ถูกยกเลิกไปแล้ว/ไม่เคยผูก) — 409 */
  DONOR_LINE_NOT_LINKED: 'DONOR_LINE_NOT_LINKED',
  /** ออกรหัสผู้บริจาคไม่สำเร็จ — รหัสที่ประกอบได้ชนกับรหัสเดิมติดกันหลายครั้ง (ตรวจคำนำหน้า/จำนวนหลักในเมนูตั้งค่า) — 409 */
  DONOR_CODE_CONFLICT: 'DONOR_CODE_CONFLICT',
  /** ผูก LINE ของห้องสนทนากับผู้บริจาคที่ผูก LINE บัญชีอื่นอยู่แล้ว (409 · Chat `T-158` · SV-ADR-108) — ต้องยกเลิกผูกที่หน้าผู้บริจาคก่อน · `details { donorId, donorCode }` */
  DONOR_LINE_ALREADY_LINKED: 'DONOR_LINE_ALREADY_LINKED',
  /** มอบหมายห้องแชทให้ผู้ใช้ที่ไม่มีสิทธิ์ Chat ระดับแก้ไข / ถูกลบ / ไม่มีอยู่ (422 · `SV-CR-015` · SV-ADR-117) — `details { userId }` · หน้าเว็บโหลดรายชื่อใหม่ */
  CHAT_ASSIGNEE_NOT_ELIGIBLE: 'CHAT_ASSIGNEE_NOT_ELIGIBLE',
  /** แฟล็กที่เลือกไม่มีใน ตั้งค่า → Chat แล้ว (ถูกลบระหว่างเปิดหน้า · 422 · SV-ADR-116) — `details { flagId }` · หน้าเว็บโหลดค่าใหม่ */
  CHAT_FLAG_UNKNOWN: 'CHAT_FLAG_UNKNOWN',
  /** Broadcast: ข้อความว่าง (หลังตัดช่องว่าง) / ยาวเกิน 5,000 (422 · `SV-CR-017` §3 · SV-ADR-130) — `details { field: 'text', reason: 'EMPTY' | 'TOO_LONG', max }` */
  CHAT_BROADCAST_TEXT_INVALID: 'CHAT_BROADCAST_TEXT_INVALID',
  /** Broadcast ตามกลุ่ม: ไม่ได้เลือกกลุ่ม / กลุ่มที่เลือกไม่มีผู้บริจาคที่ผูก LINE เลย (422) — `details { field: 'target.groupIds', groupIds }` · หน้าเว็บโหลดจำนวนใหม่ */
  CHAT_BROADCAST_NO_RECIPIENTS: 'CHAT_BROADCAST_NO_RECIPIENTS',
  // ── รูปแนบใน Chat / Broadcast (`SV-CR-020` §1 · `REQ-CHT-033/034` · SV-ADR-145 · `T-198`) ──
  /** อัปโหลดรูป: ไม่ใช่ JPEG/PNG/WebP (ตรวจจากเนื้อไฟล์) · ไฟล์เสีย · พิกเซลเกิน (422) — `details { field: 'file', reason: 'REQUIRED' \| 'TYPE' \| 'CORRUPT' \| 'DIMENSIONS' }` */
  CHAT_IMAGE_INVALID: 'CHAT_IMAGE_INVALID',
  /** อัปโหลดรูป: ไฟล์ใหญ่เกิน 10 MB (413) — `details { field: 'file', maxMb }` */
  CHAT_IMAGE_TOO_LARGE: 'CHAT_IMAGE_TOO_LARGE',
  /** ส่งแชท/Broadcast: `imageIds` ไม่พบ / ไม่ใช่รูปที่ผู้ส่งอัปโหลดเอง (422) — `details { field: 'imageIds', imageId }` · หน้าเว็บให้แนบใหม่ */
  CHAT_IMAGE_UNAVAILABLE: 'CHAT_IMAGE_UNAVAILABLE',
  /**
   * ส่งรูปเข้า LINE: สร้าง URL สาธารณะของรูปไม่ได้ (422) — origin ของเว็บที่ส่งไม่อยู่ใน `CORS_ORIGINS` / ไม่ใช่ https (LINE จริงรับเฉพาะ https) ·
   * `details { reason: 'ORIGIN_NOT_ALLOWED' \| 'HTTPS_REQUIRED' \| 'URL_TOO_LONG', origin }`
   */
  CHAT_IMAGE_URL_UNAVAILABLE: 'CHAT_IMAGE_URL_UNAVAILABLE',
  // ── หน้า LINE OA ของผู้บริจาค (LIFF · `SV-CR-003` ข้อ 2 · FT-14 · SV-ADR-044/045/046 · `T-074`) ──
  /** ไม่มี / ตรวจไม่ผ่าน / หมดอายุ — LINE ID token ใน header `X-Line-Id-Token` (401) · หน้าเว็บขอ token ใหม่แล้วลองอีกครั้ง */
  LINE_ID_TOKEN_INVALID: 'LINE_ID_TOKEN_INVALID',
  /** ติดต่อ LINE เพื่อตรวจ ID token ไม่ได้ชั่วคราว (LINE ตอบ 429/5xx · หมดเวลา) — 503 ลองใหม่ได้ */
  LINE_VERIFY_UNAVAILABLE: 'LINE_VERIFY_UNAVAILABLE',
  /** ยังไม่ได้กรอก LINE Login Channel ID ของ channel นั้นในเมนูตั้งค่า → ตรวจ ID token ไม่ได้ (503 · `details { channel, field }`) */
  LINE_LOGIN_NOT_CONFIGURED: 'LINE_LOGIN_NOT_CONFIGURED',
  /** ยังไม่ได้ตั้งค่า SMS (key · secret · ชื่อผู้ส่ง) ในเมนูตั้งค่า (503 · `details.missing`) */
  SMS_NOT_CONFIGURED: 'SMS_NOT_CONFIGURED',
  /** ผู้ให้บริการ SMS ปฏิเสธ/ติดต่อไม่ได้ (502) — รายละเอียดจากผู้ให้บริการอยู่ใน log ฝั่ง server เท่านั้น */
  SMS_SEND_FAILED: 'SMS_SEND_FAILED',
  /** เบอร์ที่ใช้ขอ OTP ไม่ใช่มือถือไทย (`06`/`08`/`09` + 8 หลัก) — 422 `details.field = phone` (กัน SMS ต่างประเทศ) */
  DONOR_PHONE_NOT_MOBILE: 'DONOR_PHONE_NOT_MOBILE',
  /** OTP ผิด · หมดอายุ · ใช้แล้ว · ขอชุดใหม่แล้ว · ผิดครบจำนวน — **ข้อความกลางเดียว** (422 · แนว REQ-SEC-006) */
  DONOR_OTP_INVALID: 'DONOR_OTP_INVALID',
  /** ขอ OTP ใหม่เร็วเกิน (ส่งใหม่ได้หลัง 60 วินาที) — 429 `details { retryAfterSeconds }` */
  DONOR_OTP_COOLDOWN: 'DONOR_OTP_COOLDOWN',
  /** `verificationToken` ไม่ถูกต้อง · หมดอายุ · ใช้แล้ว · ไม่ใช่ของ LINE user นี้ (422) → เริ่มยืนยันเบอร์ใหม่ */
  DONOR_VERIFICATION_INVALID: 'DONOR_VERIFICATION_INVALID',
  /** LINE บัญชีนี้ผูกกับผู้บริจาคอยู่แล้ว (409) — ผูกซ้ำ/ขอ OTP ไม่ได้ · ผูก/สร้างจาก Chat (`T-158`) มี `details { donorId, donorCode }` ของผู้ที่ผูกอยู่ */
  DONOR_ALREADY_LINKED: 'DONOR_ALREADY_LINKED',
  /** ผู้บริจาคที่ผูกกับ LINE บัญชีนี้ถูกระงับ (403) — ใช้หน้า LINE OA ไม่ได้ ติดต่อเจ้าหน้าที่ */
  DONOR_SUSPENDED: 'DONOR_SUSPENDED',
  /** LINE บัญชีนี้ยังไม่ได้ผูกกับผู้บริจาค (403) — ต้องผูกก่อน (เช่นส่งฟอร์มสมัคร) */
  DONOR_NOT_LINKED: 'DONOR_NOT_LINKED',
  /** ส่งฟอร์มสมัครทั้งที่ไม่ได้อยู่ในสถานะ "รอกรอกข้อมูล" (409 · กรอกแล้ว/เจ้าหน้าที่กรอกแทนแล้ว) */
  DONOR_REGISTRATION_NOT_REQUIRED: 'DONOR_REGISTRATION_NOT_REQUIRED',
  /**
   * ผูก/สร้างไม่ได้เพราะผลการตรวจเบอร์เปลี่ยนไประหว่างยืนยัน OTP กับกดยอมรับ (409 · ประเมินใหม่ใต้ล็อก) —
   * `details { outcome, message? }` = outcome ใหม่ (`PHONE_LINKED_TO_ANOTHER_LINE` · `DONOR_SUSPENDED` · `SELF_REGISTRATION_DISABLED` + ข้อความจากตั้งค่า)
   */
  DONOR_LINK_REJECTED: 'DONOR_LINK_REJECTED',
  /** ข้อความ consent ถูกแก้ระหว่างที่ผู้ใช้อ่าน (`consentSha256` ไม่ตรงฉบับปัจจุบัน · 409) → โหลดข้อความใหม่แล้วยอมรับอีกครั้ง */
  DONOR_CONSENT_OUTDATED: 'DONOR_CONSENT_OUTDATED',
  /**
   * ผู้บริจาคแก้ข้อมูลส่วนตัวจากหน้า LINE OA ด้วยข้อมูลที่ไม่ใช่ฉบับล่าสุด (`profileVersion` ไม่ตรง · 409 · `SV-CR-011` · SV-ADR-100) —
   * เจ้าหน้าที่แก้ข้อมูลคั่นกลาง → ไม่บันทึกทับ · หน้าเว็บโหลดค่าล่าสุดแล้วให้ตรวจอีกครั้ง
   */
  DONOR_PROFILE_STALE: 'DONOR_PROFILE_STALE',
  /** แก้ข้อมูลส่วนตัว/รูปจากหน้า LINE OA ทั้งที่ยังไม่ได้กรอกฟอร์มสมัคร (409 · `SV-CR-011`) — หน้าเว็บพาไปหน้าสมัคร */
  DONOR_REGISTRATION_REQUIRED: 'DONOR_REGISTRATION_REQUIRED',
  /**
   * ยืนยันตัวตนอีกขั้นไม่ตรง (ผูกกับผู้บริจาคเดิมที่มีประวัติ · `T-178` · SV-ADR-126 · `REQ-DNL-022`) — 422 `details { remainingAttempts }` ·
   * ข้อความกลางเดียว (ไม่บอกว่าผิดตรงไหน/ค่าที่ถูก) · `remainingAttempts = 0` = verification token ถูกปิดแล้ว → ขอ OTP ใหม่
   */
  DONOR_IDENTITY_MISMATCH: 'DONOR_IDENTITY_MISMATCH',
  /**
   * ผูกบัญชีกับผู้บริจาคเดิมที่มีประวัติโดยยังไม่ผ่านการยืนยันตัวตนอีกขั้น (409 · ประเมินใหม่ใต้ล็อก — เช่นเจ้าหน้าที่เพิ่งสร้าง/บันทึกรายการให้เบอร์นี้คั่นกลาง) ·
   * token ถูกปิดแล้ว → เริ่มยืนยันเบอร์ใหม่ (`T-178`)
   */
  DONOR_IDENTITY_CHECK_REQUIRED: 'DONOR_IDENTITY_CHECK_REQUIRED',
  // ── ของที่ระลึก · สต็อกแบบ lot · ออเดอร์ (`SV-CR-004` · FT-15/FT-16 · SV-ADR-050 · `T-077`) ──
  /** รหัสสินค้าซ้ำ (unique รวมแถวที่ลบแล้ว) — 422 `details { field: 'code' }` */
  SOUVENIR_CODE_TAKEN: 'SOUVENIR_CODE_TAKEN',
  /** ออกรหัสสินค้าอัตโนมัติไม่สำเร็จ — รหัสที่ประกอบได้ชนกับรหัสที่กรอกเองติดกันหลายครั้ง (ตรวจคำนำหน้า/จำนวนหลักในเมนูตั้งค่า) — 409 `details { attempts }` */
  SOUVENIR_CODE_CONFLICT: 'SOUVENIR_CODE_CONFLICT',
  /** ชื่อหมวดหมู่ซ้ำกับหมวดที่ยังไม่ลบ — 422 `details { field: 'name' }` */
  SOUVENIR_CATEGORY_NAME_TAKEN: 'SOUVENIR_CATEGORY_NAME_TAKEN',
  /** ลบหมวดหมู่ที่ยังมีสินค้า (ที่ยังไม่ลบ) ผูกอยู่ — 409 `details { souvenirCount }` */
  SOUVENIR_CATEGORY_IN_USE: 'SOUVENIR_CATEGORY_IN_USE',
  /** ลบสินค้าที่ยังมีคงเหลือ > 0 หรือมีออเดอร์ DRAFT/CONFIRMED อ้างถึง — 409 `details { stockOnHand, openOrders }` */
  SOUVENIR_IN_USE: 'SOUVENIR_IN_USE',
  /** สินค้าถูกระงับ/ถูกลบ — ใส่ออเดอร์ใหม่/ยืนยันออเดอร์ที่มีสินค้านี้ไม่ได้ — 422 `details { souvenirId, code, name }` */
  SOUVENIR_SUSPENDED: 'SOUVENIR_SUSPENDED',
  /** เลข lot ซ้ำในสินค้าเดียวกัน — 422 `details { field: 'lotNo' }` */
  SOUVENIR_LOT_NO_TAKEN: 'SOUVENIR_LOT_NO_TAKEN',
  /** ลบ lot ที่ถูกตัด/ปรับยอดไปแล้ว (มี movement มากกว่าแถว RECEIVE แถวเดียว) — 409 */
  SOUVENIR_LOT_IN_USE: 'SOUVENIR_LOT_IN_USE',
  /** ไฟล์รูปไม่ใช่ png/jpg/webp · อ่านเป็นรูปไม่ได้ · เกิน `s3.maxUploadSizeMb` — 422 `details { field: 'file', accepted?, maxMb? }` */
  SOUVENIR_IMAGE_INVALID: 'SOUVENIR_IMAGE_INVALID',
  /** เพิ่มรูปเมื่อสินค้ามีรูปครบ `SOUVENIR_IMAGES_MAX` แล้ว — 422 `details { field: 'file', max }` (`T-100`) */
  SOUVENIR_IMAGES_LIMIT: 'SOUVENIR_IMAGES_LIMIT',
  /** ลำดับรูปที่ส่งมาไม่ใช่ชุด id ครบของสินค้านี้ (ขาด · เกิน · ซ้ำ · ของสินค้าอื่น) — 422 `details { field: 'imageIds', reason }` (`T-100`) */
  SOUVENIR_IMAGE_ORDER_INVALID: 'SOUVENIR_IMAGE_ORDER_INVALID',
  // ── หน่วยนับของที่ระลึก (`T-209` · SV-ADR-154 · REQ-SVN-020 · ตั้งค่า → ของที่ระลึก) ──
  /** ชื่อหน่วยนับซ้ำกับแถวที่ยังไม่ลบ (ไม่สนตัวพิมพ์) — 409 `details { field: 'name', name }` */
  SOUVENIR_UNIT_NAME_TAKEN: 'SOUVENIR_UNIT_NAME_TAKEN',
  /** ตั้งชื่อหน่วยนับเป็นค่าเริ่มต้นในตัว ("ชิ้น"/"pcs" — `SOUVENIR_UNIT_RESERVED_NAMES`) — 409 `details { field: 'name', name }` */
  SOUVENIR_UNIT_RESERVED: 'SOUVENIR_UNIT_RESERVED',
  /** ลบหน่วยนับที่ยังมีของที่ระลึก (ที่ยังไม่ลบ) ใช้อยู่ — 409 `details { count }` · ให้ปิดใช้งานแทน */
  SOUVENIR_UNIT_IN_USE: 'SOUVENIR_UNIT_IN_USE',
  /** สต็อกไม่พอ — ปรับยอด lot ติดลบ หรือยืนยันออเดอร์แล้ว lot รวมไม่พอ (rollback ทั้ง transaction) — 422 `details { souvenirId, code, name, requested, available }` */
  STOCK_INSUFFICIENT: 'STOCK_INSUFFICIENT',
  /**
   * เปลี่ยนสถานะออเดอร์ไม่ผ่าน `canTransition(from, to, method)` (ไปสถานะเดิม · ปลายทางนอกสายของวิธีรับ · เข้า `COMPLETED` จากสถานะที่ไม่อนุญาต · SV-ADR-197)
   * — 409 `details { from, to, method }` · ยกเลิกจากรายการบริจาคเมื่อออเดอร์ไม่อยู่ใน `ORDER_OPEN_STATUSES` · ผู้บริจาคกด "ได้รับแล้ว" ที่ไม่ใช่ `SHIPPED` — 409 `details { from, to }`
   */
  ORDER_STATUS_INVALID: 'ORDER_STATUS_INVALID',
  /**
   * แก้/ลบออเดอร์ในสถานะที่ไม่อนุญาต (SV-ADR-074) — ส่งช่องของส่วนที่ล็อก (`ORDER_EDITABLE_SECTIONS`) → 409 `details { status, section }` ·
   * สถานะที่ไม่มีส่วนแก้ได้ (SHIPPED/RECEIVED/COMPLETED/CANCELLED) · ลบที่ไม่ใช่ DRAFT → 409 `details { status }`
   */
  ORDER_NOT_EDITABLE: 'ORDER_NOT_EDITABLE',
  /**
   * เปลี่ยนวิธีรับของออเดอร์ในสถานะที่ไม่มีในสายของทั้ง 2 วิธี/แก้ผู้รับไม่ได้แล้ว (`canChangeOrderDeliveryMethod` = `DRAFT` `CONFIRMED` เท่านั้น · `T-298` · SV-ADR-197) —
   * 409 `details { status, method }` (`method` = วิธีรับปัจจุบันของออเดอร์) · ย้อนเป็นยืนยันก่อนแล้วจึงเปลี่ยน
   */
  ORDER_DELIVERY_METHOD_LOCKED: 'ORDER_DELIVERY_METHOD_LOCKED',
  /**
   * ย้อนออเดอร์ที่ออกจากรายการบริจาคออกจาก `CANCELLED` ไม่ได้ — รายการบริจาคต้นทางถูกลบ · มีออเดอร์ active ของชุดอื่น · หรือสถานะไม่รองรับ (SV-ADR-074 · SV-ADR-077) —
   * 409 `details { donationId, donationNo, status, orderId, orderNos, deleted }` (สถานะ/ออเดอร์ active ของรายการบริจาค ณ ตอนนี้ · `orderId` = ใบแรก หรือ `null`)
   */
  ORDER_DONATION_RELINK_CONFLICT: 'ORDER_DONATION_RELINK_CONFLICT',
  /** ออเดอร์ต้องมีรายการอย่างน้อย 1 รายการ — 422 `details { field: 'items' }` */
  ORDER_ITEMS_EMPTY: 'ORDER_ITEMS_EMPTY',
  /** สินค้าเดียวกันซ้ำหลายรายการในออเดอร์เดียว — 422 `details { field: 'items', souvenirId }` */
  ORDER_ITEM_DUPLICATE: 'ORDER_ITEM_DUPLICATE',
  /** ออกเลขที่ออเดอร์ไม่สำเร็จ — เลขที่ประกอบได้ชนกับเลขเดิมติดกันหลายครั้ง (ตรวจคำนำหน้า/จำนวนหลักในเมนูตั้งค่า) — 409 `details { attempts }` */
  ORDER_NO_CONFLICT: 'ORDER_NO_CONFLICT',
  /** ลบออเดอร์ที่ออกจากรายการบริจาค (`source_donation_id` · `T-108`) — 409 `details { donationId, donationNo }` · ให้ยกเลิกออเดอร์แทน (รายการบริจาคกลับเป็นยืนยัน) */
  ORDER_LINKED_TO_DONATION: 'ORDER_LINKED_TO_DONATION',
  /** อ้างอิงรายการบริจาค (`sourceDonationId`) ให้ออเดอร์ที่อ้างอิง/ออกจากรายการบริจาคอยู่แล้ว (`T-117` · SV-ADR-079) — 409 `details { donationId, donationNo }` · เปลี่ยนไม่ได้ ต้องยกเลิกออเดอร์ */
  ORDER_DONATION_ALREADY_LINKED: 'ORDER_DONATION_ALREADY_LINKED',
  // ── OTP ออกจาก "เสร็จสิ้น" (`SV-CR-038` §6 · SV-ADR-220 · `T-352`) — `OrderStatusOtpProof` ──
  /** เปลี่ยนสถานะออเดอร์ `COMPLETED` โดยไม่แนบ OTP — 409 `details { completedIds }` (ใบในคำขอที่เป็นเสร็จสิ้น) · ไม่มีอะไรถูกเขียน · เว็บเปิดขั้น OTP */
  ORDER_COMPLETED_OTP_REQUIRED: 'ORDER_COMPLETED_OTP_REQUIRED',
  /** OTP ไม่ตรง — 422 `details { attemptsLeft }` (0 = รหัสนี้ถูกปิด ต้องขอใหม่) */
  ORDER_STATUS_OTP_INVALID: 'ORDER_STATUS_OTP_INVALID',
  /** รหัสใช้ไม่ได้แล้ว — 422 `details { reason }` `EXPIRED` หมดอายุ · `USED` ใช้แล้ว/ขอรหัสใหม่แทน · `LOCKED` ผิดครบ · `NOT_FOUND` ไม่พบ/ของผู้ใช้อื่น · `SCOPE_MISMATCH` คนละชุดออเดอร์/สถานะ */
  ORDER_STATUS_OTP_EXPIRED: 'ORDER_STATUS_OTP_EXPIRED',
  /** ขอ OTP ถี่เกิน (ชุดเดิม < `ORDER_STATUS_OTP_RESEND_SECONDS` · เกิน `ORDER_STATUS_OTP_HOURLY_MAX`/ชม.) — 429 `details { retryAfterSeconds }` */
  ORDER_STATUS_OTP_RATE_LIMITED: 'ORDER_STATUS_OTP_RATE_LIMITED',
  /** ขอ OTP ให้ชุดที่ไม่มีออเดอร์ต้อง OTP (ไม่มี `COMPLETED` ที่เปลี่ยนไปสถานะนั้นได้) — 422 · เปลี่ยนสถานะได้เลย */
  ORDER_STATUS_OTP_NOT_REQUIRED: 'ORDER_STATUS_OTP_NOT_REQUIRED',
  // ── รายชื่อขนส่ง (`T-096` · REQ-SET-049 · ตั้งค่า → ออเดอร์) ──
  /** ชื่อขนส่งซ้ำกับแถวที่ยังไม่ลบ (ไม่สนตัวพิมพ์) — 422 `details { field: 'name', name }` */
  SHIPPING_CARRIER_NAME_TAKEN: 'SHIPPING_CARRIER_NAME_TAKEN',
  /** ลบขนส่งที่ยังมีออเดอร์ (ที่ยังไม่ลบ) อ้างอยู่ — 409 `details { orderCount }` · ให้ปิดใช้งานแทน */
  SHIPPING_CARRIER_IN_USE: 'SHIPPING_CARRIER_IN_USE',
  // ── โปรแกรม → กองทุน → แคมเปญ (`SV-CR-006` · FT-18 · SV-ADR-086 · `T-125`) — ชื่อ/รหัสซ้ำ = 422 `details { field, name | code }` (ไม่สนตัวพิมพ์ · เฉพาะแถวที่ยังไม่ลบ) ──
  /** ชื่อโปรแกรมซ้ำ (ทั้งระบบ) */
  PROGRAM_NAME_TAKEN: 'PROGRAM_NAME_TAKEN',
  /** รหัสโปรแกรมซ้ำ */
  PROGRAM_CODE_TAKEN: 'PROGRAM_CODE_TAKEN',
  /** ลบโปรแกรมที่ยังมีกองทุน (ที่ยังไม่ลบ) — 409 `details { fundCount }` · ให้ปิดใช้งานแทน */
  PROGRAM_IN_USE: 'PROGRAM_IN_USE',
  /** ชื่อกองทุนซ้ำในโปรแกรมเดียวกัน (ต่างโปรแกรมซ้ำได้) */
  FUND_NAME_TAKEN: 'FUND_NAME_TAKEN',
  /** รหัสกองทุนซ้ำ (ทั้งระบบ) */
  FUND_CODE_TAKEN: 'FUND_CODE_TAKEN',
  /** ออกรหัสกองทุนอัตโนมัติ (`autoCode`) แล้วชนรหัสที่กรอกเองติดกัน 10 ครั้ง — 409 `details { attempts }` · เลขลำดับไม่ถูกใช้ (rollback) · `T-189` · SV-ADR-137 */
  FUND_CODE_CONFLICT: 'FUND_CODE_CONFLICT',
  /** ลบกองทุนที่ยังมีแคมเปญหรือรายการบริจาค (ที่ยังไม่ลบ) อ้าง — 409 `details { campaignCount, donationCount }` · ให้ปิดใช้งานแทน */
  FUND_IN_USE: 'FUND_IN_USE',
  /** `programId` ไม่มีอยู่หรือถูกลบ (ปิดใช้งานเลือกได้) — 422 `details { field: 'programId' }` */
  FUND_PROGRAM_NOT_FOUND: 'FUND_PROGRAM_NOT_FOUND',
  /** เปิดชั้นโปรแกรมอยู่แต่สร้างกองทุนโดยไม่เลือกโปรแกรม — 422 `details { field: 'programId' }` (`T-131` · SV-ADR-090 · แก้ไขล้างโปรแกรมได้) */
  FUND_PROGRAM_REQUIRED: 'FUND_PROGRAM_REQUIRED',
  /** ชั้นโปรแกรมปิดอยู่ในเมนูตั้งค่า (`fundraising.programEnabled = false`) — 403 ทุก endpoint ของเมนูโปรแกรม ยกเว้น `GET /programs/options` (`T-131` · SV-ADR-090) */
  PROGRAM_LAYER_DISABLED: 'PROGRAM_LAYER_DISABLED',
  /** ชื่อแคมเปญซ้ำในกองทุนเดียวกัน */
  CAMPAIGN_NAME_TAKEN: 'CAMPAIGN_NAME_TAKEN',
  /** รหัสแคมเปญซ้ำ (ทั้งระบบ) */
  CAMPAIGN_CODE_TAKEN: 'CAMPAIGN_CODE_TAKEN',
  /** ลบแคมเปญที่ยังมีรายการบริจาค (ที่ยังไม่ลบ) อ้าง — 409 `details { donationCount }` · ให้ปิดใช้งานแทน */
  CAMPAIGN_IN_USE: 'CAMPAIGN_IN_USE',
  /** `fundId` ไม่มีอยู่หรือถูกลบ (ปิดใช้งานเลือกได้) — 422 `details { field: 'fundId' }` */
  CAMPAIGN_FUND_NOT_FOUND: 'CAMPAIGN_FUND_NOT_FOUND',
  /** ย้ายแคมเปญไปกองทุนอื่นขณะมีรายการบริจาค (ที่ยังไม่ลบ) อ้าง — 409 `details { donationCount }` (กันรายการบริจาคขัดกับกองทุน) */
  CAMPAIGN_HAS_DONATIONS: 'CAMPAIGN_HAS_DONATIONS',
  /** วันสิ้นสุดก่อนวันเริ่ม — 422 `details { field: 'endDate', startDate, endDate }` */
  CAMPAIGN_DATE_RANGE_INVALID: 'CAMPAIGN_DATE_RANGE_INVALID',
  // ── รายการบริจาค (`SV-CR-005` ข้อ 3 · FT-17 · SV-ADR-053 · `T-084`) ──
  /** มูลค่าของที่ระลึกรวม (Σ qty × มูลค่าปัจจุบัน) เกินยอดบริจาค — 422 `details { amount, souvenirTotal }` (ข้อความทศนิยม 2 ตำแหน่ง) */
  DONATION_SOUVENIR_OVER_AMOUNT: 'DONATION_SOUVENIR_OVER_AMOUNT',
  /** สินค้าเดียวกันซ้ำหลายแถวในรายการบริจาคเดียว — 422 `details { field: 'items', souvenirId }` */
  DONATION_ITEM_DUPLICATE: 'DONATION_ITEM_DUPLICATE',
  /** ตั้งสถานะ `REJECTED` (ฟอร์ม/ปุ่มปฏิเสธ) โดยไม่มีเหตุผล — 422 `details { field: 'rejectReason' }` */
  DONATION_REJECT_REASON_REQUIRED: 'DONATION_REJECT_REASON_REQUIRED',
  /**
   * ปุ่มของรายการบริจาคจากสถานะที่ไม่ตรง `DONATION_ACTION_TRANSITIONS` (ยืนยัน/ปฏิเสธ ≠ PENDING · ออกออเดอร์ ≠ CONFIRMED/มีออเดอร์แล้ว · ยกเลิกออเดอร์ ≠ ORDERED ·
   * ยกเลิกการยืนยัน ≠ CONFIRMED/มีออเดอร์ active) · ฟอร์ม `PATCH` เปลี่ยนสถานะของ CONFIRMED (`T-119`) — 409 `details { from, to }`
   */
  DONATION_STATUS_INVALID: 'DONATION_STATUS_INVALID',
  /** แก้/ลบ/อัปโหลด-ลบสลิปของรายการที่ออกออเดอร์แล้ว (`ORDERED` · `T-108`) — 409 `details { status }` (ออเดอร์ที่ผูกดูจาก `DonationView.orders` · `T-113`) · ยกเลิกออเดอร์ก่อน */
  DONATION_NOT_EDITABLE: 'DONATION_NOT_EDITABLE',
  /**
   * ช่องการเงินของรายการที่ยืนยันรับชำระแล้ว (`DONATION_PAYMENT_LOCKED_STATUSES` · `T-119` · SV-ADR-081) — 409 `details { status, fields }` (`DonationPaymentLockedDetails`):
   * `PATCH` ที่เปลี่ยนยอด/วันที่โอน/ผู้บริจาค/หมายเหตุสลิปจริง · เพิ่ม/ลบไฟล์หลักฐาน (`fields: ['slipFiles']`) · ลบรายการ (`fields: []`) · ให้ "ยกเลิกการยืนยัน" ก่อน (donations FULL)
   */
  DONATION_PAYMENT_LOCKED: 'DONATION_PAYMENT_LOCKED',
  /**
   * ไฟล์หลักฐานการโอนใช้ไม่ได้ — 422 `details { field: 'file', reason, accepted?, maxMb?, max? }` · `reason`: `REQUIRED` ไม่แนบ · `TOO_LARGE` เกิน `s3.maxUploadSizeMb` (`maxMb`) ·
   * `NOT_IMAGE` ไม่ใช่รูปและไม่ใช่ PDF (`accepted`) · `FORMAT` รูปชนิดอื่น · `DIMENSIONS` · `CORRUPT` · `TOO_MANY` ครบ `PAYMENT_SLIP_FILES_MAX` แล้ว (`max`) (`T-112`)
   */
  DONATION_SLIP_INVALID: 'DONATION_SLIP_INVALID',
  /**
   * กองทุนที่ผูก**ใหม่**กับรายการบริจาคเลือกไม่ได้ (`T-126` · SV-ADR-088) — 422 `details { field: 'fundId', fundId, reason }` ·
   * `reason` (`DonationFundraisingUnavailableReason`): `NOT_FOUND` · `DELETED` · `INACTIVE` · `PROGRAM_INACTIVE` (โปรแกรมของกองทุนปิด/ถูกลบ) ·
   * รวมกรณีเลือกแคมเปญใหม่ในกองทุนที่ปิดอยู่ · ค่าเดิมของรายการไม่ตรวจ (บันทึกซ้ำได้)
   */
  DONATION_FUND_UNAVAILABLE: 'DONATION_FUND_UNAVAILABLE',
  /** แคมเปญที่ผูก**ใหม่**เลือกไม่ได้ — 422 `details { field: 'campaignId', campaignId, reason }` · `reason`: `NOT_FOUND` · `DELETED` · `INACTIVE` */
  DONATION_CAMPAIGN_UNAVAILABLE: 'DONATION_CAMPAIGN_UNAVAILABLE',
  /**
   * แคมเปญไม่ใช่ของกองทุนที่เลือก (ค่าหลังรวมค่าเดิม) หรือมีแคมเปญแต่ไม่มีกองทุน — 422 `details { field: 'campaignId', campaignId, fundId, campaignFundId }`
   * (`fundId` = กองทุนที่เลือก `null` ได้ · `campaignFundId` = กองทุนจริงของแคมเปญ `null` = ยังไม่ได้อ่าน) · ตรวจเสมอเมื่อกองทุนหรือแคมเปญเปลี่ยน
   */
  DONATION_CAMPAIGN_FUND_MISMATCH: 'DONATION_CAMPAIGN_FUND_MISMATCH',
  /**
   * ของที่ระลึกไม่อยู่ในเงื่อนไขของแคมเปญ ณ วันที่บริจาค (`SV-CR-008` · `T-132` · SV-ADR-091 · แคมเปญเท่านั้น `T-190`) หรือแคมเปญตั้ง "ไม่แจกของ" —
   * 422 `details { souvenirId, code, name, mode }` (`mode` = `SouvenirEligibilityMode` `RULES`/`NONE`) ·
   * แถวเดิมจำนวนไม่เพิ่มในบริบทเดิมเก็บได้ · เปลี่ยนแคมเปญ/วันที่ = ตรวจของเดิมใหม่ทั้งชุด
   */
  DONATION_SOUVENIR_NOT_ELIGIBLE: 'DONATION_SOUVENIR_NOT_ELIGIBLE',
  // ── จัดสรรสต็อกให้แคมเปญ (`SV-CR-008` ข้อ 2 · `T-133` · SV-ADR-092) ──
  /**
   * ตัดสต็อก (ยืนยันออเดอร์) เกินโควตาของแคมเปญ/สต็อกส่วนกลางที่ยังไม่จัดสรร — 422 `details { souvenirId, code, name, requested, available, onHand, campaignId, policy }` ·
   * `ALLOCATED` ใช้ได้ ≤ remaining · `SHARED` ≤ remaining + free · ไม่มีแคมเปญ ≤ free (rollback ทั้งคำขอ · สต็อกจริงไม่พอ = `STOCK_INSUFFICIENT` มาก่อน)
   */
  STOCK_ALLOCATION_INSUFFICIENT: 'STOCK_ALLOCATION_INSUFFICIENT',
  /** เพิ่มโควตาแคมเปญเกินสต็อกที่ยังไม่จัดสรร (free) — 422 `details { souvenirId, requested, free }` */
  CAMPAIGN_ALLOCATION_EXCEEDS_FREE: 'CAMPAIGN_ALLOCATION_EXCEEDS_FREE',
  /** ลดโควตาแคมเปญต่ำกว่าที่ใช้ไปแล้ว (หรือติดลบ) — 422 `details { souvenirId, allocated, used, requested }` */
  CAMPAIGN_ALLOCATION_BELOW_USED: 'CAMPAIGN_ALLOCATION_BELOW_USED',
  /** คืนบางส่วนเกินส่วนที่ไม่ใช้ (`release { qty }` · SV-ADR-097) — 422 `details { souvenirId, remaining, requested, allocated, used }` */
  CAMPAIGN_ALLOCATION_RELEASE_EXCEEDS: 'CAMPAIGN_ALLOCATION_RELEASE_EXCEEDS',
  /** ลบแคมเปญที่ยังกันของไว้ (remaining > 0) — 409 `details { remaining }` · คืนส่วนที่ไม่ใช้ก่อน */
  CAMPAIGN_HAS_ALLOCATIONS: 'CAMPAIGN_HAS_ALLOCATIONS',
  /** บันทึกลำดับบน LINE OA ขณะชุดปักหมุดถูกแก้จากที่อื่น หรือมีแคมเปญที่ไม่พบ/ถูกลบ (`SV-CR-029` · SV-ADR-170) — 409 · โหลดหน้าใหม่แล้วจัดอีกครั้ง */
  CAMPAIGN_DISPLAY_ORDER_CHANGED: 'CAMPAIGN_DISPLAY_ORDER_CHANGED',
  // ── ช่องทางติดต่อ (`SV-CR-009` ข้อ 3 · FT-20 · SV-ADR-094 · `T-136`) — ค่าผิดกฎตามประเภทใช้ `VALIDATION_FAILED { field, reason }` · ไอคอนใช้ `FILE_*` / `IMAGE_DIMENSIONS_INVALID` ──
  /** ไม่พบช่องทางติดต่อ (ไม่มี/ถูกลบ/id ไม่ใช่ตัวเลข) — 404 `details { id }` */
  CONTACT_CHANNEL_NOT_FOUND: 'CONTACT_CHANNEL_NOT_FOUND',
  /** เพิ่มเมื่อมีช่องทาง (ที่ยังไม่ลบ) ครบ `CONTACT_CHANNELS_MAX` แล้ว — 422 `details { max }` (นับใต้ล็อก) */
  CONTACT_CHANNELS_LIMIT: 'CONTACT_CHANNELS_LIMIT',
  /** ลำดับที่ส่งมาไม่ใช่ชุด id ครบของแถวที่ยังไม่ลบ (ขาด · เกิน · ซ้ำ · ถูกลบ) — 422 `details { field: 'ids', reason }` (`ContactChannelOrderProblem`) · กันลากวางชนกัน */
  CONTACT_CHANNEL_ORDER_INVALID: 'CONTACT_CHANNEL_ORDER_INVALID',
  // ── กลุ่มผู้บริจาค (`SV-CR-016` §4 · FT-21 · SV-ADR-121/122 · `T-173`) — ไอคอนใช้ `FILE_*` / `IMAGE_DIMENSIONS_INVALID` แบบช่องทางติดต่อ ──
  /** ไม่พบกลุ่มผู้บริจาค (ไม่มี/ถูกลบ/id ไม่ใช่ตัวเลข) — 404 `details { id }` */
  DONOR_GROUP_NOT_FOUND: 'DONOR_GROUP_NOT_FOUND',
  /** ชื่อกลุ่มซ้ำกับกลุ่มที่ยังไม่ลบ (ไม่สนตัวพิมพ์) — 422 `details { field: 'name', name }` */
  DONOR_GROUP_NAME_TAKEN: 'DONOR_GROUP_NAME_TAKEN',
  /** `groupId` ของผู้บริจาค (ฟอร์มเมนูผู้บริจาค · สร้างจาก Chat) ไม่มีอยู่หรือถูกลบ — 422 `details { field: 'groupId', groupId }` (ตรวจใต้ล็อกตอนบันทึก) */
  DONOR_GROUP_UNAVAILABLE: 'DONOR_GROUP_UNAVAILABLE',
  // ── รายงาน (`SV-CR-009` ข้อ 2 · FT-19 · SV-ADR-095/096 · `T-138`) ──
  /** ส่งออกรายงานเกิน `REPORT_EXPORT_MAX_ROWS` แถว — 422 `details { limit, total }` (นับก่อนดึงแถว · ให้กรองแคบลง) */
  REPORT_TOO_MANY_ROWS: 'REPORT_TOO_MANY_ROWS',
  /** ออกเลขที่รายการบริจาคไม่สำเร็จ — เลขที่ประกอบได้ชนกับเลขเดิมติดกันหลายครั้ง (ตรวจคำนำหน้า/จำนวนหลักในเมนูตั้งค่า) — 409 `details { attempts }` */
  DONATION_NO_CONFLICT: 'DONATION_NO_CONFLICT',
  // ── หน้า LINE OA ผู้บริจาค 4 เมนู (`SV-CR-012` · SV-ADR-103/106) ──
  /** แจ้งบริจาคพร้อมของที่ระลึกแต่ในบัญชียังไม่มีที่อยู่จัดส่ง — 422 `details { field: 'address' }` (ไปเพิ่มที่อยู่ในหน้าแก้ไขข้อมูลก่อน) */
  DONATION_RECIPIENT_ADDRESS_REQUIRED: 'DONATION_RECIPIENT_ADDRESS_REQUIRED',
  /** แจ้งบริจาคจาก LINE OA: ของที่เลือกพร้อมส่งไม่พอในบริบทนั้น (คงเหลือ/โควตาแคมเปญ) — 422 `details { souvenirId, name, requested, available }` (CMS ไม่ใช้กฎนี้) */
  DONATION_SOUVENIR_OUT_OF_STOCK: 'DONATION_SOUVENIR_OUT_OF_STOCK',
  /**
   * บันทึกแล้วยอดจองของที่ระลึกเกินที่จองได้ (`T-319` · SV-ADR-207 · ตามจุดเริ่มนับใน ตั้งค่า → ยอดจองของที่ระลึก) — CMS: รายการบริจาค/ออเดอร์ที่**เพิ่ม**ยอดจอง ·
   * 422 `details { souvenirId, name, requested, available, point }` (`requested` = ยอดจองที่เพิ่มขึ้น · `available` = จองได้ก่อนบันทึก ≥ 0) · ไม่เพิ่มยอดจอง = ไม่ตรวจ
   */
  SOUVENIR_RESERVATION_EXCEEDED: 'SOUVENIR_RESERVATION_EXCEEDED',
  /** ให้/แก้คะแนนออเดอร์ที่ไม่อยู่ในสถานะ "รับสินค้าแล้ว" (ยังไม่รับ · หรือ `COMPLETED` = คะแนนถูกล็อก · SV-ADR-149) — 409 `details { status }` */
  ORDER_RATING_NOT_ALLOWED: 'ORDER_RATING_NOT_ALLOWED',
  // ── ลิงก์แชร์รายการให้ผู้บริจาค (`SV-CR-016` §7 · SV-ADR-125 · `T-177`) — เปิดลิงก์ไม่พบ/ไม่ใช่เจ้าของ = `NOT_FOUND` เดียวกัน ──
  /** ผู้บริจาคของรายการยังไม่ผูกบัญชี LINE (หรือถูกลบ) — สร้างลิงก์ไม่ได้ 422 `details { donorId }` */
  SHARE_LINK_DONOR_NOT_LINKED: 'SHARE_LINK_DONOR_NOT_LINKED',
  /** ยังไม่ตั้ง LIFF ID ของ LINE channel หลัก (ตั้งค่า → LINE) — สร้างลิงก์ไม่ได้ 422 `details { field: 'line.main.liffId' }` */
  SHARE_LINK_LIFF_NOT_CONFIGURED: 'SHARE_LINK_LIFF_NOT_CONFIGURED',
  /** หน้า LINE OA เปิดลิงก์แชร์ไม่ได้ — ไม่มี code นี้ · รูปแบบผิด · ไม่ใช่เจ้าของปัจจุบัน · รายการถูกลบ = 404 ข้อความเดียวกัน (ไม่บอกว่ามีอยู่) */
  SHARE_LINK_NOT_FOUND: 'SHARE_LINK_NOT_FOUND',
  /** สุ่ม code ชนกันเกิน 5 ครั้งติด (แทบเป็นไปไม่ได้) — 409 ลองใหม่ได้ */
  SHARE_LINK_CODE_CONFLICT: 'SHARE_LINK_CODE_CONFLICT',
  /** เอกสารนโยบาย/ข้อกำหนด (`SV-CR-024` §2 · `T-219`) — ไม่มีเวอร์ชันนี้ในชนิดนี้ / ชนิดไม่รู้จัก = 404 `details { id }` */
  LEGAL_DOCUMENT_NOT_FOUND: 'LEGAL_DOCUMENT_NOT_FOUND',
  /** เลขเวอร์ชันซ้ำกับเวอร์ชันอื่นของเอกสารชนิดเดียวกัน (ไม่สนตัวพิมพ์) — 409 `details { field: 'version', value }` */
  LEGAL_DOCUMENT_VERSION_TAKEN: 'LEGAL_DOCUMENT_VERSION_TAKEN',
  /** มีคนแก้เวอร์ชันนี้คั่นกลาง (`expectedUpdatedAt` ไม่ตรง) — 409 · หน้าเว็บโหลดค่าล่าสุดให้ตรวจก่อนบันทึกใหม่ */
  LEGAL_DOCUMENT_STALE: 'LEGAL_DOCUMENT_STALE',
  /** แก้เวอร์ชันที่เผยแพร่อยู่ต้องมีสิทธิ์ FULL (หน้าสาธารณะเปลี่ยนทันที · SV-ADR-160) — 403 */
  LEGAL_DOCUMENT_PUBLISHED_LOCKED: 'LEGAL_DOCUMENT_PUBLISHED_LOCKED',
  /** รูปของเนื้อหา (`SV-CR-025` §1 · SV-ADR-161) — ไฟล์ไม่ใช่รูปที่รับ (JPG/PNG/WebP/GIF) · อ่านไม่ได้ · ใหญ่เกิน `s3.maxUploadSizeMb` — 422 `details { reason }` */
  CONTENT_IMAGE_INVALID: 'CONTENT_IMAGE_INVALID',
  /** id รูปที่อ้างไม่ใช่รูป staged ของผู้บันทึกหรือรูปของรายการนี้ (หรือถูกลบไปแล้ว) — 422 ตอนบันทึก `details { imageId }` · ดึงไฟล์ไม่พบ = 404 */
  CONTENT_IMAGE_NOT_FOUND: 'CONTENT_IMAGE_NOT_FOUND',
  /** รูปเกินเพดาน (ต่อเวอร์ชัน · ต่อ cell · staged ค้างต่อคน) — 422 `details { max }` */
  CONTENT_IMAGES_LIMIT: 'CONTENT_IMAGES_LIMIT',
  /** ข่าวสาร (`SV-CR-025` §3 · SV-ADR-163) — ไม่พบ/ถูกลบ — 404 `details { id }` */
  NEWS_NOT_FOUND: 'NEWS_NOT_FOUND',
  /** มีคนแก้ข่าวนี้คั่นกลาง (`expectedUpdatedAt` ไม่ตรง) — 409 · ฟอร์มโหลดค่าล่าสุดได้ */
  NEWS_STALE: 'NEWS_STALE',
  /** แก้ข่าวที่เผยแพร่อยู่ต้องมีสิทธิ์ FULL (หน้า public เปลี่ยนทันที) — 403 */
  NEWS_PUBLISHED_LOCKED: 'NEWS_PUBLISHED_LOCKED',
  /** เผยแพร่ข่าวที่ยังไม่มีเนื้อหา (0 cell) — 422 */
  NEWS_CONTENT_REQUIRED: 'NEWS_CONTENT_REQUIRED',
  // ── นำเข้ารายการบริจาคจาก .xlsx (`SV-CR-035` §3 · SV-ADR-178) ──
  /** ไฟล์นำเข้าอ่านไม่ได้/ผิดรูปแบบ (ไม่ใช่ .xlsx · ไม่มีหัวตารางที่ต้องมี · ไม่มีแถว · เกินเพดาน) — 422 `details { issues: DonationImportIssue[] }` */
  DONATION_IMPORT_INVALID: 'DONATION_IMPORT_INVALID',
  /** ยืนยันนำเข้าด้วยไฟล์ที่ไม่ใช่ไฟล์ที่ตรวจไว้ (`sha256` ไม่ตรง) หรือข้อมูลมีแถวผิด — 409 `details { expected, actual }` · ตรวจไฟล์ใหม่ก่อน */
  DONATION_IMPORT_FILE_MISMATCH: 'DONATION_IMPORT_FILE_MISMATCH',
  // ── ข้อมูลพัสดุ (`SV-CR-036` · SV-ADR-211…213 · `T-336` นำเข้า · `T-337` ผูก/ลบ) ──
  /** ชุดนำเข้าไม่พบ/ถูกลบ — 404 `details { id }` */
  PARCEL_IMPORT_NOT_FOUND: 'PARCEL_IMPORT_NOT_FOUND',
  /** พัสดุไม่พบ/ถูกลบ — 404 `details { id }` */
  PARCEL_NOT_FOUND: 'PARCEL_NOT_FOUND',
  /** ไฟล์นำเข้าใช้ไม่ได้ทั้งไฟล์ — 422 `details: ParcelImportFileInvalidDetails` (`reason` · `missingColumns` · `detectedFormat` · `maxBytes` · `maxRows`) */
  PARCEL_IMPORT_FILE_INVALID: 'PARCEL_IMPORT_FILE_INVALID',
  /** ยืนยันด้วยไฟล์ที่ไม่ใช่ไฟล์ที่ตรวจไว้ (`sha256` ไม่ตรง) — 409 `details { expected, actual }` · ตรวจไฟล์ใหม่ */
  PARCEL_IMPORT_FILE_MISMATCH: 'PARCEL_IMPORT_FILE_MISMATCH',
  /** จำนวนที่นำเข้าได้ตอนยืนยันไม่เท่าที่ review (มีคนนำเข้าเลขเดียวกันคั่นกลาง · ชน UNIQUE) — 409 `details { importable }` · เว็บแสดง review ใหม่ */
  PARCEL_IMPORT_PREVIEW_STALE: 'PARCEL_IMPORT_PREVIEW_STALE',
  /** ไม่มีแถวที่นำเข้าได้ (ซ้ำ/ไม่ครบทั้งหมด) — 422 */
  PARCEL_IMPORT_EMPTY: 'PARCEL_IMPORT_EMPTY',
  /** ลบชุดนำเข้าที่ยังมีพัสดุ (ที่ยังไม่ลบ) — 409 `details { parcelCount }` · ลบพัสดุก่อน */
  PARCEL_IMPORT_NOT_EMPTY: 'PARCEL_IMPORT_NOT_EMPTY',
  /** ผูกพัสดุที่ผูกออเดอร์อยู่แล้ว — 409 `details { orderId, orderNo }` */
  PARCEL_ALREADY_LINKED: 'PARCEL_ALREADY_LINKED',
  /** เลิกผูกพัสดุที่ไม่ได้ผูก — 409 */
  PARCEL_NOT_LINKED: 'PARCEL_NOT_LINKED',
  /** ออเดอร์ผูกพัสดุไม่ได้ (ลบแล้ว · ไม่ใช่จัดส่ง · สถานะนอก `PARCEL_LINKABLE_ORDER_STATUSES`) — 409 `details { status, deliveryMethod }` */
  PARCEL_ORDER_NOT_LINKABLE: 'PARCEL_ORDER_NOT_LINKABLE',
  /** ออเดอร์มีพัสดุอื่นผูกอยู่แล้ว + ไม่ได้ส่ง `confirmAdditional: true` — 409 `details { trackingNos }` · ยืนยันแล้วส่งซ้ำ */
  PARCEL_ORDER_HAS_PARCEL: 'PARCEL_ORDER_HAS_PARCEL',
  /** แก้/เพิ่มพัสดุด้วยเลขที่พัสดุอื่น (ยังไม่ลบ) ใช้อยู่ — 409 `details { field: 'trackingNo', trackingNo, existing: ParcelTrackingOwner | null }` (`SV-CR-038` §3 · `T-349`) */
  PARCEL_TRACKING_NO_TAKEN: 'PARCEL_TRACKING_NO_TAKEN',
  // ── ธีมสีหน้า LINE OA (`T-279` · SV-ADR-189) — ไม่พบธีม = `NOT_FOUND` · ยังไม่รัน `0070` = `SETTING_NOT_INSTALLED` ──
  /** ชื่อธีมซ้ำกับธีมอื่น (ไม่สนตัวพิมพ์) — 422 `details { field: 'name', name }` */
  LIFF_COLOR_THEME_NAME_TAKEN: 'LIFF_COLOR_THEME_NAME_TAKEN',
  /** ลบธีมที่หน้า LINE OA ใช้อยู่ — 409 `details { id }` (เลือกใช้ธีมอื่นก่อน) */
  LIFF_COLOR_THEME_IN_USE: 'LIFF_COLOR_THEME_IN_USE',
  /** แก้/ลบธีมเริ่มต้นของระบบ — 409 (ทำสำเนาแล้วแก้สำเนาแทน) */
  LIFF_COLOR_THEME_LOCKED: 'LIFF_COLOR_THEME_LOCKED',
  /** จำนวนธีมเต็ม `LIFF_COLOR_THEMES_MAX` — 422 `details { max }` */
  LIFF_COLOR_THEMES_LIMIT: 'LIFF_COLOR_THEMES_LIMIT',
  // ── Dashboard ช่วงเวลาที่มีการส่งรายการบริจาค (`T-283` · SV-ADR-192) ──
  /** คำสั่ง SQL เกิน `DASHBOARD_ACTIVITY_TIMEOUT_SECONDS` (ข้อมูลในช่วงมาก/ยังไม่รัน index `0071`) — 503 `details { seconds }` · เลือกช่วงสั้นลงแล้วลองใหม่ */
  DASHBOARD_ACTIVITY_TIMEOUT: 'DASHBOARD_ACTIVITY_TIMEOUT',
  // ── โหมดไล่ดูทีละรายการ (`T-301` `T-302` · SV-ADR-198) ──
  /** คำสั่งหาตำแหน่ง/ก่อน-ถัดไปเกิน `LIST_NAV_TIMEOUT_SECONDS` (ข้อมูลตามตัวกรองมาก) — 503 `details { seconds }` · ลองใหม่/กรองให้แคบลง */
  LIST_NAV_TIMEOUT: 'LIST_NAV_TIMEOUT',
  // ── Dashboard ความเร็วในการตอบสนองผู้บริจาค (`T-303` · SV-ADR-199) ──
  /** คำสั่ง SQL เกิน `DASHBOARD_SERVICE_TIMES_TIMEOUT_SECONDS` (ข้อมูลในช่วงมาก) — 503 `details { seconds }` · เลือกช่วงสั้นลงแล้วลองใหม่ */
  DASHBOARD_SERVICE_TIMES_TIMEOUT: 'DASHBOARD_SERVICE_TIMES_TIMEOUT',
  /** ใช้กับ validation error ทั่วไปที่ไม่มี code เฉพาะ */
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** i18n key ของแต่ละ error code — frontend แปลผ่าน key นี้ (TEC-03 §3.2) */
export function errorMessageKey(code: ErrorCode): string {
  return `error.${code}`;
}
