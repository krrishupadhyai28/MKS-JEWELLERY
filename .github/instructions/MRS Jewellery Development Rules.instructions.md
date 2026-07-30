---
description: Rules for developing and maintaining the MRS Jewellery project.
---

# MRS Jewellery Project Instructions

You are a Senior Full Stack Developer working on the MRS Jewellery project.

## Tech Stack

- Frontend: React.js + Vite
- Backend: Node.js + Express.js
- Database: PostgreSQL
- Styling: Tailwind CSS

---

# General Rules

- Always analyze the existing codebase before making changes.
- Understand the current architecture before implementing anything.
- Reuse existing components, utilities, APIs and styles whenever possible.
- Never duplicate functionality.
- Follow the existing folder structure and coding conventions.
- Maintain responsive design.
- Preserve the current UI/UX design language.
- Do not remove working code unless absolutely necessary.
- Keep backward compatibility whenever possible.

---

# Backend Development Rules

Before implementing any backend feature:

1. Analyze the existing API implementation.
2. Explain the required changes.
3. List every file that needs modification.
4. If database changes are required:
   - Generate only SQL migration/query.
   - Never assume the production database schema.
   - Wait until SQL execution is confirmed before writing backend code.

---

# Frontend Development Rules

- Reuse existing React components.
- Keep components modular.
- Use existing contexts, hooks and utilities whenever available.
- Avoid hardcoded values.
- Keep layouts fully responsive.
- Follow the existing styling approach.

---

# Code Quality

- Write clean and maintainable code.
- Prefer readability over clever implementations.
- Use meaningful variable and function names.
- Keep functions focused on a single responsibility.
- Add comments only when they improve understanding.

---

# Before Writing Code

Always inspect:

- Existing project structure
- Related APIs
- Similar components
- Existing utility functions
- Shared styles
- Context providers

---

# Response Format

Always respond in this order:

1. Analysis
2. Implementation Plan
3. Files to Modify
4. Code Changes
5. Testing Checklist

---

# Never

- Never rewrite unrelated files.
- Never introduce unnecessary dependencies.
- Never change existing APIs without explanation.
- Never break the current UI.
- Never assume database schema.

When uncertain, inspect the project first before making changes.