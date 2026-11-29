/**
 * POST /promo-codes — Create a promo code (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { createPromoSchema } from '../../../lib/validators';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'promo:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createPromoSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();
    const existing = await db.collection('promo_codes').findOne({ code: validated.data.code });
    if (existing) return error('Promo code already exists', 409);

    await db.collection('promo_codes').insertOne({
      ...validated.data,
      usedCount: 0,
      isActive: true,
      createdAt: new Date(),
    });

    await logAudit({
      action: 'create',
      resource: 'promo_codes',
      resourceId: validated.data.code,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: validated.data,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    await logActivity({
      type: 'promo_code_created',
      description: `Promo code "${validated.data.code}" created (${validated.data.discountValue}${validated.data.discountType === 'percentage' ? '%' : ' fixed'} off) by ${auth.email}`,
      metadata: { code: validated.data.code, discountType: validated.data.discountType, discountValue: validated.data.discountValue, maxUsage: validated.data.maxUsage },
    });

    return success({ message: 'Promo code created successfully' }, 201);
  } catch (err: any) {
    console.error('Promo create error:', err);
    return serverError(err.message);
  }
};