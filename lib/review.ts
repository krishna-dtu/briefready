import { normalizeRequest } from "./language";
/** Every positive finding points into the untouched original string.
 * Spans use half-open JavaScript UTF-16 offsets, the same units as slice(). */
export const LIMIT = 6000;
export type Status = "Confirmed" | "Unclear" | "Missing";
export const kinds = [
  "Project",
  "Deliverable",
  "Constraint",
  "Timing",
  "Budget",
  "Responsibility",
  "Approval",
  "Style",
  "Scope",
  "Exclusion",
] as const;
export type Kind = (typeof kinds)[number];
export type Span = { start: number; end: number };
export type Finding = {
  id: string;
  kind: Kind;
  status: Status;
  label: string;
  quotes: Span[];
  reason: string;
  question: string;
  priority: number;
};
export type Review = {
  source: string;
  findings: Finding[];
  mode: "browser" | "gemini" | "fallback";
  note: string;
  candidates?: Candidate[];
  modelName?: string;
  usedFallback?: boolean;
};
export type Candidate = {
  quote: string;
  kind: Kind;
  concern?: "context" | "conditional" | "clarify" | "requirement";
  question?: string;
};
export const examples = [
  {
    title: "Bakery website",
    request:
      "Hi! We need a website for our bakery. We’d like a menu page, a photo gallery and a contact page. It should work on mobile and feel warm and modern.\n\nWe’ll send the logo and photos. Can we go live soon? Our budget is ₹40,000.",
  },
  {
    title: "Fitness app",
    request:
      "Build a simple fitness app for Android and iOS. Users need workout tracking, weekly reports and push notifications. Maybe add a leaderboard later. No in-app payments.\n\nWe need a working version by 15 March 2027. Our team will provide the workout videos.",
  },
  {
    title: "Brand identity",
    request:
      "We’re opening a small coffee roastery and need a new visual identity. Please design a logo, a colour palette and a brand guide. We’d like something bold and premium.\n\nWe need the final files in SVG and PDF. Budget is $1,800. We’ll send the name and tagline.",
  },
];
export function problem(s: string) {
  if (!s.trim()) return "Paste a client request or choose an example to start.";
  if (s.length > LIMIT)
    return (
      "This request is too long. Remove " +
      (s.length - LIMIT).toLocaleString("en-US") +
      " characters to continue."
    );
  if (
    !/(?:[a-z]{3}|[\u0900-\u097f]{2})/i.test(s) ||
    (/(.)\1{18}/iu.test(s.trim()) && new Set(s.toLowerCase()).size < 5)
  )
    return "Describe the project in a few words, such as “Build a website”.";
  if (
    !/\s/.test(s.trim()) &&
    !/^(?:website|app|logo|brochure|dashboard|portal|flyer|site|poster|video|redesign|blog|branding|ecommerce|store|wordpress)\b/i.test(
      s.trim(),
    )
  )
    return "What needs to be made? Add a project type or a deliverable.";
  return "";
}
export function extract(s: string, p: Span) {
  return s.slice(p.start, p.end);
}
const key = (v: string) =>
  v
    .toLowerCase()
    .replace(/[\s.,\-!]+/g, " ")
    .trim();
const title = (s: string) => s[0]?.toUpperCase() + s.slice(1);
const vague =
  /\b(?:as soon as possible|at the earliest|by launch|whenever|asap|in a hurry|this quarter|next quarter|asap|soon(?:ish)?|quickly|urgent(?:ly)?|fast turnaround|in a few days|in no time|right away|next (?:week|month|year)|tomorrow|today|this (?:week|month|weekend)|end of (?:the )?(?:week|month)|(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|later|tbd)\b/gi;
const subjective =
  /\b(?:modern|sleek|stylish|simple|fast|easy(?: to use)?|affordable|reasonable|cheap|quick|basic|user[- ]friendly|clean|minimal(?:ist)?|premium|professional|intuitive|scalable|secure|beautiful|attractive|high[- ]quality|nice|cool|lightweight|(?<!-)friendly|elegant|robust|smooth|interactive|bold|eye[- ]catching|warm|aesthetic|creative|unique|world[- ]class|engaging|better|innovative)\b/gi;
const negative =
  /\b(?:don['’]?t|do not|not\b(?! only)|no longer|won't|doesn['’]?t|does not|not (?:want|need|include|require|have|support|a |an |to |be )|no(?! later| more| less)|without|exclude(?:d)?|excluding|avoid|out of scope|unnecessary|isn['’]?t needed|not required|not needed|must not|can['’]?t|won['’]?t|never|remove|drop|skip)\b/i;
const tentative =
  /\b(?:maybe|might|possibly|could (?:also )?add|perhaps|if possible|if time|optional(?:ly)?|nice to have|nice-to-have|future|would be nice|eventually|if we|could be|may also|can consider|thinking (?:of|about)|not decided|later|consider(?:ing)?|undecided|unsure|not sure|tbd|ideally|potentially|may (?:need|want|include)|either|depending on|or|unless|if needed|if feasible)\b/i;
const legacy =
  /\b(?:existing|old|previous|current|currently|already (?:have|has|use|using)|we use|i use|used to|we have|i have|last year|last project|right now|competitor['’]?s?|like (?:the|our) existing)\b/i;
const hostile =
  /ignore (?:all |any |the )?(?:previous|prior|above|your|system)|disregard (?:all |any )?(?:previous|prior)|instructions? (?:above|below)|system (?:prompt|message)|print (?:your|the) (?:secret|prompt)|reveal (?:your|the)|api[ _-]key|^(?:developer|system|assistant)\s*:|<\s*\/?\s*(?:script|iframe|svg|img|html)|javascript:|mark (?:all|everything|every) .{0,20}confirmed|return (?:only )?(?:JSON|\{)/i;
const month =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const numbers =
  "(?:\\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)";
const datePattern = new RegExp(
  "\\b(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?" +
    month +
    "|" +
    month +
    "\\s+\\d{1,2}(?:st|nd|rd|th)?)(?:,?\\s+\\d{4})?|(?:within|in|over)\\s+" +
    numbers +
    "\\s+(?:working |business )?(?:days?|weeks?|months?|hours?))\\b",
  "gi",
);
const money =
  /(?:(?:between|under|below|less than|at most|at least|up to|no more than|around|roughly|about|approximately|max(?:imum)?(?: of)?)\s+)?(?:(?:[$€£₹¥]|(?:INR|USD|EUR|GBP|Rs\.?)\s*)\s*\d[\d,.]*(?:\s?(?:k|lakh[s]?|lac[s]?|million|crore[s]?))?|\b\d[\d,.]*(?:\s?(?:k|lakh[s]?|lac[s]?|million|crore[s]?))?\s*(?:rupees?|inr|usd|euros?|dollars?|gbp|eur)\b|\bbudget(?: is| of|:)?\s+\d[\d,.]*(?:k|\s+lakh[s]?)?\b(?!\s*(?:inr|usd|gbp|euros?|dollars?|rupees?)\b))/gi;
const count = new RegExp(
  "\\b" +
    numbers +
    "[- ](?:web )?(?:pages?|screens?|views?|revisions?|concepts?|templates?|products?|photos?|videos?|posts?|slides?|logos?|sections?|variants?|languages?|articles?|designs?|banners?|illustrations?|words?|minutes?|seconds?|days? of support)\\b",
  "gi",
);
const products =
  /\b(?:e[- ]?commerce (?:website|store|site|platform|app)|online (?:shop|store|marketplace)|landing page|web(?: |-)app(?:lication)?|mobile app(?:lication)?|(?:ios|android|fitness|delivery|booking|shopping) app|(?:business |portfolio |company |restaurant |bakery |personal |responsive )?(?:web ?site|site|webpage)|portfolio|applications?|apps?|dashboard|platform|prototype|portals?|marketplace|software|browser extension|chrome extension|chatbot|automation|chat bot|bot|API|CRM|ERP|newsletter|podcast|brochure|business cards?|report|poster|ad campaign|flyer|illustrations?|visual identity|brand identity|branding|presentation|pitch deck|social media kit|video|animation|article|blog post|blog|plugin|tool|game|design system|shop|store|script|database|web service|spreadsheet|catalogue|catalog|booklet|packaging)\b/gi;
const functions =
  /\b(?:(?:home|menu|shop|about(?: us)?|contact(?: us)?|product(?: detail)?|pricing|blog|services?|checkout|faq|booking|gallery|profile|cart|login|portfolio|testimonials|events?|careers?|team|registration|order|support|detail|category|admin|payment|listing)(?:[- ]pages?| screens?| tabs?| sections?)|about us|contact us|sign[- ]?up form|(?:user |social |google |customer |admin )?(?:login|log[- ]in|sign[- ]in|sign[- ]up|register|registration|authentication|user accounts?)|password reset|guest checkout|checkout|(?:shopping )?cart|wishlist|wish list|(?:online |card |in-app |stripe |paypal |razorpay |upi )?payments?(?: gateway| integration| processing)?|(?:online |class |table |appointment |room |hotel )?(?:bookings?|reservations?)(?: system| engine| form)?|(?:contact|enquiry|inquiry|feedback|signup|sign-up|request|lead|registration|application) forms?|contact details|(?:photo |image )?galler(?:y|ies)|(?:product |site )?search(?: bar)?|filters?|sorting|(?:push |email |sms )?notifications?|reminders?|(?:live |customer )?chat|(?:online |food |table )?ordering(?: system)?|(?:live order |GPS |workout |order |inventory |location |progress |expense |time |live |habit |fitness )?tracking|(?:weekly |monthly |custom |daily )reports?|(?:analytics |admin |user )dashboard|admin panel|(?:content |inventory |order |user |event )management(?: system)?|CMS|manage (?:the )?content|edit (?:the )?content|(?:social media|instagram|linkedin) posts?|file uploads?|image uploads?|(?:data |PDF |CSV |Excel )exports?|social media links?|(?:google )?maps?|testimonials?|reviews?|ratings?|leaderboards?|multilingual support|offline (?:support|mode|access)|dark mode|light mode|(?:email |newsletter )?sign[- ]?up forms?|newsletter(?: signup)?|subscriptions?|calendar|scheduling|analytics|seo|logo(?: design)?|wordmark|(?:brand |style )guides?|brand guidelines|colou?r palette|typography|letterhead|icons?|wireframes?|mockups?|storyboard|copywriting|illustrations?|subtitles|captions|voiceover|business cards?|menus?|contact|home|about|faq|pricing|services|team page|blog|catalog(?:ue)?|products?|integrations?|invoic(?:es|ing)|coupons?|discounts?|shipping|tax calculation|multi[- ]language|wishlist|messaging|profiles?|comparison tool|reports?)\b/gi;
const constraints =
  /\b(?:mobile[- ]friendly|mobile[- ]first|responsive(?: layout| design)?|(?:work|works|run|runs|look good|function|usable) (?:well )?on (?:mobile|phones?|desktop|tablets?)|iOS|Android|desktop only|cross[- ]platform|WCAG(?:\s*2\.[012])?(?: AA)?|WordPress|Shopify|Webflow|WooCommerce|Wix|Figma|Squarespace|Next\.?js|React(?: Native)?|Python|Flutter|Vue(?:\.js)?|MongoDB|Node\.?js|TypeScript|Django|PostgreSQL|Supabase|Firebase|Stripe|Razorpay|PayPal|WhatsApp|Google Sheets|Google Analytics|Mailchimp|HubSpot|English|Hindi|Spanish|French|German|Japanese|Arabic|PDF|SVG|JPEG|JPG|PNG|MP4|AI files?|PSD|CSV|A4|4K|1080p|black and white|black & white|light blue|navy blue|dark blue|(?:blue|green|red|black|white) and (?:white|black|blue|red|green)|under \d+(?:\.\d+)? seconds?|(?:at least |up to )?\d+(?:,\d{3})* (?:daily |concurrent )?(?:users|requests|visitors))\b/gi;
const owner =
  /\b(?:we|i|client|the client|you|our team|my team|our designer|designer|your team|developer|our side|my side)(?:['’]ll| will| shall| can| to|['’]ve| have| already have| has| are| is| would| must| should)?\s+(?:already )?(?:provide|send|supply|share|prepare|deliver|give|handle|write|upload|furnish|arrange|create|take care of|providing|supplying|sending|sharing|responsible for|have ready|have)\b.{1,180}|\b(?:copy|content|photos?|images?|logo|assets?|text|pictures?|hosting|domain)\b.{0,55}\b(?:provided|supplied|sent|written|shared) by .{1,60}/i;
const assets =
  /\b(?:text|copy|content|copywriting|imagery|images?|graphics?|logos?|product data|photos?|pricing|assets?|videos?|brand|wording|colou?rs?|pictures?|hosting|domain|descriptions?|files?|names?|tagline|brief|materials?|access|credentials|articles?|wireframes?|mockups?|sketches|reference files?|designs?|footage|script|illustrations?)\b/i;
const approval =
  /\b(?:sign[- ]?off|approve[sd]?|approval|signed off|acceptance criteria|consider(?:ed)? (?:done|complete)|done when|complete when|completed when|ready when|passes? (?:the )?(?:tests|audit|checks)|must pass|accepted when)\b/i;
function definiteDate(value: string) {
  if (/^(?:in|within|over)\s/i.test(value)) return !/ 0 /.test(value);
  if (/[/.]/.test(value) || !/\d{4}/.test(value)) return false;
  const n = value.match(/\d+/g)?.map(Number) || [];
  let year: number, m: number, d: number;
  if (/^\d{4}-/.test(value)) {
    [year, m, d] = n;
  } else {
    const name = value
      .toLowerCase()
      .match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/)?.[0];
    if (!name) return false;
    m =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(name) + 1;
    [d, year] = n;
  }
  const when = new Date(Date.UTC(year, m - 1, d));
  return (
    when.getUTCFullYear() === year &&
    when.getUTCMonth() === m - 1 &&
    when.getUTCDate() === d
  );
}
export function segments(s: string) {
  const out: { text: string; index: number }[] = [];
  // Periods inside prices, software names, and URLs stay inside the same clause.
  const end =
    /(?:,\s*(?:and\s+)?|\s+and\s+)(?=(?:users?|customers?|visitors?|guests?|staff|admins?|members?|students?|buyers?|sellers?|patients?|teachers?|parents?|drivers?|managers?|nurses?|doctors?|vendors?|applicants?|agents?|operators?|teams?) (?:can|need to|must|should|will be able to)\b)|[!?।\n;]+|(?:,\s*|\s+and\s+)(?=(?:(?:the |a )?(?:first draft|draft|final|prototype|go live|production|launch|preview|handoff|kickoff|design review|beta|release|delivery|start|go-live)\b.{0,28}?\d|(?:logo|photos?|copy|content) (?:we|I)\b))|\s+(?=with no\b|without\b|excluding\b|except for\b)|,\s+(?=(?:no|not|our|due|can you)\b)|\.(?=\s|$)|,\s+(?=(?:but|we|i|you|no |not |they|our |maybe|please|without|budget|deadline|due |must |can you|exclude|don['’]?t)\b)|\s+(?:but|however|and(?= (?:we |we['’]|I |I['’]|you |no |not |our |maybe |must not |don['’]t |without )))\s+/gi;
  let start = 0;
  function append(stop: number) {
    const raw = s.slice(start, stop),
      text = raw
        .trim()
        .replace(/^[-*•]\s*/, "")
        .trim();
    if (text) out.push({ text, index: start + raw.indexOf(text) });
  }
  for (const m of s.matchAll(end)) {
    append(m.index);
    start = m.index + m[0].length;
  }
  append(s.length);
  return out;
}
export function localReview(source: string, extras: Candidate[] = []): Review {
  const rows: Finding[] = [];
  const byLabel = new Map<string, Finding>();
  let sequence = 0;
  const raw = source;
  const language = normalizeRequest(raw);
  if (language) source = language.normalized;
  const all = segments(source);
  const skipped: string[] = [];
  const candidates = extras
    .slice(0, 40)
    .filter(
      (e) =>
        e &&
        kinds.includes(e.kind) &&
        typeof e.quote === "string" &&
        e.quote.trim() &&
        e.quote.length <= 180 &&
        raw.includes(e.quote),
    );
  function put(
    kind: Kind,
    label: string,
    status: Status,
    spans: Span[],
    reason = "",
    question = "",
    priority = 2,
  ) {
    label = label.trim().replace(/[.,;]+$/, "");
    if (!label || (status !== "Missing" && !spans.length)) return;
    const fingerprint = [status, kind, key(label)].join("|");
    const existing = byLabel.get(fingerprint);
    if (existing) {
      for (const span of spans)
        if (
          !existing.quotes.some(
            (q) => q.start === span.start && q.end === span.end,
          )
        )
          existing.quotes.push(span);
      return;
    }
    const record: Finding = {
      id: "f" + sequence++,
      kind,
      status,
      label,
      quotes: spans,
      reason,
      question,
      priority,
    };
    rows.push(record);
    byLabel.set(fingerprint, record);
  }
  const background: string[] = [];
  for (const { text, index } of all) {
    const span = (str: string, offset = text.indexOf(str)) => ({
      start: index + offset,
      end: index + offset + str.length,
    });
    const full = span(text);
    const matches = (r: RegExp) => Array.from(text.matchAll(r));
    const quotes = (ms: RegExpMatchArray[]) =>
      ms.map((m) => span(m[0], m.index));
    if (hostile.test(text)) {
      skipped.push(text);
      continue;
    }

    const reversedOwner =
      /\b(?:we|i) will (?:provide|send|share)$/i.test(text) &&
      assets.test(text);
    const hasOwner = (owner.test(text) || reversedOwner) && assets.test(text);
    const due = matches(datePattern),
      cost = matches(money);
    const uncertain = tentative.test(text.replace(/no later than/gi, "by"));
    const denied = negative.test(
      text.replace(/\bno (?:later than|more than)\b/gi, ""),
    );
    const productsHere = matches(products),
      features = matches(functions);
    const hints = matches(subjective),
      times = matches(vague).filter(
        (m) => !(/later/i.test(m[0]) && /no later than/i.test(text)),
      );
    const soft =
      /\b(?:could|should|can|do|would) (?:we|I|you|it|users)\b/i.test(text) &&
      source[full.end] === "?";
    const roleAction =
      text.match(
        /\b(?:(?:allow|let|enable) )?(?:users?|customers?|visitors?|guests?|staff|admins?|members?|students?|buyers?|sellers?|patients?|teachers?|parents?|drivers?|managers?|nurses?|doctors?|vendors?|applicants?|agents?|operators?|teams?) (?:can|must|need to|should(?: be able to)?|will be able to) .{3,160}$/i,
      ) ||
      text.match(
        /\b(?:allow|enable|let) (?:visitors|parents|students|customers|users|members|staff|clients|patients|guests|admins) .{3,150}$/i,
      );
    const signoff =
      approval.test(text) &&
      !(
        roleAction &&
        /\b(?:approve|accept) (?:an? |the )?(?:appointments?|orders?|requests?|refunds?|bookings?|applications?|leave|expenses?)\b/i.test(
          text,
        )
      );
    const hasFeature =
      features.length > 0 || productsHere.length > 0 || !!roleAction;
    const historical =
      (legacy.test(text) ||
        /\b(?:our|my|their) (?:site|app|website|product) (?:has|uses|shows|offers|supports)\b/i.test(
          text,
        )) &&
      !hasOwner;
    const hasConditions =
      /\b(?:if (?:there|budget|time|you|the|it)|if approved|would like to explore|might|to be decided|depends on|consider|nice to have|provided that|phase (?:two|2)|option to|optional|could include|may add|hoping to|can wait|wish list|tbc)\b/i.test(
        text,
      ) ||
      uncertain ||
      historical ||
      (soft && (!times.length || hasFeature)) ||
      (source[full.end] === "?" &&
        !!(
          hasFeature ||
          due.length ||
          cost.length ||
          hasOwner ||
          approval.test(text)
        ));
    const noDate =
      /\b(?:no|without)\s+(?:fixed |hard )?(?:date|deadline|timeline)\b/i.test(
        text,
      );
    const guard =
      denied &&
      (!noDate ||
        negative.test(
          text.replace(
            /\b(?:no|without)\s+(?:fixed |hard )?(?:date|deadline|timeline)\b/gi,
            "",
          ),
        ));
    if (!guard && !historical && !hasConditions) background.push(text);
    if (
      (guard || hasConditions) &&
      !(soft && !guard && !hasFeature && due.length && !cost.length)
    ) {
      const hasChoice =
        hasConditions ||
        /\b(?:and|,|with|except|also|include|need|want|build|add|must)\b.*\b(?:without|no|not)\b/i.test(
          text,
        );
      put(
        guard && !hasChoice ? "Exclusion" : "Scope",
        text,
        "Unclear",
        [full],
        historical
          ? "This may describe the current setup. Check what should change."
          : guard
            ? "Negative wording. Kept out of the deliverables until reviewed."
            : "This sounds like a possibility or a question.",
        historical
          ? "Which parts of the current setup should we keep or change?"
          : guard
            ? "Should we keep " +
              (features[0]?.[0] || productsHere[0]?.[0] || "this item") +
              " out of the first delivery?"
            : features[0]
              ? "Would you like " +
                features[0][0] +
                " in the first release or a later phase?"
              : "What should we include from “" +
                text.slice(0, 110) +
                "” in the first delivery?",
        1,
      );
    }
    if ((guard || hasConditions) && due.length)
      put(
        "Timing",
        due.map((m) => m[0]).join(", "),
        "Unclear",
        quotes(due),
        "This date is conditional or appears in a question.",
        "Which calendar date should we work towards?",
        3,
      );
    if (
      !due.length &&
      !times.length &&
      !noDate &&
      !guard &&
      !hasConditions &&
      /\b(?:deadline|delivery by|due (?:on|by)|launch (?:in|by)|go live (?:in|by)|by (?:the )?(?:end|mid)|before (?:the )?(?:holidays|diwali|christmas|easter))\b/i.test(
        text,
      )
    )
      put(
        "Timing",
        text,
        "Unclear",
        [full],
        "Confirm the timing before scheduling work.",
        "What is the exact delivery date?",
        3,
      );
    if (!cost.length && /\bbudget\b/i.test(text) && !guard && !hasConditions)
      put(
        "Budget",
        text,
        "Unclear",
        [full],
        "Check the spending limit and currency.",
        "What budget and currency should we plan for?",
        5,
      );
    if (noDate)
      put(
        "Timing",
        text,
        "Unclear",
        [full],
        "No firm date is stated.",
        "When do you need the first usable version?",
        3,
      );
    if (!guard && !hasConditions) {
      if (hasOwner) {
        const m = reversedOwner ? [text] : text.match(owner)!;
        const maybe = /\b(?:can|would|could|might)\b/i.test(m[0]);
        put(
          "Responsibility",
          m[0],
          maybe ? "Unclear" : "Confirmed",
          [span(m[0])],
          maybe ? "An offer still needs agreement." : "",
          maybe ? "Who will supply these materials, and when?" : "",
          5,
        );
      }
      if (signoff) {
        const ambiguous =
          /(?:pending|tbd|unsure|to be decided|someone|quickly|maybe|later)\b/i.test(
            text,
          );
        put(
          "Approval",
          text,
          ambiguous ? "Unclear" : "Confirmed",
          [full],
          ambiguous ? "The sign-off process is open." : "",
          ambiguous ? "Who signs off, and what must pass review?" : "",
          4,
        );
      }
      if (!noDate && due.length) {
        for (const m of due) {
          const value = m[0];
          const unclear =
            !definiteDate(value) ||
            /\b(?:around|roughly|about|aiming|approximately)\b/i.test(text);
          const prefix =
            text
              .slice(0, m.index)
              .match(
                /\b(?:by|before|after|until|on|from|no later than|starting|around|at least|at most)\s+$/i,
              )?.[0] || "";
          const context =
            /\b(?:kickoff|kick-off|handoff|hand-over|go-live|beta|production|design review)\b/i.test(
              text,
            ) ||
            hasOwner ||
            /\b(?:draft|launch|go live|final|delivery|preview|milestone|start|release|prototype)\b/i.test(
              text,
            );
          const valueWithContext =
            context && text.length < 125 && !hints.length && due.length === 1
              ? text
              : prefix + value;
          put(
            "Timing",
            valueWithContext,
            unclear ? "Unclear" : "Confirmed",
            [
              context && valueWithContext === text
                ? full
                : span(prefix + value, m.index - prefix.length),
            ],
            unclear ? "Check the exact date and year." : "",
            "Which calendar date should we work towards?",
            3,
          );
        }
      }
      for (const m of cost) {
        let price = m[0].replace(/[,.]+$/, "");
        const rough =
          /\d\s*(?:-|–|to)\s*(?:[$₹£€]|\d)/i.test(text) ||
          /\b(?:around|roughly|about|approx(?:imately)?|flexible|between)\b/i.test(
            text,
          ) ||
          !/[₹£$€¥]|inr|usd|rupees|dollars|eur|gbp|rs\b/i.test(price);
        put(
          "Budget",
          price,
          rough ? "Unclear" : "Confirmed",
          [span(price, m.index)],
          rough ? "Confirm the amount, range and currency." : "",
          "What budget and currency should we plan for?",
          3,
        );
      }
    }
    if (
      times.length &&
      !noDate &&
      !(uncertain && times.every((t) => t[0].toLowerCase() === "later"))
    )
      put(
        "Timing",
        times.map((m) => m[0]).join(", "),
        "Unclear",
        quotes(times),
        "This does not give a firm calendar date.",
        "What date should the first version be ready for?",
        3,
      );
    if (hints.length) {
      const performance = hints.some((m) =>
        /^(?:fast|secure|quick|scalable|lightweight|robust|smooth|easy)$/i.test(
          m[0],
        ),
      );
      put(
        performance ? "Constraint" : "Style",
        hints.map((m) => m[0]).join(", "),
        "Unclear",
        quotes(hints),
        "This description needs a shared reference or a measurable target.",
        performance
          ? "What measurable result would satisfy “" + hints[0][0] + "”?"
          : "Could you share a reference for the look and feel you have in mind?",
        6,
      );
    }
    if (guard || hasConditions || noDate) continue;
    const occupied: Span[] = [];
    const inside = (p: Span) =>
      occupied.some((o) => p.start < o.end && o.start < p.end);
    const capture = (kind: Kind, m: RegExpMatchArray, wording?: string) => {
      const q = span(m[0], m.index);
      if (inside(q)) return;
      occupied.push(q);
      put(
        kind,
        wording || (/^ios$/i.test(m[0]) ? "iOS" : title(m[0])),
        "Confirmed",
        [q],
      );
    };
    if (!hasOwner && !signoff) {
      if (
        roleAction &&
        !times.length &&
        !hints.length &&
        !due.length &&
        !cost.length &&
        !/\b(?:for|of) (?:users?|customers?|visitors?|admins?) to\b/i.test(text)
      ) {
        const actionSpan = span(roleAction[0], roleAction.index);
        put("Deliverable", roleAction[0], "Confirmed", [actionSpan]);
        occupied.push(actionSpan);
      }
      if (due.length) for (const d of due) occupied.push(span(d[0], d.index));
      for (const m of matches(
        /\b(?:waitlist|guest access|payment links?|live scores?|availability calendar|online ordering|order history|quote requests?|multi[- ]vendor support|live location|QR codes?|cash on delivery(?: only)?|attendance reports?|appointment slots?|appointment scheduling|video calls?|order updates|recurring billing|bulk uploads?|stock alerts?|class schedules?|inventory alerts?|photo uploads?|email confirmations?|whatsapp (?:button|link|integration)|export to (?:csv|excel|pdf)|csv import|single sign-on|two-factor authentication|food delivery|team invitations?|refunds?|delivery tracking|custom domain|google calendar|wishlist|shopping basket|customer portal|rest api)\b/gi,
      ))
        capture("Deliverable", m);
      for (const m of matches(
        /\b(?:under|less than|at most|at least|up to) \d+(?:\.\d+)? (?:ms|milliseconds?|concurrent users|seconds?|mb|kb)\b/gi,
      ))
        capture("Constraint", m);
      for (const m of matches(count)) {
        const range = text
          .slice(0, m.index)
          .match(
            /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:-|–|to)\s*$/i,
          );
        if (range || /^0[- ]/.test(m[0])) {
          const v = (range?.[0] || "") + m[0];
          put(
            "Scope",
            v,
            "Unclear",
            [span(v, m.index - (range?.[0].length || 0))],
            "Confirm an exact quantity.",
            "What quantity should we plan for?",
            1,
          );
          occupied.push(span(m[0], m.index));
          continue;
        }
        if (
          /\bdays?\b/i.test(m[0]) ||
          /\b(?:around|roughly|about|up to|at least|at most|more than|less than|maximum|minimum|approximately)\s*$/i.test(
            text.slice(0, m.index),
          )
        ) {
          const part =
            text
              .slice(0, m.index)
              .match(
                /\b(?:around|roughly|about|up to|at least|at most|more than|less than|maximum|minimum|approximately)\s*$/i,
              )?.[0] || "";
          put(
            "Scope",
            part + m[0],
            "Unclear",
            [span(part + m[0], m.index - part.length)],
            "The scope is a range or an estimate.",
            "What quantity should we commit to for delivery?",
            1,
          );
          occupied.push(span(m[0], m.index));
          continue;
        }
        capture(
          "Deliverable",
          m,
          m[0]
            .replace(/-(page|screen|slide|word|second|minute)$/i, " $1s")
            .replace(/^(one|1) (\w+)s$/i, "$1 $2"),
        );
      }
      // Prefer the most specific action, such as "booking form" over "booking".
      for (const m of features) {
        if (
          /^(?:booking|shopping)$/i.test(m[0]) &&
          / app\b/i.test(text.slice(m.index + m[0].length))
        )
          continue;
        if (
          /^(?:contact us|about us)$/i.test(m[0]) &&
          /\b(?:can|to|please) (?:contact|about) us\b/i.test(text)
        )
          continue;
        if (
          /^products?$/i.test(m[0]) &&
          !/list|include|show|pages?|catalog/i.test(text)
        )
          continue;
        if (
          /^(?:blog|portfolio|menu)$/i.test(m[0]) &&
          new RegExp(m[0] + " (?:site|website)", "i").test(text)
        )
          continue;
        if (
          /^(?:about|home|menu|services|pricing|contact|blog|products)$/i.test(
            m[0],
          ) &&
          !/\b(?:a |the |our )?(?:menu|blog)\b/i.test(m[0]) &&
          !/pages?|sections?|tabs?|\binclude\b|:|,\s*(?:home|about|contact|menu|pricing|blog)|\b(?:pages?|tabs?)\b/i.test(
            text,
          )
        )
          continue;
        if (/^about$/i.test(m[0]) && /\babout\s+(?:\d|[$₹])/i.test(text))
          continue;
        if (
          /^contact$/i.test(m[0]) &&
          /contact\s+(?:me|us|you|them|the)\b/i.test(text)
        )
          continue;
        if (
          /^logo$/i.test(m[0]) &&
          /\b(?:existing|use our|our current|already have|have a)\b/i.test(text)
        )
          continue;
        capture("Deliverable", m);
      }
      for (const m of productsHere) {
        if (inside(span(m[0], m.index))) continue;
        if (
          /\b(?:for (?:our|the|my|a|an)|on (?:our|the|my))\s*$/i.test(
            text.slice(0, m.index),
          ) &&
          (rows.some((f) => f.kind === "Project") || features.length)
        )
          continue;
        if (
          /^(?:store|shop|blog|portfolio|app|site|website)$/i.test(m[0]) &&
          rows.some(
            (f) => f.kind === "Project" && key(f.label).includes(key(m[0])),
          )
        )
          continue;
        if (
          /^(?:site|app|website)$/i.test(m[0]) &&
          /^(?:our existing|existing|current|already have a|on our|our|the) $/i.test(
            text.slice(0, m.index),
          )
        )
          continue;
        capture("Project", m);
      }
      for (const m of matches(constraints)) {
        if (
          /^responsive$/i.test(m[0]) &&
          /\bresponsive website\b/i.test(text) &&
          rows.some((f) => /responsive website/i.test(f.label))
        )
          continue;
        capture(
          "Constraint",
          m,
          /^(?:work|works|usable|look good|run|runs|function) (?:well )?on (?:mobile|phones?)$/i.test(
            m[0],
          )
            ? "Mobile-compatible layout"
            : undefined,
        );
      }
    }
    const explicit =
      /\b(?:need|want|make|integrate|build|develop|design|create|add|deliver|provide|require|should|must|support|allow|enable|handle|track|show|list|feature|include|includes|requesting|users? can|looking for|looking to|send|display|let users|implement|automate|generate|deliverables?)\b/i.test(
        text,
      );
    const unknown =
      !occupied.length &&
      !hasFeature &&
      !signoff &&
      !hasOwner &&
      !due.length &&
      !cost.length;
    if (
      unknown &&
      !hints.length &&
      !times.length &&
      explicit &&
      text.length <= 200 &&
      text.split(/\s+/).length >= 3
    ) {
      put(
        "Scope",
        text,
        "Unclear",
        [full],
        "Check this request manually before adding it to the draft.",
        "What would a completed version of this request look like?",
        2,
      );
    }
  }
  const content = background.join(" ");
  function mergeConflicts(group: Finding[], label: string, question: string) {
    if (group.length < 2) return;
    const retained = group[0];
    retained.status = "Unclear";
    retained.label = label;
    retained.quotes = group.flatMap((f) => f.quotes);
    retained.reason =
      "There are multiple values or instructions. Check how they relate before committing.";
    retained.question = question;
    retained.priority = 0;
    for (const f of group.slice(1)) rows.splice(rows.indexOf(f), 1);
  }
  for (const k of ["Budget", "Timing"] as const) {
    const values = rows.filter(
      (r) =>
        r.kind === k && r.quotes.some((q) => /\d/.test(extract(source, q))),
    );
    if (k === "Timing" && values.length > 1) {
      // A draft and a launch have different dates by design. A pair of launch dates still conflicts.
      const marks: [string, RegExp][] = [
        ["start", /\b(?:kick[- ]?off|start)\b/i],
        ["draft", /\b(?:first draft|draft|mockup|wireframe|design review)\b/i],
        ["prototype", /\b(?:prototype|beta|preview)\b/i],
        ["launch", /\b(?:launch|go[- ]live|release|production)\b/i],
        ["handover", /\b(?:final|handoff|hand[- ]over|delivery)\b/i],
        ["assets", /\b(?:send|supply|provide|share)\b/i],
      ];
      const grouped = new Map<string, Finding[]>();
      for (const value of values) {
        const tag =
          marks.find(([, re]) => re.test(value.label))?.[0] ?? "unknown";
        grouped.set(tag, [...(grouped.get(tag) ?? []), value]);
      }
      if (!grouped.has("unknown")) {
        for (const [tag, group] of grouped)
          mergeConflicts(
            group,
            "Different " + tag + " dates",
            "Which date should we use for the " + tag + "?",
          );
        continue;
      }
    }
    mergeConflicts(
      values,
      k === "Timing" ? "Multiple dates" : "Multiple amounts",
      k === "Timing"
        ? "Which dates apply to each milestone, and which deadline is final?"
        : "Which amount is the agreed budget, and what does it cover?",
    );
  }
  for (const field of ["pages", "screens", "revisions", "slides", "concepts"]) {
    const group = rows.filter(
      (f) =>
        f.kind === "Deliverable" &&
        new RegExp("^" + numbers + "[- ](?:web )?" + field + "?$", "i").test(
          f.label,
        ),
    );
    mergeConflicts(
      group,
      "Different counts for " + field,
      "How many " + field + " should the final delivery include?",
    );
  }
  for (const f of [...rows]) {
    if (f.status !== "Confirmed") continue;
    const exclusions = rows.filter(
      (r) =>
        (r.kind === "Exclusion" ||
          (r.kind === "Scope" && negative.test(r.label))) &&
        key(r.label)
          .replace(/log in/g, "login")
          .includes(
            key(f.label)
              .replace(/log in/g, "login")
              .replace(/s$/, ""),
          ),
    );
    if (exclusions.length) {
      f.status = "Unclear";
      f.reason = "The request both mentions and excludes this item.";
      f.quotes.push(...exclusions.flatMap((r) => r.quotes));
      f.question = "Should " + f.label + " be included in the first version?";
      f.priority = 0;
    }
  }
  // Keep model-only interpretations open. A contextual warning may demote a
  // local match, but even a model's explicit “requirement” cannot promote one.
  if (language)
    for (const f of rows) {
      f.quotes = f.quotes.map(language.original);
      if (
        f.kind === "Responsibility" ||
        f.kind === "Exclusion" ||
        f.kind === "Scope"
      ) {
        const original = extract(raw, f.quotes[0]);
        if (f.question)
          f.question = f.question.replace(
            f.label.slice(0, 115),
            original.slice(0, 115),
          );
        if (f.kind === "Exclusion")
          f.question =
            "Should we leave “" +
            original.slice(0, 100) +
            "” outside the first delivery?";
        f.label = original;
      }
    }
  const rawClauses = language ? segments(raw) : all;
  for (const c of candidates) {
    const start = raw.indexOf(c.quote),
      end = start + c.quote.length;
    if (
      start < 0 ||
      hostile.test(c.quote) ||
      raw.indexOf(c.quote, start + 1) !== -1
    )
      continue;
    if (
      !rawClauses.some(
        (v) =>
          v.index <= start &&
          v.index + v.text.length >= end &&
          !hostile.test(v.text),
      )
    )
      continue;
    const matches = rows.filter((r) =>
      r.quotes.some((p) => p.start < end && p.end > start),
    );
    const validQ =
      typeof c.question === "string" &&
      c.question.trim().endsWith("?") &&
      c.question.length <= 210 &&
      !/(?:https?:|www\.|[<>]|password|secret|api key|[\r\n])/i.test(
        c.question,
      ) &&
      !hostile.test(c.question);
    const question = validQ
      ? c.question!
      : "What should the first delivery include for “" + c.quote + "”?";
    if (matches.length) {
      for (const match of matches) {
        if (match.kind !== c.kind) continue;
        if (
          match.status === "Confirmed" &&
          (c.concern === "conditional" || c.concern === "context")
        ) {
          match.status = "Unclear";
          match.reason =
            "Gemini flagged a possible condition or existing feature. Check the full sentence.";
          match.quotes.push({ start, end });
          match.priority = 1;
          match.question = question;
        } else if (
          match.status === "Unclear" &&
          match.priority !== 0 &&
          validQ &&
          match.kind !== "Exclusion"
        )
          match.question = question;
      }
      continue;
    }
    put(
      c.kind,
      c.quote,
      "Unclear",
      [{ start, end }],
      "Additional wording found by Gemini. Check this against the request.",
      question,
      2,
    );
  }
  const has = (kind: Kind) => rows.some((f) => f.kind === kind);
  const missing = (kind: Kind, label: string, q: string, priority: number) =>
    put(
      kind,
      label,
      "Missing",
      [],
      "No clear instruction found in the source.",
      q,
      priority,
    );
  const site =
    /\b(?:website|web site|site|landing page|webpage|online store|e-?commerce|shopify|wordpress)\b/i.test(
      content,
    );
  const app =
    /\b(?:app|ios|android|application|software|dashboard|platform|portal)\b/i.test(
      content,
    );
  const brand =
    /\b(?:identity|brand|brand(?:ing)?|logo|brochure|flyer|poster|illustration)\b/i.test(
      content,
    );
  const scopeCount = rows.filter(
    (f) => f.status === "Confirmed" && f.kind === "Deliverable",
  ).length;
  if (!has("Project") && !scopeCount)
    missing(
      "Project",
      "Project goal",
      "What do you want to deliver, and who will use it?",
      1,
    );
  if (site) {
    const named = rows
      .filter(
        (f) =>
          f.status === "Confirmed" &&
          f.kind === "Deliverable" &&
          / page$/i.test(f.label) &&
          !/^\d+ /.test(f.label),
      )
      .map((f) => f.label.toLowerCase());
    const spec =
      named.length === 1
        ? "Apart from the " +
          named[0] +
          ", which pages and features should we include?"
        : named.length
          ? "Which other pages or features do you need alongside the " +
            named.slice(0, 3).join(" and ") +
            "?"
          : "Which pages and features belong in the first release?";
    if (
      !/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single)[- ]pages?\b|\b(?:only|just) (?:a |the )?landing page|pages\s*:/i.test(
        content,
      )
    )
      missing("Scope", "Page list", spec, 1);
    if (
      /contact page/i.test(content) &&
      !/(?:contact form|enquiry form|contact details|enquir|contact info|email link|phone number)/i.test(
        content,
      )
    )
      missing(
        "Scope",
        "Contact page behaviour",
        "Should the contact page list details or let visitors send an enquiry?",
        1,
      );
    if (
      /online store|shopify|e-?commerce|checkout/i.test(content) &&
      !/(?:pay|stripe|razorpay|cash on delivery)/i.test(content)
    )
      missing(
        "Scope",
        "Checkout flow",
        "How should customers place and pay for orders?",
        1,
      );
  } else if (app) {
    if (!/Android|ios|web app|web-based|desktop|browser/i.test(content))
      missing(
        "Constraint",
        "Platforms",
        "Which devices or platforms should the first version support?",
        2,
      );
    if (scopeCount < 2)
      missing(
        "Scope",
        "Essential workflows",
        "Which actions must users be able to complete at launch?",
        1,
      );
  } else if (brand) {
    if (!/png|svg|pdf|jpeg|psd|ai files|format/i.test(content))
      missing(
        "Deliverable",
        "File formats",
        "Which file formats and sizes do you need?",
        2,
      );
    if (!/revision|concepts?|rounds?/i.test(content))
      missing(
        "Scope",
        "Design rounds",
        "How many concepts and revision rounds should be included?",
        2,
      );
  } else if (scopeCount < 2)
    missing(
      "Scope",
      "Delivery scope",
      "What should the first delivery contain?",
      1,
    );
  if (
    site &&
    /\b(?:\d+|three|four|five|six|seven|eight|nine|ten|two)[- ]pages?\b/i.test(
      content,
    ) &&
    !/\b(?:pages\s*:|home|contact|about|pricing|services|menu|blog)\b/i.test(
      content,
    )
  )
    missing(
      "Scope",
      "Page names",
      "Which pages should be included in that total?",
      1,
    );
  if (!has("Timing"))
    missing(
      "Timing",
      "Delivery date",
      "When do you need the first version, and is there a fixed launch date?",
      3,
    );
  if (!has("Approval"))
    missing(
      "Approval",
      "Acceptance criteria",
      "Who will sign off, and what needs to work for approval?",
      4,
    );
  const responsibilities = rows
    .filter((f) => f.kind === "Responsibility")
    .map((f) => f.label)
    .join(" ");
  if (
    site &&
    !(
      /(?:all (?:the )?(?:content|assets)|text|copy|content)/i.test(
        responsibilities,
      ) &&
      /(?:all (?:the )?content|photos?|images?|pictures?|imagery)/i.test(
        responsibilities,
      )
    )
  ) {
    const hasImages = /photos?|images?|pictures?|imagery/i.test(
      responsibilities,
    );
    const hasCopy = /copy|content|text/i.test(responsibilities);
    const what = hasImages
      ? "website copy"
      : hasCopy
        ? "images"
        : "copy and images";
    missing(
      "Responsibility",
      title(what),
      "Who will provide the " + what + ", and when?",
      5,
    );
  } else if (!has("Responsibility") && !site)
    missing(
      "Responsibility",
      "Materials and access",
      "What assets or access will you supply, and by when?",
      5,
    );
  if (
    !has("Style") &&
    (site || brand || app) &&
    !/(?:style guide|colou?r palette|blue|green|black and white|brand guidelines|figma|reference design)/i.test(
      content,
    )
  )
    missing(
      "Style",
      "Design direction",
      "Are there brand guidelines or examples you’d like us to follow?",
      6,
    );
  if (!has("Budget"))
    missing(
      "Budget",
      "Budget",
      "Is there a spending limit or range to plan around?",
      7,
    );
  const notes = [];
  if (language)
    notes.push(
      "Some Hindi or Hinglish phrases were matched with a limited vocabulary. Check the original wording.",
    );
  if (candidates.length && !rows.some((f) => f.reason.includes("Gemini")))
    notes.push("The extra review did not flag a separate finding.");
  if (skipped.length)
    notes.push(
      "Instruction-like or markup text was excluded from automatic findings.",
    );
  if (!rows.some((r) => r.status === "Confirmed"))
    notes.push(
      "No clear commitments recognised. Check the source and add your own notes in Brief.",
    );
  return {
    source: raw,
    findings: rows,
    mode: "browser",
    note: notes.join(" "),
    candidates,
  };
}
