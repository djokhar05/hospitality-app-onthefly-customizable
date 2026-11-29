/**
 * GET /content — Get page content. Public.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const { pageId, section } = getQueryParams(event);
    const filter: any = {};
    if (pageId) filter.pageId = pageId;
    if (section) filter.section = section;

    const db = await getDb();
    const content = await db.collection('content').find(filter).toArray();

    return success({ content: content.map((c: any) => ({ ...c, id: c._id.toString() })) });
  } catch (err: any) {
    console.error('Content get error:', err);
    return serverError(err.message);
  }
};