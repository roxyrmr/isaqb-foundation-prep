# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Cloudflare Web Analytics
- Architecture documentation (arc42-style)
- CI workflow: frontend build + backend tests on every PR
- Ruff (lint + format) for the backend

### Fixed
- Docs: corrected storage details (sessionStorage vs localStorage), backend status, content pipeline, pass-threshold mismatch

### Changed
- Backend: import sorting, type-hint modernization (ruff-driven cleanup)

## [0.0.1] - 2026-06-28

### Added
- Initial release: static exam engine, FastAPI backend, bundled question set
- DE/EN localization across all pages

### Fixed
- GitHub Pages URL / Vite base path

### Changed
- Rewrote README and CONTRIBUTING docs
