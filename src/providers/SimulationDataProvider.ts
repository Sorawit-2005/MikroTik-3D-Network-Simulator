import { createTopology } from '../config/topology'
import type { RfSettings } from '../simulation/wireless'
import type { NetworkDataProvider, NetworkSnapshot } from './NetworkDataProvider'

export class SimulationDataProvider implements NetworkDataProvider {
  readonly mode = 'simulation' as const

  getTopology(rf?: RfSettings, offline?: string[], restricted?: boolean) {
    return createTopology(rf, offline, restricted)
  }

  async getSnapshot(): Promise<NetworkSnapshot> {
    return {
      mode: this.mode,
      connection: 'ready',
      message: 'Local simulation ready',
      topology: this.getTopology(),
      capabilities: { topology: true, traffic: true, readonly: true },
    }
  }
}
