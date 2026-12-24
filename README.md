# FrigoAI

Photographiez votre frigo (ou un ticket de caisse, ou tapez vos ingrédients) : l'IA reconnaît les aliments, propose 3 recettes et suit les dates de péremption. Une seule base de code pour **iOS, Android et le web**.

## Essayer sur son ordinateur

```bash
npm install
npm start        # QR code à scanner avec Expo Go, ou touche « w » pour le web
```

Sans serveur IA, l'app est en **mode démo** : recettes d'exemple, signalées par un bandeau.

## Brancher l'IA en local

1. Copier `.env.example` en `.env`, puis remplir `ANTHROPIC_API_KEY`, `CODE_ACCES` et `EXPO_PUBLIC_API_URL=http://IP-DU-PC:3001`
2. `npm run serveur` dans un terminal, `npm start` dans un autre
3. Dans l'app : Profil → Modifier → Code d'accès à l'IA

## Mettre le site en ligne (Vercel)

1. Sur [vercel.com](https://vercel.com), importer ce dépôt GitHub (les réglages sont dans `vercel.json`)
2. Ajouter les variables `ANTHROPIC_API_KEY` et `CODE_ACCES` (12 caractères minimum), puis déployer
3. Chaque push met ensuite le site à jour

Fixer aussi une limite de dépense dans la [console Anthropic](https://platform.claude.com). `CLAUDE_MODEL` permet de changer de modèle (par défaut `claude-opus-5-6`).

## Installer sur téléphone

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest env:create --name EXPO_PUBLIC_API_URL --value https://VOTRE-SITE.vercel.app --environment preview --visibility plaintext
npx eas-cli@latest build --profile preview --platform android   # donne un APK à installer
```

Même variable avec `--environment production`, puis `build --profile production` pour les stores. iOS demande un compte Apple Developer payant ; en attendant, Expo Go suffit pour tester.

Avant la première publication, vérifier `bundleIdentifier` et `package` dans `app.json` : ils sont définitifs ensuite.

## Vérifier

```bash
npm run verif    # types + tests du serveur + tests de l'app
```
