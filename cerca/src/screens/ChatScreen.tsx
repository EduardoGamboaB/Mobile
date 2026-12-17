import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, OnlineDot } from '../components/ui';
import type { Message, PublicProfile } from '../domain/types';
import { formatLastSeen } from '../domain/matching';
import { MAX_MESSAGE } from '../domain/validation';
import type { ScreenProps } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

const time = (ts: number) => new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

export function ChatScreen({ route, navigation }: ScreenProps<'Chat'>) {
  const { id } = route.params;
  const repo = useApp((s) => s.repo);
  const meId = useApp((s) => s.me?.id);
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<Message>>(null);

  const reload = useCallback(async () => {
    setMessages(await repo.getMessages(id));
    await repo.markRead(id);
  }, [repo, id]);

  useEffect(() => {
    reload();
    return repo.subscribe((m) => {
      if (m.fromId === id) {
        reload();
        repo.getProfile(id).then(setOther); // refresca "en línea"
      }
    });
  }, [repo, id, reload]);

  useEffect(() => {
    repo.getProfile(id).then(setOther);
  }, [repo, id]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () =>
        other ? (
          <Pressable onPress={() => navigation.navigate('ProfileDetail', { id })} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Avatar name={other.name} color={other.color} uri={other.photoUri} size={32} />
            <View>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{other.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {other.online && <OnlineDot size={7} />}
                <Text style={{ color: colors.muted, fontSize: 11 }}>{formatLastSeen(other.lastActive, Date.now())}</Text>
              </View>
            </View>
          </Pressable>
        ) : null,
    });
  }, [navigation, other, id]);

  const send = async () => {
    if (!text.trim()) return;
    setError(null);
    try {
      await repo.sendMessage(id, text);
      setText('');
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar');
    }
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90} style={{ flex: 1 }}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ padding: space(4), gap: space(2) }}
          ListHeaderComponent={
            <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: space(3), marginBottom: space(3) }}>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
                🛡️ Para tu primera cita elige un lugar público y avisa a alguien de confianza. Nunca envíes dinero ni datos bancarios.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.fromId === meId;
            if (item.kind === 'wink') {
              return (
                <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: space(1) }}>
                  {mine ? 'Enviaste un saludo 👋' : `${other?.name ?? 'Te'} te saludó 👋`} · {time(item.sentAt)}
                </Text>
              );
            }
            return (
              <View style={{
                alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%',
                backgroundColor: mine ? colors.primary : colors.surfaceAlt, borderRadius: radius.lg,
                borderBottomRightRadius: mine ? 4 : radius.lg, borderBottomLeftRadius: mine ? radius.lg : 4,
                paddingHorizontal: space(3), paddingVertical: space(2),
              }}>
                <Text style={{ color: mine ? colors.primaryText : colors.text, fontSize: 15, lineHeight: 20 }}>{item.body}</Text>
                <Text style={{ color: mine ? 'rgba(26,14,12,0.6)' : colors.muted, fontSize: 10, alignSelf: 'flex-end', marginTop: 2 }}>{time(item.sentAt)}</Text>
              </View>
            );
          }}
        />
        {error && <Text style={{ color: colors.danger, paddingHorizontal: space(4) }}>{error}</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2), padding: space(3), borderTopWidth: 1, borderTopColor: colors.border }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe un mensaje…"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={MAX_MESSAGE}
            onSubmitEditing={send}
            blurOnSubmit={Platform.OS === 'web'}
            style={{
              flex: 1, maxHeight: 120, backgroundColor: colors.surface, color: colors.text, fontSize: 15,
              borderRadius: radius.lg, paddingHorizontal: space(4), paddingVertical: space(3),
            }}
          />
          <Pressable
            onPress={send}
            disabled={!text.trim()}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: text.trim() ? colors.primary : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: text.trim() ? colors.primaryText : colors.muted, fontSize: 20, fontWeight: '900' }}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
