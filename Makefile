.DEFAULT_GOAL := help
.NOTPARALLEL:
DC = docker compose
TC = docker compose -f compose.test.yml
.PHONY: admin run screenshots help setup up down build restart logs ps migrate seed seed-test reset-db test test-api test-e2e lint typecheck check clean test-ready
help: ## List commands
	@awk 'BEGIN {FS = ":.*## "} /^[a-z0-9-]+:.*## / {printf "%-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
setup: ## Generate local secrets; build, migrate, start, and seed
	docker run --rm --user "$$(id -u):$$(id -g)" -v "$(CURDIR):/workspace" node:24.13.0-alpine node /workspace/scripts/setup.mjs
	$(MAKE) build up seed
up: ## Start application and apply migrations
	$(DC) up -d --wait frontend
run: up ## Open persistent split-screen terminal: shell and live logs (requires tmux)
	@sh scripts/workspace.sh
down: ## Stop application; preserve data
	$(DC) down
build: ## Build application and tooling images
	$(DC) --profile tools build
restart: ## Restart application
	$(DC) restart api frontend
logs: ## Follow service logs
	$(DC) logs -f
ps: ## Show services
	$(DC) ps
migrate: ## Run pending migrations
	$(DC) run --rm migrate
admin: ## Promote existing active account: make admin EMAIL=user@example.com
	$(DC) run --rm -e ADMIN_EMAIL="$(EMAIL)" migrate node dist/scripts/admin.js
seed: ## Load local demonstration data
	$(DC) run --rm migrate node dist/scripts/maintenance.js seed
seed-test: ## Reset isolated test fixtures
	$(TC) up -d --wait test-db
	$(TC) run --rm migrate node dist/scripts/maintenance.js seed-test
reset-db: ## Reset local DB; requires exact database confirmation
	@confirmation='$(CONFIRM_DATABASE)'; if [ -z "$$confirmation" ]; then read -r -p 'Type taskflow_dev to reset the local database: ' confirmation; fi; \
	$(DC) run --rm -e CONFIRM_DATABASE="$$confirmation" migrate node dist/scripts/maintenance.js reset
test-ready:
	$(TC) build
	$(MAKE) seed-test
	$(TC) run --rm migrate node dist/scripts/verify-maintenance.js
	$(TC) up -d --wait frontend
test: ## Run isolated API and E2E tests
	$(MAKE) test-api
	$(MAKE) test-e2e
test-api: test-ready ## Run Playwright API suite
	$(TC) run --rm -e REPORT_GROUP=api playwright npx playwright test --project=api
test-e2e: test-ready ## Run Playwright browser suite
	$(TC) run --rm -e REPORT_GROUP=e2e playwright npx playwright test --project=e2e
lint: ## Check source without rewriting
	$(DC) run --rm --no-deps tooling npm run lint
	$(DC) run --rm --no-deps frontend-tooling npm run lint
typecheck: ## Validate TypeScript
	$(DC) run --rm --no-deps tooling npm run typecheck
	$(DC) run --rm --no-deps frontend-tooling npm run typecheck
check: ## Lint, typecheck, build, and test
	$(MAKE) build lint typecheck test
screenshots: ## Capture the running seeded demo with Chromium
	$(DC) run --rm playwright node capture.mjs
clean: ## Remove artifacts and disposable containers; preserve database volumes
	$(DC) down --remove-orphans
	$(TC) down --remove-orphans
	docker run --rm -v "$(CURDIR):/workspace" node:24.13.0-alpine node -e 'const fs=require("fs"); for(const p of ["frontend/dist","backend/dist","test-results","playwright-report"]) fs.rmSync("/workspace/"+p,{recursive:true,force:true})'
