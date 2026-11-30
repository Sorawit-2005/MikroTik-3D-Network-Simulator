import type { NetworkDataProvider, NetworkSnapshot, RouterOSStatus } from './NetworkDataProvider'

export class MikroTikDataProvider implements NetworkDataProvider {
  readonly mode = 'live' as const

  async getSnapshot(): Promise<NetworkSnapshot> {
    const snapshot: NetworkSnapshot = {
      mode: this.mode,
      connection: 'disconnected',
      message: 'เปิดเว็บผ่านเซิร์ฟเวอร์ของโปรเจกต์เพื่ออ่านสถานะ RouterOS',
      topology: null,
      capabilities: { topology: false, traffic: false, readonly: true },
    }
    if (typeof window === 'undefined' || window.location.protocol === 'file:') return snapshot

    try {
      const response = await fetch('/api/routeros/status', {
        signal: AbortSignal.timeout(6000),
      })
      const status: RouterOSStatus = await response.json()
      if (response.ok && status.connection === 'ready') {
        return { ...snapshot, ...status, message: 'อ่านสถานะล่าสุดจาก RouterOS ในแล็บแล้ว' }
      }
      if (status.connection === 'disconnected') return { ...snapshot, message: status.message }
    } catch {
      // Static deployments have no local RouterOS endpoint.
    }

    return snapshot
  }
}
