import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../lib/auth';
import api from '../lib/api';
import { showAlertModal } from '../components/AlertModal';
import { applyAdminTheme } from '../lib/theme';

const ALLOWED_LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_LOGO_SIZE = 5 * 1024 * 1024;
const PAGE_HERO_IMAGES = [
  { key: 'about_hero_image', label: 'About Us Page' },
  { key: 'flats_hero_image', label: 'Apartments Page' },
  { key: 'flat_details_hero_image', label: 'Apartment Details Page' },
  { key: 'gallery_hero_image', label: 'Gallery Page' },
  { key: 'facilities_hero_image', label: 'Facilities Page' },
  { key: 'services_hero_image', label: 'Services Page' },
  { key: 'testimonials_hero_image', label: 'Testimonials Page' },
  { key: 'faqs_hero_image', label: 'FAQs Page' },
  { key: 'contact_hero_image', label: 'Contact Page' },
  { key: 'booking_hero_image', label: 'Booking Page' },
  { key: 'tracking_hero_image', label: 'Booking Tracking Page' },
];

type BankDetails = {
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  updatedBy?: { name?: string; email?: string };
};

type SettingsValue = string | string[] | BankDetails | undefined;

type SiteSettings = {
  site_name?: string;
  site_description?: string;
  site_logo?: string;
  site_logo_light?: string;
  site_favicon?: string;
  hero_image?: string;
  about_image?: string;
  loader_image?: string;
  primary_color?: string;
  secondary_color?: string;
  admin_primary_color?: string;
  admin_primary_dark_color?: string;
  admin_sidebar_color?: string;
  footer_copyright?: string;
  contact_address?: string;
  contact_city?: string;
  contact_state?: string;
  contact_country?: string;
  contact_phone?: string;
  contact_email?: string;
  contact_whatsapp?: string;
  contact_phones?: string[];
  contact_emails?: string[];
  contact_whatsapps?: string[];
  social_instagram?: string;
  social_facebook?: string;
  bank_details?: BankDetails;
  [key: string]: SettingsValue;
};

export default function SettingsPage() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);

  useEffect(() => {
    api.get('/settings')
      .then(({ data }) => {
        const saved = (data?.data?.settings || {}) as SiteSettings;
        setSettings({
          ...saved,
          contact_phones: saved.contact_phones ?? (saved.contact_phone ? [saved.contact_phone] : []),
          contact_emails: saved.contact_emails ?? (saved.contact_email ? [saved.contact_email] : []),
          contact_whatsapps: saved.contact_whatsapps ?? (saved.contact_whatsapp ? [saved.contact_whatsapp] : []),
        });
      })
      .catch(() => {
        setLoadError(true);
        showAlertModal('Failed to load settings', 'error');
      })
      .finally(() => setLoading(false));
  }, []);

  const update = (key: string, value: SettingsValue) => setSettings((s) => ({ ...s, [key]: value }));

  const uploadImage = async (
    key: string,
    file?: File,
  ) => {
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      showAlertModal('Invalid image type. Allowed: JPEG, PNG, WebP, GIF, AVIF', 'error');
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      showAlertModal('Image is too large. The maximum size is 5MB.', 'error');
      return;
    }

    setUploadingImage(key);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'hospitality_dev');
      const cloudRes = await fetch(
        `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'r9v71tir'}/image/upload`,
        { method: 'POST', body: formData },
      );
      const cloudData = await cloudRes.json();
      if (!cloudRes.ok) throw new Error(cloudData.error?.message || 'Cloudinary upload failed');
      const publicUrl = cloudData.secure_url;
      update(key, publicUrl);
      showAlertModal('Image uploaded. Save settings to publish it.', 'success');
    } catch (err: unknown) {
      const apiMessage = axios.isAxiosError(err) ? err.response?.data?.error?.message : undefined;
      const message = apiMessage || (err instanceof Error ? err.message : 'Failed to upload image');
      showAlertModal(message, 'error');
    } finally {
      setUploadingImage(null);
    }
  };

  const save = async () => {
    if ([settings.contact_phones, settings.contact_emails, settings.contact_whatsapps]
      .some((list) => list?.some((value) => !value.trim()))) {
      showAlertModal('Fill in or remove empty contact fields before saving.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.put('/settings', { settings });
      applyAdminTheme(settings);
      showAlertModal('Settings saved!', 'success');
    } catch (err: unknown) {
      const message = axios.isAxiosError(err) ? err.response?.data?.error?.message : undefined;
      showAlertModal(message === 'Invalid contact information'
        ? 'Enter valid email addresses and phone numbers containing 7 to 15 digits.'
        : message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading-screen">Loading settings...</div>;
  if (loadError) return <div className="page"><div className="alert alert-warning">Failed to load settings. Please refresh and try again.</div></div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Settings</h1>
        <button className="btn btn-primary" onClick={save} disabled={saving || uploadingImage !== null || !isSuperAdmin}>
          {saving ? 'Saving...' : isSuperAdmin ? 'Save Settings' : 'Read only'}
        </button>
      </div>

      {!isSuperAdmin && (
        <div className="alert alert-warning" style={{ marginBottom: 20 }}>
          Only a super admin can change settings.
        </div>
      )}

      <div className="form-card">
        <h3>Site Information</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Site Name</label>
            <input value={settings.site_name || ''} onChange={(e) => update('site_name', e.target.value)} disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>Site Description</label>
            <input value={settings.site_description || ''} onChange={(e) => update('site_description', e.target.value)} disabled={!isSuperAdmin} />
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3>Branding</h3>
        <p style={{ marginBottom: 16, color: '#6b7280', fontSize: 13 }}>
          Upload your branding images below, then save settings to publish them on the public website.
        </p>
        <div className="form-grid">
          <div className="form-group">
            <label>Logo (light background)</label>
            {settings.site_logo && (
              <img src={settings.site_logo} alt="Current light-background logo" style={{ display: 'block', maxWidth: 180, maxHeight: 70, objectFit: 'contain', margin: '0 0 10px' }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('site_logo', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'site_logo' && <small>Uploading logo...</small>}
          </div>
          <div className="form-group">
            <label>Logo (dark background)</label>
            {settings.site_logo_light && (
              <img src={settings.site_logo_light} alt="Current dark-background logo" style={{ display: 'block', maxWidth: 180, maxHeight: 70, objectFit: 'contain', margin: '0 0 10px', background: '#1f2937', padding: 6 }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('site_logo_light', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'site_logo_light' && <small>Uploading logo...</small>}
          </div>
          <div className="form-group">
            <label>Favicon</label>
            {settings.site_favicon && (
              <img src={settings.site_favicon} alt="Current favicon" style={{ display: 'block', width: 48, height: 48, objectFit: 'contain', margin: '0 0 10px' }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('site_favicon', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'site_favicon' && <small>Uploading favicon...</small>}
          </div>
          <div className="form-group">
            <label>Client Page Loader</label>
            {settings.loader_image && (
              <img src={settings.loader_image} alt="Current page loader" style={{ display: 'block', maxWidth: 140, maxHeight: 100, objectFit: 'contain', margin: '0 0 10px' }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('loader_image', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'loader_image' && <small>Uploading loader...</small>}
            <small>GIF, PNG, JPEG, WebP, or AVIF. Animated GIFs are supported.</small>
          </div>
          <div className="form-group">
            <label>Homepage Hero Background</label>
            {settings.hero_image && (
              <img src={settings.hero_image} alt="Current hero background" style={{ display: 'block', width: '100%', maxWidth: 280, maxHeight: 110, objectFit: 'cover', margin: '0 0 10px' }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('hero_image', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'hero_image' && <small>Uploading hero image...</small>}
          </div>
          <div className="form-group">
            <label>About Us Image</label>
            {settings.about_image && (
              <img src={settings.about_image} alt="Current About Us" style={{ display: 'block', width: '100%', maxWidth: 280, maxHeight: 180, objectFit: 'cover', margin: '0 0 10px' }} />
            )}
            <input
              type="file"
              accept={ALLOWED_LOGO_TYPES.join(',')}
              onChange={(e) => {
                void uploadImage('about_image', e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={!isSuperAdmin || uploadingImage !== null}
            />
            {uploadingImage === 'about_image' && <small>Uploading About Us image...</small>}
          </div>
          <div className="form-group">
            <label>Primary Color (hex)</label>
            <input value={settings.primary_color || ''} onChange={(e) => update('primary_color', e.target.value)} placeholder="#c9a86a" disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>Secondary Color (hex)</label>
            <input value={settings.secondary_color || ''} onChange={(e) => update('secondary_color', e.target.value)} placeholder="#1a1208" disabled={!isSuperAdmin} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Footer Copyright Text</label>
            <input value={settings.footer_copyright || ''} onChange={(e) => update('footer_copyright', e.target.value)} placeholder="Copyright &copy; 2025 Your Company. All Rights Reserved." disabled={!isSuperAdmin} />
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3>Admin Appearance</h3>
        <p style={{ marginBottom: 16, color: '#6b7280', fontSize: 13 }}>
          These colors apply to the admin panel only.
        </p>
        <div className="form-grid">
          <div className="form-group">
            <label>Accent Color</label>
            <input type="color" value={settings.admin_primary_color || '#c9a86a'} onChange={(e) => update('admin_primary_color', e.target.value)} disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>Accent Hover Color</label>
            <input type="color" value={settings.admin_primary_dark_color || '#a8874a'} onChange={(e) => update('admin_primary_dark_color', e.target.value)} disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>Sidebar and Login Background</label>
            <input type="color" value={settings.admin_sidebar_color || '#1a1f36'} onChange={(e) => update('admin_sidebar_color', e.target.value)} disabled={!isSuperAdmin} />
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3>Page Hero Images</h3>
        <p style={{ marginBottom: 16, color: '#6b7280', fontSize: 13 }}>
          Each uploaded image is used only as the lead hero on its matching page.
        </p>
        <div className="form-grid">
          {PAGE_HERO_IMAGES.map((hero) => {
            const imageUrl = settings[hero.key];
            return (
              <div className="form-group" key={hero.key}>
                <label>{hero.label}</label>
                {typeof imageUrl === 'string' && imageUrl && (
                  <img src={imageUrl} alt={`${hero.label} hero preview`} style={{ display: 'block', width: '100%', maxWidth: 280, maxHeight: 110, objectFit: 'cover', margin: '0 0 10px' }} />
                )}
                <input
                  type="file"
                  accept={ALLOWED_LOGO_TYPES.join(',')}
                  onChange={(e) => {
                    void uploadImage(hero.key, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  disabled={!isSuperAdmin || uploadingImage !== null}
                />
                {uploadingImage === hero.key && <small>Uploading hero image...</small>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="form-card">
        <h3>Contact Information</h3>
        <div className="form-grid">
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Street Address</label>
            <input value={settings.contact_address || ''} onChange={(e) => update('contact_address', e.target.value)} placeholder="e.g. 12 Alhaji Masha Road" disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>City</label>
            <input value={settings.contact_city || ''} onChange={(e) => update('contact_city', e.target.value)} placeholder="e.g. Isolo" disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>State</label>
            <input value={settings.contact_state || ''} onChange={(e) => update('contact_state', e.target.value)} placeholder="e.g. Lagos" disabled={!isSuperAdmin} />
          </div>
          <div className="form-group">
            <label>Country</label>
            <input value={settings.contact_country || ''} onChange={(e) => update('contact_country', e.target.value)} placeholder="e.g. Nigeria" disabled={!isSuperAdmin} />
          </div>
        </div>
        <p style={{ margin: '16px 0', color: '#6b7280', fontSize: 13 }}>
          Contacts appear on the website. The first number is used for the floating WhatsApp button.
          Include the country code in WhatsApp numbers.
        </p>
        <div className="form-grid">
          {([
            { key: 'contact_phones', label: 'Phone', type: 'tel' },
            { key: 'contact_emails', label: 'Email', type: 'email' },
            { key: 'contact_whatsapps', label: 'WhatsApp', type: 'tel' },
          ] as const).map(({ key, label, type }) => {
            const values = settings[key] || [];
            return (
              <div className="form-group" key={key}>
                <label>{label} contacts</label>
                {values.map((value, index) => (
                  <div key={index} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <input
                      type={type}
                      aria-label={`${label} ${index + 1}`}
                      value={value}
                      onChange={(e) => update(key, values.map((item, i) => i === index ? e.target.value : item))}
                      disabled={!isSuperAdmin}
                    />
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      aria-label={`Remove ${label} ${index + 1}`}
                      onClick={() => update(key, values.filter((_, i) => i !== index))}
                      disabled={!isSuperAdmin}
                    >Remove</button>
                  </div>
                ))}
                <button type="button" className="btn btn-small" onClick={() => update(key, [...values, ''])} disabled={!isSuperAdmin}>
                  + Add {label}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="form-card">
        <h3>Bank Details</h3>
        {settings.bank_details?.updatedBy && (
          <p style={{ marginBottom: 16, color: '#6b7280' }}>
            Last updated by: <strong>{settings.bank_details.updatedBy.name || settings.bank_details.updatedBy.email || 'Unknown admin'}</strong>
          </p>
        )}
        <div className="form-grid">
          <div className="form-group">
            <label>Bank Name</label>
            <input
              value={settings.bank_details?.bankName || ''}
              onChange={(e) => update('bank_details', { ...settings.bank_details, bankName: e.target.value })}
              disabled={!isSuperAdmin}
            />
          </div>
          <div className="form-group">
            <label>Account Name</label>
            <input
              value={settings.bank_details?.accountName || ''}
              onChange={(e) => update('bank_details', { ...settings.bank_details, accountName: e.target.value })}
              disabled={!isSuperAdmin}
            />
          </div>
          <div className="form-group">
            <label>Account Number</label>
            <input
              value={settings.bank_details?.accountNumber || ''}
              onChange={(e) => update('bank_details', { ...settings.bank_details, accountNumber: e.target.value })}
              disabled={!isSuperAdmin}
            />
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3>Social Media Links</h3>
        <p style={{ marginBottom: 16, color: '#6b7280', fontSize: 13 }}>
          These links appear in the website footer. When updated here, the public site will pick them up automatically.
        </p>
        <div className="form-grid">
          <div className="form-group">
            <label>Instagram URL</label>
            <input
              value={settings.social_instagram || ''}
              onChange={(e) => update('social_instagram', e.target.value)}
              placeholder="https://instagram.com/yourpage"
              disabled={!isSuperAdmin}
            />
          </div>
          <div className="form-group">
            <label>Facebook URL</label>
            <input
              value={settings.social_facebook || ''}
              onChange={(e) => update('social_facebook', e.target.value)}
              placeholder="https://facebook.com/yourpage"
              disabled={!isSuperAdmin}
            />
          </div>
        </div>
      </div>
    </div>
  );
}