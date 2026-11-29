import {
  Box,
  Cloud,
  Laptop,
  Network,
  Printer,
  Radio,
  Router,
  Server,
  Smartphone,
  type LucideIcon,
} from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import type { DeviceType } from '../types/network'

export const deviceIcons: Record<DeviceType, LucideIcon> = {
  router: Router,
  'core-switch': Network,
  'access-switch': Network,
  'access-point': Radio,
  desktop: Box,
  laptop: Laptop,
  smartphone: Smartphone,
  server: Server,
  printer: Printer,
  internet: Cloud,
}

export function IconButton({
  icon: Icon,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon
  label: string
}) {
  return (
    <button type="button" className="icon-button" title={label} aria-label={label} {...props}>
      <Icon size={17} />
    </button>
  )
}

export function scrollToCampus() {
  requestAnimationFrame(() =>
    document.getElementById('campus-scene')?.scrollIntoView?.({ block: 'start' }),
  )
}

export function scrollToCampusOnMobile() {
  if (window.innerWidth <= 740) scrollToCampus()
}

export function focusComposer() {
  requestAnimationFrame(() => {
    document.getElementById('simulation-lab')?.scrollIntoView?.({ block: 'start' })
    document.getElementById('packet-message')?.focus({ preventScroll: true })
  })
}

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="switch-line">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true" />
    </label>
  )
}
