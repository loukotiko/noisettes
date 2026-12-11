---
name: runebrawl-game-engine
description: Use when changing Runebrawl rules, card definitions, effect resolution, scores, or match state.
---

# Runebrawl Game Engine

Keep the game rules consistent and the engine easy to extend.

- Read `docs/regles-du-jeu.md` for product rules and `docs/architecture-moteur.md` for the engine interface and supported behavior before changing gameplay.
- Keep card definitions declarative in `src/game/cards.json`. Keep rule execution in the generic interpreter in `src/game/engine.ts`; never branch on a card ID to implement an effect.
- Model card state as serializable data. Keep the engine independent of React, Supabase, browser globals, and I/O.
- Inject randomness at the engine interface. Online adapters must execute random choices on a trusted server and persist the validated state transition.
- Preserve zone movement and reset semantics, neutral-card relations, turn-window order, non-cumulative continuous effects, and final score rules.
- When adding an effect, extend the typed vocabulary in `src/game/types.ts`, implement it centrally, update its rule documentation, then use it in card data. Keep a bound on effect chains.
- Treat the browser as a renderer and action client for online games; never trust a client-supplied score, winner, random choice, or resulting board.
