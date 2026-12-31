import { randomUUID } from "node:crypto";
import net from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// First-click and weekly emails (lib/mailer.js, lib/emailAlerts.js and the
// unsubscribe route). Real MongoDB and Redis, but no real email: the mail
// server is a small fake one on this machine, or a fake `open` function.

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { flushClicks, pushClickEvent } = await import("@/lib/clicks");
const { DAILY_EMAIL_LIMIT, reportWeek, sendDueEmails } = await import("@/lib/emailAlerts");
const { unsubscribeUrl } = await import("@/lib/emailPrefs");
const { emailConfig, MailError, openMailer } = await import("@/lib/mailer");
const { istDay } = await import("@/lib/time");
const { ClickModel } = await import("@/models/Click");
const { DailyStatModel } = await import("@/models/DailyStat");
const { LinkModel } = await import("@/models/Link");
const { UserModel } = await import("@/models/User");
const { GET, POST } = await import("@/app/api/email/unsubscribe/route");

const tag = randomUUID().slice(0, 8);
const HOUR = 60 * 60 * 1000;
const TUESDAY_NIGHT = new Date("2031-03-04T22:00:00+05:30"); // no weekly report at this time
const MONDAY = new Date("2031-03-03T09:05:00+05:30");
let prefix, sent, userIds, linkIds;

function switchOn() {
  vi.stubEnv("GMAIL_USER", "team@example.com");
  vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh ijkl mnop");
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://comet.example");
}

// A fake openMailer. fail(mail) may return an error to throw for that mail.
const fakeOpen = (fail = () => null) => async () => ({
  async send(mail) {
    const error = fail(mail);
    if (error) throw error;
    sent.push(mail);
  },
  close() {},
});
const run = (now, open = fakeOpen()) => sendDueEmails({ now, open, prefix });
// Other people's documents may be in the shared test database.
const mailsTo = (user) => sent.filter((mail) => mail.to === user.email);

async function newUser(fields = {}) {
  const user = await UserModel.create({ email: `mail-${randomUUID()}@comets-test.dev`, passwordHash: "x", ...fields });
  userIds.push(user._id);
  return user;
}
async function newLink(user, fields = {}) {
  const link = await LinkModel.create({
    code: `em${randomUUID().slice(0, 8)}`,
    longUrl: `https://example.com/${tag}`,
    userId: user?._id ?? null,
    createdVia: user ? "dashboard" : "guest",
    ...fields,
  });
  linkIds.push(link._id);
  return link;
}
const newStat = (user, link, day, clicks, qrClicks = 0) =>
  DailyStatModel.create({ userId: user._id, linkId: link._id, day, clicks, qrClicks });

beforeAll(connectDB);
beforeEach(() => {
  prefix = `test:${randomUUID()}:`;
  sent = [];
  userIds = [];
  linkIds = [];
  switchOn();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await Promise.all([
    UserModel.deleteMany({ _id: { $in: userIds } }),
    LinkModel.deleteMany({ _id: { $in: linkIds } }),
    DailyStatModel.deleteMany({ linkId: { $in: linkIds } }),
    ClickModel.deleteMany({ linkId: { $in: linkIds } }),
  ]);
});
afterAll(async () => {
  const keys = await getRedis().keys("test:*email*");
  if (keys.length > 0) await getRedis().del(...keys);
});

describe("switched off", () => {
  it("is off without both Gmail keys, and on a laptop", async () => {
    expect(emailConfig()).toEqual({ provider: "gmail", user: "team@example.com", pass: "abcdefghijklmnop" });
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    expect(emailConfig()).toBeNull();
    switchOn();
    vi.stubEnv("GMAIL_APP_PASSWORD", "");
    expect(emailConfig()).toBeNull();
  });

  it("sends nothing and changes nothing", async () => {
    vi.stubEnv("GMAIL_USER", "");
    const user = await newUser();
    const link = await newLink(user, { firstClickAlertAt: TUESDAY_NIGHT });
    const open = vi.fn();
    expect(await run(TUESDAY_NIGHT, open)).toBeNull();
    expect(open).not.toHaveBeenCalled();
    expect((await LinkModel.findById(link._id).lean()).firstClickAlertAt).toEqual(TUESDAY_NIGHT);
  });
});

describe("first click", () => {
  const click = (link) =>
    pushClickEvent({ eventId: randomUUID(), linkId: String(link._id), time: new Date().toISOString(), source: "link" }, { prefix });
  const flush = (flags = {}) =>
    flushClicks({
      prefix,
      enrich: async () => ({ visitorHash: randomUUID(), device: "mobile", browser: "Chrome", os: "Android", referrer: "", isBot: false, isRefresh: false, ...flags }),
    });
  const marked = async (link) => Boolean((await LinkModel.findById(link._id).lean()).firstClickAlertAt);

  it("marks only the first real click of an owned link", async () => {
    const user = await newUser();
    const [fresh, clicked, guest] = [await newLink(user), await newLink(user, { totalClicks: 4 }), await newLink(null)];

    await click(fresh);
    await flush({ isBot: true });
    expect(await marked(fresh)).toBe(false); // a bot is not a click

    for (const link of [fresh, fresh, clicked, guest]) await click(link);
    await flush();
    expect(await marked(fresh)).toBe(true); // two clicks in the first batch still count as "first"
    expect(await marked(clicked)).toBe(false);
    expect(await marked(guest)).toBe(false);

    await LinkModel.updateOne({ _id: fresh._id }, { $unset: { firstClickAlertAt: 1 } });
    await click(fresh);
    await flush();
    expect(await marked(fresh)).toBe(false);
  });

  it("sends one email, then groups later links after the gap", async () => {
    const user = await newUser();
    const first = await newLink(user, { firstClickAlertAt: TUESDAY_NIGHT });
    await run(TUESDAY_NIGHT);
    await run(TUESDAY_NIGHT);
    expect(mailsTo(user)).toHaveLength(1);
    expect(mailsTo(user)[0]).toMatchObject({ subject: "Aapke link par pehla click aaya" });
    expect(mailsTo(user)[0].text).toContain(`https://comet.example/${first.code}`);

    const soon = new Date(TUESDAY_NIGHT.getTime() + HOUR);
    await newLink(user, { firstClickAlertAt: soon });
    await newLink(user, { firstClickAlertAt: soon });
    await run(soon);
    expect(mailsTo(user)).toHaveLength(1);
    await run(new Date(TUESDAY_NIGHT.getTime() + 3 * HOUR));
    expect(mailsTo(user)).toHaveLength(2);
    expect(mailsTo(user)[1].subject).toBe("Aapke 2 links par pehla click aaya");
  });

  it("skips people who turned it off, blocked accounts and deleted links", async () => {
    const off = await newUser({ emailPrefs: { firstClick: false } });
    const blocked = await newUser({ status: "blocked" });
    const deleted = await newUser();
    const link = await newLink(off, { firstClickAlertAt: TUESDAY_NIGHT });
    await newLink(blocked, { firstClickAlertAt: TUESDAY_NIGHT });
    await newLink(deleted, { firstClickAlertAt: TUESDAY_NIGHT, isDeleted: true });
    await run(TUESDAY_NIGHT);
    expect([off, blocked, deleted].flatMap(mailsTo)).toEqual([]);
    expect(await marked(link)).toBe(false);
  });

  it("tries again later when Gmail refuses us, but not a wrong address", async () => {
    const user = await newUser();
    await newLink(user, { firstClickAlertAt: TUESDAY_NIGHT });
    expect(await run(TUESDAY_NIGHT, fakeOpen(() => new MailError("login refused")))).toMatchObject({ firstClick: 0, failed: 1 });
    expect(await run(TUESDAY_NIGHT)).toBeNull(); // paused
    await getRedis().del(`${prefix}email:pause`);
    await run(TUESDAY_NIGHT);
    expect(mailsTo(user)).toHaveLength(1);

    const typo = await newUser();
    const good = await newUser();
    await newLink(typo, { firstClickAlertAt: TUESDAY_NIGHT });
    await newLink(good, { firstClickAlertAt: TUESDAY_NIGHT });
    const refuse = fakeOpen((mail) => (mail.to === typo.email ? new MailError("no such user", { badRecipient: true }) : null));
    await run(TUESDAY_NIGHT, refuse);
    await run(TUESDAY_NIGHT);
    expect(mailsTo(good)).toHaveLength(1);
    expect(mailsTo(typo)).toHaveLength(0);
  });

  it("stops at the daily limit", async () => {
    const user = await newUser();
    const link = await newLink(user, { firstClickAlertAt: TUESDAY_NIGHT });
    await getRedis().set(`${prefix}email:sent:${istDay(TUESDAY_NIGHT)}`, DAILY_EMAIL_LIMIT);
    await run(TUESDAY_NIGHT);
    expect(sent).toEqual([]);
    expect(await marked(link)).toBe(true);
  });
});

describe("weekly report", () => {
  it("runs Monday to Wednesday, 9 AM to 9 PM India time, for the week before", () => {
    const week = { from: "2031-02-24", to: "2031-03-02", previousFrom: "2031-02-17" };
    expect(reportWeek(MONDAY)).toEqual(week);
    expect(reportWeek(new Date("2031-03-05T20:59:00+05:30"))).toEqual(week);
    for (const time of ["2031-03-03T08:59:00+05:30", "2031-03-03T21:00:00+05:30", "2031-03-06T10:00:00+05:30", "2031-03-02T10:00:00+05:30"]) {
      expect(reportWeek(new Date(time))).toBeNull();
    }
  });

  it("sends last week's numbers once, only to people with clicks who want it", async () => {
    const [user, quiet, off] = [await newUser(), await newUser(), await newUser({ emailPrefs: { weekly: false } })];
    const [top, second, gone] = [await newLink(user), await newLink(user), await newLink(user, { isDeleted: true })];
    await newStat(user, top, "2031-02-24", 5, 2);
    await newStat(user, top, "2031-03-02", 4);
    await newStat(user, second, "2031-02-26", 1);
    await newStat(user, gone, "2031-02-26", 2);
    await newStat(user, top, "2031-02-23", 7); // the week before
    await newStat(user, top, "2031-03-03", 50); // today
    await newStat(quiet, await newLink(quiet), "2031-02-20", 3);
    await newStat(off, await newLink(off), "2031-02-25", 3);

    expect(await run(MONDAY)).toMatchObject({ weekly: 1, failed: 0 });
    expect(await run(MONDAY)).toBeNull(); // this week is done
    await getRedis().del(`${prefix}email:weekly-done:2031-02-24`);
    await run(MONDAY); // the note on the user also stops a second one

    expect(sent).toHaveLength(1);
    const [mail] = mailsTo(user);
    expect(mail.subject).toBe("Pichhle hafte aapke links par 12 clicks");
    expect(mail.text).toContain("24 Feb se 2 Mar tak. Usse pichhle hafte se 5 zyada (tab 7 the).");
    expect(mail.text).toContain(`https://comet.example/${top.code}: 9 clicks\nhttps://comet.example/${second.code}: 1 click\n`);
    expect(mail.text).toContain("QR code se aaye: 2 clicks");
    expect(mail.text).not.toContain(gone.code);
  });
});

describe("the stop link", () => {
  const post = (url, body) => POST(new Request(url, { method: "POST", ...(body ? { body: new URLSearchParams(body) } : {}) }));
  const prefs = async (user) => {
    const { firstClick, weekly } = (await UserModel.findById(user._id).lean()).emailPrefs;
    return { firstClick, weekly };
  };

  it("changes nothing on GET, and turns emails off on POST", async () => {
    const user = await newUser();
    const url = unsubscribeUrl(user._id, "weekly");
    const res = await GET(new Request(url));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<form method="post">');
    expect(await prefs(user)).toEqual({ firstClick: true, weekly: true });

    // What Gmail's own Unsubscribe button sends.
    expect((await post(url, { "List-Unsubscribe": "One-Click" })).status).toBe(200);
    expect(await prefs(user)).toEqual({ firstClick: true, weekly: false });
    await post(url, { k: "all" });
    expect(await prefs(user)).toEqual({ firstClick: false, weekly: false });
  });

  it("refuses someone else's id and a missing signature", async () => {
    const [user, other] = [await newUser(), await newUser()];
    const forged = unsubscribeUrl(user._id, "all").replace(String(user._id), String(other._id));
    expect((await post(forged)).status).toBe(400);
    expect((await post(`https://comet.example/api/email/unsubscribe?u=${other._id}&k=all`)).status).toBe(400);
    expect(await prefs(other)).toEqual({ firstClick: true, weekly: true });
  });
});

describe("openMailer", () => {
  // A fake mail server: answers like Gmail and writes down what it received.
  function fakeServer(answers = {}) {
    const received = [];
    const server = net.createServer((socket) => {
      let inData = false;
      let buffer = "";
      socket.on("error", () => {});
      socket.write("220 fake ready\r\n");
      socket.on("data", (chunk) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\r\n")) !== -1) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          received.push(line);
          if (inData && line !== ".") continue;
          const word = line.split(" ")[0];
          if (line === ".") inData = false;
          if (word === "DATA") inData = true;
          const normal = { EHLO: "250-fake\r\n250-SIZE 1000\r\n250 AUTH PLAIN", AUTH: "235 ok", DATA: "354 go on" };
          socket.write(`${answers[line] ?? answers[word] ?? normal[word] ?? "250 ok"}\r\n`);
        }
      });
    });
    return new Promise((resolve) =>
      server.listen(0, "127.0.0.1", () =>
        resolve({ received, connect: () => net.connect(server.address().port, "127.0.0.1"), stop: () => server.close() }),
      ),
    );
  }
  const config = { user: "team@example.com", pass: "secret-pass" };
  const mail = { to: "a@example.com", subject: "Namaste ✉️ दोस्त", text: "Hi दोस्त\n.\nbye", html: "<p>Hi</p>", unsubscribeUrl: "https://comet.example/x" };

  it("logs in once and sends several emails", async () => {
    const server = await fakeServer();
    const mailer = await openMailer(config, server);
    await mailer.send(mail);
    await mailer.send({ ...mail, to: "b@example.com" });
    mailer.close();
    server.stop();

    const auth = server.received.filter((line) => line.startsWith("AUTH"));
    expect(auth).toEqual([`AUTH PLAIN ${Buffer.from("\0team@example.com\0secret-pass").toString("base64")}`]);
    expect(server.received.filter((line) => line.startsWith("RCPT"))).toEqual(["RCPT TO:<a@example.com>", "RCPT TO:<b@example.com>"]);
    expect(server.received.filter((line) => line === ".")).toHaveLength(2);
    expect(server.received).toContain("List-Unsubscribe: <https://comet.example/x>");
    expect(server.received).toContain(Buffer.from(mail.text).toString("base64"));
  });

  it("goes on after a wrong address, and never puts the password in an error", async () => {
    const server = await fakeServer({ "RCPT TO:<bad@example.com>": "550 5.1.1 no such user" });
    const mailer = await openMailer(config, server);
    await expect(mailer.send({ ...mail, to: "bad@example.com" })).rejects.toMatchObject({ badRecipient: true });
    await expect(mailer.send({ ...mail, to: "a@example.com>\r\nRCPT TO:<c@example.com" })).rejects.toMatchObject({ badRecipient: true });
    await mailer.send(mail);
    mailer.close();
    server.stop();
    expect(server.received.some((line) => line.includes("c@example.com"))).toBe(false);

    const locked = await fakeServer({ AUTH: "535 5.7.8 wrong password" });
    const error = await openMailer(config, locked).catch((e) => e);
    locked.stop();
    expect(error.badRecipient).toBe(false);
    expect(error.message).toBe("login refused: 535 5.7.8 wrong password");
  });

  it("treats Gmail's daily limit as our problem, not the address", async () => {
    const server = await fakeServer({ RCPT: "550 5.4.5 Daily user sending limit exceeded" });
    const mailer = await openMailer(config, server);
    await expect(mailer.send(mail)).rejects.toMatchObject({ badRecipient: false });
    mailer.close();
    server.stop();
  });
});
