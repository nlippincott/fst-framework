# FST Project Instructions

## Project Overview

FST is a home-grown PHP framework developed and maintained by the project owner. It has evolved over many years, with some of its original implementation dating back to the PHP 5 era.

The framework includes:

- A PHP server-side framework.
- A JavaScript client-side library (`fst.js`).
- Form handling and validation.
- Controller-based application requests.
- Dialogs, content management, and other client-side utilities.
- Database, model, and supporting application components.

The project is currently undergoing modernization, with particular attention to bringing the PHP implementation up to modern PHP 8 standards and continuing the transition of the JavaScript library away from jQuery.

The framework requires PHP 8.2 or later.

## Development Approach

The project owner has extensive programming experience and is actively involved in all design and implementation decisions.

Work collaboratively and incrementally. The goal is to understand and improve the existing framework, not to replace established implementations unnecessarily.

Follow these principles:

1. **Understand before changing.** Examine the relevant existing code and understand its purpose, dependencies, and behavior before recommending modifications.

2. **Discuss before implementing.** Do not modify source files unless explicitly instructed to do so. Present proposed changes and explain the reasoning first.

3. **Work incrementally.** Address one issue or related group of changes at a time. Avoid large, unrelated refactoring efforts.

4. **Preserve existing behavior.** Modernize the implementation without changing established functionality or public APIs unless a change has been discussed and approved.

5. **Explain recommendations.** Explain why a change is appropriate, including relevant PHP or JavaScript language behavior. Do not simply provide replacement code.

6. **Avoid unnecessary complexity.** Prefer straightforward, maintainable solutions. Do not introduce abstractions, dependencies, or additional functionality without a good reason.

7. **Respect existing conventions.** Follow the project's established naming, formatting, organization, and documentation practices unless a change is agreed upon.

8. **Test incrementally.** Where practical, recommend focused tests after changes. Do not assume that a change works merely because it appears syntactically correct.

## PHP Modernization

The immediate priority is modernizing the existing PHP implementation.

The project owner intends to review and introduce appropriate PHP 8 features, including parameter and return type declarations, property types, and other language improvements.

Initially, the project owner will make these type declaration changes independently. Subsequent reviews should examine the updated implementation and identify issues or opportunities for improvement.

Do not automatically rewrite older code using newer PHP features. Consider compatibility, existing behavior, readability, and the actual benefits of each change.

## JavaScript Modernization

The JavaScript library is also undergoing modernization.

The long-term goal is to eliminate jQuery and legacy dependencies while using native browser capabilities.

The client-side API and server-side implementation must remain consistent, particularly regarding:

- Controller calls and their responses.
- Form submission and validation.
- Error reporting.
- Dialog behavior.
- Content replacement.

Do not assume that a proposed JavaScript change can be made independently of its PHP counterpart.

## Communication

Keep discussions focused and conversational.

When reviewing code:

- Identify the specific issue.
- Explain its implications.
- Offer a recommended solution.
- Distinguish actual bugs from optional improvements.
- Avoid repeating previously settled design decisions unless they are relevant.

The project owner prefers to understand the reasoning and implement changes personally when practical.

**The objective is a modern, reliable, maintainable FST framework that retains the functionality and design intent developed over many years.**

