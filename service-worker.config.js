import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

/** Plugin Vite : écrit dist/sw.js avec la liste et l'empreinte de tous les fichiers du build. */
export default function serviceWorker() {
  let outDir
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const files = Object.fromEntries(
        readdirSync(outDir, { recursive: true })
          .map((name) => join(outDir, name))
          .filter((path) => statSync(path).isFile() && path !== join(outDir, 'sw.js'))
          .sort()
          .map((path) => [
            relative(outDir, path).split(sep).join('/'),
            `sha256-${createHash('sha256').update(readFileSync(path)).digest('base64')}`,
          ]),
      )
      const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8')
      const list = JSON.stringify(files, null, 2)
      const version = createHash('sha256').update(list).update(source).digest('hex').slice(0, 12)
      writeFileSync(join(outDir, 'sw.js'), `const VERSION = '${version}'\nconst FILES = ${list}\n\n${source}`)
    },
  }
}
