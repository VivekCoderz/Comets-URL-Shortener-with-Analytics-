// Blog post: branded links with aliases, QR codes and UTM tags (format: lib/blog/index.js).
const post = {
  slug: "how-to-create-branded-short-links",
  title: "How to Create Branded Short Links for Your Shop, Club or Brand",
  seoTitle: "How to Create Branded Short Links for Your Brand",
  description:
    "Make short links that look like they belong to you: readable aliases, a consistent naming scheme, QR codes in your colours with your logo, and UTM tags for tracking. Plus when a custom domain is worth it.",
  datePublished: "2026-12-07",
  dateModified: "2026-12-20", // CometURL custom domains
  author: { name: "CometURL Team" },
  tags: ["branding", "custom-alias", "qr-codes", "marketing", "small-business"],
  tools: [
    { label: "Create a free account", href: "/signup" },
    { label: "Design a QR code with your logo", href: "/qr-code-generator" },
  ],
  body: [
    {
      type: "p",
      text: "A branded short link is one that looks like it comes from you. Compare `cometurl.vercel.app/x9tq2mb` with `cometurl.vercel.app/kavya-crafts-diwali`. The second tells people whose link it is and what's behind it before they tap. Add a QR code in your colours and a little tracking, and every link you share becomes a small, consistent piece of your brand.",
    },
    {
      type: "p",
      text: "This guide covers the parts of branding you can do for free today, and the one you may want later.",
    },
    { type: "h2", id: "what-makes-a-link-branded", text: "What makes a short link \"branded\"" },
    {
      type: "ul",
      items: [
        "A readable alias with your name or the campaign in it, instead of random letters.",
        "A naming pattern you repeat, so your links look related to each other.",
        "QR codes that match your colours and carry your logo.",
        "Tracking tags, so you know which post, poster or message brought people in.",
        "Optionally, your own domain in front of the slash, such as `go.yourbrand.in/offer`.",
      ],
    },
    {
      type: "p",
      text: "The first four need no money or technical setup. The last one does, and it isn't available on every service. We'll come back to it at the end.",
    },
    { type: "h2", id: "naming-scheme", text: "Step 1: Pick a naming scheme" },
    {
      type: "p",
      text: "Before making links, decide on a pattern and write it down. A simple one that works for most small brands is name, then what, then when or where:",
    },
    {
      type: "table",
      head: ["Who", "Pattern", "Examples"],
      rows: [
        ["Home bakery", "brand-product-occasion", "`ammas-cakes-menu`, `ammas-cakes-rakhi`"],
        ["College club", "club-event-year", "`dance-club-auditions-2026`, `dance-club-fest-2026`"],
        ["Clothing shop with two branches", "brand-thing-branch", "`sutra-catalogue-indore`, `sutra-catalogue-bhopal`"],
        ["Freelance designer", "name-thing", "`riya-portfolio`, `riya-rate-card`"],
      ],
    },
    {
      type: "p",
      text: "Keep it short: on CometURL an alias can be 3 to 30 characters of lowercase letters, numbers and single hyphens. If your brand name is long, use a short form you'll use everywhere. Consistency matters more than cleverness.",
    },
    { type: "h2", id: "create-the-link", text: "Step 2: Create the link with your alias" },
    {
      type: "ol",
      items: [
        "[Create a free account](/signup) and log in. You can shorten links without one, but an account lets you edit the link later, see its analytics, and keep all your branded links in one list.",
        "In the dashboard, open \"My links\" and paste the long URL.",
        "Type your alias in the alias box, for example `ammas-cakes-menu`. Aliases aren't case-sensitive, so you never have to worry about capital letters.",
        "Press \"Shorten\". If the alias is already taken, add your town, a year or another word from your scheme.",
      ],
    },
    {
      type: "tip",
      text: "Branded links get printed, so make sure you can change them. Because you're logged in, you can edit the destination later (say, a new menu PDF) and the same link and QR code keep working.",
    },
    { type: "h2", id: "add-utm-tags", text: "Step 3: Add UTM tags so you know what worked" },
    {
      type: "p",
      text: "UTM tags are labels added to the long link, like `utm_source=instagram`. If the destination site uses Google Analytics or a similar tool, it reads them and shows where each visitor came from. In CometURL's dashboard form, open \"UTM tags\" and either type the values or tap a preset: Instagram, WhatsApp, LinkedIn, Email or Poster. The form turns what you type into the lowercase, hyphenated style analytics tools expect, so \"Diwali Sale 2026\" becomes `diwali-sale-2026`, and adds the tags to the long link before shortening it.",
    },
    {
      type: "p",
      text: "The short link stays clean; the tags are hidden inside the long link it points to. For naming rules and examples, see [how to use UTM parameters](/blog/how-to-use-utm-parameters).",
    },
    { type: "h2", id: "branded-qr-code", text: "Step 4: Make a QR code in your colours" },
    {
      type: "p",
      text: "Open the link in your dashboard to design its QR code: pick a foreground and background colour from your brand, upload your logo (PNG or JPG), and choose a size from 128 to 1024 pixels. Save the style so the same design is used every time you download it.",
    },
    {
      type: "ul",
      items: [
        "Use your darkest brand colour for the code and a very light background. If the colours are too similar, CometURL warns you, because many phones can't scan low-contrast codes.",
        "Use a simple logo, like an icon or initials, not a full logo with small text. It sits in the middle and is kept small, so detail is lost anyway.",
        "Download the largest size for print and test the printed proof with a few different phones.",
        "Print the short link as text below the code, so people who can't scan can still type it.",
      ],
    },
    {
      type: "p",
      text: "QR scans are counted separately from normal clicks, so you can see how the printed material performs next to your online posts. More about printing in [URL shortener vs QR code](/blog/url-shortener-vs-qr-code).",
    },
    { type: "h2", id: "use-them-consistently", text: "Step 5: Use your links everywhere, the same way" },
    {
      type: "ul",
      items: [
        "Instagram bio: one link you update when the offer changes, instead of a new link each time.",
        "WhatsApp Business: in your status, catalogue messages and quick replies. A link with your name in it looks less like spam in a customer's chat.",
        "Packaging, bills and visiting cards: the QR code and the printed alias together.",
        "Posters for events: one link per event and year, so last year's link can keep pointing to last year's photos.",
      ],
    },
    {
      type: "p",
      text: "Keep a simple sheet with each alias, where it's used and what it points to. When something changes, you'll know which link to edit.",
    },
    { type: "h2", id: "custom-domains", text: "What about a custom domain?" },
    {
      type: "p",
      text: "The strongest form of branding is a short link on your own domain, like `go.ammascakes.in/menu`. It means buying a domain, renewing it every year, and adding DNS records so it points to a link service that supports custom domains. Several link services offer this, usually on paid plans.",
    },
    {
      type: "p",
      text: "On CometURL, custom domains are part of the Pro and Business plans; free links use the `cometurl.vercel.app` domain. For most shops, clubs and freelancers a clear alias and a branded QR code already do the job. If your business sends links to large numbers of customers by SMS or email and recognition in the domain matters, a custom domain is worth it. The [custom URL guide](/blog/what-is-a-custom-url) compares the two options.",
    },
    { type: "h2", id: "checklist", text: "Branded link checklist" },
    {
      type: "ol",
      items: [
        "Naming scheme written down and used for every new link.",
        "Alias that says who and what, short enough to type.",
        "UTM tags on links to your own website.",
        "QR code in your colours, with a simple logo, tested on real phones.",
        "Short link printed under every QR code.",
        "A list of where each link is used, so you can edit with confidence.",
      ],
    },
  ],
};

export default post;
