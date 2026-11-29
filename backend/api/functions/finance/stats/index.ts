/**
 * GET /finance/stats — Financial statistics dashboard data.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, forbidden } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'bookings:read')) {
      return forbidden();
    }

    const db = await getDb();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    // ── Overall stats ─────────────────────────────────────────────
    const [overall] = await db.collection('bookings').aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $cond: [{ $in: ['$paymentStatus', ['confirmed', 'paid']] }, '$totalPrice', 0] } },
          confirmedRevenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'confirmed'] }, '$totalPrice', 0] } },
          pendingPayments: { $sum: { $cond: [{ $in: ['$paymentStatus', ['pending', 'paid']] }, '$totalPrice', 0] } },
          totalDiscounts: { $sum: { $ifNull: ['$discount', 0] } },
          totalBookings: { $sum: 1 },
          avgBookingValue: { $avg: '$totalPrice' },
        },
      },
    ]).toArray();

    // ── Period aggregation helper ──────────────────────────────────
    const periodAgg = async (gte: Date) => {
      const [r] = await db.collection('bookings').aggregate([
        { $match: { createdAt: { $gte: gte }, bookingStatus: { $ne: 'cancelled' } } },
        { $group: { _id: null, revenue: { $sum: { $cond: [{ $in: ['$paymentStatus', ['confirmed', 'paid']] }, '$totalPrice', 0] } }, count: { $sum: 1 } } },
      ]).toArray();
      return { revenue: r?.revenue || 0, bookings: r?.count || 0 };
    };

    const [todayData, weekData, monthData] = await Promise.all([
      periodAgg(startOfToday),
      periodAgg(startOfWeek),
      periodAgg(startOfMonth),
    ]);

    // ── Revenue by flat (top 10) ─────────────────────────────────
    const revenueByFlat = await db.collection('bookings').aggregate([
      { $match: { paymentStatus: { $in: ['confirmed', 'paid'] }, bookingStatus: { $ne: 'cancelled' } } },
      { $group: { _id: '$flatName', revenue: { $sum: '$totalPrice' }, bookings: { $sum: 1 } } },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]).toArray();

    // ── Payment status distribution ──────────────────────────────
    const paymentDistribution = await db.collection('bookings').aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      { $group: { _id: '$paymentStatus', total: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]).toArray();

    // ── Monthly trend (last 6 months) ────────────────────────────
    const monthlyTrend = await db.collection('bookings').aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo }, bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          revenue: { $sum: { $cond: [{ $in: ['$paymentStatus', ['confirmed', 'paid']] }, '$totalPrice', 0] } },
          confirmed: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'confirmed'] }, '$totalPrice', 0] } },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]).toArray();

    return success({
      summary: {
        totalRevenue: overall?.totalRevenue || 0,
        confirmedRevenue: overall?.confirmedRevenue || 0,
        pendingPayments: overall?.pendingPayments || 0,
        totalDiscounts: overall?.totalDiscounts || 0,
        totalBookings: overall?.totalBookings || 0,
        avgBookingValue: Math.round(overall?.avgBookingValue || 0),
      },
      periodBreakdown: {
        today: todayData,
        thisWeek: weekData,
        thisMonth: monthData,
      },
      paymentDistribution: paymentDistribution.map((d: any) => ({
        status: d._id,
        total: d.total,
        count: d.count,
      })),
      topFlats: revenueByFlat.map((f: any) => ({
        name: f._id,
        revenue: f.revenue,
        bookings: f.bookings,
      })),
      monthlyTrend: monthlyTrend.map((m: any) => ({
        year: m._id.year,
        month: m._id.month,
        label: new Date(m._id.year, m._id.month - 1).toLocaleString('en-NG', { month: 'short', year: 'numeric' }),
        revenue: m.revenue,
        confirmed: m.confirmed,
        bookings: m.bookings,
      })),
    });
  } catch (err: any) {
    console.error('Finance stats error:', err);
    return serverError(err.message || 'Failed to load finance stats');
  }
};