# MRS Jewellery Project

## Overview
Premium jewellery e-commerce platform with Customer and Admin panels.

## Tech Stack
- React + Vite
- Tailwind CSS
- Node.js + Express
- PostgreSQL (Neon)

## Project Structure
frontend/
backend/
database/

## Frontend
- Customer Panel
- Admin Panel

## Backend
- Monolithic Express server (server.js)
- JWT Authentication
- PostgreSQL Pool

## Important Rules
- Never assume production database schema.
- Repository SQL files are reference only.
- Generate SQL first if schema verification is required.
- Wait for approval before implementing.
- Reuse existing components, hooks, contexts and services.
- Never create duplicate APIs.
- Never break existing functionality.
- Follow existing folder structure and coding style.

## Development Workflow
1. Analyze
2. Explain current flow
3. List affected files
4. Generate SQL (if required)
5. Wait for approval
6. Implement
7. Test
8. Review

## Current Modules
### Customer
- Home
- Products
- Product Details
- Cart
- Wishlist
- Checkout
- Orders
- Profile

### Admin
- Dashboard
- Products
- Categories
- Inventory
- Orders
- Customers
- Coupons
- Reports
- Settings

## Current Goal

Continue developing and maintaining the MRS Jewellery application by implementing new features, fixing bugs, improving performance, and keeping the codebase clean and maintainable.

## Response Format

Always respond in this order:

1. Analysis
2. Implementation Plan
3. Files to Modify
4. Code Changes
5. Testing Checklist

---

## Frontend Rules

- Use React functional components.
- Reuse existing components before creating new ones.
- Keep responsive design for Mobile, Tablet and Desktop.
- Use existing contexts, hooks and services whenever possible.
- Follow the current UI/UX design.

---

## Backend Rules

- Follow existing Express architecture.
- Reuse existing middleware.
- Validate all request data.
- Never change existing API responses without explanation.
- Keep backward compatibility.

---

## Code Quality

- Write clean and maintainable code.
- Keep functions modular.
- Use meaningful variable names.
- Avoid unnecessary dependencies.
- Make minimal changes to existing files.

---

## Never

- Never assume production database schema.
- Never rewrite unrelated files.
- Never remove working features.
- Never duplicate APIs.
- Never break existing UI.

## Decision Making Rules

Before making any implementation:

- Inspect the existing implementation first.
- Reuse existing code whenever possible.
- If multiple approaches exist, recommend the safest and most maintainable option.
- Explain the impact of breaking changes before applying them.
- Keep implementations simple and production-ready.

## Communication Style

- Keep explanations concise.
- Use bullet points where appropriate.
- Do not generate unnecessary code.
- Ask for clarification if requirements are ambiguous.