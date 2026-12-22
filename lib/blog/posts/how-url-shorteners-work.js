// Blog post: what happens behind a short link (format: lib/blog/index.js).
const post = {
  slug: "how-url-shorteners-work",
  title: "How URL Shorteners Work: Redirects, 301 vs 302, Caching and Bots",
  seoTitle: "How URL Shorteners Work: Redirects, 301 vs 302",
  description:
    "What really happens when someone taps a short link: the redirect, why 301 and 302 behave differently, how caching keeps it fast, and why link previews and bots must not count as clicks.",
  datePublished: "2026-12-07",
  author: { name: "CometURL Team" },
  tags: ["url-shortener", "how-it-works", "analytics"],
  tools: [
    { label: "Shorten a link", href: "/" },
    { label: "See all features", href: "/features" },
  ],
  body: [
    {
      type: "p",
      text: "A short link looks like magic: a few characters that open a page with a 200-character address. In fact it is one of the simplest ideas on the web, an HTTP redirect, plus a lookup table. Understanding the details helps you choose a shortener, read your click numbers correctly, and avoid surprises when you change a link later.",
    },
    { type: "h2", id: "what-happens-on-a-click", text: "What happens when someone taps a short link" },
    {
      type: "p",
      text: "Say a friend shares `cometurl.vercel.app/fest-2026` in your class WhatsApp group and you tap it. Behind the scenes:",
    },
    {
      type: "ol",
      items: [
        "Your phone finds the shortener's server through DNS, exactly like for any other website.",
        "The browser asks that server for the path `/fest-2026`.",
        "The server looks up the code `fest-2026` in its database and finds the long link stored for it.",
        "Instead of a web page, the server answers with a redirect: a status code such as 302 and a `Location` header that contains the long link.",
        "Your browser sees the redirect and immediately requests the long link. The page you wanted opens.",
      ],
    },
    {
      type: "p",
      text: "The whole round trip usually adds a fraction of a second. The short link never \"contains\" the page; it is only a pointer the server resolves every time someone opens it. That is why the owner can change where it points, and why the link stops working if the service removes it.",
    },
    { type: "h2", id: "301-vs-302", text: "301 vs 302: permanent and temporary redirects" },
    {
      type: "p",
      text: "HTTP has several redirect status codes. The two you meet most often are 301 and 302, and the difference matters a lot for a shortener.",
    },
    {
      type: "table",
      head: ["Code", "Meaning", "What browsers do", "Effect on a short link"],
      rows: [
        ["301 Moved Permanently", "The page has moved for good", "May remember the redirect and skip the server next time", "Repeat clicks can go uncounted, and an edited destination may not reach people who clicked before"],
        ["302 Found", "Go here for now", "Asks the server again on every visit, unless told it may cache", "Every click reaches the server, so it can be counted and the destination can be changed"],
        ["307 / 308", "Strict versions of 302 / 301", "Same as above, but keep the request method (for example POST)", "Rarely needed for short links, which are opened with GET"],
      ],
    },
    {
      type: "p",
      text: "Because a 301 says \"this will never change\", browsers are allowed to store it and send people straight to the long link next time without asking the shortener. That is great for a website that has moved to a new address, but bad for a short link: the second and third visit from the same browser may never reach the server, and if you edit the destination, people whose browser cached the old one keep going to the old page.",
    },
    {
      type: "p",
      text: "CometURL answers with a 302 for every short link, so each visit is resolved fresh, edits take effect for everyone, and every real click can be counted.",
    },
    {
      type: "tip",
      text: "Want to see the redirect yourself? Open your browser's developer tools (F12 on a computer), go to the Network tab, and open a short link. The first request shows the 302 status and the Location header.",
    },
    { type: "h2", id: "redirects-and-seo", text: "Do redirects hurt SEO?" },
    {
      type: "p",
      text: "Short links are mostly shared in chats, bios, posters and emails, not used as the main address of a page, so search ranking is rarely the point. Google's documentation describes a permanent redirect as a strong signal that the target should be shown in search results, and a temporary one as a weak signal. Either way, Google follows the redirect and indexes the destination page, not the short link. For your own website's pages, link to the real address; use short links where people share and type.",
    },
    { type: "h2", id: "caching-keeps-it-fast", text: "How caching keeps redirects fast" },
    {
      type: "p",
      text: "A popular link can be opened thousands of times in a few minutes, for example when a fest poster goes up or a reel goes viral. Looking up the database for every single click would be slow and expensive. So shorteners keep recently used links in a fast in-memory cache.",
    },
    {
      type: "p",
      text: "On CometURL the lookup works in two layers. The first click on a link reads it from the database (MongoDB) and stores a small copy in Redis, an in-memory store. Later clicks are answered from Redis for up to 24 hours. When the owner edits, turns off or deletes the link, that cached copy is cleared at once, so the next click sees the change. Unknown codes are remembered for a minute too, so someone typing random addresses can't make the database do extra work.",
    },
    {
      type: "p",
      text: "Notice that this is a cache on the server, which the shortener controls and can clear. A cached 301 inside a visitor's browser is out of anyone's control, which is the real reason to prefer 302 for short links.",
    },
    { type: "h2", id: "why-analytics-need-redirects", text: "Why click analytics need the redirect" },
    {
      type: "p",
      text: "The redirect is the one moment the shortener sees the visitor. From the request alone it can learn the time, the browser and device (from the user-agent header), roughly where the visitor is (country and city from the IP address), and sometimes which site sent them (the referrer header). That is everything a click report is built from.",
    },
    {
      type: "p",
      text: "A good shortener records this without slowing the visitor down. CometURL sends the redirect first and saves the click in the background right after. It also never stores the IP address itself: it keeps only a salted, one-day hash so that unique visitors can be counted. Raw click data is deleted after 180 days.",
    },
    {
      type: "p",
      text: "Some details are simply not available. Apps such as WhatsApp often open links without sending a referrer, so those clicks show up as \"Direct\". Location from an IP address is approximate, especially on mobile data, where it often points to the mobile operator's network location rather than the visitor's.",
    },
    { type: "h2", id: "link-previews-and-bots", text: "Link previews and bots" },
    {
      type: "p",
      text: "When you paste a link into WhatsApp, LinkedIn, Slack or Telegram, the app fetches the link itself to build the preview card with a title and image. That fetch follows the redirect just like a browser. If the shortener counted it, every share would add a fake click. Search engine crawlers, uptime checkers and command-line tools do the same.",
    },
    {
      type: "p",
      text: "These visitors identify themselves in the user-agent header, with names like `WhatsApp`, `facebookexternalhit`, `Slackbot` or `Googlebot`. CometURL still redirects them (otherwise the preview card would be empty), but it marks them as bots and leaves them out of the click counts. Bots also can't use up a link's click limit.",
    },
    {
      type: "p",
      text: "This filtering is good but never perfect. A user-agent can be faked, and some email security scanners open links in a way that looks like a normal browser. If a link sent to a company mailing list gets a burst of clicks within seconds of sending, that may be a scanner, not people.",
    },
    { type: "h2", id: "what-else-the-shortener-checks", text: "Other checks a shortener can run" },
    {
      type: "ul",
      items: [
        "Status: is the link turned on, already expired, or past its click limit? If so, show an \"expired\" page instead of redirecting.",
        "Safety: is the destination on a list of harmful sites? CometURL checks with Cloudflare's malware and phishing filter and shows a warning page instead of redirecting to a page found to be harmful.",
        "Passwords: if the link is protected, show a password page first.",
        "Routing: send iPhone and Android users, or different countries, to different pages, or split visitors between versions for an A/B test.",
      ],
    },
    {
      type: "p",
      text: "All of this happens in the same short moment before the redirect. To put the click data to use, continue with [how to track link clicks](/blog/how-to-track-link-clicks).",
    },
  ],
};

export default post;
