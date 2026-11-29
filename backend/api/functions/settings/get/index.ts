/**
 * GET /settings — Get site settings (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'settings:read')) {
      return forbidden();
    }

    const { group } = getQueryParams(event);
    const filter: any = {};
    if (group) filter.group = group;

    const db = await getDb();
    const settings = await db.collection('settings').find(filter).toArray();

    const result: any = {};
    settings.forEach((s: any) => {
      const value = s.value && typeof s.value === 'object' && !Array.isArray(s.value)
        ? { ...s.value }
        : s.value;
      if (s.key === 'bank_details' && s.updatedBy) {
        value.updatedBy = s.updatedBy;
      }
      result[s.key] = value;
    });

    return success({ settings: result, lastUpdatedBy: settings.find((s: any) => s.key === 'bank_details')?.updatedBy || null });
  } catch (err: any) {
    console.error('Settings get error:', err);
    return serverError(err.message);
  }
};