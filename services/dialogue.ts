import { Alert, Platform } from 'react-native';

// Alert.alert ne fait rien sur le web : on passe par les dialogues du navigateur.

export function informer(titre: string, message: string): void {
  if (Platform.OS === 'web') window.alert(`${titre}\n\n${message}`);
  else Alert.alert(titre, message);
}

export function confirmer(titre: string, message: string, action: string, onConfirm: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titre}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(titre, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
