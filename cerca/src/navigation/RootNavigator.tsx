import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Text } from 'react-native';
import { ChatScreen } from '../screens/ChatScreen';
import { FiltersScreen } from '../screens/FiltersScreen';
import { GridScreen } from '../screens/GridScreen';
import { InboxScreen } from '../screens/InboxScreen';
import { MyProfileScreen } from '../screens/MyProfileScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { ProfileDetailScreen } from '../screens/ProfileDetailScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { useApp } from '../stores/useApp';
import { colors } from '../theme';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tab.Screen name="Grid" component={GridScreen} options={{ title: 'Cerca', tabBarIcon: icon('◉') }} />
      <Tab.Screen name="Inbox" component={InboxScreen} options={{ title: 'Mensajes', tabBarIcon: icon('✉') }} />
      <Tab.Screen name="Me" component={MyProfileScreen} options={{ title: 'Perfil', tabBarIcon: icon('☺') }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const hasProfile = useApp((s) => s.me !== null);
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        headerBackTitle: 'Atrás',
      }}
    >
      {hasProfile ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="ProfileDetail" component={ProfileDetailScreen} options={{ headerTransparent: false }} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="Filters" component={FiltersScreen} options={{ title: 'Filtros', presentation: 'modal' }} />
          <Stack.Screen name="EditProfile" component={OnboardingScreen} options={{ title: 'Editar perfil' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ title: 'Tu perfil' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
