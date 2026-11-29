/**
 * GET /settings/bank-details — Get public bank/payment details.
 * No authentication required — used by the public booking page.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, notFound } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const db = await getDb();
    const bankDetails = await db.collection('settings').findOne({ key: 'bank_details' });

    if (!bankDetails || !bankDetails.value) {
      return notFound('Bank details not configured');
    }

    return success({
      bankName: bankDetails.value.bankName || '--',
      accountName: bankDetails.value.accountName || '--',
      accountNumber: bankDetails.value.accountNumber || '--',
    });
  } catch (err: any) {
    console.error('Bank details error:', err);
    return serverError(err.message);
  }
};