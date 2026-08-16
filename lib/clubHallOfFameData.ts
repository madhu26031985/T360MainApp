import { supabase } from '@/lib/supabase';

/** Internal award key derived from poll question text. */
export type HallOfFameAwardKey = 'prepared_speaker' | 'table_topics' | 'evaluator' | 'role_player';

export type HallOfFameAchievementCategory =
  | 'Prepared Speaker'
  | 'Table Topics'
  | 'Evaluator'
  | 'Role Player';

/** Data-driven Hall of Fame entry (admin-configurable in a future release). */
export type HallOfFameEntry = {
  id: string;
  memberName: string;
  memberPhoto: string | null;
  achievementTitle: string;
  achievementCategory: HallOfFameAchievementCategory;
  recognitionText: string | null;
  awardIcon: HallOfFameAwardKey;
  meetingId: string | null;
  meetingNumber: string | null;
  meetingDate: string | null;
  createdAt: string;
  displayOrder: number;
  isActive: boolean;
};

type PollRow = {
  id: string;
  title: string;
  created_at: string;
  end_time: string | null;
};

type OpenMeetingRow = {
  id: string;
  meeting_date: string;
  meeting_start_time: string | null;
  meeting_number: string | null;
};

type ResultRow = {
  poll_id: string;
  question_order: number;
  question_text: string | null;
  option_text: string | null;
  votes: number | null;
};

type MemberProfile = {
  full_name: string;
  avatar_url: string | null;
};

const AWARD_ORDER: HallOfFameAwardKey[] = ['prepared_speaker', 'table_topics', 'evaluator', 'role_player'];

const AWARD_LABELS: Record<HallOfFameAwardKey, string> = {
  prepared_speaker: 'Best Prepared Speaker',
  table_topics: 'Best Table Topics Speaker',
  evaluator: 'Best Evaluator',
  role_player: 'Best Role Player',
};

const AWARD_CATEGORIES: Record<HallOfFameAwardKey, HallOfFameAchievementCategory> = {
  prepared_speaker: 'Prepared Speaker',
  table_topics: 'Table Topics',
  evaluator: 'Evaluator',
  role_player: 'Role Player',
};

const AWARD_RECOGNITION: Record<HallOfFameAwardKey, string> = {
  prepared_speaker: 'Words that move and inspire.',
  table_topics: 'Inspiring minds, one topic at a time.',
  evaluator: 'Feedback that lifts every speaker.',
  role_player: 'Leading the room with heart and skill.',
};

const MAX_DISPLAY_WITHOUT_NEXT_MEETING_MS = 60 * 24 * 60 * 60 * 1000;

/** e.g. "Meeting #89 · 15 Aug 2026" */
export function formatHallOfFameMeetingMeta(
  meetingNumber: string | null | undefined,
  meetingDate: string | null | undefined
): string | null {
  const parts: string[] = [];
  const num = (meetingNumber || '').trim();
  if (num) {
    const lower = num.toLowerCase();
    parts.push(lower.startsWith('meeting') ? num : lower.startsWith('#') ? `Meeting ${num}` : `Meeting #${num}`);
  }
  if (meetingDate) {
    try {
      const d = new Date(`${meetingDate.slice(0, 10)}T12:00:00`);
      parts.push(
        d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
      );
    } catch {
      parts.push(meetingDate);
    }
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

function isoDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const t = iso.indexOf('T');
  if (t > 0) return iso.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso.slice(0, 10);
  return null;
}

function dateKeyFromTitle(title: string): string | null {
  const m = title.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function pollMeetingDate(poll: PollRow): string | null {
  return isoDateKey(poll.end_time) || isoDateKey(poll.created_at) || dateKeyFromTitle(poll.title);
}

function meetingStartMs(meetingDate: string, startTime: string | null | undefined): number {
  const parts = meetingDate.split('-').map(Number);
  const timeParts = (startTime || '00:00:00').split(':').map(Number);
  return new Date(
    parts[0],
    (parts[1] || 1) - 1,
    parts[2] || 1,
    timeParts[0] || 0,
    timeParts[1] || 0,
    0
  ).getTime();
}

function resolveNextMeetingStartMs(
  pollMeetingDate: string | null,
  pollEndTime: string,
  openMeetings: OpenMeetingRow[]
): number | null {
  const sorted = [...openMeetings].sort((a, b) => {
    const byDate = a.meeting_date.localeCompare(b.meeting_date);
    if (byDate !== 0) return byDate;
    return (a.meeting_start_time || '').localeCompare(b.meeting_start_time || '');
  });

  if (pollMeetingDate) {
    const next = sorted.find((m) => m.meeting_date > pollMeetingDate);
    if (next) return meetingStartMs(next.meeting_date, next.meeting_start_time);
  }

  const endMs = new Date(pollEndTime).getTime();
  for (const meeting of sorted) {
    const startMs = meetingStartMs(meeting.meeting_date, meeting.meeting_start_time);
    if (startMs > endMs) return startMs;
  }

  return null;
}

function pickMeetingForPoll(poll: PollRow, meetings: OpenMeetingRow[]): OpenMeetingRow | null {
  const keys = new Set<string>();
  const kEnd = isoDateKey(poll.end_time);
  const kCreated = isoDateKey(poll.created_at);
  if (kEnd) keys.add(kEnd);
  if (kCreated) keys.add(kCreated);
  const kTitle = dateKeyFromTitle(poll.title);
  if (kTitle) keys.add(kTitle);

  for (const key of keys) {
    const hit = meetings.find((m) => m.meeting_date === key || m.meeting_date.slice(0, 10) === key);
    if (hit) return hit;
  }
  return null;
}

/** Visible from poll close until the next open meeting starts. */
export function isWithinHallOfFameWindow(
  pollEndTime: string,
  pollMeetingDate: string | null,
  openMeetings: OpenMeetingRow[]
): boolean {
  const now = Date.now();
  const publishedAt = new Date(pollEndTime).getTime();
  if (Number.isNaN(publishedAt) || now < publishedAt) return false;

  const nextStart = resolveNextMeetingStartMs(pollMeetingDate, pollEndTime, openMeetings);
  if (nextStart == null) {
    return now < publishedAt + MAX_DISPLAY_WITHOUT_NEXT_MEETING_MS;
  }

  return now < nextStart;
}

function classifyAwardQuestion(questionText: string): HallOfFameAwardKey | null {
  const q = questionText.toLowerCase();
  if (q.includes('best prepared speaker')) return 'prepared_speaker';
  if (q.includes('best table topic')) return 'table_topics';
  if (q.includes('best speech evaluator') || q.includes('best evaluator')) return 'evaluator';
  if (q.includes('best role player')) return 'role_player';
  return null;
}

function winnerNamesForQuestion(rows: ResultRow[]): string[] {
  const maxVotes = Math.max(...rows.map((r) => r.votes || 0), 0);
  if (maxVotes <= 0) return [];
  return rows
    .filter((r) => (r.votes || 0) === maxVotes)
    .map((r) => (r.option_text || '').trim())
    .filter(Boolean);
}

function matchProfileByName(name: string, profiles: MemberProfile[]): MemberProfile | null {
  const norm = name.trim().toLowerCase();
  if (!norm) return null;

  const exact = profiles.find((p) => p.full_name.trim().toLowerCase() === norm);
  if (exact) return exact;

  const partial = profiles.find((p) => {
    const candidate = p.full_name.trim().toLowerCase();
    return candidate.includes(norm) || norm.includes(candidate);
  });
  return partial ?? null;
}

async function fetchClubMemberProfiles(clubId: string): Promise<MemberProfile[]> {
  const { data, error } = await supabase.rpc('get_club_member_directory', {
    target_club_id: clubId,
  });

  if (!error && Array.isArray(data)) {
    return (data as Array<{ full_name?: string | null; avatar_url?: string | null }>)
      .map((row) => ({
        full_name: (row.full_name || '').trim(),
        avatar_url: row.avatar_url ?? null,
      }))
      .filter((row) => row.full_name.length > 0);
  }

  const relRes = await supabase
    .from('app_club_user_relationship')
    .select('app_user_profiles(full_name, avatar_url)')
    .eq('club_id', clubId)
    .eq('is_authenticated', true);

  if (relRes.error) return [];

  return (relRes.data || [])
    .map((row) => {
      const profile = (row as { app_user_profiles?: { full_name?: string | null; avatar_url?: string | null } | null })
        .app_user_profiles;
      return {
        full_name: (profile?.full_name || '').trim(),
        avatar_url: profile?.avatar_url ?? null,
      };
    })
    .filter((row) => row.full_name.length > 0);
}

/**
 * Latest completed poll winners mapped to {@link HallOfFameEntry}.
 * Tied winners each receive their own entry/slide.
 */
export async function fetchClubHallOfFameEntries(clubId: string): Promise<HallOfFameEntry[]> {
  const [pollRes, openMeetingsRes, recentMeetingsRes] = await Promise.all([
    supabase
      .from('polls')
      .select('id, title, created_at, end_time')
      .eq('club_id', clubId)
      .eq('status', 'completed')
      .not('end_time', 'is', null)
      .order('end_time', { ascending: false })
      .limit(1),
    supabase
      .from('app_club_meeting')
      .select('id, meeting_date, meeting_start_time, meeting_number')
      .eq('club_id', clubId)
      .eq('meeting_status', 'open')
      .order('meeting_date', { ascending: true }),
    supabase
      .from('app_club_meeting')
      .select('id, meeting_date, meeting_start_time, meeting_number')
      .eq('club_id', clubId)
      .order('meeting_date', { ascending: false })
      .limit(24),
  ]);

  const poll = (pollRes.error ? null : pollRes.data?.[0]) as PollRow | undefined;
  if (!poll?.end_time) return [];

  const openMeetings = (openMeetingsRes.error ? [] : openMeetingsRes.data || []) as OpenMeetingRow[];
  const recentMeetings = (recentMeetingsRes.error ? [] : recentMeetingsRes.data || []) as OpenMeetingRow[];
  const votedMeetingDate = pollMeetingDate(poll);
  if (!isWithinHallOfFameWindow(poll.end_time, votedMeetingDate, openMeetings)) return [];

  const matchedMeeting = pickMeetingForPoll(poll, recentMeetings);

  const { data: results, error: resultsError } = await supabase
    .from('poll_results_repository')
    .select('poll_id, question_order, question_text, option_text, votes')
    .eq('poll_id', poll.id);

  if (resultsError || !results?.length) return [];

  const grouped = new Map<string, ResultRow[]>();
  (results as ResultRow[]).forEach((row) => {
    const key = `${row.question_order}`;
    const bucket = grouped.get(key) || [];
    bucket.push(row);
    grouped.set(key, bucket);
  });

  const winnersByAward = new Map<HallOfFameAwardKey, string[]>();
  grouped.forEach((rowsForQuestion) => {
    const questionText = rowsForQuestion[0]?.question_text || '';
    const awardKey = classifyAwardQuestion(questionText);
    if (!awardKey || winnersByAward.has(awardKey)) return;

    const names = winnerNamesForQuestion(rowsForQuestion);
    if (names.length === 0) return;
    winnersByAward.set(awardKey, names);
  });

  if (winnersByAward.size === 0) return [];

  const profiles = await fetchClubMemberProfiles(clubId);
  const entries: HallOfFameEntry[] = [];
  let displayOrder = 0;

  for (const awardKey of AWARD_ORDER) {
    const names = winnersByAward.get(awardKey);
    if (!names?.length) continue;

    names.forEach((memberName, index) => {
      const profile = matchProfileByName(memberName, profiles);
      entries.push({
        id: `${poll.id}-${awardKey}-${memberName}-${index}`,
        memberName,
        memberPhoto: profile?.avatar_url ?? null,
        achievementTitle: AWARD_LABELS[awardKey],
        achievementCategory: AWARD_CATEGORIES[awardKey],
        recognitionText: AWARD_RECOGNITION[awardKey],
        awardIcon: awardKey,
        meetingId: matchedMeeting?.id || null,
        meetingNumber: matchedMeeting?.meeting_number ?? null,
        meetingDate: matchedMeeting?.meeting_date || votedMeetingDate,
        createdAt: poll.end_time || poll.created_at,
        displayOrder: displayOrder++,
        isActive: true,
      });
    });
  }

  return entries.filter((entry) => entry.isActive);
}

/** @deprecated Use fetchClubHallOfFameEntries */
export async function fetchClubHallOfFameSlides(clubId: string) {
  return fetchClubHallOfFameEntries(clubId);
}
