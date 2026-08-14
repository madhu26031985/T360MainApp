import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { UserPlus, Zap } from 'lucide-react-native';
import { parseClubOfficerElectionAgenda } from '@/lib/clubOfficerElectionAgendaParse';

type ThemeColors = {
  text: string;
  textSecondary: string;
  primary: string;
  background: string;
  border: string;
};

type Props = {
  agendaRaw: unknown;
  electionChairName: string | null;
  colors: ThemeColors;
  autoFillLoading: boolean;
  onOpenElectionChairPicker: () => void;
  onAutoFillElectionChair: () => void;
};

export function ClubOfficerElectionAgendaSectionEditor({
  agendaRaw,
  electionChairName,
  colors,
  autoFillLoading,
  onOpenElectionChairPicker,
  onAutoFillElectionChair,
}: Props) {
  const data = parseClubOfficerElectionAgenda(agendaRaw);

  return (
    <View style={styles.wrap}>
      <View style={styles.chairRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          Assigned to (Election Chair / Presiding Officer)
        </Text>
        <View style={styles.chairActions}>
          <TouchableOpacity
            onPress={onOpenElectionChairPicker}
            style={[styles.chairBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
          >
            <Text style={{ color: electionChairName ? colors.text : colors.textSecondary, flex: 1 }}>
              {electionChairName || 'TBA'}
            </Text>
            <UserPlus size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onAutoFillElectionChair}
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

      <View style={[styles.segmentsCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
        {data.segments.map((segment, index) => (
          <View
            key={segment.order}
            style={[
              styles.segmentRow,
              index < data.segments.length - 1 && {
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <View style={[styles.durationBadge, { backgroundColor: colors.primary + '15' }]}>
              <Text style={[styles.durationText, { color: colors.primary }]}>{segment.duration_minutes} min</Text>
            </View>
            <View style={styles.segmentContent}>
              <Text style={[styles.segmentTitle, { color: colors.text }]}>{segment.title}</Text>
              <Text style={[styles.segmentDescription, { color: colors.textSecondary }]}>{segment.description}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16, paddingTop: 8 },
  label: { fontSize: 12, fontWeight: '600' },
  chairRow: { gap: 8 },
  chairActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chairBtn: {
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
  segmentsCard: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'flex-start',
  },
  durationBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 52,
    alignItems: 'center',
  },
  durationText: {
    fontSize: 12,
    fontWeight: '700',
  },
  segmentContent: {
    flex: 1,
    gap: 4,
  },
  segmentTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  segmentDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
});
