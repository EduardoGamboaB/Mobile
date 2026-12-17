import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, styles as ui } from '../components/ui';
import { DEFAULT_FILTERS, INTENT_LABELS, type Filters, type Intent } from '../domain/types';
import type { ScreenProps } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

const DISTANCES = [1, 5, 10, 25, 50, 100];

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = (txt: string, next: number) => (
    <Pressable
      onPress={() => onChange(Math.min(max, Math.max(min, next)))}
      accessibilityLabel={`${label} ${txt === '−' ? 'menos' : 'más'}`}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: space(3) }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(2) }}>
        {btn('−', value - 1)}
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', minWidth: 32, textAlign: 'center' }}>{value}</Text>
        {btn('+', value + 1)}
      </View>
    </View>
  );
}

export function FiltersScreen({ navigation }: ScreenProps<'Filters'>) {
  const current = useApp((s) => s.filters);
  const setFilters = useApp((s) => s.setFilters);
  const [f, setF] = useState<Filters>(current);
  const patch = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }));

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(5) }}>
        <Text style={ui.label}>Edad</Text>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Stepper label="Mínima" value={f.minAge} min={18} max={f.maxAge} onChange={(v) => patch({ minAge: v })} />
          <Stepper label="Máxima" value={f.maxAge} min={f.minAge} max={99} onChange={(v) => patch({ maxAge: v })} />
        </View>

        <Text style={ui.label}>Distancia máxima</Text>
        <View style={ui.wrap}>
          {DISTANCES.map((d) => <Chip key={d} label={`${d} km`} selected={f.maxKm === d} onPress={() => patch({ maxKm: d })} />)}
        </View>

        <Text style={ui.label}>Busca</Text>
        <View style={ui.wrap}>
          <Chip label="Cualquiera" selected={f.intent === null} onPress={() => patch({ intent: null })} />
          {(Object.keys(INTENT_LABELS) as Intent[]).map((i) => (
            <Chip key={i} label={INTENT_LABELS[i]} selected={f.intent === i} onPress={() => patch({ intent: i })} />
          ))}
        </View>

        <View style={[ui.row, { justifyContent: 'space-between', marginTop: space(6) }]}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Solo en línea ahora</Text>
          <Switch value={f.onlineOnly} onValueChange={(v) => patch({ onlineOnly: v })} trackColor={{ true: colors.primary, false: colors.border }} />
        </View>

        <Button title="Aplicar" onPress={() => { setFilters(f); navigation.goBack(); }} style={{ marginTop: space(10) }} />
        <Button title="Restablecer" variant="ghost" onPress={() => setF(DEFAULT_FILTERS)} style={{ marginTop: space(3) }} />
      </ScrollView>
    </SafeAreaView>
  );
}
