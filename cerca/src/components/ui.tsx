import React from 'react';
import {
  ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle,
} from 'react-native';
import { colors, radius, space } from '../theme';

export function Avatar({ name, color, uri, size, square }: { name: string; color: string; uri: string | null; size: number; square?: boolean }) {
  const shape = { width: size, height: size, borderRadius: square ? 0 : size / 2 };
  if (uri) return <Image source={{ uri }} style={shape} accessibilityLabel={`Foto de ${name}`} />;
  return (
    <View style={[shape, { backgroundColor: color, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.4, opacity: 0.92 }}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

export function OnlineDot({ size = 10 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.online, borderWidth: 2, borderColor: colors.bg }} />
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({ title, onPress, variant = 'primary', disabled, loading, style }: {
  title: string; onPress: () => void; variant?: ButtonVariant; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = { primary: colors.primary, secondary: colors.surfaceAlt, ghost: 'transparent', danger: colors.danger }[variant];
  const fg = variant === 'primary' ? colors.primaryText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={{ color: selected ? colors.primaryText : colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

/** Hoja inferior con opciones (Alert de varios botones no funciona en web). */
export function Sheet({ visible, title, options, onClose }: {
  visible: boolean; title: string; options: { label: string; destructive?: boolean; onPress: () => void }[]; onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.sheetTitle}>{title}</Text>
          {options.map((o) => (
            <Pressable key={o.label} style={styles.sheetOption} onPress={() => { onClose(); o.onPress(); }}>
              <Text style={{ color: o.destructive ? colors.danger : colors.text, fontSize: 16 }}>{o.label}</Text>
            </Pressable>
          ))}
          <Pressable style={[styles.sheetOption, { borderBottomWidth: 0 }]} onPress={onClose}>
            <Text style={{ color: colors.muted, fontSize: 16, fontWeight: '600' }}>Cancelar</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View pointerEvents="none" style={styles.toast}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{message}</Text>
    </View>
  );
}

export function useToast(): [string | null, (msg: string) => void] {
  const [msg, setMsg] = React.useState<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const show = React.useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2200);
  }, []);
  return [msg, show];
}

export const styles = StyleSheet.create({
  button: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(6) },
  buttonText: { fontSize: 16, fontWeight: '700' },
  chip: {
    paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginRight: space(2), marginBottom: space(2),
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%', maxWidth: 480, backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    paddingHorizontal: space(5), paddingTop: space(5), paddingBottom: space(8),
  },
  sheetTitle: { color: colors.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: space(2) },
  sheetOption: { paddingVertical: space(4), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  toast: {
    position: 'absolute', bottom: space(30), alignSelf: 'center', backgroundColor: colors.surfaceAlt,
    paddingHorizontal: space(5), paddingVertical: space(3), borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
  },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: space(2), marginTop: space(5) },
  input: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 16, paddingHorizontal: space(4), paddingVertical: space(3),
  },
  error: { color: colors.danger, fontSize: 13, marginTop: space(1) },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
