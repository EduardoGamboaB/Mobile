import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Chip, OnlineDot, Sheet, Toast, useToast } from '../components/ui';
import { formatDistance } from '../domain/geo';
import { formatLastSeen } from '../domain/matching';
import { INTENT_LABELS, type PublicProfile } from '../domain/types';
import type { ScreenProps } from '../navigation/types';
import { REPORT_REASONS } from '../services/repository';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

export function ProfileDetailScreen({ route, navigation }: ScreenProps<'ProfileDetail'>) {
  const repo = useApp((s) => s.repo);
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  const [menu, setMenu] = useState<'none' | 'actions' | 'report'>('none');
  const [winked, setWinked] = useState(false);
  const [toast, showToast] = useToast();
  const { width } = useWindowDimensions();
  const size = Math.min(width, 480);

  useEffect(() => {
    repo.getProfile(route.params.id).then(setP).catch(() => setP(null));
  }, [repo, route.params.id]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: p?.name ?? '',
      headerRight: () => (
        <Pressable onPress={() => setMenu('actions')} accessibilityLabel="Más opciones" hitSlop={12}>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '900' }}>⋯</Text>
        </Pressable>
      ),
    });
  }, [navigation, p]);

  if (p === undefined) return <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  if (p === null) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space(8) }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Este perfil ya no está disponible</Text>
      </View>
    );
  }

  const wink = async () => {
    try {
      await repo.sendWink(p.id);
      setWinked(true);
      showToast(`Saludaste a ${p.name} 👋`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error');
    }
  };

  const block = async () => {
    await repo.block(p.id);
    navigation.goBack();
  };

  const report = async (reason: string) => {
    await repo.report(p.id, reason);
    navigation.goBack();
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space(32) }}>
        <Avatar name={p.name} color={p.color} uri={p.photoUri} size={size} square />
        <View style={{ padding: space(5) }}>
          <Text style={{ color: colors.text, fontSize: 30, fontWeight: '900' }}>{p.name}, {p.age}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), marginTop: space(1) }}>
            {p.online && <OnlineDot />}
            <Text style={{ color: p.online ? colors.online : colors.muted }}>{formatLastSeen(p.lastActive, Date.now())}</Text>
            <Text style={{ color: colors.muted }}>· {formatDistance(p.distanceKm)}</Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space(4) }}>
            <Chip label={`Busca: ${INTENT_LABELS[p.intent]}`} />
            {p.heightCm && <Chip label={`${p.heightCm} cm`} />}
          </View>

          {!!p.bio && <Text style={{ color: colors.text, fontSize: 16, lineHeight: 23, marginTop: space(3) }}>{p.bio}</Text>}

          {p.tags.length > 0 && (
            <>
              <Text style={{ color: colors.muted, fontWeight: '700', marginTop: space(5), marginBottom: space(2) }}>INTERESES</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{p.tags.map((t) => <Chip key={t} label={t} />)}</View>
            </>
          )}
        </View>
      </ScrollView>

      <View style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space(3), padding: space(4), paddingBottom: space(8),
        backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
      }}>
        <Button title={winked ? 'Saludo enviado' : '👋 Saludar'} variant="secondary" disabled={winked} onPress={wink} style={{ flex: 1 }} />
        <Button title="Mensaje" onPress={() => navigation.navigate('Chat', { id: p.id })} style={{ flex: 1 }} />
      </View>

      <Sheet
        visible={menu === 'actions'}
        title={p.name}
        onClose={() => setMenu('none')}
        options={[
          { label: `Bloquear a ${p.name}`, destructive: true, onPress: block },
          { label: 'Reportar perfil', destructive: true, onPress: () => setTimeout(() => setMenu('report'), 250) },
        ]}
      />
      <Sheet
        visible={menu === 'report'}
        title="¿Por qué lo reportas? (también se bloqueará)"
        onClose={() => setMenu('none')}
        options={REPORT_REASONS.map((r) => ({ label: r, onPress: () => report(r) }))}
      />
      <Toast message={toast} />
    </SafeAreaView>
  );
}
