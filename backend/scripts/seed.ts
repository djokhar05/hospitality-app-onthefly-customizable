/**
 * Seed script — Initializes the database with default data.
 * Run: npx ts-node scripts/seed.ts
 *
 * Prerequisites:
 * - MONGODB_URI environment variable set
 * - MongoDB Atlas cluster running
 */
import { MongoClient } from "mongodb";
import * as bcrypt from "bcryptjs";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/hospitality";
const DB_NAME = "hospitality";

async function seed() {
  console.log("🌱 Seeding database...");
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(DB_NAME);

  // ── 1. Create Super Admin ────────────────────────────────────
  const adminPassword = await bcrypt.hash("Admin@123456", 12);
  const adminResult = await db.collection("admins").updateOne(
    { email: "admin@yourcompany.com" },
    {
      $setOnInsert: {
        email: "admin@yourcompany.com",
        passwordHash: adminPassword,
        name: "Super Admin",
        role: "super_admin",
        status: "active",
        createdAt: new Date(),
        lastLoginAt: null,
      },
    },
    { upsert: true },
  );
  console.log(`✅ Super Admin: admin@yourcompany.com / Admin@123456`);

  // ── 2. Create Sample Flats ───────────────────────────────────
  const flats = [
    {
      name: "Executive 1-Bedroom Apartment",
      slug: "executive-1-bedroom",
      description:
        "A luxurious one-bedroom apartment with modern furnishings, fully equipped kitchen, and a stunning city view. Perfect for business travelers and couples.",
      shortDescription: "Modern 1-bedroom with city view",
      pricePerNight: 45000,
      capacity: 2,
      size: "45 m²",
      beds: 1,
      bathrooms: 1,
      amenities: [
        "WiFi",
        "Air Conditioning",
        "Smart TV",
        "Kitchen",
        "Washer",
        "Safe",
        "Work Desk",
      ],
      featuredImages: ["/images/flats/executive-1.jpg"],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#4829",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #7",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: "Deluxe Studio Apartment",
      slug: "deluxe-studio",
      description:
        "A cozy and stylish studio apartment ideal for solo travelers. Features an open-plan layout with a comfortable sleeping area, kitchenette, and modern bathroom.",
      shortDescription: "Cozy studio for solo travelers",
      pricePerNight: 30000,
      capacity: 1,
      size: "30 m²",
      beds: 1,
      bathrooms: 1,
      amenities: [
        "WiFi",
        "Air Conditioning",
        "Smart TV",
        "Kitchenette",
        "Safe",
      ],
      featuredImages: ["/images/flats/deluxe-studio.jpg"],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#3715",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #12",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      name: "Premium 2-Bedroom Suite",
      slug: "premium-2-bedroom",
      description:
        "Our flagship suite with two spacious bedrooms, a large living room, dining area, and a fully equipped modern kitchen. Ideal for families or groups of friends.",
      shortDescription: "Spacious 2-bedroom for families",
      pricePerNight: 75000,
      capacity: 4,
      size: "75 m²",
      beds: 2,
      bathrooms: 2,
      amenities: [
        "WiFi",
        "Air Conditioning",
        "Smart TV",
        "Full Kitchen",
        "Washer/Dryer",
        "Balcony",
        "Safe",
        "Work Desk",
        "Dining Area",
      ],
      featuredImages: ["/images/flats/premium-2.jpg"],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#6291",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #3",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  for (const flat of flats) {
    await db
      .collection("flats")
      .updateOne({ slug: flat.slug }, { $setOnInsert: flat }, { upsert: true });
  }
  console.log(`✅ ${flats.length} sample flats created`);

  // ── 3. Create Default Settings ───────────────────────────────
  const settings = [
    {
      key: "site_name",
      value: "Your Company",
      group: "general",
    },
    {
      key: "site_description",
      value:
        "Luxury service apartments in Isolo, Lagos. Comfortable, secure, and affordable short-term stays.",
      group: "general",
    },
    {
      key: "contact_address",
      value: "11 Akinbaye Street, Via Osolo Palace, Isolo, Lagos State",
      group: "contact",
    },
    {
      key: "contact_phone",
      value: "+234 806 092 5332",
      group: "contact",
    },
    {
      key: "contact_whatsapp",
      value: "+234 806 092 5332",
      group: "contact",
    },
    {
      key: "contact_email",
      value: "admin@yourcompany.com",
      group: "contact",
    },
    {
      key: "social_twitter",
      value: "@yourcompany",
      group: "social",
    },
    {
      key: "social_facebook",
      value: "facebook.com/YourCompany",
      group: "social",
    },
    {
      key: "social_instagram",
      value: "@yourcompany_apartments",
      group: "social",
    },
    {
      key: "bank_details",
      value: {
        bankName: "GTBank",
        accountName: "Your Company",
        accountNumber: "0123456789",
      },
      group: "payment",
    },
    {
      key: "checkin_automation_hours",
      value: 24,
      group: "automation",
    },
    {
      key: "review_request_hours",
      value: 24,
      group: "automation",
    },
  ];

  for (const setting of settings) {
    await db
      .collection("settings")
      .updateOne(
        { key: setting.key },
        { $set: { ...setting, updatedAt: new Date() } },
        { upsert: true },
      );
  }
  console.log(`✅ ${settings.length} settings created`);

  // ── 4. Create Default Email Templates ────────────────────────
  const emailTemplates = [
    {
      key: "email_template_booking_confirmation",
      value: {
        subject: "Booking Confirmed — {{bookingRef}}",
        html: `<h1>Thank you, {{guestName}}!</h1><p>Your booking <strong>{{bookingRef}}</strong> at {{flatName}} is confirmed.</p><p>Check-in: {{checkIn}} | Check-out: {{checkOut}}</p><p>Nights: {{nights}} | Total: {{totalPrice}}</p><p>Please transfer to:<br>Bank: {{bankName}}<br>Account: {{accountName}}<br>Number: {{accountNumber}}</p><p>Track your booking: <a href="{{trackingUrl}}">{{trackingUrl}}</a></p>`,
      },
      group: "email_templates",
    },
    {
      key: "email_template_payment_confirmed",
      value: {
        subject: "Payment Confirmed — {{bookingRef}}",
        html: `<h2 style="margin:0 0 6px;font-size:22px;color:#1a1208;">Payment Confirmed &#9989;</h2>
<p style="margin:0 0 24px;font-size:15px;color:#6b6375;">Hi {{guestName}}, your payment for booking <strong>{{bookingRef}}</strong> has been confirmed.</p>

<div style="background:#f4f1eb;border:2px dashed #c9a86a;border-radius:10px;padding:16px 20px;text-align:center;margin-bottom:24px;">
  <p style="margin:0 0 4px;font-size:12px;color:#a08050;letter-spacing:1px;text-transform:uppercase;">Booking Reference</p>
  <p style="margin:0;font-size:28px;font-weight:700;color:#c9a86a;letter-spacing:4px;">{{bookingRef}}</p>
</div>

<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f0ece4;border-radius:8px;overflow:hidden;margin-bottom:24px;">
  <tr>
    <td style="padding:10px 14px;font-size:14px;color:#6b6375;font-weight:600;width:40%;border-bottom:1px solid #f0ece4;">Apartment</td>
    <td style="padding:10px 14px;font-size:14px;color:#1a1208;border-bottom:1px solid #f0ece4;">{{flatName}}</td>
  </tr>
  <tr>
    <td style="padding:10px 14px;font-size:14px;color:#6b6375;font-weight:600;width:40%;border-bottom:1px solid #f0ece4;">Check-in</td>
    <td style="padding:10px 14px;font-size:14px;color:#1a1208;border-bottom:1px solid #f0ece4;">{{checkIn}}</td>
  </tr>
  <tr>
    <td style="padding:10px 14px;font-size:14px;color:#6b6375;font-weight:600;width:40%;border-bottom:1px solid #f0ece4;">Check-out</td>
    <td style="padding:10px 14px;font-size:14px;color:#1a1208;border-bottom:1px solid #f0ece4;">{{checkOut}}</td>
  </tr>
</table>

<div style="background:#f0faf0;border-left:4px solid #28a745;border-radius:0 8px 8px 0;padding:16px 20px;margin-bottom:24px;">
  <p style="margin:0;font-size:14px;color:#155724;">&#10003; Your booking is fully confirmed. We look forward to hosting you at Your Company!</p>
</div>

<p style="margin:0;font-size:13px;color:#a08050;text-align:center;">Questions? Reply to this email or call us directly.</p>`,
      },
      group: "email_templates",
    },
    {
      key: "email_template_checkin_instructions",
      value: {
        subject: "Check-in Instructions — {{bookingRef}}",
        html: `<h1>Welcome to Your Company!</h1><p>Your check-in is tomorrow at {{flatName}}.</p><p><strong>Check-in Time:</strong> {{checkInTime}}<br><strong>Door Code:</strong> {{doorCode}}<br><strong>WiFi:</strong> {{wifiSSID}} / {{wifiPassword}}<br><strong>Parking:</strong> {{parkingInfo}}</p><p>Emergency Contact: {{emergencyContact}}</p>`,
      },
      group: "email_templates",
    },
    {
      key: "email_template_tracking_otp",
      value: {
        subject: "Your Tracking Code — {{bookingRef}}",
        html: `<h1>Booking Tracking</h1><p>Hello {{guestName}},</p><p>Your verification code for booking <strong>{{bookingRef}}</strong> is:</p><h2 style="font-size: 32px; letter-spacing: 8px; text-align: center; padding: 16px; background: #f5f5f5; border-radius: 8px;">{{otpCode}}</h2><p>This code expires in {{expiryMinutes}} minutes.</p>`,
      },
      group: "email_templates",
    },
    {
      key: "email_template_review_request",
      value: {
        subject: "How was your stay? — {{bookingRef}}",
        html: `<h1>We hope you enjoyed your stay!</h1><p>Dear {{guestName}},</p><p>We hope you had a wonderful time at {{flatName}}. We would love to hear your feedback!</p><p><a href="{{reviewUrl}}" style="display: inline-block; padding: 12px 24px; background: #c9a86a; color: white; text-decoration: none; border-radius: 4px;">Leave a Review</a></p>`,
      },
      group: "email_templates",
    },
  ];

  for (const template of emailTemplates) {
    await db
      .collection("settings")
      .updateOne(
        { key: template.key },
        { $set: { ...template, updatedAt: new Date() } },
        { upsert: true },
      );
  }
  console.log(`✅ ${emailTemplates.length} email templates created`);

  // ── 5. Create Default Content ────────────────────────────────
  const content = [
    {
      pageId: "home",
      section: "hero",
      title: "Welcome",
      body: {
        heading: "Experience Luxury Living",
        subheading: "Premium service apartments in the heart of Isolo, Lagos",
        cta: "View Our Flats",
      },
    },
    {
      pageId: "home",
      section: "about",
      title: "About Us",
      body: {
        text: "Your Company offers premium short-term accommodation in Isolo, Lagos. Our fully furnished apartments combine the comfort of home with the luxury of a hotel.",
      },
    },
    {
      pageId: "about",
      section: "main",
      title: "About Your Company",
      body: {
        text: "Located at 11 Akinbaye Street, Via Osolo Palace, Isolo, Lagos State, Your Company provides a home away from home for business travelers, tourists, and families.",
      },
    },
    {
      pageId: "faq",
      section: "main",
      title: "Frequently Asked Questions",
      body: {
        questions: [
          {
            q: "What is check-in/check-out time?",
            a: "Check-in is from 2:00 PM. Check-out is by 12:00 PM.",
          },
          {
            q: "Is parking available?",
            a: "Yes, free parking is available for all guests.",
          },
          {
            q: "Do you provide WiFi?",
            a: "Yes, complimentary high-speed WiFi is available in all apartments.",
          },
          {
            q: "What is your cancellation policy?",
            a: "Free cancellation up to 48 hours before check-in.",
          },
        ],
      },
    },
  ];

  for (const c of content) {
    await db
      .collection("content")
      .updateOne(
        { pageId: c.pageId, section: c.section },
        { $set: { ...c, updatedAt: new Date() } },
        { upsert: true },
      );
  }
  console.log(`✅ ${content.length} content sections created`);

  // ── 6. Create Indexes ────────────────────────────────────────
  await db.collection("admins").createIndex({ email: 1 }, { unique: true });
  await db.collection("flats").createIndex({ slug: 1 }, { unique: true });
  await db
    .collection("bookings")
    .createIndex({ bookingRef: 1 }, { unique: true });
  await db
    .collection("bookings")
    .createIndex({ flatId: 1, checkIn: 1, checkOut: 1 });
  await db.collection("bookings").createIndex({ "guest.email": 1 });
  await db.collection("bookings").createIndex({ bookingStatus: 1, checkIn: 1 });
  await db.collection("bookings").createIndex({ createdAt: -1 });
  await db.collection("inquiries").createIndex({ createdAt: -1 });
  await db
    .collection("testimonials")
    .createIndex({ isApproved: 1, createdAt: -1 });
  await db.collection("gallery").createIndex({ sortOrder: 1 });
  await db
    .collection("activity_logs")
    .createIndex({ createdAt: -1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
  await db.collection("audit_logs").createIndex({ timestamp: -1 });
  await db.collection("promo_codes").createIndex({ code: 1 }, { unique: true });
  await db.collection("settings").createIndex({ key: 1 }, { unique: true });
  await db
    .collection("content")
    .createIndex({ pageId: 1, section: 1 }, { unique: true });
  await db.collection("guests").createIndex({ email: 1 }, { unique: true });
  console.log("✅ Database indexes created");

  await client.close();
  console.log("\n🎉 Seeding complete!");
  console.log("   Admin login: admin@yourcompany.com / Admin@123456");
  console.log("   Website: http://localhost:5173");
  console.log("   Admin:  http://localhost:5173/admin");
}

seed().catch(console.error);
