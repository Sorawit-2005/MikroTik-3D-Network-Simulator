# Open House demo guide

## Before doors open

**สำหรับเครื่องประจำบูธ** เปิดไฟล์ `Open-Home.html` ใน Chrome หรือ Edge ได้โดยตรง ไฟล์นี้รวมฟอนต์และฉาก 3D ไว้แล้ว ใช้ **Presentation** สำหรับจอใหญ่ และ **Reset simulation** เพื่อคืนค่าอุปกรณ์พร้อมล้างข้อความก่อนเริ่มรอบใหม่

Open PowerShell in the project folder. Run these commands before the offline rehearsal.

```powershell
npm ci
npm run build
npm run preview -- --port 4173 --strictPort
```

Open [the local dashboard](http://127.0.0.1:4173/) in a browser with WebGL 2. Leave the terminal running. **Reset simulation** restores the default campus, counters and settings.

## Walk-up visitors

Open **Firewall** to choose rules. The initial session allows internal VLAN traffic and outbound Internet traffic. **สาธิต Firewall แบบแยก VLAN** enables the restricted teaching rules. Add a device or device-pair block, choose LAN/WAN scope, and use its switch or delete button to restore access. The block applies to both directions. For two devices in the same VLAN it acts at a switch or AP.

New inbound services start closed. Choose a device, TCP or UDP and a port under **เปิดบริการรับจากอินเทอร์เน็ต**, then press **เปิดบริการขาเข้า**. The simulated public IP is `198.51.100.20`. A protocol and port maps to one internal device. After a successful WAN request, **ดูข้อมูลตอบกลับ** plays the return path. Auto plays successful WAN replies automatically. Service descriptions appear below the packet form.

ให้นักเรียนกด **ลองส่งข้อความจากมือถือ** พิมพ์ชื่อเล่นหรือคำทักทายแล้วกด **ส่งข้อมูล** เมื่อแพ็กเก็ตถึงคอมพิวเตอร์ให้กด **เปิดกล่องของผู้รับ** และ **ตอบกลับ** จากนั้นเปิดกล่องที่มือถือเพื่ออ่านคำตอบ นักเรียนเลือกอุปกรณ์อื่นเองได้ใน **Device inspector → ส่งข้อความจากเครื่องนี้** กล่องข้อมูลอ้างอิงแพ็กเก็ตที่เล่นจบ 50 รายการล่าสุดของแท็บนั้น

1. From the first screen, try **ลองออกอินเทอร์เน็ต** (outbound Internet) and **ลองส่งในตึก** (local switching). Open **เลือกเครื่องเอง** to find **ลองเข้าจากอินเทอร์เน็ต** (inbound HTTPS). The guided shortcuts frame their routes.
2. Press **ดูเดโมอัตโนมัติ** to draw a new source and destination for each round. All simulated devices can take part. Read the selected pair above the scene and watch whether traffic reaches the destination, hits a firewall rule or encounters an unavailable connection. Drag or zoom the camera during playback.
3. Use the playback dock to pause, step, replay or stop. Manual stepping keeps Auto paused even at the final hop. **ซูมตามแพ็กเก็ต** follows the moving data in close-up. **อาคาร** hides or restores the building while the equipment and packet paths stay visible. Use the focus icon to dim the surroundings.
4. Choose **เลือกเครื่องเอง** to use the Packet simulator. Select a source, destination and service, then press **ส่งข้อมูล**. Same-floor delivery zooms to that floor, while cross-floor and WAN paths show the campus.
5. Choose a VLAN in **Packet simulator** to play its scenario, or choose **ดูทุก VLAN** to clear the VLAN demo. Open **ผังและไฟล์ VLAN** to select a floor and device, inspect its path and try the simulated inbound or outbound HTTPS flow. The map supports JSON export for the selected VLAN or all VLANs. Press **ป้าย IP** to label devices in the scene. On a narrow screen, choose a floor for the labels or use **รายการ IP** to search the full inventory and jump to a device.

## Guided presentation

1. Select **Presentation**. Choose a scenario on the 3D view and set speed to 0.5× for explanation.
2. **Internet access**. Point out the gateway, firewall and NAT before the Internet node.
   _คอมพิวเตอร์นักศึกษาส่งข้อมูลผ่านสวิตช์และเราเตอร์ก่อนออกอินเทอร์เน็ต_
3. **Same VLAN**. Show local switching between lab computers.
   _อุปกรณ์ใน VLAN เดียวกันสื่อสารผ่านสวิตช์_
4. **Inter-VLAN routing**. Show HTTPS forwarding from Staff to Server through the router.
   _เราเตอร์ส่งข้อมูล HTTPS จากเครือข่ายบุคลากรไปยังเซิร์ฟเวอร์_
5. **Wireless client**. Show the Wi-Fi hop into KU-Student and enable **Wi-Fi** to show estimated coverage.
   _มือถือเชื่อมต่อจุดกระจายสัญญาณและเข้าสู่ VLAN ของนักศึกษา_
6. **Firewall block**. Enable **สาธิต Firewall แบบแยก VLAN** in Interactive mode, then run this scene and step until the red marker shows where Guest traffic stops.
   _ไฟร์วอลล์บล็อกข้อมูลจากผู้มาเยือนก่อนเข้าถึงฝ่ายบริหาร_
7. **Cross-floor trunk**. Point out the tagged VLAN 20 frames between floors 2 and 3.
   _สาย Trunk ส่งแพ็กเก็ตข้ามชั้นโดยใช้แท็ก VLAN 20_
8. Open TCP/443 for Academic Server in **Firewall**, then compare **Inbound HTTPS** with **Inbound blocked**. The authorized flow translates the demo WAN address `198.51.100.20` to the academic server at `192.168.50.10`. A request to the same public address on a non-published port stops at MikroTik.
9. Open **Packet details and hop timeline** for the protocol, tags, firewall decision and estimated latency. To compare the Wi-Fi footprint, open **Wi-Fi**, choose an AP and switch between 2.4 and 5 GHz. The view follows the AP to its floor. The thin contours mark −67, −75 and −85 dBm in the simulation.

To show a trunk fault, switch to Interactive, open **VLANs**, enable **Remove VLAN 20 from F3 trunk**, and rerun **Cross-floor trunk**. To demonstrate a switch outage, select **Floor 2 Access Switch**, press **Simulate outage**, and rerun **Same VLAN**. Reset the simulation before returning to the public loop.
