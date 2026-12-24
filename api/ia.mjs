// Fonction Vercel : https://<site>/api/ia
import { gererRequete } from '../server/ia.mjs';

export default {
  /** @param {Request} request */
  fetch: (request) => gererRequete(request),
};
