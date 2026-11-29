const isHexColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function applyAdminTheme(settings: Record<string, unknown>) {
  const root = document.documentElement;
  if (isHexColor(settings.admin_primary_color)) {
    root.style.setProperty('--primary', settings.admin_primary_color);
  }
  if (isHexColor(settings.admin_primary_dark_color)) {
    root.style.setProperty('--primary-dark', settings.admin_primary_dark_color);
  }
  if (isHexColor(settings.admin_sidebar_color)) {
    root.style.setProperty('--sidebar-bg', settings.admin_sidebar_color);
    root.style.setProperty('--dark', settings.admin_sidebar_color);
  }
}
