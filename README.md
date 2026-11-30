# MikroTik 3D Network Simulator

An offline WebGL exhibit for a four-story university campus. Visitors can explore the building, inspect network equipment and trace packets. The December 1, 2026 University Open House has three layouts for visitor interaction, automatic exhibition and fullscreen presentation.

**เปิดเดโมทันที** ดาวน์โหลด [Open-Home.html](exhibit/Open-Home.html) ด้วยปุ่ม **Download raw file** แล้วเปิดใน Chrome หรือ Edge

**แก้โค้ดต่อหรือส่งให้ AI** เริ่มที่ [คู่มือส่งต่องานและแผนผังไฟล์](docs/HANDOFF.md) และ [AGENTS.md](AGENTS.md)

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

## Connect RouterOS v7 in EVE-NG

1. In VMware Workstation, shut down the EVE VM before opening **Settings → Processors**. Enable **Virtualize Intel VT-x/EPT or AMD-V/RVI** and start the VM. The CHR node must start and open its RouterOS console. If VMware rejects the setting, check `Monitor Mode` in the EVE VM's `vmware.log`. [EVE-NG host requirements](https://www.eve-ng.net/index.php/supported-hardware-and-software-systems/) · [Broadcom virtualization troubleshooting](https://knowledge.broadcom.com/external/article/389469/virtualized-intel-vtxept-not-supported-o.html)
2. Add a MikroTik CHR v7 node if your lab has only a network object. Connect a CHR management interface to **Management (Cloud0)**. Give that interface an unused address on the VMware management subnet, or use a DHCP reservation. On a VMnet8 setup, the Windows VMnet8 interface and CHR management interface must be reachable from each other. The EVE UI and the CHR node each have their own IP. [EVE-NG guide for adding CHR disk images](https://www.eve-ng.net/index.php/documentation/howtos/howto-add-mikrotik-cloud-router/) · [EVE-NG Cookbook](https://www.eve-ng.net/wp-content/uploads/2024/05/EVE-CE-BOOK-6.2-2024.pdf)
3. On CHR, configure a server certificate matching the management address and enable `www-ssl`. Allow the Windows management IP to reach it on the lab network. Create a dedicated REST account with the group policies `read,api,rest-api`. Export only the public CA certificate in PEM format if using a lab CA. [RouterOS REST setup](https://manual.mikrotik.com/docs/developer-guides/rest-api/)
4. From the Windows host, substitute the real CHR IP for `CHR_IP`. Use the username created in the previous step. cURL prompts for the password.

   ```powershell
   Test-NetConnection CHR_IP -Port 443
   curl.exe --cacert .\routeros-ca.crt --user monitoring https://CHR_IP/rest/system/resource
   ```

5. In the project folder, copy `.env.example` to `.env.local`. Set `ROUTEROS_URL` to the HTTPS origin of CHR, fill in the REST account, and set `ROUTEROS_CA_FILE` to the PEM CA path if Node does not already trust it. Escape literal dollar signs as `\$` in dotenv values. Restart `npm.cmd run dev` or `npm.cmd run preview` and open **Settings** at the local web address.

The status panel reads the router identity, version, uptime and interface state when opened or refreshed. The localhost server validates TLS and stores credentials on the Windows host. The 3D campus, packet traces and firewall controls run in the simulator. The standalone exhibit HTML remains available offline.

For a small EVE lab, start with CHR and two VPCS nodes on separate internal networks to test IP connectivity. Use a Linux node when you need an HTTP server or application traffic. [EVE-NG lab examples](https://www.eve-ng.net/index.php/lab-library/various-labs/)

## Simulation limits

The campus, its KU-* SSIDs, RF values and latency describe an educational model. ARP is simplified and endpoint IPs are preassigned. DHCP DORA, RouterOS emulation, automatic roaming and traffic congestion are outside this build. When WebGL 2 is unavailable, the topology and packet lab remain usable.
