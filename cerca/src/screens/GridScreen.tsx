import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, OnlineDot } from '../components/ui';
import { formatDistance } from '../domain/geo';
import { DEFAULT_FILTERS, type PublicProfile } from '../domain/types';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

const COLUMNS = 3;
const GAP = 2;

export function GridScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repo, filters, setFilters, locationApproximate, refreshLocation } = useApp();
  const [people, setPeople] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const cell = (Math.min(width, 480) - GAP * (COLUMNS - 1)) / COLUMNS;
  const filtered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  const load = useCallback(async (withLocation = false) => {
    setLoading(true);
    setError(null);
    try {
      if (withLocation) await refreshLocation();
      setPeople(await repo.nearby(filters));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar');
    } finally {
      setLoading(false);
    }
  }, [repo, filters, refreshLocation]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onlineCount = people.filter((p) => p.online).length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(4), paddingVertical: space(3) }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 }}>cerca</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            {people.length} personas · <Text style={{ color: colors.online }}>{onlineCount} en línea</Text>
            {locationApproximate ? ' · ubicación aproximada' : ''}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Filters')}
          accessibilityRole="button"
          accessibilityLabel="Filtros"
          style={{ paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: radius.pill, backgroundColor: filtered ? colors.primary : colors.surfaceAlt }}
        >
          <Text style={{ color: filtered ? colors.primaryText : colors.text, fontWeight: '700' }}>Filtros{filtered ? ' •' : ''}</Text>
        </Pressable>
      </View>

      {error && <Text style={{ color: colors.danger, paddingHorizontal: space(4), marginBottom: space(2) }}>{error}</Text>}

      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        numColumns={COLUMNS}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ gap: GAP, paddingBottom: space(6) }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={colors.primary} />}
        ListEmptyComponent={!loading ? (
          <View style={{ alignItems: 'center', padding: space(10) }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Nadie por aquí… todavía</Text>
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: space(2) }}>Prueba ampliar la distancia o quitar filtros.</Text>
            {filtered && (
              <Pressable onPress={() => setFilters(DEFAULT_FILTERS)} style={{ marginTop: space(4) }}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Quitar filtros</Text>
              </Pressable>
            )}
          </View>
        ) : null}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('ProfileDetail', { id: item.id })}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.age}, ${formatDistance(item.distanceKm)}`}
            style={({ pressed }) => ({ width: cell, height: cell, opacity: pressed ? 0.8 : 1 })}
          >
            <Avatar name={item.name} color={item.color} uri={item.photoUri} size={cell} square />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space(2), backgroundColor: 'rgba(0,0,0,0.45)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                {item.online && <OnlineDot size={9} />}
                <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1 }}>{item.name}, {item.age}</Text>
              </View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>{formatDistance(item.distanceKm)}</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
