export type MomentsOfTruthSegment = {
  order: number;
  title: string;
  description: string;
  duration_minutes: number;
};

export type MomentsOfTruthAgendaData = {
  tagline: string;
  segments: MomentsOfTruthSegment[];
};

export const DEFAULT_MOT_TAGLINE = 'Discover. Reflect. Improve.';

export const DEFAULT_MOT_SEGMENTS: MomentsOfTruthSegment[] = [
  {
    order: 1,
    title: 'Introduction',
    description: 'Explain what Moments of Truth is and the objective',
    duration_minutes: 2,
  },
  {
    order: 2,
    title: 'First Impressions',
    description: 'What does a guest experience when they enter our club?',
    duration_minutes: 5,
  },
  {
    order: 3,
    title: 'New Member Experience',
    description: 'What happens after someone joins?',
    duration_minutes: 5,
  },
  {
    order: 4,
    title: 'Member Engagement',
    description: 'Are members actively participating?',
    duration_minutes: 5,
  },
  {
    order: 5,
    title: 'Member Achievement & Recognition',
    description: 'Are members progressing and being recognized?',
    duration_minutes: 5,
  },
  {
    order: 6,
    title: 'Renewal & Retention',
    description: 'Why would members want to renew?',
    duration_minutes: 5,
  },
  {
    order: 7,
    title: 'Top 3 Actions',
    description: 'Agree on the three improvements the club should prioritize',
    duration_minutes: 3,
  },
];

export const DEFAULT_MOT_DURATION_MINUTES = DEFAULT_MOT_SEGMENTS.reduce(
  (sum, segment) => sum + segment.duration_minutes,
  0
);

export function defaultMomentsOfTruthAgenda(): MomentsOfTruthAgendaData {
  return {
    tagline: DEFAULT_MOT_TAGLINE,
    segments: DEFAULT_MOT_SEGMENTS.map((segment) => ({ ...segment })),
  };
}

function parseSegments(raw: unknown): MomentsOfTruthSegment[] {
  const defaults = defaultMomentsOfTruthAgenda().segments;
  if (!Array.isArray(raw) || raw.length === 0) return defaults;

  const byOrder = new Map<number, MomentsOfTruthSegment>();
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

export function parseMomentsOfTruthAgenda(raw: unknown): MomentsOfTruthAgendaData {
  const base = defaultMomentsOfTruthAgenda();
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

export function momentsOfTruthAgendaDescriptionLines(
  data: MomentsOfTruthAgendaData,
  facilitatorName?: string | null
): string[] {
  const lines: string[] = [];
  if (facilitatorName?.trim()) {
    lines.push(`MOT Facilitator: ${facilitatorName.trim()}`);
  }
  for (const segment of data.segments) {
    lines.push(`${segment.duration_minutes} min — ${segment.title}: ${segment.description}`);
  }
  return lines;
}
