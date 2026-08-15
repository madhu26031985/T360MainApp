import { supabase } from '@/lib/supabase';
import { fetchToastmasterCornerBundle } from '@/lib/toastmasterCornerQuery';
import { fetchGrammarianCornerSnapshot, type GrammarianCornerSnapshot } from '@/lib/grammarianCornerQuery';
import { findPairedRoleRow } from '@/lib/preparedEvaluatorRolePairs';

export type PreparedSpeechDetails = {
  speechTitle: string | null;
  pathwayName: string | null;
  projectName: string | null;
  level: number | null;
  projectNumber: string | null;
  evaluationForm: string | null;
  speakerName: string;
  speakerRoleName: string;
  evaluatorName: string | null;
  evaluatorRoleName: string | null;
  commentsForEvaluator: string | null;
};

export type MeetingContentSlide = {
  id: string;
  label: string;
  headline: string;
  body: string | null;
  footnote: string | null;
  /** Person who set the content (TMOD, grammarian, speaker, etc.). */
  memberName: string | null;
  /** Role of the person in the footer (e.g. Toastmaster, Gramarian). */
  memberRole: string | null;
  preparedSpeech?: PreparedSpeechDetails | null;
};

function trimOrNull(value: string | null | undefined): string | null {
  const t = (value || '').trim();
  return t || null;
}

function lexiconText(val: unknown, objectKey: 'word' | 'quote' | 'idiom'): string | null {
  if (val == null) return null;
  if (typeof val === 'string') return trimOrNull(val);
  if (typeof val === 'object' && objectKey in (val as object)) {
    return trimOrNull(String((val as Record<string, unknown>)[objectKey]));
  }
  return null;
}

function lexiconFromGrammarian(snapshot: GrammarianCornerSnapshot | null): {
  word: { text: string; meaning: string | null; usage: string | null } | null;
  quote: { text: string; meaning: string | null } | null;
  idiom: { text: string; meaning: string | null; usage: string | null } | null;
} {
  if (!snapshot) {
    return { word: null, quote: null, idiom: null };
  }

  const daily = snapshot.daily_elements;
  const wordStructured = snapshot.word_of_the_day;
  const quoteStructured = snapshot.quote_of_the_day;
  const idiomStructured = snapshot.idiom_of_the_day;

  const wordText =
    trimOrNull(wordStructured?.word) ||
    lexiconText(daily?.word_of_the_day, 'word');
  const quoteText =
    trimOrNull(quoteStructured?.quote) ||
    lexiconText(daily?.quote_of_the_day, 'quote');
  const idiomText =
    trimOrNull(idiomStructured?.idiom) ||
    lexiconText(daily?.idiom_of_the_day, 'idiom');

  return {
    word: wordText
      ? {
          text: wordText,
          meaning: trimOrNull(wordStructured?.meaning),
          usage: trimOrNull(wordStructured?.usage),
        }
      : null,
    quote: quoteText
      ? { text: quoteText, meaning: trimOrNull(quoteStructured?.meaning) }
      : null,
    idiom: idiomText
      ? {
          text: idiomText,
          meaning: trimOrNull(idiomStructured?.meaning),
          usage: trimOrNull(idiomStructured?.usage),
        }
      : null,
  };
}

function projectNumberLabel(value: string | number | null | undefined): string | null {
  if (value == null) return null;
  const t = String(value).trim();
  return t || null;
}

export function resolveEvaluationFormUrl(raw: string | null | undefined): string | null {
  const u = (raw || '').trim();
  if (!u) return null;
  if (/^https?:\/\//i.test(u)) return u;
  try {
    const withProto = `https://${u.replace(/^\/\//, '')}`;
    new URL(withProto);
    return withProto;
  } catch {
    return null;
  }
}

export async function fetchMeetingContentSpotlightSlides(
  meetingId: string,
  clubId: string,
  userId: string
): Promise<MeetingContentSlide[]> {
  const [tmBundle, grammarianSnap, pathwaysRes, educationalRes, profilesRes] = await Promise.all([
    fetchToastmasterCornerBundle(meetingId, clubId, userId),
    fetchGrammarianCornerSnapshot(meetingId, userId, clubId),
    supabase
      .from('app_evaluation_pathway')
      .select(
        'role_name, user_id, speech_title, pathway_name, level, project_name, project_number, evaluation_form, comments_for_evaluator'
      )
      .eq('meeting_id', meetingId),
    supabase
      .from('app_meeting_educational_speaker')
      .select('speaker_user_id, speech_title, summary')
      .eq('meeting_id', meetingId),
    supabase
      .from('app_meeting_roles_management')
      .select(
        `
          assigned_user_id,
          role_name,
          app_user_profiles ( full_name )
        `
      )
      .eq('meeting_id', meetingId)
      .eq('booking_status', 'booked'),
  ]);

  const nameByUserId = new Map<string, string>();
  const roleRows = (profilesRes.error ? [] : profilesRes.data || []) as Array<{
    assigned_user_id: string | null;
    role_name: string | null;
    app_user_profiles?: { full_name: string } | null;
  }>;
  for (const row of roleRows) {
    if (!row.assigned_user_id) continue;
    const name = trimOrNull(row.app_user_profiles?.full_name);
    if (name) nameByUserId.set(row.assigned_user_id, name);
  }

  const pairedRoleRows = roleRows.filter((r): r is typeof r & { role_name: string } => !!r.role_name);

  const themeSlides: MeetingContentSlide[] = [];
  const educationalSlides: MeetingContentSlide[] = [];
  const lexiconSlides: MeetingContentSlide[] = [];
  const preparedSlides: MeetingContentSlide[] = [];

  const grammarianName = trimOrNull(grammarianSnap?.assigned_grammarian?.full_name);
  const toastmasterName = trimOrNull(tmBundle.toastmasterOfDay?.app_user_profiles?.full_name);

  const theme = trimOrNull(tmBundle.toastmasterMeetingData?.theme_of_the_day);
  const themeSummary = trimOrNull(tmBundle.toastmasterMeetingData?.theme_summary);
  if (theme) {
    themeSlides.push({
      id: 'theme',
      label: 'Theme of the Day',
      headline: theme,
      body: themeSummary,
      footnote: null,
      memberName: toastmasterName,
      memberRole: 'Toastmaster of the Day',
    });
  }

  const educationalRows = (educationalRes.error ? [] : educationalRes.data || []) as Array<{
    speaker_user_id: string;
    speech_title: string | null;
    summary: string | null;
  }>;

  for (const row of educationalRows) {
    const title = trimOrNull(row.speech_title);
    const summary = trimOrNull(row.summary);
    if (!title && !summary) continue;
    const speakerName = nameByUserId.get(row.speaker_user_id) || 'Educational Speaker';
    educationalSlides.push({
      id: `educational-${row.speaker_user_id}`,
      label: 'Educational Speech',
      headline: title || summary || 'Educational Session',
      body: title && summary ? summary : null,
      footnote: null,
      memberName: speakerName,
      memberRole: 'Educational Speaker',
    });
  }

  const lexicon = lexiconFromGrammarian(grammarianSnap);
  if (lexicon.word) {
    lexiconSlides.push({
      id: 'word',
      label: 'Word of the Day',
      headline: lexicon.word.text,
      body: lexicon.word.meaning,
      footnote: lexicon.word.usage ? `Usage: ${lexicon.word.usage}` : null,
      memberName: grammarianName,
      memberRole: 'Grammarian',
    });
  }
  if (lexicon.quote) {
    lexiconSlides.push({
      id: 'quote',
      label: 'Quote of the Day',
      headline: `"${lexicon.quote.text}"`,
      body: lexicon.quote.meaning,
      footnote: null,
      memberName: grammarianName,
      memberRole: 'Grammarian',
    });
  }
  if (lexicon.idiom) {
    lexiconSlides.push({
      id: 'idiom',
      label: 'Idiom of the Day',
      headline: lexicon.idiom.text,
      body: lexicon.idiom.meaning,
      footnote: lexicon.idiom.usage ? `Usage: ${lexicon.idiom.usage}` : null,
      memberName: grammarianName,
      memberRole: 'Grammarian',
    });
  }

  const pathways = (pathwaysRes.error ? [] : pathwaysRes.data || []) as Array<{
    role_name: string;
    user_id: string;
    speech_title: string | null;
    pathway_name: string | null;
    level: number | null;
    project_name: string | null;
    project_number: string | number | null;
    evaluation_form: string | null;
    comments_for_evaluator: string | null;
  }>;

  for (const row of pathways) {
    const speechTitle = trimOrNull(row.speech_title);
    const pathwayName = trimOrNull(row.pathway_name);
    const projectName = trimOrNull(row.project_name);
    const projectNumber = projectNumberLabel(row.project_number);
    const evaluationForm = trimOrNull(row.evaluation_form);
    const comments = trimOrNull(row.comments_for_evaluator);
    const speakerName = nameByUserId.get(row.user_id) || trimOrNull(row.role_name) || 'Prepared Speaker';

    const pairedEvaluator = findPairedRoleRow(row.role_name, pairedRoleRows);
    const evaluatorName =
      pairedEvaluator?.assigned_user_id != null
        ? nameByUserId.get(pairedEvaluator.assigned_user_id) ?? null
        : null;

    if (!speechTitle && !pathwayName && !projectName && !evaluationForm && !comments && row.level == null && !projectNumber) {
      continue;
    }

    preparedSlides.push({
      id: `prepared-${row.role_name}-${row.user_id}`,
      label: 'Prepared Speech',
      headline: speechTitle || speakerName,
      body: null,
      footnote: null,
      memberName: null,
      memberRole: null,
      preparedSpeech: {
        speechTitle,
        pathwayName,
        projectName,
        level: row.level,
        projectNumber,
        evaluationForm,
        speakerName,
        speakerRoleName: row.role_name,
        evaluatorName,
        evaluatorRoleName: pairedEvaluator?.role_name ?? null,
        commentsForEvaluator: comments,
      },
    });
  }

  preparedSlides.sort((a, b) => {
    const roleA = a.preparedSpeech?.speakerRoleName || '';
    const roleB = b.preparedSpeech?.speakerRoleName || '';
    return roleA.localeCompare(roleB, undefined, { numeric: true });
  });

  return [...themeSlides, ...educationalSlides, ...lexiconSlides, ...preparedSlides];
}
