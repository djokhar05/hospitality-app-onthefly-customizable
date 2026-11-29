/**
 * GET /settings/social — Get public social media links. No authentication required.
 */
import { getDb } from '../../../lib/db';
import { success, serverError } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const db = await getDb();
    // Try group-based query first, fall back to key prefix for legacy data
    let settings = await db.collection('settings').find({ group: 'social' }).toArray();
    if (settings.length === 0) {
      settings = await db.collection('settings').find({
        key: { $in: ['social_facebook', 'social_instagram', 'social_twitter', 'contact_whatsapp'] },
      }).toArray();
    }

    const result: Record<string, string> = {};
    settings.forEach((s: any) => {
      result[s.key] = s.value || '';
    });

    // If contact_whatsapp wasn't found in the results, try fetching it directly
    if (!result.contact_whatsapp) {
      const whatsapp = await db.collection('settings').findOne({ key: 'contact_whatsapp' });
      if (whatsapp?.value) {
        result.contact_whatsapp = whatsapp.value;
      }
    }

    return success({
      facebook: result.social_facebook || '',
      instagram: result.social_instagram || '',
      twitter: result.social_twitter || '',
      whatsapp: result.contact_whatsapp || '',
    });
  } catch (err: any) {
    console.error('Social settings error:', err);
    return serverError(err.message || 'Failed to load social settings');
  }
};