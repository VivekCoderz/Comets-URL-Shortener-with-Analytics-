// Blog post: custom aliases vs branded domains (format: lib/blog/index.js).
const post = {
  slug: "what-is-a-custom-url",
  title: "What Is a Custom URL? Aliases, Vanity URLs and Branded Domains Explained",
  seoTitle: "What Is a Custom URL? Aliases and Branded Domains",
  description:
    "A custom URL replaces a random short code with words you choose. Learn the difference between a custom alias and a branded domain, how to pick a good one, and what CometURL supports today.",
  datePublished: "2026-12-07",
  dateModified: "2026-12-20", // CometURL custom domains
  author: { name: "CometURL Team" },
  tags: ["custom-alias", "branding", "url-shortener", "basics"],
  tools: [
    { label: "Create a custom short link", href: "/" },
    { label: "See all features", href: "/features" },
  ],
  body: [
    {
      type: "p",
      text: "When people say \"custom URL\" they can mean two quite different things: choosing the words after the slash of a short link, or using a whole domain of your own. Both make a link easier to read and trust, but they cost different amounts of effort and money. This guide explains both, so you can pick what you actually need.",
    },
    { type: "h2", id: "parts-of-a-short-link", text: "The two parts of a short link" },
    {
      type: "p",
      text: "Every short link has a domain and a path. In `cometurl.vercel.app/chai-adda-menu`:",
    },
    {
      type: "ul",
      items: [
        "`cometurl.vercel.app` is the domain. It tells the browser which server to ask, and it tells people which service made the link.",
        "`chai-adda-menu` is the path, also called the back-half, code or slug. It tells the server which of its many links you want.",
      ],
    },
    {
      type: "p",
      text: "A custom URL changes one of these parts. Changing the path is called a custom alias. Changing the domain is called a branded or custom domain.",
    },
    { type: "h2", id: "custom-alias", text: "Custom alias: your words after the slash" },
    {
      type: "p",
      text: "By default a shortener picks a random code, like `cometurl.vercel.app/q8xzp4k`. With a custom alias you choose it yourself: `cometurl.vercel.app/robotics-club`. People sometimes call this a vanity URL.",
    },
    {
      type: "p",
      text: "A custom alias is free on most shorteners, takes a few seconds, and needs no technical setup. It is the right choice for most students, clubs, freelancers and small shops.",
    },
    {
      type: "p",
      text: "CometURL supports custom aliases for everyone, even without an account: on the [home page](/), open \"Advanced options\" and type the alias you want. The rules are simple:",
    },
    {
      type: "ul",
      items: [
        "3 to 30 characters.",
        "Lowercase letters `a-z`, numbers `0-9` and single hyphens. No spaces, underscores, dots or emoji, and no hyphen at the start or end.",
        "Not case-sensitive: `/Robotics-Club` and `/robotics-club` are the same link, so a capital letter can never send someone to the wrong page.",
        "Words that are already pages of the site, such as `login`, `pricing`, `docs` or `blog`, are reserved.",
        "First come, first served: an alias belongs to one link only. If it is taken, you'll be asked to choose another.",
      ],
    },
    { type: "h2", id: "branded-domain", text: "Branded domain: your own domain for short links" },
    {
      type: "p",
      text: "A branded domain replaces the shortener's domain with one you own, for example `go.sharmasweets.in/menu` instead of a shortener's address. People see your name before they tap, which helps trust and recognition, especially for businesses sending links by SMS or email.",
    },
    {
      type: "p",
      text: "Setting one up takes more work than an alias:",
    },
    {
      type: "ol",
      items: [
        "Buy a domain from a domain registrar. A short `.in` or `.com` domain costs money every year, and very short ones are expensive or already taken.",
        "Point it, or a subdomain such as `go.`, to the shortener by adding DNS records in the registrar's settings.",
        "Wait for the change to take effect, then make sure HTTPS works on that domain.",
        "Keep renewing the domain. If it expires, every link you ever printed with it stops working, and someone else may buy it.",
      ],
    },
    {
      type: "p",
      text: "Many link services offer branded domains, often on paid plans. On CometURL, custom domains are part of the Pro and Business plans; free links use the `cometurl.vercel.app` domain.",
    },
    { type: "h2", id: "compare", text: "Alias vs branded domain at a glance" },
    {
      type: "table",
      head: ["", "Custom alias", "Branded domain"],
      rows: [
        ["Example", "`cometurl.vercel.app/robotics-club`", "`go.yourclub.in/join`"],
        ["Cost", "Usually free", "Domain fee every year, often a paid plan too"],
        ["Setup", "Type a word", "Buy a domain, add DNS records, wait"],
        ["Shows your name", "In the path", "In the domain, before the slash"],
        ["Risk", "Alias may already be taken", "Links break if the domain lapses"],
        ["On CometURL", "Yes, for everyone", "On Pro and Business plans"],
      ],
    },
    { type: "h2", id: "pick-a-good-alias", text: "How to pick a good alias" },
    {
      type: "ul",
      items: [
        "Say what's behind the link: `ncc-camp-form` beats `form1`.",
        "Keep it short enough to read aloud and type from a poster. Two or three words is usually plenty.",
        "Add a year or edition for things that repeat: `techfest-2026`, not `techfest`. Next year you'll want a fresh link, and the old one can keep pointing to the old results.",
        "Add a place or channel when it helps: `menu-andheri` and `menu-thane` for two branches, or `fest-poster` and `fest-insta` to compare where clicks come from.",
        "Avoid words that are easy to misspell or that mean something odd when joined together. Read the alias out loud once.",
        "Use hyphens between words. `chaiaddamenu` is hard to read; `chai-adda-menu` isn't.",
      ],
    },
    {
      type: "tip",
      text: "Making an alias for a printed poster? Log in first. Then you can change where the link goes later, for example from the form to a \"registrations closed\" page, without reprinting.",
    },
    { type: "h2", id: "trust-and-safety", text: "Custom URLs and trust" },
    {
      type: "p",
      text: "A readable alias makes people more willing to tap, but readers should know it is not proof of who made the link. Anyone can create an alias like `free-recharge` on a public shortener. The domain tells you the service; the alias is just text someone typed. If you receive a short link you aren't sure about, ask the sender or check where it leads before entering any details.",
    },
    {
      type: "p",
      text: "This is also why shorteners check destinations. CometURL checks the website behind every link with Cloudflare's malware and phishing filter when the link is created and again every week while people use it, gives each link a risk score, and lets anyone [report a harmful link](/report).",
    },
    { type: "h2", id: "when-you-need-what", text: "Which one do you need?" },
    {
      type: "ul",
      items: [
        "Sharing links for a class, club, event or small shop: a custom alias is enough. It's free and quick.",
        "Running a brand that sends links to thousands of customers by SMS or email: a branded domain is worth considering for recognition, with a service that supports it.",
        "Printing links on packaging or permanent signs: whatever you choose, pick a service you expect to stay around, and keep the ability to edit the destination.",
      ],
    },
    {
      type: "p",
      text: "To go further than the link itself, with a QR code in your colours and tracked campaigns, read [how to create branded short links](/blog/how-to-create-branded-short-links).",
    },
  ],
};

export default post;
