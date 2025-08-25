# Overview

Stifler Hogares is a financial reconciliation application for households that enables families to upload bank statements (PDFs/CSVs) from various sources including national credit cards, international credit cards, checking accounts, and lines of credit. The application automatically categorizes transactions, provides consolidated reporting, and allows users to manage expense categorization through an interactive dashboard.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: TailwindCSS with CSS variables for theming
- **State Management**: TanStack Query for server state management
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod schema validation

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM for type-safe database operations
- **File Processing**: Multer for handling PDF/CSV uploads with 10MB file size limits
- **Session Management**: Express sessions with PostgreSQL storage using connect-pg-simple

## Database Design
- **Primary Database**: PostgreSQL with Neon serverless hosting
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Key Tables**:
  - Users (Replit authentication integration)
  - Households and household members
  - Accounts (different financial sources)
  - Statements (uploaded files)
  - Transactions (parsed financial data)
  - Merchant dictionary (categorization rules)
  - Sessions (authentication state)

## Authentication System
- **Provider**: Replit OpenID Connect (OIDC) integration
- **Strategy**: Passport.js with custom OIDC strategy
- **Session Storage**: PostgreSQL-backed sessions with 7-day TTL
- **Security**: HTTP-only cookies, secure flag enabled, CSRF protection

## File Processing Pipeline
- **Upload Handling**: Multer middleware with file type validation (PDF/CSV only)
- **Storage**: Temporary local storage in uploads directory
- **Processing**: Server-side parsing of bank statements with automatic transaction extraction
- **Categorization**: Merchant dictionary for automatic L1/L2 category assignment

## Data Flow Architecture
- **Upload Flow**: File upload → parsing → transaction extraction → categorization → storage
- **Categorization Flow**: Pattern matching against merchant dictionary with fallback to manual categorization
- **Reporting Flow**: Aggregated queries with filters for household, time period, category, and person
- **Real-time Updates**: TanStack Query for optimistic updates and cache invalidation

## Component Architecture
- **Layout Components**: Navigation with household selection, responsive mobile menu
- **Page Components**: Dashboard, Upload, Categories, Reports with dedicated functionality
- **UI Components**: Reusable Shadcn/ui components with consistent theming
- **Modal Components**: Transaction editing, household creation with form validation

# External Dependencies

## Database Services
- **Neon Serverless PostgreSQL**: Primary database hosting with connection pooling
- **WebSocket Support**: Real-time database connections via ws library

## Authentication Services
- **Replit OIDC**: OpenID Connect provider for user authentication
- **Session Store**: PostgreSQL-backed session management

## UI Libraries
- **Radix UI**: Headless component primitives for accessibility
- **Lucide React**: Icon library for consistent iconography
- **Recharts**: Chart library for financial reports and data visualization

## Development Tools
- **Vite**: Build tool with HMR and development server
- **TypeScript**: Type safety across client and server
- **ESBuild**: Production bundling for server-side code
- **Replit Integration**: Development environment with cartographer and error modal plugins

## File Processing
- **Multer**: Multipart form data handling for file uploads
- **PDF/CSV Parsers**: Server-side processing of financial statements

## Validation & Forms
- **Zod**: Runtime type validation and schema definition
- **React Hook Form**: Form state management with validation integration