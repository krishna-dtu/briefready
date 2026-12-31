/**
 * A small bilingual lexicon for common project messages. Each replacement
 * retains its complete original interval. English-only messages take a fast
 * path and never go through a translator or a network service.
 */
const phrases: [RegExp, string][] = [
  [
    /हम (?:भेजेंगे|देंगे)|मैं (?:भेजूंगा|भेजूँगा|भेजूंगी|दूंगा)|(?:main|mai|hum) (?:bhej|de|share kar) (?:dunga|dungi|denge|dena|doonga)|(?:main|mai|hum) (?:bhejunga|bhejungi|bhejenge|denge)/iu,
    "we will provide",
  ],
  [
    /(?:नहीं|नही|मत|nahi|nhi|nahin|mat)(?: (?:चाहिए|करना|chahiye|karna|hai))?/iu,
    "not required",
  ],
  [/शायद|shayad|ho sake toh?|अगर संभव हो|बाद में|baad me(?:in)?/iu, "maybe"],
  [/जल्द से जल्द|जल्दी|जल्द|फटाफट|jaldi se jaldi|jaldi|jald|asap hi/iu, "soon"],
  [/अगले हफ्ते|agle hafte|agale hafte/iu, "next week"],
  [/कल तक|kal tak/iu, "tomorrow"],
  [
    /मोबाइल पर (?:चले|चलना चाहिए)|mobile (?:pe|par) (?:chale|chalni chahiye|chalna chahiye)/iu,
    "work on mobile",
  ],
  [/ऑनलाइन स्टोर/iu, "online store"],
  [/वेबसाइट|वेब साइट|साइट/iu, "website"],
  [/ऐप|एप्लिकेशन/iu, "app"],
  [/संपर्क (?:पेज|पृष्ठ)|कॉन्टैक्ट पेज/iu, "contact page"],
  [/संपर्क फ़?ॉर्म/iu, "contact form"],
  [/मेन्यू पेज|मेनू पेज/iu, "menu page"],
  [/होम पेज/iu, "home page"],
  [/पेज|पृष्ठ/iu, "pages"],
  [/लॉगिन|लॉग इन/iu, "login"],
  [/बुकिंग/iu, "booking"],
  [/भुगतान|पेमेंट/iu, "payment"],
  [/गैलरी/iu, "gallery"],
  [/फ़?ोटो|तस्वीरें/iu, "photos"],
  [/लोगो/iu, "logo"],
  [/कंटेंट|सामग्री/iu, "content"],
  [/सरल|सिंपल|सादा/iu, "simple"],
  [/आधुनिक|मॉडर्न/iu, "modern"],
  [/बजट/iu, "budget"],
  [/रुपये|रुपए/iu, "rupees"],
  [/लाख/iu, "lakh"],
  [/एक/iu, "one"],
  [/दो/iu, "two"],
  [/तीन/iu, "three"],
  [/चार/iu, "four"],
  [/पाँच|पांच/iu, "five"],
  [
    /चाहिए|चाहिये|बनानी है|बनाना है|chahiye|chaiye|banana hai|banani hai/iu,
    "needed",
  ],
  [/लेकिन|परंतु|lekin/iu, "but"],
  [/और|aur/iu, "and"],
];
const lexicon = new RegExp(
  "(?<![\\p{L}\\p{M}])(?:" +
    phrases.map(([reg]) => "(" + reg.source + ")").join("|") +
    ")(?![\\p{L}\\p{M}])",
  "giu",
);
export function normalizeRequest(raw: string) {
  const positions: { start: number; end: number }[] = [];
  let past = 0,
    normalized = "";
  function copy(to: number) {
    for (let i = past; i < to; i++) {
      positions.push({ start: i, end: i + 1 });
      normalized += raw[i];
    }
  }
  for (const m of raw.matchAll(lexicon)) {
    copy(m.index);
    const term = phrases[m.slice(1).findIndex(Boolean)][1];
    past = m.index + m[0].length;
    for (let j = 0; j < term.length; j++)
      positions.push({ start: m.index, end: past });
    normalized += term;
  }
  if (!positions.length) return null;
  copy(raw.length);
  return {
    normalized,
    original(p: { start: number; end: number }) {
      return { start: positions[p.start].start, end: positions[p.end - 1].end };
    },
  };
}
