import { z } from 'zod'

/**
 * Everything named VITE_* is published inside the app, so the key here must be the PUBLIC one. A secret key pasted here by mistake
 * would be readable by every visitor: refuse it (never echoing the value).
 */
export function secretKeyProblem(key: string): string | null {
  if (key.startsWith('sb_secret_')) return 'is a SECRET key. Use the public anon (publishable) key'
  const payload = key.startsWith('eyJ') ? key.split('.')[1] : undefined
  if (payload) {
    try {
      const role: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role
      if (typeof role === 'string' && role !== 'anon') return `has the role "${role}". Use the public anon key`
    } catch {
      /* not decodable: leave it to the length check */
    }
  }
  return null
}

const EnvSchema = z.object({
  VITE_SUPABASE_URL: z.string().url('must be a full URL, e.g. https://abc.supabase.co'),
  VITE_SUPABASE_ANON_KEY: z
    .string()
    .min(20, 'looks too short to be an anon key')
    .superRefine((key, ctx) => {
      const problem = secretKeyProblem(key)
      if (problem) ctx.addIssue({ code: 'custom', message: problem })
    }),
})

export type Env = z.infer<typeof EnvSchema>

export type EnvResult = { ok: true; env: Env } | { ok: false; problems: string[] }

/** Validates raw env values (pass `import.meta.env`). Never throws. */
export function parseEnv(raw: Record<string, unknown>): EnvResult {
  const parsed = EnvSchema.safeParse(raw)
  if (parsed.success) return { ok: true, env: parsed.data }
  const problems = parsed.error.issues.map((issue) => {
    const key = String(issue.path[0] ?? 'env')
    const missing = raw[key] === undefined || raw[key] === ''
    return `${key}: ${missing ? 'is missing' : issue.message}`
  })
  return { ok: false, problems }
}
