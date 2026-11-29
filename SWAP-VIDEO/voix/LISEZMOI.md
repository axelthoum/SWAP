# Les enregistrements de la voix off (Rayan et Axel)

La vidéo est un **dialogue** : Rayan et Axel parlent à tour de rôle, en répliques courtes.
La liste exacte des fichiers de chacun, avec le texte et la durée visée de chaque réplique, est dans **`../voix-off.md`**.

- Rayan (18 répliques) : `finale-02-rayan`, `finale-04-rayan`, `finale-06-rayan`, `finale-09-rayan`, `finale-11-rayan`, `finale-13-rayan`, `finale-15-rayan`, `finale-17-rayan`, `finale-19-rayan`, `finale-21-rayan`, `finale-23-rayan`, `finale-25-rayan`, `finale-27-rayan`, `finale-29-rayan`, `finale-31-rayan`, `finale-33-rayan`, `finale-35-rayan`, `finale-37-rayan`.
- Axel (19 répliques) : `finale-01-axel`, `finale-03-axel`, `finale-05-axel`, `finale-07-axel`, `finale-08-axel`, `finale-10-axel`, `finale-12-axel`, `finale-14-axel`, `finale-16-axel`, `finale-18-axel`, `finale-20-axel`, `finale-22-axel`, `finale-24-axel`, `finale-26-axel`, `finale-28-axel`, `finale-30-axel`, `finale-32-axel`, `finale-34-axel`, `finale-36-axel`.
- Un fichier par réplique, nommé exactement ainsi, par exemple `finale-09-rayan.m4a` (`09-rayan.m4a` marche aussi).
  Formats acceptés : .m4a (dictaphone de l'iPhone), .mp3, .wav.
- Quelques répliques ne servent qu'à une version (A « Immersion » ou B « Démo appli détaillée ») : c'est indiqué dans `../voix-off.md`.
- On peut enregistrer petit à petit : une réplique absente garde la voix provisoire (synthèse Windows).

Déposez les fichiers ici, puis, depuis `../projet` :

```sh
node scripts/importer-voix.mjs
```

Le script coupe les blancs, égalise le volume (-16 LUFS) et recale les deux versions sur vos voix.
Il reste à lancer les rendus (voir `../projet/README.md`).
