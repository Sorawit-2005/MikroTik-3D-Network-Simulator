# Delivery report

This report records historical rehearsals. See the [handoff](HANDOFF.md) for the current behavior, known issues and startup instructions.

## Result

The Open Home exhibit includes a four-floor WebGL campus, 104 campus devices, an external endpoint, seven VLANs, eight access points, randomized Auto playback and eight fixed demo scenarios. Visitors can send a message, inspect its delivery and reply from the destination device. The browser-hosted edition is under `dist/`. The portable edition can be generated as `dist/Open-Home.html`. See the [demo guide](DEMO_GUIDE.md) for booth controls.

## November 30 booth rehearsal

- Passed type checking, lint, the production build, 45 Vitest checks and 13 Chrome browser checks. One data-driven test delivered a unique message from each of the 105 endpoints and returned a reply to each one. Replaying a packet kept a single delivery record.
- Repeated both WAN tests from VLAN 20, floor 2, Student Phone 2.1 and returned to the same map selection. Changing the inspector selection updated the route. Switching floors after scrolling on a 390 px screen brought the WAN origin back into view.
- Opened the delivered HTML directly from disk in Chrome with network access disabled at 1366 × 768 and 390 × 844. Each session rendered WebGL, sent and replied to a Thai message, exported VLAN 20 and opened the traffic chart. Each loaded only the HTML file and reported zero browser errors.
- At 1920 × 1080, the local preview showed all 105 IP labels and completed all eight Auto scenarios at 2× before returning to the first. The two intended firewall denials and six deliveries matched expectations. No external requests or browser errors were observed. These runs used the development machine.

## Development phases

| Phase                 | Implemented                                                     | Main files                                                                                      | Verification                                                                              |
| --------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Foundation            | React dashboard, local startup and strict typing                | `package.json`, `src/app`, `src/styles`                                                         | Clean install resolved from the lockfile, typecheck, lint, desktop and mobile render      |
| 3D building           | Four floors, rooms, furniture, walls, floor and camera controls | `src/scene/building.tsx`, `src/scene/NetworkScene.tsx`                                          | WebGL floor count, floor selection, camera and WebGL fallback browser checks              |
| Topology              | 104 devices, interface graph, inspectors and VLAN filters       | `src/config`, `src/components/Inspector.tsx`, `src/scene/deviceModels.tsx`                      | Inventory, link, interface, device and filter tests                                       |
| Packet engine         | Switching, PVIDs, trunks, routing, firewall, NAT and faults     | `src/simulation/engine.ts`, `src/simulation/firewall.ts`                                        | Route, tag, gateway, allowed/blocked service and outage tests                             |
| Wireless and playback | Association, RF calculation, hop animation and exhibit modes    | `src/simulation/wireless.ts`, `src/scene/networkLayers.tsx`, `src/components/SimulationLab.tsx` | RF calculations, scenario outcomes, playback, all exhibit modes                           |
| Build and rehearsal   | Testing, local production preview and guides                    | `tests`, `docs`, `vite.config.ts`                                                               | Production browser load, remote requests denied and inspected, completed automated checks |

## Checks run

- `npm ci --offline --no-audit --no-fund` completed in a separate clean directory using the cached packages and committed lockfile.
- `npm run lint` and `npm run typecheck` passed.
- `npm run test` passed 27 tests.
- `npm run build` passed. Vite emitted a size notice for the separate Three.js chunk (about 719 kB minified and 189 kB gzip).
- `npm run test:browser` passed three production Chrome checks covering desktop, mobile and WebGL fallback. The desktop check exercised all six presets, offline requests, playback, Auto Exhibition and fullscreen. It reported no browser errors and no non-local requests.

- A separate Full HD Chrome session at 1920 × 1080 completed two full Auto Exhibition cycles and wrapped to the first scenario again in 57 seconds at 2× playback. Remote requests were disabled and the session reported no browser errors.

## Project structure

```text
src/
  app/          React entry layout and playback scheduling
  components/   Inspector, controls, topology, packet lab and chart
  config/       Campus data and derived topology
  providers/    Shared, simulation and live provider interfaces
  scene/        Three.js geometry, devices, labels and packet movement
  simulation/   Packet engine, policy, RF model and demo presets
  stores/       Zustand application state
  styles/       Dashboard and exhibition layouts
  types/        Shared network models
tests/          Vitest, React Testing Library and Playwright
docs/           Guides, architecture, test plan and screenshots
dist/           Generated local production build
```

## Performance and limitations

The desktop Chrome smoke run at 1440 × 900 observed about 145 requestAnimationFrame callbacks per second on the development machine. This diagnostic describes the browser loop in that environment. The actual venue display, GPU and extended-run performance still need rehearsal.

The educational RF and timing values are estimates. The app provides a device outage and a trunk fault toggle. DHCP DORA, automatic roaming, congestion and RouterOS connection testing are deferred. The MikroTik provider reports disconnected with no live metrics and is ready for a future read-only server integration. No real router or credentials are required.

Future work includes venue calibration, additional lab scenarios and a verified read-only RouterOS provider.

## Open House usability update

- Three first-screen Thai controls start the Internet, internal VLAN and automatic demos.
- The stage shows VLAN-colored traces, arrows, current device IP and a plain-language step. Outcomes are recorded only after completion. Manual playback preserves the selected floor and VLAN. Stopping the automatic demo requires an explicit play action to resume.
- The 3D campus includes a plaza, detailed equipment, and separate lobby, laboratory, office and meeting-room models. Wi-Fi contours at −67, −75 and −85 dBm are sampled on a 0.25 m grid. Selecting an AP focuses its floor and shows a client associated with that AP in the active band when available.
- All 104 internal IPs and the simulated Internet address are searchable. At Full HD, the 105 scene labels were visible together with non-overlapping label bounds.
- The revised production version passed 29 Vitest checks and 3 Chrome regression checks. A separate Full HD browser test completed all six Auto Exhibition cases, verified the expected outcomes and VLAN labels, confirmed that stopping did not advance the scene, then resumed playback. It observed no non-local requests or browser errors.

## Internet boundary and navigation update

- The original six exhibition scenarios remain available. Auto also demonstrates approved inbound HTTPS through destination NAT and a denied inbound request. The outbound Internet scenario retains source NAT. All seven VLANs have a dedicated scenario.
- Guided shortcuts frame the route. The route view dims the surroundings, and the playback toolbar can restore full lighting. The manual packet lab preserves the current floor and identifies a route step outside the visible floors.
- Auto stays paused when stepped to the end. Mobile menu destinations open correctly, opening tools from Presentation exits fullscreen, and selecting a mobile IP result scrolls to the scene. Mobile labels are presented by floor and avoid the viewport controls.
- The production build, lint and 39 Vitest checks passed. Seven Chrome checks passed. A separate Full HD run played all eight Auto scenarios in order and returned to the first without non-local requests or browser errors. The Chrome responsive check verified 43 visible floor 2 IP labels at 390 × 844 with zero overlaps with the controls. The Full HD check showed all 105 addresses.

## VLAN explorer and manual packet retest

- Both VLAN selectors expose an All VLANs option. Clearing a VLAN demo restores the all-floor view and stops its old route. Editing packet endpoints or service removes the earlier trace. Sending frames the simulated route and scrolls to the 3D view. An inline message covers selecting the same source and destination.
- The VLAN map groups real simulated members by floor, wired connection and serving AP. Device selection updates the inspector. The map shows both the LAN connection chain and the simulated HTTPS flow results through the WAN firewall. JSON snapshots include equipment, IPs, interfaces, link status and ordered hops in all seven VLANs.
- Lint, the production build and 42 Vitest checks passed. Ten Chrome checks passed. The desktop and 390 px mobile flow map, downloads and the full Auto cycle were also exercised. Separate manual tests confirmed delivery on VLAN 20, Student-to-Admin denial and Staff-to-academic-server delivery.
