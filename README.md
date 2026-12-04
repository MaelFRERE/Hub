# My Hub
Lanceur d'applications, interface publique et administration par mot de passe. Les liens sont ouverts dans un nouvel onglet. Aucun projet prérempli.

## Render
1. Décompresser le ZIP et déposer son contenu dans un dépôt GitHub.
2. Créer un Web Service Node sur Render depuis ce dépôt. Build: `npm install`. Start: `npm start`.
3. Ajouter `ADMIN_PASSWORD` (mot de passe fort, au moins 12 caractères) et `NODE_ENV=production` dans Environment.
4. Créer ou connecter une base PostgreSQL persistante (Render ou Supabase) et mettre son URL de connexion dans `DATABASE_URL`. Pour Supabase utiliser une URL de pooler compatible avec le réseau du serveur. Respecter les paramètres TLS du fournisseur. Sans cette variable, le stockage local apps.json risque d'être effacé lors d'un redéploiement Render.
5. Déployer, ouvrir le lien, cliquer sur Administration puis Ajouter.

Le hub est public en lecture : ne pas ajouter de liens confidentiels. Le mot de passe protège les modifications, pas la consultation. Les applications liées conservent leurs propres mécanismes d'authentification. Les sessions expirent après 24 h ou au redémarrage du serveur. Une seule instance serveur recommandée.

## Local
Node 20+, `npm install`, puis `ADMIN_PASSWORD='un-mot-de-passe-fort' npm start` (PowerShell : `$env:ADMIN_PASSWORD='un-mot-de-passe-fort'; npm start`). Ouvrir http://localhost:3000. Sans DATABASE_URL, le fichier apps.json assure la persistance locale.


Trois raccourcis sont préchargés au premier démarrage (initial-apps.json). Les données déjà enregistrées ne sont pas écrasées. Pour ajouter des liens, utiliser le mode Administration puis Ajouter. Le troisième lien ouvre le tableau de bord Render, pas le site public.
