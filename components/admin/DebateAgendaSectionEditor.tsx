import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { UserPlus, Zap } from 'lucide-react-native';
import {
  parseDebateAgenda,
  type DebateAgendaData,
} from '@/lib/debateAgendaParse';

type ThemeColors = {
  text: string;
  textSecondary: string;
  primary: string;
  background: string;
  surface: string;
  border: string;
};

type Props = {
  itemId: string;
  debateAgendaRaw: unknown;
  moderatorName: string | null;
  colors: ThemeColors;
  autoFillLoading: boolean;
  onOpenModeratorPicker: () => void;
  onOpenSpeakerPicker: (team: 'team_a' | 'team_b', slot: number) => void;
  onAutoFillModerator: () => void;
  onSave: (payload: { debate_agenda: DebateAgendaData }) => Promise<void>;
};

export function DebateAgendaSectionEditor({
  itemId,
  debateAgendaRaw,
  moderatorName,
  colors,
  autoFillLoading,
  onOpenModeratorPicker,
  onOpenSpeakerPicker,
  onAutoFillModerator,
  onSave,
}: Props) {
  const [data, setData] = useState<DebateAgendaData>(() => parseDebateAgenda(debateAgendaRaw));
  const [saving, setSaving] = useState(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    setData(parseDebateAgenda(debateAgendaRaw));
  }, [itemId, debateAgendaRaw]);

  const persist = async (next: DebateAgendaData) => {
    setSaving(true);
    try {
      await onSave({
        debate_agenda: next,
      });
    } finally {
      setSaving(false);
    }
  };

  /** Update local state only — avoids parent re-render while typing (prevents cursor flicker). */
  const updateDataLocal = (patch: Partial<DebateAgendaData>) => {
    setData((prev) => {
      const next = { ...prev, ...patch };
      dataRef.current = next;
      return next;
    });
  };

  const commitData = () => {
    void persist(dataRef.current);
  };

  const renderTeamTable = (teamKey: 'team_a' | 'team_b', title: string, topic: string) => (
    <View style={[styles.teamCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
      <Text style={[styles.teamTitle, { color: colors.text }]}>
        {title} — {topic || 'Topic'}
      </Text>
      {data[teamKey].map((slot) => (
        <View key={`${teamKey}-${slot.slot}`} style={[styles.teamRow, { borderColor: colors.border }]}>
          <Text style={[styles.slotNum, { color: colors.textSecondary }]}>{slot.slot}</Text>
          <TouchableOpacity
            onPress={() => onOpenSpeakerPicker(teamKey, slot.slot)}
            style={[styles.memberPickerBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
          >
            <Text
              style={{
                color: slot.speaker_name ? colors.text : colors.textSecondary,
                flex: 1,
                fontSize: 14,
              }}
              numberOfLines={1}
            >
              {slot.speaker_name || 'Select member'}
            </Text>
            <UserPlus size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.moderatorRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Assigned to (Moderator)</Text>
        <View style={styles.moderatorActions}>
          <TouchableOpacity
            onPress={onOpenModeratorPicker}
            style={[styles.moderatorBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
          >
            <Text style={{ color: moderatorName ? colors.text : colors.textSecondary, flex: 1 }}>
              {moderatorName || 'TBA'}
            </Text>
            <UserPlus size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onAutoFillModerator}
            disabled={autoFillLoading}
            style={[styles.autoBtn, { borderColor: colors.border }]}
          >
            {autoFillLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Zap size={16} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>Auto Fill</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.topicsRow}>
        <View style={[styles.field, { flex: 1 }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Topic 1 (Team A)</Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
            value={data.topic_team_a}
            onChangeText={(text) => updateDataLocal({ topic_team_a: text })}
            onBlur={commitData}
          />
        </View>
        <Text style={[styles.vs, { color: colors.textSecondary }]}>VS</Text>
        <View style={[styles.field, { flex: 1 }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Topic 2 (Team B)</Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
            value={data.topic_team_b}
            onChangeText={(text) => updateDataLocal({ topic_team_b: text })}
            onBlur={commitData}
          />
        </View>
      </View>

      <View style={Platform.OS === 'web' ? styles.teamsGridWeb : undefined}>
        {renderTeamTable('team_a', 'TEAM A', data.topic_team_a)}
        {renderTeamTable('team_b', 'TEAM B', data.topic_team_b)}
      </View>

      {saving ? (
        <Text style={[styles.savingHint, { color: colors.textSecondary }]}>Saving…</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16, paddingTop: 8 },
  field: { gap: 6, minWidth: 140, flex: 1 },
  label: { fontSize: 12, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 10 : 8,
    fontSize: 15,
  },
  moderatorRow: { gap: 8 },
  moderatorActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  moderatorBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  autoBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topicsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  vs: { fontWeight: '700', paddingBottom: 10, fontSize: 13 },
  teamsGridWeb: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  teamCard: { flex: 1, minWidth: 280, borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  teamTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
  },
  slotNum: { width: 18, textAlign: 'center', fontWeight: '600' },
  memberPickerBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savingHint: { fontSize: 12 },
});
