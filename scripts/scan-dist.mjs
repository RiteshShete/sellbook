// Fails if the BUILT app (dist/) contains anything that must never be public: a key that is not the public anon key, a secret
// key, a private key block, a token or a database URL with a password. Runs after every build, including the one that is deployed
// (that build reads the repository variables, so a secret pasted into one of them would otherwise be published silently).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const DIR = process.argv[2] ?? 'dist'
if (!existsSync(DIR)) {
  console.log(`scan-dist: ${DIR}/ does not exist, nothing to scan`)
  process.exit(process.argv.includes('--skip-if-missing') ? 0 : 1)
}

const JWT = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g
const OTHER = [
  [/sb_secret_[A-Za-z0-9_-]{10,}/, 'Supabase secret key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key block'],
  [/AGE-SECRET-KEY-[A-Z0-9]+/, 'age private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{30,}/, 'GitHub fine-grained token'],
  [/\bsbp_[a-f0-9]{30,}/, 'Supabase access token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key id'],
  [/postgres(?:ql)?:\/\/[^:\s]+:[^@\s]{6,}@/, 'database URL with a password'],
]
const roleOf = (jwt) => {
  try {
    return JSON.parse(Buffer.from(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')).role
  } catch {
    return undefined
  }
}

const hits = []
let files = 0
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (['.js', '.html', '.json', '.css', '.webmanifest', '.map', '.txt'].includes(extname(p))) {
      files++
      const text = readFileSync(p, 'utf8')
      for (const jwt of text.match(JWT) ?? []) {
        const role = roleOf(jwt)
        // A JWT in a bundle must be the public anon key; anything else (a secret-role key, a user token, or an unreadable one) is a leak.
        if (role !== 'anon') hits.push(`${p}: a JWT with role "${role ?? 'unreadable'}" (only the public "anon" key may be published)`)
      }
      for (const [re, what] of OTHER) if (re.test(text)) hits.push(`${p}: ${what}`)
      if (extname(p) === '.map') hits.push(`${p}: a source map is published`)
    }
  }
}
walk(DIR)

if (hits.length) {
  console.error(`scan-dist FAILED (${hits.length}):`)
  for (const h of [...new Set(hits)]) console.error('  - ' + h)
  process.exit(1)
}
console.log(`scan-dist passed: ${files} files in ${DIR}/, only the public anon key (if any) is inside`)
