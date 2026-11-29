/**
 * Standalone seed script — creates admin account and sample data.
 * Usage: node seed.js
 * Requires: MONGODB_URI environment variable
 */
const { MongoClient } = require("mongodb");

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

  // ── 2. Create Sample Flats ───────────────────────────────────
  const flats = [
    {
      name: "Executive 1-Bedroom Apartment",
      slug: "executive-1-bedroom",
      description:
        "A luxurious one-bedroom apartment with modern furnishings, fully equipped kitchen, and a stunning city view.",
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
        "A cozy and stylish studio apartment ideal for solo travelers.",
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
        "Our flagship suite with two spacious bedrooms, a large living room, dining area, and a fully equipped modern kitchen.",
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
