// No imports, so client components (the home page FAQ) can use it too.

// Questions on the home page (shown as normal text; no FAQ structured data,
// because Google no longer shows FAQ rich results for normal sites).
export const HOME_FAQ = [
  [
    "Is CometURL free?",
    "Yes. Shortening links, making QR codes and basic analytics are free. Pro and Business raise the daily link limit and add your own domain, CSV export and a higher API limit.",
  ],
  [
    "Do I need an account?",
    "No. Anyone can shorten a link and make a QR code. Sign up (free) to save links, see analytics and edit them later.",
  ],
  [
    "Is /Fest the same as /fest?",
    "Yes. Short codes are case-insensitive, so people can't land on the wrong link by typing a capital letter.",
  ],
  [
    "What counts as a click?",
    "A real visit. Bots and link previews (WhatsApp, Slack, crawlers) are not counted, and a quick refresh by the same person counts only as a refresh.",
  ],
  [
    "Do you track people?",
    "We never store IP addresses. Unique visitors are counted with a salted, one-day hash, and raw click data is deleted after 180 days.",
  ],
  [
    "Are short links safe to click?",
    "The website behind every link is checked with Cloudflare's malware and phishing filter, and every link gets a risk score. Links found to be harmful are blocked, and anyone can report a bad link.",
  ],
  [
    "What happens when a link expires?",
    "Visitors see a friendly “link expired” page, or a fallback page you choose. You set the expiry date or click limit when you create the link (or later with Edit in My links, or through the API), and you can pause a link from My links.",
  ],
  [
    "Can my app create links?",
    "Yes. Create an API key in the dashboard and call the REST API. Free keys get 60 requests a minute, Pro keys 600 and Business keys 2,000.",
  ],
];

// The same questions in Hindi, for /hi. Change both lists together.
export const HOME_FAQ_HI = [
  [
    "क्या CometURL फ्री है?",
    "हाँ। लिंक छोटा करना, QR कोड बनाना और क्लिक की सामान्य जानकारी फ्री है। Pro और Business में रोज़ के ज़्यादा लिंक, अपना डोमेन, CSV डाउनलोड और ज़्यादा API लिमिट मिलती है।",
  ],
  [
    "क्या अकाउंट बनाना ज़रूरी है?",
    "नहीं। कोई भी लिंक छोटा कर सकता है और QR कोड बना सकता है। लिंक सेव करने, जानकारी देखने और बाद में बदलने के लिए फ्री अकाउंट बनाएं।",
  ],
  [
    "क्या /Fest और /fest एक ही हैं?",
    "हाँ। छोटे लिंक में बड़े-छोटे अक्षर से फर्क नहीं पड़ता, इसलिए Capital अक्षर लिखने पर भी सही लिंक खुलता है।",
  ],
  [
    "क्लिक किसे गिना जाता है?",
    "जब कोई सच में लिंक खोले। बॉट और लिंक प्रीव्यू (WhatsApp, Slack) नहीं गिने जाते, और वही व्यक्ति तुरंत रिफ्रेश करे तो वह सिर्फ रिफ्रेश गिना जाता है।",
  ],
  [
    "क्या आप लोगों को ट्रैक करते हैं?",
    "हम IP address कभी सेव नहीं करते। अलग-अलग लोगों की गिनती एक दिन चलने वाले गुप्त कोड (hash) से होती है, और क्लिक का कच्चा डेटा 180 दिन बाद मिटा दिया जाता है।",
  ],
  [
    "क्या छोटे लिंक खोलना सुरक्षित है?",
    "हर लिंक की वेबसाइट Cloudflare के मैलवेयर और फ़िशिंग फ़िल्टर से जांची जाती है, और हर लिंक को एक रिस्क स्कोर मिलता है। खतरनाक पाए गए लिंक रोक दिए जाते हैं, और कोई भी गलत लिंक की रिपोर्ट कर सकता है।",
  ],
  [
    "लिंक एक्सपायर होने पर क्या होता है?",
    "लोगों को “link expired” पेज दिखता है, या वह पेज जो आप चुनें। एक्सपायरी डेट या क्लिक लिमिट आप लिंक बनाते समय (या बाद में My links में Edit से, या API से) लगाते हैं, और My links से लिंक को रोक भी सकते हैं।",
  ],
  [
    "क्या मेरा ऐप लिंक बना सकता है?",
    "हाँ। डैशबोर्ड में API key बनाएं और REST API इस्तेमाल करें। Free key को मिनट में 60, Pro को 600 और Business को 2,000 requests मिलती हैं।",
  ],
];
