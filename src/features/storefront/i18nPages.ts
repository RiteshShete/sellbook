/**
 * Texts of pages that load as their own chunk (payment, sign-in, sign-up). They live apart from i18n.ts so the shop's
 * first download does not carry them. Same rules as t(): English now, `{name}` placeholders filled from the second argument.
 */
const pages = {
  'login.title': 'Sign in',
  'login.id': 'Mobile number or email',
  'login.password': 'Password',
  'login.submit': 'Sign in',
  'login.submitting': 'Signing in…',
  'login.noAccount': 'New here? Create an account',
  'login.forgot': 'Forgot password?',
  'login.idError': 'Enter a valid mobile number or email',
  'login.passwordError': 'Enter your password',
  'signup.title': 'Create your account',
  'signup.intro':
    'Order from {shop} and follow your orders. We use your name and number only to fulfil your orders.',
  'signup.name': 'Your name',
  'signup.nameError': 'Enter your name',
  'signup.phone': 'Mobile number',
  'signup.phoneError': 'Enter a valid 10-digit mobile number',
  'signup.password': 'Password (at least 8 characters)',
  'signup.consentTerms': 'I agree to the',
  'signup.consentData':
    'We share your name, number and address with this shop to fulfil your order. I agree to this, as the',
  'signup.consentError': 'Please agree to continue',
  'signup.submit': 'Create account',
  'signup.submitting': 'Creating…',
  'signup.haveAccount': 'Already have an account? Sign in',
  'signup.finishTitle': 'Finish your details',
  'signup.finishIntro':
    'Your account is ready. The shop needs your name and mobile number to deliver your order.',
  'signup.finishSubmit': 'Save and continue',
  'pay.title': 'Payment',
  'pay.confirmed': 'Payment confirmed',
  'pay.confirmedBody': 'The shop received {amount}. Thank you!',
  'pay.cod': 'Pay on delivery or pickup',
  'pay.codBody': 'Pay {amount} when you receive your order.',
  'pay.waiting': 'Waiting for the shop to confirm your payment',
  'pay.waitingBody':
    'The shop checks its own account, which can take a little while. You do not need to pay again.',
  'pay.rejected': 'Payment not received',
  'pay.rejectedBody': 'The shop could not see your payment. Reason: {reason}',
  'pay.amount': 'Amount to pay',
  'pay.to': 'Pay to {payee}',
  'pay.upiApp': 'Pay with a UPI app',
  'pay.copyUpi': 'Copy UPI ID',
  'pay.copyAmount': 'Copy the amount',
  'pay.qrAlt': 'QR code to pay {amount}',
  'pay.qrHint': 'Or scan this QR with another phone',
  'pay.manual':
    'If your UPI app does not open with the amount filled in, send {amount} to the UPI ID above by hand.',
  'pay.honest': 'Your payment is confirmed by the shop after they see it in their account.',
  'pay.paid': 'I have paid',
  'pay.tryAgain': 'I have paid, try again',
  'pay.limit': 'Please message the shop on WhatsApp about your payment.',
  'pay.online': 'Pay online',
  'pay.onlineBody':
    'Pay {amount} securely. This page updates by itself as soon as your payment goes through.',
  'pay.onlineNow': 'Pay {amount} now',
  'pay.onlineWait': 'Taking you to the payment page...',
  'pay.onlineFailed':
    'The payment page could not be opened. Try again, or pay on delivery instead.',
  'pay.codInstead': 'Pay on delivery instead',
  'pay.codInsteadTitle': 'Pay on delivery instead?',
  'pay.codInsteadBody': 'You will pay when you receive your order.',
  'pay.sheetTitle': 'Tell the shop you have paid',
  'pay.utr': 'UTR or reference number (optional)',
  'pay.utrHelp': '12 digits. You find it in your UPI app, in the payment details.',
  'pay.utrError': 'A UTR has 12 digits. Leave it empty if you do not have it.',
  'pay.send': 'Tell the shop',
  'pay.sending': 'Sending…',
} as const

export type PageStringKey = keyof typeof pages

export function tp(key: PageStringKey, vars: Record<string, string | number> = {}): string {
  return pages[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole))
}
