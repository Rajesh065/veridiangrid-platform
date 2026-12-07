# docs: add EV V2G fleet orchestration manual QA verification checklist

## Overview
This document covers the manual QA verification checklist for **EV V2G fleet orchestration** within `Rajesh065/veridiangrid-platform`.

## Implementation Scope
| Attribute | Details |
|---|---|
| **Repository** | `Rajesh065/veridiangrid-platform` |
| **Primary Source** | `ev-v2g-fleet.html` |
| **Focus Area** | manual QA verification checklist |
| **Branch Target** | `main` |

## Key Guidelines
- Keep module responsibilities clearly separated around `ev-v2g-fleet.html`.
- Validate inputs and handle edge cases gracefully before updating UI or storage state.
- Ensure keyboard accessibility, responsive breakpoints, and clean error states remain intact.

## Verification Checklist
- Confirm `ev-v2g-fleet.html` loads and executes without console or runtime errors.
- Verify dependent views and navigation flows behave consistently.
- Review documentation accuracy before merging into `main`.
