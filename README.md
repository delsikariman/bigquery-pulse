# BigQuery Release Pulse 📊✨

A high-fidelity, responsive web dashboard built with **Python Flask** and **Vanilla HTML, JS, and CSS**. This application fetches the official Google Cloud BigQuery release notes Atom feed, parses it dynamically into individual updates, categorizes them, and provides a polished interface to search, filter, and share specific updates directly to X (formerly Twitter) with an optimized, interactive tweet composer.

## Features 🚀

- **Dynamic Feed Parsing:** Fetches live release notes from the Google Cloud BigQuery Atom feed.
- **Micro-Categorization:** Automatically parses and splits each entry's HTML payload into separate, tag-labeled sub-updates (e.g. *Features*, *Announcements*, *Issues/Fixes*, and *Others*).
- **Interactive Search & Filter:** Search keywords instantly across dates, types, or content, and filter release notes by specific update types using elegant neon pills.
- **X (Twitter) Share Composer:** Select any specific release note to open a custom sharing modal:
  - Automatic length calculations taking into account Twitter's link length rules (max 280 characters).
  - Character counter with warning indicators (amber and red).
  - Interactive hashtag chips (#BigQuery, #GCP, #GoogleCloud, etc.) to toggle hashtags dynamically.
  - One-click post using Twitter Web Intent.
- **Stats Dashboard:** Real-time counters showing total active release days, features, announcements, and issues present in the feed.
- **Theme & Aesthetics:** High-fidelity space dark theme utilizing glassmorphic cards, pulsing neon borders, custom loading animations, and smooth transitions.
- **Optimized Caching:** In-memory caching for 5 minutes prevents rate limits and ensures rapid loading. A manual "Force Refresh" button with a spinning status indicator lets you fetch the absolute latest feed on-demand.

---

## Folder Structure 📂

```text
bigquery-pulse/
├── app.py                 # Flask server with feed parsing and cache management
├── templates/
│   └── index.html         # High-fidelity dashboard structure and modal forms
└── static/
    ├── css/
    │   └── style.css      # HSL-based space dark theme stylesheet
    └── js/
        └── app.js         # Interactive filtering, stats, and sharing script
```

---

## Getting Started ⚙️

### Prerequisites

Ensure you have **Python 3** installed:
```bash
python3 --version
```

Verify that **Flask** and **requests** are installed. If not, install them using:
```bash
pip install Flask requests
```

### Running the App

1. Navigate to the project directory:
   ```bash
   cd bigquery-pulse
   ```

2. Start the Flask server:
   ```bash
   python3 app.py
   ```

3. Open your browser and navigate to:
   [http://127.0.0.1:5000/](http://127.0.0.1:5000/)

---

## Design Choices & Implementation Details 🎨

- **Typography & Font Stack:** Powered by *Outfit* for modern display headers and *Plus Jakarta Sans* for clean, highly legible body copy.
- **Glow & Badges:** Different categories receive thematic accent colors:
  - **Feature:** Emerald green (`#10b981`)
  - **Announcement:** Cyan/Teal (`#06b6d4`)
  - **Issue/Bugfix:** Coral/Red (`#ef4444`)
  - **Other:** Amber/Orange (`#f59e0b`)
- **Responsive Fluid Grid:** Stylesheets use HSL color tokens for smooth color management and CSS custom variables to achieve a consistent color system, adapting seamlessly from wide desktop monitors to mobile displays.
