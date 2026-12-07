# docs: add carbon-aware job scheduler manual QA verification checklist

## Overview
This document covers the manual QA verification checklist for **carbon-aware job scheduler** within `Rajesh065/veridiangrid-platform`.

## Implementation Scope
| Attribute | Details |
|---|---|
| **Repository** | `Rajesh065/veridiangrid-platform` |
| **Primary Source** | `carbon-scheduler.html` |
| **Focus Area** | manual QA verification checklist |
| **Branch Target** | `main` |

## Key Guidelines
- Keep module responsibilities clearly separated around `carbon-scheduler.html`.
- Validate inputs and handle edge cases gracefully before updating UI or storage state.
- Ensure keyboard accessibility, responsive breakpoints, and clean error states remain intact.

## Verification Checklist
- Confirm `carbon-scheduler.html` loads and executes without console or runtime errors.
- Verify dependent views and navigation flows behave consistently.
- Review documentation accuracy before merging into `main`.
