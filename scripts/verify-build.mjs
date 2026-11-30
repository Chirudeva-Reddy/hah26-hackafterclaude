import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { open, readdir, rename } from 'node:fs/promises'
import { join } from 'node:path'

const dist = new URL('../dist/', import.meta.url)
const manifest = new URL('asset-integrity.json', dist)
const temporary = new URL('asset-integrity.tmp', dist)
const files = ['index.html', ...(await readdir(new URL('assets/', dist), {withFileTypes: true}))
  .filter(entry => entry.isFile())
  .map(entry => 'assets/' + entry.name)].sort()
if (!files.some(name => name.endsWith('.js'))) throw new Error('The frontend build has no JavaScript assets.')

const hashes = {}
for (const name of files) {
  const asset = new URL(name, dist)
  const file = await open(asset, 'r+')
  try {
    const bytes = await file.readFile()
    if (!bytes.some(byte => byte !== 0)) throw new Error(name + ' has no usable data.')
    if (name.endsWith('.js')) {
      const checked = spawnSync(process.execPath, ['--check', join('dist', name)], {stdio: 'inherit'})
      if (checked.error || checked.status !== 0) throw new Error(name + ' is invalid JavaScript.')
    }
    await file.sync()
    hashes[name] = createHash('sha256').update(bytes).digest('hex')
  } finally {
    await file.close()
  }
}

const file = await open(temporary, 'w')
try {
  await file.writeFile(JSON.stringify(hashes))
  await file.sync()
} finally {
  await file.close()
}
await rename(temporary, manifest)
console.log(`Verified and flushed ${files.length} frontend files.`)
