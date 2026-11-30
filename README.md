# CRC Marketing Dashboard

แดชบอร์ดการตลาดของ CRC เจริญไชย สตีล · Next.js 16 + Ant Design 6 + Cloudflare Workers (OpenNext) + Cloudflare D1 + เข้าสู่ระบบด้วย Google

## หน้าที่มี
| หน้า | ทำอะไร |
|---|---|
| ภาพรวม | ค่าโฆษณา → เพื่อน LINE → คำขอราคา → ซื้อ · เทียบช่องทาง |
| Google Ads / Facebook Ads / Facebook Page | ข้อมูลจากไฟล์ CSV ที่นำเข้า แยกตามเดือน |
| LINE OA | กรอกตัวเลขรายเดือน (เพื่อน / เพื่อนใหม่แยกช่องทาง / บล็อก) + บันทึกผล Broadcast |
| คิวงานวันนี้ | งานที่ต้องตามวันนี้: คำขอราคายังไม่ตอบ / เงียบ, รอบส่งใกล้ถึง / เลยกำหนด, ลูกค้าถึงรอบ, โปรเจกต์เงียบ |
| โปรเจกต์ | Kanban ลากวาง (1 การ์ด = 1 โปรเจกต์) + ตารางรอบส่ง · กด "ส่งแล้ว" นับเป็นยอดซื้อลูกค้า |
| คู่มือการใช้งาน | วิธีใช้ทุกหน้า งานประจำวัน / รายเดือน |
| ลูกค้า | รายชื่อ + สถานะคำนวณจากประวัติซื้อ (ใหม่ / ประจำ / ถึงรอบ / เสี่ยงหาย / หาย / ขอราคายังไม่ซื้อ) |
| คำขอราคา (Lead) | ทุกครั้งที่ลูกค้าถามราคา · ปิดการขายแล้วยอดซื้อของลูกค้าอัปเดตเอง |
| การตลาดซ้ำ | คัดรายชื่อตามกลุ่ม → ดาวน์โหลด CSV ไปส่งใน CHOCO CRM / LINE OA → บันทึกว่าส่งแล้ว |
| นำเข้าข้อมูล | CSV โฆษณา (ตรวจประเภทไฟล์อัตโนมัติ) + รายชื่อลูกค้า |
| ผู้ใช้งาน | Admin เพิ่มอีเมล Google และกำหนดสิทธิ์ |

LINE OA: webhook ของ LINE OA ใช้กับ CHOCO CRM อยู่ ระบบนี้จึงไม่เชื่อม LINE API — ส่งข้อความจาก CHOCO / LINE OA Manager แล้วบันทึกผลที่นี่

## ติดตั้งบน Cloudflare (ครั้งแรก)
1. **Google Cloud** → APIs & Services → Credentials → Create credentials → OAuth client ID (Web application)
   - ใช้ project เดียวกับ NAYOO ได้ · ใส่ Authorized redirect URI หลัง deploy ครั้งแรก (ข้อ 4)
2. **Cloudflare** → Workers & Pages → Create → Import a repository → `Prapelle/CRC`
   - Production branch: `dashboard-v2` (หรือ `main` หลังรวมแล้ว)
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
   - ชื่อ Worker ต้องเป็น `crc-marketing-dashboard` (ตรงกับ `wrangler.jsonc`)
3. Worker → Settings → Variables and Secrets (ชนิด Secret):

   | ชื่อ | ค่า |
   |---|---|
   | `AUTH_SECRET` | ข้อความสุ่มยาว ≥ 32 ตัวอักษร |
   | `AUTH_GOOGLE_ID` | Client ID จากข้อ 1 |
   | `AUTH_GOOGLE_SECRET` | Client secret จากข้อ 1 |
   | `INITIAL_ADMIN_EMAIL` | อีเมล Google ของ Admin คนแรก |
4. นำ URL ของ Worker ไปใส่ใน Google Cloud เป็น `https://<URL>/api/auth/callback/google` แล้ว Deploy ใหม่หนึ่งครั้ง
5. เปิดเว็บ → เข้าสู่ระบบด้วยอีเมล Admin → เมนู ผู้ใช้งาน เพิ่มพนักงาน

## เชื่อมกับ NAYOO Dashboard — "Post จาก Fact digital" (30/11/2026)
การ์ดใน NAYOO ที่ติดแท็ก **CRC** เมื่อลงช่อง **PUBLISHED** และมี Facebook Post ID → NAYOO ส่ง Post ID · ชื่องาน · วันที่ลง · รหัสการ์ด มาที่ `POST /api/integrations/nayoo-posts`
แสดงในหน้า **Facebook Page → ตาราง "Post จาก Fact digital"** (จับคู่สถิติจากไฟล์ Facebook Page ที่นำเข้าด้วย Post ID)

**CRC เก็บข้อมูลเอง:** NAYOO ส่งเฉพาะเพิ่ม / อัปเดต (แก้ชื่อ · Post ID · วันที่) ไม่สั่งลบ — ลบการ์ด / เข้าคลัง / ย้ายช่องที่ NAYOO ข้อมูลที่นี่ยังอยู่ · ลบได้ที่ปุ่ม **ลบ** ในตาราง (Admin เท่านั้น · บันทึก audit_log `nayoo_post_delete`) · ตรวจสถานะการเชื่อม: เปิด `GET /api/integrations/nayoo-posts` (บอกแค่ตั้งรหัสแล้วหรือยัง + จำนวนโพสต์)

ตั้งค่าครั้งเดียว (ห้ามใส่รหัสในโค้ด — repo นี้เป็น public):
| Worker | ชื่อ | ชนิด | ค่า |
|---|---|---|---|
| `crc-marketing-dashboard` | `NAYOO_SYNC_SECRET` | Secret | ข้อความสุ่มยาว ≥ 32 ตัว |
| `buriram-nayoo-dashboard` | `CRC_SYNC_SECRET` | Secret | ค่าเดียวกับบรรทัดบน |
| `buriram-nayoo-dashboard` | `CRC_SYNC_URL` | Text | URL ของเว็บนี้ เช่น `https://crc-marketing-dashboard.xxx.workers.dev` |

ความปลอดภัย: ทุกคำขอต้องมีลายเซ็น HMAC-SHA256 ของ `timestamp.body` และเวลาไม่ห่างเกิน 5 นาที · ไม่ผ่าน = 401 · ยังไม่ตั้งรหัส = 503 · ทุกครั้งที่รับบันทึกใน audit_log (`nayoo_posts_sync`)

ฐานข้อมูล D1 `crc-db` ผูกไว้ใน `wrangler.jsonc` แล้ว · ตารางสร้างให้อัตโนมัติตอนเปิดเว็บครั้งแรก

## พัฒนาในเครื่อง
```
npm ci
npm test                      # เทสต์ตรรกะ + การนำเข้า บน SQLite จำลอง
DEV_AUTH_EMAIL=me@x.co npm run dev   # ข้ามการล็อกอิน Google (เฉพาะ next dev)
```
