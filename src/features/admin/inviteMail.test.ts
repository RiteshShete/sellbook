import { describe, expect, it } from 'vitest'
import { buildMail, parsePayload } from '../../../supabase/functions/send-invite/mail'

const good = { email: 'asha@example.test', code: 'a1B2c3D4e5' }

describe('parsePayload (send-invite)', () => {
  it('accepts what the database sends', () => {
    expect(parsePayload(good)).toEqual(good)
  })
  it('rejects anything else', () => {
    expect(parsePayload(null)).toBeNull()
    expect(parsePayload({ ...good, code: 'short' })).toBeNull()
    expect(parsePayload({ ...good, code: 'a1B2c3D4e!' })).toBeNull()
    expect(parsePayload({ ...good, email: 'no-at-sign' })).toBeNull()
    expect(parsePayload({ ...good, email: 'a@b.test, evil@c.test' })).toBeNull()
  })
})

describe('buildMail (send-invite)', () => {
  it('shows the code and a link that opens the set-up page with the code filled in', () => {
    const mail = buildMail(good, 'https://example.test/sellbook/')
    expect(mail.subject).toBe('Your Sellbook invite code')
    expect(mail.text).toContain('a1B2c3D4e5')
    expect(mail.text).toContain('https://example.test/sellbook/create-shop?code=a1B2c3D4e5')
    expect(mail.html).toContain('href="https://example.test/sellbook/create-shop?code=a1B2c3D4e5"')
  })
})
