# 🦀 rust-ground-up

An interactive course that teaches Rust from zero: no programming knowledge assumed, with notes for people who already know Python.

**Open the app:** https://vikasvyas11.github.io/rust-ground-up/ (works on phone and desktop, installable as an app, light and dark mode).

## What's inside

- **17 modules, 35 lessons**, from "what is a program" to async web services and Python extensions in Rust.
- **Each lesson:** a predict-first question, a short read with worked examples, short video clips (8 minutes or less, played by a clip player that stops at the end), optional "go deeper" clips from other teachers cut to the same topic, a quiz with instant feedback, and coding exercises.
- **45 lesson exercises plus 388 practice problems** at five levels (warm-up to challenge): write it, fix the code, predict the output, fill the gaps, make it idiomatic, and challenges that mix topics. Practice lives in its own **Practice gym** page. Code compiles on the official [Rust Playground](https://play.rust-lang.org); hidden assertions tell you exactly which check failed, and common compiler errors are explained in plain English.
- **Method checks:** every exercise also checks *how* you wrote it (for example one `println!` per line, a `for` loop instead of `.sum()`, `?` instead of `unwrap`). Right output with the wrong method gets a specific hint, hints unlock automatically after repeated misses, and missed methods become review cards.
- **Step-through memory diagrams** for the stack, heap, moves, clones and borrows.
- **Spaced-repetition review deck** (Leitner boxes: 1, 3, 7, 16, 35, 80 days), interleaved across topics.
- **Weekly planner:** pick 10, 20, 30, 60 or 120 minutes a day and which days you study; the whole course re-plans, and long videos are split into day-sized clips with exact timestamps.
- **7 portfolio projects** on real open data, from a CLI to a REST API and a PyO3 Python package.
- **Career page:** UK and India Rust job-market data and a skills matrix mapping adverts to modules.
- **Science page:** the research behind each feature (retrieval practice, spacing, interleaving, worked examples, feedback, dual coding).
- XP, levels, streaks, an activity heatmap and confetti when you get things right.

Progress saves automatically in your browser. Once accounts are switched on (see [docs/accounts.html](docs/accounts.html)), you can also make an account with your email or a username, plus a password, in **Settings → Account** and your progress follows you to every device. Without an account, use **Settings → Make a sync link** (the link holds your progress; opening it on the other device merges both, losing nothing) or download a backup file.

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Editing the course

Lessons live in Markdown in `content/`. After editing, rebuild and verify:

```bash
node tools/build-content.mjs        # content/*.md -> js/content/curriculum.js
node tests/verify-exercises.mjs     # compiles every solution with rustc; starters must fail; predict answers must match
# practice problems are written in content/practice/*.md (format: content/practice/FORMAT.txt)
node tests/planner.test.mjs
```

CI runs the same checks on every push.

## Credits

Videos by Arfan Zubi / freeCodeCamp.org, Let's Get Rusty, Jon Gjengset, No Boilerplate, Jeremy Chone, Luca Palmieri, Cheuk Ting Ho and Ritchie Vink are embedded from YouTube with links to the originals. Structure ideas from Rustlings, Comprehensive Rust, 100 Exercises to Learn Rust, the Brown University interactive Rust Book and Exercism. Lesson text, quizzes and exercises are original. See the in-app **Sources** page for the full list.
