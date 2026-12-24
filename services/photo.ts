import * as ImagePicker from 'expo-image-picker';
import { informer } from './dialogue';

/** Ouvre la galerie (ou le sélecteur de fichiers sur le web). */
export async function choisirPhoto(): Promise<string | null> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    return result.canceled ? null : (result.assets[0]?.uri ?? null);
  } catch {
    informer('Galerie indisponible', "Impossible d'ouvrir vos photos. Réessayez.");
    return null;
  }
}
