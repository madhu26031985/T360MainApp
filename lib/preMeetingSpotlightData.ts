import { supabase } from '@/lib/supabase';
import {
  type MeetingRoleRow,
  isPreparedSpeakerRole,
  isSpeechEvaluatorRole,
  isToastmasterRole,
} from '@/lib/journeyMeetingOpenData';

export type PreMeetingSpotlightSlide = {
  roleName: string;
  memberName: string;
  avatarUrl: string | null;
};

type RoleRowWithProfile = MeetingRoleRow & {
  app_user_profiles?: { full_name: string; avatar_url: string | null } | null;
};

/** Hours before meeting start when the Home spotlight banner becomes visible. */
export const PRE_MEETING_SPOTLIGHT_HOURS = 48;

/** Show spotlight from {@link PRE_MEETING_SPOTLIGHT_HOURS} before meeting start until meeting ends. */
export function isWithinPreMeetingSpotlightWindow(
  meetingDate: string | null | undefined,
  startTime: string | null | undefined,
  endTime: string | null | undefined
): boolean {
  if (!meetingDate) return false;
  const parts = meetingDate.split('-').map(Number);
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return false;

  const startChunks = (startTime || '00:00:00').split(':').map(Number);
  const endChunks = (endTime || '23:59:59').split(':').map(Number);
  const now = Date.now();
  const meetingStart = new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    startChunks[0] || 0,
    startChunks[1] || 0,
    0
  ).getTime();
  const meetingEnd = new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    endChunks[0] ?? 23,
    endChunks[1] ?? 59,
    59
  ).getTime();
  const hoursUntilStart = (meetingStart - now) / (1000 * 60 * 60);
  return hoursUntilStart <= PRE_MEETING_SPOTLIGHT_HOURS && now <= meetingEnd;
}

function profileFromRow(row: RoleRowWithProfile): { name: string; avatarUrl: string | null } {
  const name = (row.app_user_profiles?.full_name || 'Member').trim();
  const avatarUrl = row.app_user_profiles?.avatar_url ?? null;
  return { name, avatarUrl };
}

function roleSortKey(row: RoleRowWithProfile): [number, string] {
  const name = (row.role_name || '').toLowerCase();
  const classification = (row.role_classification || '').toLowerCase();

  let bucket = 500;
  if (isToastmasterRole(row)) bucket = 10;
  else if (name.includes('general') && name.includes('evaluator')) bucket = 20;
  else if (isPreparedSpeakerRole(row)) bucket = 30;
  else if (isSpeechEvaluatorRole(row)) bucket = 40;
  else if (name.includes('table') && name.includes('topic') && name.includes('master')) bucket = 50;
  else if (name.includes('table') && name.includes('topic')) bucket = 55;
  else if (name === 'timer' || name.includes('timer')) bucket = 60;
  else if (name.includes('ah') && name.includes('counter')) bucket = 70;
  else if (name.includes('grammarian')) bucket = 80;
  else if (name.includes('educational')) bucket = 90;
  else if (classification.includes('keynote') || name.includes('keynote')) bucket = 95;

  return [bucket, row.role_name || ''];
}

/** Booked meeting roles only — avatar, member name, and role name for the Home role spotlight. */
export async function fetchPreMeetingSpotlightSlides(
  meetingId: string,
  _clubId: string,
  _userId: string
): Promise<PreMeetingSpotlightSlide[]> {
  const rolesRes = await supabase
    .from('app_meeting_roles_management')
    .select(
      `
        id,
        assigned_user_id,
        role_name,
        role_classification,
        role_status,
        app_user_profiles (
          full_name,
          avatar_url
        )
      `
    )
    .eq('meeting_id', meetingId)
    .eq('booking_status', 'booked');

  const roleRows = (rolesRes.error ? [] : rolesRes.data || []) as RoleRowWithProfile[];

  return roleRows
    .filter((r) => r.assigned_user_id)
    .slice()
    .sort((a, b) => {
      const [aBucket, aName] = roleSortKey(a);
      const [bBucket, bName] = roleSortKey(b);
      if (aBucket !== bBucket) return aBucket - bBucket;
      return aName.localeCompare(bName);
    })
    .map((row) => {
      const { name, avatarUrl } = profileFromRow(row);
      return {
        roleName: (row.role_name || 'Role').trim(),
        memberName: name,
        avatarUrl,
      };
    });
}
