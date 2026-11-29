import type { NetworkDataProvider, NetworkSnapshot } from './NetworkDataProvider'

export class MikroTikDataProvider implements NetworkDataProvider {
  readonly mode = 'live' as const

  async getSnapshot(): Promise<NetworkSnapshot> {
    return {
      mode: this.mode,
      connection: 'disconnected',
      message:
        'Live mode is disconnected. A server-side RouterOS gateway and a configured router are required.',
      topology: null,
      capabilities: { topology: false, traffic: false, readonly: true },
    }
  }
}
