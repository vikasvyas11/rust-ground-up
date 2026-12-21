# MODULE m13 | Closures and iterators | Functions as values, and lazy data pipelines: the part of Rust that feels most like pandas.
@icon 🌊
@skills
- Write iterator pipelines (map, filter, fold, zip, group with HashMap) instead of index loops.
- Explain Fn, FnMut and FnOnce and the move keyword (needed for threads and async).
- Know that iterator chains compile to the same machine code as hand-written loops (zero-cost abstraction).
@practice
- rbe
- exercism

## LESSON m13-l1 | Closures
@videos fcc:Closures
@goals
- Write closures and pass them to functions.
- Explain how closures capture their environment.
- Return a closure from a function.
@body
## A function without a name

```rust
let add_one = |x: i32| x + 1;
let square = |x| x * x;              // types usually inferred
println!("{}", add_one(square(3)));  // 10
```

`|args| body` is a **closure**: a small function you can write inline, store in a variable and pass around like any other value. The bars hold the parameters (where Python's `lambda` puts them before a colon), and the body is one expression or a whole `{ ... }` block. Types are usually inferred from the first call, so after `square(3)` the compiler has decided that `square` takes and returns an `i32`; calling it with `2.5` later would be a type error.

The real difference from a normal `fn` is that a closure can use variables from the place where it was created. We say it **captures its environment**:

```rust
let threshold = 37.5;
let is_fever = |t: f64| t > threshold;   // captures threshold
let readings = vec![36.6, 38.1, 37.0];
let fevers: Vec<f64> = readings.into_iter().filter(|&t| is_fever(t)).collect();
```

A plain `fn is_fever(t: f64)` could not see `threshold`; you would have to pass it in on every call. That is why closures are everywhere in Rust: sort keys (`v.sort_by_key(|p| p.age)`), iterator steps (`map`, `filter`), callbacks, retry policies and thread bodies.

## Three ways to capture: Fn, FnMut, FnOnce

How a closure captures a variable depends on what its body does with it. The compiler picks the least powerful option that works, and the result decides which of three traits the closure implements:

| Trait | Captures by | Can be called |
|---|---|---|
| `Fn` | shared reference `&` | many times |
| `FnMut` | mutable reference `&mut` | many times, changing captured state |
| `FnOnce` | value (moves in) | once |

```rust
let mut count = 0;
let mut tick = || count += 1;   // FnMut
tick(); tick();
```

Notice that `tick` itself must be declared `mut`: calling it changes something it holds. While `tick` is alive it has the mutable borrow of `count`, so you can only read `count` again after the last call. The three traits nest: every `Fn` closure can also be used where an `FnMut` or `FnOnce` is wanted, but not the other way round. Since the 2021 edition a closure captures only the fields it actually uses (`|| p.age` borrows `p.age`, not the whole `p`), which avoids many surprising borrow errors.

`move` forces a closure to take ownership of what it uses, even if the body only reads it. You need it when the closure outlives the current function, for example when it runs on another thread or is returned to the caller. Copy values such as numbers are copied in; a `String` or `Vec` moves in and can no longer be used outside. Note that `move` changes how values are captured, not which trait is implemented: a `move` closure that only reads is still `Fn`.

## Taking and returning closures

```rust
fn apply_twice<F: Fn(i32) -> i32>(f: F, x: i32) -> i32 { f(f(x)) }

fn make_multiplier(k: i32) -> impl Fn(i32) -> i32 {
    move |x| x * k
}

let triple = make_multiplier(3);
apply_twice(triple, 2); // 18
```

Every closure has its own unique type that you cannot write down, so functions talk about closures through the traits. In argument position, `f: F` with `F: Fn(i32) -> i32` (or the shorter `f: impl Fn(i32) -> i32`) means "any closure with this shape"; the compiler makes a specialised copy for each closure you pass, so the call is as fast as calling a normal function. In return position, `impl Fn(i32) -> i32` means "some closure of this shape, chosen by me". Ask for the weakest trait you can: take `FnMut` if you will call it many times and do not mind it changing its state, `FnOnce` if you call it only once.

When you need to store *different* closures together, say a list of feature transforms, their types differ, so you put each one behind a pointer: `Vec<Box<dyn Fn(f64) -> f64>>`. That costs one heap allocation and an indirect call, which is negligible next to real work.

### In real code

A typical preprocessing step in an ML pipeline: fit statistics on training data once, then apply the same transforms to new rows later. Each transform is a closure that carries its own fitted numbers.

```rust,check
// Fit simple transforms on training data, then apply them to new rows.
struct Stats {
    min: f64,
    max: f64,
    mean: f64,
}

fn fit(col: &[f64]) -> Stats {
    let min = col.iter().copied().fold(f64::INFINITY, f64::min);
    let max = col.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let mean = col.iter().sum::<f64>() / col.len() as f64;
    Stats { min, max, mean }
}

// Each transform is a closure that has captured its own fitted numbers.
fn min_max(s: &Stats) -> Box<dyn Fn(f64) -> f64> {
    let (lo, span) = (s.min, s.max - s.min);
    Box::new(move |x| (x - lo) / span)
}

fn centre(s: &Stats) -> Box<dyn Fn(f64) -> f64> {
    let mean = s.mean;
    Box::new(move |x| x - mean)
}

fn apply_all(rows: &[f64], steps: &[(&str, Box<dyn Fn(f64) -> f64>)]) {
    for (name, f) in steps {
        let out: Vec<String> = rows.iter().map(|&x| format!("{:.2}", f(x))).collect();
        println!("{name:>8}: {}", out.join(", "));
    }
}

fn main() {
    let train_age = [23.0, 35.0, 47.0, 59.0, 71.0];
    let stats = fit(&train_age);

    let steps: Vec<(&str, Box<dyn Fn(f64) -> f64>)> = vec![
        ("min-max", min_max(&stats)),
        ("centred", centre(&stats)),
        ("decade", Box::new(|x| (x / 10.0).floor())),
    ];

    // New patients arrive after training: same transforms, no refitting.
    let new_ages = [30.0, 64.0, 80.0];
    apply_all(&new_ages, &steps);

    // FnMut: a closure that keeps a running count of out-of-range values.
    let mut out_of_range = 0;
    let mut check = |x: f64| {
        if x < stats.min || x > stats.max {
            out_of_range += 1;
        }
    };
    new_ages.iter().for_each(|&x| check(x));
    println!("{out_of_range} of {} new values fall outside the training range", new_ages.len());
}
```

`min_max` and `centre` return boxed `move` closures, so each one owns copies of the numbers it was fitted with and stays valid after `stats` is gone; that is the same idea as a fitted scikit-learn scaler. Because the three closures have different types, the list stores them as `Box<dyn Fn(f64) -> f64>`. The last part shows an `FnMut` closure that changes a captured counter, which is why both `out_of_range` and `check` are declared `mut`.

### Common mistakes

**Calling an `FnMut` closure that is not `mut`.** A closure that changes captured state mutates itself when called, so its variable must be `mut`:

```rust,check-fail
fn main() {
    let mut count = 0;
    let tick = || count += 1; // E0596: cannot borrow `tick` as mutable
    tick();
    println!("{count}");
}
```

Fix: `let mut tick = || count += 1;`.

**Returning a closure that borrows a local.** Writing `fn make_multiplier(k: i32) -> impl Fn(i32) -> i32 { |x| x * k }` fails with E0373 ("closure may outlive the current function, but it borrows `k`"): `k` dies when the function returns. Fix: add `move` so the closure owns its copy of `k`.

**Calling an `FnOnce` closure twice.** A closure that gives away something it captured, such as `move || name` returning a `String`, can only run once; a second call is E0382 ("use of moved value"). Return a clone (`move || name.clone()`) or restructure so it is only called once.

### Go deeper

- [The Rust Programming Language, 13.1 Closures](https://doc.rust-lang.org/book/ch13-01-closures.html): capturing, type inference and the three Fn traits.
- [The Rust Programming Language, 16.1 Using move closures with threads](https://doc.rust-lang.org/book/ch16-01-threads.html): why threads need `move`.
- [std::ops::FnMut](https://doc.rust-lang.org/std/ops/trait.FnMut.html): how `Fn`, `FnMut` and `FnOnce` relate, and which bound to ask for.
@python
> 🐍 Closures are Python lambdas that can contain whole blocks, and `make_multiplier` is the same closure pattern as in Python. The capture traits are new: Python closures always capture by reference.
@quiz
? Which trait does a closure implement if it changes a captured variable?
- Fn
+ FnMut
- FnOnce
= It needs a mutable borrow of the captured value.

? Why might you write `move |x| ...`?
+ To make the closure own the values it captures, so it can outlive the current scope
- To make it faster
- To move it to the heap
= Needed for threads and for returning closures that capture locals.

? What does `fn f() -> impl Fn(i32) -> i32` return?
+ Some closure (or function) that takes an i32 and returns an i32
- A trait
- A String
= impl Trait in return position hides the closure's unnamed concrete type.
@cards
Q: Closure syntax that adds 1?
A: `|x| x + 1`
Q: Fn vs FnMut vs FnOnce?
A: Captures by &, by &mut, or by value (callable once).
Q: Keyword to make a closure take ownership of captures?
A: move

### EXERCISE closures | Closure toolkit | tests | 10
@prompt
Write:

- `apply<F: Fn(f64) -> f64>(values: &[f64], f: F) -> Vec<f64>` returning f applied to each value.
- `make_scaler(min: f64, max: f64) -> impl Fn(f64) -> f64` returning a closure that min-max scales: (x - min) / (max - min).
- `counter() -> impl FnMut() -> u32` returning a closure that gives 1, 2, 3, ... on each call.
@starter
```rust
fn apply<F: Fn(f64) -> f64>(values: &[f64], f: F) -> Vec<f64> {
    Vec::new()
}

fn make_scaler(min: f64, max: f64) -> impl Fn(f64) -> f64 {
    move |x| x
}

fn counter() -> impl FnMut() -> u32 {
    || 0
}
```
@solution
```rust
fn apply<F: Fn(f64) -> f64>(values: &[f64], f: F) -> Vec<f64> {
    let mut out = Vec::new();
    for &v in values {
        out.push(f(v));
    }
    out
}

fn make_scaler(min: f64, max: f64) -> impl Fn(f64) -> f64 {
    move |x| (x - min) / (max - min)
}

fn counter() -> impl FnMut() -> u32 {
    let mut n = 0;
    move || {
        n += 1;
        n
    }
}
```
@tests
apply :: assert_eq!(apply(&[1.0, 2.0], |x| x * 10.0), vec![10.0, 20.0]);
scaler :: { let s = make_scaler(10.0, 20.0); assert_eq!((s(10.0), s(15.0), s(20.0)), (0.0, 0.5, 1.0)); }
counter :: { let mut c = counter(); c(); c(); assert_eq!(c(), 3); }
independent counters :: { let mut a = counter(); let mut b = counter(); a(); a(); assert_eq!(b(), 1); }
@rules
has \bmove\b :: Returned closures that capture values need move.
has impl\s+FnMut :: counter returns impl FnMut, because it changes captured state.
@hints
- For counter, keep `let mut n = 0;` outside and `move` it into the closure.

## LESSON m13-l2 | Iterators: data pipelines
@videos fcc:Iterators, v:crustIterators
@goals
- Use iter, iter_mut and into_iter.
- Chain adapters: map, filter, enumerate, zip, take, skip.
- Finish with consumers: collect, sum, count, fold, min_by, any, all.
@body
## Lazy pipelines

```rust
let heights_cm = vec![162.0, 175.5, 181.0, 158.2, 190.3];
let tall_m: Vec<f64> = heights_cm
    .iter()                       // borrow each item: &f64
    .filter(|&&h| h > 170.0)      // keep some
    .map(|h| h / 100.0)           // transform
    .collect();                   // run the pipeline and gather a Vec
// [1.755, 1.81, 1.903]
```

An **iterator** is anything that can hand you the next item, one at a time, until it runs out. Under the hood every iterator has a single method, `next()`, which returns `Some(item)` or `None` at the end. Everything else is built on top of that.

Adapters like `map` and `filter` are **lazy**: calling them only wraps the iterator in another iterator and returns immediately. Nothing happens until a **consumer** (`collect`, `sum`, `count`, `max`, a `for` loop) starts asking for items; then each item flows through the whole chain before the next one is pulled. The compiler fuses the chain into one tight loop with no temporary arrays in between, so it runs as fast as a hand-written `for` loop, and often faster, because there are no bounds checks on indexes. If you build a chain and forget the consumer, the compiler warns you that "iterators are lazy and do nothing unless consumed".

## Three ways to start

- `v.iter()` yields `&T`: borrow each item, `v` is still usable afterwards.
- `v.iter_mut()` yields `&mut T`: change items in place, e.g. `for x in v.iter_mut() { *x += 1.0; }`.
- `v.into_iter()` yields `T`: take ownership of the items; `v` is used up.

A `for` loop calls these for you: `for x in &v` is `v.iter()`, `for x in &mut v` is `v.iter_mut()`, and `for x in v` is `v.into_iter()`. Ranges (`0..n`), `s.chars()`, `s.lines()`, `s.split(',')` and a `HashMap`'s `.keys()` and `.values()` are iterators too, so the same toolkit works on all of them.

## The toolkit

```rust
let v = vec![3, 1, 4, 1, 5, 9, 2, 6];
v.iter().sum::<i32>();                        // 31
v.iter().filter(|&&x| x % 2 == 0).count();    // 3
v.iter().max();                               // Some(&9)
v.iter().position(|&x| x == 5);               // Some(4)
v.iter().any(|&x| x > 8);                     // true
v.iter().all(|&x| x > 0);                     // true
v.iter().enumerate();                         // (0, &3), (1, &1), ...
v.iter().zip(v.iter().skip(1));               // neighbouring pairs
v.iter().fold(0, |acc, x| acc + x * x);       // sum of squares
v.windows(3);                                 // sliding windows (on slices)
v.chunks(2);                                  // fixed-size batches
```

A few more that earn their place in data code: `filter_map` (transform and drop failures in one step, perfect for parsing), `flat_map` (each item becomes several), `take_while` and `skip_while`, `step_by(n)` (every nth item), `rev()`, `copied()` (turn `&i32` into `i32`), and `max_by(|a, b| a.total_cmp(b))` for floats, which have no plain `max` because `NaN` breaks ordering. `min`, `max` and `position` return an `Option`, because an empty input has no answer.

Collecting into other types:

```rust
let words = vec!["a", "b", "a"];
let set: std::collections::HashSet<_> = words.iter().collect();
let joined: String = words.iter().map(|w| w.to_uppercase()).collect::<Vec<_>>().join("-");
let parsed: Result<Vec<i32>, _> = ["1", "2", "x"].iter().map(|s| s.parse::<i32>()).collect(); // Err: stops at "x"
```

`collect` can build almost any collection: a `Vec`, `HashSet`, `HashMap` (from `(key, value)` pairs), `String` or `BTreeMap`. It needs to know which one you want, from a type on the variable or the "turbofish" `collect::<Vec<_>>()`. That last line is a favourite: collecting an iterator of `Result`s into a `Result<Vec<_>>` gives the first error, or all the values. The same works with `Option`.

> 💡 The `|&&x|` patterns appear because `iter()` gives `&i32` and `filter` passes a reference to that. If the ampersands confuse you, write `|x| **x > 2` or use `.copied()` first: `v.iter().copied().filter(|x| x % 2 == 0)`.

You can make your own types iterable too: implement the `Iterator` trait (one `type Item` and one `fn next(&mut self) -> Option<Self::Item>`) and every adapter above works on it for free.

### In real code

Cleaning and summarising a raw sensor export: skip the header, drop broken rows, group by station and look at hour-on-hour changes. This is the kind of job you would do in pandas with `dropna`, `groupby` and `diff`.

```rust,check
use std::collections::BTreeMap;

// Raw sensor export: station, hour, PM2.5 in µg/m³. Some rows are broken.
const RAW: &str = "\
station,hour,pm25
LDN-01,0,12.5
LDN-01,1,14.0
MAN-02,0,30.1
LDN-01,2,n/a
MAN-02,1,28.4
BHM-03,0,9.8
MAN-02,2,41.7
BHM-03,1,
BHM-03,2,11.2";

fn parse(line: &str) -> Option<(&str, u32, f64)> {
    let mut parts = line.split(',');
    let station = parts.next()?;
    let hour = parts.next()?.parse().ok()?;
    let pm25 = parts.next()?.parse().ok()?;
    Some((station, hour, pm25))
}

fn main() {
    let lines: Vec<&str> = RAW.lines().skip(1).collect(); // skip the header
    let rows: Vec<(&str, u32, f64)> = lines.iter().filter_map(|l| parse(l)).collect();
    println!("kept {} of {} rows", rows.len(), lines.len());

    // Group by station: (sum, count, max), in one pass with fold.
    let by_station = rows.iter().fold(BTreeMap::new(), |mut acc, &(st, _, v)| {
        let e = acc.entry(st).or_insert((0.0, 0, f64::MIN));
        e.0 += v;
        e.1 += 1;
        e.2 = e.2.max(v);
        acc
    });

    let mut summary: Vec<(&str, f64, f64)> = by_station
        .into_iter()
        .map(|(st, (sum, n, max))| (st, sum / n as f64, max))
        .collect();
    summary.sort_by(|a, b| b.1.total_cmp(&a.1)); // worst air first

    for (st, mean, max) in &summary {
        println!("{st}: mean {mean:.1}, max {max:.1}");
    }

    // Hour-on-hour change for one station, using windows over its values.
    let man: Vec<f64> = rows.iter().filter(|r| r.0 == "MAN-02").map(|r| r.2).collect();
    let jumps: Vec<String> = man.windows(2).map(|w| format!("{:+.1}", w[1] - w[0])).collect();
    println!("MAN-02 changes: {}", jumps.join(" "));
    let alert = rows.iter().any(|&(_, _, v)| v > 35.0);
    println!("any reading above 35? {alert}");
}
```

`parse` uses `?` on `Option` so any missing or non-numeric field makes it return `None`, and `filter_map` quietly drops those rows (a real tool would also count or log them). `fold` builds the per-station `(sum, count, max)` in one pass, and the `BTreeMap` keeps keys sorted so the output is stable. `sort_by` with `total_cmp` sorts floats safely, and `windows(2)` gives each pair of neighbours, the Rust spelling of `diff()`.

### Common mistakes

**`collect` without a target type.** `collect` can build many collections, so it must be told which:

```rust,check-fail
fn main() {
    let v = vec![1, 2, 3];
    let doubled = v.iter().map(|x| x * 2).collect(); // E0283: type annotations needed
    println!("{:?}", doubled);
}
```

Fix: `let doubled: Vec<i32> = ...` or `.collect::<Vec<_>>()`.

**Comparing a reference with a number.** `v.iter().filter(|x| x > 2)` fails with E0308 (mismatched types), because `x` is a `&&i32` there. Write `|&&x| x > 2`, `|x| **x > 2`, or add `.copied()` before `filter`.

**Using a collection after `into_iter`.** `for r in rows { ... }` moves `rows` into the loop; touching `rows.len()` afterwards is E0382 ("borrow of moved value"). Loop over `&rows` if you still need it.

### Go deeper

- [The Rust Programming Language, 13.2 Processing a series of items with iterators](https://doc.rust-lang.org/book/ch13-02-iterators.html): the `Iterator` trait, consuming and producing adapters.
- [The Rust Programming Language, 13.4 Performance in loops vs. iterators](https://doc.rust-lang.org/book/ch13-04-performance.html): why iterator chains are a zero-cost abstraction.
- [std::iter::Iterator](https://doc.rust-lang.org/std/iter/trait.Iterator.html): the full list of adapters and consumers, each with an example.
@python
> 🐍 Iterator chains are generator expressions and itertools, or a pandas method chain, compiled to a single loop. `.collect()` is like `list(...)`, and `.sum()` is `sum(...)`.
@quiz
? When does `v.iter().map(f)` call f?
- Immediately, for every item
+ Only when a consumer like collect or sum pulls items
= Iterator adapters are lazy.

? Which yields owned values and consumes the Vec?
- iter()
- iter_mut()
+ into_iter()
= into_iter takes ownership.

? `["1","x"].iter().map(|s| s.parse::<i32>()).collect::<Result<Vec<_>, _>>()` gives?
+ An Err, from parsing "x"
- Ok(vec![1])
- A panic
= Collecting Results stops at the first error.
@cards
Q: iter vs iter_mut vs into_iter?
A: &T, &mut T, T (consuming).
Q: Name 4 consumers
A: collect, sum, count, fold (also min, max, any, all, for loops).
Q: Neighbouring pairs from a slice?
A: `v.windows(2)` or `v.iter().zip(v.iter().skip(1))`
Q: Are iterator chains slower than loops?
A: No: they compile to equivalent loops (zero-cost abstraction).

### EXERCISE pipeline | A patient data pipeline | tests | 15
@prompt
Each record is `(ward: &str, age: u32, length_of_stay_days: f64)`. Using iterator methods (no index loops), write:

- `mean_stay_over(records: &[(&str, u32, f64)], min_age: u32) -> Option<f64>`: mean stay for patients aged at least min_age.
- `wards_sorted(records: &[(&str, u32, f64)]) -> Vec<String>`: unique ward names, sorted.
- `max_stay_by_ward(records: &[(&str, u32, f64)]) -> std::collections::BTreeMap<String, f64>`.
- `moving_avg(values: &[f64], k: usize) -> Vec<f64>`: mean of each window of size k.
@starter
```rust
use std::collections::BTreeMap;

fn mean_stay_over(records: &[(&str, u32, f64)], min_age: u32) -> Option<f64> {
    None
}

fn wards_sorted(records: &[(&str, u32, f64)]) -> Vec<String> {
    Vec::new()
}

fn max_stay_by_ward(records: &[(&str, u32, f64)]) -> BTreeMap<String, f64> {
    BTreeMap::new()
}

fn moving_avg(values: &[f64], k: usize) -> Vec<f64> {
    Vec::new()
}
```
@solution
```rust
use std::collections::BTreeMap;

fn mean_stay_over(records: &[(&str, u32, f64)], min_age: u32) -> Option<f64> {
    let stays: Vec<f64> = records
        .iter()
        .filter(|(_, age, _)| *age >= min_age)
        .map(|(_, _, stay)| *stay)
        .collect();
    if stays.is_empty() {
        None
    } else {
        Some(stays.iter().sum::<f64>() / stays.len() as f64)
    }
}

fn wards_sorted(records: &[(&str, u32, f64)]) -> Vec<String> {
    let mut wards: Vec<String> = records.iter().map(|(w, _, _)| w.to_string()).collect();
    wards.sort();
    wards.dedup();
    wards
}

fn max_stay_by_ward(records: &[(&str, u32, f64)]) -> BTreeMap<String, f64> {
    records.iter().fold(BTreeMap::new(), |mut acc, (w, _, stay)| {
        let e = acc.entry(w.to_string()).or_insert(f64::NEG_INFINITY);
        if *stay > *e {
            *e = *stay;
        }
        acc
    })
}

fn moving_avg(values: &[f64], k: usize) -> Vec<f64> {
    values.windows(k).map(|w| w.iter().sum::<f64>() / k as f64).collect()
}
```
@tests
mean stay :: { let r = [("A", 70, 4.0), ("B", 40, 1.0), ("A", 80, 6.0)]; assert_eq!(mean_stay_over(&r, 65), Some(5.0)); }
no match :: assert_eq!(mean_stay_over(&[("A", 20, 3.0)], 65), None);
wards :: assert_eq!(wards_sorted(&[("C", 1, 1.0), ("A", 1, 1.0), ("C", 2, 2.0)]), vec![String::from("A"), String::from("C")]);
max by ward :: { let m = max_stay_by_ward(&[("A", 1, 2.0), ("A", 2, 9.0), ("B", 3, 1.5)]); assert_eq!(m["A"], 9.0); assert_eq!(m["B"], 1.5); }
moving average :: assert_eq!(moving_avg(&[1.0, 2.0, 3.0, 4.0], 2), vec![1.5, 2.5, 3.5]);
@rules
not \bfor\s+[\w(),\s]+\s+in\b|\bwhile\b|\bloop\b :: Use iterator methods (filter, map, fold, windows) instead of loops in this exercise.
has \.windows\( :: moving_avg should use .windows(k).
has \.filter\( :: mean_stay_over should use .filter().
@hints
- Destructure tuples in closure arguments: |(ward, age, stay)| ...
- windows(k) yields slices of length k.
- fold starts with an empty map and returns it at the end of each step.

# MODULE m14 | Smart pointers and fearless concurrency | Box, Rc and RefCell for flexible ownership; threads, channels and Arc<Mutex> for doing many things at once safely.
@icon ⚡
@skills
- Use Box, Rc, Arc, RefCell, Mutex and RwLock appropriately and explain the cost of each.
- Write multi-threaded code with spawn, join, channels (mpsc) and Arc<Mutex<T>>.
- Explain Send and Sync and how Rust prevents data races at compile time (high-value interview topic for backend and systems roles).
@practice
- book
- comprehensive

## LESSON m14-l1 | Box, Rc and RefCell
@videos v:lgrBox, v:crustSmart
@goals
- Put data on the heap with Box and know when that is required.
- Share ownership with Rc.
- Mutate through a shared reference with RefCell, and know the trade-off.
@body
## Box<T>: a value on the heap with one owner

```rust
let b = Box::new(5);       // the 5 lives on the heap
println!("{}", *b + 1);    // 6
```

A **smart pointer** is a value that owns some data somewhere else and acts like a reference to it. `Box<T>` is the simplest: it puts one value on the heap and keeps a pointer to it on the stack. Ownership works exactly as for any other value: one owner, and when the box goes out of scope the heap memory is freed. You can use a `Box<T>` almost as if it were the `T` (`*b` reads the value, and methods are found automatically), so there is very little ceremony.

You need `Box` for **recursive types**, whose size would otherwise be infinite:

```rust
enum Expr {
    Num(f64),
    Add(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
}

fn eval(e: &Expr) -> f64 {
    match e {
        Expr::Num(n) => *n,
        Expr::Add(a, b) => eval(a) + eval(b),
        Expr::Mul(a, b) => eval(a) * eval(b),
    }
}
```

Rust must know the size of every type at compile time. An `Expr` that held an `Expr` directly would contain itself forever. A `Box<Expr>` is always one pointer wide, whatever it points to, so the nesting stops. The same trick gives you trees: parsed formulas, JSON values, decision trees, abstract syntax trees.

Box is also used for trait objects (`Box<dyn Trait>`, module 11), where you store values of different types behind one interface, and occasionally to move a very large value off the stack.

## Rc<T>: several owners

Sometimes data really has several owners, like a node in a graph that many edges point to. `Rc` ("reference counted") keeps a count of owners and frees the value when the last one goes away.

```rust
use std::rc::Rc;
let shared = Rc::new(String::from("config"));
let a = Rc::clone(&shared);   // cheap: only bumps the count
println!("{}", Rc::strong_count(&shared)); // 2
```

Writing `Rc::clone(&shared)` instead of `shared.clone()` is a convention: it tells the reader "this only adds an owner", not "this copies the data". `Rc` only gives shared (read-only) access, and only works within one thread, because its counter is a plain integer. The thread-safe version is `Arc` ("atomically reference counted"), which you will meet in the next lesson.

If two `Rc` values point at each other, neither count ever reaches zero and the memory leaks. Back-pointers (a child pointing to its parent) use `Weak<T>`, a non-owning pointer made with `Rc::downgrade`, which you turn back into an `Rc` with `upgrade()` when you need it.

## RefCell<T>: borrow rules checked while running

`RefCell` lets you mutate data through a shared reference ("interior mutability"). It enforces the same rules (many readers or one writer), but at runtime: break them and the program panics.

```rust
use std::cell::RefCell;
let log = RefCell::new(Vec::new());
log.borrow_mut().push("started");
println!("{}", log.borrow().len());
```

`borrow()` hands out a read guard and `borrow_mut()` a write guard; the borrow lasts until the guard is dropped, usually at the end of the statement or the block. `try_borrow_mut()` returns a `Result` instead of panicking, which is handy when you are not sure. For small `Copy` values such as a counter, `Cell<T>` is even simpler: `get()` and `set()`, with no guards at all.

`Rc<RefCell<T>>` is a common pattern for shared, changeable data in single-threaded code: `Rc` gives several owners, `RefCell` lets any of them change the value. Reach for it only after simpler ownership has failed: it moves error detection from compile time to run time.

| You need | Use |
|---|---|
| One owner, value on the heap (recursion, trait objects) | `Box<T>` |
| Several owners, read-only, one thread | `Rc<T>` |
| Change through a shared reference, one thread | `RefCell<T>` (or `Cell<T>` for small Copy values) |
| Several owners that can change it, one thread | `Rc<RefCell<T>>` |
| The same across threads | `Arc<T>`, `Arc<Mutex<T>>` (next lesson) |

### In real code

A trained decision tree is a recursive data structure, and in a real service several model handles (a nightly batch scorer and a live endpoint) often share one tree and one monitoring log.

```rust,check
use std::cell::RefCell;
use std::collections::BTreeMap;
use std::rc::Rc;

// A trained decision tree is a recursive type, so the children are boxed.
enum Node {
    Leaf { label: &'static str },
    Split { feature: usize, threshold: f64, left: Box<Node>, right: Box<Node> },
}

// Several model handles share one log of which leaves fired.
type HitLog = Rc<RefCell<BTreeMap<&'static str, u32>>>;

struct Model {
    name: &'static str,
    root: Rc<Node>, // the tree itself is shared read-only
    hits: HitLog,   // the log is shared and mutable
}

impl Model {
    fn predict(&self, x: &[f64]) -> &'static str {
        let mut node = self.root.as_ref();
        loop {
            match node {
                Node::Leaf { label } => {
                    *self.hits.borrow_mut().entry(*label).or_insert(0) += 1;
                    return label;
                }
                Node::Split { feature, threshold, left, right } => {
                    node = if x[*feature] <= *threshold { left } else { right };
                }
            }
        }
    }
}

fn main() {
    // features: [age, systolic blood pressure]
    let tree = Rc::new(Node::Split {
        feature: 1,
        threshold: 140.0,
        left: Box::new(Node::Leaf { label: "low risk" }),
        right: Box::new(Node::Split {
            feature: 0,
            threshold: 60.0,
            left: Box::new(Node::Leaf { label: "review" }),
            right: Box::new(Node::Leaf { label: "high risk" }),
        }),
    });
    let hits: HitLog = Rc::new(RefCell::new(BTreeMap::new()));

    let batch = Model { name: "batch", root: Rc::clone(&tree), hits: Rc::clone(&hits) };
    let live = Model { name: "live", root: Rc::clone(&tree), hits: Rc::clone(&hits) };

    for (m, x) in [(&batch, [45.0, 128.0]), (&live, [72.0, 155.0]), (&batch, [50.0, 150.0])] {
        println!("{:>5} -> {}", m.name, m.predict(&x));
    }
    println!("tree owners: {}, log owners: {}", Rc::strong_count(&tree), Rc::strong_count(&hits));
    println!("leaf hits: {:?}", hits.borrow());
}
```

`Node::Split` holds its children in `Box`es, which is what makes the recursive enum possible. Both handles share the same tree through `Rc<Node>` without copying it, and share the hit log through `Rc<RefCell<...>>`, so `predict` can update the counts even though it only takes `&self`. The guard from `borrow_mut()` lives only for that one line, so there is never a second borrow active at the same time.

### Common mistakes

**A recursive type without indirection.**

```rust,check-fail
enum Node {
    Leaf(f64),
    Split { feature: usize, threshold: f64, left: Node, right: Node }, // E0072
}

fn main() {
    let _n = Node::Leaf(1.0);
}
```

E0072 says "recursive type `Node` has infinite size". Fix: `left: Box<Node>, right: Box<Node>`.

**Trying to change data inside an `Rc`.** `let v = Rc::new(vec![1]); v.push(2);` is E0596 ("cannot borrow data in an `Rc` as mutable"): `Rc` hands out shared access only. If several owners really must change it, use `Rc<RefCell<Vec<i32>>>` and `v.borrow_mut().push(2)`.

**Two live borrows of one `RefCell`.** Keeping a guard in a variable (`let first = log.borrow_mut();`) and then calling `log.borrow()` compiles, but panics at run time with "RefCell already mutably borrowed". Keep guards short-lived: do the work in one expression, or put the guard in its own `{ }` block so it is dropped before the next borrow.

### Go deeper

- [The Rust Programming Language, 15.1 Using Box<T> to point to data on the heap](https://doc.rust-lang.org/book/ch15-01-box.html): recursive types and why a box has a known size.
- [The Rust Programming Language, 15.4 Rc<T>, the reference counted smart pointer](https://doc.rust-lang.org/book/ch15-04-rc.html)
- [The Rust Programming Language, 15.5 RefCell<T> and the interior mutability pattern](https://doc.rust-lang.org/book/ch15-05-interior-mutability.html)
- [The Rust Programming Language, 15.6 Reference cycles can leak memory](https://doc.rust-lang.org/book/ch15-06-reference-cycles.html): `Weak<T>` for back-pointers.
@python
> 🐍 Every Python object is effectively an `Rc<RefCell<...>>`: shared, mutable, reference-counted. Rust makes you opt in to that and pay for it only where you use it.
@quiz
? Why does a recursive enum need Box?
+ Without indirection its size would be infinite
- Box makes it faster
- Enums must be on the heap
= Box has a fixed size (a pointer), breaking the infinite nesting.

? What does Rc::clone(&x) copy?
+ Only the pointer; it increments the reference count
- The whole value
= That is why it is cheap.

? What happens if you call borrow_mut() twice at the same time on one RefCell?
+ The program panics at runtime
- It does not compile
- The second call waits
= RefCell checks borrowing rules at runtime.
@cards
Q: When is Box required?
A: Recursive types and trait objects (also large values you want on the heap).
Q: Rc vs Arc?
A: Both share ownership via reference counting; Arc uses atomic counts and is thread-safe.
Q: What is interior mutability?
A: Mutating through a shared reference, with checks at runtime (RefCell, Cell, Mutex).

### EXERCISE expr-tree | An expression evaluator | tests | 12
@prompt
Complete the recursive `Expr` enum with `Num(f64)`, `Add`, `Sub`, `Mul` and `Div` (each with two `Box<Expr>`), and `eval(e: &Expr) -> Option<f64>` that returns None on division by zero anywhere in the tree. Use `?`.
@starter
```rust
enum Expr {
    Num(f64),
}

fn eval(e: &Expr) -> Option<f64> {
    None
}
```
@solution
```rust
enum Expr {
    Num(f64),
    Add(Box<Expr>, Box<Expr>),
    Sub(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
    Div(Box<Expr>, Box<Expr>),
}

fn eval(e: &Expr) -> Option<f64> {
    Some(match e {
        Expr::Num(n) => *n,
        Expr::Add(a, b) => eval(a)? + eval(b)?,
        Expr::Sub(a, b) => eval(a)? - eval(b)?,
        Expr::Mul(a, b) => eval(a)? * eval(b)?,
        Expr::Div(a, b) => {
            let d = eval(b)?;
            if d == 0.0 {
                return None;
            }
            eval(a)? / d
        }
    })
}
```
@tests
number :: assert_eq!(eval(&Expr::Num(3.0)), Some(3.0));
nested :: { use Expr::*; let e = Mul(Box::new(Add(Box::new(Num(1.0)), Box::new(Num(2.0)))), Box::new(Sub(Box::new(Num(10.0)), Box::new(Num(6.0))))); assert_eq!(eval(&e), Some(12.0)); }
division :: { use Expr::*; assert_eq!(eval(&Div(Box::new(Num(9.0)), Box::new(Num(3.0)))), Some(3.0)); }
divide by zero :: { use Expr::*; let e = Add(Box::new(Num(1.0)), Box::new(Div(Box::new(Num(1.0)), Box::new(Num(0.0))))); assert_eq!(eval(&e), None); }
@rules
has Box\s*<\s*Expr\s*> :: Recursive variants hold Box<Expr>.
has \)\? :: Use ? to stop early when a sub-expression is None.
@hints
- eval(a)? + eval(b)? works because Box<Expr> derefs to Expr automatically.

## LESSON m14-l2 | Threads, channels and shared state
@videos v:crustChannels
@goals
- Spawn threads and join them.
- Send data between threads with a channel.
- Share and change data across threads with Arc<Mutex<T>>.
- Explain Send and Sync.
@body
## Spawning threads

```rust
use std::thread;

let handles: Vec<_> = (0..4)
    .map(|i| thread::spawn(move || i * i))   // move: each thread owns its i
    .collect();
let results: Vec<i32> = handles.into_iter().map(|h| h.join().unwrap()).collect();
// [0, 1, 4, 9]
```

`thread::spawn` runs a closure on a new operating-system thread and immediately returns a `JoinHandle`. `join()` waits for that thread to finish and gives back its result, wrapped in a `Result` that is `Err` if the thread panicked. Because a spawned thread might outlive the function that started it, its closure must own everything it uses: that is why you see `move` on almost every `spawn`, and why `spawn` cannot borrow local variables.

The `collect` in the middle matters: it starts all four threads before we wait for any of them. Joining inside the same chain would run them one after another.

For simple "split the work" jobs, `std::thread::scope` lets threads borrow local data safely, because all of them must finish before the scope ends:

```rust
let data = vec![1, 2, 3, 4, 5, 6];
let (left, right) = data.split_at(3);
let total = std::thread::scope(|s| {
    let a = s.spawn(|| left.iter().sum::<i32>());
    let b = s.spawn(|| right.iter().sum::<i32>());
    a.join().unwrap() + b.join().unwrap()
});
```

Scoped threads (stable since Rust 1.63) are the modern default for data-parallel work in plain std: no `Arc`, no cloning, just borrow the slices. `std::thread::available_parallelism()` tells you how many cores you can sensibly use.

## Channels: share by sending

```rust
use std::sync::mpsc;
let (tx, rx) = mpsc::channel();
for id in 0..3 {
    let tx = tx.clone();
    std::thread::spawn(move || tx.send(format!("worker {id} done")).unwrap());
}
drop(tx);                              // close our copy so rx knows when all are done
for msg in rx { println!("{msg}"); }
```

`mpsc` means multiple producers, single consumer: clone the sender (`tx`) once per worker, and keep the single receiver (`rx`). Sending a value **moves** it into the channel, so once a worker has sent something it cannot touch it again; ownership travels with the message. That rules out the classic bug of two threads changing the same object.

Looping over `rx` ends only when every sender has been dropped, which is why we `drop(tx)` our own copy. Messages from different threads arrive in whatever order the threads finish, so sort the results if the order matters. `mpsc::sync_channel(n)` makes a bounded channel whose `send` waits when `n` messages are queued, which stops a fast reader from flooding memory ahead of slow workers.

## Shared state: Arc<Mutex<T>>

```rust
use std::sync::{Arc, Mutex};
let counter = Arc::new(Mutex::new(0));
let mut hs = vec![];
for _ in 0..8 {
    let c = Arc::clone(&counter);
    hs.push(std::thread::spawn(move || { *c.lock().unwrap() += 1; }));
}
for h in hs { h.join().unwrap(); }
println!("{}", *counter.lock().unwrap()); // 8
```

`Arc` shares ownership across threads; `Mutex` makes sure only one thread at a time touches the value. `lock()` waits until the mutex is free and returns a guard; the lock is released when the guard is dropped, so keep the work inside it short. It returns a `Result` because a thread that panicked while holding the lock "poisons" it; most code simply `unwrap`s.

Related tools: `RwLock<T>` allows many readers or one writer (good for a config or a model that is read constantly and replaced rarely), and the atomic types such as `AtomicUsize` give lock-free counters and flags.

## Send and Sync

Two marker traits make this safe:

- **Send**: a value may be moved to another thread.
- **Sync**: a value may be referenced from several threads at once.

The compiler works these out for your types automatically: a struct is `Send` if all its fields are. `Rc` is neither, so trying to send an `Rc` to a thread is a **compile** error. `RefCell` is `Send` but not `Sync`. `Arc` and `Mutex` are both. This is what "fearless concurrency" means: a whole class of bugs (data races) cannot compile, so a mistake shows up in your editor rather than as a wrong number in production at 3 a.m.

### In real code

Summarising a large file in parallel: split the lines into chunks, let one scoped thread parse each chunk, send the partial results back over a channel, and combine them. The same map-then-reduce shape powers Spark, Polars and rayon under the hood.

```rust,check
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc;
use std::thread;

// One partial result per chunk of the file.
struct Partial {
    chunk: usize,
    rows: usize,
    sum: f64,
    max: f64,
}

fn main() {
    // Pretend this came from a large CSV: one heart-rate reading per line.
    let lines: Vec<String> = (0..12_000)
        .map(|i| match i % 1000 {
            7 => String::from("ERR"),
            _ => format!("{}", 55 + (i * 37) % 60 + i / 400),
        })
        .collect();

    let workers = 4;
    let size = lines.len().div_ceil(workers);
    let bad_rows = AtomicUsize::new(0);
    let (tx, rx) = mpsc::channel::<Partial>();

    thread::scope(|s| {
        for (chunk, part) in lines.chunks(size).enumerate() {
            let tx = tx.clone();
            let bad_rows = &bad_rows; // scoped threads may borrow
            s.spawn(move || {
                let mut p = Partial { chunk, rows: 0, sum: 0.0, max: f64::MIN };
                for line in part {
                    let Ok(v) = line.parse::<f64>() else {
                        bad_rows.fetch_add(1, Ordering::Relaxed);
                        continue;
                    };
                    p.rows += 1;
                    p.sum += v;
                    p.max = p.max.max(v);
                }
                tx.send(p).unwrap();
            });
        }
    });
    drop(tx); // our sender is the last one: close the channel

    // Results arrive in any order; sort them so the report is stable.
    let mut parts: Vec<Partial> = rx.iter().collect();
    parts.sort_by_key(|p| p.chunk);
    for p in &parts {
        println!("chunk {}: {} rows, mean {:.1}", p.chunk, p.rows, p.sum / p.rows as f64);
    }
    let rows: usize = parts.iter().map(|p| p.rows).sum();
    let mean = parts.iter().map(|p| p.sum).sum::<f64>() / rows as f64;
    let max = parts.iter().map(|p| p.max).fold(f64::MIN, f64::max);
    println!("total {rows} rows, mean {mean:.2}, max {max}");
    println!("skipped {} bad rows", bad_rows.load(Ordering::Relaxed));
}
```

Inside `thread::scope` each worker borrows its own `part` of `lines` and the shared `bad_rows` counter, with no `Arc` needed, because the scope guarantees the threads finish before `lines` is dropped. The counter is an `AtomicUsize`, so threads can add to it without a lock. Each worker sends one `Partial` over the channel; after the scope ends and our own `tx` is dropped, `rx.iter()` collects every result. `let ... else` skips unparseable rows in one readable line.

### Common mistakes

**Borrowing a local from `thread::spawn`.**

```rust,check-fail
use std::thread;

fn main() {
    let rows = vec![1, 2, 3];
    let h = thread::spawn(|| rows.len()); // E0373: closure may outlive the current function
    println!("{}", h.join().unwrap());
}
```

Fix: `thread::spawn(move || rows.len())` if the thread may own the data, or `thread::scope(|s| ...)` if you want to borrow it.

**Sending an `Rc` to another thread.** `thread::spawn(move || c.len())` with `c: Rc<String>` is E0277 ("`Rc<String>` cannot be sent between threads safely"). Use `Arc<String>` instead; the rest of the code stays the same.

**Forgetting to drop the original sender.** If the main thread keeps its own `tx`, `for msg in rx` never ends: the channel stays open because one sender is still alive, and the program hangs without any error. Call `drop(tx)` after cloning it for the workers.

### Go deeper

- [The Rust Programming Language, 16.1 on threads](https://doc.rust-lang.org/book/ch16-01-threads.html): `spawn`, `join` and `move` closures.
- [The Rust Programming Language, 16.2 Transfer data between threads with message passing](https://doc.rust-lang.org/book/ch16-02-message-passing.html)
- [The Rust Programming Language, 16.3 on shared state](https://doc.rust-lang.org/book/ch16-03-shared-state.html): `Mutex`, `Arc` and the error you get with `Rc`.
- [std::thread::scope](https://doc.rust-lang.org/std/thread/fn.scope.html): scoped threads that may borrow local data.
@python
> 🐍 CPython's GIL has historically stopped Python threads running Python code in parallel, so data scientists reach for multiprocessing. Rust threads run truly in parallel on every core, and the compiler stops you sharing data unsafely. For data-parallel loops, the `rayon` crate turns `.iter()` into `.par_iter()`.
@quiz
? Why do threads often need `move` closures?
+ The thread may outlive the current function, so it must own what it uses
- To make them run faster
- Because closures cannot borrow
= std::thread::scope is the exception: scoped threads may borrow.

? Which type lets several threads share and change one value?
- Rc<RefCell<T>>
+ Arc<Mutex<T>>
- Box<T>
= Rc and RefCell are single-threaded only.

? What stops you sending an Rc to another thread?
+ Rc does not implement Send, so it is a compile error
- A runtime check
- Nothing
= Data races are ruled out at compile time.
@cards
Q: Wait for a thread and get its result?
A: `handle.join().unwrap()`
Q: What does mpsc stand for?
A: Multiple producer, single consumer.
Q: Send vs Sync?
A: Send: safe to move to another thread. Sync: safe to share references across threads.
Q: Crate for easy data parallelism?
A: rayon (`.par_iter()`)

### EXERCISE threads | Parallel sum | tests | 12
@prompt
Write `parallel_sum(data: &[u64], n_threads: usize) -> u64` that splits `data` into `n_threads` chunks (use `data.chunks(size)` with size rounded up, and at least 1) and sums each chunk on its own scoped thread, then adds the partial sums. Also write `count_with_mutex(n_threads: usize, per_thread: usize) -> usize` that has each thread increment a shared `Arc<Mutex<usize>>` per_thread times and returns the final count.
@starter
```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn parallel_sum(data: &[u64], n_threads: usize) -> u64 {
    0
}

fn count_with_mutex(n_threads: usize, per_thread: usize) -> usize {
    0
}
```
@solution
```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn parallel_sum(data: &[u64], n_threads: usize) -> u64 {
    if data.is_empty() {
        return 0;
    }
    let size = ((data.len() + n_threads - 1) / n_threads).max(1);
    thread::scope(|s| {
        let handles: Vec<_> = data
            .chunks(size)
            .map(|chunk| s.spawn(move || chunk.iter().sum::<u64>()))
            .collect();
        handles.into_iter().map(|h| h.join().unwrap()).sum()
    })
}

fn count_with_mutex(n_threads: usize, per_thread: usize) -> usize {
    let counter = Arc::new(Mutex::new(0));
    let mut handles = Vec::new();
    for _ in 0..n_threads {
        let c = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            for _ in 0..per_thread {
                *c.lock().unwrap() += 1;
            }
        }));
    }
    for h in handles {
        h.join().unwrap();
    }
    let total = *counter.lock().unwrap();
    total
}
```
@tests
small :: assert_eq!(parallel_sum(&[1, 2, 3, 4, 5], 2), 15);
large :: { let v: Vec<u64> = (1..=100_000).collect(); assert_eq!(parallel_sum(&v, 8), 5_000_050_000); }
empty :: assert_eq!(parallel_sum(&[], 4), 0);
more threads than items :: assert_eq!(parallel_sum(&[7, 8], 16), 15);
mutex count :: assert_eq!(count_with_mutex(8, 1000), 8000);
@rules
has thread::scope|scope\( :: Split the sum across scoped threads with std::thread::scope.
has Arc::(new|clone) :: Share the counter across threads with Arc.
has Mutex :: Protect the counter with a Mutex.
@hints
- Round up: (len + n - 1) / n.
- Inside thread::scope, spawned closures may borrow chunk; `move` moves the &[u64] reference in.

# MODULE m15 | Async, web services and the ecosystem | Serde for data formats, async/await with Tokio, and building an HTTP API with Axum.
@icon 🌐
@skills
- Serialise and deserialise JSON/CSV with serde derive macros.
- Explain async/await, futures and when async helps (many waiting tasks) vs threads (CPU work).
- Build a REST API with Axum + Tokio, with JSON, routing and error handling (asked in most India Rust backend ads: Actix/Axum/Rocket).
@practice
- tokio
- zero2prod

## LESSON m15-l1 | Serde: data in and out
@videos v:axumCourse
@goals
- Derive Serialize and Deserialize.
- Read JSON into structs and write structs as JSON.
- Parse simple text formats by hand with Result.
@body
## Serde

Almost every data job starts and ends with a file format: JSON from an API, CSV from a data warehouse export, TOML for configuration, YAML for a Kubernetes manifest. **serde** (short for serialise/deserialise) is Rust's standard way to convert data to and from all of them. It splits the problem in two: your type describes its shape once, and a separate format crate (`serde_json`, `csv`, `toml` and many more) knows the syntax. Learn serde once and every format works the same way.

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
struct Reading {
    sensor: String,
    value: f64,
    #[serde(default)]
    unit: Option<String>,
}

fn main() -> Result<(), serde_json::Error> {
    let text = r#"{"sensor": "ward-a", "value": 21.5}"#;
    let r: Reading = serde_json::from_str(text)?;
    println!("{:?}", r);
    println!("{}", serde_json::to_string_pretty(&r)?);
    Ok(())
}
```

`#[derive(Serialize, Deserialize)]` writes the conversion code for you at compile time, so there is no reflection or guessing at run time: that is a big part of why serde is so fast. The type annotation `let r: Reading` tells `from_str` what to build. Field attributes adjust the mapping without changing your Rust names: `#[serde(default)]` fills a missing field, `#[serde(rename = "sensorId")]` matches a differently named key, `#[serde(rename_all = "camelCase")]` on the struct renames every field, and `#[serde(skip_serializing_if = "Option::is_none")]` leaves empty values out of the output. When you do not know the shape in advance, `serde_json::Value` holds any JSON.

Bad input gives a clear `Err` saying which field was wrong, instead of a half-filled object. `r#"..."#` is a **raw string**: quotes inside need no escaping.

Try the runnable example below: the Rust Playground includes serde and serde_json.

## Parsing by hand

Not everything needs a library. Many interview tasks are "parse this small format". The pattern: split, trim, parse each piece with `?`, collect errors into your own enum (module 9).

Three modern tools make hand-written parsers short and readable:

- `line.split_once('=')` returns `Some((left, right))` or `None`, perfect for `key = value` lines.
- `let ... else` handles the "this must match, otherwise bail out" case in one statement: `let Some((key, value)) = line.split_once('=') else { return Err(...); };`. After it, `key` and `value` are ordinary variables.
- Implementing the standard `FromStr` trait for your type means `"...".parse::<MyType>()` works, exactly like parsing a number, and your parser plugs into everything that expects parsing.

Return a `Result` with an error type that says what went wrong and where (line number, field name, raw value). A pipeline that silently skips a bad row is much harder to debug than one that says "line 3: id is not a number".

### In real code

Validating a model's prediction log before it goes into a dashboard: each line must have an id, a label and a score between 0 and 1. Good rows are kept and written out as JSON; bad rows are reported with their line number.

```rust,check
use std::fmt;
use std::str::FromStr;

// One row of a model's prediction log.
#[derive(Debug)]
struct Prediction {
    id: u32,
    label: String,
    score: f64,
}

#[derive(Debug)]
enum RowError {
    WrongFieldCount(usize),
    BadNumber(&'static str, String),
    ScoreOutOfRange(f64),
}

impl fmt::Display for RowError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            RowError::WrongFieldCount(n) => write!(f, "expected 3 fields, found {n}"),
            RowError::BadNumber(field, raw) => write!(f, "{field} is not a number: {raw:?}"),
            RowError::ScoreOutOfRange(s) => write!(f, "score {s} is outside 0..=1"),
        }
    }
}

impl FromStr for Prediction {
    type Err = RowError;
    fn from_str(line: &str) -> Result<Self, Self::Err> {
        let fields: Vec<&str> = line.split(',').map(str::trim).collect();
        let [id, label, score] = fields[..] else {
            return Err(RowError::WrongFieldCount(fields.len()));
        };
        let id = id.parse().map_err(|_| RowError::BadNumber("id", id.to_string()))?;
        let score: f64 = score.parse().map_err(|_| RowError::BadNumber("score", score.to_string()))?;
        if !(0.0..=1.0).contains(&score) {
            return Err(RowError::ScoreOutOfRange(score));
        }
        Ok(Prediction { id, label: label.to_string(), score })
    }
}

impl Prediction {
    fn to_json(&self) -> String {
        format!(r#"{{"id":{},"label":"{}","score":{}}}"#, self.id, self.label, self.score)
    }
}

fn main() {
    let log = "101, fraud, 0.91\n102, ok, 0.12\n10x, ok, 0.40\n104, fraud\n105, ok, 1.7\n106, ok, 0.05";
    let mut good = Vec::new();
    for (n, line) in log.lines().enumerate() {
        match line.parse::<Prediction>() {
            Ok(p) => good.push(p),
            Err(e) => println!("line {}: {e}", n + 1),
        }
    }
    let flagged: Vec<String> = good.iter().filter(|p| p.score > 0.5).map(Prediction::to_json).collect();
    println!("{} valid rows; flagged: [{}]", good.len(), flagged.join(","));
}
```

`FromStr` makes `line.parse::<Prediction>()` work like parsing a number. Inside it, `let [id, label, score] = fields[..] else { ... }` checks the field count and names the three pieces in one go, and `map_err` turns each low-level parse failure into a `RowError` that knows which field was wrong. With serde, the same job shrinks to a derive and one call per line (this version needs the `serde` and `serde_json` crates, so it is not run here):

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
struct Prediction {
    id: u32,
    label: String,
    score: f64,
}

fn main() {
    let jsonl = "{\"id\":101,\"label\":\"fraud\",\"score\":0.91}\n{\"id\":\"10x\",\"label\":\"ok\",\"score\":0.4}";
    for (n, line) in jsonl.lines().enumerate() {
        match serde_json::from_str::<Prediction>(line) {
            Ok(p) if (0.0..=1.0).contains(&p.score) => println!("{}", serde_json::to_string(&p).unwrap()),
            Ok(p) => println!("line {}: score {} out of range", n + 1, p.score),
            Err(e) => println!("line {}: {e}", n + 1),
        }
    }
}
```

### Common mistakes

**Using `?` in a function that returns nothing.** `?` needs somewhere to send the error:

```rust,check-fail
fn read_value(line: &str) -> f64 {
    let x: f64 = line.trim().parse()?; // E0277: the `?` operator can only be used in a function that returns `Result` or `Option`
    x
}

fn main() {
    println!("{}", read_value("2.5"));
}
```

Fix: return `Result<f64, std::num::ParseFloatError>` and end with `Ok(x)`; in `main`, return `Result<(), Box<dyn std::error::Error>>`.

**`parse` without a target type.** `let n = "42".parse().unwrap();` is E0284 ("type annotations needed"), because `parse` can produce any type that implements `FromStr`. Write `"42".parse::<i64>()` or `let n: i64 = ...`.

**Forgetting the derive.** Calling `serde_json::from_str::<Reading>(text)` on a struct without `#[derive(Deserialize)]` fails with E0277: the trait bound `Reading: Deserialize` is not satisfied. Add the derive, and make sure serde is in `Cargo.toml` with the `derive` feature (`cargo add serde --features derive`).

### Go deeper

- [The Rust Programming Language, 9.2 Recoverable errors with Result](https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html): `?`, propagating errors and `main` returning `Result`.
- [std: str::split_once](https://doc.rust-lang.org/std/primitive.str.html#method.split_once) and the other string methods hand parsers rely on (`trim`, `lines`, `parse`).
- [std::str::FromStr](https://doc.rust-lang.org/std/str/trait.FromStr.html): implementing `parse` for your own types, with a worked example.
@python
> 🐍 Serde derive is like pydantic models: you declare fields and types, and parsing validates them. `serde_json::from_str` is `Model.model_validate_json`. Fun fact: pydantic's core validator is itself written in Rust.
@quiz
? What does #[derive(Deserialize)] give a struct?
+ The ability to be built from formats like JSON via serde
- A database table
- Faster arithmetic
= serde's derive macros generate the conversion code.

? What does serde_json::from_str return on bad input?
+ An Err describing the problem
- A struct with default values
- It panics
= Parsing returns a Result.

? What is r#"..."#?
+ A raw string literal where quotes need no escaping
- A regex
- A comment
= Handy for JSON in tests.
@cards
Q: Two serde derive macros?
A: Serialize and Deserialize.
Q: Read JSON text into a struct
A: `let x: T = serde_json::from_str(text)?;`
Q: Python library most similar to serde derive?
A: pydantic

### EXERCISE serde-demo | Try serde_json | demo | 5
@prompt
Run this. Then change the JSON so `value` is a string like `"high"` and run again to see serde's error message. This example is not graded.
@starter
```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
struct Reading {
    sensor: String,
    value: f64,
    #[serde(default)]
    unit: Option<String>,
}

fn main() {
    let text = r#"[{"sensor": "ward-a", "value": 21.5}, {"sensor": "ward-b", "value": 19.0, "unit": "C"}]"#;
    match serde_json::from_str::<Vec<Reading>>(text) {
        Ok(rs) => {
            let mean = rs.iter().map(|r| r.value).sum::<f64>() / rs.len() as f64;
            println!("{:#?}", rs);
            println!("mean = {mean:.2}");
            println!("{}", serde_json::to_string(&rs).unwrap());
        }
        Err(e) => println!("could not parse: {e}"),
    }
}
```

### EXERCISE config-parse | Parse a config file | tests | 12
@prompt
Write `parse_config(text: &str) -> Result<Config, String>` for lines like `port = 8080`, `host = localhost`, `debug = true`. Ignore blank lines and lines starting with `#`. `port` and `host` are required; `debug` defaults to false. Unknown keys are an error: `"unknown key: <key>"`. A missing required key is `"missing port"` or `"missing host"`. A bad port is `"bad port"`.
@starter
```rust
#[derive(Debug, PartialEq)]
struct Config {
    host: String,
    port: u16,
    debug: bool,
}

fn parse_config(text: &str) -> Result<Config, String> {
    Err(String::from("todo"))
}
```
@solution
```rust
#[derive(Debug, PartialEq)]
struct Config {
    host: String,
    port: u16,
    debug: bool,
}

fn parse_config(text: &str) -> Result<Config, String> {
    let mut host = None;
    let mut port = None;
    let mut debug = false;
    for line in text.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let (key, value) = line.split_once('=').ok_or(format!("bad line: {line}"))?;
        let (key, value) = (key.trim(), value.trim());
        match key {
            "host" => host = Some(value.to_string()),
            "port" => port = Some(value.parse::<u16>().map_err(|_| String::from("bad port"))?),
            "debug" => debug = value == "true",
            other => return Err(format!("unknown key: {other}")),
        }
    }
    Ok(Config {
        host: host.ok_or("missing host")?,
        port: port.ok_or("missing port")?,
        debug,
    })
}
```
@tests
full :: assert_eq!(parse_config("host = localhost\nport = 8080\ndebug = true"), Ok(Config { host: String::from("localhost"), port: 8080, debug: true }));
comments and defaults :: assert_eq!(parse_config("# api\n\nport=3000\nhost=0.0.0.0\n"), Ok(Config { host: String::from("0.0.0.0"), port: 3000, debug: false }));
missing host :: assert_eq!(parse_config("port = 1"), Err(String::from("missing host")));
bad port :: assert_eq!(parse_config("host = a\nport = 99999"), Err(String::from("bad port")));
unknown key :: assert_eq!(parse_config("host = a\nport = 1\ncolour = red"), Err(String::from("unknown key: colour")));
@rules
has split_once|splitn\(|split\( :: Split each line on =.
not unwrap\(\)|expect\( :: Return errors with ?, ok_or and map_err instead of unwrap.
has \bmatch\b :: Use match on the key to handle each setting and unknown keys.
@hints
- line.split_once('=') gives Some((key, value)).
- host.ok_or("missing host")? turns an Option into a Result and propagates the error. A &str error converts into String via From.

## LESSON m15-l2 | async/await, Tokio and Axum
@videos v:tokio, v:axumDecrust, v:axumCourse
@goals
- Explain what async solves and what it does not.
- Read async Rust code with Tokio.
- Sketch a small Axum JSON API.
@body
## Waiting without blocking

A web server spends most of its time **waiting**: for the network, the database, another service, a model running on a GPU box. With one operating-system thread per request, each waiting request holds a thread (and its memory) doing nothing. `async` code lets one thread juggle thousands of waiting tasks: whenever a task has to wait, it steps aside and another task runs.

```rust
async fn fetch_score(id: u32) -> u32 {
    tokio::time::sleep(std::time::Duration::from_millis(100)).await; // pretend I/O
    id * 10
}

#[tokio::main]
async fn main() {
    let (a, b) = tokio::join!(fetch_score(1), fetch_score(2)); // both wait at the same time
    println!("{a} {b}"); // after about 100 ms, not 200
}
```

- An `async fn` returns a **future**: a value that represents work not yet done.
- `.await` pauses this task until the future is ready, letting the runtime run other tasks meanwhile.
- Rust has no built-in runtime; **Tokio** is the most used one. `#[tokio::main]` starts it.

Futures are **lazy**, just like iterators: calling `fetch_score(1)` on its own does nothing at all. Something has to *poll* it, either your `.await` or the runtime. Under the hood the compiler turns each `async fn` into a small state machine that remembers where it stopped at each `.await`; the runtime polls it again when the timer fires or the socket has data.

Three ways to run futures in Tokio, from simplest to most independent:

- `a.await; b.await;` runs them one after another.
- `tokio::join!(a, b)` runs them concurrently inside this task and waits for both (`try_join!` stops at the first error).
- `tokio::spawn(a)` starts an independent task that the runtime may run on another core; it returns a `JoinHandle` you `.await` later. Like `thread::spawn`, its future must own its data (`'static`) and be `Send`.

Async helps with lots of waiting (I/O). It does not make CPU-heavy work faster; use threads or rayon for that. Worse, a long computation or a blocking call (`std::thread::sleep`, reading a big file with `std::fs`) inside an async task freezes every other task on that thread. Move such work to `tokio::task::spawn_blocking`, and wrap slow calls in `tokio::time::timeout` so one hung service cannot stall a request forever. Current Rust also lets you write `async fn` in traits (since 1.75) and async closures (since 1.85), which older tutorials work around with extra crates.

## An Axum API in 25 lines

```rust
use axum::{routing::get, extract::Path, Json, Router};
use serde::Serialize;

#[derive(Serialize)]
struct Patient { id: u32, ward: String }

async fn health() -> &'static str { "ok" }

async fn patient(Path(id): Path<u32>) -> Json<Patient> {
    Json(Patient { id, ward: "A".into() })
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/health", get(health))
        .route("/patients/{id}", get(patient));
    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
```

Handlers are plain async functions. **Extractors** like `Path`, `Query` and `Json` pull typed data out of the request, and serde turns your structs into JSON responses. If extraction fails (say `/patients/abc`), Axum answers with a 400 error before your handler runs, so the handler only ever sees a valid `u32`. Shared things such as a database pool or a loaded model go in **state**: `.with_state(...)` on the router and a `State(...)` extractor in the handler. Path syntax: Axum 0.8 uses `{id}`; older tutorials (0.7 and before) use `:id`.

You will build this properly in Project 5, with SQLite, tests and Docker.

### In real code

The heart of a model-serving API, with no crates: async handlers, a router that matches method and path, shared state behind `Arc<Mutex<...>>`, and a ten-line executor standing in for Tokio. Axum does exactly this matching for you, plus the networking.

```rust,check
use std::collections::HashMap;
use std::future::Future;
use std::pin::pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};

// Shared app state, like axum's State<Arc<AppState>>.
struct AppState {
    scores: Mutex<HashMap<u32, f64>>,
}

struct Response {
    status: u16,
    body: String,
}

async fn health() -> Response {
    Response { status: 200, body: String::from("ok") }
}

async fn get_score(state: Arc<AppState>, id: u32) -> Response {
    // Lock, copy the value out, and let the guard drop before any .await.
    let found = state.scores.lock().unwrap().get(&id).copied();
    match found {
        Some(s) => Response { status: 200, body: format!(r#"{{"id":{id},"score":{s}}}"#) },
        None => Response { status: 404, body: format!(r#"{{"error":"no patient {id}"}}"#) },
    }
}

// The router: match the method and path, pull out typed parameters.
async fn route(state: Arc<AppState>, method: &str, path: &str) -> Response {
    let parts: Vec<&str> = path.trim_matches('/').split('/').collect();
    match (method, parts.as_slice()) {
        ("GET", ["health"]) => health().await,
        ("GET", ["scores", id]) => match id.parse::<u32>() {
            Ok(id) => get_score(state, id).await,
            Err(_) => Response { status: 400, body: String::from(r#"{"error":"id must be a number"}"#) },
        },
        (_, ["health"] | ["scores", _]) => Response { status: 405, body: String::from("method not allowed") },
        _ => Response { status: 404, body: String::from(r#"{"error":"not found"}"#) },
    }
}

// A tiny executor: poll the future until it is ready. Tokio does this, plus I/O and timers.
fn block_on<F: Future>(fut: F) -> F::Output {
    let mut fut = pin!(fut);
    let mut cx = Context::from_waker(Waker::noop());
    loop {
        if let Poll::Ready(out) = fut.as_mut().poll(&mut cx) {
            return out;
        }
    }
}

fn main() {
    let state = Arc::new(AppState { scores: Mutex::new(HashMap::from([(7, 0.82), (9, 0.15)])) });
    let requests = [
        ("GET", "/health"),
        ("GET", "/scores/7"),
        ("GET", "/scores/3"),
        ("GET", "/scores/abc"),
        ("POST", "/scores/7"),
    ];
    for (method, path) in requests {
        let res = block_on(route(Arc::clone(&state), method, path));
        println!("{method} {path} -> {} {}", res.status, res.body);
    }
}
```

`route` matches on the method and the path segments as a slice pattern, so `["scores", id]` both checks the shape and names the id; a failed `parse` becomes a 400, an unknown id a 404 and a wrong method a 405. `get_score` copies the value out of the mutex in one statement, so the guard is dropped before anything could `.await`, which is the habit the Tokio tutorial recommends. `block_on` polls the future until it is ready; Tokio's runtime does the same job, but sleeps until a timer or socket wakes it instead of spinning. Here is the same service with Axum 0.8 (it needs `axum`, `tokio` and `serde`, so it is not run here):

```rust
use axum::{extract::{Path, State}, http::StatusCode, routing::get, Json, Router};
use serde::Serialize;
use std::{collections::HashMap, sync::{Arc, Mutex}};

#[derive(Clone, Default)]
struct AppState {
    scores: Arc<Mutex<HashMap<u32, f64>>>,
}

#[derive(Serialize)]
struct Score { id: u32, score: f64 }

async fn get_score(State(state): State<AppState>, Path(id): Path<u32>) -> Result<Json<Score>, StatusCode> {
    let found = state.scores.lock().unwrap().get(&id).copied();
    found.map(|score| Json(Score { id, score })).ok_or(StatusCode::NOT_FOUND)
}

#[tokio::main]
async fn main() {
    let state = AppState::default();
    state.scores.lock().unwrap().insert(7, 0.82);
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/scores/{id}", get(get_score))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
```

### Common mistakes

**Treating a future as its result.** Calling an async function gives you a future, not the value:

```rust,check-fail
async fn score(id: u32) -> u32 {
    id * 10
}

fn main() {
    let s: u32 = score(1); // E0308: mismatched types, expected `u32`, found future
    println!("{s}");
}
```

Fix: `.await` it inside an async function (`let s = score(1).await;`), which in a real program means an `async fn main` under `#[tokio::main]`.

**`.await` outside async code.** Writing `score(1).await` in a normal `fn` is E0728 ("`await` is only allowed inside `async` functions and blocks"). Make the caller `async`, all the way up to `main`.

**Holding a `std::sync::MutexGuard` across an `.await`.** Inside `tokio::spawn` this fails to compile with "future cannot be sent between threads safely", because the guard is not `Send`. Copy what you need out of the lock in its own statement or block, then `.await`. Also avoid `std::thread::sleep` in async code; it blocks the whole worker thread, so use `tokio::time::sleep(...).await`.

### Go deeper

- [Tokio tutorial: Hello Tokio](https://tokio.rs/tokio/tutorial/hello-tokio): `#[tokio::main]`, `async fn` and why futures are lazy.
- [Tokio tutorial: Spawning](https://tokio.rs/tokio/tutorial/spawning): tasks, and the `'static` and `Send` bounds.
- [Tokio tutorial: Shared state](https://tokio.rs/tokio/tutorial/shared-state): when a std `Mutex` is fine and how not to hold it across `.await`.
- [The Rust Programming Language, chapter 17: async and await](https://doc.rust-lang.org/book/ch17-00-async-await.html): futures, concurrency vs parallelism, and how async and threads combine.
@python
> 🐍 Rust's async/await reads like Python's asyncio, with Tokio in the role of the asyncio event loop. Axum is to Rust what FastAPI is to Python: typed handlers and automatic JSON.
@quiz
? When does async help most?
+ When the program spends most of its time waiting on I/O
- For heavy number crunching
- Always
= For CPU-bound work, use threads or rayon.

? What does an async fn return when called?
+ A future, which does nothing until awaited
- The final value immediately
- A thread
= Futures are lazy, like iterators.

? Which crate provides the async runtime in most Rust services?
+ tokio
- serde
- clap
= Tokio is the de facto standard runtime.
@cards
Q: What does .await do?
A: Pauses the current task until the future is ready, letting other tasks run.
Q: Run two futures concurrently and wait for both?
A: `tokio::join!(a, b)`
Q: Axum extractors you'll use most?
A: Path, Query, Json (and State).

### EXERCISE tokio-demo | Concurrency you can see | demo | 5
@prompt
Run this on the Playground (it includes Tokio). Three tasks each "wait" 300 ms, but together they finish in about 300 ms, not 900. Change `tokio::join!` to three separate `.await`s in a row and compare the timing. Not graded.
@starter
```rust
use std::time::{Duration, Instant};

async fn fake_request(name: &str, ms: u64) -> String {
    tokio::time::sleep(Duration::from_millis(ms)).await;
    format!("{name} done")
}

#[tokio::main]
async fn main() {
    let start = Instant::now();
    let (a, b, c) = tokio::join!(
        fake_request("patients", 300),
        fake_request("labs", 300),
        fake_request("wards", 300),
    );
    println!("{a}, {b}, {c}");
    println!("took about {} ms", start.elapsed().as_millis());
}
```

# MODULE m16 | Rust for data science | Where Rust meets your Python work: Polars, Arrow and Python extensions with PyO3.
@icon 📊
@skills
- Use Polars (Rust or Python) and explain why it is fast: Arrow columnar memory, lazy query plans, parallelism.
- Write a Python extension in Rust with PyO3 and maturin, and benchmark it against pure Python.
- Talk credibly about the Rust data stack: Polars, DataFusion, Arrow, delta-rs, Ruff, uv, pydantic-core.
@practice
- polars
- pyo3

## LESSON m16-l1 | Polars and the Arrow ecosystem
@videos v:polars
@goals
- Explain columnar memory and lazy evaluation.
- Read a Polars query in Rust and in Python.
- Know the main Rust data projects.
@body
## Why the Python data world is quietly turning into Rust

Many tools you already use, or soon will, are written in Rust and called from Python:

- **Polars**: a DataFrame library, often many times faster than pandas.
- **Apache Arrow** (arrow-rs) and **DataFusion**: columnar memory and a SQL query engine.
- **delta-rs**: Delta Lake tables without Spark.
- **Ruff** (linter) and **uv** (package manager): Python tooling, rewritten in Rust.
- **pydantic-core**, **tokenizers** (Hugging Face), **orjson**.

The pattern is always the same: a Rust core that does the heavy lifting, safely and on every core, wrapped in a friendly Python API. Knowing the Rust side lets you read their source, contribute fixes, and build your own tools in the same style, which is exactly the profile many data-platform roles now ask for.

## Why Polars is fast

1. **Columnar**: each column is stored as one contiguous Arrow array, which the CPU can stream through and process with SIMD instructions.
2. **Lazy**: you describe the whole query; Polars builds a plan, pushes filters down, reads only the needed columns, then runs it.
3. **Parallel**: work is split across all cores automatically, without the GIL.

Picture a table with a million rows and 40 columns. A row layout stores each row's 40 values together, so summing one column means hopping over the other 39 values every time. A columnar layout stores each column as one long array, so the sum reads memory in a straight line, which is what caches and SIMD units love. Arrow is the shared standard for that layout, which is why Polars, DataFusion, DuckDB and pandas 2 can hand data to each other with little or no copying.

Laziness is the same idea as Rust iterators, applied to a whole query. Because Polars sees every step before running anything, its optimiser can apply **predicate pushdown** (filter rows while reading the file) and **projection pushdown** (read only the columns you use), and combine steps. You can print the optimised plan with `explain` to see what it decided.

## The same query in Python and in Rust

```python
import polars as pl
out = (
    pl.scan_csv("ae_attendances.csv")
      .filter(pl.col("type") == "Type 1")
      .group_by("org_code")
      .agg(pl.col("attendances").sum().alias("total"))
      .sort("total", descending=True)
      .collect()
)
```

```rust
use polars::prelude::*;

fn main() -> PolarsResult<()> {
    let out = LazyCsvReader::new(PlRefPath::new("ae_attendances.csv"))
        .with_has_header(true)
        .finish()?
        .filter(col("type").eq(lit("Type 1")))
        .group_by([col("org_code")])
        .agg([col("attendances").sum().alias("total")])
        .sort(["total"], SortMultipleOptions::default().with_order_descending(true))
        .collect()?;
    println!("{out}");
    Ok(())
}
```

The Rust API mirrors the Python one closely, because the Python package is a thin wrapper around the Rust crate. `col("x")` and `lit(...)` build **expressions**, small descriptions of a computation, and nothing touches the data until `collect()` runs the plan and returns a `DataFrame`. Every step that can fail returns `PolarsResult`, so `?` passes errors up just as in module 9. The exact method names move between Polars versions (the Rust crate is still pre-1.0; this lesson matches 0.55), so check [docs.pola.rs](https://docs.pola.rs) for the version in your Cargo.toml.

> 💡 Polars is too large for the online Playground. Run this lesson's code locally with `cargo add polars --features lazy,csv`.

## Where each language fits

Use Python for exploration, notebooks, ML training and glue. Reach for Rust when a step is a proven bottleneck, must run as a fast standalone tool or service, or must be safe and predictable in production. Project 6 combines them.

### In real code

What a lazy, columnar engine does, in miniature and with no crates: the table is stored column by column, `filter` only records a predicate, and the final call builds one row mask and aggregates in a single pass over the columns. The numbers are made-up A&E attendances by NHS trust code.

```rust,check
use std::collections::BTreeMap;

// A columnar table: one Vec per column, like an Arrow record batch.
struct Table {
    org: Vec<&'static str>,
    kind: Vec<&'static str>,
    attendances: Vec<u32>,
}

// A lazy query only records what you asked for.
enum Pred {
    KindIs(&'static str),
    AtLeast(u32),
}

struct LazyQuery<'a> {
    table: &'a Table,
    preds: Vec<Pred>,
}

impl<'a> LazyQuery<'a> {
    fn filter(mut self, p: Pred) -> Self {
        self.preds.push(p);
        self
    }

    // collect: build one row mask from every predicate, then aggregate in one pass.
    fn sum_by_org(self) -> Vec<(&'static str, u32)> {
        let t = self.table;
        let mask: Vec<bool> = (0..t.org.len())
            .map(|i| {
                self.preds.iter().all(|p| match p {
                    Pred::KindIs(k) => t.kind[i] == *k,
                    Pred::AtLeast(n) => t.attendances[i] >= *n,
                })
            })
            .collect();
        let mut totals: BTreeMap<&str, u32> = BTreeMap::new();
        for ((org, att), keep) in t.org.iter().zip(&t.attendances).zip(&mask) {
            if *keep {
                *totals.entry(org).or_default() += att;
            }
        }
        let mut out: Vec<(&str, u32)> = totals.into_iter().collect();
        out.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
        out
    }
}

fn main() {
    let t = Table {
        org: vec!["RJ1", "RJ1", "R1H", "R1H", "RQM", "RQM", "RJ1"],
        kind: vec!["Type 1", "Type 3", "Type 1", "Type 1", "Type 1", "Type 3", "Type 1"],
        attendances: vec![1200, 340, 980, 15, 1430, 610, 1100],
    };
    let q = LazyQuery { table: &t, preds: Vec::new() }
        .filter(Pred::KindIs("Type 1"))
        .filter(Pred::AtLeast(100)); // nothing has run yet
    println!("plan: {} filters, then sum by org", q.preds.len());
    for (org, total) in q.sum_by_org() {
        println!("{org}  {total:>5}");
    }
}
```

`LazyQuery::filter` takes `self` and returns it with one more predicate, which is how Polars' builder methods chain. `sum_by_org` is the `collect()` moment: it evaluates every predicate per row to build a `Vec<bool>` mask, then zips the columns and the mask in one pass, and sorts by total (ties by name) for a stable report. In Polars the same plan can also be inspected before it runs (this needs the crate, so it is not run here):

```rust
let plan = LazyCsvReader::new(PlRefPath::new("ae_attendances.csv"))
    .with_has_header(true)
    .finish()?
    .filter(col("type").eq(lit("Type 1")).and(col("attendances").gt_eq(lit(100))))
    .group_by([col("org_code")])
    .agg([col("attendances").sum().alias("total")]);
println!("{}", plan.explain(true)?); // the optimised plan: filter pushed into the CSV scan
let df = plan.collect()?;
```

### Common mistakes

**Summing an integer column into a float.** Rust never converts number types silently:

```rust,check-fail
fn main() {
    let attendances: Vec<u32> = vec![1200, 980, 1430];
    let total: f64 = attendances.iter().sum(); // E0277: cannot be made by summing `&u32`
    println!("{total}");
}
```

Fix: convert each value first, `attendances.iter().map(|&x| x as f64).sum::<f64>()`, or sum as `u64` and convert once at the end.

**Following an old Polars tutorial.** Methods have been renamed across versions (`groupby` became `group_by`, and `LazyCsvReader::new` now takes a `PlRefPath`), so copied code fails with E0599 ("no method named `groupby` found") or E0308 (mismatched types). Match the docs to the version in your `Cargo.toml`.

**Missing feature flags.** The Rust crate is split into features to keep builds small. Without `lazy` and `csv` enabled, names such as `LazyCsvReader` simply do not exist and you get "cannot find" errors (E0433 or E0412). Add them with `cargo add polars --features lazy,csv`.

### Go deeper

- [Polars user guide: Lazy API](https://docs.pola.rs/user-guide/concepts/lazy-api/): lazy vs eager, pushdown optimisations and previewing the plan, with Rust examples.
- [Polars user guide: Aggregation](https://docs.pola.rs/user-guide/expressions/aggregation/): `group_by` and `agg` with expressions, in Python and Rust.
- [Polars user guide: Data types and structures](https://docs.pola.rs/user-guide/concepts/data-types-and-structures/): Series, DataFrames and the Arrow columnar format underneath.
@python
> 🐍 If you know pandas or Polars in Python, the Rust Polars API will feel familiar. The new part is types: `col("x").sum()` builds an expression that is checked when the plan is built, and errors come back as `PolarsResult`.
@quiz
? What does "lazy" mean in Polars?
+ It builds an optimised query plan and runs it only on collect()
- It runs slowly
- It loads everything into memory first
= Like Rust iterators, nothing runs until you ask for the result.

? Which of these is written in Rust?
+ Ruff and uv
- pandas
- NumPy
= pandas and NumPy are C/Cython/Python.

? Why is a columnar layout fast for analytics?
+ Operations scan one contiguous column at a time, which CPUs and SIMD handle efficiently
- It uses less disk
- It sorts automatically
= Row layouts are better for fetching single whole records.
@cards
Q: Three reasons Polars is fast?
A: Columnar Arrow memory, lazy optimised query plans, automatic multi-core parallelism.
Q: Name 4 Rust-powered Python tools
A: Polars, Ruff, uv, pydantic-core (also tokenizers, orjson, delta-rs).

### EXERCISE mini-groupby | A tiny group-by | tests | 12
@prompt
Implement the core of a DataFrame group-by without any library. Given parallel columns `keys: &[&str]` and `values: &[f64]`, write `group_mean(keys, values) -> Vec<(String, f64)>` returning the mean per key, sorted by key. If the columns have different lengths, return an empty Vec.
@starter
```rust
use std::collections::BTreeMap;

fn group_mean(keys: &[&str], values: &[f64]) -> Vec<(String, f64)> {
    Vec::new()
}
```
@solution
```rust
use std::collections::BTreeMap;

fn group_mean(keys: &[&str], values: &[f64]) -> Vec<(String, f64)> {
    if keys.len() != values.len() {
        return Vec::new();
    }
    let mut acc: BTreeMap<&str, (f64, usize)> = BTreeMap::new();
    for (k, v) in keys.iter().zip(values) {
        let e = acc.entry(*k).or_insert((0.0, 0));
        e.0 += v;
        e.1 += 1;
    }
    acc.into_iter()
        .map(|(k, (sum, n))| (k.to_string(), sum / n as f64))
        .collect()
}
```
@tests
group :: assert_eq!(group_mean(&["b", "a", "b", "a", "a"], &[4.0, 1.0, 6.0, 2.0, 3.0]), vec![(String::from("a"), 2.0), (String::from("b"), 5.0)]);
single :: assert_eq!(group_mean(&["x"], &[7.5]), vec![(String::from("x"), 7.5)]);
mismatched :: assert_eq!(group_mean(&["x", "y"], &[1.0]), vec![]);
@rules
has \.zip\( :: Walk both columns together with .zip().
has BTreeMap|HashMap :: Accumulate per-key totals in a map.
@hints
- Keep (sum, count) per key in a BTreeMap, then turn it into means.
- keys.iter().zip(values) walks both columns together.

## LESSON m16-l2 | Python extensions with PyO3 and maturin
@videos v:pyo3
@goals
- Expose a Rust function to Python with #[pyfunction].
- Build and install it with maturin.
- Know when an extension is worth it.
@body
## The idea

Write the slow inner loop in Rust, keep everything else in Python. **PyO3** provides the bindings and **maturin** builds them into a normal Python package (a wheel). Your colleagues keep writing ordinary Python; they just `import` your module and get native speed. This is how Polars, pydantic-core and Hugging Face tokenizers ship.

```text
pip install maturin
maturin new --bindings pyo3 fastsim
cd fastsim
```

```rust
// src/lib.rs
#[pyo3::pymodule]
mod fastsim {
    use pyo3::prelude::*;

    /// Edit distance between two strings.
    #[pyfunction]
    fn levenshtein(a: &str, b: &str) -> usize {
        let b_chars: Vec<char> = b.chars().collect();
        let mut prev: Vec<usize> = (0..=b_chars.len()).collect();
        for (i, ca) in a.chars().enumerate() {
            let mut cur = vec![i + 1];
            for (j, cb) in b_chars.iter().enumerate() {
                let cost = if ca == *cb { 0 } else { 1 };
                cur.push((prev[j] + cost).min(prev[j + 1] + 1).min(cur[j] + 1));
            }
            prev = cur;
        }
        prev[b_chars.len()]
    }
}
```

```text
maturin develop --release     # builds and installs into your active virtualenv
python -c "import fastsim; print(fastsim.levenshtein('kitten', 'sitting'))"   # 3
```

`#[pyfunction]` turns a Rust function into something Python can call, and `#[pyo3::pymodule]` on a `mod` declares the Python module: every `#[pyfunction]` inside it is exported automatically. The doc comment (`///`) becomes the Python docstring. This declarative module style is what the current guide (PyO3 0.30) teaches; older tutorials write a function `fn fastsim(m: &Bound<'_, PyModule>)` and register each function with `m.add_function(wrap_pyfunction!(levenshtein, m)?)`. You will meet both.

PyO3 converts types for you at the boundary: `&str` from a Python str, `Vec<f64>` from a list, `Option<T>` from None, tuples, dicts into `HashMap`. Return a `PyResult<T>` and an `Err` becomes a Python exception, for example `Err(PyValueError::new_err("threshold must be between 0 and 1"))` raises `ValueError`. Conversion is not free: each call copies its arguments, so pass a whole batch (a list of a million strings) in one call rather than calling Rust a million times.

## Is it worth it?

Measure first. An extension pays off when a pure-Python loop dominates the runtime and cannot be vectorised with NumPy or Polars: string similarity, custom simulations, parsers, graph walks. Let other Python threads run during a long Rust call by detaching from the interpreter: `py.detach(|| ...)` in current PyO3 (older versions call it `allow_threads`). On a free-threaded Python build (no GIL at all, which the PyO3 guide recommends from Python 3.14), well-written extensions can run truly in parallel.

Always benchmark the release build: `maturin develop` without `--release` gives a debug build that can be many times slower and will make Rust look bad.

> 🦀 Record-linkage libraries spend most of their time comparing strings. Project 6 has you build exactly this: a Rust string-similarity extension, benchmarked against pure Python.

### In real code

The core of a record-linkage extension: normalise names, score every candidate pair, keep the best match above a threshold. It is plain Rust, so you can test it with `cargo test` before Python ever sees it.

```rust,check
// The core of a record-linkage extension: pure Rust, easy to test, then wrapped for Python.
fn normalise(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace())
        .flat_map(char::to_lowercase)
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn levenshtein(a: &str, b: &str) -> usize {
    let b: Vec<char> = b.chars().collect();
    let mut prev: Vec<usize> = (0..=b.len()).collect();
    for (i, ca) in a.chars().enumerate() {
        let mut cur = vec![i + 1];
        for (j, cb) in b.iter().enumerate() {
            let cost = usize::from(ca != *cb);
            cur.push((prev[j] + cost).min(prev[j + 1] + 1).min(cur[j] + 1));
        }
        prev = cur;
    }
    prev[b.len()]
}

fn similarity(a: &str, b: &str) -> f64 {
    let longest = a.chars().count().max(b.chars().count());
    if longest == 0 { 1.0 } else { 1.0 - levenshtein(a, b) as f64 / longest as f64 }
}

// For each left record, the best right record above the threshold.
fn best_matches(left: &[&str], right: &[&str], threshold: f64) -> Vec<(usize, usize, f64)> {
    let right_norm: Vec<String> = right.iter().map(|r| normalise(r)).collect();
    left.iter()
        .enumerate()
        .filter_map(|(i, l)| {
            let l = normalise(l);
            right_norm
                .iter()
                .enumerate()
                .map(|(j, r)| (j, similarity(&l, r)))
                .max_by(|a, b| a.1.total_cmp(&b.1))
                .filter(|&(_, s)| s >= threshold)
                .map(|(j, s)| (i, j, s))
        })
        .collect()
}

fn main() {
    let gp_list = ["Dr. Aisha  Khan", "J. O'Neill", "Priya Raman"];
    let hospital = ["aisha khan", "John ONeill", "Priya Ramanathan", "Tom Hughes"];
    for (i, j, s) in best_matches(&gp_list, &hospital, 0.6) {
        println!("{:<18} ~ {:<18} {:.2}", gp_list[i], hospital[j], s);
    }
}
```

`normalise` strips punctuation, lowercases (Unicode-aware, via `char::to_lowercase`) and collapses repeated spaces, so `"Dr. Aisha  Khan"` and `"aisha khan"` become comparable. `best_matches` normalises the right-hand list once, then for each left record finds the highest similarity with `max_by` and drops it if it is below the threshold, returning index pairs that map straight back to rows in a DataFrame. The PyO3 wrapper adds input checks and releases the interpreter during the heavy work (it needs the `pyo3` crate and maturin, so it is not run here):

```rust
// Added to the same src/lib.rs as best_matches and the helpers above.
#[pyo3::pymodule]
mod linkage {
    use pyo3::exceptions::PyValueError;
    use pyo3::prelude::*;

    #[pyfunction]
    fn best_matches(py: Python<'_>, left: Vec<String>, right: Vec<String>, threshold: f64)
        -> PyResult<Vec<(usize, usize, f64)>> {
        if !(0.0..=1.0).contains(&threshold) {
            return Err(PyValueError::new_err("threshold must be between 0 and 1"));
        }
        // Other Python threads may run while Rust does the heavy lifting.
        Ok(py.detach(|| {
            let l: Vec<&str> = left.iter().map(String::as_str).collect();
            let r: Vec<&str> = right.iter().map(String::as_str).collect();
            crate::best_matches(&l, &r, threshold)
        }))
    }
}
```

### Common mistakes

**Indexing a string like a Python list.** Rust strings are UTF-8 bytes, so `s[0]` is not allowed:

```rust,check-fail
fn main() {
    let name = "kitten";
    let first = name[0]; // E0277: the type `str` cannot be indexed by `{integer}`
    println!("{first}");
}
```

Fix: `name.chars().next()`, or collect once with `let cs: Vec<char> = name.chars().collect();` and index `cs[0]`.

**Counting bytes instead of characters.** `"café".len()` is 5, because `é` takes two bytes. Use `.chars().count()` for lengths in similarity scores, or names with accents will score wrongly.

**Panicking instead of returning an error.** An `unwrap()` that fails inside a `#[pyfunction]` surfaces in Python as a `PanicException`, which callers do not expect and often do not catch. Validate inputs and return `PyResult` with a proper exception such as `PyValueError`.

### Go deeper

- [PyO3 user guide: Python modules](https://pyo3.rs/latest/module.html): the declarative `#[pymodule]` syntax.
- [PyO3 user guide: Python functions](https://pyo3.rs/latest/function.html): `#[pyfunction]` and its options.
- [PyO3 user guide: Error handling](https://pyo3.rs/latest/function/error-handling.html): turning `Err` into Python exceptions.
- [PyO3 user guide: Parallelism](https://pyo3.rs/latest/parallelism.html): `detach` and free-threaded Python.
@python
> 🐍 This replaces writing C extensions or Cython. You get C speed with Rust's safety, and `pip install` works the same for your users.
@quiz
? What does maturin do?
+ Builds a Rust crate into an installable Python package (wheel)
- Runs Python inside Rust
- Formats Rust code
= `maturin develop` installs into the current virtualenv.

? Which attribute exposes a Rust function to Python?
+ #[pyfunction]
- #[test]
- #[derive(Python)]
= Then register it in the #[pymodule].

? When is a Rust extension most worth it?
+ When a measured bottleneck is a Python loop that cannot be vectorised
- For every function
- For plotting
= Profile first.
@cards
Q: Two tools to build Python extensions in Rust?
A: PyO3 (bindings) and maturin (build and packaging).
Q: How do PyO3 errors reach Python?
A: A PyResult Err becomes a Python exception.
Q: Let other Python threads run during a long Rust call?
A: Release the GIL with `py.allow_threads(...)`.

### EXERCISE levenshtein | Edit distance (the core of Project 6) | tests | 15
@prompt
Implement `levenshtein(a: &str, b: &str) -> usize` (the minimum number of single-character inserts, deletes or substitutions to turn a into b) and `similarity(a: &str, b: &str) -> f64` = 1 − distance / max(length in characters), with similarity("", "") = 1.0. Work on `chars()`, not bytes. This is the function you will expose to Python in Project 6.
@starter
```rust
fn levenshtein(a: &str, b: &str) -> usize {
    0
}

fn similarity(a: &str, b: &str) -> f64 {
    0.0
}
```
@solution
```rust
fn levenshtein(a: &str, b: &str) -> usize {
    let b_chars: Vec<char> = b.chars().collect();
    let mut prev: Vec<usize> = (0..=b_chars.len()).collect();
    for (i, ca) in a.chars().enumerate() {
        let mut cur = vec![i + 1];
        for (j, cb) in b_chars.iter().enumerate() {
            let cost = if ca == *cb { 0 } else { 1 };
            cur.push((prev[j] + cost).min(prev[j + 1] + 1).min(cur[j] + 1));
        }
        prev = cur;
    }
    prev[b_chars.len()]
}

fn similarity(a: &str, b: &str) -> f64 {
    let longest = a.chars().count().max(b.chars().count());
    if longest == 0 {
        return 1.0;
    }
    1.0 - levenshtein(a, b) as f64 / longest as f64
}
```
@tests
classic :: assert_eq!(levenshtein("kitten", "sitting"), 3);
same :: assert_eq!(levenshtein("rust", "rust"), 0);
empty :: assert_eq!(levenshtein("", "abc"), 3);
unicode :: assert_eq!(levenshtein("café", "cafe"), 1);
similarity :: assert_eq!(similarity("smith", "smyth"), 0.8);
both empty :: assert_eq!(similarity("", ""), 1.0);
@rules
has chars\(\) :: Compare characters with .chars(), not bytes, so é counts as one.
not as_bytes|\.bytes\(\) :: Work on chars, not bytes.
@hints
- Keep only two rows of the dynamic-programming table: prev and cur.
- cur[j + 1] = min(prev[j] + cost, prev[j + 1] + 1, cur[j] + 1)
