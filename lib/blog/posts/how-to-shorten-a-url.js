// Blog post: a practical guide to shortening a link (format: lib/blog/index.js).
const post = {
  slug: "how-to-shorten-a-url",
  title: "How to Shorten a URL: A Simple Step-by-Step Guide",
  description:
    "Learn how to shorten a long link in under a minute, pick a short link people can read, and avoid the mistakes that make shared links fail on WhatsApp, Instagram and posters.",
  datePublished: "2026-12-07",
  author: { name: "CometURL Team" },
  tags: ["url-shortener", "basics", "whatsapp", "custom-alias"],
  tools: [
    { label: "Shorten a link", href: "/" },
    { label: "Make a QR code", href: "/qr-code-generator" },
  ],
  body: [
    {
      type: "p",
      text: "Long links are hard to share. A Google Form for your college fest, a product page on an online store or a Google Maps location can easily be 150 characters of letters, numbers and `%20` codes. Pasted into a WhatsApp group or printed on a poster, they look messy, they break across lines, and nobody can type them by hand. A URL shortener turns that long address into something like `cometurl.vercel.app/techfest-2026` that opens the same page.",
    },
    {
      type: "p",
      text: "This guide shows how to shorten a link, how to choose a short link people can read, and what to check before you share it.",
    },
    { type: "h2", id: "what-a-url-shortener-does", text: "What a URL shortener does" },
    {
      type: "p",
      text: "A URL shortener stores your long link under a short code. When someone opens the short link, the shortener's server looks up the code and sends the browser on to the long link. This is called a redirect, and it usually takes a fraction of a second. The person clicking does not have to do anything: they simply land on the original page.",
    },
    {
      type: "p",
      text: "Because every click passes through the shortener, it can also count clicks, show where they came from, and let you change the destination later without changing the short link. If you want the details, read [how URL shorteners work](/blog/how-url-shorteners-work).",
    },
    { type: "h2", id: "step-by-step", text: "How to shorten a URL, step by step" },
    {
      type: "p",
      text: "Here is how it works on [CometURL](/). The steps are similar on most shorteners.",
    },
    {
      type: "ol",
      items: [
        "Copy the long link. On a phone, use the share button in the app or browser and choose \"Copy link\". On a computer, copy it from the address bar so you get the full address, including `https://`.",
        "Open the [CometURL home page](/) and paste the link into the box.",
        "Optional: open \"Advanced options\" and type your own ending, such as `diwali-sale`. This is called a custom alias. Leave it empty and you get a random short code instead.",
        "Press \"Shorten\". Your short link appears with buttons to copy it, share it on WhatsApp or LinkedIn, and make a QR code.",
        "Open the short link once yourself, on your phone, before you share it anywhere.",
      ],
    },
    {
      type: "p",
      text: "You don't need an account to shorten a link. A free account saves your links in a dashboard, shows click analytics, and lets you edit a link later. It also adds options such as an expiry date, a click limit and a password.",
    },
    {
      type: "tip",
      text: "If you will print the link or put it on a poster, log in before you shorten it. Then you can change where it points later, for example from the registration form to the results page, without reprinting anything.",
    },
    { type: "h2", id: "choose-a-good-short-link", text: "Choosing a short link people can read" },
    {
      type: "p",
      text: "A random code like `x7kp2wd` works, but a readable alias works better when people have to type or remember the link. Compare these two:",
    },
    {
      type: "ul",
      items: [
        "`cometurl.vercel.app/k3m9qz4`: fine for a link people will only tap.",
        "`cometurl.vercel.app/sharma-sweets-menu`: easy to read aloud, type from a poster, or recognise in a chat.",
      ],
    },
    {
      type: "p",
      text: "On CometURL, an alias can be 3 to 30 characters long and use only lowercase letters, numbers and single hyphens. Aliases are not case-sensitive, so `/Fest` and `/fest` open the same link, and nobody lands on the wrong page because of a capital letter. Words that are already pages of the site, like `pricing` or `login`, are reserved. Each alias can belong to only one link, so if your first choice is taken, add a year or a place, such as `fest-2026` or `fest-jaipur`.",
    },
    {
      type: "p",
      text: "Good aliases are short, say what the page is, and avoid characters people confuse, like a long run of `1`s and `l`s. More ideas are in [what is a custom URL](/blog/what-is-a-custom-url).",
    },
    { type: "h2", id: "where-short-links-help", text: "Where short links help most" },
    {
      type: "ul",
      items: [
        "WhatsApp groups and broadcasts: a clean link reads better than a wall of characters, and WhatsApp still shows a preview card of the page it leads to.",
        "Instagram bio: you get one link in the bio, so a short, readable link that you can point to a new page every week is very useful.",
        "College fests and events: put one short link on posters, standees and the event's Instagram page, and change it from the registration form to the schedule when the time comes.",
        "Small shops: a short link to your Google Maps location, menu or catalogue fits on a visiting card, a bill or a sticker on the counter.",
        "SMS and printed material: every character counts in SMS, and nobody can tap a link printed on paper. People have to type it, so it must be short.",
      ],
    },
    { type: "h2", id: "checklist-before-sharing", text: "A quick checklist before you share" },
    {
      type: "ol",
      items: [
        "Open the short link on your phone with mobile data, not only on the laptop where you are logged in. Some pages, like Google Drive files, only open for people who have been given access.",
        "Check that the destination is the exact page you meant, not a search results page or a preview link.",
        "Make sure the long link starts with `https://`. Many browsers warn people about plain `http://` pages.",
        "If the link goes to a form or a sale that ends, decide what should happen afterwards. With a free account you can set an expiry date, or send people to a different page.",
        "If you share the same page in many places, think about using one short link per place (one for WhatsApp, one for Instagram) so the analytics show which place worked. See [how to track link clicks](/blog/how-to-track-link-clicks).",
      ],
    },
    { type: "h2", id: "common-mistakes", text: "Common mistakes to avoid" },
    {
      type: "ul",
      items: [
        "Shortening a link that only works for you. Links to admin pages, Drive files without sharing turned on, or pages behind a login will fail for everyone else.",
        "Copying the link from inside an app's in-app browser. These sometimes add tracking parameters or a different domain. Open the page in your normal browser and copy from there.",
        "Making a new short link every time you share the same page. You lose the full picture of clicks. Reuse the link, or make separate links on purpose for separate places.",
        "Choosing an alias that will be wrong next year, like `fest-results` for an event that repeats every year. Add the year: `fest-results-2026`.",
        "Printing a link you have never tested. Always open it once from the printed proof or a photo of it.",
      ],
    },
    { type: "h2", id: "do-short-links-expire", text: "Do short links stop working?" },
    {
      type: "p",
      text: "On CometURL, a short link keeps working until you set an expiry date or click limit, turn it off, or delete it. When a link has expired, visitors see a clear \"link expired\" page, or a fallback page you choose; a link you turn off shows the same expired page. The website behind every link is also checked with Cloudflare's malware and phishing filter when the link is made, and again every week while people use it. Links found to be harmful are blocked, so it's harder to hide a dangerous site behind a short link.",
    },
    {
      type: "p",
      text: "Different shorteners have different rules here, so if a link matters to you, read the service's terms and keep a list of where you used each link.",
    },
    { type: "h2", id: "next-steps", text: "Next steps" },
    {
      type: "p",
      text: "Once you can shorten a link, the next useful skills are tracking how many people opened it and making a QR code for places where people can't tap. Start with [how to track link clicks](/blog/how-to-track-link-clicks), then read [URL shortener vs QR code](/blog/url-shortener-vs-qr-code) to decide which one fits each place you share.",
    },
  ],
};

export default post;
