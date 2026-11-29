// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/app/App'
import { useSimulator } from '../src/stores/simulator'

vi.mock('../src/scene/NetworkScene', () => ({ default: () => <div data-testid="campus-canvas" /> }))

beforeEach(() => {
  useSimulator.getState().reset()
  useSimulator.getState().setView('overview')
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

describe('Campus dashboard', () => {
  it('UI-001 selects floor 2', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'F2' }))
    expect(screen.getByRole('button', { name: 'F2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('F2 · Computer Labs')).toBeVisible()
  })
  it('UI-002 inspects device metadata and VLAN ports', async () => {
    render(<App />)
    const inspector = within(screen.getByRole('complementary', { name: 'Device inspector' }))
    await userEvent.selectOptions(inspector.getByLabelText('Selected device'), 'server-1')
    expect(inspector.getByText('Academic Server', { selector: 'strong' })).toBeVisible()
    expect(inspector.getByText('192.168.50.10')).toBeVisible()
    await userEvent.click(inspector.getByRole('button', { name: 'Interfaces 1' }))
    expect(inspector.getByText('Untagged · 50 · PVID 50')).toBeVisible()
  })
  it('UI-003 highlights the selected VLAN', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'VLANs' }))
    await user.click(screen.getByRole('button', { name: /20 · Student/ }))
    expect(useSimulator.getState().scene.vlan).toBe(20)
    expect(screen.getByText('VLAN 20', { selector: '.floor-filter' })).toBeVisible()
  })
  it('UI-004 pauses and steps packet playback', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Send packet' }))
    await user.click(screen.getByRole('button', { name: 'Pause packet' }))
    expect(useSimulator.getState().playback).toBe('paused')
    await user.click(screen.getByRole('button', { name: 'Step one hop' }))
    expect(useSimulator.getState().hopIndex).toBe(1)
    expect(useSimulator.getState().playback).toBe('paused')
  })
  it('UI-005 resets packet history, floor, scene and playback', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Firewall block' }))
    expect(
      screen.getByText('Blocked by Guest network isolation at the MikroTik router.', {
        selector: '.result-banner span',
      }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'F3' }))
    await user.click(screen.getByRole('button', { name: 'Reset simulation' }))
    expect(screen.getByRole('button', { name: 'All floors' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Play packet' })).toBeDisabled()
    expect(useSimulator.getState().history).toHaveLength(0)
  })
})
