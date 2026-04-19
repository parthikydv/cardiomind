# Cardio Interval Trainer PWA Plan

## App Overview

CardioMind is a mobile-first interval timer for cardio workouts focused on run and walk cycles. The app should feel fast, simple, and easy to use during active workouts on a phone.

## Feature List By Milestone

### Milestone 1: Core Timer

- Single-screen interval timer
- Warmup, run, walk, and cooldown phases
- Start, pause, resume, skip, and reset controls
- Large countdown display with current phase state

### Milestone 2: Workout Setup

- Editable warmup, run, walk, rounds, and cooldown values
- Total workout time preview
- Simple validation for interval values
- Preset name field for saving workouts

### Milestone 3: Local Persistence

- Save workout setup in `localStorage`
- Restore the last used workout on reload
- Save and load named presets
- Keep data fully local in the browser

### Milestone 4: PWA Support

- Add web app manifest
- Register a service worker
- Cache the app shell for offline launch
- Make the app installable on mobile

### Milestone 5: Polish

- Add sound and vibration cues
- Improve touch targets and accessibility
- Add session summary after completion
- Test mobile layout and standalone mode

## Tech Decisions

- Django backend
- Single-page template
- Vanilla JavaScript
- `localStorage` for data
- PWA with service worker

## UI Specs

- Dark theme
- Mobile-first layout with `420px` max width
- Background: `#0a0a1a`
- Primary: `#6C63FF`
- Run: `#FF4D4D`
- Walk: `#4DFFB5`
- Warmup: `#FFB84D`
- Cooldown: `#4DB8FF`
- Fonts: `DM Sans` and `JetBrains Mono` from Google Fonts
