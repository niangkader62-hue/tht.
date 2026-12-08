# Rapport d'audit — Application THT (Tontine Habi Traore)

*Date : 8 décembre 2026 — aucune modification du code n'a été faite.*

## Comment j'ai travaillé

- **Lecture du code** : j'ai lu tout le fichier principal (`src/App.jsx`, 5 400 lignes), plus les fichiers de connexion, de paiement et de mise à jour, les 13 fonctions serveur (Supabase) et les règles de sécurité de la base de données.
- **Tests réels** : j'ai lancé l'app et je l'ai ouverte sur 4 formats : ordinateur, Android (Pixel 5), iPhone 13 et petit Android (360 px de large). Les captures sont dans `audit/captures/`.
- **Limite importante** : depuis mon ordinateur de travail, je ne peux pas joindre votre base de données Supabase (le réseau la bloque). J'ai donc pu tester en vrai l'accueil, l'inscription, la connexion et les pages publiques. **Les écrans après connexion (tontine, membres, cotisations…) ont été vérifiés en lisant le code ligne par ligne, pas en cliquant.** Pour les tester en vrai, il me faudrait un compte de test (voir mes questions).

## Outils (skills) utilisés

Ils sont déjà installés, il n'y avait rien à ajouter :

| Outil | À quoi il sert, simplement |
|---|---|
| **code-review** | Relit le code comme un 2ᵉ développeur pour trouver les erreurs avant la mise en ligne. Je m'en servirai sur chaque correction. |
| **security-review** | Cherche les failles de sécurité : données mal protégées, accès non autorisés. |
| **frontend-design** | Guide pour créer un design soigné et cohérent. Je l'ai utilisé pour les 3 maquettes. |
| **Playwright** (navigateur automatique) | Ouvre l'app comme un vrai téléphone, clique et prend des captures. C'est ma « preuve que ça marche » après chaque correction. |

---

## 🔴 1. BUGS GRAVES (perte d'argent, données fausses ou effacées)

### 1.1 « Modifier la tontine » est cassé
- **Où** : écran d'une tontine (vue créatrice), bouton ✏️ Modifier (`App.jsx` ligne ~2936 et fonction `saveEdit` ligne ~2062).
- **Ce que vit l'utilisatrice** : la fenêtre s'ouvre avec les numéros Orange Money, Wave et Moov vides. Si elle clique « Enregistrer », le bouton reste bloqué sur « Enregistrement… » pour toujours et rien n'est sauvegardé. Si elle remplit tout, **la date d'échéance, les liens de paiement et le QR sont effacés**.
- **Correction** : remplir la fenêtre avec toutes les informations actuelles de la tontine et ne jamais effacer un champ que l'utilisatrice n'a pas touché.

### 1.2 Un membre peut être supprimé par erreur, avec tout son historique
- **Où** : liste des membres, bouton « Retirer » (ligne ~2620).
- **Ce que vit l'utilisatrice** : un seul appui, sans confirmation, supprime le membre et **tous ses paiements enregistrés**. C'est irréversible.
- **Correction** : demander « Es-tu sûre ? Ses X paiements seront aussi effacés », et proposer plutôt « Archiver » pour garder l'historique.

### 1.3 Le même paiement peut être compté deux fois
- **Où** : validation des déclarations de paiement des membres (`confirmerDeclaration`, ligne ~2232).
- **Ce que vit l'utilisatrice** : si le réseau coupe au mauvais moment, ou si deux collectrices valident en même temps, le paiement est crédité deux fois. Le « Déjà collecté » devient faux.
- **Correction** : faire la validation en une seule opération côté serveur, qui refuse de valider une déclaration déjà validée.

### 1.4 Décocher « Payé » laisse un faux paiement dans l'historique
- **Où** : bouton « Marquer payé » (`toggleP`, ligne ~2452).
- **Ce que vit l'utilisatrice** : si elle coche « payé » par erreur puis décoche, le montant revient bien, mais l'historique garde une ligne « payé » fantôme. Et si le membre avait déjà payé une partie, cocher « payé » compte cette partie deux fois.
- **Correction** : à l'annulation, supprimer aussi la ligne d'historique ; au cochage, n'ajouter que ce qui manque.

### 1.5 Clôturer un cycle peut laisser la tontine à moitié mise à jour
- **Où** : bouton « Clôturer le cycle » (`cloturerCycle`, ligne ~2142).
- **Ce que vit l'utilisatrice** : la clôture fait plusieurs enregistrements à la suite. Si le réseau coupe au milieu (fréquent avec une connexion faible), certains membres passent au cycle suivant et d'autres non. Les dettes peuvent être calculées sur des chiffres pas à jour.
- **Correction** : une seule opération serveur « tout ou rien ».

### 1.6 Caisse sociale : un retrait trop grand est mal enregistré
- **Où** : caisse sociale (`saveCaisse`, ligne ~1966).
- **Ce que vit l'utilisatrice** : retirer 50 000 alors qu'il y a 30 000 met la caisse à 0, mais l'historique indique « retrait de 50 000 ». Si deux personnes modifient la caisse en même temps, un mouvement peut être perdu.
- **Correction** : refuser un retrait supérieur au solde avec un message clair, et faire le calcul côté serveur.

### 1.7 Le PDF et l'onglet « Rapport » affichent de faux montants
- **Où** : export PDF de la créatrice (ligne ~2446) et onglet Rapport (ligne ~3301).
- **Ce que vit l'utilisatrice** : pour un membre avec un montant personnalisé, le PDF calcule avec le montant standard. Le total est donc faux dans le document qu'on partage au groupe.
- **Correction** : utiliser le montant réel de chaque membre.

### 1.8 « Déjà collecté » n'affiche pas le même chiffre pour la créatrice et pour les membres
- **Où** : écran tontine, vue créatrice et vue membre.
- **Ce que vit l'utilisatrice** : la créatrice voit un chiffre qui ignore les paiements partiels, alors que les membres voient la vraie somme reçue. Cela crée de la méfiance dans le groupe.
- **Correction** : une seule règle de calcul partout, la somme réellement versée.

### 1.9 Impossible de retirer un événement
- **Où** : événement d'un membre (deuil, mariage…), bouton retirer (ligne ~3260).
- **Ce que vit l'utilisatrice** : elle appuie, mais l'événement reste.
- **Correction** : petite erreur de programmation à corriger (l'ancienne valeur est réutilisée).

---

## 🟠 2. SÉCURITÉ

### 2.1 HABY est utilisable par n'importe qui, gratuitement et sans limite, à vos frais
- **Où** : fonction serveur `haby-chat`.
- **Le problème** : la limite de 15 questions par jour ne s'applique que si la personne est connectée. Une personne mal intentionnée peut appeler HABY sans compte, sans limite, et même lui donner d'autres instructions. **Votre facture Google Gemini peut exploser.**
- **Correction** : refuser tout appel sans compte connecté, et écrire les instructions de HABY côté serveur au lieu de les recevoir du téléphone.

### 2.2 Le code PIN à 4 chiffres est facile à deviner
- **Où** : connexion (`authService.js`).
- **Le problème** : il n'y a que 10 000 codes possibles, et le numéro de téléphone (souvent connu) sert d'identifiant. Un programme peut essayer tous les codes.
- **Correction** : bloquer le compte quelques minutes après 5 erreurs (réglage Supabase + contrôle serveur). Plus tard, proposer un PIN à 6 chiffres. *Les comptes existants continueront de fonctionner.*

### 2.3 Avec un simple numéro, on voit les tontines de quelqu'un
- **Où** : page publique « Paiement THT » (`/?paiement`), fonction `tontines_du_payeur`.
- **Le problème** : en tapant le numéro de n'importe qui, on voit le nom de ses tontines et les montants.
- **Correction** : n'afficher que des informations masquées (« Tontine des M*** – 25 000 ») ou demander un code reçu par SMS ou WhatsApp.

### 2.4 Les photos de preuves de paiement sont publiques
- **Où** : stockage « photos ».
- **Le problème** : toute personne qui a le lien d'une capture Orange Money ou Wave peut la voir. Ces captures contiennent des numéros et des montants.
- **Correction** : rendre le stockage privé, avec des liens temporaires.

### 2.5 Risque d'injection dans les reçus
- **Où** : création de l'image du reçu (`genererRecuImage`).
- **Le problème** : un prénom piégé (venant d'un contact ou de Google) peut exécuter du code dans le reçu.
- **Correction** : afficher le texte comme du texte simple.

### 2.6 Codes de sécurité admin stockés en clair
- **Où** : colonnes `code_secu_1` et `code_secu_2` de la table `users`.
- **Correction** : les stocker chiffrés (comme un mot de passe).

✅ **Points bien protégés** (vérifiés) :
- une utilisatrice ne peut pas se donner elle-même le rôle admin ou le Premium ;
- les fonctions admin vérifient bien le rôle côté serveur ;
- le panneau admin se reverrouille automatiquement.

---

## 🟡 3. VITESSE (surtout Android avec connexion lente)

Mesure réelle, en simulant une connexion 3G lente et un téléphone modeste : **environ 5 secondes avant le premier affichage**, plus 1,6 s d'animation de démarrage imposée.

| Problème | Effet | Correction |
|---|---|---|
| Toute l'app est un seul gros fichier (740 Ko) | On télécharge les écrans admin, HABY et cagnottes même si on ne les ouvre jamais | Charger chaque écran seulement quand on l'ouvre (environ −50 %) |
| Écran de démarrage de 1,6 s minimum | Attente inutile à chaque ouverture | Le réduire ou l'afficher seulement au 1ᵉʳ lancement |
| Polices Google chargées avant l'affichage | Écran bloqué en attendant la police | Chargement en arrière-plan |
| Fonds animés flous | Téléphones bas de gamme qui chauffent et saccadent | Version simple automatique sur les petits téléphones |
| Accueil : 8 requêtes par tontine, plus un rechargement complet à chaque retour sur l'app | Lent, et consomme les données mobiles | Regrouper les requêtes et ne recharger que ce qui a changé |
| Image d'accueil de 197 Ko, logo de 49 Ko | Téléchargement lourd | Les compresser (format WebP) |

---

## 🔵 4. AFFICHAGE SUR TÉLÉPHONE

1. **Champs qui dépassent de l'écran** (constaté en vrai sur Android et iPhone) : sur « Créer mon compte », les champs Prénom, Code PIN, Confirmer et Parrainage débordent à droite du cadre. Voir `audit/captures/android-inscription.png`.
2. **Textes trop petits** (9 à 11 px) à beaucoup d'endroits : difficiles à lire pour les personnes âgées.
3. **Écran HABY** : sa hauteur est mal calculée sur mobile. La zone de saisie peut passer sous la barre du navigateur ou sous le clavier.
4. **Messages d'alerte** (toasts) qui peuvent passer sous la barre de navigation du bas.
5. **Boutons de fermeture** : la lettre « x », et des « v » / « x » pour payé / non payé. C'est peu lisible ; il faut de vraies icônes ✓ et ✕.
6. Message technique en anglais « Failed to fetch » quand il n'y a pas de réseau (page cagnotte). Il faudrait plutôt : « Pas de connexion internet, réessaie ».

---

## ⚪ 5. CE QUI EST COMPLIQUÉ OU PAS CLAIR

1. **Écran d'une tontine surchargé** : 6 chiffres et 10 onglets. Une utilisatrice qui débute ne sait pas où regarder.
2. **« Rappeler les retardataires »** ouvre une fenêtre WhatsApp par personne. Le téléphone bloque les fenêtres après la première, donc seul le 1ᵉʳ membre reçoit le rappel.
3. **Beaucoup de suppressions sans confirmation** : objectifs d'épargne, rapports de réunion, tâches.
4. **« Mes épargnes »** sur l'accueil additionne en réalité les cagnottes des tontines. Le nom est trompeur.
5. **Accents manquants** partout (« Creer », « prenom », « cloturee »…), ce qui donne une impression d'app peu finie.
6. **HABY** dit « 10 questions par jour » alors que la vraie limite est 15.
7. Les **demandes de prêt** ne sont refusées automatiquement (après le délai) que lorsque la créatrice ouvre l'écran.
8. Élections : en cas d'égalité, le gagnant est choisi au hasard sans le dire.

---

## Ordre de correction proposé (après votre validation)

1. **Lot 1 – Bugs graves** : 1.1, 1.2, 1.9, 1.4, 1.7, 1.8. Corrections dans l'app, sans toucher à la base.
2. **Lot 2 – Argent et sécurité côté serveur** : 1.3, 1.5, 1.6, 2.1, 2.2. Il faudra coller un script SQL dans Supabase ; je vous expliquerai pas à pas.
3. **Lot 3 – Affichage mobile et vitesse** (sections 3 et 4).
4. **Lot 4 – Nouveau design de l'accueil** : la maquette que vous aurez choisie.

À chaque correction : test automatique sur Android et iPhone, captures avant/après, puis vérification par code-review.
