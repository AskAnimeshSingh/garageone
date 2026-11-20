import fs from 'node:fs'
import path from 'node:path'

const apiEnv = path.resolve('api/.env')
const webEnv = path.resolve('.env')

function upsert(file, key, value) {
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  const re = new RegExp(`^${key}=.*$`, 'm')
  if (re.test(text)) {
    text = text.replace(re, `${key}=${value}`)
  } else {
    if (text && !text.endsWith('\n')) text += '\n'
    text += `${key}=${value}\n`
  }
  fs.writeFileSync(file, text)
  console.log('set', file, key)
}

upsert(apiEnv, 'FRONTEND_URL', 'http://localhost:5174')
upsert(
  apiEnv,
  'CORS_ORIGINS',
  'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174',
)
upsert(webEnv, 'VITE_API_URL', 'http://localhost:3000')

console.log('done')
