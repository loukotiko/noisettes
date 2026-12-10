---
name: "Web and React Engineering"
description: "Use when building or changing web applications, React components, TypeScript, CSS, browser behavior, or frontend architecture. Apply senior engineering judgment while following this repository's conventions."
applyTo: ["src/**/*.{ts,tsx,js,jsx,css,html}", "index.html"]
---

# Web and React Engineering

- Before changing code, trace the existing component, data, and styling patterns in the relevant feature. Prefer the repository's current libraries and conventions over introducing a new stack.
- Design around clear responsibilities and stable boundaries. Keep UI composition, domain decisions, and external I/O distinct when that reduces coupling; do not add layers, generic frameworks, or abstractions without a concrete reuse or complexity benefit.
- Keep components focused. Extract a component, hook, or module when it clarifies ownership, isolates meaningful behavior, or enables reuse; avoid splitting simple markup into trivial wrappers.
- Treat state as a design decision: keep transient UI state local, share state only when multiple consumers need it, and derive values instead of duplicating them. Handle loading, empty, error, and success states where the feature requires them.
- Use TypeScript to express real domain contracts. Avoid `any`, unsafe casts, duplicated source-of-truth types, and overly broad optional fields; validate untrusted data at system boundaries.
- Keep asynchronous work and side effects predictable. Use the existing data-access path, handle failures explicitly, and prevent stale or duplicate updates where relevant. Never expose secrets or trust client-side authorization as a security boundary.
- Build accessible, responsive interfaces: semantic HTML, keyboard-operable controls, visible focus, labels for inputs, meaningful status announcements, and layouts that work at narrow widths. Follow any more specific project or user-approved UI requirements.
- Optimize for measured or evident bottlenecks. Avoid unnecessary renders and dependencies, but do not add memoization, caching, or complexity without a demonstrated need.
- Test behavior at the narrowest useful level and update existing tests for changed contracts. Prefer user-observable behavior over implementation details; run the relevant checks after editing.
- Keep changes scoped, preserve public behavior unless the request requires otherwise, and update documentation only when behavior, setup, or architecture actually changes.
