/**
 * Seed script — Initializes the database with default data.
 * Run: npx ts-node scripts/seed.ts
 *
 * Prerequisites:
 * - MONGODB_URI environment variable set
 * - MongoDB Atlas cluster running
 */
import { MongoClient, ObjectId, Int32 } from "mongodb";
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
      _id: new ObjectId("6b095ffc55c3cdd527b8702f"),
      name: "Executive Mini Suite",
      slug: "mini-suite",
      description: "A luxurious one-bedroom apartment with modern furnishings, fully equipped kitchen, and a stunning city view.",
      shortDescription: "Modern mini suite with city view",
      pricePerNight: new Int32(50000),
      capacity: new Int32(2),
      size: "45 m²",
      beds: new Int32(1),
      bathrooms: new Int32(1),
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Kitchen", "Washer", "Safe", "Work Desk"],
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975666/bqiuwsutckyyezuctim9.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/gcsmo88gixsoabyjb8ye.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/n1cpwhps6cnueiedm0qj.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/cbnyrq1iptvf0nofdtin.jpg",
      ],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#4829",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #7",
      roomGallery: {
        livingArea: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975682/nhhakvrdwnr1czy5wopw.jpg"] },
        dining: { images: [] },
        bedrooms: { "Bedroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975696/xtjvwiowcrmukebgpwrl.jpg"] }, "Bedroom 2": { images: [] } },
        bathrooms: { "Bathroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975702/niws6mpte4cbq7cfopjh.jpg"] } },
      },
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      updatedAt: new Date("2026-11-29T18:08:30.608Z"),
    },
    {
      _id: new ObjectId("6b095ffc55c3cdd527b87030"),
      name: "Deluxe Standard",
      slug: "deluxe-standard",
      description: "A cozy and stylish studio apartment ideal for solo travelers.",
      shortDescription: "Cozy deluxe standard",
      pricePerNight: new Int32(70000),
      capacity: new Int32(1),
      size: "30 m²",
      beds: new Int32(1),
      bathrooms: new Int32(1),
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Kitchenette", "Safe"],
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975825/eo3p9gdwuvjdjnoqkyyb.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975832/gqi4dqmfffrebq5zftcp.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975844/fxkpmsdkxl8qapwj8rjm.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975844/eqj2xwawdfvkd4duqu9g.jpg",
      ],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#3715",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #12",
      roomGallery: {
        livingArea: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975851/loivz4eyly3fc5nqmsll.jpg"] },
        bedrooms: { "Bedroom 1": { images: [
          "https://res.cloudinary.com/r9v71tir/image/upload/v1795975862/fli4qyo4juzqoh0ousyj.jpg",
          "https://res.cloudinary.com/r9v71tir/image/upload/v1795975862/wirtjixfng0vhsazyi6u.jpg",
        ] } },
        bathrooms: { "Bathroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975867/hsutvo1infmxakss1swu.jpg"] } },
      },
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      updatedAt: new Date("2026-11-29T18:11:10.537Z"),
    },
    {
      _id: new ObjectId("6b095ffc55c3cdd527b87031"),
      name: "Premium 2-Bedroom Suite",
      slug: "premium-2-bedroom",
      description: "Our flagship suite with two spacious bedrooms, a large living room, dining area, and a fully equipped modern kitchen.",
      shortDescription: "Spacious 2-bedroom for families",
      pricePerNight: new Int32(120000),
      capacity: new Int32(4),
      size: "75 m²",
      beds: new Int32(2),
      bathrooms: new Int32(2),
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Full Kitchen", "Washer/Dryer", "Balcony", "Safe", "Work Desk", "Dining Area"],
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975248/ym23tiwweyzjjtytco1v.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975303/u8nbkladzk4pq7sroujk.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975304/zlqpdmohtw5akifakau6.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975304/f74ftj3106aslcjxbchp.jpg",
      ],
      gallery: [],
      status: "active",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      doorCode: "#6291",
      wifiSSID: "Guest_WiFi",
      wifiPassword: "guest@stay",
      parkingInfo: "Free parking spot #3",
      roomGallery: {
        livingArea: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975309/ainu4qltpfemhfxudn7h.jpg"] },
        dining: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975321/m3zpfkzwfaoonhplikkf.jpg"] },
        bedrooms: {
          "Bedroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975344/uqhs7woz27rfosiluxqe.jpg"] },
          "Bedroom 2": { images: [] },
        },
        bathrooms: {
          "Bathroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975364/sedmcs79uwov3g4bnbkj.jpg"] },
          "Bathroom 2": { images: [] },
        },
        kitchen: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975374/hlsnswldyn2o8mbfprf7.jpg"] },
      },
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      updatedAt: new Date("2026-11-29T18:02:57.633Z"),
    },
  ];

  for (const flat of flats) {
    await db
      .collection("flats")
      .updateOne({ slug: flat.slug }, { $setOnInsert: flat }, { upsert: true });
  }

  const bookings = [
    {
      bookingRef: "MCF-20261127-JSFZ",
      guest: { name: "Davies Jeffrey", email: "dedon4christ5@gmail.com", phone: "+2348083559178" },
      flatId: "6b095ffc55c3cdd527b8702f",
      flatName: "Executive 1-Bedroom Apartment",
      checkIn: new Date("2026-11-30T00:00:00.000Z"),
      checkOut: new Date("2026-12-04T00:00:00.000Z"),
      nights: new Int32(4),
      basePrice: new Int32(45000),
      totalPrice: new Int32(180000),
      discount: new Int32(0),
      promoCode: null,
      paymentMethod: "bank_transfer",
      paymentStatus: "paid",
      bookingStatus: "pending",
      source: "web",
      specialRequests: "",
      adminNotes: "",
      extensionRequests: [],
      actionHistory: [],
      createdAt: new Date("2026-11-27T12:48:26.577Z"),
      updatedAt: new Date("2026-11-27T12:48:28.429Z"),
      trackingOTPHash: "$2a$10$tbCeKHjwU5/ZUezaLBE2Nu8b5xwMMR8.0KEWPHALtnOuyEhfl/cyu",
      paymentMarkedAt: "2026-11-27T12:48:28.429Z",
      paymentProofUploadedAt: "2026-11-27T12:48:28.429Z",
      paymentProofUrl: "http://localhost:3000/uploads/proofs/proof_MCF-20261127-JSFZ_9cb61d68.jpg",
    },
  ];

  const testimonials = [
    { _id: new ObjectId("6b0c36a6e7778588a23d1865"), name: "Gloria Eben", email: "gloria@gmail.com", location: "Lagos", text: "It was amazing staying here, I just couldn't bring myself to leave. lol", rating: new Int32(5), isApproved: true, createdAt: new Date("2026-11-29T14:28:54.689Z") },
    { _id: new ObjectId("6b0c36f0e7778588a23d1868"), name: "Marvelous Kris", email: "marvel@kris.com", location: "Portharcourt", text: "Booking all the way from PH, arriving and not having to lay 1 complaints is savage. \n\nBelive me, I'm not using anyother place except here for like ever!!!", rating: new Int32(5), isApproved: true, createdAt: new Date("2026-11-29T14:30:08.783Z") },
    { _id: new ObjectId("6b0c3730e7778588a23d186a"), name: "Chibuzor Adon", email: "chichi@yahoo.com", location: "Abuja", text: "I can't stress it enough, you guys are just absolutely wonderful.", rating: new Int32(2), isApproved: true, createdAt: new Date("2026-11-29T14:31:12.067Z") },
  ];

  await db.collection("flats").deleteMany({});
  await db.collection("flats").insertMany(flats);
  await db.collection("bookings").deleteMany({});
  await db.collection("bookings").insertMany(bookings);
  await db.collection("testimonials").deleteMany({});
  await db.collection("testimonials").insertMany(testimonials);
  console.log(`✅ Replaced ${flats.length} flats, ${bookings.length} booking, and ${testimonials.length} testimonials`);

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
