/**
 * GET /promo-codes — List promo codes (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'promo:read')) {
      return forbidden();
    }

    const db = await getDb();
    const promos = await db.collection('promo_codes').find().sort({ createdAt: -1 }).toArray();

    return success({ promoCodes: promos.map((p: any) => ({ ...p, id: p._id.toString() })) });
  } catch (err: any) {
    console.error('Promo list error:', err);
    return serverError(err.message);
  }
};