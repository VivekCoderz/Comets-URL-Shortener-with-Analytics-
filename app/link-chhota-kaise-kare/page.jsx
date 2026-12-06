import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";

// /link-chhota-kaise-kare: Hindi guide for "link chhota kaise kare",
// "url short kaise kare", "लिंक छोटा कैसे करें". The title uses both the
// Roman (Hinglish) and Devanagari spellings, because people search both.
const path = "/link-chhota-kaise-kare";
const title = "Link Chhota Kaise Kare? लिंक छोटा कैसे करें (Free, 10 सेकंड में) · CometURL";
const description =
  "लंबा लिंक छोटा कैसे करें: CometURL पर लिंक पेस्ट करें और 10 सेकंड में फ्री छोटा लिंक, QR कोड और क्लिक की गिनती पाएं। WhatsApp, Instagram और YouTube के लिए।";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, locale: "hi_IN" },
  twitter: { title, description },
};

const STEPS = [
  ["लंबा लिंक कॉपी करें", "जिस पेज, वीडियो या फॉर्म का लिंक छोटा करना है, उसका पूरा लिंक कॉपी कर लें।"],
  ["ऊपर बॉक्स में पेस्ट करें", "इस पेज के सबसे ऊपर वाले बॉक्स में लिंक पेस्ट करें और Shorten दबाएं।"],
  ["अपना नाम चुनें (चाहें तो)", "\"Advanced options\" में अपना नाम डालें, जैसे cometurl.vercel.app/meri-dukaan।"],
  ["कॉपी करके शेयर करें", "छोटा लिंक कॉपी करें या QR कोड डाउनलोड करें, और WhatsApp, Instagram या कहीं भी शेयर करें।"],
];

const FAQ = [
  ["क्या लिंक छोटा करना फ्री है?", "हाँ, बिल्कुल फ्री है। बिना अकाउंट के भी लिंक छोटा कर सकते हैं। फ्री अकाउंट बनाने पर क्लिक की गिनती और लिंक बदलने की सुविधा मिलती है।"],
  ["छोटा लिंक कितने दिन चलेगा?", "जब तक आप उसे बंद न करें, तब तक चलेगा। चाहें तो खुद एक्सपायरी डेट या क्लिक लिमिट लगा सकते हैं।"],
  ["कितने लोगों ने क्लिक किया, कैसे पता चलेगा?", "फ्री अकाउंट से लॉगिन करें। डैशबोर्ड में हर दिन के क्लिक, शहर, मोबाइल या कंप्यूटर, और कहाँ से आए, सब दिखेगा।"],
  ["क्या छोटा लिंक सुरक्षित है?", "हाँ। हम हर लिंक को Google Safe Browsing से जांचते हैं। खतरनाक लिंक खुलने से पहले ही रोक दिए जाते हैं, और कोई भी गलत लिंक की रिपोर्ट कर सकता है।"],
  ["मोबाइल से लिंक छोटा कर सकते हैं?", "हाँ, कोई ऐप डाउनलोड करने की जरूरत नहीं। मोबाइल के ब्राउज़र (Chrome) में यही पेज खोलें और लिंक पेस्ट करें।"],
];

const link = "text-orange-300 hover:underline";

export default function LinkChhotaKaiseKarePage() {
  return (
    <LandingPage
      path={path}
      lang="hi"
      name="CometURL: लिंक छोटा करने का फ्री टूल"
      description={description}
      hero={{
        badge: "फ्री · बिना ऐप · 10 सेकंड",
        title: "लिंक छोटा कैसे करें?",
        highlight: "यहीं, अभी, फ्री में",
        subtitle: "नीचे बॉक्स में अपना लंबा लिंक पेस्ट करें और Shorten दबाएं। छोटा लिंक और QR कोड तुरंत मिल जाएगा।",
        guestNote: " साइन-अप की ज़रूरत नहीं।",
      }}
      stepsTitle="लिंक छोटा करने के 4 आसान स्टेप"
      steps={STEPS}
      sections={[
        {
          heading: "लिंक छोटा क्यों करें?",
          body: (
            <Bullets
              items={[
                "लंबा लिंक WhatsApp और SMS में अजीब दिखता है और लोग उस पर भरोसा कम करते हैं।",
                "Instagram bio और YouTube description में छोटा लिंक साफ और याद रखने लायक दिखता है।",
                "पता चलता है कि कितने लोगों ने क्लिक किया, किस शहर से और किस फ़ोन से।",
                "पोस्टर या विज़िटिंग कार्ड पर QR कोड छापें, बाद में लिंक बदलना हो तो दोबारा छापना नहीं पड़ेगा।",
              ]}
            />
          ),
        },
        {
          heading: "WhatsApp, Instagram और YouTube के लिए",
          body: (
            <>
              <p>
                <strong>WhatsApp:</strong> अपने नंबर का चैट लिंक बनाएं, जिसमें मैसेज पहले से लिखा हो।{" "}
                <Link href="/whatsapp-link-shortener" className={link} lang="en">
                  WhatsApp link generator
                </Link>{" "}
                खोलें।
              </p>
              <p>
                <strong>Instagram:</strong> bio में एक छोटा लिंक डालें और हर नई पोस्ट पर उसकी मंज़िल बदल दें।{" "}
                <Link href="/instagram-bio-link" className={link} lang="en">
                  Instagram bio link
                </Link>{" "}
                देखें।
              </p>
              <p>
                <strong>QR कोड:</strong> दुकान, मेन्यू या इवेंट के लिए अपने लोगो वाला QR कोड बनाएं।{" "}
                <Link href="/qr-code-generator" className={link} lang="en">
                  QR code generator
                </Link>{" "}
                खोलें।
              </p>
            </>
          ),
        },
      ]}
      faqTitle="अक्सर पूछे जाने वाले सवाल"
      faq={FAQ}
    />
  );
}
