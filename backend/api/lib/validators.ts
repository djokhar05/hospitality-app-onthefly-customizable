/**
 * Zod validation schemas for all API endpoints.
 */
import { z } from 'zod';

const contactPhone = z.string().trim().min(1).max(40)
  .regex(/^\+?[0-9][0-9\s().-]*$/, 'Enter a valid phone number')
  .refine((value) => {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }, 'Phone numbers must contain 7 to 15 digits');

export const contactListsSchema = z.object({
  contact_phones: z.array(contactPhone).optional(),
  contact_emails: z.array(z.string().trim().email('Enter a valid email address')).optional(),
  contact_whatsapps: z.array(contactPhone).optional(),
});

export function normalizeContactSettings(settings: Record<string, unknown>) {
  const contacts = contactListsSchema.safeParse(settings);
  if (contacts.success === false) return contacts;

  const normalized = { ...settings };
  const keys = [
    ['contact_phones', 'contact_phone'],
    ['contact_emails', 'contact_email'],
    ['contact_whatsapps', 'contact_whatsapp'],
  ] as const;
  for (const [listKey, legacyKey] of keys) {
    const list = contacts.data[listKey];
    if (list !== undefined) {
      normalized[listKey] = list;
      normalized[legacyKey] = list[0] || '';
    }
  }
  return { success: true as const, data: normalized };
}

// ── Auth ───────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// ── Admin ──────────────────────────────────────────────────────

const optionalText = (maxLength = 255) =>
  z.preprocess((value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    }
    return value;
  }, z.string().max(maxLength).optional());

const optionalPhone = () =>
  z.preprocess((value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    }
    return value;
  }, z.string().min(7, 'Phone number is required').max(20).optional());

export const createAdminSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1, 'Name is required'),
  role: z.enum(['super_admin', 'admin', 'manager', 'content_editor', 'housekeeper', 'viewer']),
  gender: z.enum(['male', 'female', 'non_binary', 'prefer_not_to_say']).optional(),
  phone: optionalPhone(),
  designation: optionalText(100),
  department: optionalText(100),
  address: optionalText(255),
  emergencyContactName: optionalText(100),
  emergencyContactPhone: optionalText(20),
  bio: optionalText(500),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

export const updateAdminSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  name: z.string().min(1).optional(),
  role: z.enum(['super_admin', 'admin', 'manager', 'content_editor', 'housekeeper', 'viewer']).optional(),
  gender: z.enum(['male', 'female', 'non_binary', 'prefer_not_to_say']).optional(),
  phone: optionalPhone(),
  designation: optionalText(100),
  department: optionalText(100),
  address: optionalText(255),
  emergencyContactName: optionalText(100),
  emergencyContactPhone: optionalText(20),
  bio: optionalText(500),
  status: z.enum(['active', 'inactive']).optional(),
});

// ── Flats ──────────────────────────────────────────────────────

const roomGalleryCategorySchema = z.object({
  images: z.array(z.string()).default([]),
});

const roomGallerySchema = z.object({
  livingArea: roomGalleryCategorySchema.optional(),
  dining: roomGalleryCategorySchema.optional(),
  bedrooms: z.record(roomGalleryCategorySchema).optional(),
  bathrooms: z.record(roomGalleryCategorySchema).optional(),
  exterior: roomGalleryCategorySchema.optional(),
  kitchen: roomGalleryCategorySchema.optional(),
  laundry: roomGalleryCategorySchema.optional(),
}).optional();

export const createFlatSchema = z.object({
  name: z.string().min(1, 'Flat name is required'),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().min(1, 'Description is required'),
  shortDescription: z.string().optional(),
  pricePerNight: z.number().positive('Price must be positive'),
  capacity: z.number().int().positive('Capacity must be positive'),
  size: z.string().optional(),
  beds: z.number().int().positive().optional(),
  bathrooms: z.number().int().positive().optional(),
  amenities: z.array(z.string()).default([]),
  featuredImages: z.array(z.string()).default([]),
  gallery: z.array(z.string()).default([]),
  roomGallery: roomGallerySchema,
  floorPlan: z.string().optional(),
  status: z.enum(['active', 'inactive', 'maintenance', 'decommissioned']).default('active'),
  checkInTime: z.string().default('14:00'),
  checkOutTime: z.string().default('12:00'),
  doorCode: z.string().optional(),
  wifiSSID: z.string().optional(),
  wifiPassword: z.string().optional(),
  parkingInfo: z.string().optional(),
  seo: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
  }).optional(),
});

export const updateFlatSchema = createFlatSchema.partial();

// ── Bookings ───────────────────────────────────────────────────

export const createBookingSchema = z.object({
  flatId: z.string().min(1, 'Flat ID is required'),
  guest: z.object({
    name: z.string().min(1, 'Guest name is required'),
    email: z.string().email().optional().nullable(),
    phone: z.string().optional().nullable(),
  }).refine(data => data.email || data.phone, {
    message: 'At least one of email or phone is required',
  }),
  checkIn: z.string().min(1, 'Check-in date is required'),
  checkOut: z.string().min(1, 'Check-out date is required'),
  specialRequests: z.string().optional(),
  promoCode: z.string().optional(),
  source: z.enum(['web', 'admin', 'google', 'direct', 'referral', 'social']).default('web'),
  // Admin-only fields (for walk-in bookings)
  paymentMethod: z.enum(['cash', 'bank_transfer']).optional(),
  paymentStatus: z.enum(['pending', 'paid', 'confirmed']).optional(),
  bookingStatus: z.enum(['pending', 'confirmed']).optional(),
  adminNotes: z.string().optional(),
});

export const updateBookingStatusSchema = z.object({
  bookingStatus: z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'checkin', 'checkout']).optional(),
  paymentStatus: z.enum(['pending', 'paid', 'confirmed', 'refunded']).optional(),
  adminNotes: z.string().optional(),
});

// ── Tracking ───────────────────────────────────────────────────

export const requestOtpSchema = z.object({
  bookingRef: z.string().min(1, 'Booking reference is required'),
  action: z.string().min(1).optional(),
  deviceId: z.string().min(1).optional(),
});

export const verifyOtpSchema = z.object({
  bookingRef: z.string().min(1, 'Booking reference is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  action: z.string().min(1).optional(),
  deviceId: z.string().min(1).optional(),
});

// ── Extensions ─────────────────────────────────────────────────

export const createExtensionSchema = z.object({
  bookingRef: z.string().min(1, 'Booking reference is required'),
  newCheckOut: z.string().min(1, 'New check-out date is required'),
  otp: z.string().length(6, 'OTP must be 6 digits').optional(),
  deviceId: z.string().min(1).optional(),
});

// ── Guests ─────────────────────────────────────────────────────

export const registerGuestSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const loginGuestSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// ── Gallery ────────────────────────────────────────────────────

export const createGallerySchema = z.object({
  title: z.string().optional(),
  alt: z.string().optional(),
  category: z.string().optional(),
  imageUrl: z.string().url('Invalid image URL'),
  thumbnailUrl: z.string().url().optional(),
});

// ── Testimonials ───────────────────────────────────────────────

export const createTestimonialSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email().optional().nullable(),
  location: z.string().optional().nullable(),
  text: z.string().min(1, 'Testimonial text is required'),
  rating: z.number().int().min(1).max(5).optional(),
  flatId: z.string().optional(),
});

export const moderateTestimonialSchema = z.object({
  isApproved: z.boolean(),
});

// ── Inquiries ──────────────────────────────────────────────────

export const createInquirySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  type: z.enum(['general', 'complaint', 'opinion', 'booking_issue']).default('general'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().min(1, 'Message is required'),
  flatId: z.string().optional(),
});

// ── Content ────────────────────────────────────────────────────

export const updateContentSchema = z.object({
  title: z.string().optional(),
  body: z.any(), // JSON blocks
});

// ── Settings ───────────────────────────────────────────────────

export const updateSettingsSchema = z.object({
  value: z.any(),
});

// ── Promo Codes ────────────────────────────────────────────────

export const createPromoSchema = z.object({
  code: z.string().min(1).max(20).transform(v => v.toUpperCase()),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive(),
  minNights: z.number().int().positive().default(1),
  maxUsage: z.number().int().positive().default(100),
  validFrom: z.string().min(1),
  validUntil: z.string().min(1),
});

export const validatePromoSchema = z.object({
  code: z.string().min(1),
  flatId: z.string().optional(),
  nights: z.number().int().positive().optional(),
});

// ── Housekeeping ───────────────────────────────────────────────

export const updateHousekeepingSchema = z.object({
  bookingId: z.string().min(1),
  cleaningStatus: z.enum(['pending', 'in_progress', 'ready']),
  notes: z.string().optional(),
});