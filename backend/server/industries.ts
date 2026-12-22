import type { Industry, Review } from '../shared/contract';

type Gap = [
  decision: string,
  answered: RegExp,
  question: string,
  reason: string,
  priority?: 'medium' | 'high',
];
type Profile = { match: RegExp; gaps: Gap[] };
// Patterns for selecting a field see only accepted work. Patterns suppressing a
// question see all firm context, including client responsibilities.
const profiles: Record<Industry, Profile> = {
  Software: {
    match:
      /\b(?:web\s?site|web page|landing page|app|application|dashboard|api|portal|platform|crm|chatbot|plugin|software|extension|database|tool|system|online store|e-?commerce|webshop|shopify store)\b|वेबसाइट|ऐप/i,
    gaps: [
      [
        'Launch scope',
        /\b(?:pages?|features?|booking|form|gallery|login|online order|cart|checkout|dashboard|filters?|sign[- ]?in|contact|portfolio|one[- ]page|single[- ]page|static)\b|बुकिंग|लॉगिन|ऑर्डर/i,
        'Which pages or functions must be ready at launch?',
        'The first release needs a clear boundary.',
      ],
      [
        'Hosting',
        /\b(?:host|hosting|domain|deploy|vercel|aws|server|local only|offline|prototype|mockup|design only)\b/i,
        'Who will handle hosting and deployment?',
        'Deployment can be a separate responsibility.',
        'medium',
      ],
    ],
  },
  Design: {
    match:
      /\b(?:logo|logos|colou?r palettes?|typography|style guide|branding|graphic design|brand|visual identity|illustrations?|brochures?|posters?|flyers?|business cards?|menu|menus|banners?|packaging|mockups?|presentations?|wireframes?|invitations?|pitch deck|labels?|catalogues?|infographics?)\b|लोगो|पोस्टर|ब्रांडिंग/i,
    gaps: [
      [
        'Output format',
        /\b(?:print|screen|digital|size|dimensions?|a[0-6]|pixels?|px|cm|mm|inches|svg|png|jpg|jpeg|eps|figma|psd|pdf|pptx)\b/i,
        'Where will the design be used, and which formats do you need?',
        'Print, screen and editable files require different preparation.',
      ],
      [
        'Revision limit',
        /\b(?:zero|no|one|two|three|four|\d+) (?:rounds?|revisions?|edits?|changes?)\b/i,
        'How many rounds of revisions should we include?',
        'An agreed limit keeps revision work predictable.',
        'medium',
      ],
    ],
  },
  Video: {
    match:
      /\b(?:videos?|video editing|colou?r grading|reels?|shorts?|footage)\b|वीडियो|रील/i,
    gaps: [
      [
        'Source footage',
        /\b(?:footage|raw clips?|stock clips?|we will shoot|i will film|film it|you will shoot)\b/i,
        'Will you provide footage, or should filming be included?',
        'Filming and editing require different resources.',
      ],
      [
        'Runtime',
        /\b(?:\d+|one|two|three|four|five|ten|thirty|sixty)[ -]?(?:s|sec|seconds?|mins?|minutes?)\b/i,
        'How long should each finished video be?',
        'Runtime affects the editing work.',
      ],
      [
        'Aspect ratio',
        /\b(?:vertical|horizontal|square|portrait|landscape|\d+:\d+)\b/i,
        'Which aspect ratios do you need?',
        'Different placements may require separate cuts.',
        'medium',
      ],
    ],
  },
  Marketing: {
    match:
      /\b(?:marketing|seo audit|manage (?:my |our )?(?:instagram|facebook|linkedin|social media)|(?:instagram|social media) management|campaigns?|ads|(?:handle|run) (?:my |our )?(?:instagram|facebook|linkedin|social media))\b|मार्केटिंग/i,
    gaps: [
      [
        'Campaign goal',
        /\b(?:leads?|sales|awareness|conversions?|traffic|followers|installs|signups|reach)\b/i,
        'What outcome should the campaign achieve?',
        'The goal determines how results will be measured.',
      ],
      [
        'Posting frequency',
        /\b(?:daily|weekly|monthly|every day|every week|per (?:day|week|month)|a (?:day|week|month)|posts?\/(?:day|week|month))\b/i,
        'How many posts or campaigns should we plan each month?',
        'Frequency affects recurring effort.',
      ],
    ],
  },
  Writing: {
    match:
      /\b(?:blogs?|blog posts?|articles?|copywriting|descriptions?|content writing|website copy|ad copy|press releases?|newsletters?)\b|लेख|ब्लॉग/i,
    gaps: [
      [
        'Word count',
        /\b\d[\d, -]*[ -]?words?\b/i,
        'How many words should each piece contain?',
        'Length affects research and writing time.',
      ],
      [
        'Readers',
        /\b(?:audience|readers?|beginners|experts|students|children|parents|teenagers|professionals|b2b|b2c)\b/i,
        'Who will read this content?',
        'The audience determines tone and depth.',
        'medium',
      ],
    ],
  },
  Photography: {
    match:
      /\b(?:photo\s?shoots?|photography|edited photos?|retouched (?:images|photos))\b|फोटोग्राफी/i,
    gaps: [
      [
        'Shoot location',
        /\b(?:studio|outdoors?|indoors?|location|venue|(?:shoot|photoshoot|photography) (?:in|at) \w+)\b/i,
        'Where will the shoot take place?',
        'Travel and equipment depend on location.',
      ],
      [
        'Edited image count',
        /\b(?:\d+|one|two|three|five|ten) (?:edited |final |retouched )?(?:photos?|images?|shots?)\b/i,
        'How many edited images should I deliver?',
        'Retouching effort depends on the final count.',
      ],
    ],
  },
  Architecture: {
    match:
      /\b(?:floor plans?|blueprints?|house plans?|architectural|interior design|building plans?|site plans?)\b|नक्शा/i,
    gaps: [
      [
        'Site measurements',
        /\b(?:measurements|dimensions|\d+\s*(?:x|by|ft|sq|feet|metres|meters|m2))\b/i,
        'What are the site dimensions, and do you have a measured plan?',
        'Measurements determine what can be drawn.',
      ],
      [
        'Drawing detail',
        /\b(?:2d|3d|renders?|construction drawings|permit drawings|concept only)\b/i,
        'Do you need a concept plan, technical drawings or 3D views?',
        'Drawing detail changes the scope.',
      ],
    ],
  },
  'E-commerce': {
    match:
      /\b(?:e-?commerce|online (?:store|orders?|ordering|shop)|webshop|shopify|cart|checkout|product listings?|inventory|place orders?|orders? online|order form|ordering system)\b|ऑनलाइन (?:दुकान|ऑर्डर)/i,
    gaps: [
      [
        'Catalogue size',
        /\b(?:\d+ (?:items|products|skus)|single product|one product|one item)\b/i,
        'How many products and variants should be listed at launch?',
        'Catalogue setup depends on item count.',
        'medium',
      ],
    ],
  },
  Events: {
    match:
      /\b(?:event (?:planning|management|coordination)|wedding planning|catering|(?:plan|organize|organise|manage|coordinate|host) (?:an? |the |our |my )?(?:event|conference|wedding|party|concert|festival|workshop))\b|इवेंट मैनेजमेंट/i,
    gaps: [
      [
        'Guest count',
        /\b\d[\d, ]* (?:guests?|attendees|people|participants)\b/i,
        'How many guests are expected?',
        'Capacity affects staffing and venue needs.',
      ],
      [
        'Venue',
        /\b(?:venue (?:is|booked|confirmed)|banquet|auditorium|at (?:the )?[a-z]+ (?:hall|hotel|centre|center|resort))\b/i,
        'Is the venue booked, or should sourcing it be included?',
        'Venue sourcing is a separate responsibility.',
      ],
    ],
  },
  Animation: {
    match: /\b(?:animation|animations|animated|motion graphics)\b|एनिमेशन/i,
    gaps: [
      [
        'Animation style',
        /\b(?:2d|3d|stop motion|motion graphics|hand[- ]drawn)\b/i,
        'Which animation style should we use?',
        'The technique affects production effort.',
      ],
      [
        'Runtime',
        /\b(?:\d+|one|two|three|four|five|ten|thirty|sixty)[ -]?(?:s|sec|seconds?|mins?|minutes?)\b/i,
        'How long should the animation run?',
        'Duration affects the number of scenes.',
      ],
      [
        'Storyboard',
        /\b(?:storyboards?|script|animatic)\b/i,
        'Who will prepare the storyboard?',
        'Planning may require additional work.',
        'medium',
      ],
    ],
  },
  General: {
    match: /$^/,
    gaps: [
      [
        'Acceptance criteria',
        /\b(?:accepted|acceptance|approval|approved|success criteria|sign off)\b/i,
        'What would a successful final delivery include?',
        'Agree on the expected result before work begins.',
      ],
    ],
  },
};
export function fields(r: Review, extra: Industry[]) {
  const found = new Set<Industry>();
  for (const x of r.confirmed) {
    if (x.kind !== 'feature' && x.kind !== 'deliverable') continue;
    for (const [name, p] of Object.entries(profiles)) {
      if (
        (name === 'Video' || name === 'Design') &&
        /animated|animation/i.test(x.text)
      )
        continue;
      if (p.match.test(x.text)) found.add(name as Industry);
    }
  }
  for (const name of extra) if (name !== 'General') found.add(name);
  return found.size ? [...found] : ['General' as const];
}
export function askByIndustry(
  names: Industry[],
  firm: string,
  review: Review,
  gap: (d: string, r: string, q: string, p?: 'high' | 'medium') => void
) {
  const seen = new Set(review.missing.map(m => m.decision));
  const excluded = review.boundaries.map(b => b.text).join(' ');
  for (const name of names)
    for (const [key, answered, text, why, priority] of profiles[name].gaps) {
      if (seen.has(key) || answered.test(firm)) continue;
      if (
        key === 'Hosting' &&
        (!/\b(?:website|web app|portal|dashboard|platform|api)\b|वेबसाइट/i.test(
          firm
        ) ||
          /\b(?:hosting|deployment|domain)\b/i.test(excluded))
      )
        continue;
      if (
        key === 'Launch scope' &&
        ((review.deliverables.length > 1 &&
          review.confirmed.some(c => c.kind === 'feature')) ||
          review.unclear.some(u =>
            /simple|basic|like |similar to/i.test(u.text)
          ))
      )
        continue;
      if (
        key === 'Catalogue size' &&
        !/shop|store|catalog|e-?commerce|product|inventory|दुकान/i.test(firm)
      )
        continue;
      if (
        key === 'Output format' &&
        review.missing.some(m => m.decision === 'Menu size')
      )
        continue;
      if (
        key === 'Revision limit' &&
        (/no (?:edits|revisions|changes)/i.test(excluded) ||
          /unlimited|as many/i.test(firm))
      )
        continue;
      if (key === 'Storyboard' && /storyboard/i.test(excluded)) continue;
      if (
        key === 'Source footage' &&
        /no filming|editing only|no shoot/i.test(firm + ' ' + excluded)
      )
        continue;
      if (key === 'Acceptance criteria' && !review.deliverables.length)
        continue;
      seen.add(key);
      gap(key, why, text, priority);
    }
}
