import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

export default function BandeauDemo({ texte }: { texte: string }) {
  return (
    <View style={styles.bandeau}>
      <Text style={styles.texte}>{texte}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    backgroundColor: COLORS.mustardBg,
    borderWidth: 1,
    borderColor: COLORS.mustard,
    borderRadius: 4,
    padding: 12,
    marginBottom: 18,
  },
  texte: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 19, color: COLORS.ink },
});
