# PROJECT p1 | Unit converter and tip splitter CLI | after=m03 | hours=2
@summary
Your first complete program, run on your own computer with Cargo. It converts between units and splits a restaurant bill, using only variables, functions, if and loops.
@why
Proves you can set up a Rust project, structure code into functions and handle numbers carefully. Small, but it is the first green tick on your GitHub.
@data
No data needed.
@steps
- Install Rust with rustup and run `cargo new unit-tools`.
- Write pure functions: `km_to_miles`, `kg_to_lb`, `c_to_f` and their inverses.
- Write `split_bill(total_pence: u64, people: u32, tip_percent: u32) -> u64` that works in whole pence (why pence, not floats?).
- Read command-line arguments with `std::env::args()`, for example `unit-tools km 10` or `unit-tools split 8450 3 12`.
- Print a friendly usage message when the arguments are wrong instead of panicking.
- Add `#[cfg(test)]` tests for every conversion (look ahead to module 10 for the syntax).
- Run `cargo fmt` and `cargo clippy`, fix every warning, and push to a new GitHub repo with a README.
@stretch
- Round-trip property: converting there and back should give the original value (within a tolerance).
- Support `--help`.
@skills
- Cargo workflow, functions, integer vs float arithmetic, basic CLI arguments.
@readme
Show three example commands with their output, and explain why money is stored in pence.

# PROJECT p2 | Word frequency analyser on a real book | after=m08 | hours=3
@summary
Download a public-domain book and report its most common words, longest words and vocabulary richness. Your first program that crunches real text.
@why
Text processing, HashMap counting and sorting are everyday tasks in data work and common interview questions.
@data
Any plain-text book from Project Gutenberg (https://www.gutenberg.org), which is public domain in the US. Check the licence note at the top of the file for your country.
@steps
- Download a book as plain text (UTF-8) into a `data/` folder.
- Read the whole file with `std::fs::read_to_string` and handle the error if the file is missing.
- Skip the Project Gutenberg header and footer (find the lines that start with "*** START" and "*** END").
- Lower-case words and strip punctuation; count them in a `HashMap<String, usize>`.
- Print the top 20 words in a neat table with `{:<15}` padding.
- Add a stop-word list (the, and, of...) and an option to exclude them.
- Report the type-token ratio (unique words / total words).
- Time it with `std::time::Instant` and compare against the same thing in Python.
@stretch
- Compare two books side by side.
- Count bigrams (pairs of neighbouring words).
@skills
- Strings and UTF-8, HashMap, sorting by value, file I/O with Result.
@readme
Include the top-10 table for your book and the timing comparison with Python.

# PROJECT p3 | csvstat-rs: a data summary CLI | after=m10 | hours=6
@summary
A command-line tool that reads any CSV file and prints a per-column summary: type guess, count, missing values, min, max, mean and number of distinct values. Like pandas describe(), as a fast standalone binary.
@why
This is directly portfolio-worthy for a data scientist: a useful tool, proper error handling, tests, and dependencies from crates.io (`csv`, `clap`).
@data
Our World in Data CO₂ and greenhouse gas dataset (https://github.com/owid/co2-data), licensed CC BY. Also try it on any CSV you use at work (not committed to the repo).
@steps
- `cargo new csvstat-rs`, then `cargo add csv clap --features clap/derive`.
- Define CLI arguments with a clap derive struct: input path, optional `--delimiter`, optional `--columns`.
- Read rows with `csv::Reader` and the headers into a Vec.
- For each column keep a `ColumnStats` struct (count, missing, numeric min/max/sum, a HashSet for distinct values up to a cap).
- Guess each column's type: integer, float, boolean, date-like or text.
- Print a table aligned with format padding.
- Return `anyhow::Result<()>` from main and add `.context("...")` to file errors.
- Write unit tests for the stats code and an integration test in `tests/` that runs on a small fixture CSV.
- Add a GitHub Actions workflow that runs `cargo fmt --check`, `cargo clippy -- -D warnings` and `cargo test`.
@stretch
- Output as JSON with `--json` using serde.
- Stream huge files in constant memory and show a progress bar with the `indicatif` crate.
- Compare speed with `pandas.read_csv(...).describe()` on a 1 GB file.
@skills
- Crates (csv, clap, anyhow, serde), structs and traits, error handling, testing, CI.
@readme
Show the output on the OWID file, a benchmark table, and a short "how it works" section.

# PROJECT p4 | A tiny DataFrame library | after=m13 | hours=8
@summary
Build a small column-oriented DataFrame from scratch: typed columns, filter, select, group-by mean and sort. You will understand what Polars and pandas do inside.
@why
Shows generics, traits, enums, iterators and API design. A strong talking point in interviews for data-tooling roles.
@data
Reuse the OWID dataset or NHS England A&E attendances and emergency admissions monthly CSVs (https://www.england.nhs.uk/statistics/statistical-work-areas/ae-waiting-times-and-activity/), published under the Open Government Licence.
@steps
- Design an enum `Column { Int(Vec<Option<i64>>), Float(Vec<Option<f64>>), Text(Vec<Option<String>>) }`.
- A `DataFrame` holds named columns of equal length; enforce that in a constructor that returns Result.
- Implement `select(&self, names: &[&str])`, `filter(&self, mask: &[bool])` and `head(n)`.
- Implement `group_by(key).mean(value)` using a HashMap and iterators.
- Implement `Display` so a DataFrame prints as a neat table.
- Load a CSV into your DataFrame (reuse code from Project 3).
- Write tests for each operation, including missing values.
- Benchmark filter and group-by against Polars on the same file and write up the difference honestly.
@stretch
- A lazy query builder: record operations and run them on `collect()`.
- Parallel group-by with rayon.
@skills
- Enums with data, generics, traits (Display), iterators, HashMap, testing, benchmarking.
@readme
Explain the design (why columnar), show an example session, and include the benchmark vs Polars.

# PROJECT p5 | Health data REST API with Axum and SQLite | after=m15 | hours=10
@summary
A small production-style web service: load a public dataset into SQLite and serve it as a JSON API with filtering, pagination, error handling, tests and a Dockerfile.
@why
Backend APIs are the most common kind of Rust job in the UK and India listings (Actix, Axum, Rocket, microservices, Docker, Kubernetes). This project hits nearly all of those keywords honestly.
@data
The NHS A&E monthly data from Project 4, or the Food Standards Agency hygiene ratings open data (https://api.ratings.food.gov.uk), which is published under the Open Government Licence.
@steps
- `cargo new health-api`; add axum, tokio (full), serde, sqlx (sqlite, runtime-tokio), anyhow, thiserror, tracing, tracing-subscriber.
- Write a loader binary that reads the CSV and inserts rows into SQLite with sqlx migrations.
- Routes: `GET /health`, `GET /trusts`, `GET /trusts/{code}`, `GET /attendances?trust=..&from=..&to=..&page=..`.
- Share a connection pool through Axum `State`.
- Define an `ApiError` enum with thiserror and implement `IntoResponse` so errors become proper status codes with JSON bodies.
- Add request logging with tracing.
- Write integration tests that start the router and call it with `tower::ServiceExt::oneshot`.
- Write a multi-stage Dockerfile and run it locally.
- Add CI (fmt, clippy, test, docker build).
@stretch
- OpenAPI docs with utoipa.
- Deploy to a free tier (Fly.io, Shuttle or a small VM) and put the live link in your README.
- Load-test it with `oha` and report requests per second.
@skills
- async Rust, Axum, SQL with sqlx, error handling, logging, testing, Docker, CI.
@readme
API table, example curl calls, architecture diagram, and how to run with Docker.

# PROJECT p6 | Fast string matching for Python with PyO3 | after=m16 | hours=8
@summary
Write a Rust extension that gives Python fast string-similarity functions (Levenshtein, Jaro-Winkler, a batch "compare all pairs" function), publish it as a wheel, and benchmark it against pure Python.
@why
This is the bridge between your data-science experience and Rust. Record linkage, deduplication and fuzzy joins all spend most of their time comparing strings, so the speed-up is real and easy to explain to any data team.
@data
Generate synthetic names, or use a public list of place names such as the ONS Open Geography Portal names (check the licence on the dataset page).
@steps
- `maturin new --bindings pyo3 fastmatch` and build `levenshtein` from the module 16 exercise.
- Add `jaro_winkler(a, b) -> f64` with tests against known values.
- Add `best_matches(query: &str, candidates: Vec<String>, top_k: usize) -> Vec<(String, f64)>`.
- Release the GIL with `py.allow_threads` and use rayon to compare in parallel.
- Write pytest tests on the Python side.
- Benchmark against a pure-Python implementation and against an existing library (for example rapidfuzz) with pytest-benchmark; report honestly.
- Build wheels for Linux, macOS and Windows with the maturin GitHub Action.
@stretch
- Publish to TestPyPI.
- Expose it as a Polars plugin expression.
@skills
- PyO3, maturin, rayon, cross-language testing, benchmarking, packaging.
@readme
Lead with the benchmark chart and a 5-line Python usage example.

# PROJECT p7 | Capstone: an end-to-end Rust data pipeline | after=m16 | hours=12
@summary
A complete, tested pipeline in Rust: fetch open data on a schedule, clean and validate it with Polars, store it as Parquet, compute summary indicators, and serve them through your Project 5 API.
@why
One repository that shows everything an employer looks for: async I/O, data engineering, Polars, error handling, testing, CI, Docker and clear documentation.
@data
Pick one domain you care about: NHS England A&E statistics, TfL cycle hire usage data (https://cycling.data.tfl.gov.uk), Our World in Data, or an India open dataset from https://data.gov.in. Check each licence.
@steps
- Write a fetch step with reqwest + tokio that downloads new files and skips ones already seen.
- Validate rows into typed structs with serde; send bad rows to a rejects file with the reason.
- Transform with Polars lazy queries and write Parquet.
- Compute 3–5 indicators and store them.
- Expose the indicators through the Axum API from Project 5.
- Make every stage a subcommand of one clap CLI: `pipeline fetch`, `pipeline transform`, `pipeline serve`.
- Tests for each stage with small fixtures; CI with fmt, clippy and tests.
- Write a README with an architecture diagram, run instructions and a results section.
@stretch
- Schedule it with GitHub Actions cron.
- Add a tiny dashboard front end (Leptos or plain HTML).
@skills
- Everything in the course, combined into one system.
@readme
Treat it like a case study: problem, data, architecture, results, what you would do next.
