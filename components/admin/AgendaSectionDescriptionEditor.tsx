import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { PencilLine, Save, Zap } from 'lucide-react-native';

type ThemeColors = {
  text: string;
  textSecondary: string;
  primary: string;
  background: string;
  surface: string;
  border: string;
};

type Styles = {
  notesInput: object;
  meetAndGreetDescriptionText: object;
  meetAndGreetActionsRow: object;
  meetAndGreetEditButton: object;
  meetAndGreetEditText: object;
  meetAndGreetAutoButton: object;
  meetAndGreetAutoText: object;
};

type Props = {
  item: {
    id: string;
    custom_notes: string | null;
    section_description: string | null;
  };
  editingItem: string | null;
  setEditingItem: (id: string | null) => void;
  updateCustomNotes: (itemId: string, notes: string) => void;
  saveCustomNotes: (itemId: string, notes: string) => void | Promise<void>;
  resetCustomNotes: (itemId: string) => void | Promise<void>;
  theme: ThemeColors;
  styles: Styles;
};

export function AgendaSectionDescriptionEditor({
  item,
  editingItem,
  setEditingItem,
  updateCustomNotes,
  saveCustomNotes,
  resetCustomNotes,
  theme,
  styles,
}: Props) {
  const actionButtons = (primaryLabel: string, onPrimary: () => void) => (
    <View style={styles.meetAndGreetActionsRow}>
      <TouchableOpacity
        onPress={onPrimary}
        style={[
          styles.meetAndGreetEditButton,
          { borderColor: theme.border, backgroundColor: theme.surface },
        ]}
        activeOpacity={0.8}
      >
        {primaryLabel === 'Save' ? (
          <Save size={18} color={theme.primary} />
        ) : (
          <PencilLine size={18} color={theme.primary} />
        )}
        <Text style={[styles.meetAndGreetEditText, { color: theme.primary }]} maxFontSizeMultiplier={1.2}>
          {primaryLabel}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => resetCustomNotes(item.id)}
        style={[
          styles.meetAndGreetAutoButton,
          { borderColor: theme.border, backgroundColor: theme.surface },
        ]}
        activeOpacity={0.8}
      >
        <Zap size={18} color={theme.primary} />
        <Text style={[styles.meetAndGreetAutoText, { color: theme.primary }]} maxFontSizeMultiplier={1.2}>
          Auto
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (item.custom_notes) {
    if (editingItem === item.id) {
      return (
        <>
          <TextInput
            style={[
              styles.notesInput,
              {
                color: theme.text,
                backgroundColor: theme.background,
                borderColor: theme.border,
              },
            ]}
            value={item.custom_notes || ''}
            onChangeText={(text) => updateCustomNotes(item.id, text)}
            onBlur={() => saveCustomNotes(item.id, item.custom_notes || '')}
            placeholder="Add notes or special instructions..."
            placeholderTextColor={theme.textSecondary}
            multiline
            numberOfLines={3}
          />
          {actionButtons('Save', () => saveCustomNotes(item.id, item.custom_notes || ''))}
        </>
      );
    }

    return (
      <>
        <Text
          style={[styles.meetAndGreetDescriptionText, { color: theme.textSecondary }]}
          maxFontSizeMultiplier={1.3}
        >
          {item.custom_notes || 'No description available'}
        </Text>
        {actionButtons('Edit', () => setEditingItem(item.id))}
      </>
    );
  }

  return (
    <>
      <Text
        style={[styles.meetAndGreetDescriptionText, { color: theme.textSecondary }]}
        maxFontSizeMultiplier={1.3}
      >
        {item.section_description || 'No description available'}
      </Text>
      {actionButtons('Edit', () => {
        updateCustomNotes(item.id, item.section_description || '');
        setEditingItem(item.id);
      })}
    </>
  );
}
