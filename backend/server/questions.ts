import { askByIndustry } from './industries';
import type { Industry, Review } from '../shared/contract';

type Question = Review['questions'][number];
type Priority = Question['priority'];
export function selectQuestions(
  review: Review,
  topics: Set<string>,
  unclear: Map<string, string[]>,
  fields: Industry[],
  firmContext: string
) {
  const rank = { high: 0, medium: 1, low: 2 };
  const queue: Question[] = [];
  const has = (...keys: string[]) => keys.some(k => topics.has(k));
  const firm = firmContext;
  const blocked = review.boundaries
    .filter(b => b.kind === 'excluded')
    .map(b => b.text)
    .join(' ');
  const deferred = review.boundaries
    .filter(b => b.kind === 'future')
    .map(b => b.text)
    .join(' ');
  const ask = (text: string, priority: Priority, issueIds: string[]) => {
    if (issueIds.length && !queue.some(q => q.text === text))
      queue.push({ id: 'q' + (queue.length + 1), text, priority, issueIds });
  };
  const gap = (
    decision: string,
    reason: string,
    text: string,
    priority: Priority = 'high',
    ids: string[] = []
  ) => {
    if (
      review.missing.length >= 60 ||
      review.missing.some(m => m.decision === decision)
    )
      return;
    const id = 'm' + (review.missing.length + 1);
    review.missing.push({ id, decision, reason });
    ask(text, priority, [id, ...ids.slice(0, 59)]);
  };
  for (const [key, ids] of unclear) {
    if (key.startsWith('conflict:')) {
      const label = key.slice(9, 130);
      ask(
        label === 'the budget'
          ? 'Which budget should I use for this project?'
          : label === 'the deadline'
            ? 'Which deadline should we use?'
            : 'Should we include ' +
              label +
              ' in this version or leave it out?',
        'high',
        ids
      );
    }
  }
  const unknown = !review.deliverables.length;
  if (unknown && ![...unclear.keys()].some(k => k.startsWith('conflict:'))) {
    gap(
      'Project scope',
      'There is no clear commitment to a specific deliverable.',
      'What would you like me to create, and who will use it?'
    );
  }
  if (
    has('order', 'store') ||
    (has('cart', 'checkout') && fields.includes('E-commerce'))
  ) {
    if (
      !has('delivery', 'pickup') &&
      !/\b(pickup|pick up|delivery(?! date| deadline)|shipping|collection|fulfill)/i.test(
        firm
      ) &&
      !unclear.has('conflict:Delivery') &&
      !/digital downloads?|no physical products/i.test(firmContext)
    ) {
      gap(
        'Order fulfillment',
        'Ordering does not specify how customers receive orders.',
        /\b(?:delivery|shipping)\b|डिलीवरी/i.test(blocked + ' ' + deferred)
          ? 'Where should customers collect their orders for the first release?'
          : /\bpickup/i.test(blocked + ' ' + deferred)
            ? 'How should orders reach customers in this release?'
            : 'How should customers get their orders: pickup, delivery, or both?'
      );
    }
    if (
      !/\b(?:free of charge|no charge|free orders)\b/i.test(
        firm + ' ' + blocked
      ) &&
      !has('payment-method') &&
      ![...unclear.keys()].some(k => /^conflict:.*payment/i.test(k)) &&
      !/\b(?:cash|upi|payment at the counter|pay online|stripe|paypal|razorpay|card payments?|pay (?:at|on)|payment at)\b/i.test(
        firm
      )
    ) {
      const noOnline =
        /online payments?|pay online|ऑनलाइन पेमेंट|ऑनलाइन भुगतान/i.test(
          blocked + ' ' + deferred
        );
      gap(
        'Payment method',
        'Taking an order does not establish a payment method.',
        noOnline
          ? 'How will customers pay offline?'
          : 'How and when should customers pay for orders?'
      );
    }
  }
  if (
    has('booking') &&
    !/\b(?:instantly|instant|manually|staff approval|auto[- ]?confirm|automatic(?:ally)?|approved by|requires? approval)\b/i.test(
      firm
    )
  ) {
    gap(
      'Booking confirmation',
      'The confirmation process is unspecified.',
      'Should bookings be confirmed instantly or approved by staff?'
    );
  }
  if (has('menu')) {
    if (!/\b(?:prices?|menu (?:text|copy|items)|descriptions?)\b/i.test(firm))
      gap(
        'Menu content',
        'Item names and prices need an owner.',
        'Who will provide the menu items, prices and final wording?',
        'medium'
      );
    if (!/\b(?:a[0-6]|letter|dimensions?|cm|mm|inches|px)\b/i.test(firm))
      gap(
        'Menu size',
        'The page size is open.',
        'What page size should the menu use?',
        'medium'
      );
  }
  if (
    has('poster', 'flyer', 'brochure', 'banner', 'logo') &&
    !/\b(?:print|screen|digital|web|sizes?|dimensions?|a[0-6]|pixels?|px|cm|mm|inches|svg|png)\b/i.test(
      firm
    )
  ) {
    gap(
      'Output format',
      'The final use and dimensions are open.',
      'Where will this be used, and what size or format do you need?',
      'medium'
    );
  }
  if (
    has('dashboard') &&
    !/\b(?:data source|database|api|csv|excel|sheets|sql)\b/i.test(firm)
  ) {
    gap(
      'Dashboard data',
      'The data source is unspecified.',
      'Which data should the dashboard show, and where does it come from?'
    );
  }
  if (
    has('app') &&
    !/\b(?:ios|android|web app|desktop|cross-platform)\b/i.test(firm)
  ) {
    gap(
      'Target platforms',
      'The platform is unspecified.',
      'Which platforms should the app support?'
    );
  }
  if (
    !has('budget') &&
    !unclear.has('conflict:the budget') &&
    (unclear.has('cost') || !unknown)
  ) {
    gap(
      'Budget range',
      'No spending limit is stated.',
      'What budget range should I work within?',
      unclear.has('cost') ? 'high' : 'medium',
      unclear.get('cost')
    );
  }
  if (!has('deadline') && !unclear.has('conflict:the deadline')) {
    if (
      unclear.has('time') ||
      (!unknown && !/within \d+ (?:days|weeks)/i.test(firm))
    ) {
      gap(
        'Delivery date',
        'An agreed calendar date is missing.',
        has('website', 'app')
          ? 'What date should it go live?'
          : 'When do you need the final delivery?',
        unclear.has('time') ? 'high' : 'medium',
        unclear.get('time')
      );
    }
  }
  if (!unknown) askByIndustry(fields, firmContext, review, gap);
  if (unclear.has('style'))
    ask(
      'Can you share a visual reference or an example you like?',
      'medium',
      unclear.get('style')!
    );
  if (unclear.has('scope'))
    ask(
      /unlimited|as many/i.test(firmContext)
        ? 'What revision limit should apply to this scope?'
        : 'Which parts are essential for the first version?',
      'high',
      unclear.get('scope')!
    );
  if (unclear.has('quality'))
    ask(
      'What measurable result would count as success?',
      'medium',
      unclear.get('quality')!
    );
  for (const [key, ids] of unclear) {
    if (
      ['style', 'scope', 'quality', 'cost', 'time'].includes(key) ||
      key.startsWith('conflict:')
    )
      continue;
    const phrase = review.unclear
      .find(u => u.id === ids[0])
      ?.text.slice(0, 120);
    ask('Could you clarify what you want for “' + phrase + '”?', 'high', ids);
  }
  if (
    !unknown &&
    has('website', 'menu') &&
    !/\b(?:approv\w*|signed off|accepted|acceptance)\b/i.test(firm)
  ) {
    gap(
      'Final approval',
      'The acceptance process is unspecified.',
      'Who will review the final work and approve it?',
      'low'
    );
  }
  // Keep every question available. Resolve conflicts and scope changes before generic details.
  review.questions = queue
    .sort((a, b) => rank[a.priority] - rank[b.priority])
    .slice(0, 60);
}
