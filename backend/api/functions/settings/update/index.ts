/**
 * PUT /settings — Update site settings (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, forbidden } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';
import { normalizeContactSettings } from '../../../lib/validators';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'settings:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    const settingsMap = body?.settings && typeof body.settings === 'object' ? body.settings : {};
    const legacyKey = body && body.key ? { [body.key]: body.value } : {};
    const contacts = normalizeContactSettings({ ...legacyKey, ...settingsMap });
    if (contacts.success === false) return error('Invalid contact information', 400, contacts.error.flatten());
    const updates = Object.entries(contacts.data);

    if (!updates.length) return error('settings payload is required');

    const db = await getDb();
    const actor = { adminId: auth.adminId, email: auth.email, role: auth.role };
    const updatedKeys: string[] = [];

    for (const [key, value] of updates) {
      if (key === 'bank_details' && auth.role !== 'super_admin') {
        return forbidden('Only super admins can update payment settings');
      }

      const entry = {
        key,
        value,
        group: key === 'bank_details' ? 'payment' : key.startsWith('social_') || key === 'contact_whatsapp' || key === 'contact_whatsapps' ? 'social' : 'general',
        updatedAt: new Date(),
        updatedBy: actor,
      };

      await db.collection('settings').updateOne(
        { key },
        { $set: entry },
        { upsert: true },
      );

      updatedKeys.push(key);

      await logAudit({
        action: 'update',
        resource: 'settings',
        resourceId: key,
        actor,
        after: { key, value },
        ip: getClientIp(event),
        userAgent: getUserAgent(event),
      });

      await logActivity({
        type: 'setting_updated',
        description: `Setting "${key}" updated (group: ${entry.group}) by ${auth.email}`,
        metadata: { key, group: entry.group, updatedBy: actor },
      });
    }

    // Notify admin about sensitive settings changes
    const sensitiveKeys = ['bank_details', 'contact_email', 'contact_phone', 'contact_whatsapp', 'contact_emails', 'contact_phones', 'contact_whatsapps', 'contact_address', 'site_description'];
    const sensitiveChanged = updatedKeys.filter(k => sensitiveKeys.includes(k));
    if (sensitiveChanged.length > 0) {
      await notifyInfo(
        `Settings updated: ${sensitiveChanged.join(', ')}`,
        `<h2>Settings Updated</h2>
        <p>The following settings were changed by <strong>${auth?.email || 'Unknown'}</strong>:</p>
        <ul>
          ${sensitiveChanged.map(k => `<li>${k}</li>`).join('')}
        </ul>`,
      );
    }

    return success({ message: 'Setting updated successfully', updatedKeys });
  } catch (err: any) {
    console.error('Settings update error:', err);
    return serverError(err.message);
  }
};