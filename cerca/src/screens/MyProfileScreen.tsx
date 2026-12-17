import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Chip, Sheet } from '../components/ui';
import { INTENT_LABELS, SEEKING_LABELS } from '../domain/types';
import { ageFromBirthdate } from '../domain/validation';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

const TIPS = [
  'Conoce a la persona en un lugar público la primera vez.',
  'Cuéntale a alguien de confianza a dónde vas y con quién.',
  'No compartas tu dirección, datos bancarios ni envíes dinero.',
  'Si algo no se siente bien, bloquea y reporta. Revisamos cada reporte.',
];

export function MyProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { me, repo, signOut, locationApproximate } = useApp();
  const [confirm, setConfirm] = useState(false);
  if (!me) return null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(5), paddingBottom: space(12) }}>
        <View style={{ alignItems: 'center' }}>
          <Avatar name={me.name} color={me.color} uri={me.photoUri} size={120} />
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: '900', marginTop: space(3) }}>{me.name}, {ageFromBirthdate(me.birthdate)}</Text>
          <Text style={{ color: colors.muted, marginTop: space(1) }}>
            Ves a {SEEKING_LABELS[me.seeking].toLowerCase()} · {INTENT_LABELS[me.intent]}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: space(3) }}>
            {me.tags.map((t) => <Chip key={t} label={t} />)}
          </View>
          <Button title="Editar perfil" variant="secondary" onPress={() => navigation.navigate('EditProfile')} style={{ alignSelf: 'stretch', marginTop: space(4) }} />
        </View>

        <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: space(4), marginTop: space(6) }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: space(2) }}>🔒 Tu privacidad</Text>
          <Text style={{ color: colors.muted, lineHeight: 20 }}>
            Tu ubicación se guarda redondeada a una cuadrícula de 250 m y los demás solo ven una distancia aproximada
            {me.showDistance ? '.' : ' — y ahora mismo la tienes oculta.'}
            {locationApproximate ? ' No diste permiso de ubicación, así que usamos una ubicación genérica.' : ''}
          </Text>
        </View>

        <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: space(4), marginTop: space(3) }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: space(2) }}>🛡️ Citas seguras</Text>
          {TIPS.map((t) => <Text key={t} style={{ color: colors.muted, lineHeight: 20, marginBottom: space(1) }}>• {t}</Text>)}
        </View>

        <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: space(6) }}>
          Cerca v0.1 · {repo.mode === 'demo' ? 'modo demo' : 'conectado'}
        </Text>
        <Button title="Cerrar sesión y borrar perfil" variant="ghost" onPress={() => setConfirm(true)} style={{ marginTop: space(3) }} />
      </ScrollView>
      <Sheet
        visible={confirm}
        title="¿Seguro?"
        onClose={() => setConfirm(false)}
        options={[{ label: 'Sí, cerrar sesión', destructive: true, onPress: signOut }]}
      />
    </SafeAreaView>
  );
}
