import type { NetworkMode, Topology } from '../types/network'

export interface RouterOSTelemetry {
  identity: string
  version: string
  uptime: string
  interfaces: { name: string; running: boolean }[]
}

export type RouterOSStatus =
  | { connection: 'ready'; telemetry: RouterOSTelemetry }
  | { connection: 'disconnected'; message: string }

export interface NetworkSnapshot {
  mode: NetworkMode
  connection: 'ready' | 'disconnected'
  message: string
  topology: Topology | null
  capabilities: { topology: boolean; traffic: boolean; readonly: true }
  telemetry?: RouterOSTelemetry
}

export interface NetworkDataProvider {
  readonly mode: NetworkMode
  getSnapshot(): Promise<NetworkSnapshot>
}
