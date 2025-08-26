# CarbonSync - SARS-Compliant Carbon Offset Platform

## Overview

CarbonSync is a secure B2B web application designed for South African corporates to purchase carbon offsets and obtain SARS-compliant COAS retirement certificates. The platform provides a complete solution for carbon tax compliance, featuring an integrated purchasing system, certificate generation, and comprehensive audit trails.

The application serves three primary user types: CFOs who purchase offsets and manage compliance, OPS personnel who handle inventory and allocation processes, and ADMINs who oversee the entire system. The platform generates tamper-evident PDF certificates with SHA-256 hashes for SARS tax submissions while maintaining complete regulatory compliance.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The client is built with React and TypeScript, utilizing Vite as the build tool. The UI framework is shadcn/ui with Tailwind CSS for styling, providing a consistent design system across all components. The application uses Wouter for client-side routing and TanStack Query for server state management. The architecture supports role-based rendering, automatically directing users to appropriate dashboards based on their permissions.

### Backend Architecture
The server is built on Express.js with TypeScript in ESM format. The architecture follows a layered approach with dedicated services for audit logging, registry integration, and certificate generation. Authentication is handled through Replit's OIDC system with session-based storage. Role-based access control (RBAC) middleware ensures proper authorization for different user types and company access patterns.

### Database Layer
The application uses Drizzle ORM with PostgreSQL for data persistence. The database schema supports multi-tenancy through company-user relationships, comprehensive audit logging, and complex business workflows for carbon credit allocation and retirement. Key tables include companies, users, projects, credit lots, orders, allocations, retirements, and certificates, all designed with proper foreign key relationships and constraints.

### Security Architecture
Security is implemented through multiple layers including session-based authentication, RBAC middleware, input validation with Zod schemas, and comprehensive audit logging. The system maintains dual-control mechanisms for critical operations like credit retirement and implements immutable audit trails for regulatory compliance. Certificate integrity is ensured through SHA-256 hashing.

### Integration Architecture
The platform integrates with external carbon registries through a mock service layer that simulates COAS registry API calls. The certificate service generates SARS-compliant PDF documents with proper metadata and hash verification. The audit service provides complete traceability for all system operations, supporting regulatory reporting requirements.

## External Dependencies

### Primary Dependencies
- **PostgreSQL Database**: Core data storage using Neon serverless for scalability
- **Replit Authentication**: OIDC-based user authentication and session management
- **Drizzle ORM**: Type-safe database operations with PostgreSQL dialect

### UI Framework
- **React + TypeScript**: Frontend framework with type safety
- **shadcn/ui + Radix**: Comprehensive UI component library
- **Tailwind CSS**: Utility-first CSS framework for styling
- **Lucide Icons**: Consistent iconography throughout the application

### Development Tools
- **Vite**: Fast build tool and development server
- **TanStack Query**: Server state management and caching
- **Wouter**: Lightweight client-side routing
- **Zod**: Runtime type validation for forms and API inputs

### Production Services
- **Express.js**: Web server framework
- **Session Storage**: PostgreSQL-based session persistence
- **File Storage**: Certificate storage with integrity verification
- **Worker Processes**: Background job processing for registry operations