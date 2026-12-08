# Logo THT « Le canari » : fichiers pour le Google Play Store

## Ce qu'il faut envoyer dans la Play Console

| Fichier | Où le mettre dans la Play Console | Règle de Google | Ce fichier |
|---|---|---|---|
| `icone-play-store-512.png` | Fiche principale du Store → **Icône de l'application** | PNG 32 bits, 512 × 512, 1 Mo max, carré plein (Google arrondit lui-même les coins) | ✅ 512 × 512, PNG 32 bits, 11 Ko, sans coins arrondis ni ombre |
| `image-de-presentation-1024x500.png` | Fiche principale du Store → **Image de présentation** | PNG ou JPEG 24 bits, 1024 × 500, sans transparence, 15 Mo max | ✅ 1024 × 500, PNG 24 bits sans transparence, 31 Ko |

## L'icône sur le téléphone (après installation)

L'icône affichée sur l'écran d'accueil Android vient du site, et non de la Play Console :
- `public/icon-maskable-512-v3.png` : version « adaptative ». Le canari est placé dans la zone sûre centrale, donc il n'est jamais rogné, que le téléphone affiche l'icône en rond, en carré ou en goutte.
- `twa-manifest.json` pointe déjà vers les nouvelles icônes. Son numéro de version est passé à **1.2.0 (code 3)**, pour que Google accepte le nouveau fichier `.aab`.

Pour fabriquer le nouveau fichier Android avec le nouveau logo (voir `PLAYSTORE.md`, étape 3) :

    bubblewrap update
    bubblewrap build

## Modifier le logo plus tard

Le dessin d'origine se trouve dans `logo/source/canari.svg`. Pour régénérer toutes les images après une modification :

    node logo/source/generer.cjs

L'ancien logo est gardé dans `logo/ancien/`.
