/**
 * GET /branding — Get all branding settings. Public (no auth required).
 * Used by the public website to dynamically load brand configuration.
 */
import { getDb } from '../../../lib/db';
import { success, serverError } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const db = await getDb();
    const settings = await db.collection('settings').find({}).toArray();

    const branding: Record<string, any> = {
      site_name: 'Your Company',
      site_description: 'Premium hospitality services',
      site_logo: '/images/logo-lg.png',
      site_logo_light: '/images/logo-light.png',
      site_favicon: '/images/favicon.png',
      loader_image: '/images/loader.gif',
      hero_title: 'Welcome',
      hero_subtitle: 'Experience comfort and luxury',
      hero_image: '/images/hero-bg.jpg',
      about_image: '/images/about.jpg',
      contact_address: '',
      contact_city: '',
      contact_state: '',
      contact_country: '',
      contact_phone: '',
      contact_email: '',
      contact_whatsapp: '',
      social_facebook: 'https://facebook.com/yourcompany',
      social_instagram: 'https://instagram.com/yourcompany',
      footer_copyright: 'Copyright &copy; 2025 Your Company. All Rights Reserved.',
      primary_color: '#c9a86a',
      secondary_color: '#1a1208',
      admin_primary_color: '#c9a86a',
      admin_primary_dark_color: '#a8874a',
      admin_sidebar_color: '#1a1f36',
    };

    settings.forEach((s: any) => {
      if (s.key && s.value !== undefined) {
        branding[s.key] = s.value;
      }
    });

    return success({ branding });
  } catch (err: any) {
    console.error('Branding get error:', err);
    return serverError(err.message);
  }
};