export const DEFAULT_PROJECT_CATEGORIES: string[] = [
  'Land Demarcation',
  'Topographical Survey',
  'DGPS/GNSS Survey',
  'Total Station Survey',
  'Construction Layout Survey',
  'Boundary Measurement',
  'Contour Survey',
  'Other Survey Operations',
];

const LOCAL_CATS_KEY = 'sr_project_categories_v1';

export function getCachedProjectCategories(): string[] {
  if (typeof window === 'undefined') return [...DEFAULT_PROJECT_CATEGORIES];
  try {
    const raw = localStorage.getItem(LOCAL_CATS_KEY);
    if (!raw) return [...DEFAULT_PROJECT_CATEGORIES];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const clean = parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
      if (clean.length > 0) return clean;
    }
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_PROJECT_CATEGORIES];
}

export async function fetchProjectCategories(): Promise<string[]> {
  try {
    const res = await fetch('/api/public/cms/module/project_categories');
    if (res.ok) {
      const data = (await res.json()) as { data?: { categories?: unknown } };
      const list = data?.data?.categories;
      if (Array.isArray(list)) {
        const clean = list
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim());
        if (clean.length > 0) {
          try {
            localStorage.setItem(LOCAL_CATS_KEY, JSON.stringify(clean));
          } catch {
            // ignore
          }
          return clean;
        }
      }
    }
  } catch {
    // fall back to local cache / defaults
  }
  return getCachedProjectCategories();
}

export async function saveProjectCategories(categories: string[]): Promise<string[]> {
  const clean = Array.from(new Set(categories.map((c) => c.trim()).filter(Boolean)));
  const finalList = clean.length > 0 ? clean : [...DEFAULT_PROJECT_CATEGORIES];
  try {
    localStorage.setItem(LOCAL_CATS_KEY, JSON.stringify(finalList));
  } catch {
    // ignore
  }
  await fetch('/api/admin/cms/module/project_categories', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      data: { categories: finalList },
      mode: 'published',
      summary: 'Updated Survey Project categories',
    }),
  }).catch(() => undefined);
  return finalList;
}
