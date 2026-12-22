import {
  createLink,
  checkCode,
  submitRequest,
  openRequest,
  listRequests,
  sendMessage,
  decideScope,
  polish,
} from './server/desk';
import { router, json, error, requireAuth } from '@appdeploy/sdk';
import { analyze } from './server/analyze';
import { ReviewRequestSchema } from './shared/contract';

// Guest review has no account or message side effects.
const period = 60_000;
let windowStart = 0;
let served = 0;
function limited() {
  const now = Date.now();
  if (now - windowStart >= period) {
    windowStart = now;
    served = 0;
  }
  return ++served > 120;
}

export const handler = router({
  'POST /api/desk/link': [requireAuth(), createLink],
  'POST /api/desk/check': [checkCode],
  'POST /api/desk/submit': [requireAuth(), submitRequest],
  'POST /api/desk/list': [requireAuth(), listRequests],
  'POST /api/desk/open': [requireAuth(), openRequest],
  'POST /api/desk/scope': [requireAuth(), decideScope],
  'POST /api/desk/message': [requireAuth(), sendMessage],
  'POST /api/desk/polish': [requireAuth(), polish],
  'POST /api/review': [
    ({ body }) => {
      if (limited()) return error('Please retry in a minute.', 429);
      const parsed = ReviewRequestSchema.safeParse(body);
      if (!parsed.success || parsed.data.mode !== 'rules')
        return error('Check the request and length.', 400);
      try {
        return json(analyze(parsed.data.request));
      } catch {
        return error('Review unavailable. Please try again.', 503);
      }
    },
  ],
});
