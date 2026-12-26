# BEE BIO-DATA 2.0 — Architecture

## Stack

- **Client**: Expo SDK 58 / React Native / TypeScript / Expo Router / NativeWind (รัน iOS, Android, Web PWA)
- **Server**: Express + tRPC 11 (`server/`), API อยู่ที่พอร์ต 3000
- **Database**: Manus managed MySQL (Drizzle ORM, `drizzle/schema.ts`)
- **Storage**: Manus object storage — ภาพตัวอย่างอยู่ใต้ `public/samples/<projectId>/...` (อ่านได้โดยสมาชิกทุกคนของโครงการ)
- **Auth**: Manus OAuth (starter `startOAuthLogin`) — web ใช้ cookie, native ใช้ Bearer token
- **Maps**: native ใช้ `react-native-maps`; web ใช้ Google Maps JS API ผ่าน `/v1/maps/proxy` ด้วย browser key ที่ server ส่งให้ผ่าน `map.config`

## โครงสร้างไดเรกทอรี

```
app/
  _layout.tsx           AuthGate + providers (Auth, Records, Network)
  login.tsx             หน้าเข้าสู่ระบบ
  (tabs)/
    _layout.tsx         แท็บ: หน้าหลัก, สำรวจ, บันทึก(ตรงกลาง), แผนที่, อื่นๆ
    index.tsx           Dashboard
    records.tsx         คลังภาพ + sync
    map.tsx             แผนที่จุดสำรวจ
    more.tsx            โปรไฟล์, โครงการ, VSS, QC, ส่งออก, ออกจากระบบ
  record.tsx            ฟอร์มบันทึกตัวอย่าง (modal)
  record/[id].tsx       รายละเอียดรายการ
  projects.tsx          เลือก/สร้าง/เข้าร่วมโครงการ
  vss.tsx               Visual Similarity Search
  review.tsx            QC review (นักวิจัย)
components/
  map-view.tsx / map-view.web.tsx   แผนที่ (native / web)
  ui/*                  StatTile, StatusBadge, SectionCard, Chip ฯลฯ
lib/
  records-store.ts      AsyncStorage: รายการบันทึก + selected project (offline-first)
  records-context.tsx   React context ของรายการ
  image.ts              ย่อภาพ/อ่านเป็น base64 (native + web)
  hash.ts               dHash 64-bit ด้วย ImageManipulator + jpeg-js
  csv.ts                ส่งออก CSV
  projects-context.tsx  โครงการที่เลือก
server/
  db.ts                 queries
  routers.ts            tRPC routers: profile, project, sample, review, vss, map
  storage.ts            storagePut
shared/
  domain.ts             รายการตัวเลือกโดเมน (ชนิดพืช, ผึ้ง, พฤติกรรม ฯลฯ) และ types ใช้ร่วม
```

## ข้อมูลออฟไลน์ (Offline-first)

รายการบันทึกถูกเก็บใน AsyncStorage เป็นแหล่งข้อมูลหลักของอุปกรณ์ (`status: local | pending | approved | rejected`). การบันทึกทำงานได้ไม่มีอินเทอร์เน็ต; "ส่งข้อมูล" (sync) จะย่อภาพ → base64 → `sample.sync` → ได้ `serverId`, `photoUrl`, สถานะจากเซิร์ฟเวอร์. สถานะ QC อัปเดตกลับมาที่เครื่องเมื่อผู้ตรวจอนุมัติ

## ตารางฐานข้อมูล

`profiles`, `projects`, `project_members`, `samples` (unique `projectId + localId` สำหรับ upsert), `audit_logs`

## Design

สามแนวทางที่เป็นไปได้ (สุ่มจากหางการกระจาย): "Lab Field Journal" 0.07, "Neon Apiary" 0.04, "Museum Herbarium" 0.03 → **เลือก: Lab Field Journal**

- **Design Movement**: สมุดภาคสนามของนักธรรมชาติวิทยา ผสมป้ายห้องปฏิบัติการสมัยใหม่
- **Core Principles**: ตัวเลขเด่นอ่านง่ายกลางแดด, สีสถานะชัดเจน, ใช้มือเดียว, ข้อมูลไม่หายแม้ไม่มีเน็ต
- **Color Philosophy**: ทองน้ำผึ้ง (#F5B700) คือพลังและธรรมชาติ, น้ำเงินเข้ม (#14213D) คือความน่าเชื่อถือทางวิทยาศาสตร์, เขียวมิ้นต์คือพืชอาหาร, ม่วงลาเวนเดอร์สื่อถึง "คำแนะนำ/อื่น ๆ"; พื้นหลังครีมสีนมให้อ่านสบาย
- **Layout Paradigm**: การ์ดซ้อนแบบสมุดบันทึกแนวตั้ง มีแถบสีด้านซ้ายเหมือนสันสมุด; ตัวเลขสถิติแบบบล็อกป้าย
- **Signature Elements**: รูปหกเหลี่ยมรังผึ้ง (hex) ใช้เป็นกรอบไอคอน, ป้ายสถานะแบบสติกเกอร์, เส้นประแบบกริดบันทึก
- **Interaction Philosophy**: ปุ่มใหญ่ กดแล้วมีการตอบสนองแบบ haptic, บันทึกแล้วเห็นทันทีในคลังภาพ
- **Animation**: fade/slide สั้น 150–200ms ด้วย Reanimated เมื่อการ์ดเข้าจอ; ตัวเลขสถิติไม่กระพริบ
- **Typography System**: ฟอนต์ระบบ (Thai native: อ่านสบายบน Android/iOS), หัวข้อ 24–28 bold, ตัวเลขสถิติ 28–32 bold, เนื้อหา 14–15 regular, ป้าย 11–12 medium
- **Brand Essence**: สมุดภาคสนามดิจิทัลของทีมผึ้งไทย ที่ทำงานได้กลางป่าที่ไม่มีสัญญาณ — แม่นยำ, เป็นมิตร, ภาคสนาม
- **Brand Voice**: กระชับแบบนักวิทยาศาสตร์ภาคสนาม เช่น "บันทึกแล้ว อยู่ในเครื่องคุณ", "พร้อมส่งขึ้นเซิร์ฟเวอร์ 3 รายการ"
- **Wordmark & Logo**: หกเหลี่ยมน้ำผึ้งสีทอง มีผึ้งลายทางอยู่ตรงกลางและใบไม้สีเขียวที่มุมล่างขวา (assets/images/icon.png)
- **Signature Brand Color**: Honey Gold `#F5B700`

## PWA (Web Installable)

The web build is an installable Progressive Web App:
- `public/manifest.webmanifest` (Thai name, standalone display, theme `#17213A`, icons 192/512/maskable, shortcuts to /record and /map).
- `public/sw.js` — network-first for the app shell and static bundles, cached `/` fallback for offline start; never caches `/api/`, `/manus-storage/`, `/v1/` or dev hot-update requests. Registered only in production builds from `app/+html.tsx`.
- `app/+html.tsx` custom document adds manifest/icon/theme meta tags; it must render `headNodes`/`bodyNodes` from `useServerDocumentContext()` so the Metro bundle scripts are injected.
- Offline field data lives in the app (AsyncStorage drafts + sync queue), so the SW only needs to make the shell open offline.
- Google Maps JS is loaded via our API server route `/api/maps/js` (server/_core/mapsProxy.ts), which forwards to the platform proxy with the page origin.
