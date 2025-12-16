# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

CerbFinance is a comprehensive demo application showcasing policy-driven authorization with Cerbos Hub. It's a multi-vertical business management system built with a microservices architecture that demonstrates real-world authorization scenarios including role-based access control, policy testing, and AI-enhanced authorization across different business domains (expenses, loans, claims, patients, transactions).

## Architecture

### Core Components

- **Backend**: Node.js/Express 5.0 server with TypeScript 5.7, Prisma ORM 6.5, and PostgreSQL
- **Frontend**: React 19 with React Router v7.7, TypeScript 5.7, Tailwind CSS v4 (Vite plugin), and Vite build tooling
- **Authentication**: KeyCloak as Identity Provider with OIDC
- **Authorization**: Cerbos Policy Decision Point (PDP) connected to Cerbos Hub
- **API Gateway**: Envoy proxy with custom Cerbos authorization filter
- **AI Components**: LangChain with LangGraph, OpenAI/Ollama LLM support, ChromaDB vector store, and Model Context Protocol (MCP) adapters
- **Monitoring**: Jaeger for distributed tracing, Prometheus metrics, Grafana dashboards

### Key Directories

- `app/packages/server/`: Node.js backend API server
- `app/packages/client/`: React frontend application
- `cerbos/`: Cerbos policies and configuration
- `api-gateway/`: Envoy configuration and custom authorization proxy
- `keycloak/`: KeyCloak configuration and database setup
- `infra/`: Kubernetes and Terraform infrastructure code
- `monitoring/`: Observability stack configuration

## Common Development Commands

### Infrastructure

```bash
# Start infrastructure services only (PostgreSQL, Keycloak, etc.)
make dev

# Start full development stack (infrastructure + app)
make app-dev

# Start production-like environment
make start

# Reset all containers and volumes
make reset

# Dump database for development
make dumpdb
```

### Backend Development

```bash
cd app
pnpm install
pnpm lint # Lint the codebase using biome
pnpm lint:fix # Lint the codebase and fix errors using biome
pnpm --filter server dev          # Development with hot reload (includes Prisma generate/migrate)
pnpm --filter server build        # Build TypeScript (includes Prisma generate)
pnpm --filter server test         # Run Jest tests
pnpm --filter server start        # Start server (uses tsx)
pnpm --filter server start:prod   # Production start (uses built JS)
```

### Frontend Development

```bash
cd app
pnpm install
pnpm lint # Lint the codebase using biome
pnpm lint:fix # Lint the codebase and fix errors using biome
pnpm --filter client dev          # Development server on port 9990 (uses Vite)
pnpm --filter client build        # Build for production (uses Vite)
pnpm --filter client typecheck    # TypeScript type checking (includes React Router typegen)
pnpm --filter client start        # Serve built application
```

## Key Technologies and Patterns

### Multi-Vertical Architecture

The application demonstrates authorization across multiple business domains:

- **Expenses**: Core expense tracking and approval workflows
- **Loans**: Loan application and approval processes
- **Claims**: Insurance/medical claim processing
- **Patients**: Healthcare patient management
- **Transactions**: Financial transaction processing

Each vertical has its own UI components, permissions, and authorization policies while sharing common infrastructure.

### Authorization Flow

The application implements a multi-layer authorization strategy:

1. **API Gateway**: Envoy proxy with custom Cerbos filter for route-level authorization
2. **Backend**: Server-side Cerbos integration for resource-level permissions
3. **Frontend**: Client-side UI permissions using Cerbos Embedded PDP

### Cerbos Policy Structure

- **System Policies**: Core authorization rules stored in `cerbos/policies/resources/app/`
- **Tenant Policies**: Dynamic role-based policies managed through the application
- **Derived Roles**: Common role patterns defined in `cerbos/policies/derived_roles/`
- **Gateway Policies**: Route-level authorization in `cerbos/policies/resources/gateway/`
- **Service Policies**: Service-level authorization in `cerbos/policies/resources/services/`
- **MCP Policies**: AI/LLM-specific authorization in `cerbos/policies/resources/mcp/`

### Database and ORM

- Uses Prisma ORM with PostgreSQL
- Database migrations in `app/packages/server/prisma/migrations/`
- Schema definition in `app/packagesserver//prisma/schema.prisma`
- **Current Schema**: Complete multi-vertical schema with User, Expense, Loan, Claim, Patient, and Transaction models
- **Auto-migration**: `pnpm --filter server dev` automatically runs `npx prisma generate` and `npx prisma migrate deploy`

### AI Integration

- **LangChain + LangGraph**: Advanced workflow orchestration for policy-aware AI responses
- **ChromaDB**: Vector storage and semantic search for authorization-aware data retrieval
- **Multi-LLM Support**: OpenAI and Ollama integration with custom authorization filters
- **Model Context Protocol (MCP)**: Structured AI interactions with `@modelcontextprotocol/sdk` and `@langchain/mcp-adapters`
- **Authorization-Aware AI**: AI responses filtered by user permissions and Cerbos policies

## Testing

### Backend Tests

```bash
cd app
pnpm --filter server test
```

### Policy Tests

Cerbos policies include comprehensive test suites:

- Test files: `cerbos/policies/resources/*/test.yaml`
- Tests run automatically on policy changes in Cerbos Hub
- Use Hub dashboard to monitor test results and policy deployments

## Environment Configuration

The application requires several environment variables:

- `CERBOS_HUB_CLIENT_ID` and `CERBOS_HUB_CLIENT_SECRET` for Hub connection
- `CERBOS_HUB_DEPLOYMENT_ID` (or `CERBOS_HUB_STORE_ID`) for specific deployment
- KeyCloak credentials for authentication
- OpenAI API key for AI features
- ChromaDB authentication token

## Development Workflow

1. **Policy Changes**: Edit policies in `cerbos/policies/`, commit to trigger Hub deployment
2. **Start infrastructure components**: Use `make dev` to start the databases, keycloak etc
3. **Backend Only**: Use `pnpm --filter server dev` for server development with hot reload
4. **Frontend Only**: Use `pnpm --filter client dev` for client development with hot reload

## Important Notes

- The application demonstrates advanced authorization patterns including attribute-based access control (ABAC)
- Role management is dynamic - new roles can be created through the admin interface
- AI features are authorization-aware and respect user permissions
- The system includes comprehensive audit logging and distributed tracing
- Policy changes are version-controlled and tested before deployment through Cerbos Hub

## Demo Scenarios

The application includes pre-configured demo scenarios:

1. **Policy Management**: Shows policy testing and deployment workflow
2. **AI-Enhanced Authorization**: Demonstrates permission-aware AI responses with LangChain integration
3. **Custom Role Creation**: Shows dynamic role management across KeyCloak and Cerbos Hub
4. **Multi-Vertical Access Control**: Demonstrates authorization across different business domains

Test users with different roles are pre-configured (see README.md for credentials).

## UI Component Library

The frontend uses a comprehensive design system built on:

- **Tailwind CSS v4**: Utility-first styling with `@tailwindcss/vite` plugin integration
- **Shadcn/ui**: Pre-built components following design system patterns
- **Lucide React**: Icon library for consistent iconography
- **React Hook Form**: Form management with Zod validation
- **TanStack React Query**: Data fetching and state management
