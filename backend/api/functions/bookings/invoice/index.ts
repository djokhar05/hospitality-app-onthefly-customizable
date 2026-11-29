/**
 * GET /bookings/{id}/invoice — Generate a PDF invoice for a booking.
 */
import { getDb } from "../../../lib/db";
import {
  success,
  notFound,
  serverError,
  getPathParam,
  forbidden,
} from "../../../lib/responses";
import { hasPermission } from "../../../lib/auth";
import { ObjectId } from "mongodb";

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, "bookings:read")) {
      return forbidden();
    }

    const id = getPathParam(event, "id");
    if (!id) return notFound("Booking not found");

    const db = await getDb();
    const booking: any = await db
      .collection("bookings")
      .findOne({ _id: new ObjectId(id) });
    if (!booking) return notFound("Booking not found");

    const flat = await db.collection("flats").findOne({ _id: booking.flatId });

    // Build a printable invoice HTML (can be converted to PDF client-side)
    const invoiceHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Invoice ${booking.bookingRef}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
          .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
          .company h1 { margin: 0; color: #c9a86a; }
          .invoice-title { font-size: 24px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
          th { background: #f8f8f8; }
          .total { font-size: 20px; font-weight: bold; margin-top: 20px; text-align: right; }
          .status { color: #27ae60; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company">
            <h1>Your Company</h1>
            <p>11 Akinbaye Street, Via Osolo Palace, Isolo, Lagos State</p>
            <p>+234 806 092 5332 | info@yourcompany.com</p>
          </div>
          <div class="invoice-title">INVOICE<br>${booking.bookingRef}</div>
        </div>
        <h3>Billed To:</h3>
        <p>${booking.guest.name}<br>${booking.guest.email || ""}<br>${booking.guest.phone || ""}</p>
        <table>
          <thead>
            <tr><th>Description</th><th>Nights</th><th>Rate</th><th>Amount</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>${booking.flatName} (${new Date(booking.checkIn).toLocaleDateString("en-NG")} → ${new Date(booking.checkOut).toLocaleDateString("en-NG")})</td>
              <td>${booking.nights}</td>
              <td>₦${booking.basePrice.toLocaleString()}</td>
              <td>₦${(booking.basePrice * booking.nights).toLocaleString()}</td>
            </tr>
            ${booking.discount ? `<tr><td colspan="3">Discount (${booking.promoCode || "promo"})</td><td>-₦${booking.discount.toLocaleString()}</td></tr>` : ""}
          </tbody>
        </table>
        <div class="total">Total: ₦${booking.totalPrice.toLocaleString()}</div>
        <p>Payment Status: <span class="status">${booking.paymentStatus.toUpperCase()}</span></p>
        <p>Booking Status: <strong>${booking.bookingStatus.toUpperCase()}</strong></p>
        <p style="margin-top: 60px; font-size: 12px; color: #888;">Thank you for choosing Your Company! For questions, contact +234 806 092 5332.</p>
      </body>
      </html>
    `;

    return success({
      invoiceHtml,
      bookingRef: booking.bookingRef,
      totalPrice: booking.totalPrice,
    });
  } catch (err: any) {
    console.error("Invoice generation error:", err);
    return serverError(err.message);
  }
};
