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

- A **crate** is one compilation unit: a binary (has `main`) or a library.
- A **package** is a folder with a `Cargo.toml` that builds one or more crates.
- A **module** is a named section inside a crate, used to organise code and control privacy.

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

Everything is **private by default**. `pub` makes an item visible to the parent module. A private helper like `square` can be changed freely later, because nothing outside depends on it.

In a real project each module usually gets its own file: `mod geometry;` in `main.rs` tells Cargo to load `src/geometry.rs`.

## Dependencies

```text
# Cargo.toml
[dependencies]
serde = { version = "1", features = ["derive"] }
csv = "1.3"
```

Or from the terminal: `cargo add csv`. `"1.3"` means "1.3 or any newer 1.x", following **semantic versioning**: the first number changes only when something breaks. `Cargo.lock` records the exact versions used, so builds are repeatable. Commit it for applications.

Find crates on [crates.io](https://crates.io) and their documentation on [docs.rs](https://docs.rs). Look at downloads, recent releases and who maintains it before adding one.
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

Run `cargo test`. Every `#[test]` function runs; it passes if it does not panic. `assert!(cond)`, `assert_eq!(a, b)` and `assert_ne!(a, b)` panic with a helpful message when the check fails.

- **Integration tests** live in a `tests/` folder and use your crate like an outside user would.
- **Doc tests**: code examples in `///` documentation comments are compiled and run by `cargo test`, so your docs can never go stale.

This app's checker works the same way: it adds hidden assertions to your code and reports which ones panicked.

## Debug vs Display

- `{:?}` uses **Debug**: for developers. Usually derived.
- `{}` uses **Display**: for users. You write it yourself, because only you know how your type should read.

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

Implementing Display also gives you `.to_string()` for free.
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

Without generics you would write `largest_i32`, `largest_f64`, `largest_char`... With a **type parameter** `T`:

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

`T: PartialOrd + Copy` is a **trait bound**: "T can be any type, as long as it can be compared with > and copied". Without the bound, the compiler would refuse `x > best`, because not every type can be compared.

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

You have already used generic types: `Vec<T>`, `Option<T>`, `Result<T, E>`, `HashMap<K, V>`.

## Zero cost

The compiler generates a separate copy of `largest` for each type you use it with (**monomorphisation**). Generic code runs exactly as fast as hand-written code for each type.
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

## Using traits as parameters

```rust
fn notify(item: &impl Summary) {          // any type that implements Summary
    println!("Breaking! {}", item.summarize());
}
// the same thing, written with a generic:
fn notify2<T: Summary>(item: &T) { }
```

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

The **orphan rule**: you can implement a trait for a type only if your crate owns the trait or the type. That stops two libraries from defining conflicting implementations.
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

A `Vec<T>` holds one type. To hold "anything that implements Shape", store **trait objects**:

```rust
trait Shape { fn area(&self) -> f64; }
struct Square(f64);
struct Circle(f64);
impl Shape for Square { fn area(&self) -> f64 { self.0 * self.0 } }
impl Shape for Circle { fn area(&self) -> f64 { 3.14159 * self.0 * self.0 } }

let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Square(2.0)), Box::new(Circle(1.0))];
let total: f64 = shapes.iter().map(|s| s.area()).sum();
```

`Box<dyn Shape>` is a pointer to some value on the heap plus a table of its methods (a **vtable**). Calling `area` looks the method up at runtime: **dynamic dispatch**. Generics use **static dispatch**: the exact method is known at compile time, so it can be inlined and is a bit faster, but you need one concrete type per use. Rule of thumb: generics by default; `dyn` when you need a mixed collection or want smaller compiled code.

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

Implement `From`; you get `Into` automatically. `?` uses `From` to convert error types, which is why custom errors often implement `From<std::io::Error>`.

## Associated types

Some traits have a type slot filled in by each implementation. The most important is `Iterator`:

```rust
trait Iterator {
    type Item;                       // each iterator says what it yields
    fn next(&mut self) -> Option<Self::Item>;
}
```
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

The returned reference points into either `a` or `b`. The compiler checks each function on its own, so it needs to know: how long is the result valid for? The signature must say.

## Lifetime parameters

```rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}
```

`'a` (say "tick a") is a **lifetime parameter**: a name for "some region of the program". This signature promises: "the result lives at least as long as the shorter-lived of `a` and `b`". Annotations do not change how long anything lives. They describe relationships, so the compiler can check every caller:

```rust
let outer = String::from("long string");
let result;
{
    let inner = String::from("xyz");
    result = longest(outer.as_str(), inner.as_str());
}                                   // inner dropped here
println!("{result}");               // error: inner does not live long enough
```

## Elision: when you do not need to write them

Most functions need no annotations because of three **elision rules**:

1. Each reference parameter gets its own lifetime.
2. If there is exactly one input lifetime, the output gets it: `fn first(s: &str) -> &str` is fine.
3. In a method with `&self`, the output gets `self`'s lifetime.

You only write lifetimes when these rules cannot decide, like `longest` with two inputs.

## References in structs

```rust
struct Excerpt<'a> {
    text: &'a str,
}
```

An `Excerpt` cannot outlive the text it borrows. Holding borrowed slices instead of owned Strings is how fast parsers avoid copying data.

## 'static

`&'static str` lives for the whole program. String literals are `'static` because they are stored in the binary. Do not add `'static` to silence an error; usually the fix is to return an owned `String` instead.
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
