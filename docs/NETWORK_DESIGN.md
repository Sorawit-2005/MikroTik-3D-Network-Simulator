# Campus network design

The teaching model is 36 × 24 m with four 4 m stories for network operations, computer labs, faculty and administration. The device inventory and room labels are generated from [campus.json](../src/config/campus.json).

```text
Internet / ISP (logical node)
  └─ MikroTik Core Router (routing, firewall, NAT)
      └─ Core Managed Switch
          ├─ Floor 1 Switch: AP 1 / AP 2, public clients and servers
          ├─ Floor 2 Switch: AP 3 / AP 4, lab clients
          ├─ Floor 3 Switch: AP 5 / AP 6, faculty and student clients
          └─ Floor 4 Switch: AP 7 / AP 8, administrative clients
```

Campuses contain one router, one core switch, four access switches, eight APs, 40 desktops, 20 laptops, 24 smartphones, two servers and four printers. The external node uses a documentation IP address.

| VLAN | Group      | Subnet          | Gateway      |
| ---- | ---------- | --------------- | ------------ |
| 10   | Guest      | 192.168.10.0/24 | 192.168.10.1 |
| 20   | Student    | 192.168.20.0/24 | 192.168.20.1 |
| 30   | Staff      | 192.168.30.0/24 | 192.168.30.1 |
| 40   | Admin      | 192.168.40.0/24 | 192.168.40.1 |
| 50   | Server     | 192.168.50.0/24 | 192.168.50.1 |
| 60   | IoT        | 192.168.60.0/24 | 192.168.60.1 |
| 99   | Management | 192.168.99.0/24 | 192.168.99.1 |

Access frames are untagged and classified by the PVID. Tagged trunk frames use a VLAN permitted at both ends. VLANs can span floors. The fictional KU-Guest, KU-Student, KU-Staff, KU-Admin and KU-IoT SSIDs map to VLANs 10, 20, 30, 40 and 60 respectively.

The engine finds a valid link path per VLAN. For routed packets it reaches the gateway in the source VLAN, checks enabled device/pair blocks, then continues through the destination VLAN or routed WAN link. Initial sessions allow internal routing and outbound IP services. The VLAN-isolation demonstration switch enables the ordered restricted [firewall rules](../src/simulation/firewall.ts). New inbound traffic requires an enabled device/protocol/port publication. A matching explicit block takes precedence over a publication or an established reply. Same-VLAN blocks act at the first switch or AP on the simulated path. Source NAT and return destination NAT record the internal and simulated WAN addresses.

The RF tool applies a log-distance model with a 1 m reference, exponent of 3 and configurable wall and floor losses. The heatmap uses the strongest estimated RSSI at each sample from its selected AP set. The loss model uses broad partitions and fictional signal settings. RF and latency values are estimates.
