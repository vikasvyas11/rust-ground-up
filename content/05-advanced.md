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

`|args| body` is a **closure**. Unlike a normal `fn`, a closure can use variables from where it was created:

```rust
let threshold = 37.5;
let is_fever = |t: f64| t > threshold;   // captures threshold
let readings = vec![36.6, 38.1, 37.0];
let fevers: Vec<f64> = readings.into_iter().filter(|&t| is_fever(t)).collect();
```

## Three ways to capture: Fn, FnMut, FnOnce

The compiler picks the least powerful one that works:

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

`move` forces a closure to take ownership of what it uses. You need it when the closure outlives the current function, for example when it runs on another thread.

## Taking and returning closures

```rust
fn apply_twice<F: Fn(i32) -> i32>(f: F, x: i32) -> i32 { f(f(x)) }

fn make_multiplier(k: i32) -> impl Fn(i32) -> i32 {
    move |x| x * k
}

let triple = make_multiplier(3);
apply_twice(triple, 2); // 18
```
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

Adapters like `map` and `filter` are **lazy**: nothing happens until a **consumer** (`collect`, `sum`, `count`, `for`) pulls items through. The compiler fuses the chain into one tight loop with no temporary arrays, as fast as a hand-written `for` loop.

## Three ways to start

- `v.iter()` yields `&T` (borrow).
- `v.iter_mut()` yields `&mut T` (change in place).
- `v.into_iter()` yields `T` (consumes the collection).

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

Collecting into other types:

```rust
let words = vec!["a", "b", "a"];
let set: std::collections::HashSet<_> = words.iter().collect();
let joined: String = words.iter().map(|w| w.to_uppercase()).collect::<Vec<_>>().join("-");
let parsed: Result<Vec<i32>, _> = ["1", "2", "x"].iter().map(|s| s.parse::<i32>()).collect(); // Err: stops at "x"
```

That last line is a favourite: collecting an iterator of `Result`s into a `Result<Vec<_>>` gives the first error, or all the values.

> 💡 The `|&&x|` patterns appear because `iter()` gives `&i32` and `filter` passes a reference to that. If the ampersands confuse you, write `|x| **x > 2` or use `.copied()` first: `v.iter().copied().filter(|x| x % 2 == 0)`.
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

and for trait objects (`Box<dyn Trait>`, module 11).

## Rc<T>: several owners

Sometimes data really has several owners, like a node in a graph that many edges point to. `Rc` ("reference counted") keeps a count of owners and frees the value when the last one goes away.

```rust
use std::rc::Rc;
let shared = Rc::new(String::from("config"));
let a = Rc::clone(&shared);   // cheap: only bumps the count
println!("{}", Rc::strong_count(&shared)); // 2
```

`Rc` only gives shared (read-only) access, and only works within one thread. The thread-safe version is `Arc`.

## RefCell<T>: borrow rules checked while running

`RefCell` lets you mutate data through a shared reference ("interior mutability"). It enforces the same rules (many readers or one writer), but at runtime: break them and the program panics.

```rust
use std::cell::RefCell;
let log = RefCell::new(Vec::new());
log.borrow_mut().push("started");
println!("{}", log.borrow().len());
```

`Rc<RefCell<T>>` is a common pattern for shared, changeable data in single-threaded code. Reach for it only after simpler ownership has failed: it moves error detection from compile time to run time.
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

`thread::spawn` runs a closure on a new operating-system thread. `join()` waits for it and gives back its result.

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

`mpsc` means multiple producers, single consumer.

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

`Arc` shares ownership across threads; `Mutex` makes sure only one thread at a time touches the value.

## Send and Sync

Two marker traits make this safe:

- **Send**: a value may be moved to another thread.
- **Sync**: a value may be referenced from several threads at once.

`Rc` is neither, so trying to send an `Rc` to a thread is a **compile** error. This is what "fearless concurrency" means: a whole class of bugs (data races) cannot compile.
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

**serde** (serialise/deserialise) is Rust's standard way to convert data to and from formats: JSON (`serde_json`), CSV (`csv`), TOML, YAML, Parquet metadata and more. You describe the shape once:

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

Bad input gives a clear `Err` saying which field was wrong, instead of a half-filled object. `r#"..."#` is a **raw string**: quotes inside need no escaping.

Try the runnable example below: the Rust Playground includes serde and serde_json.

## Parsing by hand

Not everything needs a library. Many interview tasks are "parse this small format". The pattern: split, trim, parse each piece with `?`, collect errors into your own enum (module 9).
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

A web server spends most of its time **waiting**: for the network, the database, another service. One thread per request wastes memory while waiting. `async` code lets one thread juggle thousands of waiting tasks.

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

Async helps with lots of waiting (I/O). It does not make CPU-heavy work faster; use threads or rayon for that.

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

Handlers are plain async functions. **Extractors** like `Path`, `Query` and `Json` pull typed data out of the request, and serde turns your structs into JSON responses. Path syntax: Axum 0.8 uses `{id}`; older tutorials (0.7 and before) use `:id`.

You will build this properly in Project 5, with SQLite, tests and Docker.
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

## Why Polars is fast

1. **Columnar**: each column is stored as one contiguous Arrow array, which the CPU can stream through and process with SIMD instructions.
2. **Lazy**: you describe the whole query; Polars builds a plan, pushes filters down, reads only the needed columns, then runs it.
3. **Parallel**: work is split across all cores automatically, without the GIL.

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
    let out = LazyCsvReader::new("ae_attendances.csv")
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

The Rust API mirrors the Python one closely, because the Python package is a thin wrapper around the Rust crate. The exact method names move between Polars versions, so check [docs.pola.rs](https://docs.pola.rs) for the version in your Cargo.toml.

> 💡 Polars is too large for the online Playground. Run this lesson's code locally with `cargo add polars --features lazy,csv`.

## Where each language fits

Use Python for exploration, notebooks, ML training and glue. Reach for Rust when a step is a proven bottleneck, must run as a fast standalone tool or service, or must be safe and predictable in production. Project 6 combines them.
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

Write the slow inner loop in Rust, keep everything else in Python. **PyO3** provides the bindings and **maturin** builds them into a normal Python package (a wheel).

```text
pip install maturin
maturin new --bindings pyo3 fastsim
cd fastsim
```

```rust
// src/lib.rs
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

#[pymodule]
fn fastsim(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(levenshtein, m)?)?;
    Ok(())
}
```

```text
maturin develop --release     # builds and installs into your active virtualenv
python -c "import fastsim; print(fastsim.levenshtein('kitten', 'sitting'))"   # 3
```

PyO3 converts types for you: `&str` from a Python str, `Vec<f64>` from a list, `Option<T>` from None, and `PyResult` errors become Python exceptions. The `#[pymodule]` signature above is the current (0.21+) "Bound" API; older tutorials show `_py: Python, m: &PyModule`.

## Is it worth it?

Measure first. An extension pays off when a pure-Python loop dominates the runtime and cannot be vectorised with NumPy or Polars: string similarity, custom simulations, parsers, graph walks. Release the GIL inside long Rust calls (`py.allow_threads(...)`) to let Python threads run in parallel.

> 🦀 Record-linkage libraries spend most of their time comparing strings. Project 6 has you build exactly this: a Rust string-similarity extension, benchmarked against pure Python.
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
