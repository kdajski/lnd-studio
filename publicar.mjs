import { readFile } from 'node:fs/promises'
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env
if (!token || !/^[a-f0-9]{32}$/i.test(account || '')) {
  throw Error('Configura CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID en los secretos de GitHub Actions.')
}

const url = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/workers/scripts/lnd-studio'
async function api(path, options = {}) {
  const response = await fetch(url + path, {
    ...options, headers: { Authorization: 'Bearer ' + token }, redirect: 'error'
  })
  const data = await response.json()
  if (!response.ok || !data.success) {
    throw Error('Cloudflare HTTP ' + response.status + ' · ' + data.errors?.map(e => e.code).join(', '))
  }
  return data.result
}

async function settings() {
  const current = await api('/settings')
  if (!current.bindings?.some(b => b.type === 'd1' && b.name === 'DB')) {
    throw Error('No se encuentra la vinculación D1 llamada DB.')
  }
  return current
}

const { bindings, compatibility_date, compatibility_flags, observability } = await settings()
const body = new FormData()
body.set('metadata', JSON.stringify({
  main_module: 'worker.js', compatibility_date, compatibility_flags, observability,
  keep_bindings: [...new Set(bindings.map(b => b.type))]
}))
body.set('worker.js', new Blob([await readFile('LND-Worker.js')], {
  type: 'application/javascript+module'
}), 'worker.js')
await api('', { method: 'PUT', body })
await settings()
console.log('Worker lnd-studio actualizado con DB.')
