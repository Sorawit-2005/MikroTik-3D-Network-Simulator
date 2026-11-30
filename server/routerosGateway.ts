import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { get } from 'node:https'
import type { Plugin } from 'vite'
import type { RouterOSStatus } from '../src/providers/NetworkDataProvider'

const statusPath = '/api/routeros/status'
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const loopbackHost = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i

function readRouter(origin: URL, path: string, auth: string, ca?: Buffer): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = get(
      new URL(path, origin),
      {
        auth,
        ca,
        headers: { Accept: 'application/json' },
        rejectUnauthorized: true,
        signal: AbortSignal.timeout(4000),
      },
      async (response) => {
        try {
          if (response.statusCode !== 200) throw new Error(`HTTP ${response.statusCode}`)
          const chunks: Buffer[] = []
          let length = 0
          for await (const chunk of response) {
            length += chunk.length
            if (length > 256 * 1024) throw new Error('RouterOS response too large')
            chunks.push(chunk)
          }
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        } catch (error) {
          response.destroy()
          reject(error)
        }
      },
    )
    request.on('error', reject)
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sendStatus(response: ServerResponse, code: number, status: RouterOSStatus) {
  response.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(status))
}

export function routerosGateway(env: Record<string, string>): Plugin {
  const url = env.ROUTEROS_URL?.trim()
  const username = env.ROUTEROS_USER?.trim()
  const password = env.ROUTEROS_PASSWORD
  const caFile = env.ROUTEROS_CA_FILE?.trim()

  async function status(request: IncomingMessage, response: ServerResponse, next: () => void) {
    if (request.url?.split('?')[0] !== statusPath) return next()

    const host = request.headers.host ?? ''
    const originHeader = request.headers.origin
    const fetchSite = request.headers['sec-fetch-site']
    if (
      !loopbackAddresses.has(request.socket.remoteAddress ?? '') ||
      !loopbackHost.test(host) ||
      (originHeader && originHeader !== `http://${host}` && originHeader !== `https://${host}`) ||
      fetchSite === 'cross-site' ||
      fetchSite === 'same-site'
    ) {
      return sendStatus(response, 403, {
        connection: 'disconnected',
        message: 'Local access only.',
      })
    }

    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET')
      return sendStatus(response, 405, { connection: 'disconnected', message: 'GET required.' })
    }

    if (!url || !username || !password) {
      return sendStatus(response, 200, {
        connection: 'disconnected',
        message: 'กำหนด ROUTEROS_URL, ROUTEROS_USER และ ROUTEROS_PASSWORD ใน .env.local',
      })
    }

    try {
      const origin = new URL(url)
      if (
        origin.protocol !== 'https:' ||
        origin.username ||
        origin.password ||
        origin.pathname !== '/' ||
        origin.search ||
        origin.hash ||
        username.includes(':')
      )
        throw new Error('Invalid RouterOS configuration')

      const ca = caFile ? await readFile(caFile) : undefined
      const auth = `${username}:${password}`
      const [identity, resource, interfaces] = await Promise.all([
        readRouter(origin, '/rest/system/identity?.proplist=name', auth, ca),
        readRouter(origin, '/rest/system/resource?.proplist=version,uptime', auth, ca),
        readRouter(origin, '/rest/interface?.proplist=name,running', auth, ca),
      ])
      if (
        !isRecord(identity) ||
        typeof identity.name !== 'string' ||
        !isRecord(resource) ||
        typeof resource.version !== 'string' ||
        typeof resource.uptime !== 'string' ||
        !Array.isArray(interfaces)
      )
        throw new Error('Unexpected RouterOS response')

      sendStatus(response, 200, {
        connection: 'ready',
        telemetry: {
          identity: identity.name,
          version: resource.version,
          uptime: resource.uptime,
          interfaces: interfaces.flatMap((entry: unknown) =>
            isRecord(entry) && typeof entry.name === 'string'
              ? [{ name: entry.name, running: entry.running === 'true' || entry.running === true }]
              : [],
          ),
        },
      })
    } catch {
      sendStatus(response, 502, {
        connection: 'disconnected',
        message: 'อ่าน RouterOS ไม่สำเร็จ ตรวจ IP, HTTPS, ใบรับรอง และบัญชีสำหรับ REST API',
      })
    }
  }

  return {
    name: 'routeros-status',
    configureServer(server) {
      server.middlewares.use(status)
    },
    configurePreviewServer(server) {
      server.middlewares.use(status)
    },
  }
}
