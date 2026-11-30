# คู่มือส่งต่องาน MikroTik 3D Network Simulator

## เริ่มจากทางไหน

| ต้องการ | เปิดหรือรัน |
| --- | --- |
| ดูเดโมทันที | โหลด [exhibit/Open-Home.html](../exhibit/Open-Home.html) ด้วยปุ่ม **Download raw file** บน GitHub แล้วเปิดใน Chrome หรือ Edge ที่รองรับ WebGL 2 ไฟล์รวม JavaScript, CSS, ฟอนต์ และฉาก 3D ไว้ในตัว |
| แก้โค้ดต่อ | Clone ซอร์ส ติดตั้ง Node.js 22.12 ขึ้นไปและ npm แล้วรันคำสั่งข้างล่าง |
| ทดลองกับ EVE-NG | ใช้เว็บผ่าน Vite บนเครื่องที่เข้า CHR ได้ แล้วตั้งค่าตาม [คู่มือ RouterOS ใน README](../README.md#connect-routeros-v7-in-eve-ng) |

```powershell
git clone https://github.com/Sorawit-2005/MikroTik-3D-Network-Simulator.git
cd MikroTik-3D-Network-Simulator
npm.cmd ci
npm.cmd run dev
```

เปิด URL ที่ Vite แสดง โดยปกติคือ [http://127.0.0.1:5173/](http://127.0.0.1:5173/) บน macOS หรือ Linux ให้ใช้ `npm` แทน `npm.cmd` การติดตั้งครั้งแรกต้องเข้าถึง npm registry หลังจากนั้นตัวจำลองในเว็บทำงานในเครื่องได้

ถ้าจะใช้ AI อีกเครื่อง ให้เปิดโฟลเดอร์ที่ clone เป็น workspace แล้วส่งข้อความนี้ได้เลย

> อ่าน AGENTS.md, README.md และ docs/HANDOFF.md ก่อน ตรวจ git status และรันแอปตาม README จากนั้นทำงานที่ผมจะระบุ ใช้แผนผังไฟล์และเคสทำซ้ำใน HANDOFF.md เป็นจุดเริ่มต้น ระบุผลทดสอบที่รันจริง และแยกผลจาก RouterOS จำลองกับ CHR จริง

## ระบบทำงานอย่างไร

- **ผังเครือข่าย** `campus.json` ระบุชั้น อุปกรณ์ IP, VLAN, SSID และตำแหน่ง ส่วน `createTopology()` สร้างพอร์ตและลิงก์สำหรับเส้นทาง Internet/ISP → MikroTik → สวิตช์กลาง → สวิตช์ประจำชั้น → AP หรือเครื่องต่อสาย มีอุปกรณ์ในตึก 104 เครื่องกับโหนด Internet จำลองอีกหนึ่งโหนด รายละเอียด subnet และ gateway ของ VLAN 10, 20, 30, 40, 50, 60 และ 99 อยู่ใน [Network Design](NETWORK_DESIGN.md)
- **การส่งข้อมูล** เมื่อเลือกต้นทาง ปลายทาง และบริการใน Packet Lab สโตร์เรียก `simulate()` เพื่อคำนวณลำดับ hop จากพอร์ต VLAN และสถานะลิงก์ เฟรมเข้า access port ตาม PVID และผ่าน trunk ที่อนุญาต VLAN นั้น ข้าม VLAN ผ่าน MikroTik ผลลัพธ์ส่งให้ timeline และฉาก 3D ใช้ข้อมูลชุดเดียวกัน
- **Firewall และ NAT** ค่าเริ่มต้นอนุญาต IP traffic ภายในและขาออก เมื่อเปิดโหมดสาธิตระบบจะใช้กฎ VLAN isolation เพิ่มเติม ผู้ใช้ตั้งกฎบล็อกสองทิศทางแบบรายเครื่องหรือรายคู่และเลือกขอบเขต LAN/WAN ได้ ขาออกจำลอง source NAT และแสดงทางกลับได้ ขาเข้าใหม่ใช้ destination NAT เมื่อมีรายการเปิดบริการตรงเครื่อง โปรโตคอล และพอร์ต กฎบล็อกที่ตรงกับคำขอมีผลก่อนรายการเปิดบริการหรือการตอบกลับ
- **ข้อความและบริการ** ใช้ preset UDP 5000 สำหรับข้อความ และมี HTTPS, HTTP, DNS, SSH, ICMP Ping และ ARP พร้อมคำอธิบายในฟอร์ม ข้อความส่งได้สูงสุด 512 UTF-8 bytes กล่องผู้รับแสดงรายการที่ส่งสำเร็จเมื่อเล่นถึงปลายทาง ประวัติและกฎเป็นสถานะของแท็บ รีเซ็ตได้จาก **Reset simulation**
- **3D และการสาธิต** มี Interactive, Auto Exhibition และ Presentation ใช้สี VLAN ของแต่ละ hop และแสดง VLAN/IP ต้นทางกับปลายทาง Auto สุ่มคู่จากอุปกรณ์จำลองและเล่นคำตอบ WAN ที่สำเร็จก่อนเริ่มคู่ใหม่ การ Step จะหยุด Auto ไว้ ผู้ชมหมุนและซูมเองได้ เลือกกล้องตามแพ็กเก็ต ลดแสงพื้นหลัง หรือซ่อนอาคารเพื่อดูเส้นทางชัดขึ้น
- **Wi-Fi และรายงาน VLAN** การเชื่อมผ่าน AP และขอบเขตสัญญาณใช้แบบจำลอง RF ตามระยะ ผนัง ชั้น และย่าน 2.4/5 GHz เลือก AP หรือชั้นและดูเส้น −67/−75/−85 dBm ได้ หน้า VLAN แสดงเส้นทาง LAN และตัวอย่าง WAN HTTPS พร้อมส่งออก JSON ทีละ VLAN หรือทั้งหมด รายการ IP ใช้ค้นหาอุปกรณ์และพากล้องไปหาเครื่อง
- **RouterOS จริงใน EVE-NG** หน้า Settings เรียก `GET /api/routeros/status` บน Vite host เดียวกัน เกตเวย์ใช้ HTTPS กับ IP ของ CHR เพื่ออ่าน identity, version, uptime และสถานะ interface จาก REST API ตัวแล็บ EVE มี IP จัดการคนละตัวกับ CHR และต้องต่อพอร์ตจัดการ CHR เข้า Cloud0 ต้องใช้ RouterOS v7 ที่เปิด `www-ssl` และมีใบรับรองที่ตรวจสอบได้ อย่าใส่บัญชีหรือคีย์ลงใน GitHub ใช้ `.env.local` ที่อยู่ใน `.gitignore` สำหรับการตั้งค่าจริง

ภาพรวมเส้นทางของข้อมูลในโค้ด

```text
campus.json → createTopology() → useSimulator (Zustand)
Web controls → PacketRequest → simulate() → PacketResult + ordered hops
PacketResult → playback state → 3D path / inspector / mailbox / traffic history
Settings → MikroTikDataProvider → local Vite gateway → CHR v7 REST over HTTPS
```

## สถานะที่ต้องรู้ก่อนทำต่อ

| เรื่อง | วิธีตรวจหรือจุดเริ่มแก้ |
| --- | --- |
| ปุ่มลัดรับจาก Internet เลือกปลายทางคงที่ | เปิด TCP/443 ให้ `Student PC 2.1` ใน Firewall กด **ลองเข้าจากอินเทอร์เน็ต** แล้วสังเกตว่าเดโมยังเลือก `Academic Server` และถูกบล็อก เลือก `Internet → Student PC 2.1 → HTTPS` ใน Packet Lab เพื่อยืนยันว่า policy ส่งได้ ดู `src/app/App.tsx`, `src/simulation/scenarios.ts` และ `src/stores/simulator.ts` |
| เพิ่มกฎบล็อกคู่เดิมซ้ำได้ | เพิ่มคู่เดิมและขอบเขตเดิมสองครั้ง ลบเพียงรายการแรก แล้วส่งระหว่างเครื่องคู่นั้น แพ็กเก็ตยังถูกบล็อกจนลบรายการที่สอง ดู `addBlock` และฟอร์มใน `src/components/FirewallPolicy.tsx` |
| การยืนยันกับฮาร์ดแวร์แล็บ | เกตเวย์ผ่านการทดสอบกับ HTTPS fixture และทดสอบหน้า Settings ใน Chrome แล้ว ยังต้องบูต CHR จริงและทดสอบ REST จากเครื่องที่จะรัน Vite ถ้า EVE เตือนเรื่อง VT-x/AMD‑V ให้เริ่มแก้ nested virtualization ใน VMware ก่อน |
| ขอบเขตการจำลอง | RF และ latency เป็นค่าประมาณ ARP ใช้โมเดลแบบย่อ อุปกรณ์มี IP ที่กำหนดล่วงหน้า การจับแพ็กเก็ตจริงและการเปลี่ยนกฎบน RouterOS อยู่นอกเกตเวย์อ่านสถานะนี้ |

## วิธีตรวจหลังแก้โค้ด

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run build:offline
```

ชุด Browser ต้องมี Chrome และให้พอร์ต 4173 ว่าง เพราะ Playwright เปิด preview ให้เอง พอสร้างไฟล์ออฟไลน์เสร็จให้เปิด `dist/Open-Home.html` จากดิสก์ ทดสอบเลือก VLAN ส่งแพ็กเก็ตและเล่นจนครบ hop ก่อนคัดลอกไปที่ `exhibit/Open-Home.html` ถ้าจะส่งมอบเดโมรุ่นใหม่ ต่อให้ไม่มี WebGL 2 หน้า topology และ Packet Lab ยังมีไว้ทดสอบการส่งได้ รายละเอียดเคสใน [Test Plan](TEST_PLAN.md)

## แผนผังไฟล์

### รากโปรเจกต์ เครื่องมือ และไฟล์เปิดเดโม

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `README.md` | ข้อมูลโปรเจกต์ วิธีเปิด รัน build และตั้งค่า RouterOS v7 ใน EVE |
| `AGENTS.md` | จุดเริ่มต้นสำหรับ AI และสิ่งที่ต้องอ่านก่อนแก้ |
| `index.html` | HTML entry ของ Vite และตำแหน่งที่ React mount |
| `package.json` | รายการ dependencies และคำสั่ง dev, test, build และ preview |
| `package-lock.json` | ล็อกเวอร์ชันจริงที่ `npm ci` ใช้ติดตั้ง |
| `vite.config.ts` | Vite, Tailwind, ปลั๊กอิน RouterOS, การแยก Three.js chunk และการตั้งค่า Vitest |
| `tsconfig.json` | กติกา TypeScript และชุดไฟล์ที่ typecheck |
| `eslint.config.js` | กติกา lint รวม React Hooks |
| `playwright.config.ts` | Chrome, พอร์ต preview, timeout และ trace สำหรับ browser tests |
| `.prettierrc.json` | กติกาการจัดรูปแบบโค้ด |
| `.gitignore` | ข้าม dependencies, generated build, test output และ env เฉพาะเครื่อง |
| `.gitattributes` | รักษา byte ของ HTML ส่งมอบข้ามระบบปฏิบัติการและระบุว่าเป็นไฟล์ที่สร้างจาก build |
| `.env.example` | ตัวอย่างค่าตั้ง RouterOS แบบไม่มีรหัสผ่านจริง |
| `public/favicon.svg` | ไอคอนบนแท็บเว็บและในไฟล์ออฟไลน์ |
| `scripts/build-offline.mjs` | รวม JS, CSS, ไอคอนและฟอนต์ลง HTML เดียว สร้าง `dist/Open-Home.html` |
| `exhibit/Open-Home.html` | ไฟล์ส่งมอบที่เพื่อนโหลดแล้วเปิดในเบราว์เซอร์ได้ทันที |

### เว็บและหน้าควบคุม

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `src/main.tsx` | เริ่ม React จาก HTML และโหลดฟอนต์กับสไตล์ |
| `src/app/App.tsx` | Dashboard, sidebar, ปุ่มลัด, โหมดแสดงผล, fullscreen และตัวตั้งเวลาการเล่น |
| `src/components/CampusView.tsx` | กรอบฉาก 3D, topology, ตัวเลือกชั้นและเครื่องมือกล้อง |
| `src/components/Inspector.tsx` | แผงอุปกรณ์ VLAN, Wi-Fi, Firewall, ไอพี และ Settings |
| `src/components/SimulationLab.tsx` | ฟอร์มต้นทาง/ปลายทาง/บริการ/ข้อความ รายละเอียดแพ็กเก็ต และรายการเหตุการณ์ |
| `src/components/OpenHouseFlow.tsx` | แถบควบคุมการเล่น การ์ดแสดงเส้นทาง VLAN/IP และสถานะทีละ hop |
| `src/components/FirewallPolicy.tsx` | ฟอร์มเปิดกฎสาธิต บล็อกเครื่อง และเปิดบริการขาเข้า |
| `src/components/DeviceMailbox.tsx` | กล่องข้อความต่ออุปกรณ์และการตอบกลับ |
| `src/components/AddressDirectory.tsx` | ค้น IP หรือชื่ออุปกรณ์และเลือกเครื่องขึ้นในฉาก |
| `src/components/VlanTopology.tsx` | ผังตามชั้น ปุ่มทดลองทาง WAN และดาวน์โหลด JSON |
| `src/components/TrafficChart.tsx` | กราฟผลลัพธ์จากประวัติการจำลอง |
| `src/components/ui.tsx` | ปุ่ม สวิตช์ ไอคอน และตัวช่วยเลื่อนหรือโฟกัสที่ใช้ร่วมกัน |
| `src/styles/app.css` | สไตล์หลัก Dashboard, inspector, lab และ topology |
| `src/styles/exhibition.css` | โหมดจัดแสดง fullscreen และเค้าโครงสำหรับจอแสดงเดโม |
| `src/styles/open-home.css` | สไตล์หน้าบูธ ปุ่มลัด การแสดงเส้นทาง และการจัดวางตามขนาดจอ |

### ข้อมูล กฎ และสถานะ

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `src/config/campus.json` | ต้นทาง inventory, VLAN, SSID และพิกัดอุปกรณ์ |
| `src/config/topology.ts` | สร้างพอร์ต PVID, trunk, ลิงก์มีสายและ Wi-Fi จาก inventory |
| `src/config/floorplan.ts` | ขอบเขตห้อง ผนังกั้น และกฎแสดงชั้นที่ใช้ร่วมกับ RF |
| `src/types/network.ts` | Type ของอุปกรณ์ พอร์ต ลิงก์ VLAN คำขอ ผล และ policy |
| `src/stores/simulator.ts` | Zustand สำหรับ topology, กฎ, ฟอร์ม, scene, กล้อง, history, Auto และ Reset |
| `src/simulation/engine.ts` | คำนวณเส้นทาง ตรวจพอร์ต/ลิงก์ VLAN และ fault ตัดสินการส่ง และสร้าง hop/NAT |
| `src/simulation/firewall.ts` | ค่าเริ่มต้น policy, กฎสาธิต, การจับคู่บล็อก และ inbound publication |
| `src/simulation/scenarios.ts` | เดโมคงที่ เดโมตาม VLAN และคำอธิบายบริการ |
| `src/simulation/flow.ts` | ชื่อ VLAN, สีตาม hop และข้อความไทยที่อธิบายแต่ละขั้น |
| `src/simulation/vlanReport.ts` | สร้างผัง VLAN, ตัวอย่างเส้นทาง WAN และข้อมูลส่งออก JSON |
| `src/simulation/wireless.ts` | คำนวณ RSSI, loss, การทะลุผนังและการเลือก AP |
| `src/providers/NetworkDataProvider.ts` | สัญญาข้อมูล snapshot กับ telemetry ที่ UI ใช้ |
| `src/providers/SimulationDataProvider.ts` | ให้ snapshot จาก topology จำลอง |
| `src/providers/MikroTikDataProvider.ts` | อ่านสถานะจากเกตเวย์ใน origin เดียวกันและจัดสถานะ disconnected |
| `server/routerosGateway.ts` | จุดอ่านสถานะแบบ localhost ตรวจ TLS และอ่าน REST จาก CHR หนึ่งปลายทางที่ตั้งไว้ |

### ฉาก 3D

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `src/scene/NetworkScene.tsx` | WebGL canvas, แสง, กล้อง, orbit, zoom, floor filter และการตามแพ็กเก็ต |
| `src/scene/building.tsx` | ชั้น ห้อง ผนัง และเฟอร์นิเจอร์ของอาคาร |
| `src/scene/GroundPlaza.tsx` | ลานหน้าอาคาร ทางเดิน และฉากภายนอก |
| `src/scene/deviceModels.tsx` | โมเดล 3D และตำแหน่งสำหรับอุปกรณ์แต่ละประเภท |
| `src/scene/geometry.tsx` | ชิ้นส่วนเรขาคณิตที่ใช้ซ้ำสำหรับโมเดล |
| `src/scene/networkLayers.tsx` | เส้นเชื่อม สาย/ลิงก์ และการเคลื่อนที่ของแพ็กเก็ต |
| `src/scene/Coverage.tsx` | Heatmap และเส้นขอบความแรง Wi-Fi |
| `src/scene/AddressLabels.tsx` | วางป้าย IP หลายอุปกรณ์และลดการซ้อนทับ |
| `src/scene/SceneLabel.tsx` | ป้ายประกอบฉากและอุปกรณ์สำหรับจุดที่เลือก |

### ทดสอบและเอกสาร

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| `tests/network.test.ts` | ตรวจ inventory, routing, tagging, fault, RF และ data provider |
| `tests/device-delivery.test.ts` | ตรวจการส่งข้อความ การตอบกลับ และการบันทึกการส่งแต่ละอุปกรณ์ |
| `tests/policy.test.ts` | ตรวจ default policy, บล็อกอุปกรณ์หรือคู่, NAT และข้อมูลส่งออก |
| `tests/ui.test.tsx` | ทดสอบ React controls, playback และ reset ใน DOM จำลอง |
| `tests/demo.spec.ts` | ทดสอบ Chrome ตั้งแต่เปิดเว็บ เล่นเดโม ใช้มือถือ จนถึงอ่าน RouterOS status ด้วย fixture |
| `docs/HANDOFF.md` | สถานะล่าสุดสำหรับส่งต่องานและแผนผังไฟล์ |
| `docs/DEMO_GUIDE.md` | ขั้นตอนสาธิตสำหรับคนประจำบูธ |
| `docs/NETWORK_DESIGN.md` | แผน VLAN, subnet, IP, SSID และกติกาเครือข่าย |
| `docs/SYSTEM_ARCHITECTURE.md` | สถาปัตยกรรมและความรับผิดชอบแต่ละชั้น |
| `docs/PROJECT_SPECIFICATION.md` | ขอบเขตและข้อกำหนดดั้งเดิมของโปรเจกต์ |
| `docs/TEST_PLAN.md` | วิธีทดสอบและขั้นตอนซ้อมบนเครื่องจัดแสดง |
| `docs/DELIVERY_REPORT.md` | ประวัติการส่งมอบและผลทดสอบของแต่ละรอบ |
| `docs/assets/dashboard.png` | ภาพอ้างอิง Dashboard ธีมมืด |
| `docs/assets/exhibition.png` | ภาพตัวอย่าง Auto Exhibition |
| `docs/assets/wifi.png` | ภาพตัวอย่างมุมมอง Wi-Fi |
