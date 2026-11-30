import type { Device, NetworkLink, PacketHop, PacketResult, Topology } from '../types/network'

export const vlanNames: Record<number, string> = {
  10: 'ผู้มาเยือน',
  20: 'นักศึกษา',
  30: 'บุคลากร',
  40: 'ฝ่ายบริหาร',
  50: 'เซิร์ฟเวอร์',
  60: 'อุปกรณ์ IoT',
  99: 'จัดการเครือข่าย',
}

export const flowIntros: Record<string, string> = {
  internet: 'คอมพิวเตอร์ส่งข้อมูลผ่านสวิตช์ในตึก แล้ว MikroTik พาออกสู่อินเทอร์เน็ต',
  inbound: 'เครื่องภายนอกขอ HTTPS ผ่าน WAN โดย MikroTik ตรวจบริการขาเข้าที่เปิดไว้',
  'inbound-block': 'เครื่องภายนอกขอใช้บริการที่ไม่ได้เปิดไว้ ไฟร์วอลล์ของ MikroTik จึงหยุดข้อมูลก่อนเข้าตึก',
  'same-vlan': 'เครื่องสองเครื่องในเครือข่ายนักศึกษาส่งข้อมูลถึงกันผ่านสวิตช์ชั้นเดียวกัน',
  routing: 'MikroTik ส่งข้อมูลจากเครือข่ายบุคลากรไปยังเครือข่ายเซิร์ฟเวอร์',
  wireless: 'มือถือส่งข้อมูลทาง Wi-Fi ไปยังจุดกระจายสัญญาณ ก่อนส่งต่อผ่านสาย',
  blocked: 'ผู้มาเยือนส่งหาฝ่ายบริหาร โดย MikroTik ตรวจตามกฎที่เปิดไว้',
  'cross-floor': 'สวิตช์ส่งข้อมูลนักศึกษาข้ามชั้นผ่านสายรวมที่ยังคงหมายเลข VLAN เดิม',
}

const roles: Record<Device['type'], string> = {
  router: 'เราเตอร์ MikroTik',
  'core-switch': 'สวิตช์กลาง',
  'access-switch': 'สวิตช์ประจำชั้น',
  'access-point': 'จุดกระจาย Wi-Fi',
  desktop: 'คอมพิวเตอร์',
  laptop: 'โน้ตบุ๊ก',
  smartphone: 'มือถือ',
  server: 'เซิร์ฟเวอร์',
  printer: 'เครื่องพิมพ์',
  internet: 'อินเทอร์เน็ต',
}

export function deviceRole(device?: Pick<Device, 'type'>) {
  return device ? roles[device.type] : 'อุปกรณ์'
}

export function hopColor(hop: PacketHop, topology: Topology) {
  return hop.action === 'drop'
    ? '#ff5b79'
    : (topology.vlans.find(({ id }) => id === hop.vlan)?.color ?? '#a5eefc')
}

export function describeStep(hop: PacketHop, link?: NetworkLink) {
  if (hop.action === 'drop')
    return hop.detail.startsWith('Blocked by ') || hop.detail.startsWith('ถูกบล็อกตามกฎ ')
      ? 'กฎบล็อกหยุดข้อมูลที่อุปกรณ์นี้'
      : 'หยุดข้อมูลที่จุดนี้'
  if (hop.action === 'deliver') return 'ข้อมูลถึงปลายทาง'
  if (hop.action === 'route' && hop.detail.includes('Established reply'))
    return 'MikroTik ส่งคำตอบกลับตามการเชื่อมต่อเดิม'
  if (hop.action === 'route' && hop.detail.includes('destination NAT'))
    return 'MikroTik เปลี่ยน IP ไปยังเครื่องที่เปิดบริการ'
  if (hop.action === 'route')
    return hop.vlan ? 'MikroTik ส่งต่อไปอีกเครือข่าย' : 'MikroTik เตรียมส่งข้อมูลออกอินเทอร์เน็ต'
  if (!hop.from) return 'เครื่องต้นทางเตรียมส่งข้อมูล'
  if (link?.kind === 'wan')
    return hop.detail.startsWith('Inbound')
      ? 'ข้อมูลจากภายนอกเข้าถึง MikroTik ผ่าน WAN'
      : 'ส่งต่อข้อมูลออกสู่ภายนอกผ่าน WAN'
  if (link?.kind === 'wireless') return 'ส่งข้อมูลผ่าน Wi-Fi'
  if (link?.kind === 'trunk') return 'ส่งต่อผ่านสายรวมที่ระบุ VLAN'
  return 'ส่งข้อมูลผ่านสาย LAN'
}

export const outcomeThai: Record<PacketResult['status'], string> = {
  delivered: 'ส่งถึงปลายทาง',
  blocked: 'ข้อมูลถูกบล็อก',
  unreachable: 'เส้นทางไปไม่ถึงปลายทาง',
  invalid: 'ตรวจสอบต้นทางและปลายทาง',
}
