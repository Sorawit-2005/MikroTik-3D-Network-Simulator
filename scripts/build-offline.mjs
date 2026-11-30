import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Produce a file that the exhibit operator can open from a USB drive.
const bundle = await build({
  configFile: false,
  plugins: [react(), tailwind()],
  publicDir: false,
  base: './',
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: () => true,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const entry = bundle.output.find((file) => file.type === 'chunk' && file.isEntry)
const style = bundle.output.find((file) => file.fileName.endsWith('.css'))
const page = bundle.output.find((file) => file.fileName === 'index.html')
if (!entry || !style || !page || bundle.output.length !== 3)
  throw new Error('Offline build must contain exactly one script, stylesheet and HTML entry.')
const [favicon, interLicense, plexLicense] = await Promise.all([
  readFile('public/favicon.svg'),
  readFile('node_modules/@fontsource-variable/inter/LICENSE', 'utf8'),
  readFile('node_modules/@fontsource/ibm-plex-mono/LICENSE', 'utf8'),
])
const html = String(page.source)
  .replace(
    /<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/,
    () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link\b[^>]*rel="stylesheet"[^>]*>/, () => '<style>' + style.source + '</style>')
  .replace(
    /href="(?:\.\/|\/)favicon.svg"/,
    () => 'href="data:image/svg+xml;base64,' + Buffer.from(favicon).toString('base64') + '"',
  )
  .replace(
    '</head>',
    () => `<!-- Embedded font notices\n${interLicense}\n${plexLicense}\n-->\n</head>`,
  )
if (html.includes('src="./assets/') || html.includes('href="./assets/'))
  throw new Error('The offline exhibit still references external build assets.')
await mkdir('dist', { recursive: true })
await writeFile('dist/Open-Home.html', html)
