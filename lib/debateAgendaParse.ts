export type DebateSpeakerSlot = {
  slot: number;
  speaker_user_id: string | null;
  speaker_name: string | null;
  speaking_seconds: number;
};

export type DebateAgendaData = {
  section_title: string;
  topic_team_a: string;
  topic_team_b: string;
  moderator_intro_minutes: number;
  rebuttal_minutes: number;
  moderator_conclusion_minutes: number;
  speaker_seconds: number;
  team_a: DebateSpeakerSlot[];
  team_b: DebateSpeakerSlot[];
};

const SPEAKER_COUNT = 6;
export const MAX_DEBATE_SPEAKERS_PER_TEAM = SPEAKER_COUNT;
const DEFAULT_SPEAKER_SECONDS = 90;

function defaultSpeakerSlots(): DebateSpeakerSlot[] {
  return Array.from({ length: SPEAKER_COUNT }, (_, i) => ({
    slot: i + 1,
    speaker_user_id: null,
    speaker_name: null,
    speaking_seconds: DEFAULT_SPEAKER_SECONDS,
  }));
}

export function defaultDebateAgenda(): DebateAgendaData {
  return {
    section_title: 'Debate',
    topic_team_a: 'Topic 1',
    topic_team_b: 'Topic 2',
    moderator_intro_minutes: 2,
    rebuttal_minutes: 0,
    moderator_conclusion_minutes: 0,
    speaker_seconds: DEFAULT_SPEAKER_SECONDS,
    team_a: defaultSpeakerSlots(),
    team_b: defaultSpeakerSlots(),
  };
}

function parseSpeakerSlots(raw: unknown, fallbackSeconds: number): DebateSpeakerSlot[] {
  const defaults = defaultSpeakerSlots();
  if (!Array.isArray(raw)) return defaults;
  const bySlot = new Map<number, DebateSpeakerSlot>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const slot = Number(row.slot);
    if (slot < 1 || slot > SPEAKER_COUNT) continue;
    bySlot.set(slot, {
      slot,
      speaker_user_id: (row.speaker_user_id as string) || null,
      speaker_name: (row.speaker_name as string) || null,
      speaking_seconds:
        Number(row.speaking_seconds) > 0 ? Number(row.speaking_seconds) : fallbackSeconds,
    });
  }
  return defaults.map((d) => bySlot.get(d.slot) ?? d);
}

export function parseDebateAgenda(raw: unknown): DebateAgendaData {
  const base = defaultDebateAgenda();
  if (raw == null) return base;
  let obj: Record<string, unknown> | null = null;
  try {
    if (typeof raw === 'object' && !Array.isArray(raw)) obj = raw as Record<string, unknown>;
    else if (typeof raw === 'string') obj = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return base;
  }
  if (!obj) return base;

  const speakerSeconds =
    Number(obj.speaker_seconds) > 0 ? Number(obj.speaker_seconds) : base.speaker_seconds;

  return {
    section_title: String(obj.section_title ?? base.section_title).trim() || base.section_title,
    topic_team_a: String(obj.topic_team_a ?? base.topic_team_a).trim() || base.topic_team_a,
    topic_team_b: String(obj.topic_team_b ?? base.topic_team_b).trim() || base.topic_team_b,
    moderator_intro_minutes:
      Number(obj.moderator_intro_minutes) >= 0
        ? Number(obj.moderator_intro_minutes)
        : base.moderator_intro_minutes,
    rebuttal_minutes:
      Number(obj.rebuttal_minutes) >= 0 ? Number(obj.rebuttal_minutes) : base.rebuttal_minutes,
    moderator_conclusion_minutes:
      Number(obj.moderator_conclusion_minutes) >= 0
        ? Number(obj.moderator_conclusion_minutes)
        : base.moderator_conclusion_minutes,
    speaker_seconds: speakerSeconds,
    team_a: parseSpeakerSlots(obj.team_a, speakerSeconds),
    team_b: parseSpeakerSlots(obj.team_b, speakerSeconds),
  };
}

export function teamSpeakingMinutes(data: DebateAgendaData, team: 'team_a' | 'team_b'): number {
  const slots = data[team];
  const totalSeconds = slots.reduce((sum, s) => sum + (s.speaking_seconds || 0), 0);
  return Math.round((totalSeconds / 60) * 10) / 10;
}

export function computeDebateTotalMinutes(data: DebateAgendaData): number {
  const teamMinutes = teamSpeakingMinutes(data, 'team_a') + teamSpeakingMinutes(data, 'team_b');
  return (data.moderator_intro_minutes || 0) + teamMinutes;
}

export function filledDebateSpeakerSlots(slots: DebateSpeakerSlot[]): DebateSpeakerSlot[] {
  return slots.filter((s) => Boolean(s.speaker_name?.trim()));
}

export function formatSpeakingSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins} : ${String(secs).padStart(2, '0')}`;
}

export function debateAgendaDescriptionLines(
  data: DebateAgendaData,
  moderatorName?: string | null
): string[] {
  const lines: string[] = [];
  if (data.topic_team_a && data.topic_team_b) {
    lines.push(`${data.topic_team_a} vs ${data.topic_team_b}`);
  }
  if (moderatorName?.trim()) {
    lines.push(`Moderator: ${moderatorName.trim()}`);
  }
  return lines;
}
