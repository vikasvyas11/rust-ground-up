# PROJECT p39 | Feature store lite | after=m15 | hours=8 | level=4 | tier=mlops | optional
@summary
A small feature store for New York taxi data: a batch job computes features per pickup zone and hour, stores every version with its timestamp, serves the latest values over HTTP for live predictions, and builds leak-free training sets with point-in-time joins. It is the piece of an ML platform that most data scientists use every day without seeing inside.
@usecase
Any team that runs more than a handful of models ends up computing the same features twice: once in a notebook for training and again, slightly differently, in the production service. The mismatch (called training-serving skew) quietly costs accuracy, and the worst version, using a feature value from *after* the moment being predicted, makes offline scores look great and live results disappointing. Ride-hailing and delivery firms, retailers forecasting demand by store, and banks scoring customers all run feature stores (Feast, Tecton, Databricks, or something home-grown) for exactly this reason. MLOps and ML platform engineers build and look after them; data scientists consume them. In a job you would use this project's design to give a demand-forecasting model one trusted definition of "trips in the last hour" for both training and serving.
@why
Point-in-time correctness is one of the most common interview topics for ML engineering roles, and very few junior candidates can explain it, let alone show working code. This project proves you understand offline versus online stores, can build an async HTTP service in Rust, and can write a database schema that keeps history. It also connects directly to your data science background: you are building the tool you wished you had.
@data
**NYC Taxi and Limousine Commission (TLC) trip records**, published by the City of New York: https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page

- Monthly files for yellow taxis, green taxis and for-hire vehicles, in **Parquet** format, back to 2009. TLC publishes with about a two-month delay. Each yellow-taxi month is tens of MB with millions of rows.
- The same page links the **data dictionaries** (PDF) and the **Taxi Zone Lookup Table** (CSV) that maps `PULocationID` and `DOLocationID` to zone and borough names.
- Licence: the TLC page states no licence of its own; use falls under the NYC OpenData terms of use (https://www.nyc.gov/html/data/terms.html), which give the data without warranty. Credit "NYC TLC" in your README and do not commit the Parquet files to Git.
- Columns that matter: `tpep_pickup_datetime`, `tpep_dropoff_datetime`, `PULocationID`, `trip_distance`, `fare_amount`, `total_amount`.

Download two or three consecutive months of yellow-taxi data by hand from the page into `data/raw/`.
@layout
```text
feature-store-lite/
├── Cargo.toml
├── migrations/0001_features.sql
├── src/
│   ├── main.rs          # axum server: GET /features/{zone}
│   ├── materialise.rs   # batch job: Parquet -> features -> SQLite
│   ├── pit.rs           # point-in-time join for training sets
│   └── store.rs         # sqlx queries
├── data/raw/            # TLC Parquet files (git-ignored)
└── tests/pit_join.rs
```

```text
cargo add polars@0.55 --features lazy,parquet,temporal,dtype-datetime
cargo add sqlx@0.9 --features runtime-tokio,sqlite
cargo add axum@0.8
cargo add tokio@1 --features full
cargo add serde@1 --features derive
cargo add serde_json@1 anyhow@1
```

Starter: the point-in-time lookup at the heart of the project, in plain Rust. Run it, then predict what a naive "latest value" join would do to each row.

```rust,check
use std::collections::HashMap;

// One feature value, valid from `ts` (minutes since midnight) until the next update.
#[derive(Debug, Clone, Copy)]
struct FeatureRow {
    ts: u32,
    trips_last_hour: u32,
}

// Point-in-time lookup: the newest feature row at or before `at`.
// Rows must be sorted by ts; partition_point is a binary search.
fn as_of(rows: &[FeatureRow], at: u32) -> Option<FeatureRow> {
    let idx = rows.partition_point(|r| r.ts <= at);
    if idx == 0 { None } else { Some(rows[idx - 1]) }
}

fn main() {
    // Offline store: feature history per pickup zone.
    let mut store: HashMap<u32, Vec<FeatureRow>> = HashMap::new();
    store.insert(132, vec![
        FeatureRow { ts: 480, trips_last_hour: 41 },
        FeatureRow { ts: 540, trips_last_hour: 77 },
        FeatureRow { ts: 600, trips_last_hour: 63 },
    ]);
    store.insert(161, vec![FeatureRow { ts: 500, trips_last_hour: 120 }]);

    // Training labels: (zone, time the prediction would have been made, label).
    let labels = [(132, 470, 12.5), (132, 539, 18.0), (132, 541, 22.0), (161, 610, 9.5)];

    println!("{:<6}{:>6}{:>10}{:>8}", "zone", "at", "feature", "label");
    for (zone, at, label) in labels {
        let feat = store.get(&zone).and_then(|rows| as_of(rows, at));
        match feat {
            Some(f) => println!("{:<6}{:>6}{:>10}{:>8.1}", zone, at, f.trips_last_hour, label),
            None => println!("{:<6}{:>6}{:>10}{:>8.1}", zone, at, "missing", label),
        }
    }
    // A naive "latest value" join would give every zone-132 row 63: that is leakage.
    let leaky = store[&132].last().unwrap().trips_last_hour;
    println!("leaky join would use {leaky} for all zone 132 rows");
}
```
@steps
- **Milestone 1: profile one month.** Load one Parquet month with `LazyFrame::scan_parquet` and print row count, the pickup time range and the 10 busiest `PULocationID`s; drop rows with pickup times outside the file's month (there are always a few). *Done when:* your README has a small table of the busiest zones and you know how many rows you dropped and why.
- **Milestone 2: compute features.** For each zone and each hour compute `trips_last_hour`, `avg_fare_last_hour` and `avg_distance_last_3h` with Polars group-by on a truncated hour column (rolling windows are a stretch goal). The key Rust idea is building a lazy query and calling `collect()` once. *Done when:* a Parquet file of features is written and one zone's numbers match a pandas check you run by hand.
- **Milestone 3: design the offline store.** Write `migrations/0001_features.sql` with a table `zone_features(zone_id INTEGER, event_ts INTEGER, created_ts INTEGER, name TEXT, value REAL, PRIMARY KEY(zone_id, name, event_ts))`, keeping every version instead of overwriting. Hint: `event_ts` is when the fact was true; `created_ts` is when you computed it. *Done when:* `sqlx migrate run` (or running the SQL at start-up) creates the table and a test inserts and reads one row.
- **Milestone 4: materialise.** Write a `materialise` binary that loads the features file and inserts in batches of 1,000 inside a transaction with `sqlx::query(...).bind(...)`. *Done when:* a full month loads in under a minute and re-running it does not create duplicates (use `INSERT OR REPLACE`).
- **Milestone 5: point-in-time join.** Build a training set: for each label row (zone, timestamp, next-hour trip count), attach the newest feature value with `event_ts <= label_ts`, exactly like the starter. Use binary search over each zone's sorted history (`partition_point`). *Done when:* a test proves that a feature computed after the label time is never used, and you compare the row count with Python Polars `join_asof(strategy="backward")` on the same data.
- **Milestone 6: serve online.** Add an axum route `GET /features/{zone}` that returns the latest value of every feature as JSON, reading through a shared `SqlitePool` held in `State`. *Done when:* `curl localhost:3000/features/132` returns JSON and an unknown zone returns 404 with a helpful message.
- **Milestone 7: freshness and backfill.** Add `GET /health` that reports the age of the newest `event_ts`, and a `--backfill 2026-01-01..2026-01-31` option that recomputes a date range without touching other dates. *Done when:* a backfill of one week leaves other weeks' rows unchanged (test it by counting rows per day before and after).
- **Milestone 8: test and ship.** Add an integration test that starts the router on a random port and calls it, plus a GitHub Actions workflow running `cargo fmt --check`, `cargo clippy -- -D warnings` and `cargo test`. *Done when:* CI is green on your public repo.
@checks
- `cargo test` passes, including a leakage test for the point-in-time join.
- The online endpoint answers in under 5 ms on your laptop (measure with `curl -w '%{time_total}'` or a load tool).
- Training-set row counts match Python Polars `join_asof` on the same month.
- The README explains offline versus online stores with a diagram.
@stretch
- Swap SQLite for Postgres and run both with the same queries behind a trait.
- Add true rolling windows (last 60 minutes, not the clock hour) and compare model accuracy with the clock-hour version.
- Cache hot zones in memory with a time-to-live and measure the latency gain.
- Write a tiny Python client so a scikit-learn notebook can fetch training sets from your Rust service.
@skills
- Designing feature pipelines for machine learning (offline and online feature stores)
- Preventing data leakage with point-in-time correct joins
- Building REST APIs in Rust with Axum and Tokio
- SQL schema design and async database access with SQLx
- Batch processing of Parquet data with Polars
@interview
- What is training-serving skew and how does a feature store reduce it?
- Explain a point-in-time join. What goes wrong if you join on the latest feature value instead?
- Why keep both an event timestamp and a created timestamp on each feature row?
- How would you backfill a feature without breaking models that are already trained?
- When would you choose an in-memory cache over a database for online features?
@cv
Built a Rust feature store (Axum, SQLx, Polars) over [N] million NYC taxi trips, with point-in-time correct training sets and an online API serving features in [X] ms at p99.
@readme
An architecture diagram (batch job, offline table, online API), the feature definitions table, a worked example of a point-in-time join with real timestamps, latency numbers for the online endpoint, the commands to run it end to end, and data credit to NYC TLC.

# PROJECT p40 | Model monitoring and drift detector | after=m16 | hours=6 | level=4 | tier=mlops | optional
@summary
A command-line drift monitor that compares a "live" month of bank marketing data with a reference period, computes the Population Stability Index and Kolmogorov-Smirnov test for every feature, and writes an alert report a team could read each morning. It is the first thing an ML team adds after a model goes live.
@usecase
Models decay because the world changes: a bank's marketing model trained on one economic climate meets customers in another, and nobody notices until conversions fall. Banks, insurers and lenders in the UK are expected by regulators to monitor models in production and to show evidence of it, and PSI is the metric credit-risk teams have used for decades. Model risk analysts, MLOps engineers and data scientists who own a model in production all run drift checks; in Indian IT services firms the same checks are often delivered as part of managed ML services for overseas banks. At work you would schedule this tool against yesterday's scoring data and send its report to the model owner.
@why
Monitoring is where many data scientists have a gap: they can train a model but not keep it healthy. This project shows you can implement the statistics yourself (not just call a library), choose sensible thresholds, and produce output that a busy person can act on. It also gives you a ready answer to "how would you know your model has gone stale?"
@data
**Bank Marketing**, UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/222/bank+marketing

- Licence: Creative Commons Attribution 4.0 (CC BY 4.0). Credit the dataset and its authors in your README.
- Use `bank-additional-full.csv` (41,188 rows, 20 inputs plus the target `y`) from the zip. The page says it covers May 2008 to November 2010 and is **ordered by date**, which is what makes it useful for drift: the economic indicators (`emp.var.rate`, `cons.price.idx`, `euribor3m`) shift as the financial crisis unfolds.
- The file uses semicolons as separators. Columns that matter: `age`, `campaign`, `pdays`, `euribor3m`, `cons.conf.idx`, `job`, `contact`, `y`.
- There is no year column, only `month`. Make periods by walking the file in order and starting a new period each time the month changes; the page's own description of date order makes this safe.
@layout
```text
drift-monitor/
├── Cargo.toml
├── src/
│   ├── main.rs        # CLI: --reference, --live, --report
│   ├── load.rs        # csv -> columns, period assignment
│   ├── psi.rs
│   ├── ks.rs
│   └── report.rs      # Markdown + JSON output
├── data/              # bank-additional-full.csv (git-ignored)
└── tests/
```

```text
cargo add csv@1 serde@1 --features serde/derive
cargo add statrs@0.19
cargo add clap@4 --features derive
cargo add serde_json@1 anyhow@1
```

statrs 0.19 has a `stats_tests::ks_test` module (`ks_twosample`) and a `chisquare` module; write your own versions first, then use statrs as a cross-check in tests.

Starter: PSI and the KS statistic in plain Rust, on deterministic synthetic ages.

```rust,check
// Population Stability Index and the two-sample Kolmogorov-Smirnov statistic, std only.

fn quantile_edges(reference: &[f64], bins: usize) -> Vec<f64> {
    let mut s = reference.to_vec();
    s.sort_by(|a, b| a.partial_cmp(b).unwrap());
    (1..bins).map(|i| s[i * s.len() / bins]).collect()
}

fn shares(values: &[f64], edges: &[f64]) -> Vec<f64> {
    let mut counts = vec![0usize; edges.len() + 1];
    for &v in values {
        counts[edges.partition_point(|&e| e <= v)] += 1;
    }
    // A small floor stops ln(0) when a bin is empty.
    counts.iter().map(|&c| (c as f64 / values.len() as f64).max(1e-4)).collect()
}

fn psi(reference: &[f64], live: &[f64], bins: usize) -> f64 {
    let edges = quantile_edges(reference, bins);
    let (r, l) = (shares(reference, &edges), shares(live, &edges));
    r.iter().zip(&l).map(|(r, l)| (l - r) * (l / r).ln()).sum()
}

fn ks_statistic(a: &[f64], b: &[f64]) -> f64 {
    let (mut a, mut b) = (a.to_vec(), b.to_vec());
    a.sort_by(|x, y| x.partial_cmp(y).unwrap());
    b.sort_by(|x, y| x.partial_cmp(y).unwrap());
    let (mut i, mut j, mut d) = (0, 0, 0.0f64);
    while i < a.len() && j < b.len() {
        let x = a[i].min(b[j]);
        while i < a.len() && a[i] <= x { i += 1; }
        while j < b.len() && b[j] <= x { j += 1; }
        d = d.max((i as f64 / a.len() as f64 - j as f64 / b.len() as f64).abs());
    }
    d
}

// Deterministic pseudo-random numbers so the output never changes.
fn lcg(seed: &mut u64) -> f64 {
    *seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    (*seed >> 11) as f64 / (1u64 << 53) as f64
}

fn main() {
    let mut seed = 42;
    let reference: Vec<f64> = (0..2000).map(|_| 30.0 + 40.0 * lcg(&mut seed)).collect();
    let same: Vec<f64> = (0..2000).map(|_| 30.0 + 40.0 * lcg(&mut seed)).collect();
    let bit_older: Vec<f64> = (0..2000).map(|_| 33.0 + 40.0 * lcg(&mut seed)).collect();
    let older: Vec<f64> = (0..2000).map(|_| 38.0 + 40.0 * lcg(&mut seed)).collect();

    let windows = [("same population", &same), ("3 years older", &bit_older), ("8 years older", &older)];
    for (name, live) in windows {
        let p = psi(&reference, live, 10);
        let d = ks_statistic(&reference, live);
        let verdict = if p < 0.1 { "stable" } else if p < 0.25 { "watch" } else { "ALERT" };
        println!("{name:<24} PSI={p:.3} KS D={d:.3} -> {verdict}");
    }
}
```
@steps
- **Milestone 1: load and split by period.** Read the CSV with `csv::ReaderBuilder::new().delimiter(b';')`, assign a period number each time `month` changes, and print rows per period. *Done when:* you can say which periods are large enough (say over 1,000 rows) to compare, and you have picked one reference window and three live windows.
- **Milestone 2: PSI for numeric features.** Implement PSI with 10 bins whose edges are reference quantiles, flooring empty bins at 0.0001 (as in the starter). Key Rust idea: return `Result` when a column is missing or non-numeric instead of panicking. *Done when:* a unit test shows PSI is 0 for identical inputs and above 0.25 for an obviously shifted one.
- **Milestone 3: KS test.** Compute the two-sample KS statistic D, then a p-value, and cross-check against `statrs::stats_tests::ks_test::ks_twosample` and against `scipy.stats.ks_2samp` in a short Python script. *Done when:* your D matches SciPy to 3 decimal places on two real columns.
- **Milestone 4: categorical drift.** For `job` and `contact`, compute PSI over category shares and a chi-square test (statrs has a `chisquare` module). Treat a category missing from the reference as its own bin. *Done when:* categorical features appear in the same results table as numeric ones.
- **Milestone 5: thresholds and alerts.** Classify each feature as stable (PSI under 0.1), watch (0.1 to 0.25) or alert (over 0.25), and also flag KS p-values under 0.01. Remember that with 40,000 rows almost everything is "significant": explain in the README why PSI is the primary signal. *Done when:* the tool exits with code 2 if any feature is in alert, so a scheduler can react.
- **Milestone 6: the report.** Write `report.md` (a table sorted by PSI, worst first, with a one-line plain-English note per alert) and `report.json` for machines. *Done when:* someone who has never seen the project can read `report.md` and say which feature moved and roughly how.
- **Milestone 7: monitor the model, not just the data.** Train a simple logistic regression in Python on the reference window, save predictions for each live window, and run your tool on the prediction scores and on the live conversion rate. *Done when:* the README shows whether feature drift and the drop in model quality happened in the same windows.
@checks
- Unit tests cover PSI (identical, shifted, empty bins) and KS (identical, disjoint samples).
- KS statistics agree with SciPy on at least two real columns.
- One command produces both reports for all live windows in under a second.
- The exit code is 0 with no alerts and 2 with alerts.
@stretch
- Add a `--watch` mode that reruns when a new file lands in a folder.
- Add Jensen-Shannon distance and compare it with PSI on the same features.
- Post the alert summary to a Slack or Teams webhook (use a test channel).
- Store each day's metrics so you can draw PSI over time as a chart in the README.
@skills
- Model monitoring and data drift detection in production
- Statistical testing (PSI, Kolmogorov-Smirnov, chi-square)
- Building reliable command-line tools in Rust with clear exit codes
- Communicating model risk to non-technical stakeholders
@interview
- What is the Population Stability Index and what thresholds are commonly used?
- Why can a KS test flag drift that does not matter, and how do you handle that with large samples?
- What is the difference between data drift and concept drift? How would you detect each?
- If a key feature drifts but accuracy holds, what do you do?
- How would you choose the reference window for a model retrained every month?
@cv
Built a Rust drift monitor computing PSI and KS tests across [N] features of a 41k-row banking dataset in under [X] ms, flagging the features that moved before model accuracy fell.
@readme
The results table for each live window, a chart or table of PSI over time, an explanation of the thresholds and why PSI rather than p-values drives alerts, sample `report.md` output, how to run it, and credit to the UCI Bank Marketing dataset (CC BY 4.0).

# PROJECT p41 | Real-time sensor stream with anomaly alerts | after=m15 | hours=8 | level=4 | tier=mlops | optional
@summary
An async service that ingests readings from many simulated air-quality sensors, keeps rolling statistics per sensor, raises alerts on sudden spikes, and exposes the current state on an HTTP dashboard endpoint. It handles thousands of readings per second without falling over when a consumer is slow.
@usecase
Factories, water utilities, energy networks and smart-building firms stream sensor data all day, and someone has to notice when a pump vibrates oddly or carbon monoxide jumps. Missing an anomaly can mean equipment damage or a safety incident; too many false alarms and operators start ignoring them. Industrial IoT teams, data engineers at manufacturers and platform engineers at utilities build these pipelines, often in Rust or C++ because they run on small edge devices. In a job, this service would sit between the sensor gateway and the control-room screen, filtering millions of normal readings down to a handful of alerts.
@why
Streaming is a different way of thinking from batch notebooks: data never ends, memory must stay flat, and a slow consumer must not crash a fast producer. This project proves you can use Tokio tasks and bounded channels, implement statistics that update in constant time, and reason about back-pressure. Those are exactly the skills behind "real-time" in Rust job adverts.
@data
**Air Quality**, UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/360/air+quality

- Licence: CC BY 4.0. The page also notes the data is offered for research purposes, so keep this a learning and portfolio project.
- 9,358 hourly averages from a gas sensor array in an Italian city, March 2004 to February 2005: reference CO, NOx, NO2 and benzene concentrations, five metal-oxide sensor responses, temperature and humidity.
- Missing values are written as **-200**: treat them as gaps, never as readings.
- Use it two ways: replay the real file (one year in seconds) and, for load testing, generate many synthetic sensors whose baselines you copy from the real data's means and spreads.
@layout
```text
sensor-stream/
├── Cargo.toml
├── src/
│   ├── main.rs         # wires tasks together, starts axum
│   ├── source.rs       # replay file + synthetic sensors
│   ├── rolling.rs      # O(1) rolling mean and variance
│   ├── rules.rs        # z-score, threshold and flatline rules
│   └── api.rs          # GET /sensors, GET /alerts
├── data/AirQualityUCI.csv
└── tests/
```

```text
cargo add tokio@1 --features full
cargo add axum@0.8
cargo add serde@1 --features derive
cargo add serde_json@1 csv@1 anyhow@1
cargo add tracing@0.1 tracing-subscriber@0.3
```

Starter: a rolling z-score fed by a **bounded** channel, using threads from module 14. In the project you swap `std::sync::mpsc::sync_channel` for `tokio::sync::mpsc::channel`, which behaves the same way: `send` waits when the buffer is full.

```rust,check
use std::collections::VecDeque;
use std::sync::mpsc::sync_channel;
use std::thread;

#[derive(Debug)]
struct Reading { sensor: &'static str, t: u32, co_mg_m3: f64 }

// Rolling window that keeps a running sum and sum of squares, so each update is O(1).
struct Rolling { win: VecDeque<f64>, cap: usize, sum: f64, sumsq: f64 }

impl Rolling {
    fn new(cap: usize) -> Self { Rolling { win: VecDeque::with_capacity(cap), cap, sum: 0.0, sumsq: 0.0 } }
    // Returns the z-score of x against the window *before* x is added.
    fn push(&mut self, x: f64) -> Option<f64> {
        let z = if self.win.len() == self.cap {
            let n = self.cap as f64;
            let mean = self.sum / n;
            let var = (self.sumsq / n - mean * mean).max(1e-9);
            Some((x - mean) / var.sqrt())
        } else { None };
        if self.win.len() == self.cap {
            let old = self.win.pop_front().unwrap();
            self.sum -= old;
            self.sumsq -= old * old;
        }
        self.win.push_back(x);
        self.sum += x;
        self.sumsq += x * x;
        z
    }
}

fn main() {
    // A bounded channel: if the consumer falls behind, the producer blocks (back-pressure).
    let (tx, rx) = sync_channel::<Reading>(8);
    let producer = thread::spawn(move || {
        let mut seed: u64 = 7;
        for t in 0..60u32 {
            // Small deterministic noise around 2 mg/m3, plus one spike at t = 45.
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
            let noise = ((seed >> 33) % 100) as f64 / 100.0 - 0.5;
            let co = if t == 45 { 6.5 } else { 2.0 + 0.4 * noise };
            tx.send(Reading { sensor: "station-1", t, co_mg_m3: co }).unwrap();
        }
    });
    let mut rolling = Rolling::new(24);
    let mut alerts = 0;
    for r in rx {
        if let Some(z) = rolling.push(r.co_mg_m3) {
            if z.abs() > 4.0 {
                alerts += 1;
                println!("ALERT {} t={} CO={:.1} z={:.1}", r.sensor, r.t, r.co_mg_m3, z);
            }
        }
    }
    producer.join().unwrap();
    println!("alerts raised: {alerts}");
}
```
@steps
- **Milestone 1: replay the real file.** Parse the CSV (it uses semicolons and decimal commas, so replace `,` with `.` before parsing numbers), skip -200 values, and send each reading into a `tokio::sync::mpsc::channel(1024)` at a configurable speed-up. *Done when:* the consumer prints how many readings it received and how many were skipped as missing.
- **Milestone 2: rolling statistics.** Turn the starter's `Rolling` into a tested module, then keep one per (sensor, metric) in a `HashMap`. Add a test that compares its mean and variance with a slow recompute over the same window. *Done when:* the fast and slow versions agree to 1e-9 on 10,000 random values.
- **Milestone 3: alert rules.** Implement three rules: z-score above 4, absolute threshold (for example CO above 10 mg/m3), and flatline (identical readings for 6 hours, a classic stuck-sensor sign). Represent rules as an enum and alerts as a struct with sensor, time, rule and value. *Done when:* replaying the real year produces a short list of alerts that you can explain one by one.
- **Milestone 4: many sensors.** Spawn 500 synthetic sensor tasks, each sending a reading every 10 ms, into one bounded channel. Count throughput every second. *Done when:* you sustain at least 50,000 readings per second on your laptop and memory stays flat for five minutes.
- **Milestone 5: back-pressure on purpose.** Make the consumer deliberately slow (sleep 1 ms per reading) and watch what happens: with a bounded channel the producers slow down; with an unbounded one memory climbs. *Done when:* your README has a short table showing memory and throughput for both cases.
- **Milestone 6: dashboard endpoint.** Share the latest state through `Arc<RwLock<...>>` (or a `tokio::sync::watch` channel) and add `GET /sensors` (latest value, mean and z-score per sensor) and `GET /alerts?since=...`. *Done when:* `curl` shows live numbers changing while the stream runs.
- **Milestone 7: evaluate the detector.** Inject 50 synthetic spikes at known times into the replay and measure how many your rules catch (recall) and how many alerts are false (precision). Tune the z-score threshold. *Done when:* the README has a precision and recall table for three thresholds.
- **Milestone 8: graceful shutdown.** Handle Ctrl+C with `tokio::signal::ctrl_c`, stop producers, drain the channel and print a final summary. *Done when:* stopping the service never loses an alert that was already detected.
@checks
- Rolling statistics match a slow recompute in tests.
- Sustained throughput above 50,000 readings per second with flat memory.
- Precision and recall measured on injected anomalies.
- `GET /sensors` and `GET /alerts` work while the stream is running.
@stretch
- Add an exponentially weighted moving average and compare its alerts with the fixed window.
- Write alerts to a Parquet file every minute for later analysis in Polars.
- Add a tiny HTML page that polls `/sensors` and draws sparklines.
- Cross-compile for a Raspberry Pi and run it on the device.
@skills
- Real-time data streaming with Rust, Tokio and async channels
- Anomaly detection on time-series sensor data
- Back-pressure, bounded queues and memory-safe concurrency
- Building monitoring APIs for industrial IoT systems
@interview
- What is back-pressure and how does a bounded channel give it to you?
- How do you compute a rolling mean and variance in constant time per update? What numerical risks are there?
- How would you evaluate an anomaly detector when you have no labelled anomalies?
- Arc<Mutex<T>>, RwLock or a watch channel: when would you choose each for shared state?
- How would you make sure no alert is lost during a deploy or restart?
@cv
Built an async Rust anomaly-detection service (Tokio, Axum) sustaining [N] sensor readings per second with flat memory, catching [X]% of injected spikes at [Y]% precision.
@readme
A data-flow diagram (sources, channel, detector, API), throughput and memory numbers, the bounded versus unbounded experiment, the precision and recall table, example alerts from the real dataset with your explanation, and how to run the replay and load test.

# PROJECT p42 | Job queue for batch ML inference | after=m14 | hours=6 | level=4 | tier=mlops | optional
@summary
A batch inference runner that takes a folder of thousands of inputs, queues one job per file, processes them on a pool of worker threads, retries the ones that fail, and reports throughput and failures at the end. It is the shape of every "score last night's data" job in an ML platform.
@usecase
Plenty of machine learning never touches a live API: an insurer classifies yesterday's claim notes, a retailer tags new product photos, a hospital trust codes discharge letters overnight. These batch jobs fail in boring ways (a corrupt file, a timeout, a full disk) and a job that crashes at 90% and starts over wastes hours of compute. ML platform engineers and data engineers build queue-and-worker systems so that work is spread across cores, failures are retried a fixed number of times, and the morning report says exactly what did not finish. At work, this runner would wrap whichever model you already have and make it safe to run unattended.
@why
It proves you understand concurrency patterns that every backend interview asks about (work queues, worker pools, retries with limits, graceful shutdown), and that you can measure throughput honestly. Because the "model" is pluggable, you can reuse the runner in other projects.
@data
**SMS Spam Collection**, UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/228/sms+spam+collection

- Licence: CC BY 4.0.
- One text file of 5,574 SMS messages, each labelled `ham` or `spam`. Split it into one file per message (a short script) so you have a realistic folder of small inputs, and corrupt a few on purpose to test retries.
- Any folder of your own images works too; then "inference" can be resizing plus a colour histogram using the `image` crate.
@layout
```text
batch-runner/
├── Cargo.toml
├── src/
│   ├── main.rs        # CLI: input dir, workers, max attempts
│   ├── queue.rs       # Job, Outcome, retry policy
│   ├── model.rs       # trait Model + a naive-Bayes spam scorer
│   └── report.rs      # throughput and failure report
├── data/sms/          # one .txt per message (git-ignored)
└── tests/
```

```text
cargo add clap@4 --features derive
cargo add rayon@1.12 anyhow@1 serde_json@1
cargo add serde@1 --features derive
```

Start with std threads and channels (module 14). Rayon comes in Milestone 6 as a comparison.

Starter: a shared queue, four workers, retries with a cap, and a deterministic report.

```rust,check
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::thread;

#[derive(Debug, Clone)]
struct Job { id: u32, attempt: u32 }

#[derive(Debug)]
enum Outcome { Done { id: u32, worker: usize, attempts: u32 }, Retry(Job), Failed { id: u32 } }

const MAX_ATTEMPTS: u32 = 3;

// Stand-in for "run the model on one file". Some jobs fail the first time, one always fails.
fn infer(job: &Job) -> Result<u32, String> {
    if job.id == 13 { return Err("corrupt input".into()); }
    if job.id % 5 == 2 && job.attempt == 1 { return Err("timeout".into()); }
    Ok(job.id * 7 % 10) // pretend class label
}

fn main() {
    let (job_tx, job_rx) = mpsc::channel::<Job>();
    let job_rx = Arc::new(Mutex::new(job_rx)); // many workers share one receiver
    let (out_tx, out_rx) = mpsc::channel::<Outcome>();

    let workers: Vec<_> = (0..4).map(|w| {
        let rx = Arc::clone(&job_rx);
        let out = out_tx.clone();
        thread::spawn(move || loop {
            let job = match rx.lock().unwrap().recv() { Ok(j) => j, Err(_) => break };
            let outcome = match infer(&job) {
                Ok(_) => Outcome::Done { id: job.id, worker: w, attempts: job.attempt },
                Err(_) if job.attempt < MAX_ATTEMPTS => Outcome::Retry(Job { attempt: job.attempt + 1, ..job }),
                Err(_) => Outcome::Failed { id: job.id },
            };
            out.send(outcome).unwrap();
        })
    }).collect();
    drop(out_tx);

    let total = 20;
    for id in 0..total { job_tx.send(Job { id, attempt: 1 }).unwrap(); }

    let (mut done, mut failed, mut retries) = (Vec::new(), Vec::new(), 0);
    while done.len() + failed.len() < total as usize {
        match out_rx.recv().unwrap() {
            Outcome::Done { id, attempts, .. } => done.push((id, attempts)),
            Outcome::Retry(job) => { retries += 1; job_tx.send(job).unwrap(); }
            Outcome::Failed { id } => failed.push(id),
        }
    }
    drop(job_tx); // closing the queue lets the workers exit
    for w in workers { w.join().unwrap(); }

    done.sort();
    let needed_retry: Vec<u32> = done.iter().filter(|(_, a)| *a > 1).map(|(id, _)| *id).collect();
    println!("done: {}, failed: {:?}, retries sent: {retries}", done.len(), failed);
    println!("succeeded after a retry: {:?}", needed_retry);
}
```
@steps
- **Milestone 1: the model trait.** Define `trait Model: Send + Sync { fn predict(&self, text: &str) -> Result<Prediction, ModelError>; }` and implement a tiny naive-Bayes spam scorer trained on 80% of the messages. *Done when:* the scorer gets above 90% accuracy on the other 20% (print a confusion matrix).
- **Milestone 2: discover jobs.** Walk the input folder, create one `Job { path, attempt }` per file, and print the count. Skip hidden files. *Done when:* the job count equals the number of message files.
- **Milestone 3: worker pool.** Use the starter's pattern: `Arc<Mutex<Receiver<Job>>>` shared by N workers, and a results channel back to the coordinator. Share the model with `Arc<dyn Model>`. *Done when:* all jobs finish and the results file has one line per input.
- **Milestone 4: retries.** Classify errors as retryable (timeout, temporary I/O) or permanent (bad UTF-8, empty file) with an enum, retry only retryable ones up to `--max-attempts`, and record why each failure happened. *Done when:* your deliberately corrupted files appear in the report as permanent failures and never loop forever.
- **Milestone 5: throughput report.** Measure jobs per second, mean and 95th-percentile time per job, and time spent waiting for the queue. Run with 1, 2, 4 and 8 workers. *Done when:* the README has a table and a sentence on where speed-up stops and why.
- **Milestone 6: compare with Rayon.** Rewrite the core as `paths.par_iter().map(...)` and compare speed and code size. Discuss what Rayon gives you and what you lose (per-job retries and progress need more thought). *Done when:* both versions produce identical predictions, checked by a test.
- **Milestone 7: resume after a crash.** Append each finished job to a results file as you go, and on start-up skip inputs already listed. *Done when:* killing the run halfway and starting again finishes the rest without redoing work.
@checks
- Every input appears exactly once in the results as success or permanent failure.
- Corrupted inputs fail permanently with a reason; nothing retries forever.
- A throughput table for 1, 2, 4 and 8 workers.
- Resume-after-crash works (tested by stopping the process midway).
@stretch
- Add a priority queue so urgent jobs jump ahead.
- Add exponential back-off with jitter between retries.
- Replace the threads with Tokio tasks and a semaphore, and call a real HTTP model endpoint.
- Run an ONNX model with the `ort` crate (2.0 is still a release candidate; pin the exact version).
@skills
- Designing batch inference pipelines for machine learning
- Concurrency in Rust: worker pools, channels, Arc and Mutex
- Fault tolerance: retries, idempotency and resumable jobs
- Performance measurement and capacity planning
@interview
- How do you share one receiver between many worker threads in Rust, and why is the Mutex needed?
- Which errors should be retried and which should not? Give examples.
- What makes a batch job idempotent, and why does that matter for retries?
- Why does adding workers stop helping after a point?
- When would you pick Rayon over a hand-built worker pool?
@cv
Built a fault-tolerant Rust batch inference runner that scored [N] documents at [X] per second on [K] cores, with bounded retries and crash-safe resume.
@readme
The architecture (queue, workers, results), the retry policy table, the 1/2/4/8-worker throughput table, the Rayon comparison, a sample failure report, and how to run it on your own folder.

# PROJECT p43 | WebAssembly data explorer in the browser | after=m16 | hours=8 | level=4 | tier=mlops | optional
@summary
A web page where anyone can drop in a CSV file and instantly see column summaries, histograms and a scatter plot, with all the number crunching done by Rust compiled to WebAssembly. Nothing is uploaded to a server, and the page is hosted free on GitHub Pages.
@usecase
Analysts in hospitals, councils and banks often cannot upload data to online tools because of privacy rules, yet they still want a quick look at a file before writing code. Browser-only tools solve this: the data never leaves the laptop. Companies such as Figma and many data-visualisation vendors use WebAssembly to run heavy code in the browser at near-native speed, and front-end-heavy data teams increasingly ship Rust modules this way. In a job you would use this approach to build an internal data-profiling page that passes an information-governance review because it has no back end.
@why
It shows range: you can take Rust beyond the command line, design a clean boundary between Rust and JavaScript, and care about performance in a real user interface. A live link you can open in an interview is very persuasive.
@data
**Palmer Penguins** by Allison Horst, Alison Hill and Kristen Gorman: https://allisonhorst.github.io/palmerpenguins/

- Licence: CC0 (public domain dedication), as stated on the page, in line with the Palmer Station LTER data policy.
- 344 penguins with 8 columns in the main table: species, island, bill length and depth, flipper length, body mass, sex and year. Small, with missing values (written `NA`), and a mix of text and numbers: a perfect test file.
- Save it as `penguins.csv` in `www/samples/`. Then test with a bigger file of your own (100 MB or more) to see where the browser struggles.
@layout
```text
wasm-explorer/
├── Cargo.toml          # crate-type = ["cdylib", "rlib"]
├── src/
│   ├── lib.rs          # #[wasm_bindgen] exports
│   └── stats.rs        # pure Rust: parse, summarise, histogram
├── www/
│   ├── index.html
│   ├── main.js         # file input, calls into WASM, draws charts
│   └── samples/penguins.csv
└── tests/stats.rs      # native tests of the pure core
```

```text
rustup target add wasm32-unknown-unknown
cargo add wasm-bindgen@0.2.130
cargo add serde@1 --features derive
cargo add serde-wasm-bindgen@0.6
cargo install wasm-bindgen-cli --version 0.2.130
```

The `wasm-bindgen` command-line tool must be exactly the same version as the crate, or it refuses to run. (`wasm-pack` 0.15 can do the build and the bindings in one step if you prefer.)

Starter: the pure core, with no browser code at all. Keeping it pure means you test it with plain `cargo test`.

```rust,check
// The pure-Rust core of the WASM explorer: no I/O, no threads, just text in and numbers out.
// Later you wrap `summarise` with #[wasm_bindgen]; keeping it pure makes it easy to test natively.

#[derive(Debug)]
struct ColumnSummary { name: String, count: usize, missing: usize, mean: f64, min: f64, max: f64 }

fn summarise(csv: &str) -> Vec<ColumnSummary> {
    let mut lines = csv.lines();
    let header: Vec<&str> = lines.next().unwrap_or("").split(',').collect();
    let mut cols: Vec<Vec<Option<f64>>> = vec![Vec::new(); header.len()];
    for line in lines {
        for (i, cell) in line.split(',').enumerate().take(header.len()) {
            cols[i].push(cell.trim().parse::<f64>().ok());
        }
    }
    header.iter().zip(cols).filter_map(|(name, col)| {
        let nums: Vec<f64> = col.iter().flatten().copied().collect();
        if nums.is_empty() { return None; } // a text column such as species
        let sum: f64 = nums.iter().sum();
        Some(ColumnSummary {
            name: name.to_string(),
            count: nums.len(),
            missing: col.len() - nums.len(),
            mean: sum / nums.len() as f64,
            min: nums.iter().cloned().fold(f64::INFINITY, f64::min),
            max: nums.iter().cloned().fold(f64::NEG_INFINITY, f64::max),
        })
    }).collect()
}

fn main() {
    let csv = "species,bill_length_mm,body_mass_g\n\
               Adelie,39.1,3750\n\
               Adelie,NA,NA\n\
               Gentoo,46.1,4500\n\
               Chinstrap,46.5,3500\n";
    println!("{:<16}{:>6}{:>8}{:>9}{:>8}{:>8}", "column", "n", "missing", "mean", "min", "max");
    for c in summarise(csv) {
        println!("{:<16}{:>6}{:>8}{:>9.1}{:>8.1}{:>8.1}", c.name, c.count, c.missing, c.mean, c.min, c.max);
    }
}
```
@steps
- **Milestone 1: hello from Rust.** Export `#[wasm_bindgen] pub fn add(a: f64, b: f64) -> f64`, build with `cargo build --target wasm32-unknown-unknown --release`, run `wasm-bindgen --target web --out-dir www/pkg target/wasm32-unknown-unknown/release/wasm_explorer.wasm`, and call it from `main.js` with `import init, { add } from './pkg/wasm_explorer.js'`. Serve the folder with `python -m http.server`. *Done when:* the page shows a number computed in Rust.
- **Milestone 2: a pure, tested core.** Grow the starter into `stats.rs`: type inference per column (number, text, empty), count, missing, mean, standard deviation, min, max and quantiles. Handle quoted fields properly (the `csv` crate works in WASM too). *Done when:* `cargo test` passes on native code with a penguins fixture.
- **Milestone 3: cross the boundary.** Export `summarise(text: &str) -> Result<JsValue, JsError>` that returns an array of objects via `serde_wasm_bindgen::to_value`. Read the file in JS with `await file.text()`. *Done when:* dropping `penguins.csv` on the page shows a summary table.
- **Milestone 4: histograms.** Export `histogram(column: &str, bins: u32)` returning counts and edges, and draw bars on a `<canvas>` (or with a small chart library). Hint: parse the file once and keep it in a `#[wasm_bindgen] struct Dataset` so each chart does not re-parse. *Done when:* clicking a numeric column shows its histogram.
- **Milestone 5: scatter and group-by.** Add a scatter plot of two chosen columns coloured by a text column, and a group-by mean table (for example body mass by species). *Done when:* the page shows Gentoo penguins are heavier, without you writing that in.
- **Milestone 6: performance.** Generate a 1,000,000-row CSV and time parse and summarise in the browser with `performance.now()`. Compare with the same logic written in plain JavaScript. Move work to a Web Worker if the page freezes. *Done when:* the README has a timing table and the page stays responsive on the big file.
- **Milestone 7: deploy.** Add a GitHub Actions workflow that installs the target and `wasm-bindgen-cli`, builds, and publishes `www/` to GitHub Pages. *Done when:* your public URL works on your phone.
@checks
- Native `cargo test` passes for the stats core.
- The live page summarises penguins.csv correctly (cross-check two means with pandas).
- Timing table for 1 million rows, Rust/WASM versus plain JavaScript.
- The page works offline once loaded (no data leaves the browser).
@stretch
- Add a correlation matrix heatmap.
- Read Parquet files in the browser (check which crates compile to wasm32 without C dependencies).
- Use WASM SIMD (`-C target-feature=+simd128`) for the sums and measure the gain.
- Package the core as an npm module so others can use it.
@skills
- Rust to WebAssembly with wasm-bindgen
- Building privacy-preserving, client-side data tools
- JavaScript interop and front-end integration
- Performance profiling in the browser
- CI/CD to GitHub Pages
@interview
- What is WebAssembly and why is it fast? What can it not do on its own?
- How do data cross between Rust and JavaScript, and what does that cost?
- Why keep the statistics core free of any browser-specific code?
- How would you stop a large file from freezing the page?
- What privacy benefit does a client-side tool give a hospital or bank?
@cv
Built a browser-based CSV explorer in Rust and WebAssembly that profiles a [N]-row file in [X] s with no server, [Y]x faster than the equivalent JavaScript.
@readme
A link to the live page, a screenshot or short GIF, a diagram of the Rust/JS boundary, the 1-million-row timing table, build and deploy instructions, and credit for Palmer Penguins (CC0).

# PROJECT p44 | Command-line data quality checker | after=m10 | hours=5 | level=3 | tier=mlops | optional
@summary
A fast command-line tool that checks a CSV file against rules written in a config file (no missing values here, numbers in this range, this column unique, these allowed codes) and prints a clear report. It returns a non-zero exit code when rules fail, so it can stop a data pipeline in CI before bad data reaches a dashboard or model.
@usecase
Bad data is expensive: a duplicated batch double-counts revenue, a column of nulls silently breaks a model, and a changed code list makes a government statistic wrong. Data governance teams, analytics engineers and data engineers write "expectations" (in tools such as Great Expectations, dbt tests or Soda) and run them on every load. UK public-sector analysts are expected to quality-assure the data behind published statistics, and Indian IT services firms run data-validation work for clients at scale. At work, this tool would run as a step in the pipeline that ingests a supplier's file each morning and stop the load if the file breaks the agreed contract.
@why
It is small enough to finish in a few evenings and useful forever. It proves you can design a config format, map it to Rust types with Serde, stream a large CSV in constant memory, and integrate with CI, which is what "production-minded" means on a CV.
@data
**Road Safety Open Data**, Department for Transport, on GOV.UK: https://www.gov.uk/government/statistical-data-sets/road-safety-open-data

- Licence: Open Government Licence v3.0 (stated in the page footer). Credit "Department for Transport" in your README.
- CSV files of reported road collisions, vehicles and casualties in Great Britain. The latest full year of collisions is about 19 MB; there are also provisional half-year files and a complete 1979-onwards file of about 1.5 GB for stress tests.
- The files use numeric codes, which the **data guide** spreadsheet on the same page decodes. That guide is your source for the allowed values in your rules.
- Columns that make good rules: `collision_index` (unique), `speed_limit` (allowed values), `number_of_vehicles` and `number_of_casualties` (positive ranges), `date` (valid and in the right year), `latitude` and `longitude` (inside Great Britain).
@layout
```text
dqcheck/
├── Cargo.toml
├── rules/road_safety.toml
├── src/
│   ├── main.rs        # clap CLI, exit codes
│   ├── rules.rs       # Rule enum + serde
│   ├── checks.rs      # streaming checks
│   └── report.rs      # text and JSON output
├── tests/fixtures/    # tiny good and bad CSVs
└── .github/workflows/ci.yml
```

```text
cargo add clap@4 --features derive
cargo add csv@1 toml@1
cargo add serde@1 --features derive
cargo add serde_json@1 anyhow@1
```

A note on YAML: crates.io now marks `serde_yaml` as deprecated (its last version is `0.9.34+deprecated`). It still works, but picking a maintained dependency is part of the job, so this guide uses TOML through the actively maintained `toml` crate. If your team standardises on YAML, look at the forks and check when each last had a release before you choose.

Starter: three rule kinds and line-numbered failures, std only.

```rust,check
use std::collections::HashSet;

// In the real tool these rules come from a YAML file; here they are built in code.
#[derive(Debug)]
enum Rule {
    NotNull { column: &'static str },
    Range { column: &'static str, min: f64, max: f64 },
    Unique { column: &'static str },
}

struct Failure { rule: String, rows: Vec<usize> }

fn check(header: &[&str], rows: &[Vec<&str>], rule: &Rule) -> Option<Failure> {
    let col = |name: &str| header.iter().position(|h| *h == name).expect("unknown column");
    let bad: Vec<usize> = match rule {
        Rule::NotNull { column } => {
            let c = col(column);
            rows.iter().enumerate().filter(|(_, r)| r[c].trim().is_empty()).map(|(i, _)| i + 2).collect()
        }
        Rule::Range { column, min, max } => {
            let c = col(column);
            rows.iter().enumerate()
                .filter(|(_, r)| match r[c].parse::<f64>() { Ok(v) => v < *min || v > *max, Err(_) => !r[c].is_empty() })
                .map(|(i, _)| i + 2).collect()
        }
        Rule::Unique { column } => {
            let c = col(column);
            let mut seen = HashSet::new();
            rows.iter().enumerate().filter(|(_, r)| !seen.insert(r[c])).map(|(i, _)| i + 2).collect()
        }
    };
    if bad.is_empty() { None } else { Some(Failure { rule: format!("{rule:?}"), rows: bad }) }
}

fn main() {
    // Line numbers count the header as line 1, like a spreadsheet.
    let text = "collision_index,speed_limit,number_of_vehicles\nA1,30,2\nA2,20,1\nA2,30,3\nA4,,2\nA5,300,1";
    let mut lines = text.lines();
    let header: Vec<&str> = lines.next().unwrap().split(',').collect();
    let rows: Vec<Vec<&str>> = lines.map(|l| l.split(',').collect()).collect();
    let rules = [
        Rule::Unique { column: "collision_index" },
        Rule::NotNull { column: "speed_limit" },
        Rule::Range { column: "speed_limit", min: 20.0, max: 70.0 },
        Rule::Range { column: "number_of_vehicles", min: 1.0, max: 50.0 },
    ];
    let failures: Vec<Failure> = rules.iter().filter_map(|r| check(&header, &rows, r)).collect();
    for f in &failures { println!("FAIL {} on lines {:?}", f.rule, f.rows); }
    println!("{} of {} rules passed", rules.len() - failures.len(), rules.len());
    // The real binary returns std::process::ExitCode::from(1) here, so CI stops the pipeline.
    println!("exit code would be {}", if failures.is_empty() { 0 } else { 1 });
}
```
@steps
- **Milestone 1: the rules file.** Design `rules/road_safety.toml` with an array of tables such as `[[rule]] kind = "range" column = "number_of_vehicles" min = 1 max = 50`. Model it as a Serde enum with `#[serde(tag = "kind", rename_all = "snake_case")]` and load it with `toml::from_str`. *Done when:* a test loads the file and a misspelt rule kind gives a helpful error naming the line.
- **Milestone 2: the CLI.** Use a clap derive struct for `dqcheck --rules rules.toml --data file.csv [--format text|json] [--max-examples 5]`. *Done when:* `dqcheck --help` reads well and a missing file gives a friendly message, not a panic.
- **Milestone 3: streaming checks.** Read rows with `csv::Reader` one at a time and keep only small per-rule state (counters, a `HashSet` for uniqueness, the first few failing line numbers). Check the header first so a missing column fails fast. *Done when:* the 1.5 GB file runs with memory staying under 300 MB (watch it in Task Manager or `top`).
- **Milestone 4: more rule kinds.** Add `allowed_values` (codes from the data guide), `regex` (for example a date pattern), and `row_count` (minimum and maximum), and a `severity` field of `error` or `warning`. *Done when:* each kind has a passing and a failing fixture test.
- **Milestone 5: the report.** Print a summary table (rule, failures, example lines) and write JSON with `--format json`. Exit with code 0 when all pass, 1 when any error rule fails, 2 for warnings only. *Done when:* an integration test in `tests/` runs the binary and asserts on the exit code.
- **Milestone 6: CI gate.** Add a workflow that runs the checker against a small committed sample and fails the build if rules break; then break the sample on a branch and watch CI go red. *Done when:* the README links to one red and one green run.
@checks
- Fixture tests for every rule kind, passing and failing.
- Exit codes 0, 1 and 2 behave as documented, checked by an integration test.
- The full 1979-onwards collisions file is checked with flat memory; time recorded in the README.
- `cargo clippy -- -D warnings` is clean.
@stretch
- Add cross-column rules, such as "number_of_casualties is at least 1 when severity is fatal".
- Add a `profile` command that proposes starter rules from the data.
- Run checks on several files in parallel with Rayon.
- Compare speed with a pandas or Great Expectations version of the same rules.
@skills
- Data quality engineering and data governance
- Rules-as-configuration design with Serde
- Streaming large CSV files in constant memory
- CI/CD integration and meaningful exit codes
- Judging the health of open-source dependencies
@interview
- How would you check that a 50 GB file has a unique key without loading it all into memory?
- Why are exit codes important for a tool that runs in a pipeline?
- Which data quality rules would you write first for a new supplier feed, and why?
- How would you stop a check from flooding the report with a million identical failures?
- What do you look at before adding a dependency to a production tool?
@cv
Built a Rust data quality CLI that validates [N] million rows of DfT road safety data against [K] config-driven rules in [X] s with flat memory, used as a CI gate.
@readme
An example rules file, the text report for one real year, the exit-code table, timing on the full file, a CI badge, the note on dependency choice, and credit to the Department for Transport (OGL v3.0).

# PROJECT p45 | Speed up a pandas bottleneck with a Rust extension | after=m16 | hours=6 | level=4 | tier=python | optional
@summary
Take a slow pandas analysis of one million retail transactions, find the hot spot with a profiler, rewrite just that function in Rust with PyO3, release Python's interpreter lock so it can use every core, and publish an honest benchmark. Your colleagues keep writing Python; they just `import` your fast function.
@usecase
Most data teams do not rewrite their stack in Rust: they keep pandas and notebooks and replace the one loop that takes 40 minutes. Retailers computing customer metrics, insurers running per-policy simulations and analytics consultancies with tight client deadlines all hit this wall. The people who can fix it (often titled "Python and Rust developer", "data engineer, performance" or "ML engineer") are rare and well paid, because they need both a data scientist's sense of the problem and a systems programmer's tools. At work you would use this project's method on any `apply`-heavy notebook: measure, move the hot loop to Rust, prove it is still correct, measure again.
@why
This is the single most direct bridge from your current Python skills to Rust jobs. It proves you can profile before optimising, build a Python wheel with maturin, pass NumPy arrays without copying, and write a fair benchmark, which interviewers love to dig into.
@data
**Online Retail II**, UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/502/online+retail+ii

- Licence: CC BY 4.0.
- 1,067,371 rows of transactions from a UK-based online retailer, 1 December 2009 to 9 December 2011, as an Excel workbook (about 43.5 MB, two sheets, one per year).
- Columns (named on the page as InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country; the workbook's own headers may differ slightly, so print them first). Negative quantities are returns and invoices starting with `C` are cancellations.
- Convert once to Parquet with pandas (`pd.read_excel(..., sheet_name=None)` then concatenate and `to_parquet`); reading Excel is slow and should not be part of your benchmark.
@layout
```text
retail-fast/
├── Cargo.toml          # [lib] crate-type = ["cdylib"]
├── pyproject.toml      # build-backend = "maturin"
├── src/lib.rs          # #[pymodule] retail_fast
├── python/
│   ├── baseline.py     # the slow pandas version
│   ├── profile.py      # cProfile / py-spy runs
│   └── bench.py        # timings for every version
├── tests/test_equal.py # Rust results == pandas results
└── data/               # retail.parquet (git-ignored)
```

```text
pip install maturin pandas pyarrow numpy pytest
cargo add pyo3@0.30
cargo add numpy@0.30
cargo add rayon@1.12
```

PyO3 0.30 names to know: `Python::attach` runs code with the interpreter attached, and `py.detach(|| ...)` releases the interpreter lock (the GIL) while pure Rust work runs; older tutorials call these `with_gil` and `allow_threads`. The numpy crate's `PyReadonlyArray1<f64>` gives you a read-only view of a NumPy array, and `.as_slice()?` turns it into a Rust slice without copying.

Starter: the hot loop in plain Rust, serial and split across threads, with a check that both agree.

```rust,check
use std::collections::HashMap;
use std::thread;

// The hot loop from the pandas notebook, in plain Rust: revenue per customer from parallel
// arrays (customer id, quantity, unit price), skipping returns (negative quantities).
fn revenue_by_customer(ids: &[u32], qty: &[i32], price: &[f64]) -> HashMap<u32, f64> {
    let mut out = HashMap::new();
    for i in 0..ids.len() {
        if qty[i] > 0 {
            *out.entry(ids[i]).or_insert(0.0) += qty[i] as f64 * price[i];
        }
    }
    out
}

// The same work split across threads: each thread builds its own map, then we merge.
// With PyO3 you would run this inside py.detach(|| ...) so Python can keep going.
fn revenue_parallel(ids: &[u32], qty: &[i32], price: &[f64], threads: usize) -> HashMap<u32, f64> {
    let chunk = ids.len().div_ceil(threads);
    let partials: Vec<HashMap<u32, f64>> = thread::scope(|s| {
        let handles: Vec<_> = (0..threads).map(|t| {
            let lo = (t * chunk).min(ids.len());
            let hi = ((t + 1) * chunk).min(ids.len());
            s.spawn(move || revenue_by_customer(&ids[lo..hi], &qty[lo..hi], &price[lo..hi]))
        }).collect();
        handles.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let mut total = HashMap::new();
    for part in partials {
        for (k, v) in part { *total.entry(k).or_insert(0.0) += v; }
    }
    total
}

fn main() {
    let n = 200_000;
    let ids: Vec<u32> = (0..n).map(|i| 12_000 + (i * 7919 % 500) as u32).collect();
    let qty: Vec<i32> = (0..n).map(|i| if i % 50 == 0 { -1 } else { 1 + (i % 6) as i32 }).collect();
    let price: Vec<f64> = (0..n).map(|i| 0.5 + (i % 40) as f64 * 0.25).collect();

    let serial = revenue_by_customer(&ids, &qty, &price);
    let parallel = revenue_parallel(&ids, &qty, &price, 4);
    let max_diff = serial.iter().map(|(k, v)| (v - parallel[k]).abs()).fold(0.0, f64::max);
    let mut top: Vec<(&u32, &f64)> = serial.iter().collect();
    top.sort_by(|a, b| b.1.partial_cmp(a.1).unwrap().then(a.0.cmp(b.0)));
    println!("customers: {}, largest serial/parallel difference: {:.1e}", serial.len(), max_diff);
    for (id, rev) in top.iter().take(3) { println!("customer {id}: £{rev:.2}"); }
}
```
@steps
- **Milestone 1: the slow baseline.** Write the analysis the way many notebooks do: for each customer, compute revenue, number of orders, days since last order and share of returns, using `groupby().apply` with a Python function. Time it on the full data. *Done when:* `baseline.py` prints a time and saves its output to `baseline.parquet` as the correctness reference.
- **Milestone 2: profile, don't guess.** Run `python -m cProfile -s cumtime baseline.py` (and `py-spy record` if you can install it) and find the function where most time goes. Then try a vectorised pandas version first: sometimes that is the real fix. *Done when:* the README shows the profiler output and the vectorised timing, and says honestly whether Rust is still worth it.
- **Milestone 3: hello, extension.** Create the crate with `maturin new` or by hand, export a `#[pyfunction]` that sums a NumPy array, run `maturin develop --release`, and import it from Python. *Done when:* `python -c "import retail_fast; print(retail_fast.total(np.arange(5.0)))"` prints 10.0.
- **Milestone 4: move the hot loop.** Pass the columns as NumPy arrays (customer id as `int64`, quantity, price, invoice day as days since an epoch) and return a dict of arrays. Encode text ids as integers in pandas first: crossing the boundary with strings is slow. *Done when:* `tests/test_equal.py` shows Rust and pandas agree for every customer (floats within 1e-9).
- **Milestone 5: release the GIL and go parallel.** Copy the inputs into Rust slices, call `py.detach(|| ...)`, and inside use Rayon (`par_chunks` plus a merge, like the starter's threads). *Done when:* the benchmark shows the speed-up from 1 to all cores, and a Python thread printing a heartbeat keeps running during the call.
- **Milestone 6: a fair benchmark.** Time each version five times after a warm-up, report the median, and include data conversion time in the Rust numbers. Run on 10k, 100k and 1M rows. *Done when:* the README has a table (pandas apply, pandas vectorised, Polars if you like, Rust serial, Rust parallel) and a short paragraph on where each wins.
- **Milestone 7: package it.** Add a GitHub Actions workflow that builds wheels with maturin for Linux, macOS and Windows and runs the pytest suite. *Done when:* a colleague could `pip install` a wheel from your release page and run the tests.
@checks
- Rust output equals the pandas reference for all customers.
- The benchmark table covers three data sizes and five methods, with conversion costs included.
- The GIL is released during the parallel section (heartbeat test).
- Wheels build in CI for three operating systems.
@stretch
- Return results as a Polars or Arrow table without copying (look at `pyo3-arrow` or `pyo3-polars`).
- Add type stubs (`.pyi`) so editors autocomplete your functions.
- Publish to TestPyPI.
- Write the same function in Numba or Cython and add it to the benchmark.
@skills
- Python performance optimisation and profiling
- Building Python extensions in Rust with PyO3 and maturin
- Zero-copy data exchange with NumPy
- Parallel computing with Rayon and releasing the GIL
- Packaging and distributing Python wheels with CI
@interview
- How did you find the bottleneck, and why profile before rewriting?
- What is the GIL and when is it safe to release it from Rust?
- Why are strings expensive to pass between Python and Rust, and how did you avoid it?
- Your Rust version is 30x faster on the function but only 3x end to end. Why?
- How do you prove the fast version gives the same answers as the slow one?
@cv
Cut a pandas customer-metrics job on 1M retail transactions from [X] min to [Y] s by moving the hot loop into a PyO3/Rayon extension, with results verified identical to the original.
@readme
The before-and-after benchmark table, the profiler screenshot, a diagram of what crosses the Python/Rust boundary, install and usage in three lines of Python, the correctness test, and credit to UCI Online Retail II (CC BY 4.0).

# PROJECT p46 | A Polars plugin: custom expression | after=m16 | hours=8 | level=5 | tier=python | optional
@summary
Write a custom Polars expression in Rust, for example a cleaned trip speed for New York taxi rides, and register it so Python users call it like any built-in: `df.with_columns(trip_speed("trip_distance", "duration"))`. It runs inside Polars' own engine, in parallel and lazily, and ships as a pip-installable wheel.
@usecase
Polars has become a standard DataFrame library in data teams, and companies with domain-specific logic (a bank's business-day rules, a logistics firm's route maths, a health team's clinical code groupings) need operations Polars does not have. Writing them as Python `map_elements` throws away Polars' speed; writing them as a plugin keeps it. Data tooling and platform engineers build such plugins so that hundreds of analysts get fast, tested, shared logic instead of copy-pasted notebook cells. At work you would package your team's most reused cleaning rule as a plugin so every pipeline computes it the same way.
@why
Very few people have shipped a Polars plugin, so it stands out on a CV for data-tooling roles. It proves you understand Arrow-style columnar data and null handling, can work with a large Rust codebase's APIs, and can package for Python users.
@data
**NYC TLC trip records** (yellow taxi, Parquet), from https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page

- Use one month. The TLC page states no licence of its own; the NYC OpenData terms of use apply (https://www.nyc.gov/html/data/terms.html). Credit NYC TLC and do not commit the files.
- Columns you need: `tpep_pickup_datetime`, `tpep_dropoff_datetime`, `trip_distance` (miles), `PULocationID`, `fare_amount`. Derive `duration` in seconds in Polars before calling your expression.
- The data is full of impossible trips (zero distance, negative times, 500 mph), which is exactly why a well-tested cleaning expression is valuable.
@layout
```text
polars-taxi-exprs/
├── Cargo.toml                   # [lib] crate-type = ["cdylib"]
├── pyproject.toml               # maturin
├── src/
│   ├── lib.rs                   # pymodule + plugin registration
│   ├── kernels.rs               # pure functions on Option<f64>
│   └── expressions.rs           # #[polars_expr] functions
├── polars_taxi_exprs/__init__.py # register_plugin_function wrappers
└── tests/test_exprs.py
```

```text
cargo add polars@0.55
cargo add pyo3-polars@0.28 --features derive
cargo add pyo3@0.29 --features extension-module,abi3-py310
cargo add serde@1 --features derive
pip install maturin polars pytest
```

Versions matter here: pyo3-polars 0.28 is built on polars 0.55 and **pyo3 0.29**, so pin pyo3 to 0.29 in this project (two different pyo3 versions in one extension will not link). Your installed Python Polars should be a recent release; if loading the plugin fails with a version error, upgrade Python Polars. The official guide is at https://docs.pola.rs/user-guide/plugins/expr_plugins/ and shows the shape you will follow: a `#[polars_expr(output_type=...)]` function taking `inputs: &[Series]` and returning `PolarsResult<Series>`, and a Python wrapper calling `register_plugin_function(plugin_path=..., function_name=..., args=..., is_elementwise=True)`.

Starter: the kernel as a plain function on `Option`s, which you can test without Polars at all.

```rust,check
// The kernel of a Polars expression plugin: average trip speed in mph, with nulls for
// impossible values. Write and test it as a plain function first; the plugin wraps it.

fn trip_speed_mph(distance_miles: Option<f64>, duration_secs: Option<i64>) -> Option<f64> {
    let (d, s) = (distance_miles?, duration_secs?);
    if d <= 0.0 || s < 60 { return None; } // zero distance or under a minute: bad meter data
    let mph = d / (s as f64 / 3600.0);
    if mph > 80.0 { None } else { Some(mph) } // faster than 80 mph in New York: data error
}

fn main() {
    let distance = [Some(2.4), Some(0.0), None, Some(15.0), Some(1.1), Some(9.0)];
    let duration = [Some(720), Some(300), Some(600), Some(2400), Some(30), Some(300)];
    let speeds: Vec<Option<f64>> = distance.iter().zip(&duration)
        .map(|(d, s)| trip_speed_mph(*d, *s))
        .collect();
    for (i, v) in speeds.iter().enumerate() {
        match v {
            Some(mph) => println!("row {i}: {mph:.1} mph"),
            None => println!("row {i}: null"),
        }
    }
    let valid = speeds.iter().flatten().count();
    println!("{valid} of {} rows valid", speeds.len());
}
```
@steps
- **Milestone 1: kernels first.** Put `trip_speed_mph` (from the starter), `fare_per_mile` and `is_airport_zone` (from the zone lookup table) in `kernels.rs` as pure functions over `Option` values, with unit tests for nulls, zeros and extreme values. *Done when:* `cargo test` passes and you have written down your cleaning rules in the README.
- **Milestone 2: the first expression.** Following the official guide, write `#[polars_expr(output_type=Float64)] fn trip_speed(inputs: &[Series]) -> PolarsResult<Series>` that reads two Float64 inputs and zips them through your kernel. Check input types and return a clear error for the wrong dtype. *Done when:* it compiles to a wheel with `maturin develop --release`.
- **Milestone 3: register from Python.** In `__init__.py`, write `def trip_speed(distance, duration) -> pl.Expr` that calls `register_plugin_function` with `is_elementwise=True`. *Done when:* `df.with_columns(trip_speed("trip_distance", "duration_s"))` works on a real month in both eager and lazy mode.
- **Milestone 4: test from Python.** Write pytest cases comparing your expression with a slow `map_elements` version on 10,000 random rows, including nulls. *Done when:* the results are identical and the tests run in CI.
- **Milestone 5: an expression with keyword arguments.** Add `clean_speed(max_mph=80.0)` by taking a Serde-deserialisable kwargs struct, as the guide shows. *Done when:* changing `max_mph` from Python changes how many rows become null.
- **Milestone 6: benchmark.** Compare your plugin, native Polars expressions written by hand (`pl.when(...)`), and `map_elements` on one full month. *Done when:* the README has a timing table. Expect the plugin and native expressions to be close, and `map_elements` to be far slower; explain why.
- **Milestone 7: publish a wheel.** Build wheels in GitHub Actions with maturin's action and attach them to a release (TestPyPI is a good rehearsal). *Done when:* a fresh virtual environment can `pip install` your wheel and run the README example.
@checks
- Rust unit tests for every kernel and pytest tests against a slow reference.
- Works in lazy mode (`scan_parquet(...).with_columns(...).collect()`).
- Benchmark table with three methods on a full month.
- A wheel installs in a clean environment.
@stretch
- Add an aggregation-style expression (for example a robust median of speeds per zone) and set `is_elementwise=False` correctly.
- Return a struct column (speed and a reason code for nulls).
- Support Python Polars on Windows, macOS and Linux in CI.
- Write a short blog post on what you learned about Polars internals.
@skills
- Extending Polars with Rust expression plugins
- Columnar data processing and null semantics (Apache Arrow)
- Python packaging with maturin and wheels
- Writing reusable data-cleaning libraries for analytics teams
- Testing across a Python/Rust boundary
@interview
- Why is `map_elements` slow compared with a plugin or a native expression?
- What does is_elementwise tell the Polars engine, and what breaks if you set it wrongly?
- How do you handle nulls in a columnar kernel?
- Why must the pyo3 version match the one pyo3-polars uses?
- How would you version and release a plugin that many analysts depend on?
@cv
Built and published a Polars expression plugin in Rust that cleans NYC taxi trip speeds [X]x faster than the Python map_elements equivalent, with pytest-verified identical results.
@readme
A three-line usage example, the cleaning rules, the benchmark table, install instructions for the wheel, the version-pinning note, and credit to NYC TLC.

# PROJECT p47 | Geospatial nearest-facility finder | after=m16 | hours=6 | level=4 | tier=python | optional
@summary
For every postcode in a region, find the nearest hospital and its distance using an R-tree spatial index, then summarise who lives more than a set distance from care. It answers a real public-health question in seconds instead of hours, and exports data for a map.
@usecase
Access to services is a core question in public health: NHS commissioners, integrated care boards, local councils and charities all ask "who lives more than 10 km from an A&E or a GP?" when planning services or responding to closures. The same nearest-neighbour problem appears in retail (nearest store), logistics (nearest depot) and telecoms (nearest mast). Public health analysts, GIS analysts and location data scientists do this work; it is a common task in UK public-sector and consultancy job adverts. At work you would use this tool to produce the access table behind a service-change consultation.
@why
Spatial indexes are a classic data-structures topic that interviewers like, and geospatial skills are in steady demand. The project proves you can work with real messy open data, choose the right distance metric, and verify a fast algorithm against a slow one.
@data
Two open datasets:

1. **OpenStreetMap** hospitals (and clinics), from a regional extract published by Geofabrik: https://download.geofabrik.de/europe/united-kingdom/england.html. England's 47 subregions range from about 2 MB (Rutland) to 125 MB (Greater London) as `.osm.pbf`; start with one county. Licence: **ODbL 1.0**. You must credit OpenStreetMap contributors and say the data is under the ODbL, as explained at https://www.openstreetmap.org/copyright. Filter features tagged `amenity=hospital` (and `amenity=clinic` or `healthcare=*` if you want more).
2. **ONS Postcode Directory (ONSPD)**, from the Office for National Statistics: https://www.ons.gov.uk/methodology/geography/geographicalproducts/postcodeproducts. Free to download from the ONS Open Geography Portal as CSV, updated quarterly, with a 1-metre grid reference for every UK postcode (the CSV also carries latitude and longitude; check the column names in the user guide that comes with the download). ONS content is under the Open Government Licence v3.0 except where stated, and the product includes Royal Mail and Ordnance Survey data, so follow the attribution notes in its user guide.

Columns that matter: postcode, latitude, longitude, and a "terminated" date (keep only live postcodes).
@layout
```text
nearest-care/
├── Cargo.toml
├── src/
│   ├── main.rs        # CLI: region, facility file, radius
│   ├── facilities.rs  # read OSM extract -> Vec<Facility>
│   ├── postcodes.rs   # read ONSPD CSV (live postcodes only)
│   ├── index.rs       # rstar RTree + haversine refine
│   └── export.rs      # CSV and GeoJSON output
├── data/              # .osm.pbf and ONSPD csv (git-ignored)
└── tests/oracle.rs    # R-tree answers == brute force answers
```

```text
cargo add rstar@0.14
cargo add geo@0.34
cargo add osmpbf@0.3
cargo add csv@1 anyhow@1 serde_json@1
cargo add serde@1 --features derive
cargo add clap@4 --features derive
```

API notes from the docs: `rstar::primitives::GeomWithData<[f64; 2], usize>` stores a point with an id, `RTree::bulk_load(vec)` builds the tree in one go, and `tree.nearest_neighbor(point)` returns the closest item. geo 0.34 computes great-circle distance with `use geo::{Distance, Haversine, Point};` then `Haversine.distance(p1, p2)` in metres, with points as (longitude, latitude).

Starter: the brute-force answer with a hand-written haversine. It becomes your test oracle.

```rust,check
// Nearest facility by great-circle distance. This brute-force version is slow for millions of
// postcodes, but it is always right, so it becomes the test oracle for your R-tree version.

const EARTH_RADIUS_KM: f64 = 6371.0088;

fn haversine_km(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (lat1, lon1) = (a.0.to_radians(), a.1.to_radians());
    let (lat2, lon2) = (b.0.to_radians(), b.1.to_radians());
    let h = ((lat2 - lat1) / 2.0).sin().powi(2) + lat1.cos() * lat2.cos() * ((lon2 - lon1) / 2.0).sin().powi(2);
    2.0 * EARTH_RADIUS_KM * h.sqrt().asin()
}

fn nearest_brute<'a>(p: (f64, f64), facilities: &'a [(&'a str, (f64, f64))]) -> (&'a str, f64) {
    facilities.iter()
        .map(|(name, loc)| (*name, haversine_km(p, *loc)))
        .min_by(|a, b| a.1.partial_cmp(&b.1).unwrap())
        .unwrap()
}

fn main() {
    // Made-up clinics (latitude, longitude) around South Wales, for illustration only.
    let hospitals = [
        ("Clinic A (north Swansea)", (51.6857, -3.9333)),
        ("Clinic B (west Swansea)", (51.6097, -3.9850)),
        ("Clinic C (Cardiff)", (51.5070, -3.1906)),
        ("Clinic D (Newport)", (51.5816, -3.0040)),
    ];
    let places = [("Swansea centre", (51.6214, -3.9436)), ("Neath", (51.6630, -3.8040)), ("Bridgend", (51.5043, -3.5769))];
    for (name, loc) in places {
        let (h, km) = nearest_brute(loc, &hospitals);
        println!("{name:<15} -> {h} ({km:.1} km)");
    }
    // Sanity check against a known distance: London to Paris is about 344 km.
    println!("London-Paris: {:.0} km", haversine_km((51.5074, -0.1278), (48.8566, 2.3522)));
}
```
@steps
- **Milestone 1: get the facilities.** Read the county's `.osm.pbf` with `osmpbf::ElementReader` and keep nodes and ways tagged `amenity=hospital` (for a way, average its node positions as a simple centroid). Write `facilities.csv` with name, latitude, longitude and OSM id. *Done when:* the count looks right for your county and you have spot-checked three on a map.
- **Milestone 2: get the postcodes.** Stream the ONSPD CSV with the `csv` crate, keep live postcodes inside your county's bounding box, and drop rows with missing coordinates. *Done when:* you print the number of postcodes kept and dropped.
- **Milestone 3: brute force.** For a sample of 1,000 postcodes, find the nearest facility with the starter's method. Time it and estimate how long all postcodes would take. *Done when:* you have the oracle results saved for tests.
- **Milestone 4: the R-tree.** Project longitude and latitude to a flat approximation for the index (multiply longitude by the cosine of your county's mean latitude), bulk-load `GeomWithData` points, and for each postcode take the top few candidates from `nearest_neighbor_iter` and refine with true haversine distance. *Done when:* `tests/oracle.rs` shows identical nearest facilities for the 1,000 sample postcodes.
- **Milestone 5: run everything and summarise.** Compute nearest facility and distance for all postcodes, then the share of postcodes beyond 5, 10 and 20 km. *Done when:* the README has an access table and the total runtime, compared with your brute-force estimate.
- **Milestone 6: coverage map data.** Export a GeoJSON of postcodes coloured by distance band (or aggregated to a grid if it is too big), and view it in a free GIS tool or on geojson.io. *Done when:* a screenshot of the map is in the README with OSM and ONS attribution.
- **Milestone 7: call it from Python.** Wrap the nearest-facility function with PyO3 so a notebook can pass arrays of coordinates and get back facility ids and distances. *Done when:* a short notebook reproduces the access table from Python.
@checks
- R-tree and brute-force answers match on a 1,000-postcode sample.
- Full-county run time recorded, with the speed-up over brute force.
- Access table by distance band and a map screenshot with attribution.
- The README states the licences (ODbL for OSM, OGL plus attribution notes for ONSPD).
@stretch
- Use road travel time instead of straight-line distance (look at open routing engines) and compare the two maps.
- Simulate closing one hospital and report how many postcodes cross the 10 km line.
- Weight postcodes by population using census small-area data.
- Compare rstar with geo's `BallTree` for point-only queries.
@skills
- Geospatial data analysis (OpenStreetMap, postcode data)
- Spatial indexing with R-trees and nearest-neighbour search
- Choosing distance metrics: haversine versus projected coordinates
- Public health access analysis for service planning
- Exposing Rust functions to Python with PyO3
@interview
- Why can't you just use Euclidean distance on latitude and longitude?
- How does an R-tree speed up nearest-neighbour search? What is its worst case?
- How did you prove the fast method gives the same answer as the slow one?
- What licence obligations come with OpenStreetMap data?
- How would you turn straight-line access into travel-time access?
@cv
Built a Rust nearest-facility engine (rstar R-tree, haversine refinement) that matched [N] postcodes to hospitals in [X] s, [Y]x faster than brute force, producing an access table for public-health planning.
@readme
The access table, a map screenshot, the brute-force versus R-tree timing, the projection trick explained in two sentences, licence and attribution text for OSM (ODbL) and ONSPD (OGL with its notes), and how to run it for another county.

# PROJECT p48 | Capstone: hospital wait-time forecaster | after=m16 | hours=14 | level=5 | tier=capstone | optional
@summary
A complete forecasting product for NHS England elective waiting lists: a pipeline that ingests the official monthly Referral to Treatment (RTT) releases, models the number of patients waiting over 18 weeks for each trust, serves forecasts with intervals from a Rust API, and publishes a written case study. Plan it as a 4 to 6 week portfolio project.
@usecase
Waiting lists are one of the most watched numbers in UK public life, and every NHS trust, integrated care board and the national team plans capacity around them. Analysts produce these forecasts every month, often in spreadsheets, and a forecast that is wrong by a few thousand patients means theatre lists, staff rotas and outsourcing budgets set at the wrong level. The roles are NHS data scientists and analysts, health consultancy data teams, and the Indian and UK IT services firms that build analytics platforms for health systems. At work, this product would refresh automatically the day new statistics are published and give each trust's planning team a forecast and an honest error range.
@why
A capstone has to look like work, not homework. This one shows the full arc an employer cares about: messy official data, a reproducible pipeline, models that beat simple baselines, an API, automated tests and deployment, and a write-up that a non-technical manager could follow. It is also a strong talking point for UK health-data roles.
@data
**Consultant-led Referral to Treatment (RTT) Waiting Times**, published by NHS England: https://www.england.nhs.uk/statistics/statistical-work-areas/rtt-waiting-times/

- Monthly since March 2007, with one page per financial year. For example the 2026-27 page (https://www.england.nhs.uk/statistics/statistical-work-areas/rtt-waiting-times/rtt-data-2026-27/) lists, per month, a "Full CSV data file" (a zip of a few MB), provider-level spreadsheets and the statistical press notice.
- Licence: these are official statistics; the GOV.UK release page for each month (for example https://www.gov.uk/government/statistics/referral-to-treatment-waiting-times-statistics-for-consultant-led-elective-care-for-september-2026) carries the statement that content is available under the Open Government Licence v3.0. Credit "NHS England" in everything you publish.
- In the full CSV, each row is a period, provider (trust), commissioner, treatment function and pathway type, with counts of patients in weekly waiting-time bands. Open one file and write down the exact column names before coding: you want the provider code and name, the incomplete-pathways rows, and the week-band columns from which you can compute "total waiting" and "waiting over 18 weeks".
- Trusts merge and change codes over time. Keep a small mapping file and explain it in the case study.
@layout
```text
rtt-forecaster/
├── Cargo.toml                 # a Cargo workspace
├── crates/
│   ├── ingest/                # download list -> unzip -> tidy Parquet
│   ├── model/                 # baselines, ETS, backtesting
│   └── api/                   # axum service
├── data/
│   ├── raw/                   # monthly zips (git-ignored)
│   └── tidy/rtt.parquet       # one row per trust per month
├── docs/case-study.md
├── Dockerfile
└── .github/workflows/{ci.yml,refresh.yml}
```

```text
cargo add polars@0.55 --features lazy,parquet,csv
cargo add augurs@0.11 --features ets,mstl
cargo add axum@0.8
cargo add tokio@1 --features full
cargo add serde@1 --features derive
cargo add serde_json@1 anyhow@1 zip@9
cargo add tracing@0.1 tracing-subscriber@0.3
```

augurs (0.11) brings exponential smoothing (`AutoETS`) and MSTL decomposition behind feature flags; its models implement `Fit` and `Predict`, and `predict(horizon, 0.95)` returns point forecasts with a 95% interval.

Architecture in one picture:

```text
 NHS England monthly zips
          │  ingest (scheduled GitHub Action)
          ▼
 tidy Parquet: trust × month ──► model: backtest, pick per trust ──► forecasts.parquet
                                                                         │
                                                         axum API ◄──────┘
                                         GET /trusts  GET /forecast/{code}?h=6
                                                         │
                                         free-tier host (Render or Hugging Face Space)
```

Starter: a rolling-origin backtest of two baselines on a made-up series. Every model you add must beat these.

```rust,check
// Backtest two simple forecasters on a monthly series of "patients waiting over 18 weeks".
// Any fancy model you add later (ETS, MSTL) must beat these baselines to earn its place.

fn naive(history: &[f64], horizon: usize) -> Vec<f64> {
    vec![*history.last().unwrap(); horizon]
}

// Holt's linear trend: a smoothed level plus a smoothed slope.
fn holt(history: &[f64], horizon: usize, alpha: f64, beta: f64) -> Vec<f64> {
    let mut level = history[0];
    let mut trend = history[1] - history[0];
    for &y in &history[1..] {
        let prev = level;
        level = alpha * y + (1.0 - alpha) * (level + trend);
        trend = beta * (level - prev) + (1.0 - beta) * trend;
    }
    (1..=horizon).map(|h| level + h as f64 * trend).collect()
}

fn mae(actual: &[f64], forecast: &[f64]) -> f64 {
    actual.iter().zip(forecast).map(|(a, f)| (a - f).abs()).sum::<f64>() / actual.len() as f64
}

fn main() {
    // 36 months of a made-up trust: a slow rise, a winter bump each January, small wobbles.
    let series: Vec<f64> = (0..36).map(|m| {
        let trend = 5000.0 + 40.0 * m as f64;
        let winter = if m % 12 == 0 { 250.0 } else { 0.0 };
        let wobble = ((m * 37) % 11) as f64 * 15.0 - 75.0;
        trend + winter + wobble
    }).collect();

    // Rolling-origin backtest: train on everything before month t, forecast 3 months ahead.
    let horizon = 3;
    let (mut e_naive, mut e_holt, mut folds) = (0.0, 0.0, 0);
    for t in (24..=36 - horizon).step_by(3) {
        let (train, test) = (&series[..t], &series[t..t + horizon]);
        e_naive += mae(test, &naive(train, horizon));
        e_holt += mae(test, &holt(train, horizon, 0.5, 0.2));
        folds += 1;
    }
    println!("folds: {folds}");
    println!("naive MAE: {:.0} patients", e_naive / folds as f64);
    println!("holt  MAE: {:.0} patients", e_holt / folds as f64);
    let next = holt(&series, 3, 0.5, 0.2);
    println!("next 3 months: {:.0}, {:.0}, {:.0}", next[0], next[1], next[2]);
}
```
@steps
- **Milestone 1 (week 1): ingest one month.** Download one Full CSV zip by hand, unzip it in Rust, filter incomplete pathways, sum the week bands into `total_waiting` and `over_18_weeks` per provider, and write tidy Parquet. *Done when:* England's total for that month matches the figure in that month's statistical press notice (to within rounding).
- **Milestone 2 (week 1): ingest the history.** Extend to at least 36 months (more is better), handle column-name changes between years, and add the trust code mapping for mergers. *Done when:* a test checks every month has a plausible England total and no trust appears twice in a month.
- **Milestone 3 (week 2): baselines and backtesting.** Implement naive, seasonal naive and drift forecasts, and a rolling-origin backtest at horizons 1, 3 and 6 months, scoring MAE and MAPE per trust. *Done when:* a table of baseline errors for every trust is written to `reports/baselines.csv`.
- **Milestone 4 (week 2): real models.** Fit augurs `AutoETS` per trust (and MSTL if you find yearly seasonality), backtest them the same way, and choose the best model per trust by backtest error, falling back to a baseline when nothing beats it. *Done when:* you can state "ETS beats the best baseline for N of M trusts, by a median of X%".
- **Milestone 5 (week 3): honest intervals.** Check interval coverage: in the backtest, how often did the real value fall inside the 80% and 95% intervals? If coverage is poor, widen intervals using backtest errors. *Done when:* the case study has a coverage table.
- **Milestone 6 (week 3): the API.** Serve `GET /trusts`, `GET /forecast/{code}?h=6` (history, forecast, intervals, model name, backtest error) and `GET /health` from precomputed forecasts loaded at start-up. Add request logging with `tracing`. *Done when:* integration tests call every route and an unknown trust code returns 404.
- **Milestone 7 (week 4): automate and deploy.** Write a Dockerfile (multi-stage: build with the Rust image, run on a slim image), deploy to a free tier (Render's free web services sleep after 15 minutes idle and get 750 free hours a month; Hugging Face Docker Spaces expect port 7860), and add a monthly scheduled GitHub Action that re-runs ingest and modelling and commits new forecasts. *Done when:* a public URL serves forecasts and the README shows the last refresh date.
- **Milestone 8 (weeks 5 to 6): the case study.** Write `docs/case-study.md` for a planning manager: the problem, the data and its quirks, the method in plain English, results against baselines, interval coverage, limitations (policy changes, trust mergers, validation sprints), and what you would do next. *Done when:* a friend without a data background can explain your conclusion back to you.
@checks
- Ingested England totals match the published press notices for at least three months you spot-check.
- Backtest tables at horizons 1, 3 and 6, with the chosen model beating baselines for most trusts.
- Interval coverage reported and close to nominal (or explained).
- CI runs fmt, clippy and tests; a scheduled workflow refreshes data monthly.
- A live public endpoint and a published case study.
@stretch
- Add explanatory variables (referrals, clock stops) and compare with the univariate models.
- Forecast by specialty (treatment function) for one large trust.
- Add a small front-end chart page served by the same binary.
- Use hierarchical reconciliation so trust forecasts add up to the England forecast.
@skills
- Time-series forecasting and backtesting (exponential smoothing, baselines, prediction intervals)
- End-to-end data pipelines on official public-sector statistics
- REST API development in Rust with Axum
- Docker, CI/CD and scheduled data refreshes
- Communicating analytical results to non-technical stakeholders (case study)
- NHS performance data (RTT, 18-week standard)
@interview
- Why must every forecasting model be compared with naive baselines?
- Explain rolling-origin backtesting. Why not a single train-test split?
- What does it mean for a 95% interval to have good coverage, and how did you check it?
- How did you handle trust mergers and code changes in the data?
- Walk me through what happens, end to end, on the day a new month of data is published.
@cv
Built and deployed an NHS waiting-list forecasting service in Rust (Polars, augurs, Axum) covering [N] trusts, beating naive baselines by [X]% MAE at a 3-month horizon, refreshed automatically each month.
@readme
A one-paragraph summary for a manager, the architecture diagram, the live URL, backtest and coverage tables, one chart per example trust, how to run the pipeline locally, the refresh schedule, a link to the case study, and the NHS England / OGL v3.0 credit.

# PROJECT p49 | Capstone: fraud scoring microservice | after=m16 | hours=14 | level=5 | tier=capstone | optional
@summary
A production-style fraud scoring service: train a model on synthetic mobile-money transactions, export it, serve scores from a Rust microservice with a strict latency budget, prove the p99 latency under load, and add metrics a fraud operations team would watch. Plan it as a 4 to 6 week portfolio project.
@usecase
Every card payment, UPI transfer and mobile-money transaction is scored for fraud in a few milliseconds before it is approved. Fintechs, banks and payment processors in London and Bengaluru run these services at tens of thousands of requests per second, where a slow scorer delays payments and a bad one either lets fraud through or blocks honest customers. Fraud data scientists build the models; ML engineers and backend engineers (increasingly in Rust, for predictable latency) build the scoring services; fraud operations analysts watch the dashboards. At work, this service would sit in the payment path, return a score and a decision, and publish metrics so the team notices when fraud patterns or latency change.
@why
It combines the two things fintech interviewers probe hardest: model quality on a very imbalanced problem, and engineering under a latency budget. Showing a p99 measured under load, not a single timing, marks you out as someone who thinks like a production engineer.
@data
**PaySim synthetic mobile-money transactions**, on Kaggle: https://www.kaggle.com/datasets/ealaxi/paysim1 ("Synthetic Financial Datasets For Fraud Detection").

- Generated by the PaySim simulator from patterns in real mobile-money logs, so it contains no real customers. Downloading needs a free Kaggle account. Read the licence shown on that page before you publish anything derived from it, and do not commit the CSV to Git.
- About six million rows, one per transaction, with a time step, transaction type, amount, origin and destination balances before and after, and an `isFraud` label. Fraud is a tiny fraction of rows, so accuracy is a useless metric here.
- **No-account alternative:** write your own small simulator in Rust (customers with balances, five transaction types, and a fraud pattern of "transfer everything out, then cash out"), seeded so it is reproducible. It is a great exercise and lets you control the fraud rate. Use it for load testing either way.
@layout
```text
fraud-scorer/
├── Cargo.toml              # workspace
├── train/                  # Python: features, model, export (or Rust linfa)
├── crates/
│   ├── features/           # shared feature code (used by trainer and server)
│   ├── server/             # axum: POST /score, GET /metrics, GET /health
│   └── loadgen/            # replays transactions at a target rate
├── models/model.json       # exported weights + feature spec + version
├── dashboards/             # Grafana JSON or a simple HTML page
├── Dockerfile
└── docs/case-study.md
```

```text
cargo add axum@0.8
cargo add tokio@1 --features full
cargo add serde@1 --features derive
cargo add serde_json@1 anyhow@1
cargo add linfa@0.9 linfa-logistic@0.9 ndarray@0.16
cargo add metrics@0.25 metrics-exporter-prometheus@0.19
cargo add hdrhistogram@7
cargo add tracing@0.1 tracing-subscriber@0.3
```

Two ways to get a model into Rust. **Path A** (recommended first): train logistic regression in Rust with linfa-logistic (`FittedLogisticRegression` has `params()`, `intercept()` and `predict_probabilities()`), or in scikit-learn, and export the weights to JSON; scoring is then a dot product. **Path B** (stretch): train gradient-boosted trees in Python, export to ONNX, and serve with the `ort` crate. ort 2.0 is still a release candidate (2.0.0-rc.15 at the time of writing), so pin the exact version and read its getting-started guide.

Architecture:

```text
 client ──POST /score {txn}──► axum handler ──► features (shared crate) ──► model (in memory, Arc)
                                     │                                         │
                                     └── metrics: latency histogram, score histogram, decisions
 loadgen ──► N req/s ──► server            Prometheus /metrics ──► dashboard
```

Starter: scoring with exported weights and the nearest-rank percentiles you will report.

```rust,check
// Scoring a transaction with a logistic model exported as plain numbers, plus the latency
// percentiles your dashboard will show. No crates, so you can see every step.

struct Model { intercept: f64, weights: [f64; 4] }

struct Txn { amount: f64, is_transfer: bool, balance_before: f64, balance_after: f64 }

fn features(t: &Txn) -> [f64; 4] {
    let emptied = if t.balance_before > 0.0 && t.balance_after == 0.0 { 1.0 } else { 0.0 };
    [
        (1.0 + t.amount).ln(),
        if t.is_transfer { 1.0 } else { 0.0 },
        emptied,
        // A balance that does not add up is a classic synthetic-fraud signal.
        if (t.balance_before - t.amount - t.balance_after).abs() > 0.01 { 1.0 } else { 0.0 },
    ]
}

fn score(m: &Model, t: &Txn) -> f64 {
    let z = m.intercept + m.weights.iter().zip(features(t)).map(|(w, x)| w * x).sum::<f64>();
    1.0 / (1.0 + (-z).exp())
}

// Nearest-rank percentile on a sorted slice.
fn percentile(sorted: &[u32], p: f64) -> u32 {
    let rank = ((p / 100.0) * sorted.len() as f64).ceil() as usize;
    sorted[rank.clamp(1, sorted.len()) - 1]
}

fn main() {
    let model = Model { intercept: -9.0, weights: [0.45, 1.8, 2.6, 1.2] };
    let txns = [
        Txn { amount: 120.0, is_transfer: false, balance_before: 900.0, balance_after: 780.0 },
        Txn { amount: 181_000.0, is_transfer: true, balance_before: 181_000.0, balance_after: 0.0 },
        Txn { amount: 9_500.0, is_transfer: true, balance_before: 20_000.0, balance_after: 10_500.0 },
    ];
    for (i, t) in txns.iter().enumerate() {
        let p = score(&model, t);
        println!("txn {i}: p(fraud) = {p:.3} -> {}", if p > 0.5 { "BLOCK" } else { "allow" });
    }
    // Pretend latencies in microseconds from a load test (fixed, so the output is stable).
    let mut lat: Vec<u32> = (0..1000u32).map(|i| 180 + (i * 37 % 120) + if i % 97 == 0 { 2500 } else { 0 }).collect();
    lat.sort_unstable();
    println!("p50={}us p95={}us p99={}us max={}us", percentile(&lat, 50.0), percentile(&lat, 95.0), percentile(&lat, 99.0), lat[lat.len() - 1]);
}
```
@steps
- **Milestone 1 (week 1): understand the data.** Profile the data in Polars or pandas: fraud rate by transaction type, amount distributions, and the balance columns. Split by time step (train on early steps, test on later ones), never randomly. *Done when:* a short notebook or report shows which transaction types ever contain fraud and your time-based split.
- **Milestone 2 (week 1): shared features.** Write the feature code once in a Rust crate (log amount, type one-hot, "account emptied", balance mismatch, amount relative to balance) and, if you train in Python, call the same crate through PyO3 so training and serving cannot disagree. *Done when:* a test feeds the same transaction through both paths and gets identical feature vectors.
- **Milestone 3 (week 2): train and evaluate properly.** Train logistic regression with class weighting; report precision-recall AUC, recall at a fixed 1% false-positive rate, and a confusion matrix at your chosen threshold. Pick the threshold with a cost argument (a missed fraud costs the amount; a false alarm costs a customer call). *Done when:* `models/model.json` contains weights, threshold, feature list and a version string, and the report explains the threshold.
- **Milestone 4 (week 2): the service.** Load the model once into `Arc<Model>` in axum `State`; `POST /score` validates the JSON (reject negative amounts with 422), computes features, and returns score, decision, model version and a request id. *Done when:* integration tests cover a normal, a fraudulent-looking and an invalid transaction.
- **Milestone 5 (week 3): load test and the latency budget.** Write `loadgen` with Tokio to send transactions at fixed rates (500, 2,000, 5,000 per second) and record latency in an HDR histogram, or use a tool such as `oha`. Build the server with `--release`. *Done when:* the README has a table of p50, p95 and p99 latency per rate, and you state the rate at which p99 crosses 10 ms on your machine.
- **Milestone 6 (week 3): monitoring.** Expose Prometheus metrics: request latency histogram, score distribution, decisions per minute and errors. Add a dashboard (Grafana, or a small HTML page polling `/metrics`). Reuse your drift ideas from the monitoring project to compare today's score distribution with training. *Done when:* a screenshot shows the dashboard during a load test.
- **Milestone 7 (week 4): ship it.** Multi-stage Dockerfile, CI with fmt, clippy, tests and a quick load smoke test, and deployment to a free tier (Render free web services or a Hugging Face Docker Space on port 7860). Add model hot reload: a new `model.json` swaps in without downtime (the `arc-swap` crate, or an `RwLock`). *Done when:* the public URL scores a transaction and the README shows a model version change without a restart.
- **Milestone 8 (weeks 5 to 6): case study.** Write `docs/case-study.md`: the business problem, data limits (synthetic), metric choice, threshold and its cost reasoning, latency results, monitoring, and what would change with real data (feature stores, graph features, human review queues). *Done when:* it reads like an internal design document a fintech would circulate.
@checks
- Time-based split; PR-AUC and recall at fixed false-positive rate reported.
- Training and serving produce identical features (tested).
- Latency table at three request rates, with p99 under your stated budget at the target rate.
- Metrics endpoint and a dashboard screenshot.
- CI green, Docker image builds, a live endpoint and a case study.
@stretch
- Path B: serve a gradient-boosted model through ONNX with `ort` and compare latency and recall with Path A.
- Add velocity features (transactions per account in the last N steps) with an in-memory store, and measure their latency cost.
- Shadow mode: score with two models at once and log disagreements.
- Add rate limiting and request timeouts with `tower` middleware.
@skills
- Fraud detection modelling on highly imbalanced data
- Low-latency model serving in Rust (Axum, Tokio)
- Load testing and latency percentiles (p50, p95, p99)
- Production monitoring with Prometheus metrics and dashboards
- Model versioning, hot reload and safe deployment
- Docker and CI/CD for ML services
@interview
- Why is accuracy meaningless for fraud, and which metrics did you use instead?
- How did you choose the decision threshold?
- What is p99 latency and why do teams care about it more than the average?
- How do you stop training-serving skew in features?
- How would you roll out a new model safely to a live payment flow?
@cv
Built a Rust fraud-scoring microservice (Axum, linfa) serving [N] requests/s at [X] ms p99, with recall of [Y]% at a 1% false-positive rate, Prometheus monitoring and zero-downtime model reloads.
@readme
The architecture diagram, model metrics (PR-AUC, recall at 1% FPR, confusion matrix), the latency table per request rate, a dashboard screenshot, the live URL and a `curl` example, how to run the load test, a link to the case study, and a clear note that the data is synthetic.

# PROJECT p50 | Capstone: retrieval-augmented assistant for public datasets | after=m16 | hours=16 | level=5 | tier=capstone | optional
@summary
An assistant that helps people find the right open dataset: harvest catalogue metadata from data.gov.uk, embed every description with a sentence-embedding model running in Rust, index the vectors, and answer questions such as "monthly hospital waiting times by trust" with the best datasets, why they match and links to them. Measure retrieval quality on your own test set, deploy it, and write it up. Plan it as a 5 to 6 week portfolio project.
@usecase
Government portals hold tens of thousands of datasets, and analysts, journalists, researchers and civil servants waste hours searching with keywords that do not match the publisher's wording ("car crashes" versus "road collisions"). Retrieval-augmented generation (RAG) is now the most common way companies put language models to work on their own documents, and the hard, valuable part is the retrieval and its evaluation, not the chatbot. AI engineers, search engineers and data product teams in UK and Indian firms, and in government digital services, build exactly this. At work, the same design would let staff search an internal data catalogue or policy library and get grounded answers with sources.
@why
RAG is in a large share of current AI job adverts, but most portfolios show a notebook that calls a hosted API. Doing the embeddings in Rust with Candle, building the index yourself, and proving quality with recall@k and MRR on a labelled set shows real understanding. The deployment and case study turn it into a product.
@data
**data.gov.uk catalogue metadata**, via its public CKAN API, documented at https://guidance.data.gov.uk/get_data/api_documentation/

- Base URL `https://data.gov.uk/api/action/`; search with `package_search` using `q`, `fq` (filters such as organisation) and `rows`. The guidance says no API key is needed and there are no rate limits; be polite anyway (one request at a time, cache everything you fetch).
- Each dataset record has a title, description (notes), publisher organisation, tags, licence and a list of resources (files) with formats and links. Store the raw JSON, then a tidy table.
- Licence: the guidance page states content is available under the Open Government Licence v3.0 except where otherwise stated. Individual datasets carry their own licence field: show it in your answers.
- Stretch source: India's Open Government Data Platform (data.gov.in) also offers a catalogue and API, which needs a free registered key. Check its licence page yourself before harvesting.

**Embedding model**: `sentence-transformers/all-MiniLM-L6-v2` on Hugging Face (https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2): Apache-2.0 licence, 384-dimensional vectors, safetensors weights available, and the model card describes mean pooling followed by L2 normalisation.
@layout
```text
open-data-rag/
├── Cargo.toml                    # workspace
├── crates/
│   ├── harvest/                  # CKAN API -> raw JSON -> tidy Parquet
│   ├── embed/                    # candle BERT + tokenizer + mean pooling
│   ├── index/                    # flat cosine index, then HNSW
│   ├── api/                      # axum: POST /ask, GET /dataset/{id}
│   └── eval/                     # recall@k, MRR on the labelled set
├── eval/questions.jsonl          # your 60+ labelled questions
├── data/                         # raw and tidy metadata, vectors (git-ignored)
├── Dockerfile
└── docs/case-study.md
```

```text
cargo add reqwest@0.13 --features json
cargo add tokio@1 --features full
cargo add serde@1 --features derive
cargo add serde_json@1 anyhow@1
cargo add candle-core@0.11 candle-nn@0.11 candle-transformers@0.11
cargo add tokenizers@1 hf-hub@1
cargo add axum@0.8
cargo add polars@0.55 --features parquet
```

In candle-transformers 0.11, `candle_transformers::models::bert` has `Config`, `BertModel::load(vb, &config)` and `forward(&input_ids, &token_type_ids, Some(&attention_mask))`, returning one vector per token, which you mean-pool. Feature flags and APIs of `tokenizers` and `hf-hub` change between major versions: read their docs.rs pages for the versions you add.

Architecture:

```text
 data.gov.uk CKAN API ─► harvest ─► tidy metadata ─► embed (MiniLM, 384-d) ─► vector index
                                                                         │
  user question ─► embed ─► top-k search (+ keyword boost) ─► ranked datasets + reasons + links
                                     │
                         optional: an LLM writes a short answer grounded only in those records
```

Starter: TF-IDF retrieval and recall@k in plain Rust. It is your baseline, and its miss on "traffic accident statistics" shows why you need embeddings.

```rust,check
use std::collections::{HashMap, HashSet};

// Retrieval you can evaluate before any neural model: TF-IDF vectors, cosine similarity,
// and recall@k on a tiny hand-labelled question set. Embeddings later replace `vectorise`.

fn tokens(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| w.len() > 2)
        .map(String::from)
        .collect()
}

fn vectorise(text: &str, idf: &HashMap<String, f64>) -> HashMap<String, f64> {
    let mut v = HashMap::new();
    for t in tokens(text) { *v.entry(t).or_insert(0.0) += 1.0; }
    for (t, w) in v.iter_mut() { *w *= idf.get(t).copied().unwrap_or(0.0); }
    v
}

fn cosine(a: &HashMap<String, f64>, b: &HashMap<String, f64>) -> f64 {
    let dot: f64 = a.iter().map(|(t, w)| w * b.get(t).unwrap_or(&0.0)).sum();
    let norm = |v: &HashMap<String, f64>| v.values().map(|w| w * w).sum::<f64>().sqrt();
    if dot == 0.0 { 0.0 } else { dot / (norm(a) * norm(b)) }
}

fn main() {
    let docs = [
        ("road-safety", "Road safety data: reported road collisions, vehicles and casualties in Great Britain"),
        ("rtt", "NHS referral to treatment waiting times for consultant-led elective care in England"),
        ("air", "Air quality monitoring: hourly nitrogen dioxide and particulate readings by site"),
        ("schools", "School performance tables: exam results and pupil numbers for schools in England"),
    ];
    let n = docs.len() as f64;
    let mut df: HashMap<String, f64> = HashMap::new();
    for (_, text) in &docs {
        for t in tokens(text).into_iter().collect::<HashSet<_>>() { *df.entry(t).or_insert(0.0) += 1.0; }
    }
    let idf: HashMap<String, f64> = df.into_iter().map(|(t, d)| (t, (n / d).ln() + 1.0)).collect();
    let index: Vec<(&str, HashMap<String, f64>)> = docs.iter().map(|(id, t)| (*id, vectorise(t, &idf))).collect();

    let questions = [
        ("how long are hospital waiting times", "rtt"),
        ("car crash casualties by year", "road-safety"),
        ("nitrogen dioxide levels near me", "air"),
        ("traffic accident statistics", "road-safety"), // no shared words: embeddings fix this
    ];
    let k = 1;
    let mut hits = 0;
    for (q, gold) in questions {
        let qv = vectorise(q, &idf);
        let mut ranked: Vec<(&str, f64)> = index.iter().map(|(id, v)| (*id, cosine(&qv, v))).collect();
        ranked.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap().then(a.0.cmp(b.0)));
        let top: Vec<&str> = ranked.iter().take(k).map(|r| r.0).collect();
        let ok = top.contains(&gold);
        if ok { hits += 1; }
        println!("{:<38} -> {:<12} {}", q, top[0], if ok { "hit" } else { "miss" });
    }
    println!("recall@{k} = {}/{}", hits, questions.len());
}
```
@steps
- **Milestone 1 (week 1): harvest.** Page through `package_search` results (CKAN uses `rows` and `start` for paging) with reqwest, save raw JSON per page, and build a tidy table: id, title, notes, organisation, tags, licence, resource formats, URL. Respect the service: one request at a time, a short pause, and a local cache so reruns hit disk. *Done when:* you have at least 5,000 dataset records and a script that refreshes only what changed.
- **Milestone 2 (week 1): the evaluation set, before any model.** Write 60 or more realistic questions with the dataset ids that correctly answer them (include synonyms, acronyms and vague questions). Split into a development set and a held-out test set. *Done when:* `eval/questions.jsonl` exists and you have not looked at any model's output yet.
- **Milestone 3 (week 2): keyword baseline.** Grow the starter into BM25 over title, tags and notes and score recall@5, recall@10 and MRR on the development set. *Done when:* the baseline numbers are in `reports/eval.md`.
- **Milestone 4 (week 2): embeddings in Rust.** Download MiniLM with hf-hub, tokenise with `tokenizers`, run `BertModel::forward`, mean-pool with the attention mask and L2-normalise. Check against the Python sentence-transformers library on five sentences. *Done when:* cosine similarity between your vectors and Python's is above 0.999 for each sentence, and you have embedded every dataset (time it).
- **Milestone 5 (week 3): index and hybrid search.** Start with a flat index (a `Vec<[f32; 384]>` and a dot product: fast enough for tens of thousands of rows), then try an approximate index such as HNSW and measure the speed and recall trade-off. Combine BM25 and vector scores (for example reciprocal rank fusion). *Done when:* the eval report compares BM25, vectors and hybrid on the development set.
- **Milestone 6 (week 3): the API.** `POST /ask` returns the top datasets with title, publisher, licence, link, score and a "why it matched" line (matching tags or the best sentence from the description); `GET /dataset/{id}` returns the full record. Optionally add a generated summary from an LLM that is told to use only the returned records and cite them. *Done when:* integration tests cover a normal question, an empty question and a question with no good match (return "no confident match" below a score threshold instead of guessing).
- **Milestone 7 (week 4): test-set evaluation and error analysis.** Run every method once on the held-out test set. Read the 10 worst misses and group them (vague question, missing metadata, wrong publisher wording). *Done when:* the eval report has final numbers and an error-analysis table.
- **Milestone 8 (weeks 5 to 6): deploy and write up.** Dockerise with the model weights baked in or downloaded at start-up, deploy to a Hugging Face Docker Space (port 7860) or another free tier, add a tiny HTML search page, and write `docs/case-study.md` covering the problem, data, evaluation design, results, failure modes, costs and responsible-use notes (licences, no personal data, when not to trust the answer). *Done when:* a public URL answers questions and the case study links to the eval report.
@checks
- A labelled question set with a held-out test split, created before modelling.
- Rust embeddings match Python's within 0.999 cosine similarity.
- Recall@5, recall@10 and MRR for BM25, vector and hybrid search on the test set.
- The API refuses low-confidence answers instead of guessing.
- Live deployment, CI green, and a case study with error analysis.
@stretch
- Add data.gov.in (with a registered key) and support questions that span both catalogues.
- Fine-tune or swap the embedding model and measure the change on your test set.
- Add filters (publisher, format, licence) to the API and the page.
- Quantise the model or embeddings and measure speed, memory and recall.
@skills
- Retrieval-augmented generation (RAG) system design
- Text embeddings and semantic search (Candle, BERT-style models)
- Vector indexes, hybrid search and ranking fusion
- Information retrieval evaluation (recall@k, MRR, error analysis)
- Data harvesting from public APIs
- Deploying ML services with Docker on free cloud tiers
@interview
- Why build the evaluation set before choosing a model?
- How does mean pooling turn token vectors into a sentence vector, and why normalise?
- When is a flat index good enough, and when do you need HNSW?
- How do you combine keyword and vector search, and why does it help?
- How does your assistant avoid making things up?
@cv
Built a Rust RAG search service over [N] data.gov.uk datasets (Candle embeddings, hybrid BM25 + vector search, Axum), raising recall@5 from [X]% (keyword) to [Y]% on a held-out question set.
@readme
The live URL and a screenshot, the architecture diagram, the evaluation table (BM25, vector, hybrid) with recall@5, recall@10 and MRR, three example questions with answers, the error analysis, how to rebuild the index, licence notes (OGL v3.0 for the catalogue, Apache-2.0 for MiniLM), and a link to the case study.
