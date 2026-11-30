# MikroTik 3D Network Simulator

An offline WebGL exhibit for a four-story university campus. Visitors can explore the building, inspect network equipment and trace packets. The December 1, 2026 University Open House has three layouts for visitor interaction, automatic exhibition and fullscreen presentation.

![Interactive campus dashboard in Chrome](docs/assets/dashboard.png)

See the [Auto Exhibition screenshot](docs/assets/exhibition.png) for the large-display layout and the [Wi-Fi floor view](docs/assets/wifi.png) for the estimated coverage contours.

## Run locally

Use Node.js 22.12 or later, npm and a recent browser with WebGL 2. Run these commands in the project folder.

```powershell
npm ci
npm run dev
```

Open [the development dashboard](http://127.0.0.1:5173/) or the Local URL printed by Vite. If PowerShell blocks the npm script shim, use `npm.cmd`.

## Production exhibit

For a Windows booth, open the delivered **Open-Home.html** in Chrome or Edge. The file contains the complete simulator, fonts and 3D scene. To regenerate it from this checkout, run `npm.cmd run build:offline` and take `dist/Open-Home.html` to the venue. Each browser tab runs its own exhibit.

```powershell
npm run build
npm run preview -- --port 4173 --strictPort
```

Open [the exhibit dashboard](http://127.0.0.1:4173/) and leave the terminal running. Once dependencies have been installed, the build and localhost demo can run offline. Fonts are bundled and Three.js builds the scene locally. You can also serve `dist/` from a local static HTTP server.

## Features and exhibition scenarios

- Four procedural floors with distinct room layouts, a campus entrance plaza, cutaway walls, exploded view, orbit and floor focus.
- 104 campus devices, a separate Internet node, seven VLANs, eight APs and an inspector with PVID, trunk tags and neighbors.
- **ลองส่งข้อความจากมือถือ** opens a working phone-to-PC message. Visitors can select any simulated address, send up to 512 UTF-8 bytes, open the receiver's mailbox and reply. The receiver only gets completed deliveries. **Reset simulation** clears the session for the next visitor.
- Deterministic forwarding, simplified ARP, first-match firewall decisions and simulated source NAT. Playback shows the computed hops, including the drop point.
- All internal VLANs and outbound IP services are allowed by default. **Firewall** provides a VLAN-isolation demonstration switch, bidirectional device or pair blocks with LAN/WAN scope, and a list of published TCP/UDP services. New inbound connections require an enabled publication. Completed Internet requests expose **ดูข้อมูลตอบกลับ**, and Auto plays their replies before choosing the next pair. **Reset simulation** clears the rules for the next session.
- Estimated Wi-Fi heatmaps sampled every 0.25 m, with −67, −75 and −85 dBm contours, automatic floor focus when selecting an AP, and 2.4/5 GHz and attenuation controls.
- One-click Thai demos for traffic inside the building, outbound Internet and inbound Internet. The 3D scene dims around the active route so the packet, direction and IP labels stand out. The playback toolbar can switch focus off.
- Choose a dedicated demo or return to **ดูทุก VLAN** in Packet lab. Auto Exhibition draws a new source and destination from the full simulated inventory, shows the outcome and stays paused when stepped manually. You can drag or zoom during playback.
- Use **ซูมตามแพ็กเก็ต** in the playback controls for a close-up camera that follows the data. Use **อาคาร** above the scene to show or hide the building while keeping the network equipment and paths visible.
- **ผังและไฟล์ VLAN** shows the simulated WAN, MikroTik, floor switches, access points and devices. The diagram distinguishes the LAN connection chain from the inbound and outbound HTTPS decisions that a user can replay. Download all seven VLANs or the current VLAN as JSON.
- **ป้าย IP** displays addresses in the 3D scene. The mobile layout shows labels one floor at a time. **รายการ IP** searches all 104 campus devices and the simulated Internet endpoint and brings the selected device into view.
- Packet outcome charts, a device outage toggle and a VLAN 20 trunk fault remain available.

| Scenario           | Expected result                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| Internet access    | Student HTTPS reaches the logical Internet through the MikroTik firewall and NAT.                            |
| Same VLAN          | Two lab PCs communicate by local switching in VLAN 20.                                                       |
| Inter-VLAN routing | Staff traffic reaches the academic server on VLAN 50 over HTTPS.                                             |
| Wireless client    | A phone enters VLAN 20 through an AP and reaches a lab PC.                                                   |
| Firewall block     | Guest traffic towards Admin follows the enabled rules. Enable the Firewall isolation demonstration to block it. |
| Cross-floor trunk  | Student traffic passes tagged trunks between floors 2 and 3.                                                 |
| Inbound HTTPS      | Open TCP/443 for Academic Server in Firewall to forward the request through destination NAT. |
| Inbound blocked    | A non-published request is denied at the simulated MikroTik before reaching any LAN device.                  |

Follow the [demo guide](docs/DEMO_GUIDE.md) for the presentation workflow.

## Architecture and network

The dashboard uses React, TypeScript, Vite, Tailwind CSS, Zustand and Lucide. React Three Fiber and Drei render the Three.js scene. Recharts renders simulated packet outcomes. Vitest, React Testing Library and Playwright cover network behavior and browser interactions.

The config layer describes the campus, the simulation layer handles forwarding and RF, and the scene draws the computed packet path. Providers expose a common normalized snapshot. See the [architecture](docs/SYSTEM_ARCHITECTURE.md) and [network design and VLANs](docs/NETWORK_DESIGN.md).

## Verify

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:browser
```

Playwright uses installed Google Chrome and starts its own production preview on port 4173. Close any manual preview on that port before running it. The offline check blocks and records requests outside the local origin. See the [test plan](docs/TEST_PLAN.md).

## Live status and limits

Live mode reports disconnected and supplies no telemetry. The implemented adapter exposes a normalized disconnected snapshot. A future read-only RouterOS gateway requires verified endpoints, HTTPS, a permitted router list, timeouts and server-side credentials.

The campus, its KU-* SSIDs, RF values and latency describe an educational model. ARP is simplified and endpoint IPs are preassigned. DHCP DORA, RouterOS emulation, automatic roaming and traffic congestion are outside this build. When WebGL 2 is unavailable, the topology and packet lab remain usable. Future work includes a verified live adapter, DHCP and roaming, floor-plan import and calibrated RF.
