/**
 * POST /promo-codes/validate — Validate a promo code (public).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body || !body.code) return error('Promo code is required');

    const db = await getDb();
    const promo = await db.collection('promo_codes').findOne({
      code: body.code.toUpperCase(),
      isActive: true,
      validFrom: { $lte: new Date().toISOString() },
      validUntil: { $gte: new Date().toISOString() },
    });

    if (!promo) return error('Invalid or expired promo code', 404);
    if (promo.usedCount >= promo.maxUsage) return error('Promo code has reached its usage limit');

    return success({
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      minNights: promo.minNights,
      valid: true,
    });
  } catch (err: any) {
    console.error('Promo validate error:', err);
    return serverError(err.message);
  }
};