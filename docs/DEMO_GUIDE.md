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

1. Select **Auto exhibition**. The camera rotates and the six cases play in sequence with Thai and English captions.
2. Move the camera or press **Take control** to switch to **Interactive**.
3. In **Packet simulator**, select a source, destination and service. Press **Send packet** and follow the directional marker.
4. Choose **Auto exhibition** again to resume the unattended loop.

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
8. Open **Packet details and hop timeline** for the endpoints, tags, firewall decision and estimated latency. Use the floor controls to zoom in on an area.

To show a trunk fault, switch to Interactive, open **VLANs**, enable **Remove VLAN 20 from F3 trunk**, and rerun **Cross-floor trunk**. To demonstrate a switch outage, select **Floor 2 Access Switch**, press **Simulate outage**, and rerun **Same VLAN**. Reset the simulation before returning to the public loop.
