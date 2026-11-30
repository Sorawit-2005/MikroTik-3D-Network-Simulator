# System architecture

| Layer         | Source                                   | Responsibility                                                                |
| ------------- | ---------------------------------------- | ----------------------------------------------------------------------------- |
| Presentation  | `src/app`, `src/components`, `src/scene` | Dashboard, topology, 3D geometry, equipment and packet visualization          |
| Application   | `src/stores`                             | Scene settings, playback, scenario history and simulated counts               |
| Domain        | `src/types`, `src/simulation`            | Network models, packet requests and outcomes, RF and firewall policy          |
| Providers     | `src/providers`, `server/routerosGateway.ts` | Shared snapshot, simulation provider and read-only RouterOS status |
| Configuration | `src/config`                             | Campus inventory, rooms, VLANs, SSIDs and derived interface topology          |

The engine validates a request and finds paths across available interfaces. Its result contains ordered actions and link identifiers. Zustand stores the result, a browser timer advances the hop index, and the scene interpolates the packet along that link. This is browser-local computation.

The render loop updates Three.js transforms independently of React state updates. Repeated geometry uses instanced boxes, network links are batched, RF cells use instanced planes and device pixel ratio is capped. The scene and statistics chart load in separate chunks.

The Settings panel reads RouterOS status from a localhost endpoint when opened or refreshed. The Vite server connects to one configured HTTPS origin and only reads identity, system resource data and interface state. Credentials and CA configuration stay on the server. The packet engine and 3D campus use the simulation topology.
