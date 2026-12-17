import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, OnlineDot } from '../components/ui';
import type { Conversation } from '../domain/types';
import { formatAgo } from '../domain/matching';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

export function InboxScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const repo = useApp((s) => s.repo);
  const meId = useApp((s) => s.me?.id);
  const [items, setItems] = useState<Conversation[]>([]);

  const load = useCallback(() => {
    repo.listConversations().then(setItems).catch(() => setItems([]));
  }, [repo]);

  useFocusEffect(load);
  useEffect(() => repo.subscribe(load), [repo, load]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '900', padding: space(4) }}>Mensajes</Text>
      <FlatList
        data={items}
        keyExtractor={(c) => c.other.id}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', padding: space(10) }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Aún no tienes mensajes</Text>
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: space(2) }}>Saluda a alguien de la cuadrícula para empezar.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const preview = item.last.kind === 'wink'
            ? item.last.fromId === meId ? 'Enviaste un saludo 👋' : 'Te saludó 👋'
            : `${item.last.fromId === meId ? 'Tú: ' : ''}${item.last.body}`;
          return (
            <Pressable
              onPress={() => navigation.navigate('Chat', { id: item.other.id })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), backgroundColor: pressed ? colors.surface : 'transparent' })}
            >
              <View>
                <Avatar name={item.other.name} color={item.other.color} uri={item.other.photoUri} size={56} />
                {item.other.online && <View style={{ position: 'absolute', right: 0, bottom: 2 }}><OnlineDot size={14} /></View>}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{item.other.name}, {item.other.age}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{formatAgo(item.last.sentAt, Date.now())}</Text>
                </View>
                <Text numberOfLines={1} style={{ color: item.unread ? colors.text : colors.muted, fontWeight: item.unread ? '600' : '400', marginTop: 2 }}>{preview}</Text>
              </View>
              {item.unread > 0 && (
                <View style={{ minWidth: 22, height: 22, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                  <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 12 }}>{item.unread}</Text>
                </View>
              )}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
