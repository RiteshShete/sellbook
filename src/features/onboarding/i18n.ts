import { useState } from 'react'

/**
 * Onboarding text in three languages. English is the source of truth; the Marathi and Hindi wording is a DRAFT
 * until the owner has reviewed it. `{n}` style placeholders are filled by `fill`.
 */
const en = {
  'lang.label': 'Language',
  'page.title': 'Get set up',
  'page.intro': 'A few steps and your shop is ready for customers. Do them in any order.',
  progress: '{done} of {total} done',
  'step.optional': 'Optional',
  'step.done': 'Done',
  'step.open': 'Open',
  'step.pay': 'A way for customers to pay',
  'step.pay.hint': 'Add your UPI ID and name in Settings, or keep pay on delivery on.',
  'step.product': 'Add your first product',
  'step.product.hint': 'A name, a size and a price. Add a picture and say if it is food.',
  'step.whatsapp': 'Add your WhatsApp number',
  'step.whatsapp.hint': 'Customers use it to message you about an order.',
  'step.email': 'Confirm your recovery email',
  'step.email.hint': 'So you can get back in if you forget your password.',
  'step.look': 'Choose colours and fonts',
  'step.look.hint': 'Give your shop page its own look. You can change it any time.',
  'step.publish': 'Publish your shop',
  'step.publish.hint': 'Switch it on so customers can order. Then share the link.',
  'step.order': 'Take your first order',
  'step.order.hint': 'Add one yourself, or wait for a customer.',
  'all.title': 'You are ready for customers',
  'all.body':
    'Your shop is live. Share the link below on WhatsApp and put the QR poster where customers can see it.',
  'all.today': 'Go to Today',
  'card.title': 'Finish setting up',
  'card.next': 'Next: {step}',
  'card.continue': 'Continue',
  'card.hide': 'Hide',
  'next.link': 'Next step: {step}',
  'tip.hide': 'Got it',
  'tip.newOrder':
    'Add the customer, pick what they ordered and save. Every status change can be undone.',
  'tip.orders':
    'An order goes New, Ready, Delivered. Open one to make the bill, share it on WhatsApp and mark it paid.',
  'plan.title': 'Your plan',
  'plan.trial': 'Free trial: {days} left.',
  'plan.paid': '{plan} plan.',
  'plan.limits.month': 'Up to {orders} orders a month and {products} products.',
  'plan.limits.total': 'Up to {orders} orders and {products} products during the trial.',
  'plan.any': 'any number of',
  'plan.link': 'See plans',
  'stay.title': 'Stay in the loop',
  'stay.install': 'Add Sellbook to your home screen so it opens like an app.',
  'stay.installButton': 'Add to home screen',
  'stay.installIphone': 'On an iPhone: tap Share, then Add to Home Screen.',
  'help.title': 'Help',
  'help.start': 'Go to the Get set up steps',
  'help.language': 'Select the preferred language',
  'help.contact': 'Contact Us',
  'help.contactNote': 'Talk to our support team.',
}

const mr: typeof en = {
  'lang.label': 'भाषा',
  'page.title': 'सुरुवात करा',
  'page.intro': 'काही पायऱ्या आणि तुमचे दुकान ग्राहकांसाठी तयार. कोणत्याही क्रमाने करा.',
  progress: '{total} पैकी {done} पूर्ण',
  'step.optional': 'ऐच्छिक',
  'step.done': 'पूर्ण',
  'step.open': 'उघडा',
  'step.pay': 'ग्राहकांना पैसे देण्याचा मार्ग',
  'step.pay.hint': 'सेटिंग्जमध्ये तुमचा UPI आयडी आणि नाव भरा, किंवा डिलिव्हरीवर पैसे चालू ठेवा.',
  'step.product': 'तुमचा पहिला पदार्थ जोडा',
  'step.product.hint': 'नाव, आकार आणि किंमत. फोटो जोडा आणि तो खाद्यपदार्थ आहे का ते सांगा.',
  'step.whatsapp': 'तुमचा WhatsApp नंबर जोडा',
  'step.whatsapp.hint': 'ऑर्डरबद्दल ग्राहक याच नंबरवर संदेश पाठवतात.',
  'step.email': 'तुमचा रिकव्हरी ईमेल पक्का करा',
  'step.email.hint': 'पासवर्ड विसरल्यास पुन्हा आत येता यावे म्हणून.',
  'step.look': 'रंग आणि फॉन्ट निवडा',
  'step.look.hint': 'तुमच्या दुकानाच्या पानाला स्वतःचा लुक द्या. कधीही बदलता येतो.',
  'step.publish': 'तुमचे दुकान प्रकाशित करा',
  'step.publish.hint': 'ग्राहकांना ऑर्डर करता यावी म्हणून ते चालू करा. मग लिंक शेअर करा.',
  'step.order': 'पहिली ऑर्डर घ्या',
  'step.order.hint': 'स्वतः एक जोडा, किंवा ग्राहकाची वाट पहा.',
  'all.title': 'तुम्ही ग्राहकांसाठी तयार आहात',
  'all.body':
    'तुमचे दुकान चालू आहे. खालील लिंक WhatsApp वर शेअर करा आणि QR पोस्टर ग्राहकांना दिसेल अशा ठिकाणी लावा.',
  'all.today': 'आजच्या पानावर जा',
  'card.title': 'सुरुवात पूर्ण करा',
  'card.next': 'पुढे: {step}',
  'card.continue': 'पुढे चला',
  'card.hide': 'लपवा',
  'next.link': 'पुढची पायरी: {step}',
  'tip.hide': 'समजले',
  'tip.newOrder':
    'ग्राहक जोडा, त्यांनी काय मागवले ते निवडा आणि सेव्ह करा. प्रत्येक स्टेटस बदल मागे घेता येतो.',
  'tip.orders':
    'ऑर्डर नवीन, तयार, दिली अशी पुढे जाते. एक उघडून बिल बनवा, WhatsApp वर शेअर करा आणि पैसे मिळाले म्हणून चिन्हांकित करा.',
  'plan.title': 'तुमचा प्लॅन',
  'plan.trial': 'मोफत ट्रायल: {days} बाकी.',
  'plan.paid': '{plan} प्लॅन.',
  'plan.limits.month': 'महिन्याला {orders} ऑर्डर आणि {products} पदार्थ.',
  'plan.limits.total': 'ट्रायलमध्ये {orders} ऑर्डर आणि {products} पदार्थ.',
  'plan.any': 'कितीही',
  'plan.link': 'प्लॅन पहा',
  'stay.title': 'माहिती मिळत राहा',
  'stay.install': 'Sellbook होम स्क्रीनवर जोडा म्हणजे ते अॅपसारखे उघडेल.',
  'stay.installButton': 'होम स्क्रीनवर जोडा',
  'stay.installIphone': 'आयफोनवर: शेअर दाबा, मग होम स्क्रीनवर जोडा.',
  'help.title': 'मदत',
  'help.start': 'सुरुवातीच्या पायऱ्यांवर जा',
  'help.language': 'पसंतीची भाषा निवडा',
  'help.contact': 'संपर्क करा',
  'help.contactNote': 'आमच्या सपोर्ट टीमशी बोला.',
}

const hi: typeof en = {
  'lang.label': 'भाषा',
  'page.title': 'शुरुआत करें',
  'page.intro': 'कुछ कदम और आपकी दुकान ग्राहकों के लिए तैयार। किसी भी क्रम में करें।',
  progress: '{total} में से {done} पूरे',
  'step.optional': 'वैकल्पिक',
  'step.done': 'पूरा',
  'step.open': 'खोलें',
  'step.pay': 'ग्राहकों के पैसे देने का तरीका',
  'step.pay.hint': 'सेटिंग्स में अपना UPI आईडी और नाम डालें, या डिलीवरी पर भुगतान चालू रखें।',
  'step.product': 'अपना पहला प्रोडक्ट जोड़ें',
  'step.product.hint': 'नाम, साइज़ और कीमत। फोटो जोड़ें और बताएं कि यह खाने की चीज़ है या नहीं।',
  'step.whatsapp': 'अपना WhatsApp नंबर जोड़ें',
  'step.whatsapp.hint': 'ऑर्डर के बारे में ग्राहक इसी नंबर पर संदेश भेजते हैं।',
  'step.email': 'अपना रिकवरी ईमेल पक्का करें',
  'step.email.hint': 'ताकि पासवर्ड भूलने पर आप फिर अंदर आ सकें।',
  'step.look': 'रंग और फ़ॉन्ट चुनें',
  'step.look.hint': 'अपनी दुकान के पेज को अपना लुक दें। कभी भी बदल सकते हैं।',
  'step.publish': 'अपनी दुकान प्रकाशित करें',
  'step.publish.hint': 'इसे चालू करें ताकि ग्राहक ऑर्डर कर सकें। फिर लिंक शेयर करें।',
  'step.order': 'पहला ऑर्डर लें',
  'step.order.hint': 'खुद एक जोड़ें, या ग्राहक का इंतज़ार करें।',
  'all.title': 'आप ग्राहकों के लिए तैयार हैं',
  'all.body':
    'आपकी दुकान चालू है। नीचे दिया लिंक WhatsApp पर शेयर करें और QR पोस्टर ऐसी जगह लगाएं जहां ग्राहक देख सकें।',
  'all.today': 'आज के पेज पर जाएं',
  'card.title': 'शुरुआत पूरी करें',
  'card.next': 'अगला: {step}',
  'card.continue': 'आगे बढ़ें',
  'card.hide': 'छिपाएं',
  'next.link': 'अगला कदम: {step}',
  'tip.hide': 'समझ गया',
  'tip.newOrder':
    'ग्राहक जोड़ें, उन्होंने जो मंगाया वह चुनें और सेव करें। हर स्टेटस बदलाव वापस लिया जा सकता है।',
  'tip.orders':
    'ऑर्डर नया, तैयार, डिलीवर होता है। एक खोलकर बिल बनाएं, WhatsApp पर शेयर करें और पैसे मिलने पर चिह्नित करें।',
  'plan.title': 'आपका प्लान',
  'plan.trial': 'मुफ़्त ट्रायल: {days} बाकी।',
  'plan.paid': '{plan} प्लान।',
  'plan.limits.month': 'महीने में {orders} ऑर्डर और {products} प्रोडक्ट।',
  'plan.limits.total': 'ट्रायल में {orders} ऑर्डर और {products} प्रोडक्ट।',
  'plan.any': 'कितने भी',
  'plan.link': 'प्लान देखें',
  'stay.title': 'जुड़े रहें',
  'stay.install': 'Sellbook को होम स्क्रीन पर जोड़ें ताकि यह ऐप की तरह खुले।',
  'stay.installButton': 'होम स्क्रीन पर जोड़ें',
  'stay.installIphone': 'आईफ़ोन पर: शेयर दबाएं, फिर होम स्क्रीन पर जोड़ें।',
  'help.title': 'मदद',
  'help.start': 'शुरुआत के कदमों पर जाएं',
  'help.language': 'पसंदीदा भाषा चुनें',
  'help.contact': 'संपर्क करें',
  'help.contactNote': 'हमारी सपोर्ट टीम से बात करें।',
}

export type OnbKey = keyof typeof en
export const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'mr', label: 'मराठी' },
  { value: 'hi', label: 'हिन्दी' },
] as const
export type Lang = (typeof LANGS)[number]['value']
export const DICTIONARIES: Record<Lang, Record<OnbKey, string>> = { en, mr, hi }

const STORE = 'sellbook.onbLang'

function readLang(): Lang {
  try {
    const v = localStorage.getItem(STORE)
    return v === 'mr' || v === 'hi' ? v : 'en'
  } catch {
    return 'en'
  }
}

/** Fill `{name}` placeholders. */
export function fill(text: string, values?: Record<string, string | number>): string {
  return values ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? '')) : text
}

/** The chosen language (kept on this phone) and a `t()` for it. */
export function useOnbLang() {
  const [lang, setLangState] = useState<Lang>(readLang)
  const setLang = (l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(STORE, l)
    } catch {
      /* private window: the choice just lasts until the page closes */
    }
  }
  const t = (key: OnbKey, values?: Record<string, string | number>) =>
    fill(DICTIONARIES[lang][key], values)
  return { lang, setLang, t }
}
