import { describe, expect, it, vi } from 'vitest'
import { createTopology } from '../src/config/topology'
import { payloadBytes, simulate } from '../src/simulation/engine'
import { useSimulator } from '../src/stores/simulator'
import type { PacketRequest } from '../src/types/network'

const topology = createTopology()
const store = useSimulator.getState
function finish() {
  for (let i = 0; i < 24 && store().playback !== 'complete'; i++) store().next(true)
  expect(store().playback).toBe('complete')
  return store().result!
}

describe('Open Home device delivery', () => {
  it('draws from all devices for both ends of Auto without restarting the camera', () => {
    store().reset()
    store().setMode('auto')
    const random = vi.spyOn(Math, 'random')
    try {
      const devices = store().topology.devices
      const revision = store().cameraRevision
      for (let index = 0; index < devices.length; index++) {
        const target = (index + 1) % devices.length
        const peerIndex = target > index ? target - 1 : target
        random
          .mockReturnValueOnce((index + 0.5) / devices.length)
          .mockReturnValueOnce((peerIndex + 0.5) / (devices.length - 1))
        store().runAuto()
        expect(store().request).toMatchObject({
          source: devices[index].id,
          destination: devices[target].id,
        })
        expect(store().cameraRevision).toBe(revision)
        expect(store().mode).toBe('auto')
      }
    } finally {
      random.mockRestore()
      store().reset()
    }
  })
  it('sends a distinct message and receives a reply at every address in the exhibit', () => {
    for (const device of topology.devices) {
      store().reset()
      if (device.type === 'internet')
        store().addPublished({ device: 'server-1', protocol: 'TCP', port: 443 })
      store().compose(device.id)
      const message = 'ทักทายจาก ' + device.id
      store().setRequest({ payload: message, bytes: payloadBytes(message) })
      store().run()
      expect(store().history).toHaveLength(0)
      const result = finish()
      expect(result, device.name).toMatchObject({
        status: 'delivered',
        request: { source: device.id, payload: message },
      })
      expect(result.hops.at(-1)?.device).toBe(result.request.destination)
      store().prepareReply(result)
      store().setRequest({ payload: 'ได้รับแล้ว', bytes: 64 })
      store().run()
      const reply = finish()
      expect(reply, device.name).toMatchObject({
        status: 'delivered',
        request: { destination: device.id, payload: 'ได้รับแล้ว' },
      })
      expect(store().history).toHaveLength(2)
      store().replay()
      finish()
      expect(store().history).toHaveLength(2)
    }
  })
  it('validates the return flow against the delivered tuple and the current topology', () => {
    const outbound: PacketRequest = {
      source: 'phone-2-1',
      destination: 'internet',
      protocol: 'TCP',
      port: 443,
      bytes: 64,
    }
    const sent = simulate(topology, outbound)
    const reverse = { ...outbound, source: outbound.destination, destination: outbound.source }
    expect(simulate(topology, reverse).status).toBe('blocked')
    expect(simulate(topology, reverse, sent)).toMatchObject({
      status: 'delivered',
      establishedReply: true,
      rule: 'Established reply',
    })
    expect(simulate(topology, { ...reverse, destination: 'pc-2-1' }, sent).status).toBe('blocked')
    expect(simulate(topology, { ...reverse, port: 22 }, sent).status).toBe('blocked')
    expect(simulate(createTopology(undefined, ['phone-2-1']), reverse, sent).status).toBe(
      'unreachable',
    )
  })
  it('enforces the UTF-8 payload limit including multi-byte text', () => {
    const message: PacketRequest = {
      source: 'pc-2-1',
      destination: 'phone-2-1',
      protocol: 'UDP',
      port: 5000,
      bytes: 512,
      payload: 'ก'.repeat(171),
    }
    expect(simulate(topology, message).status).toBe('invalid')
    expect(simulate(topology, { ...message, payload: 'ก'.repeat(170) }).status).toBe('delivered')
  })
})
