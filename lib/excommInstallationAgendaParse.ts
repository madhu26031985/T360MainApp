export type ExcommInstallationSegment = {
  order: number;
  title: string;
  description: string;
  duration_minutes: number;
};

export type ExcommInstallationAgendaData = {
  tagline: string;
  segments: ExcommInstallationSegment[];
};

export const DEFAULT_EXCOMM_INSTALLATION_TAGLINE = 'Honour the Past. Lead the Future.';

export const DEFAULT_EXCOMM_INSTALLATION_SEGMENTS: ExcommInstallationSegment[] = [
  {
    order: 1,
    title: 'Welcome & Introduction',
    description: 'Purpose of the installation ceremony',
    duration_minutes: 2,
  },
  {
    order: 2,
    title: 'Honouring the Outgoing Team',
    description: 'Recognition and appreciation',
    duration_minutes: 3,
  },
  {
    order: 3,
    title: 'Introducing the Incoming Leaders',
    description: 'Introduction of the new Executive Committee',
    duration_minutes: 3,
  },
  {
    order: 4,
    title: 'Oath of Office',
    description: 'Formal oath and commitment to serve',
    duration_minutes: 5,
  },
  {
    order: 5,
    title: 'Passing of the Gavel',
    description: 'Symbolic transfer of leadership',
    duration_minutes: 2,
  },
  {
    order: 6,
    title: "President's Acceptance Address",
    description: 'Vision and priorities for the new term',
    duration_minutes: 5,
  },
  {
    order: 7,
    title: 'Leadership Team Commitment',
    description: 'Collective commitment to serve the club',
    duration_minutes: 2,
  },
  {
    order: 8,
    title: 'Congratulations & Closing',
    description: 'Official conclusion of the ceremony',
    duration_minutes: 2,
  },
];

export const DEFAULT_EXCOMM_INSTALLATION_DURATION_MINUTES = DEFAULT_EXCOMM_INSTALLATION_SEGMENTS.reduce(
  (sum, segment) => sum + segment.duration_minutes,
  0
);

export const EXCOMM_INSTALLATION_SECTION_NAME = 'Executive Committee Installation Ceremony';

export function defaultExcommInstallationAgenda(): ExcommInstallationAgendaData {
  return {
    tagline: DEFAULT_EXCOMM_INSTALLATION_TAGLINE,
    segments: DEFAULT_EXCOMM_INSTALLATION_SEGMENTS.map((segment) => ({ ...segment })),
  };
}

function parseSegments(raw: unknown): ExcommInstallationSegment[] {
  const defaults = defaultExcommInstallationAgenda().segments;
  if (!Array.isArray(raw) || raw.length === 0) return defaults;

  const byOrder = new Map<number, ExcommInstallationSegment>();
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

export function parseExcommInstallationAgenda(raw: unknown): ExcommInstallationAgendaData {
  const base = defaultExcommInstallationAgenda();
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

export function excommInstallationAgendaDescriptionLines(
  data: ExcommInstallationAgendaData,
  installingOfficerName?: string | null
): string[] {
  const lines: string[] = [];
  if (installingOfficerName?.trim()) {
    lines.push(`Installing Officer: ${installingOfficerName.trim()}`);
  }
  for (const segment of data.segments) {
    lines.push(`${segment.duration_minutes} min — ${segment.title}: ${segment.description}`);
  }
  return lines;
}

export function isExcommInstallationSectionName(sectionName: string | null | undefined): boolean {
  return (sectionName || '').trim().toLowerCase() === EXCOMM_INSTALLATION_SECTION_NAME.toLowerCase();
}
