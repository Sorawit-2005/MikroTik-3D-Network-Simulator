# Open House demo guide

## Before doors open

Open PowerShell in the project folder. Run these commands before the offline rehearsal.

```powershell
npm ci
npm run build
npm run preview -- --port 4173 --strictPort
```

Open [the local dashboard](http://127.0.0.1:4173/) in a browser with WebGL 2. Leave the terminal running. **Reset simulation** restores the default campus, counters and settings.

## Walk-up visitors

1. On the first screen, choose **ลองออกอินเทอร์เน็ต** (Internet) or **ลองส่งในตึก** (local switching) to compare the two routes.
2. Press **ดูเดโมอัตโนมัติ** to cycle through all six cases. Follow the arrow along the colored path, then read the current Thai step and IP addresses in the route panel. The final outcome appears after playback reaches the final step.
3. Use the playback dock on the 3D scene to pause, advance one step, replay, or stop. Use **Take control** to return to Interactive.
4. Choose **เลือกเครื่องเอง** to use the Packet simulator. Select a source, destination and service, then press **Send packet**. The floor and VLAN choices stay selected. Press **ดูเส้นทางทุกชั้น** if you want to see the entire route.
5. Press **ป้าย IP** to label devices in the 3D scene. Use **รายการ IP** to search all addresses and select a result to bring that device into view.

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
6. **Firewall block**. Step until the red marker shows where Guest traffic stops.
   _ไฟร์วอลล์บล็อกข้อมูลจากผู้มาเยือนก่อนเข้าถึงฝ่ายบริหาร_
7. **Cross-floor trunk**. Point out the tagged VLAN 20 frames between floors 2 and 3.
   _สาย Trunk ส่งแพ็กเก็ตข้ามชั้นโดยใช้แท็ก VLAN 20_
8. Open **Packet details and hop timeline** for the protocol, tags, firewall decision and estimated latency. To compare the Wi-Fi footprint, open **Wi-Fi**, choose an AP and switch between 2.4 and 5 GHz. The view follows the AP to its floor. The thin contours mark −67, −75 and −85 dBm in the simulation.

To show a trunk fault, switch to Interactive, open **VLANs**, enable **Remove VLAN 20 from F3 trunk**, and rerun **Cross-floor trunk**. To demonstrate a switch outage, select **Floor 2 Access Switch**, press **Simulate outage**, and rerun **Same VLAN**. Reset the simulation before returning to the public loop.
