# CerbFinance - Multi-Vertical Business Management Demo

## Introduction

This demo showcases a comprehensive multi-vertical business management system using Cerbos for authorization, demonstrating how policy-driven access control can be implemented across different business domains including expenses, loans, claims, patients, and transactions. The application features a modern React frontend with dynamic use case selection, allowing users to switch between different business verticals while maintaining consistent authorization patterns across all modules.

## Architecture Overview

CerbFinance is built using modern technologies and demonstrates enterprise-grade authorization patterns:

- **Authentication**: KeyCloak as the Identity Provider with OIDC integration
- **Backend**: Node.js/Express with TypeScript, Prisma ORM, and PostgreSQL
- **Frontend**: React 19 with React Router v7, TypeScript, and Tailwind CSS v4
- **API Security**: Envoy API Gateway with custom Cerbos authorization filter
- **Database**: PostgreSQL with comprehensive multi-vertical data models
- **AI Components**: AI SDK, MCP SDK, OpenAI, ChromaDB
- **Authorization**:
  - Cerbos PDP connected to Hub for backend authorization
  - Cerbos Hub API for creating new policies programmatically
- **Monitoring**: Jaeger for distributed tracing, Prometheus for metrics, Grafana dashboards
- **Infrastructure**: Docker Compose for local development, Kubernetes for production

## Running Locally

To run the demo locally, follow these steps:

1. **Fork this repository**.

2. **Set up Cerbos Hub**:

   - Create a new workspace in Cerbos Hub.
   - Create two policy stores:
     - **System Policies**: Connect this store to the `cerbos/policies` directory in your forked repo using a GitHub integration.
     - **Tenant Policies**: Leave this store empty initially (the app will create policies programmatically).
       - Generate a Read & Write credential for this store and set the following values in your `.env` file:
         - `SERVER_CERBOS_HUB_CLIENT_ID`
         - `SERVER_CERBOS_HUB_CLIENT_SECRET`
         - `SERVER_CERBOS_HUB_STORE_ID`

3. **Create a deployment**:

   - Attach both policy stores (System and Tenant) to the deployment.
   - Generate a Read & Write credential for the deployment and update your `.env` file with:
     - `CERBOS_HUB_CLIENT_ID`
     - `CERBOS_HUB_CLIENT_SECRET`
     - `CERBOS_HUB_DEPLOYMENT_ID`

4. **Start the application stack**:

   - Run `make start` to launch all services (Gateway, PDP, Server, Client).

5. **Access the application**:
   - Open [http://localhost:9999](http://localhost:9999) to use the demo app via the local Envoy gateway.
   - Keycloak is available at [http://localhost:8080/](http://localhost:8080/).

> **Note**: The default password for all development accounts is `password`.

## Test Users

| Username | Role             | Department | Region | Description                    |
| -------- | ---------------- | ---------- | ------ | ------------------------------ |
| ian      | `ADMIN`          | IT         | NA     | Administrative access          |
| sally    | `USER`           | SALES      | EMEA   | Standard sales user            |
| mark     | `USER` `MANAGER` | SALES      | EMEA   | Sales manager in Europe        |
| sydney   | `USER`           | SALES      | NA     | Sales user in North America    |
| simon    | `USER` `MANAGER` | SALES      | NA     | Sales manager in North America |
| frank    | `USER`           | FINANCE    | EMEA   | Finance team member            |
| derek    | `USER` `MANAGER` | FINANCE    | EMEA   | Finance department manager     |

### Multi-Vertical Architecture

The application implements a sophisticated multi-tenant, multi-vertical architecture:

- **Shared Infrastructure**: Common authentication, authorization, and monitoring
- **Vertical-Specific Logic**: Tailored business logic for each domain (expenses, loans, claims, patients, transactions)
- **Consistent UI Patterns**: Reusable components across all verticals with contextual adaptations
- **Policy Isolation**: Separate but related authorization policies for each business domain
- **Dynamic Context Switching**: Users can switch between business verticals seamlessly

## Demo Scenarios

### 1. Multi-Vertical Authorization Demo

This scenario demonstrates how the same authorization infrastructure supports different business domains with tailored permissions and workflows.

#### Available Business Verticals

**🏦 Loans Management**

- **Purpose**: Loan application and approval processes
- **Demo Story**:
  - Login as Ian (Admin) to see all loan applications across regions
  - Switch to Frank (Finance User) to see regional loan restrictions and $10,000 approval limit
  - Test loan approval workflows with different user roles
  - Experience graduated approval limits: Finance users can approve up to $10,000, managers have unlimited approval

**📋 Claims Processing**

- **Purpose**: Insurance and medical claim processing
- **Demo Story**:
  - Login as Sally (Sales User) to view claims within her regional scope
  - See how claim visibility is filtered by department and region
  - Test claim approval workflows with $10,000 approval threshold for Finance users
  - Experience policy-driven access to sensitive claim information

**🏥 Patient Management**

- **Purpose**: Healthcare patient records and data management
- **Demo Story**:
  - Login as Derek (Finance Manager) to see how HIPAA-style restrictions apply
  - Experience role-based access to patient data with strict privacy controls
  - Test patient billing approval workflows with $10,000 threshold for Finance users
  - See how sensitive medical information is protected through policy layers

**💰 Financial Transactions**

- **Purpose**: Financial transaction monitoring and processing
- **Demo Story**:
  - Login as Simon (Sales Manager) to view transaction oversight capabilities
  - Experience transaction approval workflows with $10,000 threshold for Finance users
  - Test fraud detection and compliance features
  - See how transaction data is filtered by geographical and departmental permissions

#### Demo Steps

1. **Select Your Vertical**:

   - Visit the application and choose "Change Use Case"
   - Select any of the available business verticals
   - Notice how the UI adapts while maintaining consistent navigation

2. **Test Cross-Vertical Permissions**:

   - Login with different user roles (Ian, Sally, Frank, Derek, etc.)
   - Switch between verticals to see how permissions vary
   - Note that authorization policies are vertical-specific but share common patterns

3. **Experience Consistent Authorization**:
   - Each vertical implements the same authorization patterns: view, create, edit, approve, delete
   - Regional and departmental restrictions apply consistently across all verticals
   - AI features respect the same permission boundaries regardless of vertical

### 2. Policy Management Demo

This scenario demonstrates how role-based access controls work across different departments and how policy changes are tested and deployed.

#### Initial Setup

- **Focus**: Finance department permissions
- **Users**:
  - Frank: Finance department (User role)
  - Derek: Finance department (User + Manager roles)
- **Current Policy**: Finance users can approve transactions up to $10,000 across all verticals; managers have unlimited approval authority

#### Demo Steps

1. **Observe Current Behavior**:

   - Login as Frank and navigate to any high-value item (>$10,000) across any vertical
   - Note that Approve/Reject buttons aren't visible for amounts exceeding $10,000
   - ![](images/expense-frank.png)

   - Login as Derek and check the same item
   - Note the same behavior (buttons not visible for >$10,000 items)
   - ![](images/expense-derek.png)

   - The Audit Logs shows `view` permission is checked server-side while `approve` is verified client-side
   - ![alt text](images/audit-log.png)

2. **Update Business Logic**:

   - Requirement: Change the approval limit from $10,000 to $20,000
   - Edit any vertical policy (e.g., `cerbos/policies/resources/app/expenses/expense.yaml`) line 130:

     - Change `- expr: request.resource.attr.amount < 10000` to `- expr: request.resource.attr.amount < 20000`

   - **Note**: All verticals (expenses, loans, claims, patients, transactions) use the same $10,000 approval threshold

   - Before:
     ![Policy before](images/policy-before.png)

   - After:
     ![Policy after](images/policy-after.png)

   - Commit this change to the `main` branch and the policies will get uploaded to the Hub [System Policies](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/stores/85OEDWTVP8S1) store.

3. **Review Failed Tests**:

   - Check [build status](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/deployments/C0TLEV4XCTAP/builds) and observe test failure

   - ![alt text](images/failure.png)

   - Open the failed build and see the error

   - ![Build failed](images/build-failed.png)

4. **Fix Tests**:

   - Open `cerbos/policies/expenses_test.yaml` and update line 240 to `EFFECT_ALLOW`

   - Before:
     ![Test before](images/test-before.png)

   - After:
     ![Test after](images/test-after.png)

5. **Verify Deployment**:

   - Commit and push the changes
   - Check that [tests now pass](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/deployments/C0TLEV4XCTAP/builds)
   - ![Build pass](images/build-pass.png)

6. **Verify New Behavior**:
   - Reload the application and view `expense3` as both Derek and Frank
   - Both users should now be able to see and use the Approve/Deny buttons

### 3. AI-Enhanced Authorization Demo

This scenario shows how authorization logic extends to AI-powered features with secure, role-appropriate information retrieval.

#### Demo Steps

1. **Admin View (Unrestricted Access)**:

   - Login as Ian (Admin role)
   - Ask: "Which expenses need reviewing?"
   - Result: All expenses are included in the response
   - ![Admin AI View](images/ai-ian.png)

2. **Limited User View**:

   - Login as Sally (Sales User)
   - Ask the same question: "Which expenses need reviewing?"
   - Result: Only expenses Sally has permission to access are shown
   - ![User AI View](images/ai-sally.png)

3. **Understanding the Filters**:

   - Click "Data authorized" to see the Cerbos query plan filters
   - ![Authorization Filters](images/ai-sally-filter.png)

4. **Permission Boundaries**:
   - While still logged in as Sally
   - Ask: "which reports have been updated recently?"
   - Result: Request is rejected as Sally lacks report viewing permissions
   - ![Permission Denied](images/ai-sally-reports.png)

### 4. Custom Role Creation Demo

This scenario demonstrates creating and applying custom roles across the authorization infrastructure.

#### Demo Steps

1. **Create New Role**:

   - Login as Ian (Admin)
   - Navigate to Admin section
   - Click "Create New Role"
   - Name it "AUDITOR" and select appropriate permissions
   - ![Auditor Role Creation](images/auditor-role.png)

2. **System Updates**:

   - This process automatically:
     1. Creates a new [Role in KeyCloak](https://auth.demo.cerbos.io/admin/master/console/#/cerbfinance/clients/ba4496c1-398d-4938-98dd-244decd02ecb/roles)
     2. Creates a ROLE policy in the [Tenant Policy Store](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/stores/NJN5ZL8W5OPY/policies)

3. **Assign Role to User**:

   - Assign the AUDITOR role to Audrey
   - ![Role Assignment](images/audrey-role.png)

4. **Verify Changes**:

   - Check the [tenant policy store](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/stores/NJN5ZL8W5OPY/policies) to see the new policy
   - ![Policy Created](images/audit-role-policy.png)

   - Verify the role in [KeyCloak](https://auth.demo.cerbos.io/admin/master/console/#/cerbfinance/clients/ba4496c1-398d-4938-98dd-244decd02ecb/roles)
   - ![KeyCloak Roles](images/keycloak-roles.png)

   - Check the [deployment](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/deployments/C0TLEV4XCTAP/builds) for the new build
   - ![New Deployment](images/new-deployment-with-role.png)

5. **Test New Role**:
   - Login as Audrey and confirm she can view all expenses but not modify them

## Technical Architecture & Improvements

### Multi-Vertical Architecture Implementation

### Development Configuration Options

The application supports two Cerbos configurations:

**File-Based Configuration** (Default for Local Development):

- Policies loaded from `cerbos/policies/` directory
- No internet connection required
- Ideal for policy development and testing
- Configuration: `cerbos/config.yaml`

**Hub-Connected Configuration** (Production & Demo):

- Policies loaded from Cerbos Hub
- Real-time policy updates
- Production deployment ready
- Configuration: `cerbos/config-hub.yaml`

To switch between configurations, update the `docker-compose.dev.yaml` volume mount and environment variables.

## Deployed demo

### Endpoints

- **CerbFinance App**: https://cerbfinance.demo.cerbos.io/
- **KeyCloak Auth Server**: https://auth.demo.cerbos.io/

### Cerbos Hub Resources

- **Workspace**: [Hub Dashboard](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW)
- **Deployment**: [View Deployment](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/deployments/C0TLEV4XCTAP/overview)
- **Policy Stores**:
  - [System Policies](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/stores/85OEDWTVP8S1/policies)
  - [Tenant Policies](https://hub.cerbos.cloud/app/workspaces/71DX2L19A1RW/stores/NJN5ZL8W5OPY/policies)

## Development Workflow

### Common Development Commands

**Infrastructure:**

```bash
make dev          # Start infrastructure services only (PostgreSQL, KeyCloak, etc.)
make app-dev      # Start full development stack (infrastructure + app)
make start        # Start production-like environment
make reset        # Reset all containers and volumes
```

**Backend Development:**

```bash
cd app
pnpm install
pnpm lint                      # Lint using biome
pnpm lint:fix                  # Lint and fix errors
pnpm --filter server dev       # Development with hot reload
pnpm --filter server build     # Build TypeScript
pnpm --filter server test      # Run Jest tests
pnpm --filter server start     # Start server (uses tsx)
```

**Frontend Development:**

```bash
cd app
pnpm --filter client dev       # Development server on port 9990
pnpm --filter client build     # Build for production
pnpm --filter client typecheck # TypeScript type checking
pnpm --filter client start     # Serve built application
```

### Development Workflow

- **Policy Development**: Edit policies in `cerbos/policies/`, test locally with file-based config
- **Backend Changes**: Use `pnpm --filter server dev` for hot reload with TypeScript compilation
- **Frontend Changes**: React Router v7 provides fast refresh and type-safe routing
- **Database Changes**: Prisma handles migrations automatically in dev mode
- **Testing**: Run `pnpm --filter server test` for backend tests

### Environment Configuration

#### Environment Setup for Local Development

1. **Copy the example file:**

   ```bash
   cp .env.example .env
   ```

2. **Update Hub credentials:**

   - Obtain credentials from [Cerbos Hub](https://hub.cerbos.cloud)
   - Configure either deployment ID or store ID based on your setup

3. **Configure AI services (optional):**

   - Add OpenAI API key for AI features
   - Configure ChromaDB for vector storage (uses local instance by default)

4. **Verify database connection:**
   - Default uses local PostgreSQL from Docker Compose
   - Update `DATABASE_URL` if using external database

## Application Features

### Dynamic Use Case Selection

The application features a sophisticated use case picker that allows users to select their business context:

- **Seamless Switching**: Users can change between business verticals without losing authentication
- **Context Preservation**: Selected use case is preserved in session storage
- **Adaptive UI**: Navigation and permissions adapt to the selected vertical
- **Consistent Experience**: Same authorization patterns across all verticals

### Business Verticals

The application demonstrates authorization across five complete business domains:

**📝 Expenses**

- Complete CRUD operations with PostgreSQL backend
- Advanced approval workflows with $10,000 threshold for Finance users
- Regional and departmental access controls
- Full audit trail and AI integration

**🏦 Loans**

- Loan application and approval processes
- Risk-based authorization with $10,000 approval limit for Finance users
- Multi-stage approval workflows
- Compliance and regulatory reporting

**📋 Claims**

- Insurance and medical claim processing
- Privacy-focused authorization with $10,000 approval threshold
- Automated fraud detection workflows
- Provider network authorization

**🏥 Patients**

- Healthcare patient management with HIPAA-style controls
- Role-based access to medical records with $10,000 billing approval limit
- Consent-based data sharing
- Clinical workflow authorization

**💰 Transactions**

- Financial transaction monitoring and processing
- Real-time fraud detection with $10,000 approval threshold
- Compliance reporting and audit trails
- Cross-border transaction authorization

Each vertical showcases different authorization patterns while sharing common infrastructure, demonstrating how Cerbos scales across diverse business domains.

### AI-Enhanced Authorization

- **Vertical-Aware AI**: AI responses are contextualized to the selected business vertical
- **Permission-Aware Queries**: AI responses filtered based on user permissions within each vertical
- **Context-Aware Search**: ChromaDB integration for semantic search with authorization boundaries
- **Multi-LLM Support**: OpenAI and Ollama integration with consistent authorization
- **Model Context Protocol**: Structured AI interactions respecting policy boundaries across all verticals

### Advanced Authorization Features

- **Dynamic Role Management**: Create and assign custom roles through the admin interface
- **Cross-Vertical Policies**: Shared authorization patterns with vertical-specific adaptations
- **Real-Time Policy Updates**: Changes deploy automatically through Cerbos Hub
- **Comprehensive Testing**: Policy test suites ensure authorization correctness
- **Audit & Compliance**: Complete activity logging across all verticals
