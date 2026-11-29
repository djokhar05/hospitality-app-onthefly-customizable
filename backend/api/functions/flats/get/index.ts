/**
 * GET /flats/{id} — Get a single flat by ID (public for active flats).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam } from '../../../lib/responses';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Flat not found');

    const db = await getDb();
    const filter: any = { _id: new ObjectId(id) };

    const flat = await db.collection('flats').findOne(filter);
    if (!flat) return notFound('Flat not found');

    return success({ flat: { ...flat, id: flat._id.toString() } });
  } catch (err: any) {
    console.error('Flat get error:', err);
    return serverError(err.message);
  }
};