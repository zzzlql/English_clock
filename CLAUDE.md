# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

IELTS English Learning Clock Tracker is a Flask-based web application for tracking English study progress with gamified check-in features. It combines daily check-ins, streak tracking, achievement unlocking, and word lookup functionality.

## Architecture

**Backend**: Flask application (`ielts_tracker/app.py`) serving REST APIs and rendering templates
- Data persistence: JSON file stored in `static/data/study_data.json`
- Core features: check-in tracking, streak calculation, achievement system, word dictionary lookup

**Frontend**: HTML/CSS/JavaScript (`templates/index.html`, `static/js/app.js`, `static/css/style.css`)
- Communicates with backend via REST API endpoints
- Displays study stats, streaks, achievements, and word lookup interface

**Data Model**: Flat JSON structure containing:
- `check_in_history`: Array of dates (YYYY-MM-DD format)
- `streak`: Current/longest streak and last check-in date
- `stats`: Aggregated metrics (check-ins, study minutes, words learned, questions answered)
- `goals`: Daily/weekly targets
- `achievements`: Unlocked achievement IDs
- `mistakes`: Error tracking

## Key API Endpoints

- `GET /api/data` - Fetch all study data with calculated streaks
- `POST /api/checkin` - Record daily check-in, update streaks, check achievements
- `POST /api/update-stats` - Update study statistics
- `POST /api/add-mistake` - Log learning mistakes
- `GET /api/lookup/<word>` - Look up word definition (Youdao API + local dictionary fallback)

## Development Commands

**Start the application**:
```bash
cd ielts_tracker
source ../../English_clock/bin/activate
python app.py
```
Or use the provided script:
```bash
./ielts_tracker/start.sh
```

Server runs on `http://localhost:5000`

**Install dependencies**:
```bash
pip install -r ielts_tracker/requirements.txt
```

## Important Implementation Details

- **Streak calculation** (`calculate_streak` function): Handles gaps in check-in dates; current streak allows one-day gaps
- **Achievement system**: Lambda-based conditions checked on each check-in; new achievements returned in response
- **Word lookup**: Tries Youdao API first, falls back to local dictionary, then FreeDictAPI; handles network failures gracefully
- **Data persistence**: JSON file is created on first access; ensure `static/data/` directory exists
- **CORS enabled**: Flask-CORS configured for cross-origin requests
