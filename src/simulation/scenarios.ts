import type { PacketRequest } from '../types/network'

export interface Scenario {
  id: string
  title: string
  thai: string
  description: string
  request: PacketRequest
  vlan?: number
}

export const scenarios: Scenario[] = [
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
    thai: 'ทดลอง Guest ไปฝ่ายบริหารตามกฎ Firewall ที่เปิดไว้',
    description:
      'A guest phone reaches Admin by default. Enable the Firewall demonstration or add a block rule to stop it.',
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
  {
    id: 'inbound',
    title: 'Inbound HTTPS',
    thai: 'เครื่องภายนอกเข้าบริการ HTTPS ของมหาวิทยาลัย',
    description:
      'Open TCP/443 for Academic Server in Firewall to allow this request through destination NAT.',
    request: {
      source: 'internet',
      destination: 'server-1',
      protocol: 'TCP',
      port: 443,
      bytes: 1024,
    },
  },
  {
    id: 'inbound-block',
    title: 'Inbound blocked',
    thai: 'ไฟร์วอลล์ปิดกั้นบริการที่ไม่ได้เปิดให้ภายนอก',
    description: 'An external request to a non-published service is denied at the MikroTik router.',
    request: {
      source: 'internet',
      destination: 'server-1',
      protocol: 'TCP',
      port: 22,
      bytes: 1024,
    },
  },
]

export const vlanScenarios: Scenario[] = [
  { vlan: 10, name: 'ผู้มาเยือน', source: 'phone-1-1', destination: 'laptop-1-1' },
  { vlan: 20, name: 'นักศึกษา', source: 'pc-2-1', destination: 'pc-2-7' },
  { vlan: 30, name: 'บุคลากร', source: 'pc-3-2', destination: 'pc-3-3' },
  { vlan: 40, name: 'ฝ่ายบริหาร', source: 'pc-4-1', destination: 'pc-4-2' },
  { vlan: 50, name: 'เซิร์ฟเวอร์', source: 'server-1', destination: 'server-2' },
  { vlan: 60, name: 'อุปกรณ์ IoT', source: 'printer-2-1', destination: 'printer-3-1' },
  { vlan: 99, name: 'จัดการเครือข่าย', source: 'core', destination: 'switch-3' },
].map(({ vlan, name, source, destination }) => ({
  id: 'vlan-' + vlan,
  vlan,
  title: 'VLAN ' + vlan,
  thai: 'สาธิตการส่งข้อมูลในเครือข่าย' + name,
  description: 'Trace local switching between two devices that share VLAN ' + vlan + '.',
  request: { source, destination, protocol: 'ICMP', bytes: 64 },
}))

export const allScenarios = [...scenarios, ...vlanScenarios]

export const services = [
  {
    label: 'ข้อความ · UDP 5000',
    id: 'message',
    protocol: 'UDP',
    port: 5000,
    description: 'ส่งข้อความและเปิดอ่านที่กล่องผู้รับ ใช้ได้ในตึกและออกอินเทอร์เน็ตตามกฎที่เลือก',
  },
  {
    label: 'HTTPS · TCP 443',
    id: 'https',
    protocol: 'TCP',
    port: 443,
    description: 'จำลองคำขอเว็บแบบเข้ารหัส และดูเส้นทางคำตอบกลับ',
  },
  {
    label: 'Ping · ICMP',
    id: 'ping',
    protocol: 'ICMP',
    description: 'ทดสอบว่าแพ็กเก็ตไปถึงเครื่องปลายทางได้หรือไม่',
  },
  {
    label: 'HTTP · TCP 80',
    id: 'http',
    protocol: 'TCP',
    port: 80,
    description: 'จำลองคำขอเว็บแบบไม่เข้ารหัส',
  },
  {
    label: 'DNS · UDP 53',
    id: 'dns',
    protocol: 'UDP',
    port: 53,
    description: 'จำลองคำถามชื่อเว็บไซต์เพื่อหา IP ของเว็บไซต์',
  },
  {
    label: 'SSH · TCP 22',
    id: 'ssh',
    protocol: 'TCP',
    port: 22,
    description: 'จำลองการเชื่อมต่อจัดการเครื่องระยะไกล',
  },
  {
    label: 'ARP · Layer 2',
    id: 'arp',
    protocol: 'ARP',
    description: 'ค้นหา MAC ของเครื่องใน VLAN เดียวกัน เฟรม ARP อยู่ภายใน VLAN นั้น',
  },
] as const
