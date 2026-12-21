// Blog post: tracking clicks honestly (format: lib/blog/index.js).
const post = {
  slug: "how-to-track-link-clicks",
  title: "How to Track Link Clicks: Total vs Unique Clicks, Bots and Privacy",
  seoTitle: "How to Track Link Clicks: Total vs Unique Clicks",
  description:
    "Track how many people open the links you share on WhatsApp, Instagram and posters. Learn the difference between total and unique clicks, why bots and refreshes skew numbers, and how to stay privacy-friendly.",
  datePublished: "2026-12-07",
  author: { name: "CometURL Team" },
  tags: ["analytics", "url-shortener", "privacy", "marketing"],
  tools: [
    { label: "Create a free account", href: "/signup" },
    { label: "See analytics features", href: "/features" },
  ],
  body: [
    {
      type: "p",
      text: "You shared a registration link in five WhatsApp groups, on the club's Instagram and on a poster near the canteen. Registrations are slow. Is nobody opening the link, or are people opening it and leaving the form? Click tracking answers the first question, and once you know that, you know where to fix things.",
    },
    {
      type: "p",
      text: "This guide explains how click tracking works with short links, which numbers to trust, and how to set it up so the report tells you something useful.",
    },
    { type: "h2", id: "how-click-tracking-works", text: "How click tracking works" },
    {
      type: "p",
      text: "When someone opens a short link, their browser first visits the shortener's server, which then redirects them to your page. That brief stop is where the click is recorded: the time, the kind of device and browser, an approximate location and, when available, the site that sent the visitor. You don't need to add any code to the destination page, which is why short links can track clicks to pages you don't own, like a Google Form or a Maps location. The technical side is covered in [how URL shorteners work](/blog/how-url-shorteners-work).",
    },
    { type: "h2", id: "total-vs-unique-clicks", text: "Total clicks vs unique clicks" },
    {
      type: "p",
      text: "Most reports show two numbers, and they answer different questions.",
    },
    {
      type: "ul",
      items: [
        "Total clicks: every real visit. If one person opens your link three times on three days, that is three clicks. This tells you how much attention the link gets.",
        "Unique clicks (unique visitors): how many different people opened it. This tells you how many people you reached.",
      ],
    },
    {
      type: "p",
      text: "Unique clicks are always an estimate, because a shortener can't see who a person is. CometURL counts a visitor as unique once per link per day (India time). It does this with a one-way hash made from the IP address, the browser's user-agent, a secret salt and the date. The same phone and browser on the same day gives the same hash, so it counts once. The IP address itself is never stored.",
    },
    {
      type: "p",
      text: "Know the limits of any such estimate: one person on a phone and a laptop looks like two visitors, and the same person tomorrow counts again. Two people on the same Wi-Fi with the same phone model and browser version may look like one. Treat unique clicks as a good approximation, not a headcount.",
    },
    { type: "h2", id: "bots-and-link-previews", text: "Bots and link previews" },
    {
      type: "p",
      text: "Paste a link into WhatsApp or LinkedIn and the app fetches it once to draw the preview card. Search engines, chat apps and monitoring tools also visit links automatically. Counting these would inflate your numbers every time you share. CometURL recognises these visitors by their user-agent and leaves them out of the click counts.",
    },
    {
      type: "p",
      text: "No filter catches everything. If you see a burst of clicks within seconds of sending an email to a company list, it may be an email security scanner. When numbers look too good, check the time pattern and the device breakdown before celebrating.",
    },
    { type: "h2", id: "refreshes", text: "Refreshes and repeat opens" },
    {
      type: "p",
      text: "People refresh pages, tap the same link twice when the network is slow, or reopen it from chat history. On CometURL, if the same visitor opens the same link again within 30 minutes, it is recorded as a refresh and counted separately, so a nervous double-tap on slow mobile data doesn't look like extra interest.",
    },
    { type: "h2", id: "what-you-can-see", text: "What a click report shows" },
    {
      type: "table",
      head: ["Metric", "What it means", "Use it to"],
      rows: [
        ["Clicks per day", "Real visits each day", "See when interest rose or fell, for example after a reminder message"],
        ["Unique visitors", "Different people, estimated per day", "See how many people the link reached"],
        ["Country", "Approximate country from the IP address", "Check the link reached the right country or audience"],
        ["Device and browser", "Phone, tablet or desktop; Chrome, Safari…", "Make sure the page works well on the devices people really use"],
        ["Referrer", "The site that sent the visitor, if it says", "Compare Instagram, LinkedIn and other sites"],
        ["QR scans vs link clicks", "Whether the visitor scanned your QR code", "See if the poster or the online post worked better"],
      ],
    },
    {
      type: "p",
      text: "A note on referrers: many apps, including WhatsApp, open links without telling the site where the visitor came from. Those clicks appear as \"Direct\". This is normal and is why separate links per channel (below) are so useful.",
    },
    { type: "h2", id: "set-up-tracking", text: "How to set up click tracking that answers your question" },
    {
      type: "ol",
      items: [
        "[Create a free account](/signup) so your links and their analytics are saved. Links made without an account still work, but you can't see their reports.",
        "Decide what you want to compare. For a fest, it might be WhatsApp vs Instagram vs posters.",
        "Make one short link per channel, all pointing to the same page: `fest-wa`, `fest-insta`, `fest-poster`. Now each link's clicks are that channel's clicks, even when the referrer is missing.",
        "For printed material, use the link's QR code. QR scans are counted separately from normal clicks, so you can tell the poster apart from the online posts.",
        "If the destination site uses Google Analytics, add UTM tags too, so the visit is labelled there as well. See [how to use UTM parameters](/blog/how-to-use-utm-parameters).",
        "Check the report a day or two after each push, not every five minutes. Look at trends, not single clicks.",
      ],
    },
    {
      type: "tip",
      text: "A small shop example: print the same QR code on bills and on the counter stand, but make two short links for them. After a month you know which one brings people to your Google review page.",
    },
    { type: "h2", id: "reading-the-numbers", text: "Reading the numbers honestly" },
    {
      type: "ul",
      items: [
        "A click is not a visit to the page. Some people close the tab before the page loads, especially on slow networks. The destination site's own analytics may show fewer visits.",
        "A click is not a result. Registrations, orders and sign-ups happen on the destination page. Compare clicks with your form responses to find where people drop off.",
        "Small numbers jump around. Ten clicks one day and twenty the next is not a trend. Compare weeks, not days.",
        "Time zones matter. CometURL shows days in India time, so a click at 1 a.m. counts for the new day.",
      ],
    },
    { type: "h2", id: "privacy", text: "Tracking clicks without invading privacy" },
    {
      type: "p",
      text: "Click tracking should tell you how a link performs, not follow individual people. A few good habits:",
    },
    {
      type: "ul",
      items: [
        "Never put personal data in a link, such as a phone number, email address or name in the URL or in UTM tags. Links get forwarded and screenshotted.",
        "Prefer tools that don't keep raw IP addresses. CometURL stores only a one-day hash and deletes raw click data after 180 days.",
        "If you collect personal data on the destination page, for example in a form, tell people why and follow the law that applies to you, such as India's Digital Personal Data Protection Act, 2023.",
        "Don't make one unique link per person to see who clicked. It's rarely worth the trust you lose.",
      ],
    },
    {
      type: "p",
      text: "Once you trust the numbers, you can act on them: send a reminder in the groups that clicked least, move the poster to a busier spot, or post at the time your link gets the most clicks.",
    },
  ],
};

export default post;
