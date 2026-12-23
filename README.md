# Marge

Budget personnel privé : entrez vos revenus et vos charges, Marge calcule votre **reste à vivre par jour** et le tient à jour à chaque dépense. Aucun compte, aucun serveur : tout reste dans le navigateur.

*A private budget tracker: enter your income and fixed costs, get what you can spend each day. No account, no server.*

## Fonctionnalités

- Simulateur de reste à vivre qui devient un vrai budget en un clic
- Saisie en une phrase avec `Ctrl K` (« café 4,50 hier »)
- Transactions, comptes, budgets par catégorie, objectifs, récurrences, rapports
- Import / export CSV et JSON, annulation
- Français et anglais, thème clair et sombre, PWA hors ligne

## Technique

React 19, Vite, JavaScript. Montants en centimes (entiers), schéma versionné avec migrations, graphiques SVG, tests Vitest et Playwright (dont axe-core).

```bash
npm ci
npm run dev        # développement
npm run lint && npm test && npm run build
npm run test:e2e   # nécessite: npx playwright install chromium
```

## Mettre en ligne sur Vercel

1. Poussez ce dossier sur GitHub.
2. Sur vercel.com : **Add New > Project**, importez le dépôt, puis **Deploy** (Vite est détecté automatiquement).

L'image de partage et ses URL sont configurées automatiquement au build.

Vos liens (GitHub, portfolio, LinkedIn) se modifient dans `src/config/author.js`.

## Limites connues

Pas de synchronisation entre appareils ni de connexion bancaire. Vider les données du navigateur efface le budget : exportez une sauvegarde.
