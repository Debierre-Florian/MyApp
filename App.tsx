import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Navigator from './app/navigator';
import { ProfilsProvider } from './hooks/useProfils';
import { COLORS, LARGEUR_MAX } from './constants/theme';

const ONBOARDING_KEY = 'hasSeenOnboarding';

export default function App() {
  const [initialRoute, setInitialRoute] = useState<'Onboarding' | 'Main' | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY)
      .catch(() => null)
      .then((value) => setInitialRoute(value === 'true' ? 'Main' : 'Onboarding'));
  }, []);

  if (!initialRoute) return null;

  return (
    <View style={styles.fond}>
      <View style={styles.colonne}>
        <SafeAreaProvider>
          <ProfilsProvider>
            <Navigator initialRoute={initialRoute} />
          </ProfilsProvider>
        </SafeAreaProvider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: COLORS.creamDeep },
  colonne: { flex: 1, width: '100%', maxWidth: LARGEUR_MAX, alignSelf: 'center', overflow: 'hidden' },
});
