import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Chip, styles as ui } from '../components/ui';
import {
  GENDER_LABELS, INTENT_LABELS, SEEKING_LABELS, TAG_OPTIONS, oppositeGender,
  type Gender, type Intent, type Profile,
} from '../domain/types';
import { MAX_BIO, MAX_TAGS, validateDraft, type DraftErrors } from '../domain/validation';
import type { ScreenProps } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, space } from '../theme';

const COLORS = ['#FF6B5A', '#FFB547', '#7C5CFF', '#2EC4B6', '#E85D9A', '#4D96FF'];

export function OnboardingScreen({ navigation, route }: ScreenProps<'Onboarding' | 'EditProfile'>) {
  const editing = route.name === 'EditProfile';
  const me = useApp((s) => s.me);
  const saveProfile = useApp((s) => s.saveProfile);
  const initial = editing ? me : null;

  const [name, setName] = useState(initial?.name ?? '');
  const [birth, setBirth] = useState(() => {
    const [y = '', m = '', d = ''] = (initial?.birthdate ?? '').split('-');
    return { d, m, y };
  });
  const [gender, setGender] = useState<Gender | null>(initial?.gender ?? null);
  const [intent, setIntent] = useState<Intent>(initial?.intent ?? 'chat');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [height, setHeight] = useState(initial?.heightCm ? String(initial.heightCm) : '');
  const [showDistance, setShowDistance] = useState(initial?.showDistance ?? true);
  const [photoUri, setPhotoUri] = useState<string | null>(initial?.photoUri ?? null);
  const [color] = useState(initial?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)]);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const birthdate = useMemo(
    () => `${birth.y.padStart(4, '0')}-${birth.m.padStart(2, '0')}-${birth.d.padStart(2, '0')}`,
    [birth],
  );

  const toggleTag = (t: string) =>
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= MAX_TAGS ? cur : [...cur, t]));

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  const submit = async () => {
    const heightCm = height ? Number(height) : null;
    const draft = { name, birthdate, gender, bio, intent, tags, heightCm };
    const errs = validateDraft(draft);
    setErrors(errs);
    if (Object.keys(errs).length || !gender) return;
    const profile: Profile = {
      id: initial?.id ?? `me-${Date.now().toString(36)}`,
      name: name.trim(), birthdate: initial?.birthdate ?? birthdate, gender, seeking: oppositeGender(gender),
      bio: bio.trim(), intent, tags, heightCm, photoUri, color, showDistance, lastActive: Date.now(),
    };
    setSaving(true);
    setSaveError(null);
    try {
      await saveProfile(profile);
      if (editing) navigation.goBack();
      // Al crear el perfil, el navegador raíz cambia solo a "Main".
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const dateInput = (key: 'd' | 'm' | 'y', placeholder: string, max: number, flex: number) => (
    <TextInput
      value={birth[key]}
      onChangeText={(v) => setBirth((b) => ({ ...b, [key]: v.replace(/\D/g, '').slice(0, max) }))}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      keyboardType="number-pad"
      editable={!editing}
      accessibilityLabel={placeholder}
      style={[ui.input, { flex, textAlign: 'center', opacity: editing ? 0.5 : 1 }]}
    />
  );

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space(5), paddingBottom: space(10) }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={pickPhoto} style={{ alignSelf: 'center', alignItems: 'center' }} accessibilityRole="button">
            <Avatar name={name || '?'} color={color} uri={photoUri} size={112} />
            <Text style={{ color: colors.primary, fontWeight: '700', marginTop: space(2) }}>
              {photoUri ? 'Cambiar foto' : 'Agregar foto'}
            </Text>
          </Pressable>

          <Text style={ui.label}>Nombre</Text>
          <TextInput value={name} onChangeText={setName} placeholder="¿Cómo te llamas?" placeholderTextColor={colors.muted} maxLength={30} style={ui.input} />
          {errors.name && <Text style={ui.error}>{errors.name}</Text>}

          <Text style={ui.label}>Fecha de nacimiento</Text>
          <View style={[ui.row, { gap: space(2) }]}>
            {dateInput('d', 'DD', 2, 1)}
            {dateInput('m', 'MM', 2, 1)}
            {dateInput('y', 'AAAA', 4, 1.6)}
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: space(1) }}>
            {editing ? 'No se puede cambiar.' : 'Solo mostramos tu edad, nunca la fecha.'}
          </Text>
          {errors.birthdate && <Text style={ui.error}>{errors.birthdate}</Text>}

          <Text style={ui.label}>Soy</Text>
          <View style={ui.wrap}>
            {(['man', 'woman'] as Gender[]).map((g) => (
              <Chip key={g} label={GENDER_LABELS[g]} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </View>
          {gender && <Text style={{ color: colors.muted }}>Verás a: <Text style={{ color: colors.text, fontWeight: '700' }}>{SEEKING_LABELS[oppositeGender(gender)]}</Text> que buscan {SEEKING_LABELS[gender].toLowerCase()}</Text>}
          {errors.gender && <Text style={ui.error}>{errors.gender}</Text>}

          <Text style={ui.label}>Estoy aquí para</Text>
          <View style={ui.wrap}>
            {(Object.keys(INTENT_LABELS) as Intent[]).map((i) => (
              <Chip key={i} label={INTENT_LABELS[i]} selected={intent === i} onPress={() => setIntent(i)} />
            ))}
          </View>

          <Text style={ui.label}>Intereses ({tags.length}/{MAX_TAGS})</Text>
          <View style={ui.wrap}>
            {TAG_OPTIONS.map((t) => <Chip key={t} label={t} selected={tags.includes(t)} onPress={() => toggleTag(t)} />)}
          </View>

          <Text style={ui.label}>Sobre mí</Text>
          <TextInput
            value={bio} onChangeText={setBio} multiline maxLength={MAX_BIO}
            placeholder="Algo que rompa el hielo…" placeholderTextColor={colors.muted}
            style={[ui.input, { minHeight: 96, textAlignVertical: 'top' }]}
          />
          <Text style={{ color: colors.muted, fontSize: 12, alignSelf: 'flex-end', marginTop: space(1) }}>{bio.length}/{MAX_BIO}</Text>

          <Text style={ui.label}>Estatura (opcional)</Text>
          <TextInput value={height} onChangeText={(v) => setHeight(v.replace(/\D/g, '').slice(0, 3))} placeholder="cm" placeholderTextColor={colors.muted} keyboardType="number-pad" style={[ui.input, { width: 120 }]} />
          {errors.heightCm && <Text style={ui.error}>{errors.heightCm}</Text>}

          <View style={[ui.row, { justifyContent: 'space-between', marginTop: space(6) }]}>
            <View style={{ flex: 1, paddingRight: space(3) }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Mostrar mi distancia</Text>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Siempre aproximada (± 250 m). Si la ocultas, apareces igual en la cuadrícula.</Text>
            </View>
            <Switch value={showDistance} onValueChange={setShowDistance} trackColor={{ true: colors.primary, false: colors.border }} />
          </View>

          {saveError && <Text style={[ui.error, { marginTop: space(4) }]}>{saveError}</Text>}
          <Button title={editing ? 'Guardar cambios' : 'Ver quién está cerca'} onPress={submit} loading={saving} style={{ marginTop: space(8) }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
