export type TallTalesSegment = {
  order: number;
  title: string;
  description: string;
  duration_minutes: number;
};

export type TallTalesAgendaData = {
  tagline: string;
  segments: TallTalesSegment[];
};

export const TALL_TALES_SECTION_NAME = 'Tall Tales Session';
export const DEFAULT_TALL_TALES_TAGLINE = 'Where Imagination Has No Limits!';

export const DEFAULT_TALL_TALES_SEGMENTS: TallTalesSegment[] = [
  {
    order: 1,
    title: 'Introduction & Rules',
    description: 'Explain the Tall Tales format, timing, and what makes a great story',
    duration_minutes: 3,
  },
  {
    order: 2,
    title: 'Tall Tale Speeches',
    description: 'Members deliver creative, humorous, and imaginative tall tales',
    duration_minutes: 15,
  },
  {
    order: 3,
    title: 'Voting & Winner Announcement',
    description: 'Vote for the best tall tale and congratulate the winner',
    duration_minutes: 2,
  },
];

export const DEFAULT_TALL_TALES_DURATION_MINUTES = DEFAULT_TALL_TALES_SEGMENTS.reduce(
  (sum, segment) => sum + segment.duration_minutes,
  0
);

export function defaultTallTalesAgenda(): TallTalesAgendaData {
  return {
    tagline: DEFAULT_TALL_TALES_TAGLINE,
    segments: DEFAULT_TALL_TALES_SEGMENTS.map((segment) => ({ ...segment })),
  };
}

function parseSegments(raw: unknown): TallTalesSegment[] {
  const defaults = defaultTallTalesAgenda().segments;
  if (!Array.isArray(raw) || raw.length === 0) return defaults;

  const byOrder = new Map<number, TallTalesSegment>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const order = Number(row.order);
    if (order < 1 || order > defaults.length) continue;
    byOrder.set(order, {
      order,
      title: String(row.title ?? defaults[order - 1]?.title ?? '').trim() || defaults[order - 1]?.title || '',
      description:
        String(row.description ?? defaults[order - 1]?.description ?? '').trim() ||
        defaults[order - 1]?.description ||
        '',
      duration_minutes:
        Number(row.duration_minutes) >= 0
          ? Number(row.duration_minutes)
          : defaults[order - 1]?.duration_minutes ?? 0,
    });
  }

  return defaults.map((segment) => byOrder.get(segment.order) ?? segment);
}

export function parseTallTalesAgenda(raw: unknown): TallTalesAgendaData {
  const base = defaultTallTalesAgenda();
  if (raw == null) return base;

  let obj: Record<string, unknown> | null = null;
  try {
    if (typeof raw === 'object' && !Array.isArray(raw)) obj = raw as Record<string, unknown>;
    else if (typeof raw === 'string') obj = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return base;
  }
  if (!obj) return base;

  return {
    tagline: String(obj.tagline ?? base.tagline).trim() || base.tagline,
    segments: parseSegments(obj.segments),
  };
}

export function tallTalesAgendaDescriptionLines(
  data: TallTalesAgendaData,
  sessionChairName?: string | null
): string[] {
  const lines: string[] = [];
  if (sessionChairName?.trim()) {
    lines.push(`Session Chair: ${sessionChairName.trim()}`);
  }
  for (const segment of data.segments) {
    lines.push(`${segment.duration_minutes} min — ${segment.title}: ${segment.description}`);
  }
  return lines;
}

export function isTallTalesSectionName(sectionName: string | null | undefined): boolean {
  return (sectionName || '').trim().toLowerCase() === TALL_TALES_SECTION_NAME.toLowerCase();
}
