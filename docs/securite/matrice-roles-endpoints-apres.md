# Matrice rôle × route, « après » (EXT-130)

> État « après » la phase 2 (ADR-086), relevé le 16/11/2026 par les tests eux-mêmes ; l'état « avant » est dans [`matrice-roles-endpoints.md`](matrice-roles-endpoints.md).

## Services Python

`floorlight_auth.role_matrix` appelle chaque route protégée : 401 sans jeton, 403 exact pour chaque rôle sans la permission. Les permissions des rôles viennent de `role_permissions.json`, vérifié contre la base par `RolePermissionsFileIntegrationTest`.

| Service | Routes protégées vérifiées | Écarts |
|---|---|---|
| market-engine | 95 | 0 |
| ai-service | 41 | 0 |
| risk-lab | 49 | 0 |

## core-api

Généré par `EndpointRoleMatrixIntegrationTest`. « permis » : écriture permise, jamais appelée par le test.

| Route | Permission (l'une suffit) | Visiteur | TRADER | INSTRUCTOR | ANALYST | ADMIN |
|---|---|---|---|---|---|---|
| `GET /api/v1/academy/assistant` | academy:learn | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/academy/assistant/questions` | academy:learn | 401 | permis | permis | permis | permis |
| `GET /api/v1/admin/announcements` | announcements:send | 401 | 403 | 403 | 403 | 200 |
| `POST /api/v1/admin/announcements` | announcements:send | 401 | 400 | 400 | 400 | permis |
| `GET /api/v1/admin/audit-logs` | audit:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/audit-logs/actions` | audit:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/audit-logs/export` | audit:read | 401 | 403 | 403 | 403 | 200 |
| `POST /api/v1/admin/audit-logs/verification` | audit:verify | 401 | 403 | 403 | 403 | permis |
| `GET /api/v1/admin/client-performances` | statistics:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/client-performances/{clientId}` | statistics:read | 401 | 403 | 403 | 403 | 404 |
| `GET /api/v1/admin/game-room/players` | game_room:manage | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/learning-content/catalogue` | learning_content:manage | 401 | 403 | 200 | 403 | 200 |
| `PUT /api/v1/admin/learning-content/courses/{level}` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `PUT /api/v1/admin/learning-content/exercises/{code}` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/admin/learning-content/exercises/{code}/archive` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `POST /api/v1/admin/learning-content/exercises/{code}/restore` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `GET /api/v1/admin/learning-content/lessons` | learning_content:manage | 401 | 403 | 200 | 403 | 200 |
| `POST /api/v1/admin/learning-content/lessons` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `GET /api/v1/admin/learning-content/lessons/{slug}` | learning_content:manage | 401 | 403 | 404 | 403 | 404 |
| `PUT /api/v1/admin/learning-content/lessons/{slug}` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/archive` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/exercises` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/move` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/publish` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/questions` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `PUT /api/v1/admin/learning-content/lessons/{slug}/questions/{position}` | learning_content:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/admin/learning-content/lessons/{slug}/questions/{position}/archive` | learning_content:manage | 401 | 403 | permis | 403 | permis |
| `GET /api/v1/admin/permissions` | user:read | 401 | 403 | 403 | 403 | 200 |
| `POST /api/v1/admin/result-owners` | results:read | 401 | 400 | 400 | 400 | permis |
| `POST /api/v1/admin/role-previews/{role}` | user:read | 401 | 403 | 403 | 403 | permis |
| `GET /api/v1/admin/roles` | user:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/statistics` | statistics:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/statistics/arena` | statistics:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/statistics/dali` | statistics:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/supervision` | supervision:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/users` | user:read | 401 | 403 | 403 | 403 | 200 |
| `POST /api/v1/admin/users` | user:manage | 401 | 400 | 400 | 400 | permis |
| `POST /api/v1/admin/users/bulk-actions` | user:manage | 401 | 400 | 400 | 400 | permis |
| `GET /api/v1/admin/users/export` | user:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/users/summary` | user:read | 401 | 403 | 403 | 403 | 200 |
| `GET /api/v1/admin/users/{userId}` | user:read | 401 | 403 | 403 | 403 | 404 |
| `POST /api/v1/admin/users/{userId}/deletion` | user:manage | 401 | 400 | 400 | 400 | permis |
| `PUT /api/v1/admin/users/{userId}/display-name` | user:manage | 401 | 400 | 400 | 400 | permis |
| `POST /api/v1/admin/users/{userId}/invitation` | user:manage | 401 | 403 | 403 | 403 | permis |
| `POST /api/v1/admin/users/{userId}/password-reset` | user:manage | 401 | 403 | 403 | 403 | permis |
| `PUT /api/v1/admin/users/{userId}/roles` | user:manage | 401 | 400 | 400 | 400 | permis |
| `DELETE /api/v1/admin/users/{userId}/sessions` | user:manage | 401 | 403 | 403 | 403 | permis |
| `PUT /api/v1/admin/users/{userId}/status` | user:manage | 401 | 400 | 400 | 400 | permis |
| `POST /api/v1/admin/users/{userId}/totp-reset` | user:manage | 401 | 403 | 403 | 403 | permis |
| `POST /api/v1/admin/users/{userId}/unlock` | user:manage | 401 | 403 | 403 | 403 | permis |
| `GET /api/v1/arena/game-room/leaderboard` | competition:manage, game_room:manage, game_room:play | 401 | 200 | 200 | 403 | 200 |
| `GET /api/v1/arena/guide` | arena:compete, competition:manage | 401 | 200 | 200 | 403 | 200 |
| `GET /api/v1/competitions` | arena:compete, competition:manage | 401 | 200 | 200 | 403 | 200 |
| `POST /api/v1/competitions` | competition:manage | 401 | 400 | permis | 400 | permis |
| `GET /api/v1/competitions/{competitionId}` | arena:compete, competition:manage | 401 | 404 | 404 | 403 | 404 |
| `PUT /api/v1/competitions/{competitionId}` | competition:manage | 401 | 400 | permis | 400 | permis |
| `POST /api/v1/competitions/{competitionId}/archive` | competition:manage | 401 | 403 | permis | 403 | permis |
| `POST /api/v1/competitions/{competitionId}/entries` | arena:compete, order:place | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/competitions/{competitionId}/leaderboard` | arena:compete, competition:manage | 401 | 404 | 404 | 403 | 404 |
| `GET /api/v1/courses` | academy:learn | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/courses/{level}/evaluations` | academy:learn | 401 | permis | permis | permis | permis |
| `GET /api/v1/dali/conversations` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `DELETE /api/v1/dali/conversations/{conversationId}` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/dali/conversations/{conversationId}` | compte connecté | 401 | 404 | 404 | 404 | 404 |
| `PATCH /api/v1/dali/conversations/{conversationId}` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/dali/questions` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/dali/questions/stream` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/dali/suggestions` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/evaluations/{attemptId}/answers` | academy:learn | 401 | permis | permis | permis | permis |
| `GET /api/v1/executions` | portfolio:manage | 401 | 200 | 403 | 403 | 200 |
| `POST /api/v1/exercises/{code}/checks` | academy:learn | 401 | permis | permis | permis | permis |
| `GET /api/v1/learners` | learner_progress:read | 401 | 403 | 200 | 403 | 200 |
| `GET /api/v1/learners/overview` | learner_progress:read | 401 | 403 | 200 | 403 | 200 |
| `GET /api/v1/learners/{userId}/learning-progress` | learner_progress:read | 401 | 403 | 404 | 403 | 404 |
| `GET /api/v1/lessons/{slug}` | academy:learn | 401 | 404 | 404 | 404 | 404 |
| `GET /api/v1/lessons/{slug}/exercises` | academy:learn | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/lessons/{slug}/quiz` | academy:learn | 401 | 404 | 404 | 404 | 404 |
| `POST /api/v1/lessons/{slug}/quiz/attempts` | academy:learn | 401 | permis | permis | permis | permis |
| `POST /api/v1/lessons/{slug}/read` | academy:learn | 401 | permis | permis | permis | permis |
| `GET /api/v1/live-strategies` | portfolio:manage | 401 | 200 | 403 | 403 | 200 |
| `POST /api/v1/live-strategies` | portfolio:manage | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/live-strategies/{strategyId}` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/live-strategies/{strategyId}/stop` | portfolio:manage | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/me` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `PATCH /api/v1/me` | compte connecté | 401 | permis | permis | permis | permis |
| `DELETE /api/v1/me/avatar` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/avatar` | compte connecté | 401 | 204 | 204 | 204 | 204 |
| `PUT /api/v1/me/avatar` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/avatar/gallery` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `PUT /api/v1/me/avatar/gallery` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/avatar/image` | compte connecté | 401 | 404 | 404 | 404 | 404 |
| `GET /api/v1/me/challenges` | arena:compete | 401 | 200 | 403 | 403 | 200 |
| `DELETE /api/v1/me/dashboard` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/dashboard` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `PUT /api/v1/me/dashboard` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/deletion` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/email-change` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/export` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/me/external-identities` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `DELETE /api/v1/me/external-identities/{linkId}` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/external-identities/{provider}/start` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/learning-progress` | academy:learn | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/me/notification-preferences` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `PUT /api/v1/me/notification-preferences` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/notifications` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/me/notifications/read-all` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/notifications/unread-count` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/me/notifications/{notificationId}/read` | compte connecté | 401 | permis | permis | permis | permis |
| `PUT /api/v1/me/password` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/permissions` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/me/preferences` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `PUT /api/v1/me/preferences` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/price-alerts` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `POST /api/v1/me/price-alerts` | compte connecté | 401 | permis | permis | permis | permis |
| `DELETE /api/v1/me/price-alerts/{alertId}` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/saved-views` | compte connecté | 401 | 403 (permission de l'écran demandé) | 403 (permission de l'écran demandé) | 403 (permission de l'écran demandé) | 200 |
| `POST /api/v1/me/saved-views` | compte connecté | 401 | permis | permis | permis | permis |
| `DELETE /api/v1/me/saved-views/{viewId}` | compte connecté | 401 | permis | permis | permis | permis |
| `DELETE /api/v1/me/sessions` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/sessions` | compte connecté | 401 | 200 | 200 | 200 | 200 |
| `DELETE /api/v1/me/sessions/{sessionId}` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/totp/disable` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/totp/enable` | compte connecté | 401 | permis | permis | permis | permis |
| `POST /api/v1/me/totp/setup` | compte connecté | 401 | permis | permis | permis | permis |
| `GET /api/v1/me/watchlist` | market:read | 401 | 200 | 200 | 200 | 200 |
| `DELETE /api/v1/me/watchlist/{symbol}` | market:read | 401 | permis | permis | permis | permis |
| `PUT /api/v1/me/watchlist/{symbol}` | market:read | 401 | permis | permis | permis | permis |
| `GET /api/v1/orders` | order:place | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/orders` | order:place | 401 | permis | 400 | 400 | permis |
| `POST /api/v1/orders/preview` | order:place | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/orders/{orderId}` | order:place | 401 | 404 | 403 | 403 | 404 |
| `PATCH /api/v1/orders/{orderId}` | order:place | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/orders/{orderId}/analysis` | order:place | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/orders/{orderId}/cancel` | order:place | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/orders/{orderId}/executions` | order:place | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios` | portfolio:manage | 401 | 200 | 403 | 403 | 200 |
| `POST /api/v1/portfolios` | portfolio:manage | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/portfolios/{portfolioId}` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `PATCH /api/v1/portfolios/{portfolioId}` | portfolio:manage | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/portfolios/{portfolioId}/allocation` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/debrief` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/performance` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/positions` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/portfolios/{portfolioId}/rebalance-previews` | order:place | 401 | permis | 400 | 400 | permis |
| `POST /api/v1/portfolios/{portfolioId}/rebalances` | order:place | 401 | permis | 400 | 400 | permis |
| `POST /api/v1/portfolios/{portfolioId}/reset` | portfolio:manage | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/portfolios/{portfolioId}/risk` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/risk-alerts` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/portfolios/{portfolioId}/risk-alerts/{alertId}/acknowledgement` | portfolio:manage | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/portfolios/{portfolioId}/risk-light` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/risk-limits` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `PUT /api/v1/portfolios/{portfolioId}/risk-limits` | portfolio:manage | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/portfolios/{portfolioId}/risk-snapshots` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `GET /api/v1/portfolios/{portfolioId}/transactions` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
| `POST /api/v1/portfolios/{portfolioId}/visits` | portfolio:manage | 401 | permis | 403 | 403 | permis |
| `POST /api/v1/portfolios/{portfolioId}/weekly-report` | portfolio:manage | 401 | permis | 403 | 403 | permis |
| `POST /api/v1/pre-trade-checks` | order:place | 401 | permis | 400 | 400 | permis |
| `GET /api/v1/protections` | order:place | 401 | 404 | 403 | 403 | 404 |
| `PUT /api/v1/protections` | order:place | 401 | permis | 400 | 400 | permis |
| `DELETE /api/v1/protections/{protectionId}` | order:place | 401 | permis | 403 | 403 | permis |
| `GET /api/v1/quotes` | market:read | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/quotes/movers` | market:read | 401 | 200 | 200 | 200 | 200 |
| `GET /api/v1/quotes/{symbol}` | market:read | 401 | 404 | 404 | 404 | 404 |
| `GET /api/v1/weekly-reports` | portfolio:manage | 401 | 200 | 403 | 403 | 200 |
| `GET /api/v1/weekly-reports/{reportId}/report.pdf` | portfolio:manage | 401 | 404 | 403 | 403 | 404 |
