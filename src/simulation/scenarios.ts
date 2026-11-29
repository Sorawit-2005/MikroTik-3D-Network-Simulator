import type { PacketRequest } from '../types/network'

export const scenarios: {
  id: string
  title: string
  thai: string
  description: string
  request: PacketRequest
}[] = [
  {
    id: 'internet',
    title: 'Internet access',
    thai: 'เปิดเว็บไซต์ผ่านเราเตอร์ MikroTik',
    description:
      'Follow a student computer through the campus switches, MikroTik firewall and NAT to the Internet.',
    request: { source: 'pc-2-1', destination: 'internet', protocol: 'TCP', port: 443, bytes: 1024 },
  },
  {
    id: 'same-vlan',
    title: 'Same VLAN',
    thai: 'คอมพิวเตอร์ใน VLAN เดียวกันสื่อสารผ่านสวิตช์',
    description:
      'Two lab computers share VLAN 20. Their frames stay at Layer 2 and never pass through the router.',
    request: { source: 'pc-2-1', destination: 'pc-2-7', protocol: 'ICMP', bytes: 64 },
  },
  {
    id: 'routing',
    title: 'Inter-VLAN routing',
    thai: 'เราเตอร์ส่งข้อมูลจาก VLAN บุคลากรไปยังเซิร์ฟเวอร์',
    description:
      'A staff PC reaches the academic server over HTTPS. MikroTik routes from VLAN 30 into VLAN 50.',
    request: { source: 'pc-3-2', destination: 'server-1', protocol: 'TCP', port: 443, bytes: 1024 },
  },
  {
    id: 'wireless',
    title: 'Wireless client',
    thai: 'มือถือส่งข้อมูลผ่านจุดกระจายสัญญาณ Wi‑Fi',
    description:
      'A phone joins KU-Student, enters VLAN 20 through an access point and reaches a lab computer.',
    request: { source: 'phone-2-1', destination: 'pc-2-1', protocol: 'ICMP', bytes: 64 },
  },
  {
    id: 'blocked',
    title: 'Firewall block',
    thai: 'ไฟร์วอลล์บล็อกผู้มาเยือนที่พยายามเข้าถึงฝ่ายบริหาร',
    description:
      'A guest phone attempts to reach an admin computer. The packet stops at the MikroTik router.',
    request: {
      source: 'phone-1-1',
      destination: 'pc-4-1',
      protocol: 'TCP',
      port: 443,
      bytes: 1024,
    },
  },
  {
    id: 'cross-floor',
    title: 'Cross-floor trunk',
    thai: 'แพ็กเก็ตติดแท็ก VLAN เพื่อเดินทางข้ามชั้น',
    description: 'Student devices on floors 2 and 3 use tagged VLAN 20 on the switch trunks.',
    request: { source: 'pc-2-1', destination: 'pc-3-1', protocol: 'ICMP', bytes: 64 },
  },
]

export const services = [
  { label: 'HTTPS · TCP 443', id: 'https', protocol: 'TCP', port: 443 },
  { label: 'Ping · ICMP', id: 'ping', protocol: 'ICMP' },
  { label: 'HTTP · TCP 80', id: 'http', protocol: 'TCP', port: 80 },
  { label: 'DNS · UDP 53', id: 'dns', protocol: 'UDP', port: 53 },
  { label: 'SSH · TCP 22', id: 'ssh', protocol: 'TCP', port: 22 },
  { label: 'ARP · Layer 2', id: 'arp', protocol: 'ARP' },
] as const
