/**
 * Standalone seed script — creates admin account and sample data.
 * Usage: node seed.js
 * Requires: MONGODB_URI environment variable
 */
const { MongoClient, ObjectId, Int32 } = require("mongodb");

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("MONGODB_URI environment variable is required");
  process.exit(1);
}

async function seed() {
  console.log("🌱 Seeding database...");
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  // Use DB_NAME env var, or extract from URI path, or default to 'hospitality'
  const dbName =
    process.env.DB_NAME ||
    (() => {
      try {
        const uri = new URL(
          MONGODB_URI.replace("mongodb+srv://", "http://").replace(
            "mongodb://",
            "http://",
          ),
        );
        return uri.pathname.replace("/", "") || "hospitality";
      } catch {
        return "hospitality";
      }
    })();
  const db = client.db(dbName);

  // ── 1. Create Super Admin ────────────────────────────────────
  // bcrypt hash of 'Admin@123456' with 12 rounds
  const bcrypt = require("bcryptjs");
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
  if (adminResult.upsertedCount > 0) {
    console.log(
      "✅ Super Admin created: admin@yourcompany.com / Admin@123456",
    );
  } else {
    console.log("✅ Super Admin already exists");
  }

  // ── 2. Replace seeded flats, bookings, and testimonials ──────
  const flats = [
    {
      _id: new ObjectId("6b095ffc55c3cdd527b8702f"),
      slug: "mini-suite",
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Kitchen", "Washer", "Safe", "Work Desk"],
      bathrooms: new Int32(1),
      beds: new Int32(1),
      capacity: new Int32(2),
      checkInTime: "14:00",
      checkOutTime: "12:00",
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      description: "A luxurious one-bedroom apartment with modern furnishings, fully equipped kitchen, and a stunning city view.",
      doorCode: "#4829",
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975666/bqiuwsutckyyezuctim9.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/gcsmo88gixsoabyjb8ye.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/n1cpwhps6cnueiedm0qj.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975667/cbnyrq1iptvf0nofdtin.jpg",
      ],
      gallery: [],
      name: "Executive Mini Suite",
      parkingInfo: "Free parking spot #7",
      pricePerNight: new Int32(50000),
      shortDescription: "Modern mini suite with city view",
      size: "45 m²",
      status: "active",
      updatedAt: new Date("2026-11-29T18:08:30.608Z"),
      wifiPassword: "guest@stay",
      wifiSSID: "Guest_WiFi",
      roomGallery: {
        livingArea: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975682/nhhakvrdwnr1czy5wopw.jpg"] },
        dining: { images: [] },
        bedrooms: { "Bedroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975696/xtjvwiowcrmukebgpwrl.jpg"] }, "Bedroom 2": { images: [] } },
        bathrooms: { "Bathroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975702/niws6mpte4cbq7cfopjh.jpg"] } },
      },
    },
    {
      _id: new ObjectId("6b095ffc55c3cdd527b87030"),
      slug: "deluxe-standard",
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Kitchenette", "Safe"],
      bathrooms: new Int32(1),
      beds: new Int32(1),
      capacity: new Int32(1),
      checkInTime: "14:00",
      checkOutTime: "12:00",
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      description: "A cozy and stylish studio apartment ideal for solo travelers.",
      doorCode: "#3715",
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975825/eo3p9gdwuvjdjnoqkyyb.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975832/gqi4dqmfffrebq5zftcp.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975844/fxkpmsdkxl8qapwj8rjm.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975844/eqj2xwawdfvkd4duqu9g.jpg",
      ],
      gallery: [],
      name: "Deluxe Standard",
      parkingInfo: "Free parking spot #12",
      pricePerNight: new Int32(70000),
      shortDescription: "Cozy deluxe standard",
      size: "30 m²",
      status: "active",
      updatedAt: new Date("2026-11-29T18:11:10.537Z"),
      wifiPassword: "guest@stay",
      wifiSSID: "Guest_WiFi",
      roomGallery: {
        livingArea: { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975851/loivz4eyly3fc5nqmsll.jpg"] },
        bedrooms: { "Bedroom 1": { images: [
          "https://res.cloudinary.com/r9v71tir/image/upload/v1795975862/fli4qyo4juzqoh0ousyj.jpg",
          "https://res.cloudinary.com/r9v71tir/image/upload/v1795975862/wirtjixfng0vhsazyi6u.jpg",
        ] } },
        bathrooms: { "Bathroom 1": { images: ["https://res.cloudinary.com/r9v71tir/image/upload/v1795975867/hsutvo1infmxakss1swu.jpg"] } },
      },
    },
    {
      _id: new ObjectId("6b095ffc55c3cdd527b87031"),
      slug: "premium-2-bedroom",
      amenities: ["WiFi", "Air Conditioning", "Smart TV", "Full Kitchen", "Washer/Dryer", "Balcony", "Safe", "Work Desk", "Dining Area"],
      bathrooms: new Int32(2),
      beds: new Int32(2),
      capacity: new Int32(4),
      checkInTime: "14:00",
      checkOutTime: "12:00",
      createdAt: new Date("2026-11-27T10:48:28.044Z"),
      description: "Our flagship suite with two spacious bedrooms, a large living room, dining area, and a fully equipped modern kitchen.",
      doorCode: "#6291",
      featuredImages: [
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975248/ym23tiwweyzjjtytco1v.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975303/u8nbkladzk4pq7sroujk.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975304/zlqpdmohtw5akifakau6.jpg",
        "https://res.cloudinary.com/r9v71tir/image/upload/v1795975304/f74ftj3106aslcjxbchp.jpg",
      ],
      gallery: [],
      name: "Premium 2-Bedroom Suite",
      parkingInfo: "Free parking spot #3",
      pricePerNight: new Int32(120000),
      shortDescription: "Spacious 2-bedroom for families",
      size: "75 m²",
      status: "active",
      updatedAt: new Date("2026-11-29T18:02:57.633Z"),
      wifiPassword: "guest@stay",
      wifiSSID: "Guest_WiFi",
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
    },
  ];

  const bookings = [{
    _id: new ObjectId(),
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
  }];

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
      value: "Luxury service apartments in Isolo, Lagos.",
      group: "general",
    },
    {
      key: "contact_address",
      value: "11 Akinbaye Street, Via Osolo Palace, Isolo, Lagos State",
      group: "contact",
    },
    { key: "contact_phone", value: "+234 806 092 5332", group: "contact" },
    { key: "contact_whatsapp", value: "+234 806 092 5332", group: "contact" },
    {
      key: "contact_email",
      value: "admin@yourcompany.com",
      group: "contact",
    },
    { key: "social_twitter", value: "@yourcompany", group: "social" },
    {
      key: "social_facebook",
      value: "facebook.com/yourcompany",
      group: "social",
    },
    { key: "social_instagram", value: "@yourcompany_apartments", group: "social" },
    {
      key: "bank_details",
      value: {
        bankName: "GTBank",
        accountName: "Your Company",
        accountNumber: "0123456789",
      },
      group: "payment",
    },
    { key: "checkin_automation_hours", value: 24, group: "automation" },
    { key: "review_request_hours", value: 24, group: "automation" },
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

  // ── 4. Create Indexes ────────────────────────────────────────
  await db.collection("admins").createIndex({ email: 1 }, { unique: true });
  await db.collection("flats").createIndex({ slug: 1 }, { unique: true });
  console.log("✅ Database indexes created");

  await client.close();
  console.log("\n🎉 Seeding complete!");
  console.log("   Admin login: admin@yourcompany.com / Admin@123456");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
