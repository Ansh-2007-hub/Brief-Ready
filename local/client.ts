// Offline preview only. No identity emulation or access to private projects.
import { analyze } from '../backend/server/analyze';
import { ReviewRequestSchema } from '../backend/shared/contract';

export const api = {
  async post(url: string, body: any) {
    if (url === '/api/review') {
      const request = ReviewRequestSchema.parse(body);
      return { data: analyze(request.request) };
    }
    throw new Error('Private accounts are available on the hosted site only.');
  },
};
export const auth = {
  getUser: async () => null,
  signInWithRedirect: async () => {
    window.alert(
      'Local preview. Choose Customer demo or Developer demo. Use the hosted site to sign in.',
    );
    throw new Error('Hosted sign-in required');
  },
  signOut: async () => {},
};
export const invitesClient = {
  getPendingCode: () => null,
  clearPendingCode: () => {},
  buildJoinUrl: () => {
    throw new Error('Hosted sign-in required');
  },
};
