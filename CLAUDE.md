# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Form Guardian is a TypeScript-based browser library that detects and blocks automated bot submissions on web forms using multi-layered analysis: honeypot fields, behavioral tracking, timing analysis, and browser fingerprinting. The library is framework-agnostic and can be used via automatic initialization, manual integration, or with frameworks like React/Vue.

## Common Commands

### Build & Development
```bash
# Build the library (creates dist/index.js, dist/index.esm.js, dist/index.umd.js)
npm run build

# Development mode with file watching
npm run dev

# Run tests with Jest
npm test

# Run tests in watch mode
npm test -- --watch

# Run specific test file
npm test -- tests/form-guardian.test.ts

# Run tests with coverage
npm test -- --coverage
```

### Testing
- Test environment: jsdom (simulates browser DOM)
- Test files: Located in `tests/` directory with `.test.ts` extension
- Setup file: `tests/setup.ts` (runs before tests)
- Configuration: `tests/jest.config.js`

## Architecture

### Core Components

The library is organized into specialized tracker modules coordinated by a central `FormGuardian` class:

1. **FormGuardian (`src/guardian.ts`)** - Main orchestrator class
   - Manages form registration and protection lifecycle
   - Coordinates all tracker modules (honeypot, behavior, timing, fingerprint)
   - Performs submission analysis by combining scores from all trackers
   - Handles form interception and data cleaning
   - Exposes public API: `protect()`, `register()`, `analyzeForm()`, `destroy()`

2. **HoneypotGenerator (`src/honeypot.ts`)** - Invisible trap fields
   - Generates context-aware hidden fields based on existing form fields
   - Field templates: email, phone, text, generic variants
   - Creates fields that are hidden via CSS (`position: absolute; left: -9999px; opacity: 0`)
   - Detection: Any filled honeypot field adds +80 to bot score

3. **BehaviorTracker (`src/behavior.ts`)** - User interaction patterns
   - Tracks: mouse movements, keystrokes, focus changes, copy/paste events
   - Detects suspicious patterns: no mouse movement (+40), no keyboard input (+30), excessive copy-paste (+25)
   - Event listeners: `mousemove`, `keydown`, `keyup`, `focusin`, `focusout`, `paste`, `cut`, `copy`
   - Analysis method: `analyzeBehavior()` returns score and reasons

4. **TimingTracker (`src/timing.ts`)** - Temporal analysis
   - Tracks: load time, first interaction, submit time, per-field timings
   - Detects: too-fast submission (+50), no interaction time (+45), robotic typing patterns (+15-20)
   - Statistical analysis: calculates variance/stddev of keystroke intervals to detect automation
   - Analysis method: `analyzeTiming()` compares against configurable min/max thresholds

5. **FingerprintTracker (`src/fingerprint.ts`)** - Browser environment detection
   - Detects: webdriver properties (+60), headless browsers (+50), suspicious user agents (+30)
   - Checks multiple automation indicators: Selenium, PhantomJS, Puppeteer markers
   - Static class (no instance needed) - `generate()` creates fingerprint snapshot
   - Also provides `generateHash()` for tracking repeat visitors

### Data Flow

```
Form Submit Event
    ↓
FormGuardian.handleSubmit() [intercepts via preventDefault()]
    ↓
analyzeSubmission() - gathers data from all trackers
    ↓
Individual Analyzers (parallel):
    - analyzeHoneypots() - checks for filled honeypot fields
    - TimingTracker.analyzeTiming() - validates timing patterns
    - BehaviorTracker.analyzeBehavior() - evaluates user interactions
    - FingerprintTracker.analyzeFingerprint() - detects automation tools
    ↓
Combine scores (additive) and reasons (array merge)
    ↓
Compare total score against threshold (default: 70)
    ↓
If blocked: call config.onBlock(reasons, score)
If allowed: call config.onSubmit(data) OR submit cleaned form
```

### Type System (`src/types.ts`)

Key interfaces:
- `FormConfig` - Per-form configuration and callbacks
- `GuardianOptions` - Global library settings
- `SubmissionData` - Complete analysis result with timing, behavior, fingerprint, score
- `TimingData`, `BehaviorData`, `FingerprintData` - Data structures for each tracker

### Scoring System

Scores are additive across all detection methods. Default threshold is 70 (configurable):
- 0-30: Likely human
- 31-70: Suspicious
- 71-100: Likely bot (blocked)

Individual detection scores:
- Honeypot filled: +80
- Webdriver detected: +60
- Too fast submission: +50
- Headless browser: +50
- No mouse movement: +40
- Suspicious user agent: +30
- No keyboard input: +30

## Development Guidelines

### Adding New Detection Methods

1. Create a new tracker class in `src/` (e.g., `src/newtracker.ts`)
2. Implement data collection methods and `analyze()` static method
3. Return `{ score: number, reasons: string[] }` from analysis
4. Import and integrate into `FormGuardian.analyzeSubmission()`
5. Add to `SubmissionData` interface in `src/types.ts`
6. Export from `src/index.ts`
7. Add tests to `tests/form-guardian.test.ts`

### Modifying Scoring

Scoring logic is distributed across static `analyze()` methods in each tracker class:
- `HoneypotGenerator.isHoneypotField()` + scoring in `FormGuardian.analyzeHoneypots()`
- `TimingTracker.analyzeTiming()` (line 108-136)
- `BehaviorTracker.analyzeBehavior()` (line 133-173)
- `FingerprintTracker.analyzeFingerprint()` (line 85-126)

### Testing Patterns

Tests use `createMockForm()` helper to generate test forms. Key patterns:
- Always call `tracker.start()` after creating trackers
- Clean up with `tracker.stop()` and `document.body.removeChild(form)`
- Use `await new Promise(resolve => setTimeout(resolve, ms))` for timing-sensitive tests
- Mock user interactions: `element.focus()`, `element.dispatchEvent(new Event('input'))`
- Access private members for testing via `(instance as any).privateMember`

### Build Output

Rollup generates three formats:
- CommonJS: `dist/index.js` (for Node.js, specified in `package.json` `main`)
- ES Module: `dist/index.esm.js` (for modern bundlers, specified in `module`)
- UMD: `dist/index.umd.js` (for browser `<script>` tags, exports as global `FormGuardian`)

All outputs include sourcemaps (`.map` files).

## Important Implementation Details

### Auto-Initialization

The library supports two initialization modes:

1. **Automatic** (default): Scans for forms with `data-bot-protection` attribute
   - Triggered by `autoInit: true` (default)
   - Runs after DOMContentLoaded or immediately if DOM ready
   - Reads `data-min-time` and `data-honeypot-count` attributes

2. **Manual**: Via `protect()` or `register()` methods
   - Forms auto-assigned IDs if missing: `form_${timestamp}_${random}`

### Event Listener Management

Trackers attach event listeners in `setupEventListeners()` and must remove them in `removeEventListeners()`. Failure to clean up causes memory leaks. Always call `destroy()` when done (especially in React/Vue components).

### Form Submission Handling

`FormGuardian` intercepts submission via `event.preventDefault()`. It either:
1. Calls custom `config.onSubmit(data)` if provided
2. Creates a temporary hidden form with cleaned data (honeypots removed) and submits it

Honeypot fields are filtered out via `HoneypotGenerator.isHoneypotField()` before submission.

### TypeScript Configuration

- Target: ES2020
- Module: ESNext (Rollup handles conversion)
- Strict mode enabled
- DOM lib included for browser APIs
- Excludes `**/*.test.ts` from compilation
