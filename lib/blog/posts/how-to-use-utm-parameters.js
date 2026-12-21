// Blog post: UTM parameters explained (format: lib/blog/index.js).
const post = {
  slug: "how-to-use-utm-parameters",
  title: "How to Use UTM Parameters: The Five Tags, Naming Rules and Common Mistakes",
  seoTitle: "How to Use UTM Parameters: Tags, Rules, Mistakes",
  description:
    "UTM parameters tell your analytics where each visitor came from. Learn the five standard tags, a naming convention that keeps reports clean, real examples for Instagram, WhatsApp and posters, and the mistakes to avoid.",
  datePublished: "2026-12-07",
  author: { name: "CometURL Team" },
  tags: ["utm", "analytics", "marketing"],
  tools: [
    { label: "Create a free account", href: "/signup" },
    { label: "Shorten a link", href: "/" },
  ],
  body: [
    {
      type: "p",
      text: "You posted about your coaching centre's new batch on Instagram, sent it to WhatsApp groups and put up posters. Your website's analytics shows 300 visits, but from where? Without help, much of that traffic shows up as \"direct\" or lumped together. UTM parameters fix this by labelling each link you share, so the analytics on your site can tell the visits apart.",
    },
    { type: "h2", id: "what-are-utm-parameters", text: "What UTM parameters are" },
    {
      type: "p",
      text: "UTM parameters are ordinary query parameters added to the end of a URL. The name comes from Urchin Tracking Module, the tool that later became Google Analytics. A tagged link looks like this:",
    },
    {
      type: "p",
      text: "`https://example.in/new-batch?utm_source=instagram&utm_medium=social&utm_campaign=jee-batch-2026`",
    },
    {
      type: "p",
      text: "The page opens exactly as before; the visitor sees nothing different. But when the page loads, an analytics tool on it, such as Google Analytics, reads the tags and records the visit as coming from Instagram, social, for the `jee-batch-2026` campaign.",
    },
    {
      type: "p",
      text: "Two things follow from this. First, UTM tags only help on sites where you can see the analytics, usually your own website. Tagging a link to someone else's page gives you nothing. Second, the tags are read by the destination site, not by the link shortener: a shortener such as CometURL counts clicks on its own and doesn't need UTM tags for that.",
    },
    { type: "h2", id: "the-five-parameters", text: "The five standard parameters" },
    {
      type: "table",
      head: ["Parameter", "Answers", "Examples"],
      rows: [
        ["`utm_source`", "Which site, app or place sent the visitor?", "`instagram`, `whatsapp`, `newsletter`, `poster`"],
        ["`utm_medium`", "What kind of channel was it?", "`social`, `email`, `cpc`, `qr`, `referral`"],
        ["`utm_campaign`", "Which campaign or promotion?", "`diwali-sale-2026`, `techfest-2026`"],
        ["`utm_term`", "Which paid keyword? (mostly for search ads)", "`jee-coaching-jaipur`"],
        ["`utm_content`", "Which version of the post or ad?", "`reel-1`, `story-swipe`, `poster-canteen`"],
      ],
    },
    {
      type: "p",
      text: "Source, medium and campaign are the ones to use almost every time. Term and content are optional: use content when you want to compare two versions of the same post or two poster locations, and term mainly for paid search ads. Google Analytics 4 also understands some newer tags, such as `utm_id`, but the five above are the standard set every tool knows.",
    },
    { type: "h2", id: "naming-conventions", text: "Naming conventions that keep reports clean" },
    {
      type: "p",
      text: "Analytics tools treat every different spelling as a different value. Google Analytics 4 is case-sensitive, so `Instagram`, `instagram` and `insta` become three separate rows in your report. A few rules prevent this:",
    },
    {
      type: "ul",
      items: [
        "Lowercase everything: `instagram`, never `Instagram`.",
        "Use hyphens instead of spaces: `diwali-sale-2026`. Spaces become `%20` or `+` in the URL and are easy to get wrong.",
        "Pick one name per source and stick to it: decide on `whatsapp`, not sometimes `wa` and sometimes `whatsapp-group`.",
        "Use common medium values: analytics tools group traffic into channels such as social, email and paid search partly by `utm_medium`. Values like `social`, `email` and `cpc` are recognised; made-up ones may land in an \"unassigned\" bucket.",
        "Put the year in campaign names for things that repeat: `techfest-2026`, so next year's numbers don't mix with this year's.",
        "Keep a shared sheet with the values your team uses. Copy from it instead of typing from memory.",
      ],
    },
    { type: "h2", id: "examples", text: "Examples for common situations" },
    {
      type: "p",
      text: "A clothing shop running a Diwali sale on its website:",
    },
    {
      type: "ul",
      items: [
        "Instagram reel: `utm_source=instagram&utm_medium=social&utm_campaign=diwali-sale-2026&utm_content=reel`",
        "Instagram bio: `utm_source=instagram&utm_medium=social&utm_campaign=diwali-sale-2026&utm_content=bio`",
        "WhatsApp broadcast: `utm_source=whatsapp&utm_medium=chat&utm_campaign=diwali-sale-2026`",
        "Email to customers: `utm_source=newsletter&utm_medium=email&utm_campaign=diwali-sale-2026`",
        "Poster QR at the shop entrance: `utm_source=poster&utm_medium=qr&utm_campaign=diwali-sale-2026&utm_content=entrance`",
      ],
    },
    {
      type: "p",
      text: "Now the report can show total sale visits by campaign, split by source, and even compare the reel against the bio link.",
    },
    {
      type: "p",
      text: "A college fest website could do the same with `utm_campaign=techfest-2026` and a different `utm_content` for each poster spot: `poster-canteen`, `poster-library`, `poster-hostel`.",
    },
    { type: "h2", id: "utm-with-short-links", text: "UTM tags and short links work well together" },
    {
      type: "p",
      text: "Tagged links are long and ugly. Nobody wants to paste the Diwali reel link above into a caption, and on a poster it would be unreadable. The answer is to add the tags first, then shorten the tagged link. People see `cometurl.vercel.app/diwali-reel`; your analytics still gets every tag.",
    },
    {
      type: "p",
      text: "On CometURL, the dashboard's link form has a \"UTM tags\" section for source, medium and campaign, with presets for Instagram, WhatsApp, LinkedIn, Email and Poster. It lowercases and hyphenates what you type (\"Diwali Sale 2026\" becomes `diwali-sale-2026`) and adds the tags to the long link before shortening it. For `utm_term` or `utm_content`, add them to the long URL yourself before pasting it.",
    },
    {
      type: "tip",
      text: "Combine both kinds of tracking: CometURL's analytics shows clicks on each short link, even when the destination isn't your site, and UTM tags show what those visitors did on your site, such as which pages they viewed or whether they bought something.",
    },
    { type: "h2", id: "common-mistakes", text: "Common mistakes" },
    {
      type: "ol",
      items: [
        "Tagging internal links. Don't add UTM tags to links from one page of your site to another, such as a homepage banner. Your analytics may then treat the visitor as arriving from a new campaign and lose where they really came from.",
        "Mixed capitals and spellings. `Instagram` vs `instagram` splits your data. Lowercase everything.",
        "Putting personal data in tags. Never put a name, phone number or email in a UTM value. Links get forwarded, and Google Analytics' rules forbid sending personal information.",
        "Breaking the URL. If the link already has a `?`, add tags with `&`, not a second `?`. Tags also belong before any `#section` part of the URL. A builder handles this for you.",
        "Tagging links to pages you can't measure. A tagged link to a Google Form or someone else's site does nothing for you. Use separate short links per channel instead and compare their clicks.",
        "Changing names halfway through. If a campaign starts as `diwali-sale` and becomes `diwali-2026` midway, your report is split in two. Decide once.",
        "Never checking. After publishing, open the link and check that the visit appears in your analytics' real-time view with the right source and campaign.",
      ],
    },
    { type: "h2", id: "quick-start", text: "A quick start" },
    {
      type: "ol",
      items: [
        "Pick your campaign name, lowercase with a year: `new-batch-2026`.",
        "List the places you'll share it and give each a source and medium.",
        "Build the tagged links, ideally with a builder so the format is always right.",
        "Shorten each one with a clear alias, so you get click counts per channel too. See [how to create branded short links](/blog/how-to-create-branded-short-links).",
        "After a week, compare sources in your analytics and short-link clicks side by side, and put more effort where it works.",
      ],
    },
  ],
};

export default post;
