import {
  NavigationContainer,
  NavigatorScreenParams,
  getStateFromPath,
  type LinkingOptions,
} from '@react-navigation/native';
import { useState } from 'react';
import { Platform } from 'react-native';
import { navigationRef } from '../services/navigationRef';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import HomeScreen from './index';
import AnalyseScreen from './analyse';
import FrigoScreen from './frigo';
import RecetteScreen from './recette';
import RecettesScreen from './recettes';
import PreferencesScreen from './preferences';
import ProfilScreen from './profil';
import TicketScreen from './ticket';
import PromosScreen from './promos';
import OnboardingScreen from './onboarding';
import AbonnementScreen from './abonnement';
import { Recipe } from '../services/api';
import { COLORS } from '../constants/theme';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Onglets de la barre du bas — écrans directs, sans stack imbriqué */
export type TabParamList = {
  Home: undefined;
  Frigo: undefined;
  Recettes: undefined;
  Profil: undefined;
};

/** Stack racine — tabs + tous les écrans secondaires au même niveau */
export type RootStackParamList = {
  Main: NavigatorScreenParams<TabParamList> | undefined;
  Onboarding: undefined;
  Analyse: {
    photoUri?: string;
    ingredientText?: string;
  };
  RecetteDetail: {
    recipe: Recipe;
  };
  Ticket: undefined;
  Preferences: undefined;
  Promos: undefined;
  Abonnement: undefined;
};

// ─── Tab navigator ────────────────────────────────────────────────────────────

const Tab = createBottomTabNavigator<TabParamList>();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.cream,
          borderTopWidth: 1,
          borderTopColor: COLORS.rule,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: COLORS.terracotta,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginBottom: 4,
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: React.ComponentProps<typeof Ionicons>['name'];

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Frigo') {
            iconName = focused ? 'cube' : 'cube-outline';
          } else if (route.name === 'Recettes') {
            iconName = focused ? 'book' : 'book-outline';
          } else {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: 'Accueil' }}
      />
      <Tab.Screen
        name="Frigo"
        component={FrigoScreen}
        options={{ tabBarLabel: 'Frigo' }}
      />
      <Tab.Screen
        name="Recettes"
        component={RecettesScreen}
        options={{ tabBarLabel: 'Recettes' }}
      />
      <Tab.Screen
        name="Profil"
        component={ProfilScreen}
        options={{ tabBarLabel: 'Profil' }}
      />
    </Tab.Navigator>
  );
}

// ─── Adresses web ──────────────────────────────────────────────────────────────
// Donne une adresse à chaque écran pour que le bouton « précédent » du navigateur marche.
// Les photos et recettes ne passent jamais dans l'adresse : ces écrans, rouverts
// directement, renvoient à l'accueil.

const CHEMINS: Record<string, string> = {
  Home: '',
  Frigo: 'frigo',
  Recettes: 'recettes',
  Profil: 'profil',
  Onboarding: 'bienvenue',
  Analyse: 'analyse',
  RecetteDetail: 'recette',
  Ticket: 'ticket',
  Preferences: 'preferences',
  Promos: 'promotions',
  Abonnement: 'formules',
};

function creerLinking(initialRoute: 'Onboarding' | 'Main'): LinkingOptions<RootStackParamList> {
  return {
    enabled: Platform.OS === 'web',
    prefixes: [],
    config: {
      initialRouteName: 'Main',
      screens: {
        Main: { screens: { Home: '', Frigo: 'frigo', Recettes: 'recettes', Profil: 'profil' } },
        Ticket: 'ticket',
        Preferences: 'preferences',
        Promos: 'promotions',
        Abonnement: 'formules',
      },
    },
    getStateFromPath: (path, options) =>
      initialRoute === 'Onboarding'
        ? { routes: [{ name: 'Onboarding' }] }
        : (getStateFromPath(path, options) ?? { routes: [{ name: 'Main' }] }),
    getPathFromState: (state) => {
      let route = state.routes[state.index ?? state.routes.length - 1];
      while (route.state) route = route.state.routes[route.state.index ?? 0] as typeof route;
      const ecran = (route.params as { screen?: string } | undefined)?.screen ?? route.name;
      return `/${CHEMINS[ecran] ?? ''}`;
    },
  };
}

// ─── Root stack ───────────────────────────────────────────────────────────────

const RootStack = createNativeStackNavigator<RootStackParamList>();

export default function Navigator({ initialRoute }: { initialRoute: 'Onboarding' | 'Main' }) {
  const [linking] = useState(() => creerLinking(initialRoute));
  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      documentTitle={{ formatter: () => 'FrigoAI' }}
    >
      <RootStack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{ headerShown: false }}
      >
        <RootStack.Screen name="Main" component={MainTabs} />
        <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
        <RootStack.Screen
          name="Analyse"
          component={AnalyseScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <RootStack.Screen
          name="RecetteDetail"
          component={RecetteScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <RootStack.Screen
          name="Ticket"
          component={TicketScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <RootStack.Screen
          name="Preferences"
          component={PreferencesScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <RootStack.Screen
          name="Promos"
          component={PromosScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <RootStack.Screen
          name="Abonnement"
          component={AbonnementScreen}
          options={{ animation: 'slide_from_right' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
