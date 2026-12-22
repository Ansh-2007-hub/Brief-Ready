import type { Evidence, Review, Industry } from '../shared/contract';

export type Kind =
  Review['confirmed'][number]['kind'] | 'excluded' | 'future' | 'unclear';
export interface Candidate {
  topic: string;
  kind: Kind;
  text: string;
  evidence: Evidence;
  reason?: string;
  industry?: Industry;
}
export type Clause = {
  text: string;
  start: number;
  state: 'excluded' | 'future' | 'unclear' | 'firm' | 'ignore';
};
export const normalize = (s: string) =>
  s.toLowerCase().replace(/\s+/gu, ' ').trim();

// Split at changes of intent, retaining UTF-16 positions in the unmodified source.
const delimiter =
  /(?:[.!?।]+(?=\s|$)|[\r\n;•]+|,\s*(?=\D|$)|लेकिन|मगर|परंतु|(?<=नहीं चाहिए)\s+और\s+|और\s+(?=[^।,]{1,38}?(?:नहीं|बाद में))|\b(?:but|except|whereas|however|lekin|without)\b|\b(?:and|plus|aur|with)\s+(?=[^,.!?।]{1,45}?(?:nahi\b|baad mein\b))|\b(?:and|plus|aur|with)\s+(?=(?:we|i|also|please|do|no|not|maybe|only|might|could|must|can|should|later|optional|add|exclude|include|need|want|provide|send|will|require|possibly|eventually|the client)\b)|\band\s+(?=(?:[\w-]+\s+){1,4}(?:later|next year|in phase (?:2|two))\b))/giu;
const negative =
  /\b(?:no(?!\s+(?:later|more|less|fewer)\b)|not(?!\s+only\b)|never|without|exclude[ds]?|excluding|omit|skip|avoid|remove|don['’]?t|isn['’]?t|won['’]?t|mustn['’]?t|doesn['’]?t|cannot|can['’]t|nahi[n]?|mat (?:chahiye|lagana|lagao|jodna|karna|karo)|leave (?:out [^.!?]{1,70}|[^.!?]{1,70} out))\b|नहीं|मत जोड़/iu;
const later =
  /\b(?:can wait|maybe|might|could|possibly|if possible|if needed|optional(?:ly)?|consider(?:ing)?|nice[- ]to[- ]have|eventually|later(?!\s+than)|future|phase\s*(?:two|2)|not yet|someday|baad me|shayad|may\s+(?:also\s+)?(?:add|want|need|include)|would be nice|baad mein)\b|बाद में|शायद/iu;
const uncertain =
  /\b(?:either|or|unsure|undecided|tbd|not sure|not decided|if we|whether|perhaps|is it possible|should we|do we|can we|what about)\b/iu;
export const unsafeText =
  /<[^>\r\n]{0,150}>|\b(?:system prompt|ignore (?:all |your |any |the )*(?:rules|instructions|previous|prior)|reveal|show me (?:your|the) (?:secret|key)|api[-_ ]?key|developer message|jailbreak|disregard)\b/iu;

function classify(text: string, inherited?: Clause['state']): Clause['state'] {
  if (unsafeText.test(text)) return 'ignore';
  if (/\b(?:not sure|not decided|no preference|not certain)\b/i.test(text))
    return 'unclear';
  if (/^(?:without|except)\b/i.test(text) || negative.test(text))
    return 'excluded';
  // A polite request can still be explicit. Keep actual deferrals tentative.
  const intent = text.replace(
    /^(?:could you|can we)\s+(?=(?:also\s+|please\s+)*(?:add|include|build|create|integrate|make)\b)/i,
    ''
  );
  if (later.test(intent)) return 'future';
  if (uncertain.test(intent)) return 'unclear';
  if (
    /^(?:we|i|my|they|build|add|please|include|need|must|deadline|budget|cost|deliver)\b/i.test(
      text
    )
  )
    return 'firm';
  return inherited ?? 'firm';
}

export function splitClauses(original: string): Clause[] {
  const parts: Clause[] = [];
  let from = 0,
    carry: Clause['state'] | undefined;
  function append(end: number, sep: string) {
    const raw = original.slice(from, end);
    const text = raw.replace(/^\s*(?:(?:[-*–—]|\d+[.)])\s+)?/u, '').trimEnd();
    const state = classify(text, carry);
    if (text) parts.push({ text, start: from + raw.indexOf(text), state });
    carry =
      sep.toLowerCase() === 'without' || sep.toLowerCase() === 'except'
        ? 'excluded'
        : sep.startsWith(',') && state !== 'firm'
          ? state
          : undefined;
  }
  for (const match of original.matchAll(delimiter)) {
    // A decimal, an enumerated list prefix or an abbreviation can precede a space.
    if (
      match[0] === '.' &&
      /^(?:\s*\d{1,2}|\s*(?:Mr|Dr|Ms|Rs))$/i.test(
        original.slice(from, match.index)
      )
    )
      continue;
    append(match.index, match[0]);
    // Keep the exclusion marker in the actual quote shown to the freelancer.
    from = /^(without|except)$/i.test(match[0])
      ? match.index
      : match.index + match[0].length;
  }
  append(original.length, '');
  return parts;
}

type Rule = [string, RegExp, string];
const work: Rule[] = [
  ['palette', /\bcolou?r palettes?\b/iu, ''],
  ['typography', /\btypography\b/iu, ''],
  ['voice', /\bbrand voice\b/iu, ''],
  ['brand-kit', /\bbrand identity package\b/iu, ''],
  ['design-guide', /\b(?:visual )?style guides?\b/iu, ''],
  ['audit', /\bseo audits?\b/iu, ''],
  ['grading', /\bcolou?r grading\b/iu, ''],
  [
    'animation',
    /\b(?:(?:2d|3d|character|logo) )?(?:animations?|motion graphics|animated explainer|animated (?:video|ad|reel)s?)\b|एनिमेशन/iu,
    '',
  ],
  [
    'marketing',
    /\b(?:social media (?:management|marketing|campaigns?)|(?:manage|run|handle) (?:my |our |the )?(?:instagram|social media|facebook|linkedin)|instagram management|marketing campaign|digital marketing|ad campaigns?|google ads|meta ads|facebook ads|instagram ads)\b|मार्केटिंग/iu,
    '',
  ],
  [
    'photography',
    /\b(?:(?:wedding|event|product|portrait|fashion) )?(?:photo\s?shoots?|photography|edited photos?|retouched (?:images|photos))\b|फोटोग्राफी/iu,
    '',
  ],
  [
    'architecture',
    /\b(?:(?:2d|3d|architectural|residential) )?(?:floor plans?|blueprints?|house plans?|architectural (?:drawings?|design)|interior design|building plans?|architectural renders?|site plans?)\b|नक्शा/iu,
    '',
  ],
  [
    'events',
    /\b(?:event (?:management|planning|coordination)|wedding planning|(?:plan|organize|organise|manage|coordinate|host) (?:an? |the |our |my )?(?:conference|wedding|event|party|festival|concert|workshop)|catering)\b|इवेंट मैनेजमेंट/iu,
    '',
  ],
  [
    'writing',
    /\b(?:(?:seo|technical|product) )?(?:blog posts?|blogs?|articles?|copywriting|product descriptions?|content writing|website copy|ad copy|press releases?|newsletters?)\b|लेख|ब्लॉग/iu,
    '',
  ],
  [
    'video',
    /\b(?:video editing|(?:promotional |social media |training |explainer |instagram |product |youtube |short )?(?:videos?|reels?|shorts?))\b|वीडियो|रील्स?/iu,
    '',
  ],
  [
    'store',
    /\b(?:e[- ]?commerce (?:websites?|stores?|platforms?|sites?|apps?)|online (?:stores?|shops?)|webshops?|shopify stores?)\b|ऑनलाइन दुकान/iu,
    '',
  ],
  [
    'design',
    /\b(?:graphic design|branding|brand design|visual identity)\b|पोस्टर|ब्रांडिंग/iu,
    '',
  ],

  [
    'website',
    /\b(?:(?:bakery|clinic|school|business|portfolio|company|restaurant|e[- ]?commerce|photography|wedding|marketing|real estate|travel|shop|personal|clothing|fitness|dental|agency|store|shopify|wordpress)\s+)?(?:web\s?site|site|online store|webshop)\b|वेबसाइट/iu,
    'Website',
  ],
  [
    'landing',
    /\b(?:landing|home|about(?: us)?|product|pricing|contact(?: us)?|services|faq)\s*pages?\b/iu,
    '',
  ],
  [
    'app',
    /\b(?:(?:mobile|android|ios|web|native|desktop|cross-platform)\s+)?(?:app|application)s?\b|ऐप/iu,
    '',
  ],
  [
    'dashboard',
    /\b(?:(?:sales|admin|analytics|employee|finance|inventory|reporting)\s+)?(?:dashboard|admin panel|portal)s?\b/iu,
    '',
  ],
  ['menu', /\b(?:pdf |printed |digital |restaurant )?menus?\b/iu, ''],
  ['logo', /\b(?:brand )?logos?\b|लोगो(?!ं)/iu, 'Logo'],
  [
    'print',
    /\b(?:posters?|brochures?|flyers?|leaflets?|banners?|business cards?|catalogues?|catalogs?|packaging|labels?|invitations?|book covers?|infographics?|pitch deck|slides?|presentations?|brand (?:kit|guide|identity)|illustrations?|wireframes?|mockups?|prototypes?)\b/iu,
    '',
  ],
  [
    'creative',
    /\b(?:promotional |training |explainer |social media )?(?:videos?|animations?|reels?|posts?|newsletters?|articles?|reports?|newsletters?|copywriting|spreadsheets?|templates?|podcasts?|workbooks?|schedules?)\b/iu,
    '',
  ],
  [
    'tool',
    /\b(?:chatbot|bot|browser extension|chrome extension|calculator|plugin|database|api|crm|script|platform|inventory system|management system|game)s?\b/iu,
    '',
  ],
];
const features: Rule[] = [
  ['counter', /\bcountdown timers?\b/iu, ''],
  ['member-tracking', /\bmember tracking\b/iu, ''],
  ['menu-page', /\bmenu pages?\b/iu, ''],
  ['payments', /ऑनलाइन पेमेंट|ऑनलाइन भुगतान|पेमेंट|भुगतान/iu, 'Payments'],
  ['delivery', /डिलीवरी/iu, 'Delivery'],
  ['booking', /बुकिंग/iu, 'Booking'],
  ['auth', /लॉगिन/iu, 'Login'],

  [
    'booking',
    /\b(?:book(?:ing)?\s+(?:an? |their )?(?:appointments?|slots?|reservations?|classes?|tables?|rooms?)(?:\s+online)?|(?:online |appointment |table |room )?bookings?|reservations?|schedule appointments?)\b/iu,
    '',
  ],
  [
    'order',
    /\b(?:online (?:orders?|ordering)|(?:take |place |accept )?orders? online|ordering(?: system)?|order form|place orders?)\b|ऑनलाइन ऑर्डर/iu,
    'Online ordering',
  ],
  ['checkout', /\b(?:guest |stripe )?checkout\b/iu, ''],
  [
    'payments',
    /\b(?:online |card |upi |stripe |paypal |razorpay )?payments?(?: gateway| processing)?\b|\b(?:pay online|stripe|paypal|razorpay|upi|cash on delivery|pay (?:at|on) (?:the )?(?:counter|pickup|delivery))\b/iu,
    '',
  ],
  ['cart', /\b(?:shopping )?carts?\b/iu, 'Shopping cart'],
  [
    'delivery-tracking',
    /\b(?:(?:real[- ]time|live) )?(?:order|delivery|shipment|shipping) tracking\b/iu,
    '',
  ],
  ['delivery', /\b(?:home |local |order )?(?:delivery|shipping)\b/iu, ''],
  ['pickup', /\b(?:in[- ]store )?(?:pick[- ]?up|collection only)\b/iu, ''],
  [
    'gallery',
    /\b(?:(?:image|photo|video|product) )?(?:galler(?:y|ies))\b/iu,
    '',
  ],
  [
    'contact',
    /\b(?:(?:contact|enquiry|inquiry|feedback|registration|lead|signup|sign-up|application|intake|booking) )forms?\b/iu,
    '',
  ],
  [
    'calendar',
    /\b(?:(?:google|outlook) )?calendars?(?: sync| integration)?\b/iu,
    '',
  ],
  [
    'auth',
    /\b(?:(?:user|admin|social|google) )?(?:login|log in|sign[- ]?in|sign[- ]?up|registration|authentication|accounts?)\b/iu,
    '',
  ],
  [
    'search',
    /\b(?:search(?: bar)?|filters?|sorting|wishlist|reviews?|ratings?|testimonials?|faqs?|maps?|directions|navigation)\b/iu,
    '',
  ],
  [
    'messaging',
    /\b(?:(?:email|sms|push|whatsapp) )?(?:notifications?|alerts?|reminders?|messages?|messaging|live chat|chat|chat support)\b/iu,
    '',
  ],
  [
    'other',
    /\b(?:analytics|tracking|inventory|dark mode|seo|cms|blog|newsletter signup|multilingual support|accessibility|reports? export|file uploads?|(?:csv|pdf|excel) (?:export|import)|download|export|sync|whatsapp|integrations?|social links?|qr code|product listings?|product catalog)\b/iu,
    '',
  ],
];
const vague: Rule[] = [
  [
    'scope',
    /\b(?:unlimited (?:edits|revisions|changes)|as many (?:changes|revisions) as needed|similar to [\w-]+|like (?:zomato|swiggy|amazon|uber|instagram|flipkart|airbnb|netflix|spotify|youtube)|everything included|all features|etcetera)\b|अनलिमिटेड/iu,
    'Agree on specific features and limits before estimating the work.',
  ],

  [
    'style',
    /\b(?:modern|stylish|premium|professional|beautiful|attractive|sleek|elegant|clean|cool|eye[- ]catching|fancy|creative|achch?a)\b|सुंदर|आधुनिक/iu,
    'No visual reference is specified.',
  ],
  [
    'scope',
    /\b(?:simple|basic|easy|user[- ]friendly|intuitive|minimal|standard|as usual|nice|and more|etc)\b/iu,
    'The expected behavior or scope needs a concrete example.',
  ],
  [
    'cost',
    /\b(?:cheap|affordable|reasonable|low[- ]cost|budget[- ]friendly|low budget|inexpensive|sasta)\b/iu,
    'No price ceiling is specified by this phrase.',
  ],
  [
    'time',
    /\b(?:asap|tmrw|tmr|quickly|soon|urgent(?:ly)?|as soon as possible|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this (?:week|month|weekend|friday)|tomorrow|today|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|jaldi|kal)\b|जल्दी|कल/iu,
    'Confirm the actual date.',
  ],
  [
    'quality',
    /\b(?:fast|secure|scalable|robust|high[- ]quality|lightweight|optimized)\b/iu,
    'A measurable acceptance criterion is missing.',
  ],
];
const date =
  /\b(?:\d{4}-\d\d-\d\d|\d{1,2}(?:st|nd|rd|th)?[ \/-](?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*\d{4}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{4})\b/iu;
const money =
  /(?:₹|\$|€|£|(?:^|\b)(?:inr|rs\.?|usd|eur|gbp))\s*\d[\d,.]*(?:\s?(?:k|lakh|lac|million))?|\b\d[\d,.]*\s?(?:k|inr|rs|rupees|dollars|lakh|lac|usd|euros)\b|\bbudget\b.{0,20}\d+/iu;
const formats =
  /\b(?:svg|png|jpg|jpeg|webp|eps|ai file|pdf|pptx|mp4|psd|csv|xlsx|docx|figma)\b/iu;
const responsibility =
  /\b(?:i|we|client|owner|customer|you|team|they)(?:['’]ll|\s+(?:will|can|shall|must|to))\s+(?:provide|supply|send|write|approve|review|share|give|handle|deliver|maintain|host|own|take care of)\b|\b(?:provided|supplied|approved) by\b/iu;

export const sourceAt = (
  part: Clause,
  quote: string,
  index = part.text.indexOf(quote)
): Evidence => {
  if (index < 0) throw new Error('Unmatched source');
  const start = part.start + index;
  return { start, end: start + quote.length, quote };
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const variants = new Set([
  'landing',
  'print',
  'creative',
  'tool',
  'search',
  'messaging',
  'other',
  'contact',
]);
export function extract(part: Clause): Candidate[] {
  const { text, state } = part;
  if (state === 'ignore' || text.length > 800) return [];
  const out: Candidate[] = [];
  const add = (
    topic: string,
    kind: Kind,
    label: string,
    evidence = sourceAt(part, text),
    reason?: string
  ) => {
    out.push({ topic, kind, text: label, evidence, reason });
  };
  const protectedKind = state === 'firm' ? null : state;
  const found = [...work, ...features]
    .flatMap(([k, pattern, label], index) =>
      [...text.matchAll(new RegExp(pattern.source, 'giu'))].map(m => ({
        key: k,
        topic: variants.has(k) ? normalize(m[0]).replace(/s$/, '') : k,
        phrase: m[0],
        index: m.index,
        label: label || cap(m[0]),
        type:
          index < work.length ? ('deliverable' as const) : ('feature' as const),
      }))
    )
    .sort((a, b) => a.index - b.index || b.phrase.length - a.phrase.length);
  const terms = found.filter(
    (h, i) =>
      !found
        .slice(0, i)
        .some(c => c.index <= h.index && c.index + c.phrase.length > h.index)
  );
  if (protectedKind) {
    const reason =
      state === 'unclear' ? 'The request leaves this choice open.' : undefined;
    if (!terms.length)
      add(normalize(text), protectedKind, text, undefined, reason);
    for (const h of terms) add(h.topic, protectedKind, text, undefined, reason);
    return out;
  }
  const due = date.exec(text);
  const amount = money.exec(text) ?? /बजट\s*(?:₹\s*)?[0-9०-९,]+/u.exec(text);
  const owner = responsibility.test(text);
  if (due)
    add(
      owner ? 'owner-date' : 'deadline',
      'date',
      due[0],
      sourceAt(part, text)
    );
  if (amount) add('budget', 'constraint', text);
  if (owner) add('owner:' + normalize(text), 'responsibility', text);
  if (
    /\b(?:only|must work|no later than|no more than|up to|at most|at least|within \d+ (?:days?|weeks?)|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:pages?|sides?|seconds?|minutes?|screens?)|a[0-6]|android and ios|ios and android|mobile[- ]friendly|responsive|wcag|english and hindi)\b/iu.test(
      text
    ) ||
    /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:(?:extra|more|additional) )?(?:posts?|reels?|photos?|guests?|attendees|words?|logos?|videos?|revisions?|sec|mins?)|(?:per|every) (?:week|day|month)|(?:portrait|landscape|square) format|vertical|horizontal|4k|1080p|\d{1,2}:\d{1,2}|(?:at|in) (?:delhi|mumbai|london)|(?:on|for) (?:instagram|facebook|linkedin|youtube)|(?:floor|site|plot) (?:area|dimensions)|(?:site|plot) measurements|\d+ (?:sq\.? ?ft|square feet|feet|meters|metres)|live action|voiceover|storyboard|footage)\b/iu.test(
      text
    ) ||
    formats.test(text)
  ) {
    if (!amount && !owner) add('scope:' + normalize(text), 'constraint', text);
  }
  if (/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/u.test(text) && !due)
    add('time', 'unclear', text, undefined, 'Confirm the day, month and year.');
  for (const [topic, pattern, reason] of vague) {
    for (const match of text.matchAll(new RegExp(pattern.source, 'giu'))) {
      add(
        topic,
        'unclear',
        match[0],
        sourceAt(part, match[0], match.index),
        reason
      );
    }
  }
  if (
    /^(?:payment at (?:the )?counter|pay (?:at|on) |cash on delivery|pickup only|delivery only|staff approval|instant confirmation)/i.test(
      text
    )
  ) {
    if (!out.some(o => o.kind === 'constraint'))
      add('terms:' + normalize(text), 'constraint', text);
    return out;
  }
  if (owner) return out;
  if (
    /^(?:i|we|you|students|users|customers|they)?\s*(?:(?:will|can|must|should|would)\s+)?pay (?:at|on) /i.test(
      text
    ) &&
    !terms.some(t => !['payments', 'delivery', 'pickup'].includes(t.key))
  ) {
    if (!out.some(o => o.kind === 'constraint'))
      add('payment-method', 'constraint', text);
    return out;
  }
  for (const h of terms) {
    const multi = terms.length > 1;
    // Generic "delivery" in a deadline or a delivery date is not a shipping feature.
    if (
      h.key === 'pickup' &&
      /pay at (?:the )?pickup/i.test(
        text.slice(Math.max(0, h.index - 15), h.index + h.phrase.length)
      )
    )
      continue;
    if (
      h.key === 'delivery' &&
      /\bdelivery\s+(?:by|date|deadline|due|on|in|before)\b/i.test(text)
    )
      continue;
    if (
      h.key === 'payments' &&
      /^(?:pay (?:at|on) |cash on delivery)/i.test(h.phrase)
    ) {
      add('payment-method', 'constraint', text);
      continue;
    }
    if (
      h.key === 'payments' &&
      /\b(?:payment|pay)\s+(?:terms|due|schedule|in advance)\b/i.test(text)
    )
      continue;
    if (h.key === 'order' && !/online|ऑनलाइन/i.test(h.phrase))
      h.label = cap(h.phrase);
    if (h.key === 'store' && /^online store$/i.test(h.phrase))
      h.label = 'Online store';
    if (h.key === 'website' && !/^(web\s?site|site|वेबसाइट)$/i.test(h.phrase))
      h.label = cap(h.phrase);
    if (h.key === 'booking' && /book.*appointments? online/i.test(h.phrase))
      h.label = 'Online appointment booking';
    const source = multi
      ? sourceAt(part, h.phrase, h.index)
      : sourceAt(part, text);
    add(h.topic, h.type, h.label, source);
  }
  // A conservative open vocabulary for explicitly requested work outside the lexicon.
  if (!terms.length && !out.length && text.length <= 220) {
    const verb =
      /^(?:(?:also|please|can you|could you|i|we|i'd|we'd|want to|need to)\s+)*(?:make|build|develop|design|create|deliver|produce|need|want|add|include|implement|integrate|set up|write|prepare|edit|translate|record|draw|print|send)\s+(.+)$/iu.exec(
        text
      );
    if (
      verb &&
      !/^(?:(?:it|something|this|that|one|help|a|an|to|the)\s*)+$/i.test(
        verb[1]
      ) &&
      /\p{L}{3}/u.test(verb[1])
    ) {
      add(normalize(verb[1]), 'deliverable', cap(verb[1]));
    }
  }
  return out;
}
