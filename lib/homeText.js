// Every sentence on the home page, in English ("/") and Hindi ("/hi").
// Used by components/home/HomeClient.jsx, HomeTools.jsx and LandingSections.jsx.
// Both languages must have the same keys (tests/home-page.test.js checks this).
// No imports from server code here, so client components can use it.

// The two home pages. The language button in the header links between them.
export const HOME_PATHS = { en: "/", hi: "/hi" };

const en = {
  header: {
    nav: {}, // Hindi names only; the English ones are in SiteHeader.jsx
    login: "Log in",
    signup: "Sign up free",
    dashboard: "Dashboard",
  },
  hero: {
    guestTag: "New",
    guestBadge: "Free URL shortener · QR codes · Analytics",
    userTag: "Hi",
    welcome: (name) => `Welcome back${name ? `, ${name}` : ""}. Links you make here are saved to your account.`,
    srTitle: "Free URL shortener: long links, made short",
    title: "Long links, made",
    words: ["short", "beautiful", "trackable", "brandable", "safe"],
    subtitle: "Shorten a link, make a QR code with your logo and see how many people opened it.",
    guestNote: " No sign-up needed.",
    demoLink: "See a sample analytics dashboard",
    chips: [
      { icon: "🎨", title: "Custom QR", text: "Colours + your logo" },
      { icon: "📤", title: "1-click share", text: "WhatsApp, LinkedIn" },
      { icon: "📊", title: "Real analytics", text: "No bots, no refreshes" },
      { icon: "🛡️", title: "Safe links", text: "Malware & phishing check" },
    ],
  },
  // The box itself (components/LinkForm.jsx).
  form: {
    urlLabel: "Long URL",
    loading: "Shortening…",
    advanced: "Advanced options",
    aliasLabel: "Custom alias (optional)",
    aliasPlaceholder: "custom-alias (optional)",
  },
  // The tabs above the box. `guide` is the full page about that tool.
  tools: {
    groupLabel: "What do you want to make?",
    link: {
      label: "Short link",
      placeholder: "Paste a long link…",
      button: "Shorten ⚡",
    },
    qr: {
      label: "QR code",
      placeholder: "Paste the link your QR code should open…",
      button: "Make QR code",
      hint: "Next you pick the colours, add your logo and download it.",
      guide: ["QR code guide", "/qr-code-generator"],
    },
    whatsapp: {
      label: "WhatsApp link",
      button: "Make link",
      hint: "Anyone who taps the link gets a chat with you, with your message already typed.",
      guide: ["WhatsApp link guide", "/whatsapp-link-shortener"],
      code: "Country code",
      phone: "Your WhatsApp number",
      message: "Message (optional)",
      messagePlaceholder: "Hi! I want to place an order.",
      phoneError: "Please check the number: it looks too short or too long.",
    },
    review: {
      label: "Google review QR",
      placeholder: "Paste your Google review link…",
      button: "Make review QR",
      hint: "To get the link: Google Business Profile → Read reviews → Get more reviews → Copy.",
      guide: ["Google review QR guide", "/google-review-qr-code"],
    },
  },
  // The screen after pressing Shorten (Result in HomeClient.jsx).
  result: {
    ready: "Your short link is ready",
    copy: "Copy",
    savedTitle: "Saved to your account",
    savedText: "Clicks, unique visitors, countries and devices show up live.",
    analytics: "See analytics →",
    guestTitle: (n) => `${n === 1 ? "1 click" : `${n.toLocaleString("en-IN")} clicks`} on this link so far`,
    guestText: "Sign up free to see countries, devices and full analytics. This link moves to your account.",
    signup: "Sign up free →",
    again: "Shorten another link",
  },
  stats: { links: "Links shortened", clicks: "Clicks tracked" },
  audience: {
    eyebrow: "Who it's for",
    title: "Made for everyday work",
    text: "Pick yours and start. It is free and needs no app.",
    items: [
      {
        icon: "🏪",
        title: "Shops",
        text: "A Google review QR code on the counter, and a WhatsApp link that starts the order for your customer.",
        link: ["Make a review QR code", "/google-review-qr-code"],
      },
      {
        icon: "🍽️",
        title: "Restaurants",
        text: "A menu QR code on every table. With a free account you can change the menu later without printing the code again.",
        link: ["Make a menu QR code", "/restaurant-menu-qr-code"],
      },
      {
        icon: "📚",
        title: "Coaching classes",
        text: "One WhatsApp link on posters and pamphlets, so parents can ask about the new batch.",
        link: ["Make a WhatsApp link", "/whatsapp-link-shortener"],
      },
      {
        icon: "🎬",
        title: "Creators",
        text: "A clean link for your Instagram bio, and a count of how many people opened it.",
        link: ["Make a bio link", "/instagram-bio-link"],
      },
    ],
  },
  how: {
    eyebrow: "How it works",
    title: "From long link to insights in seconds",
    steps: [
      ["Paste", "Drop in any long link. Pick a custom alias like /geeta-fest if you want."],
      ["Brand", "Design a QR code with your colours and logo. Add expiry, a click limit or a password."],
      ["Share & learn", "Share in one click, then watch clicks, unique visitors, countries and devices live."],
    ],
  },
  features: {
    eyebrow: "Features",
    title: "Everything a link needs. Nothing it doesn't.",
    text: "Built for shops, creators and developers. Fast redirects, honest numbers, strong safety.",
    analytics: {
      tag: "Real analytics",
      title: "Numbers you can trust",
      text: "Bots, link previews and refreshes are filtered out. Unique visitors, QR scans, countries, devices and referrers, day by day in Indian time. Export to CSV on Pro and Business.",
      demo: "Open the sample dashboard →",
      chart: "Clicks · last 12 days",
      example: "example",
      facts: [["🇮🇳 India", "72%"], ["📱 Mobile", "68%"], ["📸 Instagram", "24%"]],
    },
    qr: {
      tag: "Custom QR",
      title: "QR codes on brand",
      text: "Your colours and logo, as PNG, JPG or SVG. Every scan is counted separately.",
    },
    safety: {
      tag: "Safety first",
      title: "Phishing not welcome",
      text: "A malware and phishing check on every link, and a weekly re-check of links in use. Private addresses and link chains are blocked.",
    },
    rules: {
      tag: "Link rules",
      title: "You stay in control",
      items: ["Expiry date", "Click limit", "Password", "Edit destination", "Pause / resume", "Custom alias"],
    },
    api: {
      tag: "Developer API",
      title: "Links from your code",
      text: "REST API with scoped keys and rate limits.",
    },
    sharing: ["One-click sharing", "to wherever your audience is"],
  },
  developers: {
    eyebrow: "For developers",
    title: "A real API, documented like one",
    text: "Create links and read analytics from SMS reminders, e-commerce backends or your fest website.",
    points: [
      "OpenAPI 3.1 spec: import into Postman or generate a client",
      "Interactive docs with a live “Try it” console",
      "Scoped keys (links:read, links:write, analytics:read), stored only as hashes",
      "X-RateLimit-* headers on every answer",
    ],
    docs: "Read the docs →",
  },
  testimonials: { eyebrow: "Testimonials", title: "What our users say" },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Upgrade when you take off.",
    month: "month",
    compare: "Compare plans →",
    features: {}, // Hindi only; the English lines are in lib/plans.js
  },
  faq: { eyebrow: "FAQ", title: "Questions, answered" },
  cta: {
    guestTitle: "Ready to launch your links?",
    userTitle: (name) => `Welcome back${name ? `, ${name}` : ""}`,
    guestText: "Free forever plan. No credit card. Set up in under a minute.",
    userText: "Your links and analytics are waiting in the dashboard.",
    dashboard: "Open dashboard →",
    signup: "Create free account",
    tryIt: "Try without an account",
  },
};

const hi = {
  header: {
    nav: {
      "/features": "फ़ीचर",
      "/qr-code-generator": "QR कोड",
      "/docs": "डेवलपर",
      "/blog": "ब्लॉग",
      "/pricing": "कीमत",
    },
    login: "लॉग इन",
    signup: "फ्री अकाउंट",
    dashboard: "डैशबोर्ड",
  },
  hero: {
    guestTag: "नया",
    guestBadge: "फ्री लिंक शॉर्टनर · QR कोड · क्लिक की गिनती",
    userTag: "नमस्ते",
    welcome: (name) => `${name ? `${name}, ` : ""}आपका फिर से स्वागत है। यहाँ बने लिंक आपके अकाउंट में सेव होंगे।`,
    srTitle: "फ्री लिंक शॉर्टनर: लंबे लिंक को छोटा करें",
    title: "लंबे लिंक, अब",
    words: ["छोटे", "सुंदर", "भरोसेमंद", "सुरक्षित"],
    subtitle: "लिंक छोटा करें, अपने लोगो वाला QR कोड बनाएं और देखें कि कितने लोगों ने खोला।",
    guestNote: " साइन-अप की ज़रूरत नहीं।",
    demoLink: "नमूना एनालिटिक्स डैशबोर्ड देखें",
    chips: [
      { icon: "🎨", title: "अपना QR कोड", text: "आपके रंग और लोगो" },
      { icon: "📤", title: "एक क्लिक में शेयर", text: "WhatsApp, LinkedIn" },
      { icon: "📊", title: "सही गिनती", text: "बॉट और रिफ्रेश नहीं गिने जाते" },
      { icon: "🛡️", title: "सुरक्षित लिंक", text: "मैलवेयर और फ़िशिंग की जांच" },
    ],
  },
  form: {
    urlLabel: "लंबा लिंक",
    loading: "बन रहा है…",
    // Shown instead of the English address errors in lib/validators.js.
    urlError: "यह लिंक सही नहीं लग रहा। पूरा लिंक पेस्ट करें, जैसे https://example.com",
    advanced: "और विकल्प",
    aliasLabel: "अपना नाम (चाहें तो)",
    aliasPlaceholder: "meri-dukaan (चाहें तो)",
  },
  tools: {
    groupLabel: "आप क्या बनाना चाहते हैं?",
    link: {
      label: "छोटा लिंक",
      placeholder: "लंबा लिंक यहाँ पेस्ट करें…",
      button: "छोटा करें ⚡",
    },
    qr: {
      label: "QR कोड",
      placeholder: "QR कोड से जो लिंक खुलना चाहिए, पेस्ट करें…",
      button: "QR कोड बनाएं",
      hint: "अगले कदम पर रंग चुनें, अपना लोगो लगाएं और डाउनलोड करें।",
      guide: ["QR कोड कैसे बनाएं", "/qr-code-kaise-banaye"],
    },
    whatsapp: {
      label: "WhatsApp लिंक",
      button: "लिंक बनाएं",
      hint: "लिंक दबाते ही आपसे चैट खुलेगी, और आपका मैसेज पहले से लिखा होगा।",
      guide: ["WhatsApp लिंक कैसे बनाएं", "/whatsapp-link-kaise-banaye"],
      code: "देश का कोड",
      phone: "आपका WhatsApp नंबर",
      message: "मैसेज (चाहें तो)",
      messagePlaceholder: "नमस्ते! मुझे ऑर्डर देना है।",
      phoneError: "नंबर जांच लें: यह बहुत छोटा या बहुत लंबा लग रहा है।",
    },
    review: {
      label: "Google रिव्यू QR",
      placeholder: "अपना Google रिव्यू लिंक पेस्ट करें…",
      button: "रिव्यू QR बनाएं",
      hint: "लिंक यहाँ मिलेगा: Google Business Profile → Read reviews → Get more reviews → Copy।",
      guide: ["पूरी जानकारी (English)", "/google-review-qr-code"],
    },
  },
  result: {
    ready: "आपका छोटा लिंक तैयार है",
    copy: "कॉपी",
    savedTitle: "आपके अकाउंट में सेव हो गया",
    savedText: "क्लिक, अलग-अलग लोग, देश और फ़ोन लाइव दिखते हैं।",
    analytics: "क्लिक की जानकारी देखें →",
    guestTitle: (n) => `इस लिंक पर अब तक ${n.toLocaleString("en-IN")} क्लिक`,
    guestText: "देश, फ़ोन और पूरी जानकारी देखने के लिए फ्री अकाउंट बनाएं। यह लिंक आपके अकाउंट में आ जाएगा।",
    signup: "फ्री अकाउंट बनाएं →",
    again: "एक और लिंक छोटा करें",
  },
  stats: { links: "लिंक छोटे किए गए", clicks: "क्लिक गिने गए" },
  audience: {
    eyebrow: "किसके लिए है",
    title: "रोज़ के काम के लिए",
    text: "अपना काम चुनें और शुरू करें। फ्री है, कोई ऐप नहीं चाहिए।",
    items: [
      {
        icon: "🏪",
        title: "दुकान",
        text: "काउंटर पर Google रिव्यू का QR कोड, और ऐसा WhatsApp लिंक जिससे ग्राहक सीधे ऑर्डर भेज सके।",
        link: ["रिव्यू QR कोड बनाएं", "/google-review-qr-code"],
      },
      {
        icon: "🍽️",
        title: "रेस्टोरेंट",
        text: "हर टेबल पर मेन्यू का QR कोड। फ्री अकाउंट हो तो मेन्यू बाद में बदल सकते हैं, कोड दोबारा छपवाना नहीं पड़ेगा।",
        link: ["मेन्यू QR कोड बनाएं", "/restaurant-menu-qr-code"],
      },
      {
        icon: "📚",
        title: "कोचिंग",
        text: "पोस्टर और पैम्फलेट पर एक WhatsApp लिंक, जिससे माता-पिता नए बैच के बारे में पूछ सकें।",
        link: ["WhatsApp लिंक बनाएं", "/whatsapp-link-kaise-banaye"],
      },
      {
        icon: "🎬",
        title: "क्रिएटर",
        text: "Instagram bio के लिए साफ-सुथरा लिंक, और कितने लोगों ने खोला उसकी गिनती।",
        link: ["Bio लिंक बनाएं", "/instagram-bio-link"],
      },
    ],
  },
  how: {
    eyebrow: "कैसे काम करता है",
    title: "तीन आसान कदम",
    steps: [
      ["पेस्ट करें", "कोई भी लंबा लिंक डालें। चाहें तो अपना नाम चुनें, जैसे /meri-dukaan।"],
      ["अपना बनाएं", "अपने रंग और लोगो वाला QR कोड बनाएं। एक्सपायरी, क्लिक लिमिट या पासवर्ड लगाएं।"],
      ["शेयर करें और देखें", "एक क्लिक में शेयर करें, फिर क्लिक, अलग-अलग लोग, देश और फ़ोन लाइव देखें।"],
    ],
  },
  features: {
    eyebrow: "फ़ीचर",
    title: "लिंक के लिए जो चाहिए, सब यहाँ",
    text: "दुकानदार, क्रिएटर और डेवलपर के लिए। तेज़ लिंक, सही गिनती, मज़बूत सुरक्षा।",
    analytics: {
      tag: "सही गिनती",
      title: "नंबर जिन पर भरोसा कर सकें",
      text: "बॉट, लिंक प्रीव्यू और रिफ्रेश नहीं गिने जाते। अलग-अलग लोग, QR स्कैन, देश, फ़ोन और कहाँ से आए, सब दिन के हिसाब से भारतीय समय में। CSV डाउनलोड Pro और Business में।",
      demo: "नमूना डैशबोर्ड खोलें →",
      chart: "क्लिक · पिछले 12 दिन",
      example: "उदाहरण",
      facts: [["🇮🇳 भारत", "72%"], ["📱 मोबाइल", "68%"], ["📸 Instagram", "24%"]],
    },
    qr: {
      tag: "अपना QR कोड",
      title: "आपके ब्रांड का QR कोड",
      text: "आपके रंग और लोगो के साथ, PNG, JPG या SVG में। हर स्कैन अलग से गिना जाता है।",
    },
    safety: {
      tag: "सुरक्षा पहले",
      title: "धोखे वाले लिंक की जगह नहीं",
      text: "हर लिंक की मैलवेयर और फ़िशिंग जांच होती है, और इस्तेमाल हो रहे लिंक हर हफ्ते फिर जांचे जाते हैं। प्राइवेट पते और लिंक के अंदर लिंक रोक दिए जाते हैं।",
    },
    rules: {
      tag: "लिंक के नियम",
      title: "कंट्रोल आपके हाथ में",
      items: ["एक्सपायरी डेट", "क्लिक लिमिट", "पासवर्ड", "मंज़िल बदलें", "रोकें / चालू करें", "अपना नाम"],
    },
    api: {
      tag: "डेवलपर API",
      title: "अपने कोड से लिंक बनाएं",
      text: "REST API, अलग-अलग अनुमति वाली keys और rate limit के साथ।",
    },
    sharing: ["एक क्लिक में शेयर", "जहाँ भी आपके लोग हैं"],
  },
  developers: {
    eyebrow: "डेवलपर के लिए",
    title: "पूरी जानकारी वाला असली API",
    text: "SMS, ऑनलाइन दुकान या अपनी वेबसाइट से लिंक बनाएं और क्लिक की गिनती पढ़ें।",
    points: [
      "OpenAPI 3.1 spec: Postman में डालें या client बनाएं",
      "Docs में ही API चलाकर देखें (“Try it” console)",
      "अलग-अलग अनुमति वाली keys (links:read, links:write, analytics:read), सिर्फ hash के रूप में सेव",
      "हर जवाब में X-RateLimit-* headers",
    ],
    docs: "Docs पढ़ें →",
  },
  testimonials: { eyebrow: "रिव्यू", title: "हमारे यूज़र क्या कहते हैं" },
  pricing: {
    eyebrow: "कीमत",
    title: "फ्री में शुरू करें, ज़रूरत हो तब बढ़ाएं",
    month: "महीना",
    compare: "सारे प्लान देखें →",
    // Keyed by the exact line in lib/plans.js. A line that is missing here
    // (because the plan changed) shows in English instead of being wrong.
    features: {
      "50 short links a day": "रोज़ 50 छोटे लिंक",
      "10,000 tracked clicks a month, unlimited destination edits": "महीने में 10,000 क्लिक की गिनती, मंज़िल जितनी बार चाहें बदलें",
      "Custom aliases and QR codes with your logo": "लिंक में अपना नाम, और अपने लोगो वाले QR कोड",
      "Click analytics: country, device, browser, referrer": "क्लिक की जानकारी: देश, फ़ोन, ब्राउज़र, कहाँ से आए",
      "Expiry dates, click limits and passwords": "एक्सपायरी डेट, क्लिक लिमिट और पासवर्ड",
      "5 API keys, 60 API requests a minute": "5 API keys, मिनट में 60 API requests",
      "Everything in Free": "Free की सारी चीज़ें",
      "100 short links a day": "रोज़ 100 छोटे लिंक",
      "2 lakh tracked clicks a month": "महीने में 2 लाख क्लिक की गिनती",
      "10 custom domains, e.g. go.yourbrand.com": "10 अपने डोमेन, जैसे go.yourbrand.com",
      "25 API keys, 600 API requests a minute": "25 API keys, मिनट में 600 API requests",
      "CSV export of every link's analytics": "हर लिंक की जानकारी CSV में",
      "Priority support": "सपोर्ट में पहले जवाब",
      "Everything in Pro": "Pro की सारी चीज़ें",
      "500 short links a day": "रोज़ 500 छोटे लिंक",
      "10 lakh tracked clicks a month": "महीने में 10 लाख क्लिक की गिनती",
      "25 custom domains": "25 अपने डोमेन",
      "100 API keys, 2,000 API requests a minute": "100 API keys, मिनट में 2,000 API requests",
    },
  },
  faq: { eyebrow: "सवाल-जवाब", title: "अक्सर पूछे जाने वाले सवाल" },
  cta: {
    guestTitle: "अपना पहला लिंक बनाएं",
    userTitle: (name) => `${name ? `${name}, ` : ""}आपका फिर से स्वागत है`,
    guestText: "फ्री प्लान हमेशा फ्री। कार्ड नहीं चाहिए। एक मिनट से कम में शुरू।",
    userText: "आपके लिंक और उनकी गिनती डैशबोर्ड में है।",
    dashboard: "डैशबोर्ड खोलें →",
    signup: "फ्री अकाउंट बनाएं",
    tryIt: "बिना अकाउंट के आज़माएं",
  },
};

export const HOME_TEXT = { en, hi };
