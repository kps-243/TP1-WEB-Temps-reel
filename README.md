# Suivi de commandes en direct (SSE)

TP noté 1 de Web Temps Réel : une boutique en ligne dont la page de suivi se met à jour en direct grâce aux Server-Sent Events.

**Dépôt Git :** https://github.com/kps-243/TP1-WEB-Temps-reel

## Lancement

Docker est le seul prérequis.

```bash
docker compose up --build -d
```

L'application répond sur http://localhost:3000.

- Page de suivi : http://localhost:3000/track.html?id=1
- Flux SSE global : http://localhost:3000/api/events

La base JsonDB est écrite dans `./data/db.json`, monté en volume : les données survivent à `docker compose down` puis `up`. Pour repartir des données initiales, supprimez `data/db.json` puis lancez `docker compose restart`.

**Stack :** Node.js 22, Express 5, TypeScript strict (sans `any`), node-json-db. Les SSE sont codés à la main.

## Données initiales

Utilisateurs :

- 1 : Alice Martin (`alice`)
- 2 : Bob Durand (`bob`)

Produits, avec leur stock initial :

- 1 : Clavier mécanique (10)
- 2 : Souris sans fil (5)
- 3 : Écran 27 pouces (3)

## API REST

Toutes les routes sont préfixées par `/api`. Les corps de requête et de réponse sont en JSON. Chaque refus renvoie `{ "error": "message" }`.

### GET /api/users

Liste des utilisateurs.

- 200 : tableau de `User`

### GET /api/products

Liste des produits et de leur stock.

- 200 : tableau de `Product`

### GET /api/orders

Liste des commandes, y compris les commandes annulées.

- 200 : tableau de `Order`

### GET /api/orders/:id

Détail d'une commande.

- 200 : la commande
- 400 : identifiant invalide (pas un entier strictement positif)
- 404 : commande introuvable

### POST /api/orders

Crée une commande avec le statut `preparing` et diminue le stock du produit de `quantity`.

```json
{ "userId": 1, "productId": 2, "quantity": 3 }
```

- 201 : commande créée ; la réponse contient la commande
- 400 : corps absent, JSON invalide, ou champ manquant ou invalide (`userId`, `productId` et `quantity` doivent être des entiers strictement positifs)
- 404 : utilisateur ou produit introuvable
- 409 : stock insuffisant

### PATCH /api/orders/:id/status

Fait avancer une commande d'un statut, ou l'annule.

```json
{ "status": "shipped" }
```

Transitions autorisées (une seule étape à la fois, sans retour en arrière) :

```
preparing ──> shipped ──> delivered
    │
    └──> cancelled   (le stock est rendu au produit)
```

`shipped → delivered` se fait **automatiquement 20 secondes après l'expédition**. Cette transition reste aussi possible manuellement.

- 200 : statut modifié ; la réponse contient la commande
- 400 : identifiant invalide, corps absent, ou `status` différent de `preparing`, `shipped`, `delivered` et `cancelled`
- 404 : commande introuvable
- 409 : transition interdite (retour en arrière, saut d'étape, ou annulation d'une commande qui n'est plus en préparation)

### GET /api/events

Flux SSE global : tous les événements de commande et de stock.

- 200 : flux `text/event-stream`

### GET /api/orders/:id/events

Flux SSE d'une seule commande, utilisé par la page de suivi.

- 200 : flux `text/event-stream`
- 400 : identifiant invalide
- 404 : commande introuvable

### Exemples

```bash
curl -X POST localhost:3000/api/orders -H "Content-Type: application/json" \
     -d '{"userId":1,"productId":1,"quantity":2}'

curl -X PATCH localhost:3000/api/orders/1/status -H "Content-Type: application/json" \
     -d '{"status":"shipped"}'

curl -N localhost:3000/api/events
```

## Événements SSE

Événements de commande, dont les données sont un objet `Order`. Ils sont envoyés sur le flux global et sur le flux de la commande concernée :

- `order-created` : création d'une commande
- `order-status-changed` : expédition, puis livraison manuelle ou automatique
- `order-cancelled` : annulation

Événement de stock, dont les données sont un objet `Product`. Il est envoyé sur le flux global uniquement :

- `stock-changed` : variation de stock, à la création ou à l'annulation d'une commande

Le flux `/api/orders/:id/events` ne reçoit que les événements de sa commande. **Le tri est fait par le serveur :** chaque abonné est enregistré avec l'identifiant de la commande qu'il suit, et le serveur n'écrit que dans les connexions concernées. Un abonné est retiré de la liste dès que sa connexion se ferme (onglet fermé ou changement de page).

## Avancement

Exigences terminées :

- F1 : 3 produits, 2 utilisateurs, persistance JsonDB
- F2 : création de commande validée, contrôle du stock
- F3 : transitions de statut sans retour en arrière
- F4 : annulation en préparation et restitution du stock
- F5 : livraison automatique 20 s après l'expédition
- F6 : API REST, codes d'erreur, documentation
- F7 : événements SSE nommés, commandes et stock distincts
- F8 : abonnés retirés à la déconnexion
- F9 : page de suivi en direct
- F10 : tri des événements par le serveur

Bonus terminés :

- B3 : délai de reconnexion de 5 s (champ `retry: 5000` envoyé à l'ouverture de chaque flux)
- B4 : maintien de la connexion derrière un proxy (commentaire SSE `: heartbeat` envoyé toutes les 15 s à chaque abonné)

Bonus non faits :

- B1 : rattrapage des événements manqués
- B2 : fin du flux une fois la commande livrée ou annulée

## Choix techniques et limites

- **Livraison après un redémarrage :** les minuteurs de livraison vivent en mémoire. Au démarrage, le serveur reprogramme la livraison de chaque commande encore `shipped`. Le type `Order` imposé n'ayant pas de date d'expédition, le délai repart alors de 20 s.
- **node-json-db est fixé en version 2.5.0 :** la version 2.6.2 utilise des imports `#/...` que Node 22 refuse (`ERR_INVALID_MODULE_SPECIFIER`).
- **Code 404 pour un client ou un produit inexistant** dans le corps de `POST /orders` : on aurait aussi pu choisir 422.
