# Instructions du dépôt

Avant toute revue d'architecture, création ou refactorisation de module, lire et appliquer [le skill de qualité d'architecture](.agents/skills/architecture-quality/SKILL.md). Il définit les critères durables de simplicité, lisibilité, structure, maintenabilité et pérennité de ce dépôt.

- Préserver les règles de domaine et les limites déjà documentées dans `docs/`.
- Garder `src/game` pur et indépendant de l'interface, du navigateur, de Supabase et des entrées/sorties.
- Faire passer les dépendances entre fonctionnalités par leur `index.ts` public; réserver les imports directs de pages au point de composition `src/App.tsx`.
- Centraliser la création du client Supabase et la lecture de sa configuration dans `src/lib/supabase.ts`.
- Préférer un module à interface petite et comportement utile; ne pas ajouter de couche, d'indirection ou de généralisation sans besoin concret.
- Tester le comportement à travers l'interface du module et protéger les règles d'architecture par `npm run test:architecture`.
