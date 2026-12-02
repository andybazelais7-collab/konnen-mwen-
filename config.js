/* ============================================================================
   KONNEN MWEN — CONFIGURATION SUPABASE
   ============================================================================
   AVANT DE METTRE LE SITE EN LIGNE, REMPLIS LES 2 VALEURS CI-DESSOUS :

   1. Va sur https://supabase.com/dashboard et crée un projet gratuit
      (ou ouvre ton projet existant).
   2. Dans le projet : Settings → API, puis copie :
        - « Project URL »     → colle-la dans SUPABASE_URL ci-dessous
        - « anon public » key → colle-la dans SUPABASE_ANON_KEY ci-dessous
   3. Crée les 2 tables (SQL Editor) : `quizzes` et `scores`
      (le contrat exact des tables est rappelé en haut de app.js).

   NE METS JAMAIS la clé « service_role » ici : elle est secrète et donne
   un accès total à la base. Seule la clé publique « anon » va dans le
   code du site — c'est elle qui est faite pour ça.

   Tant que les 2 valeurs sont vides, le site fonctionne en « Mode démo » :
   les quiz sont enregistrés seulement sur l'appareil du visiteur
   (localStorage) et une bannière jaune l'indique clairement.
   Dès que tu remplis les valeurs, tout passe par Supabase et les quiz
   deviennent partageables avec tout le monde.
   ========================================================================== */

const CONFIG = {
  SUPABASE_URL: "https://dnxavchrhxbqwhrvphoh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_7_QAr9DcyziDwwFkjv-dHw_V4lo4FI7"
};
