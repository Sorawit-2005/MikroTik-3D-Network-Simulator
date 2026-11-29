import type { NetworkMode, Topology } from '../types/network'

export interface NetworkSnapshot {
  mode: NetworkMode
  connection: 'ready' | 'disconnected'
  message: string
  topology: Topology | null
  capabilities: { topology: boolean; traffic: boolean; readonly: true }
}

export interface NetworkDataProvider {
  readonly mode: NetworkMode
  getSnapshot(): Promise<NetworkSnapshot>
}
