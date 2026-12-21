# PROJECT p8 | Personal expenses tracker from a bank CSV export | after=m08 | hours=3 | level=1 | tier=foundations | optional
@summary
Turn the CSV file your bank lets you download into a monthly spending report: clean the dates and amounts, sort every transaction into a category with simple keyword rules, and print a month-by-category table. It is your first real data-cleaning job in Rust, using only `Vec`, `String`, structs and maps.
@usecase
Every finance team, fintech and accounting firm does this job at scale: bank and card feeds arrive as messy CSV, and someone has to normalise dates, turn "£1,234.50" and "(45.00)" into numbers and map free-text descriptions to categories before anyone can report on them. Open-banking apps in the UK and expense tools used by Indian IT services firms all have a categorisation engine at their core. Bookkeepers who do it by hand in Excel lose hours each month, and a wrong sign or a float rounding error ends up in a client's accounts. At work, the same code becomes the first stage of a reconciliation pipeline or a feature generator for a spending-insights model.
@why
Small, but it practises the habits that matter in data jobs: never store money as a float, count and report the rows you reject rather than silently dropping them, and keep business rules (categories) as data instead of hard-coding them. You also get a tool you will actually use.
@data
Your own bank's CSV export. Most UK and Indian banks offer "download statement as CSV" in online banking; column names, date formats and sign conventions differ from bank to bank (some use one signed Amount column, others split Money in and Money out). **Do not commit your real statement to GitHub**: put it in `data/private/` and add that folder to `.gitignore`.

So that everyone can start straight away, use this sample (save it as `data/sample.csv`). It contains the traps real exports have: a quoted field with a comma, a thousands separator, a bracketed negative and a broken row.

```text
Date,Description,Amount
03/01/2026,TESCO STORES 2041,-42.18
05/01/2026,"UBER *TRIP, LONDON",-12.40
06/01/2026,SALARY ACME LTD,"2,850.00"
12/01/2026,AMAZON MKTPLACE,(23.99)
31/01/2026,NETFLIX.COM,-10.99
02/02/2026,Tesco Express,-8.25
oops,broken row,abc
14/02/2026,TFL TRAVEL CH,-6.80
28/02/2026,PRET A MANGER,-5.45
```
Columns that matter: the transaction date (UK banks usually write DD/MM/YYYY), the description (free text) and the amount (or the two in/out columns).
@layout
```text
expenses/
├── Cargo.toml
├── rules.txt            # keyword,category  one per line
├── data/
│   ├── sample.csv
│   └── private/         # your real exports (git-ignored)
└── src/
    └── main.rs
```
No dependencies: this project uses the standard library only. Create it with `cargo new expenses`.
@steps
- **Milestone 1: read the file line by line.** Use `std::fs::read_to_string("data/sample.csv")` and `.lines().enumerate().skip(1)` to skip the header. Print each line with its line number. *Hint:* `read_to_string` returns a `Result`; for now `.expect("could not read data/sample.csv")` is fine (module 09 shows the better way). *Done when:* all 9 data lines print, numbered 2 to 10.
- **Milestone 2: split CSV fields properly.** `line.split(',')` breaks `"UBER *TRIP, LONDON"` into two fields. Write `split_csv(line: &str) -> Vec<String>` that walks the characters and tracks whether you are inside quotes (and treats `""` inside quotes as one `"`). *Key idea:* a small state machine over `chars()`. *Done when:* `split_csv("a,\"b, c\",d")` gives three fields.
- **Milestone 3: clean dates and amounts into a struct.** Define `struct Txn { date: (u16, u8, u8), description: String, pence: i64 }`. Write `parse_date` for DD/MM/YYYY and `parse_pence` that strips `£`, commas and spaces, handles a leading minus and brackets, and builds pence from the pounds and pence parts as integers. Both return `Option`, so a bad row gives `None`. *Hint:* never call `.parse::<f64>()` on money; `0.1 + 0.2 != 0.3` in floating point. *Done when:* the broken row is counted as rejected and every other row becomes a `Txn`.
- **Milestone 4: categorise with rules kept as data.** Load `rules.txt` (lines like `tesco,Groceries`) into a `Vec<(String, String)>`; the first rule whose keyword appears in the lower-cased description wins, otherwise "Uncategorised". *Watch out:* "ne**tfl**ix" contains "tfl", so a rule for TfL travel matches Netflix. Put more specific rules first, and print every description that fell into "Uncategorised" so you can improve the rules. *Done when:* Netflix is "Subscriptions" and TfL is "Transport".
- **Milestone 5: monthly summary table.** Accumulate into `BTreeMap<(u16, u8), BTreeMap<String, i64>>` (a `BTreeMap` keeps months and categories sorted for free). Print money in, money out and the net per month, with `{:>10.2}` alignment, converting pence to pounds only when printing. *Done when:* January shows Income 2850.00 and the totals per month add up to the sum of that month's rows.
- **Milestone 6: make it a command-line tool.** Read the file path from `std::env::args().nth(1)` and the rules path from an optional second argument. Print a short usage message instead of panicking when the path is missing. *Done when:* `cargo run -- data/sample.csv rules.txt` works and `cargo run` with no arguments prints the usage line.
- **Milestone 7: test the tricky parts.** Add a `#[cfg(test)] mod tests` with cases for `parse_pence` ("(45.00)", "£1,234.5", "-0.07", "abc") and `split_csv` (escaped quotes, empty last field). *Done when:* `cargo test` passes with at least 8 assertions.

This complete, std-only version of the core pipeline compiles and runs as it is; use it to check your own work, not as a starting point to copy:

```rust,check
use std::collections::BTreeMap;

#[derive(Debug, Clone, PartialEq)]
struct Txn {
    date: (u16, u8, u8), // (year, month, day)
    description: String,
    pence: i64,          // negative = money out
}

/// Split one CSV line, honouring double quotes ("ACME, LTD" stays one field).
fn split_csv(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut cur = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' if in_quotes && chars.peek() == Some(&'"') => { cur.push('"'); chars.next(); }
            '"' => in_quotes = !in_quotes,
            ',' if !in_quotes => fields.push(std::mem::take(&mut cur)),
            _ => cur.push(c),
        }
    }
    fields.push(cur);
    fields
}

/// "03/01/2026" (UK day/month/year) -> (2026, 1, 3)
fn parse_date(s: &str) -> Option<(u16, u8, u8)> {
    let mut parts = s.trim().split('/');
    let d: u8 = parts.next()?.parse().ok()?;
    let m: u8 = parts.next()?.parse().ok()?;
    let y: u16 = parts.next()?.parse().ok()?;
    if parts.next().is_some() || !(1..=12).contains(&m) || !(1..=31).contains(&d) { return None; }
    Some((y, m, d))
}

/// "£1,234.50", "-12.3", "(45.00)" -> pence. Never goes through f64.
fn parse_pence(s: &str) -> Option<i64> {
    let mut t: String = s.trim().chars().filter(|c| !matches!(c, '£' | ',' | ' ')).collect();
    let mut negative = false;
    if t.starts_with('(') && t.ends_with(')') { negative = true; t = t[1..t.len() - 1].to_string(); }
    if let Some(rest) = t.strip_prefix('-') { negative = !negative; t = rest.to_string(); }
    let (pounds, frac) = t.split_once('.').unwrap_or((&t, "0"));
    let pounds: i64 = if pounds.is_empty() { 0 } else { pounds.parse().ok()? };
    let frac = format!("{:0<2}", frac);
    if frac.len() != 2 { return None; }
    let p = pounds * 100 + frac.parse::<i64>().ok()?;
    Some(if negative { -p } else { p })
}

fn categorise(desc: &str, rules: &[(&str, &str)]) -> String {
    let d = desc.to_lowercase();
    rules.iter()
        .find(|(keyword, _)| d.contains(keyword))
        .map(|(_, cat)| cat.to_string())
        .unwrap_or_else(|| "Uncategorised".to_string())
}

fn main() {
    let csv = "Date,Description,Amount\n\
03/01/2026,TESCO STORES 2041,-42.18\n\
05/01/2026,\"UBER *TRIP, LONDON\",-12.40\n\
06/01/2026,SALARY ACME LTD,\"2,850.00\"\n\
31/01/2026,NETFLIX.COM,-10.99\n\
02/02/2026,Tesco Express,-8.25\n\
oops,broken row,abc\n\
14/02/2026,TFL TRAVEL CH,-6.80\n";
    // Order matters: "netflix" must come before "tfl".
    let rules = [("tesco", "Groceries"), ("uber", "Transport"), ("netflix", "Subscriptions"), ("tfl", "Transport"),
                 ("salary", "Income")];

    let mut txns = Vec::new();
    let mut rejected = 0;
    for (n, line) in csv.lines().enumerate().skip(1) {
        let f = split_csv(line);
        match (f.first().and_then(|s| parse_date(s)), f.get(2).and_then(|s| parse_pence(s))) {
            (Some(date), Some(pence)) => txns.push(Txn { date, description: f[1].clone(), pence }),
            _ => { rejected += 1; eprintln!("line {}: skipped {:?}", n + 1, line); }
        }
    }

    // (year, month) -> category -> pence
    let mut summary: BTreeMap<(u16, u8), BTreeMap<String, i64>> = BTreeMap::new();
    for t in &txns {
        let cat = categorise(&t.description, &rules);
        *summary.entry((t.date.0, t.date.1)).or_default().entry(cat).or_insert(0) += t.pence;
    }
    for ((y, m), cats) in &summary {
        println!("{y}-{m:02}");
        for (cat, p) in cats {
            println!("  {:<15} {:>10.2}", cat, *p as f64 / 100.0);
        }
    }
    println!("{} transactions, {} rejected", txns.len(), rejected);
    assert_eq!(parse_pence("(45.00)"), Some(-4500));
    assert_eq!(parse_pence("£1,234.5"), Some(123450));
    assert_eq!(split_csv("a,\"b, c\",d"), vec!["a", "b, c", "d"]);
}
```
@checks
- `cargo test` passes, including the bracketed-negative, thousands-separator and escaped-quote cases.
- On `data/sample.csv` the report shows two months, Income 2850.00 in January, and "1 rejected" with the line number of the broken row.
- The sum of all categories for a month equals the sum of that month's amounts (add a test that checks this on the sample).
- `cargo clippy` shows no warnings.
@stretch
- Support a second bank format (separate "Money in" and "Money out" columns, or YYYY-MM-DD dates) chosen by a `--format` flag, keeping both parsers behind one function signature.
- Flag likely duplicates: same date, amount and description appearing twice (a classic double-import bug).
- Write the cleaned transactions back out as a tidy CSV (ISO dates, pence as integers, category column) ready for pandas or Excel.
- Find recurring payments: descriptions that appear in at least three different months with similar amounts.
@skills
- Data cleaning and validation of financial data (dates, currency, signs)
- Rule-based categorisation and reporting
- Safe money handling with integer minor units
- Rust collections: Vec, String, BTreeMap; unit testing
@interview
- Why should money never be stored as a floating-point number, and what do you use instead?
- How do you handle rows that fail validation in a pipeline, and how do you make that visible?
- A keyword rule misclassifies transactions. How would you detect and fix that systematically?
- How would you make the categorisation rules editable by non-developers?
@cv
Built a Rust command-line tool that cleans and categorises bank CSV exports (quoted fields, bracketed negatives, thousands separators), processing [N] transactions in [X] ms with [Y]% automatically categorised and every rejected row reported.
@readme
Show the monthly table produced from `data/sample.csv`, the format of `rules.txt`, the exact command to run, a short "why pence, not floats" paragraph, and the list of edge cases your tests cover. Never include real statement data or screenshots of it.

# PROJECT p9 | Weather station summariser | after=m09 | hours=3 | level=1 | tier=foundations | optional
@summary
Read a real weather station's daily history from NOAA's Global Historical Climatology Network (GHCN-Daily), a fixed-width text format scientists have used for decades, and produce monthly minimum, mean and maximum temperatures plus the hottest and coldest days on record. The focus is error handling: bad rows, missing values and quality flags.
@usecase
Climate and weather data feeds insurers pricing flood and heat risk, energy companies forecasting demand, agritech firms advising farmers in India, the Met Office and university research groups, and ESG teams in banks. The raw data is full of gaps, sentinel values (-9999) and quality flags; an analyst who averages a -9999 into a July mean gets nonsense that can end up in a pricing model. Teams need small, reliable converters that turn archival formats into clean monthly statistics and say exactly what was skipped and why. This project is that converter.
@why
It is the ideal first `Result` project: every line can fail in several distinct ways, and you will model those failures as your own error enum with `Display`, convert I/O errors with `From`, and use `?` to keep the happy path readable. Fixed-width parsing also teaches byte offsets and string slicing carefully.
@data
**GHCN-Daily** (Global Historical Climatology Network, daily), published by NOAA's National Centers for Environmental Information (NCEI): more than 100,000 stations in 180 countries and territories.

- Product page: https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily
- Format description (read section III): https://ncei.noaa.gov/pub/data/ghcn/daily/readme.txt
- Station list, to find a station ID near you: https://www.ncei.noaa.gov/pub/data/ghcn/daily/ghcnd-stations.txt
- Example station file (Phoenix Sky Harbor airport, USA, records from 1933, good for heat extremes): https://www.ncei.noaa.gov/pub/data/ghcn/daily/all/USW00023183.dly

**Licence:** the US data.gov catalogue entry lists the dataset under CC0 1.0 (public domain dedication): https://catalog.data.gov/dataset/global-historical-climatology-network-daily-ghcn-daily-version-3 . NCEI asks you to cite the dataset (Menne et al. 2012 and the dataset DOI given in the readme) and gives no warranty, so put the citation in your README.

**How to download:** no account is needed. Save one station's `.dly` file into `data/` (a big airport station is a few megabytes). To pick your own, search the station list for a place name; then the file is `all/<STATION_ID>.dly` in the same folder as the example above. Some countries have patchier coverage, so prefer long-running airport stations.

**Format (one line = one station, one month, one element):** characters 1-11 station ID, 12-15 year, 16-17 month, 18-21 element (`TMAX`, `TMIN`, `PRCP`, ...), then 31 groups of 8 characters, one per day: a 5-character value and three 1-character flags (measurement, quality, source). Temperatures are in **tenths of °C** and precipitation in tenths of mm; **-9999 means missing**, including the unused days of 30-day months. A non-blank quality flag means the value failed one of NOAA's checks.
@layout
```text
weather/
├── Cargo.toml
├── data/
│   └── USW00023183.dly
└── src/
    ├── main.rs        # arguments, printing
    ├── dly.rs         # MonthRecord, parse_dly
    └── error.rs       # ParseError, AppError
```
No dependencies: standard library only.
@steps
- **Milestone 1: look at the raw file.** Print the first three lines and their lengths with `{:?}` and `.len()`. Count the characters by hand against the readme so you trust the offsets. Convert 1-based "columns 12-15" into the 0-based Rust range `11..15`. *Done when:* you can point at the year, month, element and the first day's value in a printed line.
- **Milestone 2: a custom error type.** Write `enum ParseError { TooShort { len: usize }, BadNumber { field: &'static str, text: String } }` and implement `Display` and `std::error::Error` for it. *Key idea:* an enum lets the caller react differently to each failure. *Done when:* `println!("{e}")` prints a sentence a human can act on.
- **Milestone 3: parse one line into a struct.** `fn parse_dly(line: &str) -> Result<MonthRecord, ParseError>` checks the length first (so slicing cannot panic), reads year and month with a helper that maps `ParseIntError` into your error, then loops over 31 day groups (`start = 21 + day * 8`). Store each day as `Option<i32>`: `None` if the value is -9999 or the quality flag is not a space. *Hint:* checking the length before slicing is what makes `line[11..15]` safe. *Done when:* the test below passes on a hand-built line.
- **Milestone 4: read the whole file with `?`.** Create `enum AppError { Io(std::io::Error), Parse { line: usize, source: ParseError } }` with `impl From<std::io::Error> for AppError`, so `std::fs::read_to_string(path)?` works inside `fn run(path: &str) -> Result<Summary, AppError>`. Decide a policy: a corrupt line is skipped and counted, a missing file stops the program. *Done when:* a wrong path prints one clear error and exits with code 1, and a corrupted line is reported but does not stop the run.
- **Milestone 5: monthly min, mean and max.** For `TMAX` (and separately `TMIN`), keep `(min, sum, count, max)` per `(year, month)` in a `BTreeMap`. Only compute a mean when at least 20 valid days exist, otherwise print "insufficient data". Convert tenths of a degree only when printing. *Done when:* your July means for Phoenix are around 40 °C for TMAX, which is plausible for that city.
- **Milestone 6: hottest and coldest days, and data quality.** Track the maximum TMAX and minimum TMIN with their dates. Print how many values were missing and how many were rejected by quality flags, per element. *Done when:* the program prints the record days and a data-quality line like `TMAX: 33,210 valid, 412 missing, 9 failed QC`.
- **Milestone 7: choose a range from the command line.** Accept `weather <file> [from_year] [to_year]` and report a single year or a decade. *Done when:* `cargo run -- data/USW00023183.dly 2020 2024` prints five years of monthly rows.

A compact, runnable version of milestones 2, 3, 5 and 6 (it builds test lines in code so it needs no file):

```rust,check
use std::collections::BTreeMap;
use std::fmt;

#[derive(Debug, PartialEq)]
enum ParseError {
    TooShort { len: usize },
    BadNumber { field: &'static str, text: String },
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            ParseError::TooShort { len } => write!(f, "line is {len} characters, expected 269"),
            ParseError::BadNumber { field, text } => write!(f, "{field} is not a number: {text:?}"),
        }
    }
}

impl std::error::Error for ParseError {}

#[derive(Debug)]
struct MonthRecord {
    year: i32,
    month: u32,
    element: String,
    values: Vec<Option<i32>>, // one per day; None = missing or failed quality check
}

fn num(line: &str, range: std::ops::Range<usize>, field: &'static str) -> Result<i32, ParseError> {
    let text = line[range].trim();
    text.parse().map_err(|_| ParseError::BadNumber { field, text: text.to_string() })
}

/// Parse one row of a GHCN-Daily .dly file (fixed width, 0-based byte ranges).
fn parse_dly(line: &str) -> Result<MonthRecord, ParseError> {
    if line.len() < 269 {
        return Err(ParseError::TooShort { len: line.len() });
    }
    let year = num(line, 11..15, "YEAR")?;
    let month = num(line, 15..17, "MONTH")? as u32;
    let element = line[17..21].to_string();
    let mut values = Vec::with_capacity(31);
    for day in 0..31 {
        let start = 21 + day * 8;
        let v = num(line, start..start + 5, "VALUE")?;
        let qflag = &line[start + 6..start + 7];
        values.push(if v == -9999 || qflag != " " { None } else { Some(v) });
    }
    Ok(MonthRecord { year, month, element, values })
}

/// Build a .dly row for tests: every day gets `base + day`, except the given day which is missing.
fn fake_row(year: i32, month: u32, element: &str, base: i32, missing_day: usize) -> String {
    let mut s = format!("USW00023183{year:04}{month:02}{element}");
    for day in 0..31 {
        let v = if day == missing_day { -9999 } else { base + day as i32 };
        s.push_str(&format!("{v:>5}  0")); // value, MFLAG, QFLAG, SFLAG
    }
    s
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let file = [
        fake_row(2025, 7, "TMAX", 410, 30), // July: 41.0 °C upwards; day 31 missing
        fake_row(2025, 7, "TMIN", 280, 3),
        fake_row(2025, 7, "PRCP", 0, 31),
        "USW00023183202508TMAX  oops".to_string(), // a corrupt line
    ];
    // (year, month) -> (min, sum, count, max) in tenths of °C
    let mut monthly: BTreeMap<(i32, u32), (i32, i64, u32, i32)> = BTreeMap::new();
    let mut hottest: Option<(i32, i32, u32, usize)> = None;
    for (n, line) in file.iter().enumerate() {
        let rec = match parse_dly(line) {
            Ok(r) => r,
            Err(e) => { eprintln!("line {}: {e}", n + 1); continue; }
        };
        if rec.element != "TMAX" { continue; }
        for (day, v) in rec.values.iter().enumerate() {
            let Some(v) = *v else { continue };
            let e = monthly.entry((rec.year, rec.month)).or_insert((i32::MAX, 0, 0, i32::MIN));
            e.0 = e.0.min(v); e.1 += v as i64; e.2 += 1; e.3 = e.3.max(v);
            if hottest.map_or(true, |h| v > h.0) { hottest = Some((v, rec.year, rec.month, day + 1)); }
        }
    }
    for ((y, m), (min, sum, count, max)) in &monthly {
        let mean = *sum as f64 / *count as f64 / 10.0;
        println!("{y}-{m:02} TMAX  min {:.1}  mean {mean:.1}  max {:.1}  ({count} days)",
            *min as f64 / 10.0, *max as f64 / 10.0);
    }
    if let Some((v, y, m, d)) = hottest {
        println!("hottest day: {y}-{m:02}-{d:02} at {:.1} °C", v as f64 / 10.0);
    }
    assert_eq!(parse_dly("short").unwrap_err(), ParseError::TooShort { len: 5 });
    Ok(())
}
```
@checks
- Unit tests cover: a valid line, a short line, a non-numeric value, a -9999 value and a value with a quality flag set.
- Running on a real station file prints a monthly table, the record hottest and coldest days and a data-quality summary, and finishes in under a second for a single station (time it with `std::time::Instant` in a release build).
- A missing file gives a one-line error and exit code 1, never a panic backtrace.
- No `unwrap()` on anything read from the file (search your code for it).
@stretch
- Add precipitation: wettest month on record and the longest dry spell (consecutive days with PRCP = 0).
- Compare two decades (1991-2000 vs 2015-2024) and print the change in mean July TMAX, with the number of valid days behind each figure.
- Process every station in a country from the all-stations archive in parallel with `std::thread::scope`, one thread per chunk of files.
- Export tidy CSV (`station,date,element,value`) and plot it in Python to check your numbers.
@skills
- Parsing legacy fixed-width scientific data formats
- Handling missing values, sentinel values and data-quality flags
- Robust error handling with custom error types (Rust `Result`, `?`, `From`)
- Time-series aggregation (monthly statistics, extremes)
@interview
- What is the difference between a missing value and an invalid value, and how did you treat each?
- When should a data pipeline stop, and when should it skip a record and carry on?
- How does `?` decide which error type to return, and what does `From` have to do with it?
- Why is slicing a `&str` by byte range risky, and how did you make it safe here?
@cv
Wrote a Rust parser for NOAA GHCN-Daily fixed-width climate records with typed error handling and quality-flag filtering, summarising [N] years of daily data for a station in [X] ms and reporting [Y] missing and [Z] rejected readings.
@readme
Include: which station and years you used, the dataset citation and CC0 licence note, a monthly table excerpt, the record days, the data-quality counts, and a short explanation of the .dly format with a diagram of one line's columns.

# PROJECT p10 | Step-count and sleep habit report | after=m08 | hours=2 | level=1 | tier=foundations | optional
@summary
Build a weekly health-habit report from a wearable export: daily step totals, sleep duration, goal streaks and a week-by-week summary. A short project about structs, sorting and descriptive statistics, with a sample-data generator so your numbers match everyone else's.
@usecase
Digital health companies, NHS weight-management and diabetes-prevention programmes, insurers with activity-based rewards and corporate wellbeing platforms all turn wearable data into simple, motivating summaries: "you hit your goal 5 days this week", "your longest streak is 9 days". The analysis is not hard, but it must be correct with gaps (a watch left on the charger), consistent across users, and explainable to a non-technical audience. Data scientists in these teams often prototype in pandas and then need a fast, reliable service to compute the same metrics for every user every night.
@why
You will practise designing a struct for one day of data, using `Option` for missing sleep, writing a streak algorithm (a classic interview question), computing a median properly and sorting by more than one key. It is small enough for an evening and makes a friendly first portfolio piece.
@data
Use a synthetic export so that nobody needs to share personal health data. The program below generates 28 days of steps and sleep with a fixed seed (so everyone gets the same numbers), including some missing nights. If you own a wearable, most apps let you export your own data as CSV; keep it out of the repository.

The generated CSV has three columns: `date` (ISO `YYYY-MM-DD`), `steps` (whole number) and `sleep_minutes` (blank when the watch was not worn overnight).
@layout
```text
habits/
├── Cargo.toml
├── data/
│   └── days.csv        # written by `cargo run -- generate`
└── src/
    └── main.rs
```
No dependencies: standard library only.
@steps
- **Milestone 1: generate the sample data.** Write the tiny random-number generator from the example below and a `sample_csv(days)` function, then save its output to `data/days.csv` with `std::fs::write`. *Key idea:* a fixed seed makes "random" data reproducible, which is what you want for tests. *Done when:* `data/days.csv` has a header and 28 rows, and some `sleep_minutes` cells are empty.
- **Milestone 2: load days into structs.** `struct Day { date: String, steps: u32, sleep_minutes: Option<u32> }`. Parse each line with `split(',')`; an empty sleep cell becomes `None` because `"".parse::<u32>()` fails. *Done when:* you print `28 days loaded, 3 nights missing` (the fixed seed gives everyone the same data).
- **Milestone 3: daily goals.** For a goal of 8,000 steps, count goal days per week with `.filter(...).count()`. *Done when:* each week line shows `goal hit k/7`.
- **Milestone 4: streaks.** Walk the days once, keeping the current run and the best run, and return the best length and the date it ended. *Hint:* reset the current run to 0 on a miss; update the best after every day, not only at the end. *Done when:* a unit test on `[9000, 9000, 100, 9000, 9000, 9000]` returns a best streak of 3.
- **Milestone 5: descriptive statistics.** Mean steps per week, median sleep (sort a copy, handle even lengths and the empty case with `Option<f64>`), and the number of missing nights. *Done when:* the median of `[420, 360, 400, 380]` is 390.0 in a test.
- **Milestone 6: rankings.** Sort a clone of the days by steps descending and date ascending as a tie-breaker (`b.steps.cmp(&a.steps).then_with(|| a.date.cmp(&b.date))`) and print the top three. *Done when:* the top-three line prints and ties are ordered by date.
- **Milestone 7: the weekly report.** Use `days.chunks(7)` to print one aligned line per week, then a short plain-English insight, for example which weekday you walk most. *Done when:* the output fits on one screen and reads well to a non-programmer.

Runnable reference for the core of milestones 1 to 7:

```rust,check
#[derive(Debug, Clone)]
struct Day {
    date: String,         // "2026-01-05"
    steps: u32,
    sleep_minutes: Option<u32>, // None = watch not worn overnight
}

/// Tiny deterministic random numbers (a linear congruential generator), so everyone gets the same data.
struct Lcg(u64);
impl Lcg {
    fn next(&mut self) -> u32 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        (self.0 >> 33) as u32
    }
}

fn sample_csv(days: u32) -> String {
    let mut rng = Lcg(42);
    let mut out = String::from("date,steps,sleep_minutes\n");
    for i in 0..days {
        // 1 Jan 2026 is a Thursday, so i % 7 == 2 or 3 falls on a weekend (more walking).
        let steps = 3_000 + rng.next() % 9_000 + if matches!(i % 7, 2 | 3) { 2_000 } else { 0 };
        let sleep = if rng.next() % 10 == 0 { String::new() } else { (330 + rng.next() % 180).to_string() };
        out.push_str(&format!("2026-01-{:02},{steps},{sleep}\n", i + 1));
    }
    out
}

fn longest_streak(days: &[Day], goal: u32) -> (usize, Option<&str>) {
    let (mut best, mut best_end, mut run) = (0, None, 0);
    for d in days {
        if d.steps >= goal { run += 1 } else { run = 0 }
        if run > best { best = run; best_end = Some(d.date.as_str()); }
    }
    (best, best_end)
}

fn median(mut v: Vec<u32>) -> Option<f64> {
    if v.is_empty() { return None; }
    v.sort_unstable();
    let n = v.len();
    Some(if n % 2 == 1 { v[n / 2] as f64 } else { (v[n / 2 - 1] + v[n / 2]) as f64 / 2.0 })
}

fn main() {
    let csv = sample_csv(28);
    let days: Vec<Day> = csv.lines().skip(1).filter_map(|l| {
        let f: Vec<&str> = l.split(',').collect();
        Some(Day {
            date: f.first()?.to_string(),
            steps: f.get(1)?.parse().ok()?,
            sleep_minutes: f.get(2).and_then(|s| s.parse().ok()),
        })
    }).collect();

    let goal = 8_000;
    let (streak, end) = longest_streak(&days, goal);
    println!("longest run at or above {goal} steps: {streak} days (ending {})", end.unwrap_or("-"));

    for (w, week) in days.chunks(7).enumerate() {
        let steps: u32 = week.iter().map(|d| d.steps).sum();
        let sleep: Vec<u32> = week.iter().filter_map(|d| d.sleep_minutes).collect();
        let hit = week.iter().filter(|d| d.steps >= goal).count();
        let med = median(sleep.clone()).map(|m| format!("{:.1} h", m / 60.0)).unwrap_or("n/a".into());
        println!("week {}: {:>6} steps (avg {:>5}), goal hit {hit}/7, median sleep {med}, {} nights missing",
            w + 1, steps, steps / week.len() as u32, 7 - sleep.len());
    }

    let mut ranked = days.clone();
    ranked.sort_by(|a, b| b.steps.cmp(&a.steps).then_with(|| a.date.cmp(&b.date)));
    let top: Vec<String> = ranked.iter().take(3).map(|d| format!("{} ({})", d.date, d.steps)).collect();
    println!("top 3 days: {}", top.join(", "));
}
```
@checks
- Tests for `longest_streak` (empty input, all misses, a streak at the very end) and `median` (odd, even, empty) pass.
- The report prints four week lines, the longest streak with its end date and the top three days.
- Missing nights are excluded from sleep statistics and counted separately, never treated as zero.
@stretch
- Correlate sleep with next-day steps (Pearson correlation by hand) and say in plain words whether the relationship looks real with only 28 points.
- Detect the weekday with the highest average steps by parsing the date and computing the day of the week yourself.
- Output the weekly report as Markdown so it can be pasted into a message or a notes app.
@skills
- Descriptive statistics (mean, median, counts) with correct handling of missing data
- Algorithmic thinking (streaks, multi-key sorting)
- Working with health and wearable data responsibly
- Rust structs, `Option`, slices and sorting
@interview
- How do you compute a median, and what changes when the number of values is even?
- Why is treating a missing night of sleep as 0 a bug, and what would it do to the average?
- Write a function that returns the longest run of values above a threshold. What is its complexity?
- How would you test a function whose input is "random" data?
@cv
Built a Rust habit-analytics report on wearable step and sleep data (streaks, weekly medians, goal attainment) with reproducible synthetic data and [N] unit tests covering missing-data edge cases.
@readme
Show the full report for the seeded sample data, explain the streak and median rules in two or three sentences, and state clearly that the repository contains synthetic data only.

# PROJECT p11 | Bus timetable and delay checker | after=m09 | hours=3 | level=2 | tier=foundations | optional
@summary
Load a real city bus timetable in GTFS, the format every journey planner reads, and answer practical questions: when are the next buses from this stop, which stops are busiest, and how punctual is each route? You join several tables by key with `HashMap`, do time arithmetic with GTFS's "25:10:00" times, and report delays from a simulated feed of observed arrivals.
@usecase
Transport authorities (Transport for London, the National Transport Authority in Ireland, Indian metro corporations and state bus undertakings), bus operators and journey-planner companies all publish or consume GTFS. Operations analysts use it to measure punctuality against the schedule, spot overloaded stops and plan timetable changes; a regulator may require operators to report how many buses ran on time. The tables are large (millions of stop events), linked by IDs, and full of edge cases such as trips that run past midnight. Being able to load GTFS correctly and join it to observed data is a concrete, hireable skill in transport and smart-city teams.
@why
This is your first multi-table project: you must think like a database (keys, joins, one-to-many relationships) without one. It practises `HashMap` lookups, `Result` for bad input, and careful time handling, all of which carry straight over to Polars and SQL later.
@data
**Dublin Bus GTFS**, published by Ireland's National Transport Authority on Transport for Ireland's open-data page: https://transportforireland.ie/transitData/PT_Data.html

- **Licence:** the page states the data is licensed under CC BY 4.0 and attributed to the National Transport Authority. Credit them in your README.
- **How to download:** no account is needed for the static timetable. On that page, download the Dublin Bus GTFS zip and unzip it into `data/gtfs/`. (Registration on the NTA developer portal is only needed for the live GTFS-Realtime feed, which is a stretch goal here.)
- **Files you need:** `stops.txt` (stop_id, stop_name, stop_lat, stop_lon), `routes.txt` (route_id, route_short_name), `trips.txt` (route_id, service_id, trip_id), `stop_times.txt` (trip_id, arrival_time, departure_time, stop_id, stop_sequence) and `calendar.txt` / `calendar_dates.txt` (which days each service_id runs). `stop_times.txt` is by far the largest file.
- **The rules:** the GTFS Schedule reference at https://gtfs.org/documentation/schedule/reference/ defines every file. Two rules catch people out: columns are found by header name, not position, and times after midnight are written as more than 24:00:00 (25:35:00 is 01:35 the next morning, on the same service day).

Live observed arrival times need a registration, so the core project uses a **simulated observations file** generated by your own code (see milestone 6). Say so clearly in your README.
@layout
```text
buses/
├── Cargo.toml
├── data/
│   ├── gtfs/            # unzipped Dublin Bus feed (git-ignored, it is large)
│   └── observed.csv     # written by `cargo run -- simulate`
└── src/
    ├── main.rs
    ├── table.rs         # CSV-by-header-name reader
    └── time.rs          # GTFS time parsing and formatting
```
No dependencies: standard library only (the `csv` crate is a stretch goal once you reach module 10).
@steps
- **Milestone 1: read a table by column name.** Write `struct Table { cols: HashMap<String, usize>, rows: Vec<Vec<String>> }` with `Table::parse(text) -> Result<Table, String>` and `col(name) -> Result<usize, String>`. Handle quoted fields and a possible byte-order mark (`\u{feff}`) at the start of the header. *Done when:* you can print the number of rows and the column names of each GTFS file.
- **Milestone 2: parse GTFS times.** `gtfs_secs("25:10:00") -> Result<u32, String>` returns seconds after the start of the service day; reject minutes or seconds of 60 or more. Write `hhmm(secs)` for display (wrap hours with `% 24`). *Done when:* tests show "25:10:00" gives 90600 and "8:00" is an error.
- **Milestone 3: build lookups.** `HashMap<&str, &str>` from stop_id to stop name, and from trip_id to route short name (join trips.txt to routes.txt on route_id). *Key idea:* build each map once, then every lookup is O(1). *Done when:* you can print the route short name for any trip_id.
- **Milestone 4: which services run today?** From `calendar.txt`, a service runs on a date if the date is between start_date and end_date and the weekday column is 1; then apply `calendar_dates.txt` (exception_type 1 adds the date, 2 removes it). Compare dates as `YYYYMMDD` integers. *Hint:* to get the weekday of a date without a crate, use a known reference (1 January 2026 was a Thursday) and count days. *Done when:* for a weekday you get a set of active service_ids, and a test date in the feed's range returns a non-empty set.
- **Milestone 5: next departures from a stop.** Filter `stop_times` to the chosen stop, keep trips whose service runs today and whose departure is at or after "now", sort and print the next 10 with route and minutes to wait. *Done when:* `cargo run -- next <stop_id> 08:10` prints a sensible board, including any after-midnight trips at the end of the day.
- **Milestone 6: simulate observed arrivals and measure delays.** For each scheduled stop event at a few chosen stops, write an observed time = scheduled + a deterministic random delay that is larger in the peaks. Then compute per route: mean delay, 90th percentile and the share of buses "on time" in a window you state (for example from 1 minute early to 5 minutes late). *Done when:* `data/observed.csv` exists and a per-route punctuality table prints.
- **Milestone 7: busiest stops.** Count stop events per stop for today's services, sort descending and print the top 10 with names. *Done when:* the top-10 list prints in under a few seconds in `--release` mode.

Runnable reference for milestones 1 to 3, 5 and 7, using a tiny inline feed:

```rust,check
use std::collections::HashMap;

/// A CSV table addressed by column name, because GTFS files may order columns differently.
struct Table {
    cols: HashMap<String, usize>,
    rows: Vec<Vec<String>>,
}

fn split_csv(line: &str) -> Vec<String> {
    let (mut out, mut cur, mut q) = (Vec::new(), String::new(), false);
    let mut it = line.chars().peekable();
    while let Some(c) = it.next() {
        match c {
            '"' if q && it.peek() == Some(&'"') => { cur.push('"'); it.next(); }
            '"' => q = !q,
            ',' if !q => out.push(std::mem::take(&mut cur)),
            _ => cur.push(c),
        }
    }
    out.push(cur);
    out
}

impl Table {
    fn parse(text: &str) -> Result<Table, String> {
        let mut lines = text.lines();
        let header = lines.next().ok_or("empty file")?.trim_start_matches('\u{feff}');
        let cols = split_csv(header).into_iter().enumerate().map(|(i, c)| (c.trim().to_string(), i)).collect();
        let rows = lines.filter(|l| !l.trim().is_empty()).map(split_csv).collect();
        Ok(Table { cols, rows })
    }
    fn col(&self, name: &str) -> Result<usize, String> {
        self.cols.get(name).copied().ok_or_else(|| format!("missing column {name}"))
    }
}

/// "25:10:00" -> seconds after midnight of the service day (GTFS allows hours >= 24).
fn gtfs_secs(t: &str) -> Result<u32, String> {
    let p: Vec<u32> = t.trim().split(':').map(|x| x.parse().map_err(|_| format!("bad time {t:?}"))).collect::<Result<_, _>>()?;
    match p.as_slice() {
        [h, m, s] if *m < 60 && *s < 60 => Ok(h * 3600 + m * 60 + s),
        _ => Err(format!("bad time {t:?}")),
    }
}

fn hhmm(secs: u32) -> String { format!("{:02}:{:02}", secs / 3600 % 24, secs / 60 % 60) }

fn main() -> Result<(), String> {
    let stops = Table::parse("stop_id,stop_name,stop_lat,stop_lon\nS1,\"O'Connell St, Upper\",53.35,-6.26\nS2,Parnell Square,53.354,-6.264\n")?;
    let trips = Table::parse("route_id,service_id,trip_id\n16,WK,T1\n16,WK,T2\n46A,WK,T3\n")?;
    let stop_times = Table::parse(
        "trip_id,arrival_time,departure_time,stop_id,stop_sequence\n\
         T1,07:58:00,08:00:00,S1,1\nT1,08:05:00,08:05:00,S2,2\n\
         T2,08:28:00,08:30:00,S1,1\nT2,08:36:00,08:36:00,S2,2\n\
         T3,24:10:00,24:10:00,S1,1\n")?;

    let names: HashMap<&str, &str> = {
        let (id, name) = (stops.col("stop_id")?, stops.col("stop_name")?);
        stops.rows.iter().map(|r| (r[id].as_str(), r[name].as_str())).collect()
    };
    let route_of: HashMap<&str, &str> = {
        let (t, r) = (trips.col("trip_id")?, trips.col("route_id")?);
        trips.rows.iter().map(|row| (row[t].as_str(), row[r].as_str())).collect()
    };

    let (t, d, s) = (stop_times.col("trip_id")?, stop_times.col("departure_time")?, stop_times.col("stop_id")?);
    let stop = "S1";
    let now = gtfs_secs("08:10:00")?;
    let mut next: Vec<(u32, &str)> = Vec::new();
    for row in &stop_times.rows {
        if row[s] != stop { continue; }
        let dep = gtfs_secs(&row[d])?;
        if dep >= now { next.push((dep, route_of.get(row[t].as_str()).copied().unwrap_or("?"))); }
    }
    next.sort();
    println!("Next departures from {} after {}:", names[stop], hhmm(now));
    for (dep, route) in next.iter().take(5) {
        println!("  {}  route {route}  (in {} min)", hhmm(*dep), (dep - now) / 60);
    }

    let mut busiest: HashMap<&str, u32> = HashMap::new();
    for row in &stop_times.rows { *busiest.entry(row[s].as_str()).or_default() += 1; }
    let mut b: Vec<_> = busiest.into_iter().collect();
    b.sort_by(|x, y| y.1.cmp(&x.1).then(x.0.cmp(y.0)));
    println!("busiest stop: {} with {} stop events", names[b[0].0], b[0].1);
    Ok(())
}
```

And a runnable sketch of milestone 6 (simulated observations and punctuality statistics):

```rust,check
use std::collections::BTreeMap;

struct Lcg(u64);
impl Lcg {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        self.0 >> 33
    }
}

/// Simulated observation: (route, scheduled seconds, observed seconds).
/// Delays grow at the peaks (07:00-09:59 and 16:00-18:59) so there is a pattern to find.
fn simulate(scheduled: &[(&'static str, u32)], seed: u64) -> Vec<(&'static str, u32, u32)> {
    let mut rng = Lcg(seed);
    scheduled.iter().map(|&(route, s)| {
        let hour = s / 3600;
        let peak = matches!(hour, 7..=9 | 16..=18);
        let spread = if peak { 900 } else { 300 };
        let delay = (rng.next() % spread) as i64 - 60; // up to a minute early
        (route, s, (s as i64 + delay).max(0) as u32)
    }).collect()
}

fn percentile(sorted: &[i64], p: f64) -> i64 {
    let idx = ((sorted.len() - 1) as f64 * p).round() as usize;
    sorted[idx]
}

fn main() {
    let mut scheduled = Vec::new();
    for i in 0..200u32 {
        scheduled.push((if i % 2 == 0 { "16" } else { "46A" }, 6 * 3600 + i * 360)); // every 6 minutes from 06:00
    }
    let obs = simulate(&scheduled, 3);
    let mut by_route: BTreeMap<&str, Vec<i64>> = BTreeMap::new();
    for (route, s, o) in &obs { by_route.entry(route).or_default().push(*o as i64 - *s as i64); }
    for (route, mut delays) in by_route {
        delays.sort_unstable();
        let on_time = delays.iter().filter(|d| (-60..=300).contains(*d)).count();
        let mean = delays.iter().sum::<i64>() as f64 / delays.len() as f64;
        println!("route {route:>3}: {} buses, mean delay {:.1} min, p90 {:.1} min, on time {:.0}%",
            delays.len(), mean / 60.0, percentile(&delays, 0.9) as f64 / 60.0,
            100.0 * on_time as f64 / delays.len() as f64);
    }
}
```
@checks
- Tests pass for `gtfs_secs` (normal, after midnight, invalid), the service calendar (a weekday, an added date, a removed date) and `Table::col` on a missing column.
- `next <stop_id> <time>` prints departures that match the operator's published timetable for that stop and day (check two by hand).
- The busiest-stops and punctuality tables print in a release build in a few seconds on the full Dublin Bus feed; note the time in your README.
- The README states that delays are simulated and explains the on-time window you chose.
@stretch
- Register for the NTA's GTFS-Realtime API and replace the simulated observations with real trip updates (GTFS-Realtime is Protocol Buffers; look for a GTFS-Realtime crate or generate bindings with `prost`).
- Find the nearest stops to a latitude and longitude with the haversine formula.
- Rewrite the loader with the `csv` and `serde` crates and measure the speed difference.
- Compute headways (minutes between consecutive buses on a route at a stop) and flag "bunching".
@skills
- GTFS public transport data model (stops, trips, stop_times, calendars)
- Relational joins by key and multi-table data modelling
- Time-series and punctuality metrics (mean, percentiles, on-time performance)
- Rust `HashMap`, `Result`-based error handling, testing
@interview
- How do you represent a bus that leaves at 00:20 but belongs to the previous day's service?
- What is the difference between a mean delay and a 90th-percentile delay, and which would you report to an operations manager?
- How would you join two large tables when one does not fit in memory?
- Why should a parser look columns up by header name rather than position?
@cv
Built a Rust GTFS timetable analyser for the Dublin Bus network ([N] million stop events) answering next-departure, busiest-stop and punctuality queries in [X] s, with time handling for after-midnight services.
@readme
Show a "next departures" board for a real stop, the top-10 busiest stops, the punctuality table (clearly labelled as simulated), the CC BY 4.0 attribution to the National Transport Authority and a diagram of how the GTFS files join.

# PROJECT p12 | Log file analyser for web servers | after=m13 | hours=5 | level=2 | tier=data-eng | optional
@summary
Analyse two months of real web-server access logs from NASA's Kennedy Space Center (about 3.5 million requests) and produce the reports a site-reliability engineer wants: error rates by status class, traffic per hour, the most requested and most failing paths and the heaviest responses. You parse each line with string methods and iterator chains, with no regular expressions.
@usecase
Every company with a website or API, from UK retailers and banks to Indian e-commerce and SaaS firms, runs log analysis: SRE and platform teams watch error rates and traffic peaks, security teams look for scanning, and product analysts count page views. Off-the-shelf tools exist, but engineers are constantly asked to write a quick, fast parser for an odd format or a one-off incident question ("which endpoint started returning 500s at 14:00?"). Doing that in Rust on gigabytes of logs, in seconds, is a skill that shows up in observability, data-engineering and backend roles.
@why
Logs are where iterators shine: `lines()`, `filter_map`, `fold`, `partition` and sorting by a key. You will also meet real-world mess (non-UTF-8 bytes, truncated lines, "-" for zero bytes) and learn to borrow slices of a line (`&str`) instead of allocating a `String` per field, which is what makes Rust log tools so fast.
@data
**NASA-HTTP**: two months of HTTP requests to the NASA Kennedy Space Center web server in Florida (July and August 1995), from the Internet Traffic Archive hosted by Lawrence Berkeley National Laboratory.

- Description page: https://ita.ee.lbl.gov/html/contrib/NASA-HTTP.html
- Download directory (choose `NASA_access_log_Jul95.gz` and `NASA_access_log_Aug95.gz`): https://ita.ee.lbl.gov/traces/
- **Permissions:** the description page says the traces may be freely redistributed, and asks that you do not attempt analysis beyond general traffic patterns. Respect that: report aggregates only and do not try to profile individual hosts.
- **Format:** Common Log Format. Each line has the host, a timestamp like `[01/Jul/1995:00:00:01 -0400]`, the quoted request (`"GET /path HTTP/1.0"`), the HTTP status code and the bytes sent (`-` when nothing was sent). There is no response-time field, so "slow" in this project means heaviest by bytes.
- **Download:** no account needed. Unzip with `gunzip` (or 7-Zip on Windows) into `data/`. A few lines contain bytes that are not valid UTF-8, so read bytes and convert each line with `String::from_utf8_lossy`.
@layout
```text
logscope/
├── Cargo.toml
├── data/
│   ├── NASA_access_log_Jul95
│   └── NASA_access_log_Aug95
├── src/
│   ├── main.rs
│   ├── parse.rs        # Hit<'a> and parse()
│   └── report.rs       # status, hourly and top-N reports
└── tests/
    └── fixtures.log    # 20 hand-picked lines, including broken ones
```
Standard library only for the core. Optional extras: `cargo add flate2@1.1` to read the `.gz` files directly and `cargo add clap@4.6 --features derive` for argument parsing.
@steps
- **Milestone 1: parse one line into borrowed fields.** Define `struct Hit<'a> { host: &'a str, day: &'a str, hour: u8, method: &'a str, path: &'a str, status: u16, bytes: u64 }` and `fn parse(line: &str) -> Option<Hit<'_>>` using `split_once(' ')`, `split_once('[')`, `split_once(']')` and `rsplit_once('"')` (the request itself can contain quotes, so take the last one). *Key idea:* the struct borrows from the line, so nothing is copied. *Done when:* tests on 5 good and 3 broken lines pass.
- **Milestone 2: stream the file.** Open the file with `BufReader` and iterate over `reader.split(b'\n')`, converting each `Vec<u8>` with `String::from_utf8_lossy`. Count good and malformed lines in one pass. *Hint:* a `for` loop is clearer than a long iterator chain here, because you need two counters; use iterator chains inside the reports. *Done when:* both months parse and you print the total and the malformed count.
- **Milestone 3: status code report.** Group by status class (`status / 100 * 100`) and by exact code, with percentages. *Done when:* the output shows 2xx, 3xx, 4xx and 5xx shares that add up to 100%.
- **Milestone 4: requests per hour and per day.** Fill a `[usize; 24]` for hours and a `BTreeMap<&str, usize>` for days (the day string sorts correctly within a month). Find the peak hour with `iter().enumerate().max_by_key(...)`. Draw a tiny text bar chart with `"#".repeat(n / scale)`. *Done when:* a 24-line hourly chart prints.
- **Milestone 5: top-N reports.** The 10 most requested paths, the 10 paths with the most 404s and the 10 heaviest paths by total bytes. Write one generic helper `fn top_n<'a>(counts: HashMap<&'a str, u64>, n: usize) -> Vec<(&'a str, u64)>` that sorts by count descending and path ascending, so ties are stable. *Done when:* the three tables print and your top 404 path looks like a genuinely missing file.
- **Milestone 6: incident view.** Add `--from "01/Jul/1995:13" --to "01/Jul/1995:15"` style filtering (compare day and hour) and report the error rate per 10-minute bucket in that window. *Done when:* you can show the error rate over a chosen afternoon.
- **Milestone 7: performance.** Build with `--release`, time the full run with `std::time::Instant`, and compare with a Python script doing the same parsing with a regex. Keep the comparison fair: same output, same machine, file already in the OS cache (run each twice). *Done when:* your README has a timing table and the throughput in lines per second.

Runnable reference for the parser and three reports:

```rust,check
use std::collections::HashMap;

#[derive(Debug, PartialEq)]
struct Hit<'a> {
    host: &'a str,
    day: &'a str,   // "01/Jul/1995"
    hour: u8,
    method: &'a str,
    path: &'a str,
    status: u16,
    bytes: u64,     // "-" in the log means 0 bytes
}

/// Parse a Common Log Format line without regex:
/// host - - [01/Jul/1995:00:00:01 -0400] "GET /history/apollo/ HTTP/1.0" 200 6245
fn parse(line: &str) -> Option<Hit<'_>> {
    let (host, rest) = line.split_once(' ')?;
    let (_, rest) = rest.split_once('[')?;
    let (stamp, rest) = rest.split_once(']')?;
    let (_, rest) = rest.split_once('"')?;
    let (request, rest) = rest.rsplit_once('"')?;
    let mut tail = rest.split_whitespace();
    let status = tail.next()?.parse().ok()?;
    let bytes = match tail.next()? { "-" => 0, b => b.parse().ok()? };
    let mut req = request.split_whitespace();
    let method = req.next()?;
    let path = req.next().unwrap_or("/");
    let (day, time) = stamp.split_once(':')?;
    let hour = time.get(0..2)?.parse().ok()?;
    Some(Hit { host, day, hour, method, path, status, bytes })
}

fn main() {
    let log = r#"199.72.81.55 - - [01/Jul/1995:00:00:01 -0400] "GET /history/apollo/ HTTP/1.0" 200 6245
unicomp6.unicomp.net - - [01/Jul/1995:00:00:06 -0400] "GET /shuttle/countdown/ HTTP/1.0" 200 3985
burger.letters.com - - [01/Jul/1995:00:00:12 -0400] "GET /images/NASA-logosmall.gif HTTP/1.0" 304 0
host.example - - [01/Jul/1995:01:15:40 -0400] "GET /shuttle/missions/sts-71/sts-71-patch.gif HTTP/1.0" 404 -
host.example - - [01/Jul/1995:01:15:41 -0400] "GET /shuttle/missions/sts-71/sts-71-patch.gif HTTP/1.0" 404 -
bad line with no brackets
other.example - - [01/Jul/1995:01:20:00 -0400] "GET /cgi-bin/imagemap/countdown?99,176 HTTP/1.0" 500 0"#;

    let (hits, bad): (Vec<_>, Vec<_>) = log.lines().map(|l| (l, parse(l))).partition(|(_, h)| h.is_some());
    let hits: Vec<Hit> = hits.into_iter().filter_map(|(_, h)| h).collect();
    println!("parsed {} lines, {} malformed", hits.len(), bad.len());

    let mut by_class: HashMap<u16, usize> = HashMap::new();
    for h in &hits { *by_class.entry(h.status / 100 * 100).or_default() += 1; }
    let mut classes: Vec<_> = by_class.into_iter().collect();
    classes.sort();
    for (c, n) in &classes {
        println!("{}xx: {n} ({:.1}%)", c / 100, 100.0 * *n as f64 / hits.len() as f64);
    }

    let mut per_hour = [0usize; 24];
    hits.iter().for_each(|h| per_hour[h.hour as usize] += 1);
    let peak = per_hour.iter().enumerate().max_by_key(|(_, n)| **n).map(|(h, _)| h).unwrap_or(0);
    println!("busiest hour: {peak:02}:00 with {} requests", per_hour[peak]);

    let mut failing: HashMap<&str, usize> = HashMap::new();
    hits.iter().filter(|h| h.status >= 400).for_each(|h| *failing.entry(h.path).or_default() += 1);
    let mut top: Vec<_> = failing.into_iter().collect();
    top.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    for (path, n) in top.iter().take(10) { println!("{n:>4}  {path}"); }

    let total_bytes: u64 = hits.iter().map(|h| h.bytes).sum();
    println!("served {:.1} KB", total_bytes as f64 / 1024.0);
    assert_eq!(parse(log.lines().next().unwrap()).unwrap().path, "/history/apollo/");
}
```
@checks
- `cargo test` passes on `tests/fixtures.log`, including lines with a missing byte count, a request with no HTTP version and a truncated line.
- Both months together parse with only a small fraction of malformed lines (well under 1%), and the malformed count and a few examples are printed.
- A release build processes both files in a few seconds on a laptop; the README states lines per second and the Python comparison.
- The reports contain aggregates only (no per-host profiling), as the dataset's providers ask.
@stretch
- Read the `.gz` files directly with `flate2::read::GzDecoder` wrapped in a `BufReader`, and compare speed with the unzipped files.
- Split the file into chunks at line boundaries and parse them on several threads with `std::thread::scope`, then merge the `HashMap`s.
- Detect anomalies: flag 10-minute buckets whose error rate is more than three standard deviations above the day's mean.
- Output the reports as JSON with `serde_json` so a dashboard can read them.
@skills
- Log parsing and analysis for site reliability and observability
- Iterator pipelines, borrowing with lifetimes, zero-copy parsing
- Performance measurement and benchmarking against Python
- Handling malformed and non-UTF-8 input robustly
@interview
- Why does `Hit<'a>` need a lifetime, and what would change if it stored `String`s instead?
- How would you find the endpoint whose error rate jumped in the last hour?
- Your parser is CPU-bound on a 20 GB log. What are your options to make it faster?
- How do you handle a log line that is not valid UTF-8?
@cv
Built a zero-copy Rust web-log analyser that parses [N] million NASA HTTP log lines in [X] s ([Y]x faster than an equivalent Python regex script) and reports error rates, hourly traffic and top failing endpoints.
@readme
Show the status-class table, the hourly text chart, the three top-10 tables, the timing table against Python, the dataset credit and the note about the providers' request to analyse general traffic patterns only.

# PROJECT p13 | Parquet and Arrow file inspector | after=m16 | hours=5 | level=3 | tier=data-eng | optional
@summary
Build `pqi`, a command-line tool that opens any Parquet file and shows what is inside without loading it all: the schema, row groups, compression, per-column statistics from the file footer, and a filtered export to CSV. You will use the official Apache `parquet` and `arrow` crates and see why columnar formats power modern data lakes.
@usecase
Parquet is the storage format behind data lakes at banks, retailers, health-data platforms and almost every analytics team using Spark, Databricks, Snowflake, BigQuery or Polars. Data engineers constantly need to answer "what is in this file?": is the schema what the contract says, how big are the row groups, are the statistics present so queries can skip data, why is this file slow to read? Tools like `parquet-tools` exist, but writing your own teaches the internals that interviewers ask about and that matter when you tune a pipeline that costs real money in cloud compute.
@why
It proves you can work with the Arrow ecosystem directly, not just through Python. You will read metadata separately from data, use projection (read only some columns), work with Arrow arrays and compute kernels, and stream record batches in constant memory.
@data
**NYC Taxi and Limousine Commission (TLC) trip records**, published as monthly Parquet files: https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page

- **Licence and terms:** the trip data is published as New York City open data; the NYC Open Data FAQ (https://www.nyc.gov/opendata/get-started/FAQs) states that there are no restrictions on the use of open data. The TLC page notes the data comes from technology providers and makes no accuracy guarantee.
- **How to download:** no account needed. From the TLC page, download "Yellow Taxi Trip Records" for one month, for example January 2025 (`yellow_tripdata_2025-01.parquet`, a few million trips and tens of megabytes), into `data/`.
- **Columns:** documented in the yellow-taxi data dictionary: https://www.nyc.gov/assets/tlc/downloads/pdf/data_dictionary_trip_records_yellow.pdf . Useful ones: `tpep_pickup_datetime`, `tpep_dropoff_datetime`, `trip_distance` (miles), `PULocationID`, `DOLocationID`, `payment_type`, `fare_amount`, `tip_amount`, `total_amount`. Always print the schema first: exact names and types (for example `Int32` vs `Int64`) differ between years.
@layout
```text
pqi/
├── Cargo.toml
├── data/
│   └── yellow_tripdata_2025-01.parquet   # git-ignored
├── src/
│   ├── main.rs        # clap subcommands
│   ├── schema.rs
│   ├── stats.rs
│   └── export.rs
└── tests/
    └── roundtrip.rs   # writes a small Parquet file, then inspects it
```
Dependencies (versions current on crates.io in December 2026):

```text
cargo add parquet@60 arrow@60 anyhow@1
cargo add clap@4.6 --features derive
```
@steps
- **Milestone 1: open the file and print the footer.** Use `ParquetRecordBatchReaderBuilder::try_new(File::open(path)?)?`. Its `metadata()` gives row count, number of row groups and the writer (`created_by`) without reading any data pages. *Key idea:* a Parquet file is data pages followed by a footer that describes them, so tools read the end first. *Done when:* `pqi schema data/yellow_tripdata_2025-01.parquet` prints the row count and row-group count instantly.
- **Milestone 2: print the Arrow schema.** Iterate `builder.schema().fields()` and print name, data type and nullability in aligned columns. *Done when:* every column from the data dictionary appears with its type.
- **Milestone 3: row groups and column chunks.** For each row group print rows and compressed bytes; for each column chunk print its path, compression codec, null count and min and max from `statistics()`. *Hint:* `parquet::file::statistics::Statistics` is an enum with a variant per physical type; match on `Int32`, `Int64`, `Double` and `ByteArray` (use `.as_utf8()` for text) and fall back to `Display` for the rest. *Done when:* you can see the minimum and maximum `tpep_pickup_datetime` (stored as microseconds since 1970, so convert them for display) and spot trips dated outside January.
- **Milestone 4: column statistics from the data.** For one numeric column, stream all batches and compute count, nulls, min, max and mean yourself with `arrow::compute::{min, max, sum}` per batch. Compare with the footer statistics. *Done when:* both agree on min and max.
- **Milestone 5: projection and filtering.** Read only the columns you need with `ProjectionMask::roots(builder.parquet_schema(), [indices])`, filter each `RecordBatch` with a boolean mask from `arrow::compute::kernels::cmp::gt` and `filter_record_batch`, and write the result with `arrow::csv::Writer`. *Done when:* `pqi export --where-gt trip_distance=20 --out long_trips.csv` writes a CSV and prints how many rows it kept.
- **Milestone 6: subcommands and errors.** Wrap everything in clap subcommands (`schema`, `rowgroups`, `stats <col>`, `export`). Use `anyhow::Context` so a wrong path or column name gives a useful message (list the valid columns). *Done when:* `pqi stats no_such_column file.parquet` explains what went wrong.
- **Milestone 7: round-trip test.** In `tests/roundtrip.rs`, build a small `RecordBatch`, write it with `parquet::arrow::ArrowWriter` to a temporary path, then run your inspection functions on it and assert on the results. *Done when:* `cargo test` passes without needing the taxi file.

Reference code for milestones 1, 3 and 5 (needs the crates above, so it is not compiled here; it was written against arrow and parquet 60):

```rust
use std::fs::File;

use anyhow::{Context, Result};
use arrow::array::{Array, BooleanArray, Float64Array, RecordBatch};
use arrow::compute::{filter_record_batch, kernels::cmp::gt};
use arrow::datatypes::DataType;
use parquet::arrow::arrow_reader::ParquetRecordBatchReaderBuilder;
use parquet::arrow::ProjectionMask;
use parquet::file::statistics::Statistics;

fn print_schema(path: &str) -> Result<()> {
    let file = File::open(path).with_context(|| format!("opening {path}"))?;
    let builder = ParquetRecordBatchReaderBuilder::try_new(file)?;
    let meta = builder.metadata();
    let fm = meta.file_metadata();
    println!("rows: {}  row groups: {}  created by: {}",
        fm.num_rows(), meta.num_row_groups(), fm.created_by().unwrap_or("?"));
    for field in builder.schema().fields() {
        println!("{:<28} {:<30} nullable={}", field.name(), field.data_type().to_string(), field.is_nullable());
    }
    Ok(())
}

fn stats_line(s: &Statistics) -> String {
    match s {
        Statistics::Int32(v) => format!("min={:?} max={:?}", v.min_opt(), v.max_opt()),
        Statistics::Int64(v) => format!("min={:?} max={:?}", v.min_opt(), v.max_opt()),
        Statistics::Double(v) => format!("min={:?} max={:?}", v.min_opt(), v.max_opt()),
        Statistics::ByteArray(v) => format!(
            "min={:?} max={:?}",
            v.min_opt().and_then(|b| b.as_utf8().ok()),
            v.max_opt().and_then(|b| b.as_utf8().ok())
        ),
        other => format!("{other}"),
    }
}

fn row_groups(path: &str) -> Result<()> {
    let builder = ParquetRecordBatchReaderBuilder::try_new(File::open(path)?)?;
    for (i, rg) in builder.metadata().row_groups().iter().enumerate() {
        println!("row group {i}: {} rows, {} bytes compressed", rg.num_rows(), rg.compressed_size());
        for col in rg.columns() {
            let nulls = col.statistics().and_then(|s| s.null_count_opt()).unwrap_or(0);
            let st = col.statistics().map(stats_line).unwrap_or_default();
            println!("  {:<24} {:?} nulls={nulls} {st}", col.column_path().string(), col.compression());
        }
    }
    Ok(())
}

fn export_where_gt(path: &str, column: &str, threshold: f64, out: &str) -> Result<usize> {
    let builder = ParquetRecordBatchReaderBuilder::try_new(File::open(path)?)?;
    let idx = builder.schema().index_of(column)?; // the error lists the valid field names
    if builder.schema().field(idx).data_type() != &DataType::Float64 {
        anyhow::bail!("{column} is not a Float64 column");
    }
    let mask = ProjectionMask::roots(builder.parquet_schema(), [0, idx]);
    let reader = builder.with_projection(mask).with_batch_size(64 * 1024).build()?;
    let mut writer = arrow::csv::Writer::new(File::create(out)?);
    let mut kept = 0;
    for batch in reader {
        let batch: RecordBatch = batch?;
        let values = batch.column_by_name(column).context("column missing")?
            .as_any().downcast_ref::<Float64Array>().context("not f64")?;
        let keep: BooleanArray = gt(values, &Float64Array::new_scalar(threshold))?;
        let small = filter_record_batch(&batch, &keep)?;
        kept += small.num_rows();
        writer.write(&small)?;
    }
    Ok(kept)
}
```
@checks
- `pqi schema`, `pqi rowgroups`, `pqi stats <col>` and `pqi export` all work on a real TLC month and on the test file.
- Statistics you compute from the data match the footer's min and max for at least two columns.
- Memory stays roughly flat while exporting (watch it in Task Manager or `top`): you stream batches rather than loading the file.
- `cargo test`, `cargo clippy -- -D warnings` and `cargo fmt --check` pass.
@stretch
- Show the size of each column on disk (sum of compressed chunk sizes) as a percentage, to reveal which columns dominate storage.
- Add `pqi sample -n 10` that prints the first rows as an aligned table with `arrow::util::pretty::pretty_format_batches`.
- Read only the row groups whose statistics can contain matching rows (row-group pruning) and measure how much faster `export` becomes on a sorted file.
- Compare files: `pqi diff a.parquet b.parquet` reports schema differences, a common data-contract check.
@skills
- Apache Arrow and Parquet internals (row groups, column chunks, footer statistics, compression)
- Columnar data formats and data-lake tooling
- Streaming record batches with bounded memory; projection and predicate filtering
- Building production-style CLIs in Rust (clap, anyhow, tests)
@interview
- Why is Parquet faster than CSV for analytical queries? Mention column pruning, compression and statistics.
- What is a row group, and how does its size affect reading and writing?
- How can a query engine skip data without reading it?
- What is the relationship between Arrow and Parquet?
@cv
Built a Rust Parquet inspector on the Apache Arrow crates that reports schema, row-group and column statistics for a [N]-million-row file in [X] ms and exports filtered subsets while streaming in under [Y] MB of memory.
@readme
Show the output of each subcommand on a real TLC file, a short diagram of a Parquet file's layout (data pages, row groups, footer), install and usage instructions, and the data-source credit with a link to the TLC page.

# PROJECT p14 | Fast CSV-to-Parquet converter with schema checks | after=m16 | hours=6 | level=3 | tier=data-eng | optional
@summary
Build a converter that infers a schema from a large CSV, validates every row against it, writes compressed Parquet in parallel and produces a rejects report, then benchmark it honestly against pandas. You will use the UK's HM Land Registry Price Paid Data: every residential property sale in England and Wales.
@usecase
Turning raw CSV drops into typed, validated Parquet is the first job in most data platforms: public-sector analytics teams, property-tech firms, banks' mortgage-risk teams and Indian IT services firms building data lakes for clients all do it daily. Getting it wrong is expensive: a column silently read as text breaks every downstream dashboard, and slow conversions waste cloud compute. A fast, strict converter with a clear rejects report is exactly the kind of internal tool data-engineering teams build in Rust.
@why
It covers the whole ETL loop: schema inference, validation, typed Arrow arrays, Parquet writing with compression settings, parallelism with Rayon, and a benchmark you can defend in an interview. It is also a reusable tool for your other projects.
@data
**HM Land Registry Price Paid Data**, yearly files: https://www.gov.uk/government/statistical-data-sets/price-paid-data-yearly-file

- **Licence:** Open Government Licence v3.0, with the attribution "Contains HM Land Registry data © Crown copyright and database right" (see https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads). The address fields come with Royal Mail and Ordnance Survey rights that allow personal and non-commercial use, which covers a learning portfolio. Do not commit the data to your repository; link to it.
- **How to download:** no account needed. Download the complete 2025 file (`pp-2025.csv`, about 130 MB) from the yearly-file page. Start with the much smaller current-year file while developing.
- **Columns:** the files have **no header row**. The order is explained at https://www.gov.uk/about-the-price-paid-data : transaction id, price, date of transfer (`2025-03-14 00:00`), postcode, property type (D, S, T, F, O), old/new (Y, N), duration (F, L), PAON, SAON, street, locality, town/city, district, county, PPD category (A, B) and record status. Every field is quoted.
@layout
```text
csv2pq/
├── Cargo.toml
├── schemas/
│   └── price_paid.toml     # optional: an explicit schema that overrides inference
├── data/                   # git-ignored
├── src/
│   ├── main.rs
│   ├── infer.rs
│   ├── validate.rs
│   └── write.rs
├── bench/
│   └── pandas_convert.py
└── tests/
    └── small.csv
```
Dependencies (versions current on crates.io in December 2026):

```text
cargo add csv@1.4 arrow@60 parquet@60 rayon@1.12 anyhow@1
cargo add clap@4.6 --features derive
```
@steps
- **Milestone 1: infer a schema from a sample.** Read the first 10,000 records with `csv::ReaderBuilder::new().has_headers(false)`, classify every cell (null, bool, integer, float, date, text) and merge kinds per column (integer plus float gives float; anything plus text gives text). Record whether a column ever had an empty value. *Done when:* price is inferred as an integer, the date as a date and the postcode as nullable text (see the runnable example below).
- **Milestone 2: map to an Arrow schema.** Turn your guesses into `arrow::datatypes::Schema` with `Field::new(name, DataType::Int64 | Float64 | Date32 | Boolean | Utf8, nullable)`. Since the file has no header, accept column names from a `--names` option or a schema file. *Done when:* the printed Arrow schema matches the Land Registry documentation.
- **Milestone 3: validate rows and build typed arrays.** For each chunk of records, append to builders (`Int64Builder`, `Date32Builder`, `StringBuilder`, ...). A row that fails (non-numeric price, impossible date, wrong number of fields) goes to a rejects list with its line number and reason instead of the batch. Convert dates to days since 1970-01-01 yourself (a short civil-date formula) or with `chrono`. *Done when:* a test file with three planted bad rows produces exactly three rejects with the right reasons.
- **Milestone 4: write Parquet.** Create `ArrowWriter::try_new(file, schema, Some(props))` with `WriterProperties::builder().set_compression(Compression::ZSTD(ZstdLevel::try_new(3)?))` and a row-group size of about a million rows, write each `RecordBatch` and call `close()`. *Done when:* the Parquet file opens in Polars or pandas (`pd.read_parquet`) with the right types and row count.
- **Milestone 5: parallelise with Rayon.** Read records, split them into chunks of 100,000 and convert chunks to batches with `par_chunks(...).map(...).collect::<Result<Vec<_>>>()`, keeping the original order. Writing stays on one thread. *Key idea:* parsing and validation are CPU-bound and independent per chunk, so they parallelise well; the file writer is the serial part. *Done when:* conversion is measurably faster with Rayon than with a plain `chunks` loop.
- **Milestone 6: rejects report and exit codes.** Write `rejects.csv` (line, reason, raw record) and print a summary. Add `--max-reject-rate 0.001`: if more rows fail, exit with code 2 so a scheduler can stop the pipeline. *Done when:* both success and failure paths are covered by tests.
- **Milestone 7: benchmark honestly.** Compare against `pandas.read_csv(..., header=None, names=[...], dtype=..., parse_dates=[...])` followed by `.to_parquet(compression="zstd")` on the same file. Run each three times, report the median wall time, peak memory and output size, and record your machine. *Done when:* the README has a results table and a paragraph explaining where the time goes.

Runnable reference for milestone 1 (schema inference, std only):

```rust,check
#[derive(Debug, Clone, Copy, PartialEq)]
enum Kind { Null, Bool, Int, Float, Date, Text }

impl Kind {
    /// The narrowest kind that can hold both: Int + Float = Float, anything + Text = Text.
    fn merge(self, other: Kind) -> Kind {
        use Kind::*;
        match (self, other) {
            (a, b) if a == b => a,
            (Null, k) | (k, Null) => k,
            (Int, Float) | (Float, Int) => Float,
            _ => Text,
        }
    }
}

fn looks_like_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() >= 10 && b[4] == b'-' && b[7] == b'-'
        && s[0..4].parse::<u16>().is_ok() && s[5..7].parse::<u8>().map_or(false, |m| (1..=12).contains(&m))
        && s[8..10].parse::<u8>().map_or(false, |d| (1..=31).contains(&d))
}

fn classify(s: &str) -> Kind {
    let s = s.trim();
    if s.is_empty() { Kind::Null }
    else if s.eq_ignore_ascii_case("true") || s.eq_ignore_ascii_case("false") { Kind::Bool }
    else if s.parse::<i64>().is_ok() { Kind::Int }
    else if s.parse::<f64>().map_or(false, |f| f.is_finite()) { Kind::Float }
    else if looks_like_date(s) { Kind::Date }
    else { Kind::Text }
}

#[derive(Debug)]
struct ColumnGuess { kind: Kind, nullable: bool }

fn infer(rows: &[Vec<&str>], width: usize) -> Vec<ColumnGuess> {
    let mut out: Vec<ColumnGuess> = (0..width).map(|_| ColumnGuess { kind: Kind::Null, nullable: false }).collect();
    for row in rows {
        for (i, g) in out.iter_mut().enumerate() {
            let k = row.get(i).map_or(Kind::Null, |v| classify(v));
            if k == Kind::Null { g.nullable = true; }
            g.kind = g.kind.merge(k);
        }
    }
    out
}

fn main() {
    let sample = [
        vec!["{A1}", "250000", "2025-03-14 00:00", "SA1 8PP", "T", "0.5"],
        vec!["{A2}", "1150000", "2025-03-15 00:00", "", "D", "1"],
        vec!["{A3}", "97500", "2025-03-15 00:00", "CF10 1EP", "F", "2.25"],
    ];
    let names = ["id", "price", "date", "postcode", "type", "ratio"];
    for (name, g) in names.iter().zip(infer(&sample, names.len())) {
        println!("{name:<10} {:?}{}", g.kind, if g.nullable { " (nullable)" } else { "" });
    }
    assert_eq!(Kind::Int.merge(Kind::Float), Kind::Float);
    assert_eq!(classify("NaN"), Kind::Text);
}
```

Reference for milestones 3 to 5 with the real crates (not compiled here; written against arrow, parquet 60 and rayon 1.12). It keeps six columns to stay short:

```rust
use std::fs::File;
use std::sync::Arc;

use anyhow::{Context, Result};
use arrow::array::{ArrayRef, Date32Builder, Int64Builder, RecordBatch, StringBuilder};
use arrow::datatypes::{DataType, Field, Schema, SchemaRef};
use parquet::arrow::ArrowWriter;
use parquet::basic::{Compression, ZstdLevel};
use parquet::file::properties::WriterProperties;
use rayon::prelude::*;

#[derive(Debug, Default)]
struct Rejects { bad_price: usize, bad_date: usize, wrong_width: usize }

fn schema() -> SchemaRef {
    Arc::new(Schema::new(vec![
        Field::new("transaction_id", DataType::Utf8, false),
        Field::new("price", DataType::Int64, false),
        Field::new("date", DataType::Date32, false),
        Field::new("postcode", DataType::Utf8, true),
        Field::new("property_type", DataType::Utf8, false),
        Field::new("town", DataType::Utf8, true),
    ]))
}

/// Days since 1970-01-01 for a "YYYY-MM-DD..." string (proleptic Gregorian calendar).
fn days_from_civil(s: &str) -> Option<i32> {
    let y: i32 = s.get(0..4)?.parse().ok()?;
    let m: u32 = s.get(5..7)?.parse().ok()?;
    let d: u32 = s.get(8..10)?.parse().ok()?;
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) { return None; }
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (m as i32 + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d as i32 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Some(era * 146_097 + doe - 719_468)
}

fn to_batch(records: &[csv::StringRecord], schema: &SchemaRef) -> Result<(RecordBatch, Rejects)> {
    let mut rej = Rejects::default();
    let n = records.len();
    let (mut id, mut price, mut date) = (StringBuilder::new(), Int64Builder::with_capacity(n), Date32Builder::with_capacity(n));
    let (mut pc, mut pt, mut town) = (StringBuilder::new(), StringBuilder::new(), StringBuilder::new());
    for r in records {
        if r.len() < 15 { rej.wrong_width += 1; continue; }
        let Ok(p) = r[1].parse::<i64>() else { rej.bad_price += 1; continue };
        let Some(d) = days_from_civil(&r[2]) else { rej.bad_date += 1; continue };
        id.append_value(&r[0]);
        price.append_value(p);
        date.append_value(d);
        if r[3].is_empty() { pc.append_null() } else { pc.append_value(&r[3]) }
        pt.append_value(&r[4]);
        if r[11].is_empty() { town.append_null() } else { town.append_value(&r[11]) }
    }
    let cols: Vec<ArrayRef> = vec![
        Arc::new(id.finish()), Arc::new(price.finish()), Arc::new(date.finish()),
        Arc::new(pc.finish()), Arc::new(pt.finish()), Arc::new(town.finish()),
    ];
    Ok((RecordBatch::try_new(schema.clone(), cols)?, rej))
}

fn convert(input: &str, output: &str) -> Result<()> {
    let mut rdr = csv::ReaderBuilder::new().has_headers(false).flexible(true)
        .from_path(input).with_context(|| format!("opening {input}"))?;
    let records: Vec<csv::StringRecord> = rdr.records().collect::<Result<_, _>>()?;
    let schema = schema();
    let results: Vec<(RecordBatch, Rejects)> = records
        .par_chunks(100_000)
        .map(|chunk| to_batch(chunk, &schema))
        .collect::<Result<_>>()?;

    let props = WriterProperties::builder()
        .set_compression(Compression::ZSTD(ZstdLevel::try_new(3)?))
        .set_max_row_group_row_count(Some(1_000_000))
        .build();
    let mut writer = ArrowWriter::try_new(File::create(output)?, schema.clone(), Some(props))?;
    let mut total = Rejects::default();
    for (batch, r) in &results {
        writer.write(batch)?;
        total.bad_price += r.bad_price; total.bad_date += r.bad_date; total.wrong_width += r.wrong_width;
    }
    writer.close()?;
    println!("rejected: {total:?}");
    Ok(())
}
```
This version reads every record into memory before converting, which is fine for one 130 MB year; the first stretch goal removes that limit.
@checks
- The full 2025 file converts with the row count printed, the rejects count printed (probably zero for this clean source) and the Parquet output a fraction of the CSV size.
- A planted-errors test file produces the exact rejects you expect, and `--max-reject-rate` makes the program exit with code 2.
- `pd.read_parquet` on your output shows `price` as int64 and `date` as a date or datetime type, not object.
- The README benchmark table compares your tool with pandas on the same machine (median of three runs, wall time, peak memory, file size).
@stretch
- Stream instead of loading everything: read records in chunks of 100,000, send chunks to a Rayon pool and write finished batches in order through a channel, keeping memory bounded on the multi-gigabyte file that holds every year since 1995.
- Accept an explicit schema file (TOML or JSON) that overrides inference, as real data contracts do.
- Partition the output by year and property type (`year=2025/type=D/part-0.parquet`), the Hive-style layout query engines understand.
- Add a dictionary-encoding comparison: write `property_type` and `town` with and without dictionary encoding and report the size difference.
@skills
- ETL pipeline development: schema inference, validation and typed storage
- Apache Arrow and Parquet (compression, row groups, schemas)
- Parallel data processing in Rust with Rayon
- Benchmarking and performance reporting against Python (pandas)
@interview
- How would you infer a schema safely from a sample, and what can go wrong?
- Why is the Parquet writer the serial bottleneck, and how could you work around it?
- What should a pipeline do with rows that fail validation?
- How do you make a benchmark fair and repeatable?
@cv
Built a parallel Rust CSV-to-Parquet converter with schema inference and row-level validation that converted [N] million HM Land Registry records ([X] MB) in [Y] s, [Z]x faster than pandas, while reporting every rejected row.
@readme
Show the command, the inferred schema, the rejects summary, the benchmark table with your machine's specification, the OGL attribution for HM Land Registry, and a short explanation of why the writer is single-threaded.

# PROJECT p15 | Polars analysis of NYC taxi trips | after=m16 | hours=6 | level=3 | tier=data-eng | optional
@summary
Analyse a month of New York yellow-taxi trips with Polars' lazy API in Rust: clean outliers, compute fares by hour and pickup zone with a join, use window functions, and produce a feature table for a tip-prediction model. This is the pandas workflow you know, rebuilt in a compiled, query-optimised engine.
@usecase
Ride-hailing companies, food-delivery platforms (in India as much as in the UK), city transport planners and logistics firms analyse millions of trips to set prices, place drivers and forecast demand. Data scientists explore in notebooks, but production feature pipelines must be fast, typed and reproducible, and Polars is increasingly the engine of choice, in Python and in Rust. Showing that you can express a real analysis (cleaning rules, joins, window features) in Rust Polars makes you credible for data-engineering and ML-platform roles.
@why
You will learn lazy evaluation and query plans (Polars pushes your filters down into the Parquet scan and reads only the columns it needs), expressions, group-bys, joins and window functions, and you will see the optimiser's plan with `explain`. The output is a feature table you can reuse in the ML projects.
@data
**NYC TLC yellow-taxi trip records** (monthly Parquet): https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page

- **Terms:** New York City open data; the NYC Open Data FAQ (https://www.nyc.gov/opendata/get-started/FAQs) states there are no restrictions on its use. Credit the TLC in your README.
- **Files:** `yellow_tripdata_2025-01.parquet` and the "Taxi Zone Lookup Table" CSV (`taxi_zone_lookup.csv`: LocationID, Borough, Zone, service_zone), both linked from that page. No account needed.
- **Columns** (data dictionary: https://www.nyc.gov/assets/tlc/downloads/pdf/data_dictionary_trip_records_yellow.pdf): pickup and drop-off timestamps, `trip_distance`, `PULocationID`, `DOLocationID`, `payment_type` (1 = credit card, 2 = cash, ...), `fare_amount`, `tip_amount`, `total_amount`. Important for modelling: **tips are only recorded for card payments**, so cash trips show a tip of 0 whatever the passenger gave.
@layout
```text
taxi-polars/
├── Cargo.toml
├── data/                       # git-ignored
│   ├── yellow_tripdata_2025-01.parquet
│   └── taxi_zone_lookup.csv
├── output/
│   ├── by_hour.csv
│   ├── top_zones.csv
│   └── tip_features.parquet
└── src/
    ├── main.rs
    ├── clean.rs
    └── features.rs
```
Dependencies (Polars 0.55 is current on crates.io in December 2026; Polars changes its Rust API between minor versions, so pin it):

```text
cargo add polars@0.55 --features lazy,parquet,csv,temporal
cargo add anyhow@1
```
Build in release mode for real runs (`cargo run --release`); a debug build of Polars is slow, and the first compile takes several minutes.
@steps
- **Milestone 1: scan, do not load.** `LazyFrame::scan_parquet("data/yellow_tripdata_2025-01.parquet".into(), ScanArgsParquet::default())?` builds a plan without reading data. Print `lf.clone().limit(5).collect()?` and the schema with `lf.clone().collect_schema()?`. *Key idea:* nothing runs until `collect()`. *Done when:* you see five rows and every column's type.
- **Milestone 2: clean outliers with explicit rules.** Add a `minutes` column from the drop-off minus pickup duration (`.dt().total_minutes(true)`), then keep trips with distance between 0 and 100 miles, fare between 0 and 500 dollars, duration between 1 and 180 minutes, and pickups inside January 2025. Count rows before and after each rule and print a small "cleaning funnel". *Done when:* you can say what percentage each rule removed and why.
- **Milestone 3: read the query plan.** Print `lf.explain(true)?`. Find where your filter went: Polars pushes it into the Parquet scan (`SELECTION:`) and reads only the needed columns (`PROJECT ... COLUMNS`). *Done when:* your README quotes the relevant plan lines and explains them in two sentences.
- **Milestone 4: fares by hour.** `group_by([col("hour")]).agg([len(), mean, median of fare_amount])`, sorted by hour; write it to CSV with `CsvWriter`. *Done when:* `output/by_hour.csv` has 24 rows and shows the overnight and evening patterns.
- **Milestone 5: join zones.** Read the zone lookup lazily with `LazyCsvReader::new(path.into()).with_has_header(true).finish()?` and left-join on `PULocationID = LocationID`. Report the top 10 pickup zones by revenue, with borough. *Done when:* the airports and central Manhattan zones appear near the top, which is a sanity check on the join.
- **Milestone 6: window features.** For card payments only, compute `tip_rate = tip_amount / fare_amount`, each trip's fare relative to its pickup zone's mean fare (`col("fare_amount").mean().over([col("PULocationID")])?`), the number of trips in the same zone and hour, and speed in mph. *Hint:* `over` returns a `PolarsResult` in this Polars version, hence the `?`. *Done when:* `output/tip_features.parquet` is written and loads in Python with the expected columns.
- **Milestone 7: compare with Python.** Do milestones 2, 4 and 5 in Python Polars or pandas on the same machine, check that the numbers match to the cent, and compare run times. *Done when:* the README has a short table of both outputs and timings, with an honest note on what differs.

Reference code (needs Polars, so it is not compiled here; checked against polars 0.55 with the features above):

```rust
use polars::prelude::*;

fn clean(lf: LazyFrame) -> LazyFrame {
    let minutes = (col("tpep_dropoff_datetime") - col("tpep_pickup_datetime"))
        .dt()
        .total_minutes(true)
        .alias("minutes");
    lf.with_column(minutes)
        .filter(
            col("trip_distance").gt(lit(0.0))
                .and(col("trip_distance").lt(lit(100.0)))
                .and(col("fare_amount").gt(lit(0.0)))
                .and(col("fare_amount").lt(lit(500.0)))
                .and(col("minutes").gt(lit(1.0)))
                .and(col("minutes").lt(lit(180.0))),
        )
        .with_columns([
            col("tpep_pickup_datetime").dt().hour().alias("hour"),
            col("tpep_pickup_datetime").dt().weekday().alias("weekday"),
            (col("trip_distance") / (col("minutes") / lit(60.0))).alias("mph"),
        ])
}

fn main() -> PolarsResult<()> {
    let trips = LazyFrame::scan_parquet("data/yellow_tripdata_2025-01.parquet".into(), ScanArgsParquet::default())?;
    let zones = LazyCsvReader::new("data/taxi_zone_lookup.csv".into()).with_has_header(true).finish()?;
    let lf = clean(trips);
    println!("{}", lf.clone().explain(true)?);

    let mut by_hour = lf.clone()
        .group_by([col("hour")])
        .agg([
            len().alias("trips"),
            col("fare_amount").mean().alias("mean_fare"),
            col("fare_amount").median().alias("median_fare"),
        ])
        .sort(["hour"], SortMultipleOptions::default())
        .collect()?;
    CsvWriter::new(std::fs::File::create("output/by_hour.csv")?).finish(&mut by_hour)?;

    let top_zones = lf.clone()
        .join(zones, [col("PULocationID")], [col("LocationID")], JoinArgs::new(JoinType::Left))
        .group_by([col("Borough"), col("Zone")])
        .agg([len().alias("trips"), col("total_amount").sum().alias("revenue")])
        .sort(["revenue"], SortMultipleOptions::default().with_order_descending(true))
        .limit(10)
        .collect()?;
    println!("{top_zones}");

    let mut features = lf
        .filter(col("payment_type").eq(lit(1))) // card only: cash tips are not recorded
        .with_columns([
            (col("tip_amount") / col("fare_amount")).alias("tip_rate"),
            col("fare_amount").mean().over([col("PULocationID")])?.alias("zone_mean_fare"),
            len().over([col("PULocationID"), col("hour")])?.alias("zone_hour_trips"),
        ])
        .with_column((col("fare_amount") / col("zone_mean_fare")).alias("fare_vs_zone"))
        .select([
            col("hour"), col("weekday"), col("trip_distance"), col("minutes"), col("mph"),
            col("passenger_count"), col("PULocationID"), col("DOLocationID"),
            col("fare_vs_zone"), col("zone_hour_trips"), col("tip_rate"),
        ])
        .collect()?;
    ParquetWriter::new(std::fs::File::create("output/tip_features.parquet")?).finish(&mut features)?;
    Ok(())
}
```
@checks
- The cleaning funnel, by-hour table, top-10 zones and feature file are all produced by one `cargo run --release`.
- Totals match a Python Polars or pandas run on the same file (trip counts exactly, money to the cent).
- The README quotes the optimised plan and points out predicate and projection pushdown.
- The feature table has no rows from cash payments and no infinite `tip_rate` values (fare is always above 0 after cleaning).
@stretch
- Load three months with a glob (`yellow_tripdata_2025-0*.parquet`) and compare January to March; watch memory with streaming collection.
- Train a simple tip-rate model on the features (linear regression in Rust with `linfa`, or in Python), and report the error against a baseline that always predicts the mean.
- Build an hour-by-weekday heatmap of demand per borough and plot it in Python from the CSV you write.
- Detect suspicious trips (very high speeds, zero-distance high fares) and estimate how much revenue they represent.
@skills
- Polars (Rust) lazy queries, joins, group-bys and window functions
- Query optimisation concepts: predicate and projection pushdown
- Feature engineering for machine learning on large tabular data
- Urban mobility and transport analytics
@interview
- What does lazy evaluation give you over eager DataFrames, concretely?
- Explain a window function to a stakeholder, and give an example from this project.
- Why can cash trips not be used to model tipping?
- How would you validate that a Rust pipeline gives the same answers as the Python prototype?
@cv
Rebuilt a taxi-trip analytics and feature pipeline in Rust Polars (lazy API, joins, window functions) over [N] million NYC TLC trips, running in [X] s with results matching the Python prototype to the cent.
@readme
Show the cleaning funnel, the by-hour table, the top-10 zones, the plan excerpt with pushdown explained, the Python comparison and a data-source credit with the TLC link. Mention the cash-tip caveat prominently.

# PROJECT p16 | Air-quality data pipeline | after=m15 | hours=8 | level=3 | tier=data-eng | optional
@summary
Build a small production-style pipeline that fetches hourly air-quality data for several cities from a public API, validates and reshapes it, computes daily averages, and flags days above the World Health Organization's 2021 guideline levels for PM2.5, PM10 and nitrogen dioxide. It combines `reqwest`, `serde` and Polars.
@usecase
Air pollution is a major public-health issue in both India and the UK: local authorities, the NHS and public-health agencies, environmental consultancies, ESG and insurance analysts and health-tech apps all monitor it. Their analysts need pipelines that pull data on a schedule, cope with gaps, keep units straight and turn thousands of hourly readings into simple, defensible indicators such as "days above the WHO guideline this month". Errors here are costly: a mislabelled unit or a mean over too few hours can trigger a wrong public alert or hide a real one.
@why
It is a complete ingestion pipeline in miniature: HTTP with timeouts and error handling, typed JSON with `serde`, tidy data, aggregation with Polars, threshold rules, and output files a dashboard could read. These are core data-engineering skills, and the topic makes a meaningful portfolio story for public-sector or health roles.
@data
The brief suggested OpenAQ, but its current API requires registering for an API key (see https://docs.openaq.org/using-the-api/api-key), so this project uses the **Open-Meteo Air Quality API**, which needs no account: https://open-meteo.com/en/docs/air-quality-api

- **What it is:** hourly pollutant concentrations from the Copernicus Atmosphere Monitoring Service (CAMS) models: a European domain at about 11 km resolution and a global domain at about 45 km. These are **modelled values for a grid cell**, not readings from a monitoring station; say so in your README.
- **Terms:** the documentation states the API is free for non-commercial use and requires attribution to CAMS and to Open-Meteo. Keep request volumes modest.
- **Request:** `https://air-quality-api.open-meteo.com/v1/air-quality` with `latitude`, `longitude`, `hourly=pm10,pm2_5,nitrogen_dioxide`, and either `past_days` (up to 92) or `start_date` and `end_date` (YYYY-MM-DD), plus `timezone`. The response has `latitude` and `longitude` of the grid cell used, an `hourly_units` object (concentrations in μg/m³) and an `hourly` object with a `time` array and one array per variable; values can be `null`.
- **Guideline levels:** the WHO 2021 air-quality guideline 24-hour levels are 15 μg/m³ for PM2.5, 45 μg/m³ for PM10 and 25 μg/m³ for NO2, as tabulated by the UK Health Security Agency's COMEAP statement: https://gov.uk/government/publications/comeap-statement-response-to-who-air-quality-guidelines-2021/comeap-statement-response-to-publication-of-the-world-health-organization-air-quality-guidelines-2021 . The statement notes the 24-hour levels are defined as the 99th percentile of daily values, so a few days a year above them is expected even where air is "compliant".
@layout
```text
airq/
├── Cargo.toml
├── cities.csv              # name,latitude,longitude
├── data/
│   ├── raw/                # one JSON file per city and date range (cache)
│   └── daily_air_quality.csv
├── src/
│   ├── main.rs
│   ├── fetch.rs            # HTTP + serde types
│   ├── tidy.rs             # JSON -> DataFrame, unit handling
│   └── report.rs           # daily means, WHO flags
└── tests/
    └── sample_response.json
```
Dependencies (versions current on crates.io in December 2026; in reqwest 0.13 the `.query()` method needs the `query` feature):

```text
cargo add reqwest@0.13 --features blocking,json,query
cargo add serde@1 --features derive
cargo add polars@0.55 --features lazy,temporal,strings,csv
cargo add anyhow@1
```
@steps
- **Milestone 1: model the response with serde.** Write `struct Hourly { time: Vec<String>, pm2_5: Vec<Option<f64>>, pm10: Vec<Option<f64>>, nitrogen_dioxide: Vec<Option<f64>> }` and `struct Response { latitude: f64, longitude: f64, hourly: Hourly }` with `#[derive(Deserialize)]`. Save one real response to `tests/sample_response.json` and deserialise it in a test with `serde_json::from_str`. *Key idea:* `Option<f64>` turns JSON `null` into `None` instead of failing. *Done when:* the test passes offline.
- **Milestone 2: fetch politely and cache.** Build one `reqwest::blocking::Client` with a user agent and a timeout, call `.get(url).query(&[...]).send()?.error_for_status()?.json()?` per city, sleep briefly between calls and save each raw JSON body under `data/raw/` so reruns do not hit the API. *Done when:* a second run reads from the cache and makes no network calls (print which it did).
- **Milestone 3: tidy it into a DataFrame.** Build a frame per city with `df!` (city, time, pm2_5, pm10, no2), parse `time` with `.str().to_datetime(...)` using the format `%Y-%m-%dT%H:%M`, and stack the cities with `concat`. *Done when:* one frame has 24 rows per city per day and correct types.
- **Milestone 4: normalise units.** Real feeds mix units (NO2 is often reported in ppb). Write a pure function that converts ppb to μg/m³ at 25 °C and 1 atm: μg/m³ = ppb × molar mass ÷ 24.45 (NO2 molar mass 46.01 g/mol, so about 1.88). Keep a `unit` column and convert everything to μg/m³ before aggregating. *Done when:* a unit test converts 10 ppb of NO2 to about 18.8 μg/m³, and the pipeline refuses (with an error) any unit it does not know.
- **Milestone 5: daily averages with a completeness rule.** Group by city and calendar day, average each pollutant and count valid hours; only keep days with at least 18 valid hours (75%, a common completeness rule for daily means). *Done when:* incomplete days are counted and reported, not silently averaged.
- **Milestone 6: flag days above WHO guidelines.** Add boolean columns for PM2.5 > 15, PM10 > 45 and NO2 > 25 (daily means) and a per-city summary of days above each level and the worst day. Write `data/daily_air_quality.csv`. *Done when:* the summary prints for at least three cities, for example Delhi, Chennai and London, for the same month.
- **Milestone 7: make it schedulable.** Accept `--cities cities.csv --from 2025-11-01 --to 2025-11-30`, log progress to stderr, exit non-zero on failure and document how to run it daily with cron or Windows Task Scheduler. *Done when:* a fresh clone can produce the CSV with one command.

Reference code (needs crates, so it is not compiled here; checked against reqwest 0.13 and polars 0.55):

```rust
use anyhow::{Context, Result};
use polars::prelude::*;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
struct Hourly {
    time: Vec<String>,
    pm2_5: Vec<Option<f64>>,
    pm10: Vec<Option<f64>>,
    nitrogen_dioxide: Vec<Option<f64>>,
}

#[derive(Debug, Deserialize)]
struct Response { latitude: f64, longitude: f64, hourly: Hourly }

struct City { name: &'static str, lat: f64, lon: f64 }

fn fetch(client: &reqwest::blocking::Client, c: &City, start: &str, end: &str) -> Result<Response> {
    let resp = client
        .get("https://air-quality-api.open-meteo.com/v1/air-quality")
        .query(&[
            ("latitude", c.lat.to_string()),
            ("longitude", c.lon.to_string()),
            ("hourly", "pm10,pm2_5,nitrogen_dioxide".to_string()),
            ("start_date", start.to_string()),
            ("end_date", end.to_string()),
            ("timezone", "UTC".to_string()),
        ])
        .send()?
        .error_for_status()
        .with_context(|| format!("request for {}", c.name))?;
    Ok(resp.json::<Response>()?)
}

fn to_frame(city: &str, r: &Response) -> PolarsResult<LazyFrame> {
    let n = r.hourly.time.len();
    let df = df!(
        "city" => vec![city; n],
        "time" => r.hourly.time.clone(),
        "pm2_5" => r.hourly.pm2_5.clone(),
        "pm10" => r.hourly.pm10.clone(),
        "no2" => r.hourly.nitrogen_dioxide.clone(),
    )?;
    Ok(df.lazy().with_column(col("time").str().to_datetime(
        Some(TimeUnit::Milliseconds), None,
        StrptimeOptions { format: Some("%Y-%m-%dT%H:%M".into()), ..Default::default() },
        lit("raise"),
    )))
}

fn main() -> Result<()> {
    let cities = [
        City { name: "Delhi", lat: 28.61, lon: 77.21 },
        City { name: "Chennai", lat: 13.08, lon: 80.27 },
        City { name: "London", lat: 51.51, lon: -0.13 },
    ];
    let client = reqwest::blocking::Client::builder()
        .user_agent("airq-learning-project")
        .timeout(std::time::Duration::from_secs(30))
        .build()?;
    let mut frames = Vec::new();
    for c in &cities {
        let r = fetch(&client, c, "2025-11-01", "2025-11-30")?;
        eprintln!("{}: grid cell {:.2},{:.2}, {} hours", c.name, r.latitude, r.longitude, r.hourly.time.len());
        frames.push(to_frame(c.name, &r)?);
        std::thread::sleep(std::time::Duration::from_millis(500)); // be polite to a free API
    }
    let daily = concat(frames, UnionArgs::default())?
        .group_by([col("city"), col("time").dt().date().alias("day")])
        .agg([
            col("pm2_5").mean().alias("pm2_5"),
            col("pm10").mean().alias("pm10"),
            col("no2").mean().alias("no2"),
            col("pm2_5").count().alias("hours"), // count() skips nulls
        ])
        .filter(col("hours").gt_eq(lit(18)))
        .with_columns([
            col("pm2_5").gt(lit(15.0)).alias("pm2_5_over_who"),
            col("pm10").gt(lit(45.0)).alias("pm10_over_who"),
            col("no2").gt(lit(25.0)).alias("no2_over_who"),
        ])
        .sort(["city", "day"], SortMultipleOptions::default());
    let summary = daily.clone()
        .group_by([col("city")])
        .agg([
            len().alias("days"),
            col("pm2_5_over_who").sum().alias("pm2_5_days_over"),
            col("pm10_over_who").sum().alias("pm10_days_over"),
            col("no2_over_who").sum().alias("no2_days_over"),
            col("pm2_5").max().alias("worst_pm2_5"),
        ])
        .sort(["city"], SortMultipleOptions::default())
        .collect()?;
    println!("{summary}");
    let mut df = daily.collect()?;
    CsvWriter::new(std::fs::File::create("data/daily_air_quality.csv")?).finish(&mut df)?;
    Ok(())
}
```
@checks
- The serde test passes offline on the saved sample response, including `null` values.
- A full run for three cities and one month prints the per-city summary and writes `data/daily_air_quality.csv`; a rerun uses the cache.
- Unit conversion and the completeness rule have unit tests; an unknown unit is an error, not a guess.
- The README carries the CAMS and Open-Meteo attribution, the WHO guideline source and the "modelled, not measured" caveat.
@stretch
- Register for a free OpenAQ API key and add measured station data alongside the model values; compare the two for one city and discuss the differences.
- Run the fetches concurrently with async `reqwest` and `tokio`, limiting to two requests at a time.
- Add a 7-day rolling mean and alert only when it crosses a threshold, to reduce noisy alerts.
- Serve the latest daily table as JSON from a small Axum endpoint (module 15).
@skills
- API data ingestion with error handling, caching and rate-limiting courtesy
- JSON deserialisation with serde and tidy-data modelling
- Time-series aggregation with completeness rules; unit normalisation
- Environmental and public-health data analysis
@interview
- How do you make an ingestion job safe to rerun?
- A day has only 10 hours of data. Should it count towards "days above the guideline"? Defend your rule.
- What is the difference between modelled and measured air-quality data, and why does it matter for decisions?
- How would you test code that calls an external API?
@cv
Built a Rust air-quality pipeline (reqwest, serde, Polars) that ingests [N] hourly readings for [K] cities, applies unit normalisation and completeness rules, and flags days above WHO 2021 guidelines, running end to end in [X] s.
@readme
Show the per-city summary table, a chart of daily PM2.5 against the 15 μg/m³ line (plotted in Python from your CSV is fine), the run command, the caching and completeness rules, and all required attributions and caveats.

# PROJECT p17 | DataFusion SQL over your own files | after=m16 | hours=6 | level=4 | tier=data-eng | optional
@summary
Embed Apache DataFusion, the Rust SQL query engine behind several modern databases, in your own program: register CSV and Parquet files as tables, answer real questions about the COVID-19 pandemic with SQL, read and explain the query plans, and extend the engine with your own SQL function.
@usecase
Analytics engineers and data-platform teams increasingly build on embeddable engines instead of shipping data to a warehouse for every question: internal query services, data-quality checkers, lightweight lakehouse tools and products that let customers run SQL over their own files. DataFusion is used in exactly these settings, and UK and Indian companies building data infrastructure in Rust list it in job adverts. Knowing how a SQL engine plans and executes a query (pushdown, partitioning, aggregation stages) also makes you better at tuning Spark, Snowflake or BigQuery costs.
@why
It moves you from "user of SQL" to "someone who understands query engines". You will see logical and physical plans, predicate pushdown into Parquet, parallel partial and final aggregation, and you will register a user-defined function, which is how teams add domain logic to an engine. It also gives you practice with async Rust in a real library.
@data
**Our World in Data COVID-19 dataset**, compiled by Our World in Data from WHO and other official sources.

- **File used here:** the complete CSV that OWID froze in its GitHub repository when it moved the dataset (about 98 MB, one row per country and date, 67 columns): https://raw.githubusercontent.com/owid/covid-19-data/master/public/data/owid-covid-data.csv . The repository README says these GitHub files are no longer updated since 19 August 2024, which is ideal for reproducible results: everyone gets the same numbers. The current version lives in OWID's data catalogue, documented at https://docs.owid.io/projects/etl/api/covid/ .
- **Licence:** the README (https://raw.githubusercontent.com/owid/covid-19-data/master/public/data/README.md) states that OWID's data is open access under CC BY 4.0; data from third parties keeps its original licence, so credit both OWID and the original sources it names.
- **Columns you will use:** `iso_code`, `continent` (empty for aggregate rows such as "World" or "High-income countries", so filter on `continent IS NOT NULL` to keep only countries), `location`, `date`, `new_cases`, `new_cases_smoothed`, `new_deaths`, `people_fully_vaccinated_per_hundred`, `population`. Many values are empty, especially testing data after June 2022.
- **Download:** no account needed; save the file as `data/owid-covid-data.csv`.
@layout
```text
covid-sql/
├── Cargo.toml
├── data/                     # git-ignored
│   └── owid-covid-data.csv
├── queries/
│   ├── 01_deaths_per_million.sql
│   ├── 02_vaccination_speed.sql
│   └── 03_rolling_28d.sql
└── src/
    ├── main.rs               # register tables, run queries/*.sql, print results
    └── udf.rs                # per_million() and other functions
```
Dependencies (versions current on crates.io in December 2026; DataFusion releases often, so pin the major version):

```text
cargo add datafusion@56
cargo add tokio@1 --features full
cargo add anyhow@1
```
The first build compiles a lot of code; use `cargo build --release` once and be patient.
@steps
- **Milestone 1: query a CSV with SQL.** Create a `SessionContext`, call `ctx.register_csv("covid_csv", "data/owid-covid-data.csv", CsvReadOptions::new()).await?`, then `ctx.sql("DESCRIBE covid_csv").await?.show().await?`. *Key idea:* DataFusion infers the schema from the file; `date` should come out as `Date32`. *Watch out:* by default it infers types from the first 1,000 rows only, which are all Afghanistan in early 2020, so columns such as `icu_patients` come out as type `Null`. Fix it with `CsvReadOptions::new().schema_infer_max_records(1_000_000)` (or pass an explicit schema) and compare the two `DESCRIBE` outputs. *Done when:* no column has type `Null` and `SELECT COUNT(*)` prints about 429,000 rows.
- **Milestone 2: convert to Parquet and compare.** Write the table out once with `ctx.table("covid_csv").await?.write_parquet("data/covid.parquet", DataFrameWriteOptions::new(), None).await?`, register it with `register_parquet`, and time the same aggregate query on both tables (median of five runs). *Done when:* the README states both times and why Parquet wins.
- **Milestone 3: answer real questions in SQL files.** Write at least three queries in `queries/`: deaths per million by country for 2021; how many days each country took to go from 10% to 50% of people fully vaccinated; and a 28-day rolling average of new cases for the UK and India with a window function (`AVG(...) OVER (PARTITION BY location ORDER BY date ROWS BETWEEN 27 PRECEDING AND CURRENT ROW)`). Load each file with `std::fs::read_to_string` and run it. *Done when:* all three print sensible results (as a sanity check, Bulgaria tops the 2021 deaths-per-million list in this frozen file, at roughly 3,450), and the rolling series is written to CSV with `write_csv`.
- **Milestone 4: read the plans.** Run `EXPLAIN` and `EXPLAIN ANALYZE` (or `df.explain(false, true)?`) on your deaths-per-million query. Find: the projection pushed into the scan (only five columns read), the filter turned into a Parquet pruning predicate, the `RepartitionExec` steps and the two-stage aggregation (`mode=Partial`, then `FinalPartitioned`). *Done when:* your README annotates the physical plan line by line in your own words.
- **Milestone 5: a user-defined function.** Register `per_million(value DOUBLE, population DOUBLE) -> DOUBLE` with `create_udf`. The implementation receives `&[ColumnarValue]`; convert with `ColumnarValue::values_to_arrays`, downcast to `Float64Array` and build a new array, returning `None` when the population is missing or zero. *Done when:* `SELECT per_million(...)` gives the same results as writing the arithmetic in SQL, and a test proves it.
- **Milestone 6: a tiny SQL shell.** Read SQL from standard input in a loop, run it, print results or a friendly error, and exit on `\q`. *Done when:* you can demo ad-hoc queries in a terminal recording for your README.
- **Milestone 7: data-quality checks in SQL.** Write queries that find negative or missing `new_cases`, duplicate `(location, date)` pairs and dates in the future, and make the program exit non-zero if any check fails. *Done when:* the checks run in one command and report counts.

Reference code (needs crates, so it is not compiled here; checked against datafusion 56 and tokio 1):

```rust
use std::sync::Arc;

use datafusion::arrow::array::{ArrayRef, Float64Array};
use datafusion::arrow::datatypes::DataType;
use datafusion::dataframe::DataFrameWriteOptions;
use datafusion::error::Result;
use datafusion::logical_expr::{create_udf, ColumnarValue, ScalarUDF, Volatility};
use datafusion::prelude::*;

fn per_million_udf() -> ScalarUDF {
    let fun = Arc::new(|args: &[ColumnarValue]| -> Result<ColumnarValue> {
        let arrays = ColumnarValue::values_to_arrays(args)?;
        let value = arrays[0].as_any().downcast_ref::<Float64Array>().expect("f64 value");
        let pop = arrays[1].as_any().downcast_ref::<Float64Array>().expect("f64 population");
        let out: Float64Array = value
            .iter()
            .zip(pop.iter())
            .map(|(v, p)| match (v, p) {
                (Some(v), Some(p)) if p > 0.0 => Some(v * 1_000_000.0 / p),
                _ => None,
            })
            .collect();
        Ok(ColumnarValue::Array(Arc::new(out) as ArrayRef))
    });
    create_udf("per_million", vec![DataType::Float64, DataType::Float64], DataType::Float64, Volatility::Immutable, fun)
}

#[tokio::main]
async fn main() -> Result<()> {
    let ctx = SessionContext::new();
    // Infer types from all rows, not just the first 1,000 (see milestone 1).
    let csv_options = CsvReadOptions::new().schema_infer_max_records(1_000_000);
    ctx.register_csv("covid_csv", "data/owid-covid-data.csv", csv_options).await?;
    ctx.sql("DESCRIBE covid_csv").await?.show().await?;

    if !std::path::Path::new("data/covid.parquet").exists() {
        ctx.table("covid_csv").await?
            .write_parquet("data/covid.parquet", DataFrameWriteOptions::new(), None)
            .await?;
    }
    ctx.register_parquet("covid", "data/covid.parquet", ParquetReadOptions::default()).await?;
    ctx.register_udf(per_million_udf());

    let sql = "
        SELECT location,
               SUM(new_deaths) AS deaths,
               MAX(population) AS population,
               per_million(CAST(SUM(new_deaths) AS DOUBLE), CAST(MAX(population) AS DOUBLE)) AS deaths_per_million
        FROM covid
        WHERE continent IS NOT NULL AND date >= DATE '2021-01-01' AND date < DATE '2022-01-01'
        GROUP BY location
        ORDER BY deaths_per_million DESC NULLS LAST
        LIMIT 10";
    ctx.sql(sql).await?.show().await?;
    ctx.sql(&format!("EXPLAIN {sql}")).await?.show().await?;
    ctx.sql(sql).await?.explain(false, true)?.show().await?; // EXPLAIN ANALYZE: plan with run-time metrics
    Ok(())
}
```
@checks
- All SQL files run from one command and print results; the rolling-average CSV is written.
- The UDF has a test comparing it with plain SQL arithmetic on at least 10 countries.
- The README contains an annotated physical plan and the CSV-versus-Parquet timing.
- The data-quality checks run and their exit code reflects the result.
@stretch
- Register a whole folder of Parquet files partitioned by year as one table and show partition pruning in the plan.
- Write a user-defined aggregate function (for example a geometric mean) with DataFusion's aggregate UDF API.
- Expose your engine over HTTP: an Axum endpoint that accepts SQL and returns JSON, with a row limit and a timeout.
- Compare one query's speed against DuckDB or Python Polars on the same Parquet file, and explain the difference fairly.
@skills
- SQL analytics on CSV and Parquet with Apache DataFusion (Rust)
- Query engine internals: logical and physical plans, pushdown, partitioned aggregation
- Extending a query engine with user-defined functions
- Async Rust with Tokio; data-quality testing in SQL
@interview
- Walk me through what happens between typing a SQL query and getting results in an engine like DataFusion or Spark.
- What is predicate pushdown, and when can it not be applied?
- Why do engines aggregate in two stages (partial and final)?
- When would you embed a query engine in an application instead of using a warehouse?
@cv
Embedded Apache DataFusion in a Rust analytics tool with custom SQL functions and automated data-quality checks over [N] million rows of OWID COVID-19 data, cutting query time from [X] s on CSV to [Y] s on Parquet.
@readme
Include the three main query results, the annotated physical plan, the CSV-versus-Parquet timing, a terminal recording of the SQL shell, and attribution to Our World in Data (CC BY 4.0) and its original sources.

# PROJECT p18 | Change-data stream deduplicator | after=m14 | hours=6 | level=4 | tier=data-eng | optional
@summary
Build a multi-threaded stream processor that removes duplicate events from a change-data feed using a bounded time window, decides what to do with late events, and measures its throughput. You will generate a realistic event stream yourself, so the project needs no external data or services.
@usecase
Streaming systems such as Kafka-based change-data-capture (CDC) pipelines deliver events "at least once": after a network blip or a consumer restart, the same change arrives again. Payments companies, retailers syncing stock between stores and warehouses, banks streaming transactions to fraud models and telecoms processing usage records all need deduplication, otherwise customers are charged twice, stock counts drift and models learn from repeated rows. Engineers in these teams must reason about memory (you cannot remember every key forever), event time versus arrival time, and what "late" means; these are standard interview topics for streaming and data-platform roles.
@why
This is concurrency with a purpose: producer, processor and sink threads connected by channels, back-pressure with a bounded `sync_channel`, and a `HashSet` plus `VecDeque` that forget old keys so memory stays bounded. You will also learn to think and talk about exactly-once processing, watermarks and trade-offs, which is what interviewers look for.
@data
Synthetic events generated by your own code (no external data). Each event has a `key` (what makes two deliveries the same change, for example order id plus version), an `event_ms` (when the change happened at the source) and a payload. The generator below delivers about 10% of events twice and holds back about 2% so they arrive late, with a fixed seed so results are reproducible. Make the duplicate and lateness rates command-line options.
@layout
```text
dedupe/
├── Cargo.toml
├── src/
│   ├── main.rs        # wires threads together, prints the report
│   ├── event.rs       # Event, generator
│   ├── dedupe.rs      # Deduper with window and watermark
│   └── bench.rs       # throughput runs
└── tests/
    └── dedupe.rs      # exactly-once properties on generated streams
```
No dependencies for the core: standard library only. Optional: `cargo add clap@4.6 --features derive` for options and `cargo add criterion@0.8 --dev` for micro-benchmarks.
@steps
- **Milestone 1: generate the stream.** Write `Event { key, event_ms, payload }` and a seeded generator with duplicates and late events, as below. Count how many unique keys it emitted. *Done when:* the same seed always gives the same stream (a test compares two runs).
- **Milestone 2: a naive deduplicator.** Use a `HashSet<u64>` of every key ever seen. It is correct but its memory grows forever. *Done when:* a test proves every unique key passes exactly once, and you print how many keys it holds at the end.
- **Milestone 3: bound memory with a window and watermark.** Track the watermark (the largest event time seen) and forget keys whose event time is older than `watermark - window`. Keep insertion order in a `VecDeque<(event_ms, key)>` so eviction is cheap. Return a verdict: `New`, `Duplicate` or `TooLate` (older than the window, so you can no longer tell). *Key idea:* bounded memory forces a decision about late data; there is no free lunch. *Done when:* memory (keys held) stays roughly constant as the stream grows tenfold.
- **Milestone 4: threads and channels.** A producer thread sends events through a bounded `mpsc::sync_channel(1024)` to the deduplicator thread, which forwards new events to a sink thread over another channel. Each thread returns its counters through `join()`. *Hint:* when the producer finishes, its sender is dropped, so the deduplicator's `for e in rx` loop ends naturally; the same cascade closes the sink. *Done when:* `received = passed + duplicates + too_late` holds in an assertion.
- **Milestone 5: decide what to do with late events.** Add a policy option: drop them, send them to a separate "late" channel for reconciliation, or widen the window. Measure how the window size changes the late count and the memory held. *Done when:* a small table of window size against late events and keys held is in your README.
- **Milestone 6: throughput test.** Time 1, 5 and 10 million events in a release build with `std::time::Instant` and report events per second for the naive and windowed versions, and with channel capacities of 1, 1024 and 65536. *Done when:* the README shows the numbers and explains why a capacity of 1 is slow.
- **Milestone 7: scale out by key.** Partition events by `key % n` across n deduplicator threads, each with its own state (the same idea as Kafka partitions). *Done when:* the results are identical to the single-threaded version for the same seed, and throughput improves on a multi-core machine.

Runnable reference for milestones 1, 3 and 4:

```rust,check
use std::collections::{HashSet, VecDeque};
use std::sync::mpsc;
use std::thread;

#[derive(Debug, Clone, PartialEq)]
struct Event {
    key: u64,        // e.g. order id + version: what makes two deliveries "the same" change
    event_ms: u64,   // when the change happened at the source
    payload: i64,
}

struct Lcg(u64);
impl Lcg {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        self.0 >> 33
    }
}

/// Emits `n` unique changes, about 10% delivered twice (a retry) and about 2% arriving very late.
fn generate(n: u64, seed: u64) -> Vec<Event> {
    let mut rng = Lcg(seed);
    let mut out = Vec::new();
    let mut late = Vec::new();
    for i in 0..n {
        let e = Event { key: i, event_ms: i * 10, payload: (rng.next() % 1000) as i64 };
        if rng.next() % 50 == 0 { late.push(e); continue; }
        if rng.next() % 10 == 0 { out.push(e.clone()); }
        out.push(e);
        if i % 1000 == 0 && !late.is_empty() { out.extend(late.drain(..)); }
    }
    out.extend(late);
    out
}

/// Remembers keys for `window_ms` of event time behind the newest event seen (the watermark).
struct Deduper {
    window_ms: u64,
    seen: HashSet<u64>,
    order: VecDeque<(u64, u64)>, // (event_ms, key) in arrival order, for eviction
    watermark: u64,
}

#[derive(Debug, PartialEq)]
enum Verdict { New, Duplicate, TooLate }

impl Deduper {
    fn new(window_ms: u64) -> Self {
        Deduper { window_ms, seen: HashSet::new(), order: VecDeque::new(), watermark: 0 }
    }
    fn check(&mut self, e: &Event) -> Verdict {
        self.watermark = self.watermark.max(e.event_ms);
        let horizon = self.watermark.saturating_sub(self.window_ms);
        while let Some(&(t, k)) = self.order.front() {
            if t >= horizon { break; }
            self.order.pop_front();
            self.seen.remove(&k);
        }
        if e.event_ms < horizon { return Verdict::TooLate; }
        if !self.seen.insert(e.key) { return Verdict::Duplicate; }
        self.order.push_back((e.event_ms, e.key));
        Verdict::New
    }
}

fn main() {
    let events = generate(20_000, 7);
    let total = events.len();
    let (tx, rx) = mpsc::sync_channel::<Event>(1024);
    let (out_tx, out_rx) = mpsc::channel::<Event>();

    let producer = thread::spawn(move || {
        for e in events { tx.send(e).expect("deduper hung up"); }
    });
    let deduper = thread::spawn(move || {
        let mut d = Deduper::new(5_000);
        let (mut dups, mut late) = (0, 0);
        for e in rx {
            match d.check(&e) {
                Verdict::New => out_tx.send(e).expect("sink hung up"),
                Verdict::Duplicate => dups += 1,
                Verdict::TooLate => late += 1,
            }
        }
        (dups, late, d.seen.len())
    });
    let sink = thread::spawn(move || out_rx.iter().map(|e| e.payload).fold((0usize, 0i64), |(n, s), p| (n + 1, s + p)));

    producer.join().unwrap();
    let (dups, late, kept_keys) = deduper.join().unwrap();
    let (passed, sum) = sink.join().unwrap();
    println!("received {total}, passed {passed}, duplicates {dups}, too late {late}");
    println!("keys still held in memory: {kept_keys}; payload checksum {sum}");
    assert_eq!(passed + dups + late, total);
}
```
With a 5-second window, the events held back for up to 10 seconds of event time are dropped as too late (200 of 20,000 here), while memory stays at a few hundred keys. Try a 15-second window and compare.
@checks
- Tests prove: every unique key within the window passes exactly once; duplicates within the window never pass; the accounting identity `received = passed + duplicates + too_late` always holds; the same seed gives the same result.
- Keys held in memory stay bounded as the stream grows from 1 to 10 million events.
- The README reports throughput (events per second) for naive, windowed and partitioned versions on your machine in a release build.
- The partitioned version gives exactly the same passed set as the single-threaded one.
@stretch
- Replace `std::sync::mpsc` with `crossbeam-channel` and compare throughput; explain any difference.
- Persist the deduplicator's state to disk every N events and restore it after a simulated crash, then show no duplicates leak through the restart.
- Read real events from Kafka with the `rdkafka` crate (needs a local Kafka in Docker) and commit offsets only after the sink has processed them.
- Replace the exact `HashSet` with a Bloom filter for a huge key space, and measure the false-positive rate you accept in exchange for memory.
@skills
- Stream processing concepts: at-least-once delivery, deduplication, windows, watermarks, late data
- Concurrent Rust: threads, channels, back-pressure, partitioning by key
- Memory-bounded data structures and performance measurement
- Testing data-pipeline guarantees with property-style tests
@interview
- What is the difference between at-least-once, at-most-once and exactly-once delivery? How does deduplication relate to "effectively once"?
- Your deduplicator must run for months. How do you keep its memory bounded, and what do you give up?
- What is a watermark, and how do you choose the allowed lateness?
- How would you scale this across machines and keep the guarantees?
@cv
Built a multi-threaded Rust stream deduplicator with event-time windows and bounded memory that processes [N] million events per second, holds under [K] keys in memory and provably passes each unique event exactly once within the window.
@readme
Show a diagram of the three threads and two channels, the window-size trade-off table, the throughput table with your machine's details, the testing approach, and a plain-English explanation of duplicates, late events and watermarks.
