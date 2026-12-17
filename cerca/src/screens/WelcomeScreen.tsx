import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import type { ScreenProps } from '../navigation/types';
import { useApp } from '../stores/useApp';
import { colors, radius, space } from '../theme';

export function WelcomeScreen({ navigation }: ScreenProps<'Welcome'>) {
  const [accepted, setAccepted] = useState(false);
  const mode = useApp((s) => s.repo.mode);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space(6), justifyContent: 'space-between' }}>
      <View style={{ marginTop: space(16) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 4, borderColor: colors.primaryText }} />
          </View>
          <Text style={{ color: colors.text, fontSize: 44, fontWeight: '900', letterSpacing: -1 }}>cerca</Text>
        </View>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginTop: space(10), lineHeight: 34 }}>
          Gente soltera a tu alrededor,{'\n'}ahora mismo.
        </Text>
        <Text style={{ color: colors.muted, fontSize: 16, marginTop: space(3), lineHeight: 22 }}>
          Mira quién está cerca, ordenado por distancia. Saluda, platica y queda en persona. Sin swipes.
        </Text>
        {mode === 'demo' && (
          <View style={{ alignSelf: 'flex-start', marginTop: space(5), backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1) }}>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700' }}>MODO DEMO · perfiles simulados</Text>
          </View>
        )}
      </View>

      <View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted }}
          onPress={() => setAccepted((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3), marginBottom: space(5) }}
        >
          <View style={{
            width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: accepted ? colors.primary : colors.border,
            backgroundColor: accepted ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center',
          }}>
            {accepted && <Text style={{ color: colors.primaryText, fontWeight: '900' }}>✓</Text>}
          </View>
          <Text style={{ color: colors.muted, flex: 1, lineHeight: 20 }}>
            Confirmo que tengo <Text style={{ color: colors.text, fontWeight: '700' }}>18 años o más</Text> y acepto los Términos, la Política de privacidad y las Normas de la comunidad.
          </Text>
        </Pressable>
        <Button title="Crear mi perfil" disabled={!accepted} onPress={() => navigation.navigate('Onboarding')} />
      </View>
    </SafeAreaView>
  );
}
