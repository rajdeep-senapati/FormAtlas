---
name: fitness-engineering
description: FormAtlas TypeScript standards, modular architecture, validation, security, privacy, deterministic calculations, testing, and maintainability guidelines.
---

# FormAtlas Engineering Standards

## 1. TypeScript & Modular Architecture
- **Strict TypeScript**: No `any` types; define explicit interfaces for domain models, props, and telemetry data.
- **Component Boundaries**: Keep UI primitives (`src/components/ui/`), layout shells (`src/components/layout/`), feature modules (`src/components/dashboard/`), and sample/domain data (`src/data/`) cleanly separated.
- **Server vs. Client**: Default to React Server Components. Only add `"use client"` when browser state or event handlers are genuinely required.

## 2. Deterministic Calculations & Data Integrity
- **Pure Functions**: All future fitness, volume, 1RM, and macro calculations must be pure, deterministic functions with explicit units (e.g., `kg`, `kcal`, `bpm`, `min`).
- **Sample Data Labelling**: Any placeholder or preview data must be clearly typed and labelled as sample data—never presented as live user telemetry.
- **No Fake Functionality**: Do not ship dead buttons or non-functional controls. Every interactive element must perform a real action (e.g., navigation, anchor scroll, or state toggle).

## 3. Validation, Security & Privacy
- **Input Validation**: Validate all external inputs and API payloads at boundaries (e.g., schema validation) before processing.
- **Privacy by Default**: Treat biometric, health, and training data as sensitive. Never log PII or health metrics to client consoles in production.
- **Minimal Dependencies**: Prefer native platform APIs, Next.js built-ins, and Tailwind CSS over heavy third-party packages.

## 4. Testing & Build Verification
- **Production Build Gate**: Every milestone must pass `npm run build` (including TypeScript type-checking and Turbopack bundling) with zero errors.
- **Responsive Verification**: Verify layouts across `320px`, `360px`, `393px`, `430px`, and desktop widths without horizontal overflow.
