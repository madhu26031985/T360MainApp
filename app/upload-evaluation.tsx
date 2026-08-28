import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, User, Upload, FileText, CheckCircle2, Eye } from 'lucide-react-native';
import { Image } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';

const UPLOADED_EVAL_BUCKET = 'uploaded-evaluation-forms';
const SIGNED_URL_TTL_SECONDS = 60 * 60;

type MeetingInfo = {
  id: string;
  club_id: string;
  meeting_title: string;
  meeting_date: string;
  meeting_start_time: string | null;
  meeting_end_time: string | null;
  meeting_mode: string | null;
};

type PersonInfo = {
  id: string;
  full_name: string;
  avatar_url: string | null;
};

type SpeechInfo = {
  speech_title: string | null;
  pathway_name: string | null;
  project_name: string | null;
  project_number: string | null;
  level: number | null;
  evaluation_form: string | null;
  completed_evaluation_form: string | null;
  pathway_id: string | null;
};

function paramString(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : value?.[0] || '';
}

export default function UploadEvaluationScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const meetingId = paramString(params.meetingId);
  const pairNumber = Number(paramString(params.pairNumber)) || 0;

  const speakerRoleName = `Prepared Speaker ${pairNumber}`;
  const evaluatorRoleName = `Evaluator ${pairNumber}`;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [meeting, setMeeting] = useState<MeetingInfo | null>(null);
  const [speaker, setSpeaker] = useState<PersonInfo | null>(null);
  const [evaluator, setEvaluator] = useState<PersonInfo | null>(null);
  const [speech, setSpeech] = useState<SpeechInfo>({
    speech_title: null,
    pathway_name: null,
    project_name: null,
    project_number: null,
    level: null,
    evaluation_form: null,
    completed_evaluation_form: null,
    pathway_id: null,
  });
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedPdfUrl, setUploadedPdfUrl] = useState<string | null>(null);
  const [storagePath, setStoragePath] = useState<string | null>(null);
  const [canManageForm, setCanManageForm] = useState(false);

  const loadPage = useCallback(async () => {
    if (!meetingId || pairNumber < 1) return;
    setLoading(true);
    try {
      const { data: meetingRow, error: meetingError } = await supabase
        .from('app_club_meeting')
        .select('id, club_id, meeting_title, meeting_date, meeting_start_time, meeting_end_time, meeting_mode')
        .eq('id', meetingId)
        .maybeSingle();

      if (meetingError) throw meetingError;
      if (!meetingRow) {
        Alert.alert('Error', 'Meeting not found');
        router.back();
        return;
      }
      setMeeting(meetingRow as MeetingInfo);

      const { data: roleRows, error: rolesError } = await supabase
        .from('app_meeting_roles_management')
        .select(`
          role_name,
          assigned_user_id,
          app_user_profiles (
            id,
            full_name,
            avatar_url
          )
        `)
        .eq('meeting_id', meetingId)
        .in('role_name', [speakerRoleName, evaluatorRoleName]);

      if (rolesError) throw rolesError;

      const speakerRole = (roleRows || []).find((row: any) => row.role_name === speakerRoleName);
      const evaluatorRole = (roleRows || []).find((row: any) => row.role_name === evaluatorRoleName);
      const speakerProfileRaw = speakerRole?.app_user_profiles;
      const evaluatorProfileRaw = evaluatorRole?.app_user_profiles;
      const speakerProfile = Array.isArray(speakerProfileRaw) ? speakerProfileRaw[0] : speakerProfileRaw;
      const evaluatorProfile = Array.isArray(evaluatorProfileRaw) ? evaluatorProfileRaw[0] : evaluatorProfileRaw;

      const speakerId = speakerRole?.assigned_user_id
        ? speakerProfile?.id || speakerRole.assigned_user_id
        : null;
      const evaluatorId = evaluatorRole?.assigned_user_id
        ? evaluatorProfile?.id || evaluatorRole.assigned_user_id
        : null;

      setSpeaker(
        speakerId
          ? {
              id: speakerId,
              full_name: speakerProfile?.full_name || 'Booked',
              avatar_url: speakerProfile?.avatar_url || null,
            }
          : null
      );
      setEvaluator(
        evaluatorId
          ? {
              id: evaluatorId,
              full_name: evaluatorProfile?.full_name || 'Booked',
              avatar_url: evaluatorProfile?.avatar_url || null,
            }
          : null
      );

      const { data: clubProfile } = await supabase
        .from('club_profiles')
        .select('vpe_id')
        .eq('club_id', (meetingRow as MeetingInfo).club_id)
        .maybeSingle();
      const isVpe = !!user?.id && clubProfile?.vpe_id === user.id;
      setCanManageForm(!!user?.id && (user.id === speakerId || user.id === evaluatorId || isVpe));

      let pathwayId: string | null = null;
      if (speakerId) {
        const { data: pathwayRow } = await supabase
          .from('app_evaluation_pathway')
          .select(
            'id, speech_title, pathway_name, project_name, project_number, level, evaluation_form'
          )
          .eq('meeting_id', meetingId)
          .eq('user_id', speakerId)
          .eq('role_name', speakerRoleName)
          .maybeSingle();

        pathwayId = pathwayRow?.id || null;
        setSpeech({
          speech_title: pathwayRow?.speech_title || null,
          pathway_name: pathwayRow?.pathway_name || null,
          project_name: pathwayRow?.project_name || null,
          project_number: pathwayRow?.project_number || null,
          level: pathwayRow?.level ?? null,
          evaluation_form: pathwayRow?.evaluation_form || null,
          completed_evaluation_form: null,
          pathway_id: pathwayId,
        });
      } else {
        setSpeech({
          speech_title: null,
          pathway_name: null,
          project_name: null,
          project_number: null,
          level: null,
          evaluation_form: null,
          completed_evaluation_form: null,
          pathway_id: null,
        });
      }

      const { data: storedForm } = await supabase
        .from('app_uploaded_evaluation_forms')
        .select('storage_path, original_file_name')
        .eq('meeting_id', meetingId)
        .eq('pair_number', pairNumber)
        .maybeSingle();

      if (storedForm?.storage_path) {
        const { data: signed, error: signedError } = await supabase.storage
          .from(UPLOADED_EVAL_BUCKET)
          .createSignedUrl(storedForm.storage_path, SIGNED_URL_TTL_SECONDS);
        if (signedError) {
          console.error('Error creating signed URL:', signedError);
        }
        setStoragePath(storedForm.storage_path);
        setUploadedFileName(storedForm.original_file_name || storedForm.storage_path.split('/').pop() || 'evaluation.pdf');
        setUploadedPdfUrl(signed?.signedUrl || null);
      } else {
        setStoragePath(null);
        setUploadedPdfUrl(null);
        setUploadedFileName(null);
      }
    } catch (error: any) {
      console.error('Error loading upload evaluation page:', error);
      Alert.alert('Error', error?.message || 'Failed to load evaluation details');
    } finally {
      setLoading(false);
    }
  }, [meetingId, pairNumber, speakerRoleName, evaluatorRoleName, user?.id]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const persistCompletedForm = async (path: string, originalName: string, fileSizeBytes: number) => {
    if (!meeting || !user?.id) return;

    const payload = {
      club_id: meeting.club_id,
      meeting_id: meeting.id,
      pair_number: pairNumber,
      speaker_role_name: speakerRoleName,
      evaluator_role_name: evaluatorRoleName,
      speaker_id: speaker?.id || null,
      evaluator_id: evaluator?.id || null,
      storage_bucket: UPLOADED_EVAL_BUCKET,
      storage_path: path,
      original_file_name: originalName,
      file_size_bytes: fileSizeBytes,
      content_type: 'application/pdf',
      uploaded_by: user.id,
      uploaded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('app_uploaded_evaluation_forms')
      .upsert(payload, { onConflict: 'meeting_id,pair_number' });

    if (error) throw error;
  };

  const handlePickPdf = async () => {
    if (!meeting) return;
    if (!canManageForm) {
      Alert.alert(
        'Not allowed',
        'Only the evaluator, the speaker, or the club VPE can upload this evaluation form.'
      );
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const file = result.assets[0];
      if (!file.uri) {
        Alert.alert('Error', 'Could not read the selected file');
        return;
      }

      setSaving(true);

      const clubId = meeting.club_id || user?.currentClubId || 'club';
      const safeName = (file.name || 'evaluation.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${clubId}/${meeting.id}/pair-${pairNumber}/${Date.now()}-${safeName}`;

      const webFile = Platform.OS === 'web' ? (file as any).file : null;
      let uploadPayload: Blob | File | Uint8Array;
      let fileSizeBytes = typeof file.size === 'number' ? file.size : 0;

      if (webFile instanceof File) {
        fileSizeBytes = webFile.size;
        uploadPayload = webFile;
      } else {
        const response = await fetch(file.uri);
        const arrayBuffer = await response.arrayBuffer();
        fileSizeBytes = arrayBuffer.byteLength;
        uploadPayload = new Uint8Array(arrayBuffer);
      }

      const maxBytes = 10 * 1024 * 1024;
      if (fileSizeBytes > maxBytes) {
        Alert.alert('PDF too large', 'Please upload a PDF under 10 MB.');
        setSaving(false);
        return;
      }

      const { error: uploadError } = await supabase.storage
        .from(UPLOADED_EVAL_BUCKET)
        .upload(filePath, uploadPayload, {
          contentType: 'application/pdf',
          upsert: false,
        });

      if (uploadError) {
        Alert.alert(
          'Upload Error',
          uploadError.message?.includes('row-level security')
            ? 'Only the evaluator, the speaker, or the club VPE can upload this form.'
            : uploadError.message || 'Failed to upload PDF'
        );
        setSaving(false);
        return;
      }

      try {
        await persistCompletedForm(filePath, file.name || 'evaluation.pdf', fileSizeBytes);
      } catch (persistError: any) {
        console.error('Error saving evaluation record:', persistError);
        Alert.alert(
          'Could not save',
          persistError?.message?.includes('row-level security')
            ? 'Only the evaluator, the speaker, or the club VPE can save this form.'
            : persistError?.message || 'Failed to save the evaluation record'
        );
        setSaving(false);
        return;
      }

      const { data: signed } = await supabase.storage
        .from(UPLOADED_EVAL_BUCKET)
        .createSignedUrl(filePath, SIGNED_URL_TTL_SECONDS);

      if (storagePath && storagePath !== filePath) {
        await supabase.storage.from(UPLOADED_EVAL_BUCKET).remove([storagePath]);
      }

      setStoragePath(filePath);
      setUploadedFileName(file.name || 'evaluation.pdf');
      setUploadedPdfUrl(signed?.signedUrl || null);
      Alert.alert('Success', 'Completed evaluation form uploaded.');
    } catch (error: any) {
      console.error('Error uploading evaluation PDF:', error);
      Alert.alert('Error', error?.message || 'Failed to upload PDF');
    } finally {
      setSaving(false);
    }
  };

  const formatMode = (mode: string | null) => {
    if (mode === 'in_person') return 'In Person';
    if (mode === 'online') return 'Online';
    if (mode === 'hybrid') return 'Hybrid';
    return mode || '';
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[styles.loadingText, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
            Loading...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
          Upload Evaluation
        </Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {meeting ? (
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.meetingRow}>
              <View style={[styles.dateBox, { backgroundColor: theme.colors.primary + '15' }]}>
                <Text style={[styles.dateDay, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
                  {new Date(meeting.meeting_date).getDate()}
                </Text>
                <Text style={[styles.dateMonth, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                  {new Date(meeting.meeting_date).toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
                </Text>
              </View>
              <View style={styles.meetingDetails}>
                <Text style={[styles.meetingTitle, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
                  {meeting.meeting_title}
                </Text>
                <Text style={[styles.meetingMeta, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                  Day: {new Date(meeting.meeting_date).toLocaleDateString('en-US', { weekday: 'long' })}
                </Text>
                {meeting.meeting_start_time && meeting.meeting_end_time ? (
                  <Text style={[styles.meetingMeta, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                    Time: {meeting.meeting_start_time} - {meeting.meeting_end_time}
                  </Text>
                ) : null}
                {meeting.meeting_mode ? (
                  <Text style={[styles.meetingMeta, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                    Mode: {formatMode(meeting.meeting_mode)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
            Speaker
          </Text>
          <View style={styles.personRow}>
            <View style={[styles.avatar, { backgroundColor: theme.colors.border }]}>
              {speaker?.avatar_url ? (
                <Image source={{ uri: speaker.avatar_url }} style={styles.avatarImage} />
              ) : (
                <User size={22} color={theme.colors.textSecondary} />
              )}
            </View>
            <View style={styles.personText}>
              <Text style={[styles.personName, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
                {speaker?.full_name || 'Not booked'}
              </Text>
              <Text style={[styles.personRole, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                {speakerRoleName}
              </Text>
            </View>
          </View>
        </View>

        {evaluator ? (
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
              Evaluator
            </Text>
            <View style={styles.personRow}>
              <View style={[styles.avatar, { backgroundColor: theme.colors.border }]}>
                {evaluator.avatar_url ? (
                  <Image source={{ uri: evaluator.avatar_url }} style={styles.avatarImage} />
                ) : (
                  <User size={22} color={theme.colors.textSecondary} />
                )}
              </View>
              <View style={styles.personText}>
                <Text style={[styles.personName, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
                  {evaluator.full_name}
                </Text>
                <Text style={[styles.personRole, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                  {evaluatorRoleName}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
            Speech Information
          </Text>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>Title:</Text>
            <Text style={[styles.infoValue, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
              {speech.speech_title || '—'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>Pathway:</Text>
            <Text style={[styles.infoValue, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
              {speech.pathway_name || '—'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>Project:</Text>
            <Text style={[styles.infoValue, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
              {[speech.project_name, speech.level ? `L${speech.level}` : null, speech.project_number ? `P${speech.project_number}` : null]
                .filter(Boolean)
                .join(' · ') || '—'}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
            Completed evaluation form
          </Text>
          <Text style={[styles.hint, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
            {canManageForm
              ? 'Upload the evaluated form as a PDF. Only the evaluator, speaker, and club VPE can view it.'
              : 'This form is visible only to the evaluator, the speaker, and the club VPE.'}
          </Text>

          {!canManageForm ? (
            <Text style={[styles.uploadDropHint, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
              You do not have permission to upload or view this evaluation.
            </Text>
          ) : uploadedPdfUrl ? (
            <View style={[styles.uploadedBox, { borderColor: '#86efac', backgroundColor: '#f0fdf4' }]}>
              <View style={styles.uploadedRow}>
                <CheckCircle2 size={18} color="#16a34a" />
                <View style={styles.uploadedTextCol}>
                  <Text style={styles.uploadedTitle} maxFontSizeMultiplier={1.3}>PDF uploaded</Text>
                  <Text style={[styles.uploadedName, { color: theme.colors.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    {uploadedFileName}
                  </Text>
                </View>
              </View>
              <View style={styles.uploadedActions}>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { borderColor: theme.colors.border }]}
                  onPress={() => Linking.openURL(uploadedPdfUrl)}
                  activeOpacity={0.85}
                >
                  <Eye size={16} color={theme.colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: theme.colors.text }]} maxFontSizeMultiplier={1.2}>
                    View PDF
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.colors.primary, opacity: saving ? 0.7 : 1 }]}
                  onPress={handlePickPdf}
                  disabled={saving}
                  activeOpacity={0.85}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Upload size={16} color="#ffffff" />
                  )}
                  <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                    Replace PDF
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.uploadDrop, { borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
              onPress={handlePickPdf}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <FileText size={28} color={theme.colors.primary} />
              )}
              <Text style={[styles.uploadDropTitle, { color: theme.colors.text }]} maxFontSizeMultiplier={1.3}>
                {saving ? 'Uploading…' : 'Upload PDF'}
              </Text>
              <Text style={[styles.uploadDropHint, { color: theme.colors.textSecondary }]} maxFontSizeMultiplier={1.3}>
                Choose a completed evaluation form (PDF, max 10 MB)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    padding: 8,
    width: 40,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  meetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateBox: {
    width: 52,
    height: 52,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  dateMonth: {
    fontSize: 11,
    fontWeight: '600',
  },
  meetingDetails: {
    flex: 1,
  },
  meetingTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  meetingMeta: {
    fontSize: 13,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  personText: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: '700',
  },
  personRole: {
    fontSize: 13,
    marginTop: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  hint: {
    fontSize: 13,
    marginBottom: 12,
  },
  uploadDrop: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  uploadDropTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  uploadDropHint: {
    fontSize: 12,
    textAlign: 'center',
  },
  uploadedBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 12,
  },
  uploadedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  uploadedTextCol: {
    flex: 1,
  },
  uploadedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#16a34a',
  },
  uploadedName: {
    fontSize: 13,
    marginTop: 2,
  },
  uploadedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    paddingVertical: 10,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    paddingVertical: 10,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
