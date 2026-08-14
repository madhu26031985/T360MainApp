export type ClubOfficerElectionSegment = {
  order: number;
  title: string;
  description: string;
  duration_minutes: number;
};

export type ClubOfficerElectionAgendaData = {
  tagline: string;
  segments: ClubOfficerElectionSegment[];
};

export const CLUB_OFFICER_ELECTION_SECTION_NAME = 'Club Officer Election';
export const DEFAULT_CLUB_OFFICER_ELECTION_TAGLINE = 'Your Vote. Our Leadership. Our Future.';

export const DEFAULT_CLUB_OFFICER_ELECTION_SEGMENTS: ClubOfficerElectionSegment[] = [
  {
    order: 1,
    title: 'Welcome & Election Overview',
    description: 'Explain the purpose and process',
    duration_minutes: 2,
  },
  {
    order: 2,
    title: 'Introduction of Election Rules',
    description: 'Eligibility, voting process and guidelines',
    duration_minutes: 3,
  },
  {
    order: 3,
    title: 'Nomination of Candidates',
    description: 'Present the nominated candidates for each office',
    duration_minutes: 5,
  },
  {
    order: 4,
    title: 'Candidate Speeches',
    description: 'Brief introduction and vision from each candidate',
    duration_minutes: 8,
  },
  {
    order: 5,
    title: 'Voting',
    description: 'Members cast their votes',
    duration_minutes: 5,
  },
  {
    order: 6,
    title: 'Vote Counting & Verification',
    description: 'Counting of votes',
    duration_minutes: 3,
  },
  {
    order: 7,
    title: 'Announcement of Results',
    description: 'Declare the elected officers',
    duration_minutes: 2,
  },
  {
    order: 8,
    title: 'Congratulations & Closing',
    description: 'Welcome the incoming leadership team',
    duration_minutes: 2,
  },
];

export const DEFAULT_CLUB_OFFICER_ELECTION_DURATION_MINUTES = DEFAULT_CLUB_OFFICER_ELECTION_SEGMENTS.reduce(
  (sum, segment) => sum + segment.duration_minutes,
  0
);

export function defaultClubOfficerElectionAgenda(): ClubOfficerElectionAgendaData {
  return {
    tagline: DEFAULT_CLUB_OFFICER_ELECTION_TAGLINE,
    segments: DEFAULT_CLUB_OFFICER_ELECTION_SEGMENTS.map((segment) => ({ ...segment })),
  };
}

function parseSegments(raw: unknown): ClubOfficerElectionSegment[] {
  const defaults = defaultClubOfficerElectionAgenda().segments;
  if (!Array.isArray(raw) || raw.length === 0) return defaults;

  const byOrder = new Map<number, ClubOfficerElectionSegment>();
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

export function parseClubOfficerElectionAgenda(raw: unknown): ClubOfficerElectionAgendaData {
  const base = defaultClubOfficerElectionAgenda();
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

export function clubOfficerElectionAgendaDescriptionLines(
  data: ClubOfficerElectionAgendaData,
  electionChairName?: string | null
): string[] {
  const lines: string[] = [];
  if (electionChairName?.trim()) {
    lines.push(`Election Chair / Presiding Officer: ${electionChairName.trim()}`);
  }
  for (const segment of data.segments) {
    lines.push(`${segment.duration_minutes} min — ${segment.title}: ${segment.description}`);
  }
  return lines;
}

export function isClubOfficerElectionSectionName(sectionName: string | null | undefined): boolean {
  return (sectionName || '').trim().toLowerCase() === CLUB_OFFICER_ELECTION_SECTION_NAME.toLowerCase();
}
