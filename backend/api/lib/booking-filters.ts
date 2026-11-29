export type BookingFilterParams = {
  status?: string;
  paymentStatus?: string;
  source?: string;
  flatId?: string;
  flatName?: string;
  guestEmail?: string;
  guestName?: string;
  bookingRef?: string;
  adminEmail?: string;
  extensionStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  checkInFrom?: string;
  checkInTo?: string;
  checkOutFrom?: string;
  checkOutTo?: string;
};

export function buildBookingFilter(params: BookingFilterParams = {}) {
  const filter: any = {};

  if (params.status) filter.bookingStatus = params.status;
  if (params.paymentStatus) filter.paymentStatus = params.paymentStatus;
  if (params.source) filter.source = params.source;
  if (params.flatId) filter.flatId = params.flatId;
  if (params.bookingRef) filter.bookingRef = { $regex: params.bookingRef.trim(), $options: 'i' };
  if (params.guestEmail) filter['guest.email'] = { $regex: params.guestEmail.trim(), $options: 'i' };
  if (params.guestName) filter['guest.name'] = { $regex: params.guestName.trim(), $options: 'i' };
  if (params.flatName) filter.flatName = { $regex: params.flatName.trim(), $options: 'i' };

  const dateClauses: any[] = [];
  if (params.dateFrom || params.dateTo) {
    const createdAt: any = {};
    if (params.dateFrom) createdAt.$gte = params.dateFrom;
    if (params.dateTo) createdAt.$lte = params.dateTo;
    if (Object.keys(createdAt).length) dateClauses.push({ createdAt });
  }

  if (params.checkInFrom || params.checkInTo) {
    const checkIn: any = {};
    if (params.checkInFrom) checkIn.$gte = params.checkInFrom;
    if (params.checkInTo) checkIn.$lte = params.checkInTo;
    if (Object.keys(checkIn).length) dateClauses.push({ checkIn });
  }

  if (params.checkOutFrom || params.checkOutTo) {
    const checkOut: any = {};
    if (params.checkOutFrom) checkOut.$gte = params.checkOutFrom;
    if (params.checkOutTo) checkOut.$lte = params.checkOutTo;
    if (Object.keys(checkOut).length) dateClauses.push({ checkOut });
  }

  if (dateClauses.length === 1) {
    Object.assign(filter, dateClauses[0]);
  } else if (dateClauses.length > 1) {
    filter.$and = dateClauses;
  }

  if (params.adminEmail) {
    const adminEmail = params.adminEmail.trim();
    filter.$or = [
      { 'createdBy.adminEmail': { $regex: adminEmail, $options: 'i' } },
      { 'actionHistory.adminEmail': { $regex: adminEmail, $options: 'i' } },
    ];
  }

  if (params.extensionStatus) {
    filter.extensionRequests = {
      $elemMatch: { status: params.extensionStatus },
    };
  }

  return filter;
}
