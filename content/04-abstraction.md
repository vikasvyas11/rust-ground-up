# MODULE m10 | Cargo, modules and testing | Organise code into modules and crates, use libraries from crates.io, and test your work.
@icon 🧪
@skills
- Structure a project into modules with pub visibility; read other people's crates.
- Add and pin dependencies in Cargo.toml; understand semantic versioning and Cargo.lock.
- Write unit tests, integration tests and doc tests; run cargo test in CI (test automation is in about 1 in 5 UK Rust ads).
@practice
- book
- cli

## LESSON m10-l1 | Packages, crates and modules
@videos fcc:Cargo, Crates & Modules
@goals
- Split code into modules and control visibility with pub.
- Bring names into scope with use.
- Add a dependency from crates.io.
@body
## Words

Three words come up all the time, and beginners mix them up, so pin them down first:

- A **crate** is the unit the compiler builds in one go: either a **binary** (it has a `main` and becomes a program you run) or a **library** (no `main`; other code uses it).
- A **package** is a folder with a `Cargo.toml`. It builds one or more crates: at most one library (`src/lib.rs`) and any number of binaries (`src/main.rs`, plus files in `src/bin/`).
- A **module** is a named section *inside* a crate. Modules organise code into a tree and decide what is public.

A common, professional layout is one package with both: `src/lib.rs` holds the real logic and `src/main.rs` is a thin command-line wrapper around it. The library part is then easy to test and reuse.

## Modules and privacy

```rust
mod geometry {
    pub struct Point { pub x: f64, pub y: f64 }

    pub fn distance(a: &Point, b: &Point) -> f64 {
        (square(a.x - b.x) + square(a.y - b.y)).sqrt()
    }

    fn square(v: f64) -> f64 { v * v }   // private: only usable inside geometry
}

use geometry::{Point, distance};
```

Everything is **private by default**. `pub` makes an item visible to the parent module, and from there to anyone who can reach the parent. A private helper like `square` can be renamed or rewritten freely later, because the compiler guarantees nothing outside depends on it. That is the real value of privacy: it marks which parts of your code are a promise to other people and which are free to change.

A few details that trip people up:

- Making a struct `pub` does **not** make its fields public. Each field needs its own `pub`. Keeping fields private and offering a `new` function lets you check values once, at construction.
- `pub(crate)` means "visible anywhere in this crate, but not to users of the library". It is handy for helpers shared between your own modules.
- Paths work like a file system: `crate::geometry::Point` starts from the crate root, `super::` goes up one level, `self::` means the current module.
- `use` only creates a shortcut name, much like `from geometry import Point`. But a Python `import` runs the module's top-level code; Rust's `use` runs nothing, because modules have no top-level code.

In a real project each module usually gets its own file: `mod geometry;` in `main.rs` (or `lib.rs`) tells the compiler to load `src/geometry.rs`, and a module inside it, `mod shapes;`, lives in `src/geometry/shapes.rs`. Unlike Python, where any `.py` file next to yours can be imported, a Rust file that is never declared with `mod` is simply not part of the crate.

## Dependencies

```text
# Cargo.toml
[dependencies]
serde = { version = "1", features = ["derive"] }
csv = "1.3"
```

Or from the terminal: `cargo add csv`. `"1.3"` means "1.3.0 or any newer 1.x", following **semantic versioning**: the first number changes only when something breaks, so Cargo may pick up bug fixes and new features but never a breaking 2.0. **Features** switch on optional parts of a crate, so you only compile what you use. Test-only crates go under `[dev-dependencies]`, much like a pytest entry in a dev group.

`Cargo.lock` records the exact version of every crate in the build, including the dependencies of your dependencies, so a build next month or on a colleague's laptop uses the same code. Commit it for applications (and most projects do today).

Find crates on [crates.io](https://crates.io) and their documentation on [docs.rs](https://docs.rs). Look at downloads, recent releases and who maintains it before adding one: every dependency is code you are trusting with your users' data.

### In real code

A service that reads access logs and reports health metrics might start like this. It is a library-style module with two submodules, a private helper and a re-export, and `main` doubles as a quick test suite.

```rust,check
mod telemetry {
    pub mod parse {
        /// One request from an access log.
        #[derive(Debug, PartialEq)]
        pub struct Request {
            pub path: String,
            pub status: u16,
            pub millis: u32,
        }

        /// Parses lines like "GET /api/users 200 35ms"; None if malformed.
        pub fn line(text: &str) -> Option<Request> {
            let mut parts = text.split_whitespace();
            let _method = parts.next()?;
            let path = parts.next()?.to_string();
            let status = parts.next()?.parse().ok()?;
            let millis = strip_ms(parts.next()?)?;
            Some(Request { path, status, millis })
        }

        // Private: callers never need to know how "35ms" is read.
        fn strip_ms(field: &str) -> Option<u32> {
            field.strip_suffix("ms")?.parse().ok()
        }
    }

    pub mod stats {
        use super::parse::Request; // sibling module, reached through the parent

        pub fn error_rate(reqs: &[Request]) -> f64 {
            if reqs.is_empty() {
                return 0.0;
            }
            let errors = reqs.iter().filter(|r| r.status >= 500).count();
            errors as f64 / reqs.len() as f64
        }

        /// 95th percentile latency, nearest-rank method.
        pub fn p95(reqs: &[Request]) -> Option<u32> {
            let mut ms: Vec<u32> = reqs.iter().map(|r| r.millis).collect();
            if ms.is_empty() {
                return None;
            }
            ms.sort_unstable();
            Some(ms[(ms.len() * 95).div_ceil(100) - 1])
        }
    }

    // Re-export: users write telemetry::Request, not telemetry::parse::Request.
    pub use parse::Request;
}

use telemetry::{parse, stats, Request};

fn main() {
    let log = "GET /api/users 200 35ms\nGET /api/users 200 41ms\n\
               POST /api/orders 503 900ms\nGET /health 200 2ms\nnot a log line";
    let reqs: Vec<Request> = log.lines().filter_map(parse::line).collect();

    assert_eq!(reqs.len(), 4); // the malformed line was skipped
    assert_eq!(reqs[2].status, 503);
    assert_eq!(stats::error_rate(&reqs), 0.25);
    assert_eq!(stats::p95(&reqs), Some(900));
    assert_eq!(stats::p95(&[]), None);

    println!("{} requests, {:.0}% errors, p95 {} ms",
        reqs.len(), stats::error_rate(&reqs) * 100.0, stats::p95(&reqs).unwrap());
}
```

`parse` and `stats` would be `src/telemetry/parse.rs` and `src/telemetry/stats.rs` in a real crate; the code is identical, only split across files. `strip_ms` is private, so you could switch to a different time format tomorrow without breaking anyone. `stats` reaches its sibling with `super::parse`, and `pub use parse::Request` gives users a shorter, stable path, a pattern you will see in almost every popular crate.

### Common mistakes

**Calling a private item from outside its module** gives error E0603, "function `square` is private". Either add `pub`, or (better, if it really is an internal detail) call a public function that uses it.

```rust,check-fail
mod geometry {
    fn square(v: f64) -> f64 { v * v }
}

fn main() {
    println!("{}", geometry::square(3.0)); // error[E0603]
}
```

**Reaching a sibling module by its bare name.** Inside `mod stats`, writing `use parse::Request;` fails with E0432 "unresolved import `parse`", because `use` paths start from the current module. Write `use super::parse::Request;` or `use crate::parse::Request;`.

**A public struct with private fields.** `pub struct Point { x: f64 }` can be named outside the module, but building it with `Point { x: 1.0 }` gives E0451 "field `x` of struct `Point` is private". Mark the fields `pub`, or add a `pub fn new(x: f64) -> Self` constructor.

### Go deeper

- The Rust Book, [Control Scope and Privacy with Modules](https://doc.rust-lang.org/book/ch07-02-defining-modules-to-control-scope-and-privacy.html)
- The Rust Book, [Separating Modules into Different Files](https://doc.rust-lang.org/book/ch07-05-separating-modules-into-different-files.html)
- Rust by Example, [Visibility](https://doc.rust-lang.org/rust-by-example/mod/visibility.html) (including `pub(crate)`)
- The Cargo Book, [Specifying Dependencies](https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html) (how version requirements like `"1.3"` are read)
@python
> 🐍 A module is like a Python module, but defined with `mod` and private by default (Python's leading underscore is only a convention; Rust enforces it). crates.io is PyPI, `cargo add` is `pip install` plus editing pyproject.toml, and Cargo.lock is a lock file like poetry.lock or uv.lock.
@quiz
? Without pub, who can use a function inside `mod a`?
+ Only code inside mod a (and its children)
- Everyone
- Nobody
= Items are private by default.

? What does `csv = "1.3"` allow?
- Exactly 1.3.0
+ 1.3.0 or any later 1.x version
- Any version at all
= Caret requirements follow semver.

? What is Cargo.lock for?
+ Recording exact dependency versions for repeatable builds
- Locking the file so no one edits it
- Storing passwords
= Commit it for applications.
@cards
Q: crate vs package?
A: A crate is one compiled unit (binary or library); a package is a Cargo.toml folder that builds crates.
Q: Default visibility of items in a module?
A: Private.
Q: Where are crate docs hosted?
A: docs.rs

### EXERCISE modules | A small geometry module | tests | 10
@prompt
Create a module `geometry` containing a public struct `Point { pub x: f64, pub y: f64 }`, a public function `distance(a: &Point, b: &Point) -> f64` (straight-line distance, √(dx² + dy²)) and a **private** helper `square`. Then a public function `perimeter(points: &[Point]) -> f64` that adds the distances between consecutive points and back to the start. The checker calls them as `geometry::distance` and `geometry::perimeter`.
@starter
```rust
mod geometry {
    // pub struct Point ...
    // fn square ...
    // pub fn distance ...
    // pub fn perimeter ...
}
```
@solution
```rust
mod geometry {
    pub struct Point {
        pub x: f64,
        pub y: f64,
    }

    fn square(v: f64) -> f64 {
        v * v
    }

    pub fn distance(a: &Point, b: &Point) -> f64 {
        (square(a.x - b.x) + square(a.y - b.y)).sqrt()
    }

    pub fn perimeter(points: &[Point]) -> f64 {
        let n = points.len();
        let mut total = 0.0;
        for i in 0..n {
            total += distance(&points[i], &points[(i + 1) % n]);
        }
        total
    }
}
```
@tests
distance 3-4-5 :: { use geometry::Point; assert_eq!(geometry::distance(&Point { x: 0.0, y: 0.0 }, &Point { x: 3.0, y: 4.0 }), 5.0); }
square perimeter :: { use geometry::Point; let sq = [Point { x: 0.0, y: 0.0 }, Point { x: 1.0, y: 0.0 }, Point { x: 1.0, y: 1.0 }, Point { x: 0.0, y: 1.0 }]; assert_eq!(geometry::perimeter(&sq), 4.0); }
@rules
has mod\s+geometry :: Put everything in mod geometry.
has (^|[^b] )fn\s+square|^\s*fn\s+square :: Keep a helper fn square inside the module.
not pub\s+fn\s+square :: square is a private helper, so leave out pub.
@hints
- (i + 1) % n wraps the last point back to the first.

## LESSON m10-l2 | Testing, Debug and Display
@videos fcc:Debug & Display
@goals
- Write unit tests with #[test] and assert macros.
- Implement Display for your own type.
- Know where integration tests and doc tests live.
@body
## Unit tests sit next to the code

In Python you usually keep tests in a separate `tests/` folder and pytest finds them by name (`test_*.py`, `def test_...`). Rust finds tests by an **attribute** instead, and unit tests normally live in the same file as the code they check:

```rust
pub fn add(a: i32, b: i32) -> i32 { a + b }

#[cfg(test)]          // only compiled when running tests
mod tests {
    use super::*;     // bring the parent module's items in

    #[test]
    fn adds_two_numbers() {
        assert_eq!(add(2, 2), 4);
    }

    #[test]
    #[should_panic]
    fn overflow_panics() {
        let _ = add(i32::MAX, 1);
    }
}
```

Run `cargo test`. Every `#[test]` function runs; it passes if it does not panic. `assert!(cond)`, `assert_eq!(a, b)` and `assert_ne!(a, b)` panic with a helpful message when the check fails, showing the left and right values. Add your own message after the values when it helps: `assert_eq!(rows, 3, "header row should be skipped")`.

Because the `tests` module is a child of the code it tests, it can call **private** functions too, which Python only allows by convention. `#[cfg(test)]` keeps all of it out of your release build. (The `overflow_panics` test relies on debug builds checking for overflow, which `cargo test` uses by default.)

Things you will use every week:

- `cargo test parse` runs only tests whose name contains "parse", like `pytest -k parse`.
- Tests run in parallel on several threads, so they must not depend on each other or on shared files.
- Output from passing tests is hidden; `cargo test -- --nocapture` shows it, like `pytest -s`.
- A test can return `Result<(), String>` and use `?` instead of panicking, which reads nicely when the test calls fallible functions.
- `#[should_panic(expected = "empty")]` also checks the panic message, so the test cannot pass for the wrong reason.

Two other kinds of test:

- **Integration tests** live in a `tests/` folder at the package root. Each file there is compiled as its own crate that uses your library like an outside user would, so it can only see `pub` items. This is how you check the public API you promised.
- **Doc tests**: code examples in `///` documentation comments are compiled and run by `cargo test`, so your docs can never go stale. Python has `doctest`, but few teams run it; in Rust it is on by default.

In CI (GitHub Actions, GitLab) the whole suite is a single `cargo test` step, and a red test blocks the merge.

This app's checker works the same way: it adds hidden assertions to your code and reports which ones panicked.

## Debug vs Display

Rust has two ways to turn a value into text, and they match Python's two:

- `{:?}` uses **Debug**: for developers, like `__repr__`. Almost always derived with `#[derive(Debug)]`. `{:#?}` pretty-prints it over several lines, which helps with nested structs.
- `{}` uses **Display**: for users, like `__str__`. You write it yourself, because only you know how your type should read. The compiler refuses to guess.

```rust
use std::fmt;

struct Money { pence: i64 }

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "£{}.{:02}", self.pence / 100, self.pence % 100)
    }
}
// format!("{}", Money { pence: 1234 }) == "£12.34"
```

`fmt` receives a **Formatter**, the destination for the text, and `write!` works just like `format!` but writes into it. The `fmt::Result` it returns tells the caller whether writing succeeded, and you simply pass on what `write!` returns. (This version gets negative amounts wrong; fixing that is the exercise below.)

Implementing Display also gives you `.to_string()` for free, and it is what error messages, log lines and CLI output use, so every error type you write later will implement it.

### In real code

Here is the kind of formatting code that sits in an ML training tool: a duration that prints the way a human would say it, and a run summary built on top of it. Instead of `#[test]` functions (which need `cargo test`), `main` runs the tests itself in the same shape `cargo test` uses: each test returns `Result<(), String>`.

```rust,check
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq)]
struct Elapsed {
    ms: u64,
}

impl fmt::Display for Elapsed {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let ms = self.ms;
        if ms < 1_000 {
            write!(f, "{ms} ms")
        } else if ms < 60_000 {
            write!(f, "{:.1} s", ms as f64 / 1000.0)
        } else {
            write!(f, "{}m {:02}s", ms / 60_000, (ms % 60_000) / 1_000)
        }
    }
}

#[derive(Debug)]
struct Run {
    id: u32,
    loss: f64,
    took: Elapsed,
}

impl fmt::Display for Run {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        // Display can build on other Display impls.
        write!(f, "run-{}: loss {:.3} in {}", self.id, self.loss, self.took)
    }
}

fn check(got: String, want: &str) -> Result<(), String> {
    if got == want { Ok(()) } else { Err(format!("got {got:?}, want {want:?}")) }
}

fn short_durations() -> Result<(), String> {
    check(Elapsed { ms: 250 }.to_string(), "250 ms")?;
    check(Elapsed { ms: 1_500 }.to_string(), "1.5 s")
}

fn long_durations() -> Result<(), String> {
    check(Elapsed { ms: 125_000 }.to_string(), "2m 05s")
}

fn run_summary() -> Result<(), String> {
    let run = Run { id: 7, loss: 0.23149, took: Elapsed { ms: 125_000 } };
    check(run.to_string(), "run-7: loss 0.231 in 2m 05s")
}

fn main() {
    let tests: [(&str, fn() -> Result<(), String>); 3] = [
        ("short_durations", short_durations),
        ("long_durations", long_durations),
        ("run_summary", run_summary),
    ];
    for (name, test) in tests {
        match test() {
            Ok(()) => println!("test {name} ... ok"),
            Err(e) => panic!("test {name} FAILED: {e}"),
        }
    }
    println!("{:?}", Elapsed { ms: 42 }); // Debug, for developers
}
```

`Run`'s Display reuses `Elapsed`'s Display through `{}`, so formatting rules live in one place. Each test returns early with `?` on the first failed check, which keeps long tests readable. `Debug` is derived, never hand-written, and prints `Elapsed { ms: 42 }`, exactly what you want in a log when something goes wrong.

### Common mistakes

**Printing a type with `{}` that has no Display** fails with E0277 "`Point` doesn't implement `std::fmt::Display`". Use `{:?}` with `#[derive(Debug)]` while developing, or write the Display impl.

```rust,check-fail
struct Point { x: f64, y: f64 }

fn main() {
    let p = Point { x: 1.0, y: 2.0 };
    println!("{}", p); // error[E0277]
}
```

**`assert_eq!` on your own struct** needs two derives: `PartialEq` to compare and `Debug` to print the values when it fails. Without them you get E0369 "binary operation `==` cannot be applied" and E0277 "doesn't implement `Debug`". Add `#[derive(Debug, PartialEq)]`.

**Forgetting `use super::*;`** in the `tests` module makes `cargo test` fail with E0425 "cannot find function `add` in this scope". The tests module is a separate module, so it has to import its parent's items like any other.

### Go deeper

- The Rust Book, [How to Write Tests](https://doc.rust-lang.org/book/ch11-01-writing-tests.html)
- The Rust Book, [Test Organization](https://doc.rust-lang.org/book/ch11-03-test-organization.html) (unit vs integration tests)
- Standard library, [the Display trait](https://doc.rust-lang.org/std/fmt/trait.Display.html)
- Rust by Example, [Display](https://doc.rust-lang.org/rust-by-example/hello/print/print_display.html)
@python
> 🐍 `#[test]` functions are like pytest's `test_` functions, and `assert_eq!` like `assert a == b` with a better message. Display is `__str__`, Debug is `__repr__`.
@quiz
? What makes a #[test] fail?
+ A panic, for example a failed assert_eq!
- Printing to the screen
- Returning a value
= Tests pass unless they panic (or return Err).

? Which trait do you usually derive, and which do you write by hand?
+ Derive Debug, write Display
- Derive Display, write Debug
- Both are always derived
= Display is user-facing, so its format is your decision.

? What does #[cfg(test)] do?
+ Compiles the module only when running tests
- Runs the tests faster
- Hides the tests from Git
= Test code is left out of normal builds.
@cards
Q: Command to run all tests?
A: cargo test
Q: Where do integration tests go?
A: In the tests/ folder at the package root.
Q: What runs code examples in /// comments?
A: cargo test (doc tests).

### EXERCISE display-money | Display for money | tests | 10
@prompt
Implement `fmt::Display` for `Money { pence: i64 }` so it prints like `£12.34`, `£0.05` and `-£3.50` (negative amounts put the minus before the £). Use `{:02}` to pad the pence.
@starter
```rust
use std::fmt;

struct Money {
    pence: i64,
}

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "£?")
    }
}
```
@solution
```rust
use std::fmt;

struct Money {
    pence: i64,
}

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let sign = if self.pence < 0 { "-" } else { "" };
        let p = self.pence.abs();
        write!(f, "{sign}£{}.{:02}", p / 100, p % 100)
    }
}
```
@tests
pounds and pence :: assert_eq!(Money { pence: 1234 }.to_string(), "£12.34");
small :: assert_eq!(Money { pence: 5 }.to_string(), "£0.05");
negative :: assert_eq!(Money { pence: -350 }.to_string(), "-£3.50");
zero :: assert_eq!(format!("{}", Money { pence: 0 }), "£0.00");
@rules
has impl\s+fmt::Display|impl\s+Display :: Implement Display for Money.
has \{:02\}|:02\} :: Pad the pence to two digits with {:02}.
@hints
- Work with the absolute value and add the sign separately.

# MODULE m11 | Generics and traits | Write code once for many types, and describe shared behaviour.
@icon 🧬
@skills
- Write generic functions and structs with trait bounds; read signatures like fn f<T: Display + Clone>.
- Define traits with default methods; implement std traits (Display, From, Default, Ord, Iterator).
- Choose static dispatch (generics) vs dynamic dispatch (dyn Trait) and explain the trade-off.
@practice
- book
- hundred

## LESSON m11-l1 | Generics
@videos fcc:Generics
@goals
- Write a generic function and a generic struct.
- Add trait bounds so the generic code can do things.
@body
## One function, many types

Without generics you would write `largest_i32`, `largest_f64`, `largest_char`... the same loop three times, and fix every bug three times. With a **type parameter** `T`, you write it once:

```rust
fn largest<T: PartialOrd + Copy>(items: &[T]) -> T {
    let mut best = items[0];
    for &x in items {
        if x > best { best = x; }
    }
    best
}

largest(&[3, 9, 2]);       // 9
largest(&[1.5, -2.0]);     // 1.5
largest(&['r', 'u', 's']); // 'u'
```

Read `<T: PartialOrd + Copy>` as "for any type T, as long as T can be compared and copied". That `: PartialOrd + Copy` part is a **trait bound**. Without the bound, the compiler would refuse `x > best`, because not every type can be compared (what would `>` mean for two network sockets?).

This is the big difference from Python. In Python, `def largest(items)` happily accepts a list of sockets and fails at runtime, deep inside the loop, maybe in production. A `TypeVar` with a bound documents the intent, but only mypy checks it, and only if you run mypy. In Rust the bound is a contract checked twice, every build: the **body** may only use what the bound promises, and every **caller** must pass a type that meets it. The error appears at the call site, in plain words, before the program exists.

The compiler usually works out `T` from the arguments. When it cannot, name it with the "turbofish": `largest::<f64>(&[])` or `"42".parse::<u32>()`.

Long bounds read better in a `where` clause:

```rust
fn describe<T>(x: T) -> String
where
    T: std::fmt::Debug + Clone,
{
    format!("{:?}", x)
}
```

## Generic structs

```rust
struct Pair<T> { a: T, b: T }

impl<T: PartialOrd> Pair<T> {
    fn bigger(&self) -> &T {
        if self.a > self.b { &self.a } else { &self.b }
    }
}
```

`impl<T: PartialOrd> Pair<T>` says "these methods exist for every `Pair<T>` whose `T` can be compared". A `Pair<String>` gets `bigger`; a `Pair` of something incomparable still exists, it just has no `bigger` method. You can also write methods for one concrete type only, such as `impl Pair<f64> { fn mean(&self) -> f64 { ... } }`.

You have already used generic types: `Vec<T>`, `Option<T>`, `Result<T, E>`, `HashMap<K, V>`. They are ordinary generic structs and enums from the standard library, written exactly this way.

## Zero cost

The compiler generates a separate copy of `largest` for each type you use it with (**monomorphisation**): `largest::<i32>`, `largest::<f64>` and so on, each optimised for its type. Generic code runs exactly as fast as hand-written code for each type, with no boxing and no type checks at runtime. The price is paid at build time instead: more copies mean longer compiles and a slightly bigger binary. That trade-off is why numeric libraries such as ndarray and polars lean on generics so heavily.

### In real code

Generic helpers like these turn up in every data tool: one `mean` for any numeric column, one `value_counts` for any hashable value, written once and reused for ages, scores and category labels alike.

```rust,check
use std::collections::HashMap;
use std::hash::Hash;

/// Mean of any numeric type that converts to f64 without loss (u8, i32, f32...).
fn mean<T: Copy + Into<f64>>(xs: &[T]) -> Option<f64> {
    if xs.is_empty() {
        return None;
    }
    let total: f64 = xs.iter().map(|&x| x.into()).sum();
    Some(total / xs.len() as f64)
}

fn min_max<T: PartialOrd + Copy>(xs: &[T]) -> Option<(T, T)> {
    let first = *xs.first()?;
    Some(xs.iter().fold((first, first), |(lo, hi), &x| {
        (if x < lo { x } else { lo }, if x > hi { x } else { hi })
    }))
}

/// Like pandas' value_counts: works for strings, integers, enums...
fn value_counts<T: Eq + Hash + Clone>(xs: &[T]) -> HashMap<T, usize> {
    let mut counts = HashMap::new();
    for x in xs {
        *counts.entry(x.clone()).or_insert(0) += 1;
    }
    counts
}

/// The k most common values; ties sorted by value so output is stable.
fn top_k<T: Eq + Hash + Clone + Ord>(xs: &[T], k: usize) -> Vec<(T, usize)> {
    let mut pairs: Vec<(T, usize)> = value_counts(xs).into_iter().collect();
    pairs.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    pairs.truncate(k);
    pairs
}

struct Column<T> {
    name: String,
    values: Vec<T>,
}

impl<T: Copy + Into<f64>> Column<T> {
    fn mean(&self) -> Option<f64> {
        mean(&self.values)
    }
}

fn main() {
    let ages = Column { name: "age".to_string(), values: vec![34u8, 29, 41, 29, 52] };
    let scores = [0.91f32, 0.78, 0.85];
    let cities = ["Leeds", "Pune", "Leeds", "Bristol", "Pune", "Leeds"];

    assert_eq!(ages.mean(), Some(37.0));
    assert!((mean(&scores).unwrap() - 0.8467).abs() < 1e-3);
    assert_eq!(mean::<i32>(&[]), None);
    assert_eq!(min_max(&ages.values), Some((29, 52)));
    assert_eq!(min_max(&scores), Some((0.78, 0.91)));
    assert_eq!(top_k(&cities, 2), vec![("Leeds", 3), ("Pune", 2)]);

    println!("mean {}: {:.1}", ages.name, ages.mean().unwrap());
    println!("top cities: {:?}", top_k(&cities, 2));
}
```

`mean` works for `u8` and `f32` because both implement `Into<f64>`. Try it with `i64` and it will not compile: an `i64` can be too big to fit in an `f64` exactly, so the standard library deliberately leaves that conversion out, and the bound protects you from a silent precision bug. `top_k` simply asks for more abilities (`Ord` to break ties) and reuses `value_counts`, and `Column<T>` only gets a `mean` method when its values are numeric.

### Common mistakes

**Using an operator the bound does not promise.** Without `PartialOrd`, the comparison fails with E0369 "binary operation `>` cannot be applied to type `&T`". Add the bound: `fn largest<T: PartialOrd>(...)`.

```rust,check-fail
fn largest<T>(items: &[T]) -> &T {
    let mut best = &items[0];
    for x in items {
        if x > best { best = x; } // error[E0369]
    }
    best
}

fn main() {
    println!("{}", largest(&[1, 5, 2]));
}
```

**Moving a value out of a slice.** With only `T: PartialOrd`, `let mut best = items[0];` fails with E0508 "cannot move out of type `[T]`, a non-copy slice": for a `String`, that would steal it from the slice. Either add `Copy` to the bound (fine for numbers) or return a reference, `-> &T`, which works for every type.

**The compiler cannot work out T.** `let n = "5".parse().unwrap();` fails with "type annotations needed" (E0284 here; E0282 in similar cases) because `parse` could produce dozens of types. Say which one: `let n: u32 = ...` or `"5".parse::<u32>()`.

### Go deeper

- The Rust Book, [Generic Data Types](https://doc.rust-lang.org/book/ch10-01-syntax.html) (including how monomorphisation works)
- Rust by Example, [Bounds](https://doc.rust-lang.org/rust-by-example/generics/bounds.html)
- Rust by Example, [Where clauses](https://doc.rust-lang.org/rust-by-example/generics/where.html)
@python
> 🐍 Like Python's `TypeVar` and `Generic[T]`, except the compiler checks the bounds and generates specialised machine code. Python type hints are only checked by tools like mypy.
@quiz
? Why does `fn big<T>(a: T, b: T) -> T { if a > b { a } else { b } }` fail?
+ T has no bound saying it can be compared; add T: PartialOrd
- Generics cannot return values
- a and b must be references
= Bounds say what a generic type can do.

? What is monomorphisation?
+ The compiler makes a specialised copy of generic code per concrete type
- A runtime type check
- A way to convert types
= This is why generics have no runtime cost.

? Which of these is generic?
+ Vec<T>
- i32
- String
= Vec works for any element type.
@cards
Q: Syntax for a trait bound on T?
A: `fn f<T: Trait>(x: T)` or a `where T: Trait` clause.
Q: Runtime cost of generics?
A: None: they are monomorphised at compile time.
Q: Trait needed for > and <?
A: PartialOrd

### EXERCISE generic-largest | Generic helpers | tests | 10
@prompt
Write:

- `largest<T: PartialOrd + Copy>(items: &[T]) -> Option<T>`: None for an empty slice.
- a generic struct `Stack<T>` with `new()`, `push(&mut self, x: T)`, `pop(&mut self) -> Option<T>`, `peek(&self) -> Option<&T>` and `len(&self) -> usize`, backed by a `Vec<T>`.
@starter
```rust
fn largest<T: PartialOrd + Copy>(items: &[T]) -> Option<T> {
    None
}

struct Stack<T> {
    items: Vec<T>,
}

impl<T> Stack<T> {
}
```
@solution
```rust
fn largest<T: PartialOrd + Copy>(items: &[T]) -> Option<T> {
    let mut best = *items.first()?;
    for &x in items {
        if x > best {
            best = x;
        }
    }
    Some(best)
}

struct Stack<T> {
    items: Vec<T>,
}

impl<T> Stack<T> {
    fn new() -> Self {
        Self { items: Vec::new() }
    }
    fn push(&mut self, x: T) {
        self.items.push(x);
    }
    fn pop(&mut self) -> Option<T> {
        self.items.pop()
    }
    fn peek(&self) -> Option<&T> {
        self.items.last()
    }
    fn len(&self) -> usize {
        self.items.len()
    }
}
```
@tests
ints :: assert_eq!(largest(&[3, 9, 2]), Some(9));
floats :: assert_eq!(largest(&[1.5, -2.0]), Some(1.5));
chars :: assert_eq!(largest(&['r', 'u', 's']), Some('u'));
empty :: assert_eq!(largest::<i32>(&[]), None);
stack :: { let mut s = Stack::new(); s.push("a"); s.push("b"); assert_eq!(s.peek(), Some(&"b")); assert_eq!(s.pop(), Some("b")); assert_eq!(s.len(), 1); }
stack empty pop :: { let mut s: Stack<u8> = Stack::new(); assert_eq!(s.pop(), None); }
@rules
has fn\s+largest\s*<\s*T :: largest must stay generic over T.
has impl\s*<\s*T\s*>\s*Stack\s*<\s*T\s*> :: Implement the methods for every T: impl<T> Stack<T>.
@hints
- items.first()? returns early with None if the slice is empty.
- Vec already has pop() and last(); your methods can just call them.

## LESSON m11-l2 | Traits
@videos fcc:Traits
@goals
- Define and implement a trait.
- Give a trait a default method.
- Accept "anything that implements X" with impl Trait.
@body
## A trait is a set of abilities

A trait names a group of methods that a type promises to have. Any type can sign up by writing an `impl` block, and code can then ask for "anything with these abilities" instead of one particular type.

```rust
trait Summary {
    fn author(&self) -> String;

    // a default method: types get it for free, and may override it
    fn summarize(&self) -> String {
        format!("(Read more from {}...)", self.author())
    }
}

struct Paper { title: String, first_author: String }
struct Tweet { handle: String, text: String }

impl Summary for Paper {
    fn author(&self) -> String { self.first_author.clone() }
    fn summarize(&self) -> String { format!("{}, by {}", self.title, self.first_author) }
}

impl Summary for Tweet {
    fn author(&self) -> String { format!("@{}", self.handle) }
}
```

`author` has no body, so every implementing type **must** write it, just like an `@abstractmethod` on a Python ABC. `summarize` has a body, so `Tweet` uses the default while `Paper` overrides it. Default methods can call the required ones, which is how a trait with one or two required methods can offer a dozen useful ones: `Iterator` asks you for `next` and gives you `map`, `filter`, `sum` and dozens more.

Compared with Python:

- **Duck typing** (`def notify(item): item.summarize()`) accepts anything and fails at runtime if the method is missing.
- An **ABC** checks at instantiation time, and only if the class inherits from it.
- A **`typing.Protocol`** matches by shape, and only mypy checks it.
- A Rust **trait** is checked by the compiler on every build, and a type only implements it if someone wrote `impl Summary for ...` on purpose. Two types that happen to have a `summarize` method do not accidentally match.

And unlike Python classes, a trait can be implemented for a type *after* the type is written, even a type from someone else's crate, such as `impl Summary for String`.

## Using traits as parameters

```rust
fn notify(item: &impl Summary) {          // any type that implements Summary
    println!("Breaking! {}", item.summarize());
}
// the same thing, written with a generic:
fn notify2<T: Summary>(item: &T) { }
```

`impl Summary` in argument position is shorthand for the generic version, so it is just as fast: the compiler makes a copy of `notify` for each type. Need two abilities? Write `&(impl Summary + Display)` or `T: Summary + Display`. You can also *return* `impl Trait`, as in `fn make_feed() -> impl Iterator<Item = String>`, which hides the exact (often long and unnameable) type while promising what it can do.

## The standard traits you will implement most

| Trait | Gives you | Usually |
|---|---|---|
| Debug | {:?} | derive |
| Clone, Copy | .clone(), copy semantics | derive |
| PartialEq, Eq, Hash | ==, use as HashMap key | derive |
| PartialOrd, Ord | <, sort() | derive |
| Default | Type::default() | derive |
| Display | {} | write it |
| From / Into | conversions | write it |

`#[derive(...)]` writes the impl for you, field by field. A good habit for plain data types is `#[derive(Debug, Clone, PartialEq)]` from the start, adding `Eq, Hash` when the type becomes a map key and `Default` when it is a config struct.

The **orphan rule**: you can implement a trait for a type only if your crate owns the trait or the type. That stops two libraries from defining conflicting implementations, which would otherwise break your build the day you added the second one. When you need a foreign trait on a foreign type (say, Display for `Vec<f64>`), wrap it in your own type: `struct Scores(Vec<f64>);` is called the **newtype** pattern, and it costs nothing at runtime.

### In real code

Data pipelines read from many places: CSV exports, databases, APIs, test fixtures. A trait lets the rest of the pipeline not care which. Here, `ingest` works with any `DataSource`, and the fixture source makes it trivial to test.

```rust,check
use std::fmt;

/// Anything the pipeline can pull (city, temperature) records from.
trait DataSource {
    fn name(&self) -> String;
    fn read(&self) -> Result<Vec<(String, f64)>, String>;

    // Default method built on the required one.
    fn describe(&self) -> String {
        match self.read() {
            Ok(rows) => format!("{} ({} rows)", self.name(), rows.len()),
            Err(e) => format!("{} (unreadable: {e})", self.name()),
        }
    }
}

struct CsvText { file: String, text: String }
struct Fixture(Vec<(String, f64)>);

impl DataSource for CsvText {
    fn name(&self) -> String { self.file.clone() }
    fn read(&self) -> Result<Vec<(String, f64)>, String> {
        self.text.lines().skip(1).enumerate().map(|(i, line)| {
            let (city, temp) = line.split_once(',').ok_or(format!("line {}: no comma", i + 2))?;
            let t = temp.trim().parse().map_err(|_| format!("line {}: bad number", i + 2))?;
            Ok((city.to_string(), t))
        }).collect()
    }
}

impl DataSource for Fixture {
    fn name(&self) -> String { "fixture".to_string() }
    fn read(&self) -> Result<Vec<(String, f64)>, String> { Ok(self.0.clone()) }
}

#[derive(Debug, Default, PartialEq)]
struct Report { rows: usize, mean: f64 }

impl fmt::Display for Report {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{} rows, mean {:.1} °C", self.rows, self.mean)
    }
}

fn ingest(src: &impl DataSource) -> Result<Report, String> {
    let rows = src.read()?;
    if rows.is_empty() { return Ok(Report::default()); }
    let mean = rows.iter().map(|(_, t)| t).sum::<f64>() / rows.len() as f64;
    Ok(Report { rows: rows.len(), mean })
}

fn main() {
    let csv = CsvText { file: "temps.csv".into(), text: "city,temp\nLondon,11.5\nMumbai,30.5".into() };
    let broken = CsvText { file: "bad.csv".into(), text: "city,temp\nLeeds;9".into() };
    let empty = Fixture(vec![]);

    assert_eq!(ingest(&csv), Ok(Report { rows: 2, mean: 21.0 }));
    assert_eq!(ingest(&empty), Ok(Report::default()));
    assert_eq!(ingest(&broken), Err("line 2: no comma".to_string()));
    assert_eq!(broken.describe(), "bad.csv (unreadable: line 2: no comma)");

    println!("{}: {}", csv.describe(), ingest(&csv).unwrap());
}
```

Each source only writes `name` and `read`; `describe` comes free from the default method. `ingest` takes `&impl DataSource`, so adding a database source tomorrow means writing one new `impl` block and touching nothing else. `Report` derives `Debug`, `Default` and `PartialEq` (so the asserts can compare it) and implements `Display` by hand, exactly the split from the table above.

### Common mistakes

**Forgetting a required method** gives E0046 "not all trait items implemented, missing: `author`". Default methods are optional; methods without a body are not.

```rust,check-fail
trait Summary {
    fn author(&self) -> String;
    fn summarize(&self) -> String { format!("by {}", self.author()) }
}

struct Tweet { handle: String }

impl Summary for Tweet {} // error[E0046]: missing `author`

fn main() {}
```

**Calling a trait method when the trait is not in scope.** If `Summary` lives in another module, `tweet.summarize()` fails with E0599 "no method named `summarize` found", and the compiler's help suggests the fix: `use crate::feed::Summary;`. Trait methods are only visible where the trait is imported, which is why you will often write `use std::io::Write;` or `use std::fmt::Write;`.

**Breaking the orphan rule.** `impl fmt::Display for Vec<f64>` fails with E0117 "only traits defined in the current crate can be implemented for types defined outside of the crate". Wrap the type in a newtype, `struct Scores(Vec<f64>);`, and implement Display for that.

### Go deeper

- The Rust Book, [Defining Shared Behavior with Traits](https://doc.rust-lang.org/book/ch10-02-traits.html) (default methods, impl Trait, the orphan rule)
- Rust by Example, [Derive](https://doc.rust-lang.org/rust-by-example/trait/derive.html)
@python
> 🐍 A trait is like an abstract base class or a `typing.Protocol`, but you can implement it for types after they are defined, even for standard types like i32 (if you own the trait).
@quiz
? A type implements a trait that has a default method. Must it write that method?
- Yes
+ No, it may use the default or override it
= Default methods are optional to override.

? Which trait lets a type be a HashMap key (with Eq)?
+ Hash
- Display
- Clone
= Keys need Eq + Hash.

? What does `fn f(x: &impl Summary)` accept?
+ A reference to any type that implements Summary
- Only the Summary trait itself
- Any type at all
= impl Trait in argument position is shorthand for a generic with a bound.
@cards
Q: What is the orphan rule?
A: You may implement a trait for a type only if your crate defines the trait or the type.
Q: Trait to derive for Type::default()?
A: Default
Q: Two ways to write a trait-bound parameter
A: `x: &impl Trait` or `fn f<T: Trait>(x: &T)`

### EXERCISE trait-summary | A Describe trait | tests | 12
@prompt
Define a trait `Describe` with a required method `name(&self) -> String` and a default method `describe(&self) -> String` that returns `"This is <name>."`. Implement it for `struct Dataset { title: String, rows: usize }` (override describe to return `"<title> (<rows> rows)"`) and for `struct Model { kind: String }` (keep the default, with name `"a <kind> model"`). Finally write `describe_all(items: &[&dyn Describe]) -> Vec<String>`.
@starter
```rust
trait Describe {
}

struct Dataset {
    title: String,
    rows: usize,
}

struct Model {
    kind: String,
}

fn describe_all(items: &[&dyn Describe]) -> Vec<String> {
    Vec::new()
}
```
@solution
```rust
trait Describe {
    fn name(&self) -> String;
    fn describe(&self) -> String {
        format!("This is {}.", self.name())
    }
}

struct Dataset {
    title: String,
    rows: usize,
}

struct Model {
    kind: String,
}

impl Describe for Dataset {
    fn name(&self) -> String {
        self.title.clone()
    }
    fn describe(&self) -> String {
        format!("{} ({} rows)", self.title, self.rows)
    }
}

impl Describe for Model {
    fn name(&self) -> String {
        format!("a {} model", self.kind)
    }
}

fn describe_all(items: &[&dyn Describe]) -> Vec<String> {
    let mut out = Vec::new();
    for item in items {
        out.push(item.describe());
    }
    out
}
```
@tests
dataset override :: assert_eq!(Dataset { title: String::from("NHS A&E"), rows: 120 }.describe(), "NHS A&E (120 rows)");
model default :: assert_eq!(Model { kind: String::from("random forest") }.describe(), "This is a random forest model.");
mixed list :: { let d = Dataset { title: String::from("x"), rows: 1 }; let m = Model { kind: String::from("linear") }; assert_eq!(describe_all(&[&d, &m]), vec![String::from("x (1 rows)"), String::from("This is a linear model.")]); }
@rules
has trait\s+Describe\s*\{[\s\S]*fn\s+describe\s*\(\s*&self\s*\)\s*->\s*String\s*\{ :: Give describe a default body inside the trait.
count fn\s+describe\s*\( <= 2 :: Model should use the default describe, so only the trait and Dataset define it.
has impl\s+Describe\s+for\s+Model :: Implement Describe for Model too.
@hints
- `&dyn Describe` is a trait object, covered in the next lesson; it lets one slice hold different types.

## LESSON m11-l3 | Trait objects, From and Into
@videos fcc:Trait Objects, fcc:From & Into, fcc:Associated Types
@goals
- Store different types in one collection with Box<dyn Trait>.
- Explain static vs dynamic dispatch.
- Implement From for conversions and get Into for free.
@body
## dyn Trait: one list, many types

A `Vec<T>` holds one type. In Python a list can hold a `Square`, a `Circle` and a `Triangle` side by side, and you just call `.area()` on each. Rust can do this too, but it needs to be told, because a `Square` and a `Circle` have different sizes in memory and a `Vec` needs every slot to be the same size. The answer is to store a pointer to each value, as a **trait object**:

```rust
trait Shape { fn area(&self) -> f64; }
struct Square(f64);
struct Circle(f64);
impl Shape for Square { fn area(&self) -> f64 { self.0 * self.0 } }
impl Shape for Circle { fn area(&self) -> f64 { 3.14159 * self.0 * self.0 } }

let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Square(2.0)), Box::new(Circle(1.0))];
let total: f64 = shapes.iter().map(|s| s.area()).sum();
```

`Box<dyn Shape>` is a pointer to some value on the heap plus a pointer to a table of its methods (a **vtable**). Every `Box<dyn Shape>` is the same size, two machine words, whatever shape is inside, so they fit in one `Vec`. You can also borrow a trait object without a box: `&dyn Shape` works the same way for a value someone else owns.

Calling `area` looks the method up in the vtable at runtime: **dynamic dispatch**, which is what Python does for every method call. Generics use **static dispatch**: the exact method is known at compile time, so it can be inlined and is a bit faster, but you need one concrete type per use. Rule of thumb: generics by default; `dyn` when you need a mixed collection, want to choose the type at runtime (from a config file, say), or want smaller compiled code.

Not every trait can become a trait object. A trait is **dyn compatible** (older docs say "object safe") only if its methods can be called without knowing the concrete type: no method may return `Self` or take its own generic type parameters. The compiler tells you when you hit this.

## From and Into

```rust
struct Celsius(f64);
struct Fahrenheit(f64);

impl From<Celsius> for Fahrenheit {
    fn from(c: Celsius) -> Self { Fahrenheit(c.0 * 9.0 / 5.0 + 32.0) }
}

let f = Fahrenheit::from(Celsius(100.0));
let f2: Fahrenheit = Celsius(0.0).into();   // Into comes for free
```

`From` is the standard way to say "this type can be built from that one", the job you would give a `@classmethod` such as `Fahrenheit.from_celsius()` in Python. Implement `From`; you get `Into` automatically, because the standard library has one blanket impl that turns every `From` into the matching `Into`. With `.into()`, the target type has to be clear from the context, as in the `let f2: Fahrenheit` above.

`?` uses `From` to convert error types: when a function returns `Result<T, MyError>` and an inner call fails with a `ParseFloatError`, `?` calls `MyError::from(err)` for you. That is why custom errors often implement `From<std::io::Error>` and `From<ParseIntError>`. For conversions that can fail, such as a negative `i64` into a `u32`, use the sibling traits `TryFrom` and `TryInto`, which return a `Result`.

## Associated types

Some traits have a type slot filled in by each implementation. The most important is `Iterator`:

```rust
trait Iterator {
    type Item;                       // each iterator says what it yields
    fn next(&mut self) -> Option<Self::Item>;
}
```

Why not `trait Iterator<T>`? Because a given iterator yields exactly one kind of thing. With an associated type there is one `impl Iterator for Lines` that sets `type Item = String`, and callers never have to spell out `T`. Use a generic parameter when a type could sensibly implement the trait many times (`From<Celsius>` and `From<Kelvin>`), and an associated type when there is one natural answer.

### In real code

A feature-preprocessing pipeline, like a tiny scikit-learn `Pipeline`, is a natural fit for trait objects: the steps come from a config, so their types are only known at runtime. The error type implements `From` so that `?` can convert parse errors automatically.

```rust,check
use std::num::ParseFloatError;

#[derive(Debug, PartialEq)]
enum PrepError {
    BadNumber(String),
    UnknownStep(String),
}

impl From<ParseFloatError> for PrepError {
    fn from(e: ParseFloatError) -> Self {
        PrepError::BadNumber(e.to_string())
    }
}

trait Transform {
    fn name(&self) -> String;
    fn apply(&self, xs: &mut [f64]);
}

struct FillNan(f64);
struct Clip { lo: f64, hi: f64 }
struct MinMax;

impl Transform for FillNan {
    fn name(&self) -> String { format!("fill NaN with {}", self.0) }
    fn apply(&self, xs: &mut [f64]) {
        for x in xs.iter_mut().filter(|x| x.is_nan()) { *x = self.0; }
    }
}
impl Transform for Clip {
    fn name(&self) -> String { format!("clip to {}..{}", self.lo, self.hi) }
    fn apply(&self, xs: &mut [f64]) {
        for x in xs.iter_mut() { *x = x.clamp(self.lo, self.hi); }
    }
}
impl Transform for MinMax {
    fn name(&self) -> String { "min-max scale".to_string() }
    fn apply(&self, xs: &mut [f64]) {
        let lo = xs.iter().cloned().fold(f64::INFINITY, f64::min);
        let hi = xs.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
        for x in xs.iter_mut() { *x = (*x - lo) / (hi - lo); }
    }
}

/// Builds one step from config text such as "fill=0" or "clip=0..10".
fn build(spec: &str) -> Result<Box<dyn Transform>, PrepError> {
    let (kind, arg) = spec.split_once('=').unwrap_or((spec, ""));
    Ok(match kind {
        "fill" => Box::new(FillNan(arg.parse()?)), // ? turns ParseFloatError into PrepError
        "clip" => {
            let (lo, hi) = arg.split_once("..").ok_or(PrepError::UnknownStep(spec.into()))?;
            Box::new(Clip { lo: lo.parse()?, hi: hi.parse()? })
        }
        "minmax" => Box::new(MinMax),
        _ => return Err(PrepError::UnknownStep(spec.to_string())),
    })
}

fn main() {
    let steps: Vec<Box<dyn Transform>> = ["fill=0", "clip=0..10", "minmax"]
        .iter().map(|s| build(s)).collect::<Result<_, _>>().unwrap();
    let mut feature = vec![4.0, f64::NAN, 12.0, 2.0];
    for step in &steps {
        step.apply(&mut feature);
        println!("{:<16} -> {:?}", step.name(), feature);
    }
    assert_eq!(feature, vec![0.4, 0.0, 1.0, 0.2]);
    assert_eq!(build("scale=2").err(), Some(PrepError::UnknownStep("scale=2".into())));
    assert!(matches!(build("fill=abc").err(), Some(PrepError::BadNumber(_))));
}
```

`build` returns `Box<dyn Transform>` because each branch makes a different type, and the caller only learns which at runtime. The loop in `main` does not know or care what each step is: dynamic dispatch picks the right `apply`. In `build`, every `parse()?` relies on `impl From<ParseFloatError> for PrepError`, so error conversion costs one line per error type instead of a `map_err` at every call. Collecting an iterator of `Result`s into `Result<Vec<_>, _>` stops at the first bad step.

### Common mistakes

**Putting `dyn Trait` straight into a Vec** fails with E0277 "the size for values of type `dyn Shape` cannot be known at compilation time". Different shapes have different sizes, so store a pointer: `Vec<Box<dyn Shape>>`.

```rust,check-fail
trait Shape { fn area(&self) -> f64; }

fn main() {
    let shapes: Vec<dyn Shape> = Vec::new(); // error[E0277]
    println!("{}", shapes.len());
}
```

**Leaving out `dyn`.** Old code and blog posts write `Box<Shape>`. In the 2021 edition that is error E0782 ("expected a type, found a trait"); write `Box<dyn Shape>`.

**A trait that cannot be a trait object.** A trait with `fn fresh(&self) -> Self;` used as `Box<dyn Model>` gives E0038 "the trait `Model` is not dyn compatible": through a `dyn Model` the compiler cannot know what `Self` is, so it cannot know the size of the return value. Return `Box<dyn Model>` from that method instead, or add `where Self: Sized` to it so it is left out of the trait object.

### Go deeper

- The Rust Book, [Using Trait Objects to Abstract over Shared Behavior](https://doc.rust-lang.org/book/ch18-02-trait-objects.html) (static vs dynamic dispatch)
- Rust by Example, [Returning Traits with dyn](https://doc.rust-lang.org/rust-by-example/trait/dyn.html)
- Standard library, [the From trait](https://doc.rust-lang.org/std/convert/trait.From.html) (the blanket Into impl and `?`)
- The Rust Book, [Advanced Traits](https://doc.rust-lang.org/book/ch20-02-advanced-traits.html) (associated types)
@python
> 🐍 A `Vec<Box<dyn Shape>>` behaves like a Python list of different objects that all have an `area()` method (duck typing), except the compiler checks that every item really has it.
@quiz
? You need a Vec holding Circles and Squares. Which type?
+ Vec<Box<dyn Shape>>
- Vec<Shape>
- Vec<impl Shape>
= Trait objects behind a pointer allow mixed types.

? Implementing From<A> for B gives you what for free?
+ a.into() producing a B
- Nothing
- Display
= Into is implemented automatically from From.

? Dynamic dispatch means...
+ The method to call is looked up at runtime through a vtable
- The method is copied for each type at compile time
= Static dispatch is the compile-time version.
@cards
Q: Static vs dynamic dispatch?
A: Static: generics, resolved at compile time. Dynamic: dyn Trait, resolved at runtime via a vtable.
Q: Implement which trait to get .into() for free?
A: From
Q: Iterator's associated type?
A: `type Item;`

### EXERCISE trait-objects | Shapes and conversions | tests | 12
@prompt
Given the `Shape` trait, implement it for `Square(f64)` and `Circle(f64)` (use `std::f64::consts::PI`), and write `total_area(shapes: &[Box<dyn Shape>]) -> f64`. Then implement `From<(f64, f64)> for Point` so `let p: Point = (1.0, 2.0).into();` works.
@starter
```rust
use std::f64::consts::PI;

trait Shape {
    fn area(&self) -> f64;
}

struct Square(f64);
struct Circle(f64);

fn total_area(shapes: &[Box<dyn Shape>]) -> f64 {
    0.0
}

#[derive(Debug, PartialEq)]
struct Point {
    x: f64,
    y: f64,
}
```
@solution
```rust
use std::f64::consts::PI;

trait Shape {
    fn area(&self) -> f64;
}

struct Square(f64);
struct Circle(f64);

impl Shape for Square {
    fn area(&self) -> f64 {
        self.0 * self.0
    }
}

impl Shape for Circle {
    fn area(&self) -> f64 {
        PI * self.0 * self.0
    }
}

fn total_area(shapes: &[Box<dyn Shape>]) -> f64 {
    let mut total = 0.0;
    for s in shapes {
        total += s.area();
    }
    total
}

#[derive(Debug, PartialEq)]
struct Point {
    x: f64,
    y: f64,
}

impl From<(f64, f64)> for Point {
    fn from(t: (f64, f64)) -> Self {
        Point { x: t.0, y: t.1 }
    }
}
```
@tests
squares :: { let v: Vec<Box<dyn Shape>> = vec![Box::new(Square(2.0)), Box::new(Square(3.0))]; assert_eq!(total_area(&v), 13.0); }
mixed :: { let v: Vec<Box<dyn Shape>> = vec![Box::new(Square(1.0)), Box::new(Circle(1.0))]; assert!((total_area(&v) - (1.0 + std::f64::consts::PI)).abs() < 1e-9); }
into point :: { let p: Point = (1.0, 2.0).into(); assert_eq!(p, Point { x: 1.0, y: 2.0 }); }
@rules
has impl\s+Shape\s+for\s+Square :: Implement Shape for Square.
has impl\s+Shape\s+for\s+Circle :: Implement Shape for Circle.
has impl\s+From\s*<\s*\(\s*f64\s*,\s*f64\s*\)\s*>\s+for\s+Point :: Implement From<(f64, f64)> for Point so .into() works.
@hints
- impl From<(f64, f64)> for Point { fn from(t: (f64, f64)) -> Self { ... } }

# MODULE m12 | Lifetimes | How the compiler knows a reference never outlives the data it points to.
@icon ⏳
@skills
- Read and write lifetime annotations in function signatures and structs.
- Explain the elision rules and 'static, a frequent senior-interview question.
- Design APIs that return borrowed data (zero-copy parsing) instead of cloning.
@practice
- brownBook
- book

## LESSON m12-l1 | Lifetime annotations
@videos fcc:Lifetimes, fcc:Lifetime Elision, v:lgrLifetimes, v:crustLifetimes
@goals
- Explain what a lifetime is.
- Annotate a function that returns a reference.
- Hold references inside a struct.
- Know the elision rules and 'static.
@body
## The problem

```rust
fn longest(a: &str, b: &str) -> &str {    // error[E0106]: missing lifetime specifier
    if a.len() > b.len() { a } else { b }
}
```

The returned reference points into either `a` or `b`, and which one depends on the data. The compiler checks each function on its own, looking only at signatures when it checks the callers, so it needs to know: how long is the result valid for? Is it tied to `a`, to `b`, or to both? The signature must say.

Why does Rust care so much? Because a reference that outlives its data is a **dangling pointer**: it points at memory that has been freed and maybe reused for something else. In C and C++ that is one of the most common sources of crashes and security holes. Rust rules it out completely, at compile time, and lifetimes are the notation that makes it possible.

## Lifetime parameters

```rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}
```

`'a` (say "tick a") is a **lifetime parameter**: a name for "some region of the program during which a reference is valid". It is declared in the angle brackets like a generic type, because it is one: `longest` works for whatever regions the caller's strings happen to have. This signature promises: "the result lives at least as long as the shorter-lived of `a` and `b`". Annotations do not change how long anything lives. They describe relationships, so the compiler can check every caller:

```rust
let outer = String::from("long string");
let result;
{
    let inner = String::from("xyz");
    result = longest(outer.as_str(), inner.as_str());
}                                   // inner dropped here
println!("{result}");               // error: inner does not live long enough
```

Notice the compiler does not need to know which string `longest` actually returned. The signature says the result may borrow from `inner`, so it must not be used after `inner` is gone. That is the whole trick: the check works from signatures alone, which is why it is fast and why it scales to millions of lines.

## Elision: when you do not need to write them

Most functions need no annotations because of three **elision rules**, which the compiler applies to fill them in for you:

1. Each reference parameter gets its own lifetime.
2. If there is exactly one input lifetime, the output gets it: `fn first(s: &str) -> &str` is fine.
3. In a method with `&self`, the output gets `self`'s lifetime.

You only write lifetimes when these rules cannot decide, like `longest` with two inputs. Rule 3 is a sensible default for methods (a getter usually returns part of `self`), but if the result actually borrows from another argument, you write it out.

## References in structs

```rust
struct Excerpt<'a> {
    text: &'a str,
}
```

An `Excerpt` cannot outlive the text it borrows, and the `'a` on the struct is how it says so. Methods then go in `impl<'a> Excerpt<'a> { ... }`. Holding borrowed slices instead of owned Strings is how fast parsers avoid copying data: a JSON or CSV parser can hand you thousands of fields that are all just views into the one input buffer, with no allocation per field. If you know NumPy, this is the same idea as a **view**, which shares memory with its base array instead of copying it, except that Rust proves at compile time that the view never outlives the base.

## 'static

`&'static str` lives for the whole program. String literals are `'static` because they are stored in the binary. Do not add `'static` to silence an error; usually the fix is to return an owned `String` instead. You will also meet `T: 'static` as a *bound*, for example on `std::thread::spawn`: it means "T holds no short-lived borrows", so an owned `String` or `Vec` qualifies even though it is not a literal.

### In real code

Log lines in the "logfmt" style (`level=warn msg="disk almost full" host=db-1`) are everywhere in services and data platforms. This parser returns a `Record` whose keys and values are all slices of the original line: nothing is copied, however many fields there are.

```rust,check
/// One parsed log line. Every &str points into the caller's line.
#[derive(Debug)]
struct Record<'a> {
    fields: Vec<(&'a str, &'a str)>,
}

impl<'a> Record<'a> {
    /// The result borrows from the original line ('a), not from the Record,
    /// so it stays valid even after the Record is gone.
    fn get(&self, key: &str) -> Option<&'a str> {
        self.fields.iter().find(|(k, _)| *k == key).map(|(_, v)| *v)
    }
}

fn parse<'a>(line: &'a str) -> Result<Record<'a>, String> {
    let mut fields = Vec::new();
    let mut rest = line.trim_start();
    while !rest.is_empty() {
        let eq = rest.find('=').ok_or(format!("no '=' in {rest:?}"))?;
        let key = &rest[..eq];
        let after = &rest[eq + 1..];
        let (value, tail) = if let Some(quoted) = after.strip_prefix('"') {
            let end = quoted.find('"').ok_or("unclosed quote")?;
            (&quoted[..end], &quoted[end + 1..])
        } else {
            let end = after.find(' ').unwrap_or(after.len());
            (&after[..end], &after[end..])
        };
        fields.push((key, value));
        rest = tail.trim_start();
    }
    Ok(Record { fields })
}

fn main() {
    let line = String::from(r#"level=warn msg="disk almost full" host=db-1 used=91"#);

    let host;
    {
        let rec = parse(&line).unwrap();
        assert_eq!(rec.fields.len(), 4);
        assert_eq!(rec.get("msg"), Some("disk almost full"));
        assert_eq!(rec.get("missing"), None);
        host = rec.get("host").unwrap();
    } // rec is dropped here, but host borrows from line, which is still alive
    assert_eq!(host, "db-1");

    assert_eq!(parse("level warn").unwrap_err(), "no '=' in \"level warn\"");
    assert_eq!(parse(r#"msg="oops"#).unwrap_err(), "unclosed quote");
    println!("alert from {host}");
}
```

`parse<'a>` says the `Record` it returns borrows from `line`, so the compiler will refuse to let the record outlive the string. The interesting part is `get`: its result is `&'a str`, tied to the line, not `&str` tied to `&self`. Under elision rule 3 it would have been tied to the `Record`, and `host` could not survive the inner block. The `?` on `ok_or("unclosed quote")` quietly converts a `&str` error into a `String` through `From`, a trick from the previous module.

### Common mistakes

**Returning a reference to a local variable.** The local is dropped when the function returns, so the reference would dangle. Adding a lifetime does not help: the error becomes E0515 "cannot return reference to local variable `s`". Return the owned `String` instead.

```rust,check-fail
fn make_label<'a>(id: u32) -> &'a str {
    let s = format!("item-{id}");
    &s // error[E0515]
}

fn main() {
    println!("{}", make_label(7));
}
```

**A reference field without a lifetime.** `struct Excerpt { text: &str }` fails with E0106 "missing lifetime specifier". Either add the parameter, `struct Excerpt<'a> { text: &'a str }`, or store an owned `String` if the struct should be independent of its input. Owned is the easier default; borrow when profiling says copying matters.

**Dropping the data while something still borrows it.** Parsing a `String` that lives in an inner block and using the result outside gives E0597 "`line` does not live long enough". Move the owner (`line`) out to the outer scope so it lives as long as the borrow, or make the result owned with `.to_string()`.

### Go deeper

- The Rust Book, [Validating References with Lifetimes](https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html) (longest, structs, elision, 'static)
- The Rust Reference, [Lifetime elision](https://doc.rust-lang.org/reference/lifetime-elision.html) (the exact rules)
- Rust by Example, [Static](https://doc.rust-lang.org/rust-by-example/scope/lifetime/static_lifetime.html) (`&'static` vs the `T: 'static` bound)
@python
> 🐍 Python never needs this, because the garbage collector keeps any object alive while something refers to it. Rust has no GC, so it proves at compile time that no reference outlives its data. That proof is what lifetimes write down.
@quiz
? Do lifetime annotations change how long values live?
- Yes, they extend them
+ No, they describe relationships the compiler checks
= They are descriptions, not instructions.

? Which needs an explicit lifetime?
- fn first(s: &str) -> &str
+ fn pick(a: &str, b: &str) -> &str
- fn len(s: &str) -> usize
= With two input references, elision cannot decide which one the output borrows from.

? Why are string literals &'static str?
+ They are stored in the program binary, so they live for the whole run
- They are copied each time
- They are on the heap
= 'static means valid for the entire program.
@cards
Q: What does `<'a>` on a function declare?
A: A lifetime parameter: a name for a region the references must be valid for.
Q: The 3 elision rules in short?
A: Each input ref gets its own lifetime; one input → output gets it; &self → output gets self's.
Q: Error code for a missing lifetime specifier?
A: E0106

### EXERCISE lifetimes | Longest and an excerpt | tests | 12
@prompt
- Fix and write `longest<'a>(a: &'a str, b: &'a str) -> &'a str` (on a tie, return `a`).
- Define `struct Excerpt<'a> { text: &'a str }` with a method `first_sentence(&self) -> &str` returning the text up to and including the first `.`, or the whole text.
- Write `longest_word(text: &str) -> &str` (no annotation needed: why?). On a tie, the first one.
@starter
```rust
fn longest(a: &str, b: &str) -> &str {
    a
}

struct Excerpt {
    text: &str,
}

fn longest_word(text: &str) -> &str {
    text
}
```
@solution
```rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if b.len() > a.len() { b } else { a }
}

struct Excerpt<'a> {
    text: &'a str,
}

impl<'a> Excerpt<'a> {
    fn first_sentence(&self) -> &str {
        match self.text.find('.') {
            Some(i) => &self.text[..=i],
            None => self.text,
        }
    }
}

fn longest_word(text: &str) -> &str {
    let mut best = "";
    for w in text.split_whitespace() {
        if w.len() > best.len() {
            best = w;
        }
    }
    best
}
```
@tests
longest :: assert_eq!(longest("hello", "hi"), "hello");
longest second :: assert_eq!(longest("a", "abc"), "abc");
tie returns first :: assert_eq!(longest("ab", "cd"), "ab");
first sentence :: { let s = String::from("Rust is fast. It is safe."); let e = Excerpt { text: &s }; assert_eq!(e.first_sentence(), "Rust is fast."); }
no full stop :: assert_eq!(Excerpt { text: "no stop" }.first_sentence(), "no stop");
longest word :: assert_eq!(longest_word("the borrow checker helps"), "checker");
@rules
has fn\s+longest\s*<\s*'a :: longest needs a lifetime parameter: fn longest<'a>.
has impl\s*<\s*'a\s*> :: Methods on Excerpt need impl<'a> Excerpt<'a>.
not 'static :: Use a lifetime parameter, not 'static.
@hints
- impl<'a> Excerpt<'a> { ... }
- &self.text[..=i] includes the full stop.
- longest_word has one input reference, so elision rule 2 applies.
