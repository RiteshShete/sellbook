import type { Lang } from './i18n'

/** The Help page, short entries in three languages. Marathi and Hindi are DRAFTS until the owner has reviewed them. */
export interface HelpEntry {
  q: string
  a: string
}

const en: HelpEntry[] = [
  {
    q: 'How do I add a product?',
    a: 'Open Shop, tap Add product, give it a name, a size and a price. Add a picture and say if it is food. Turn "Show online" on for what customers can order.',
  },
  {
    q: 'How do I take an order myself?',
    a: 'Tap the + button in the middle of the bottom bar. Add the customer, pick the products and save. It shows on Today as a new order.',
  },
  {
    q: 'A customer ordered online. What now?',
    a: 'You get an alert and it shows on Today under "Needs your action". Confirm it or decline it with a reason, then tap the WhatsApp button to tell the customer.',
  },
  {
    q: 'How do I know a payment arrived?',
    a: 'Sellbook never checks a payment. When a customer taps "I have paid", open your own bank app and look for the money. Only your tap marks the order paid.',
  },
  {
    q: 'What do Ready and Delivered mean?',
    a: 'An order goes New, Ready, then Delivered. Ready orders are in Orders under Ready: tap Delivered when you hand one over. Every step can be undone.',
  },
  {
    q: 'Where do I see who still owes me?',
    a: 'Money opens on Pending: delivered orders that are not marked paid. Reports in the same screen show sales, money collected and what is outstanding.',
  },
  {
    q: 'How do I share my shop?',
    a: 'Shop, then Online shop. Publish it, then copy the link, share it on WhatsApp or print the QR poster.',
  },
  {
    q: 'Can I change how my shop page looks?',
    a: 'Yes. In Online shop, open Colours and fonts, pick a starter or your own colours, and save. "Go back to the standard look" undoes it.',
  },
  {
    q: 'I forgot my password.',
    a: 'On the sign-in page tap "Forgot password". You get a 6-digit code on your recovery email. That is why it is worth confirming your recovery email early.',
  },
]

const mr: HelpEntry[] = [
  {
    q: 'पदार्थ कसा जोडायचा?',
    a: 'दुकान उघडा, पदार्थ जोडा दाबा, नाव, आकार आणि किंमत द्या. फोटो जोडा आणि तो खाद्यपदार्थ आहे का ते सांगा. ग्राहकांना जे मागवता यावे ते "ऑनलाइन दाखवा" चालू करा.',
  },
  {
    q: 'मी स्वतः ऑर्डर कशी घ्यायची?',
    a: 'खालच्या पट्टीच्या मध्यभागी असलेले + बटण दाबा. ग्राहक जोडा, पदार्थ निवडा आणि सेव्ह करा. ती आजच्या पानावर नवीन ऑर्डर म्हणून दिसते.',
  },
  {
    q: 'ग्राहकाने ऑनलाइन ऑर्डर केली. आता काय?',
    a: 'तुम्हाला अलर्ट येतो आणि ती आजच्या पानावर "तुमची कृती हवी" मध्ये दिसते. ती स्वीकारा किंवा कारण देऊन नाकारा, मग WhatsApp बटण दाबून ग्राहकाला कळवा.',
  },
  {
    q: 'पैसे आले हे कसे कळते?',
    a: 'Sellbook पैसे कधीच तपासत नाही. ग्राहकाने "मी पैसे दिले" दाबले की तुमचे बँक अॅप उघडून पैसे पहा. फक्त तुमच्या दाबण्याने ऑर्डर पैसे मिळाली म्हणून चिन्हांकित होते.',
  },
  {
    q: 'तयार आणि दिली म्हणजे काय?',
    a: 'ऑर्डर नवीन, तयार, मग दिली अशी जाते. तयार ऑर्डर ऑर्डर्समध्ये तयार खाली आहेत: दिल्यावर दिली दाबा. प्रत्येक पायरी मागे घेता येते.',
  },
  {
    q: 'कोणाकडून पैसे यायचे आहेत ते कुठे दिसते?',
    a: 'पैसे हे पान प्रलंबित वर उघडते: दिलेल्या पण पैसे न मिळालेल्या ऑर्डर. त्याच पानावरील अहवालात विक्री, मिळालेले आणि बाकी पैसे दिसतात.',
  },
  {
    q: 'माझे दुकान कसे शेअर करायचे?',
    a: 'दुकान, मग ऑनलाइन दुकान. ते प्रकाशित करा, मग लिंक कॉपी करा, WhatsApp वर शेअर करा किंवा QR पोस्टर छापा.',
  },
  {
    q: 'दुकानाच्या पानाचा लुक बदलता येतो का?',
    a: 'हो. ऑनलाइन दुकानात रंग आणि फॉन्ट उघडा, एक सुरुवात निवडा किंवा स्वतःचे रंग घ्या आणि सेव्ह करा. "नेहमीच्या लुकवर परत जा" ने ते मागे घेता येते.',
  },
  {
    q: 'मी पासवर्ड विसरले/विसरलो.',
    a: 'साइन-इन पानावर "पासवर्ड विसरलात" दाबा. तुमच्या रिकव्हरी ईमेलवर ६ अंकी कोड येतो. म्हणूनच रिकव्हरी ईमेल लवकर पक्का करणे चांगले.',
  },
]

const hi: HelpEntry[] = [
  {
    q: 'प्रोडक्ट कैसे जोड़ूं?',
    a: 'दुकान खोलें, प्रोडक्ट जोड़ें दबाएं, नाम, साइज़ और कीमत दें। फोटो जोड़ें और बताएं कि यह खाने की चीज़ है या नहीं। ग्राहक जो मंगा सकें उसके लिए "ऑनलाइन दिखाएं" चालू करें।',
  },
  {
    q: 'मैं खुद ऑर्डर कैसे लूं?',
    a: 'नीचे की पट्टी के बीच का + बटन दबाएं। ग्राहक जोड़ें, प्रोडक्ट चुनें और सेव करें। वह आज के पेज पर नए ऑर्डर के रूप में दिखता है।',
  },
  {
    q: 'ग्राहक ने ऑनलाइन ऑर्डर किया। अब क्या?',
    a: 'आपको अलर्ट आता है और वह आज के पेज पर "आपकी कार्रवाई चाहिए" में दिखता है। उसे स्वीकार करें या कारण देकर मना करें, फिर WhatsApp बटन दबाकर ग्राहक को बताएं।',
  },
  {
    q: 'कैसे पता चले कि पैसे आए?',
    a: 'Sellbook पैसे कभी नहीं जांचता। ग्राहक "मैंने पैसे दे दिए" दबाए तो अपना बैंक ऐप खोलकर पैसे देखें। केवल आपके दबाने से ऑर्डर "पैसे मिले" चिह्नित होता है।',
  },
  {
    q: 'तैयार और डिलीवर का क्या मतलब है?',
    a: 'ऑर्डर नया, तैयार, फिर डिलीवर होता है। तैयार ऑर्डर ऑर्डर्स में तैयार के नीचे हैं: देने पर डिलीवर दबाएं। हर कदम वापस लिया जा सकता है।',
  },
  {
    q: 'किससे पैसे आने बाकी हैं, यह कहां दिखता है?',
    a: 'पैसे वाला पेज बकाया पर खुलता है: डिलीवर हुए पर पैसे न मिले ऑर्डर। उसी पेज की रिपोर्ट में बिक्री, मिले हुए और बाकी पैसे दिखते हैं।',
  },
  {
    q: 'अपनी दुकान कैसे शेयर करूं?',
    a: 'दुकान, फिर ऑनलाइन दुकान। उसे प्रकाशित करें, फिर लिंक कॉपी करें, WhatsApp पर शेयर करें या QR पोस्टर छापें।',
  },
  {
    q: 'क्या दुकान के पेज का लुक बदल सकता हूं?',
    a: 'हां। ऑनलाइन दुकान में रंग और फ़ॉन्ट खोलें, कोई शुरुआत चुनें या अपने रंग लें और सेव करें। "सामान्य लुक पर वापस जाएं" से इसे वापस ले सकते हैं।',
  },
  {
    q: 'मैं पासवर्ड भूल गया/गई।',
    a: 'साइन-इन पेज पर "पासवर्ड भूल गए" दबाएं। आपके रिकवरी ईमेल पर 6 अंकों का कोड आता है। इसीलिए रिकवरी ईमेल जल्दी पक्का करना अच्छा है।',
  },
]

export const HELP: Record<Lang, HelpEntry[]> = { en, mr, hi }
