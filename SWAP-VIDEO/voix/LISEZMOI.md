# Les enregistrements de la voix off

Déposez ici un fichier par phrase, nommé avec l'identifiant de la scène. Le texte de chaque phrase est dans `../voix-off.md`.

`finale-intro`, `finale-accueil`, `finale-profil`, `finale-apercu`, `finale-pistes`, `finale-barometre`, `finale-pros`, `finale-profs`, `finale-donnees`, `finale-fin`

Les formats .m4a (dictaphone de l'iPhone), .mp3 et .wav conviennent.

Ensuite, depuis `../projet` : `node scripts/importer-voix.mjs`. Le script coupe les blancs, égalise le volume et recale la vidéo. Il reste à lancer le rendu (voir `../projet/README.md`).
