# MODULE m04 | Ownership | Rust's central idea: every value has one owner, and memory is freed when the owner goes away.
@icon 🧠
@skills
- Explain ownership, moves, Copy and Clone in an interview, with a stack/heap drawing.
- Diagnose E0382 (use after move) and choose between borrowing, cloning and restructuring.
- Reason about when memory is freed (RAII / Drop), a core systems-programming skill.
@practice
- brownBook
- rustlings

## LESSON m04-l1 | Stack, heap and scope
@videos fcc:Ownership, v:lgrOwnership
@goals
- Describe the stack and the heap and what lives where.
- Explain scope and when a value is dropped.
@body
## Two places for data

Every value your program creates has to sit somewhere in memory while it is in use. Rust gives it one of two homes, and knowing which one is the key to everything in this module.

**The stack** works like a pile of plates in a canteen. When a function starts, a new plate (a **frame**) goes on top, holding that function's local variables. When the function returns, its plate comes off and everything on it disappears at once. Nobody has to search for anything or tidy up, which makes the stack extremely fast. The catch: the compiler must know the exact size of every value on a plate before the program runs. An `i32` is always 4 bytes, an `f64` 8 bytes, a `bool` 1 byte, so they fit.

**The heap** is a big shared storeroom for data whose size is only known while the program runs, or that has to outlive the function that made it: a line of a CSV file, a list of readings that keeps growing, text a user types. Getting space there (**allocating**) means asking the memory allocator for a free block, which is slower. And every block taken must be handed back (**freed**) exactly once, when nobody needs it any more.

[[viz:stack-heap]]

A `String` uses both. On the stack sits a small, fixed-size **handle** of three numbers: a pointer to the text, the current length and the capacity (how much room has been reserved). The characters themselves live in a block on the heap. Keep this picture in your head: a little box on the stack with an arrow into the heap. Most of ownership is about that arrow.

## Who frees heap memory?

Freeing heap memory at the right moment is one of the oldest problems in programming. Languages have taken three routes:

- **Manual (C, C++ without helpers).** You call `free` yourself. Forget it and memory leaks until the program dies; do it twice, or use the block after freeing it, and you get crashes and security holes. A large share of serious security bugs in big C and C++ codebases come from exactly this.
- **Garbage collection (Python, Java, Go, JavaScript).** The runtime tracks which objects are still reachable and cleans up the rest in the background. It is safe and easy, but you pay with extra memory, occasional pauses and no say over *when* cleanup happens.
- **Ownership (Rust).** Every heap block has exactly one owner. The compiler works out, while compiling, the exact point where that owner stops existing, and inserts the cleanup there. No garbage collector runs, and you never write `free`.

That third route is why Rust can be as fast as C while being as memory-safe as Python, and why companies use it for databases, data engines and services that must not crash.

## Scope

A **scope** is the stretch of code where a name is valid: from the line that declares it down to the closing `}` of the block it lives in. Functions, `if` bodies, loops and bare `{ ... }` blocks each make one.

[[viz:drop-scope]]

When execution reaches the end of a variable's scope, Rust **drops** the value: it runs the value's cleanup code (the `Drop` trait) and frees any heap memory it owns. If several variables end at the same brace, they are dropped in reverse order of creation, newest first, like plates coming off the pile.

This "cleanup at the closing brace" idea goes far beyond memory. Files close themselves, network connections shut, locks unlock, temporary directories delete themselves, all at a brace you can point to. The C++ world calls the pattern **RAII** (resource acquisition is initialisation); in Rust it is simply how every type behaves.

## The three ownership rules

1. Each value has exactly one **owner**, the variable (or struct field, or collection) that holds it.
2. There is only one owner at a time.
3. When the owner goes out of scope, the value is dropped.

Read them twice. Moves, clones, borrowing and lifetimes all follow from these three lines, and the compiler checks them for you on every build.

### In real code

```rust,check
// A pipeline with named stages. Each Stage prints when it starts and,
// thanks to Drop, when its scope ends: you can watch Rust free things.
struct Stage {
    name: &'static str,
}

impl Stage {
    fn start(name: &'static str) -> Stage {
        println!("> start {name}");
        Stage { name }
    }
}

impl Drop for Stage {
    fn drop(&mut self) {
        println!("< end   {}", self.name);
    }
}

// Turns "21.5, 22.0, bad, 23.25" into numbers, skipping anything unreadable.
fn parse_readings(raw: &str) -> Vec<f64> {
    let _stage = Stage::start("parse");
    let mut values = Vec::new(); // a growable list on the heap (module 8)
    for part in raw.split(',') {
        if let Ok(v) = part.trim().parse::<f64>() {
            values.push(v);
        }
    }
    values // ownership of the list goes to the caller; _stage is dropped here
}

fn main() {
    let _job = Stage::start("job");
    let raw = String::from("21.5, 22.0, bad, 23.25"); // text on the heap, owned by raw

    let mean = {
        let readings = parse_readings(&raw); // readings now owns the list
        let _stage = Stage::start("summarise");
        let mut total = 0.0;
        for i in 0..readings.len() {
            total += readings[i];
        }
        total / readings.len() as f64
    }; // _stage dropped first, then readings: the list's heap block is freed

    println!("mean = {mean:.2}");
} // raw's text is freed, then _job is dropped last
```

`Stage` is a tiny struct (module 6) that implements `Drop`, so it announces its own end. Run it and the output shows the order: `parse` ends as soon as `parse_readings` returns, `summarise` ends at the inner closing brace before `readings` is freed, and `job` ends last because it was created first. Notice that `parse_readings` builds a list and hands it back; the list is not freed at the function's end because its ownership moved to `readings`. Real services use the same trick for timing spans, database transactions and lock guards.

### Common mistakes

**Using a name after its block has ended (E0425).** A variable declared inside `{ }` does not exist below the brace.

```rust,check-fail
fn main() {
    {
        let threshold = 30.0;
        println!("inside: {threshold}");
    }
    println!("outside: {threshold}"); // error[E0425]: cannot find value `threshold` in this scope
}
```

Fix: declare `threshold` in the outer block, before the inner one, if both places need it.

**Keeping a reference to something that is about to be dropped (E0597).** Rust will not let a reference outlive its owner.

```rust,check-fail
fn main() {
    let label: &String;
    {
        let reading = String::from("21.5 C");
        label = &reading; // error[E0597]: `reading` does not live long enough
    } // reading is dropped here, so label would point at freed memory
    println!("{label}");
}
```

Fix: move the owner out to the outer scope, or hand over the value itself (`let label = reading;` inside the block, with `label` declared as a `String`).

**Writing `let _ = ...` for a guard.** It compiles, but `_` binds nothing, so the value is dropped on that very line. Use a named binding such as `_stage` when you want a value to live until the end of the block.

### Go deeper

- [The Rust Book 4.1: The Stack and the Heap](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html#the-stack-and-the-heap)
- [The Rust Book 4.1: Ownership Rules and Variable Scope](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html#ownership-rules)
- [Rust by Example: RAII](https://doc.rust-lang.org/rust-by-example/scope/raii.html)
- [std docs: the Drop trait](https://doc.rust-lang.org/std/ops/trait.Drop.html)
@python
> 🐍 Python counts references to each object and a garbage collector cleans up cycles. You never think about it, and you also cannot predict exactly when memory is freed. Rust frees it at a closing brace you can point to.
@quiz
? Where does the text of `String::from("hello")` live?
- On the stack
+ On the heap, with a small handle on the stack
- Inside the binary file
= A String can grow, so its bytes go on the heap.

? When is a value dropped?
- When the garbage collector runs
+ When its owner goes out of scope
- Never
= Rule 3 of ownership.

? Which is true of the stack?
+ It is fast and needs sizes known at compile time
- It can hold values of any size
- You must free it by hand
= Frames are pushed and popped as functions start and end.
@cards
Q: The three ownership rules?
A: One owner per value; one owner at a time; value dropped when owner goes out of scope.
Q: What does a String keep on the stack?
A: Pointer, length and capacity. The text is on the heap.
Q: What is RAII / Drop in one line?
A: Cleanup happens automatically when a value's owner goes out of scope.

### EXERCISE scope-predict | Predict the scope | stdout | 6
@prompt
Fix the program so it compiles and prints:

```text
inner: 2
outer: 1
```

The variable `inner` is used outside the block where it lives. Move that line, do not delete it.
@starter
```rust
fn main() {
    let outer = 1;
    {
        let inner = 2;
    }
    println!("inner: {inner}");
    println!("outer: {outer}");
}
```
@solution
```rust
fn main() {
    let outer = 1;
    {
        let inner = 2;
        println!("inner: {inner}");
    }
    println!("outer: {outer}");
}
```
@expected
```text
inner: 2
outer: 1
```
@rules
count let\s+inner >= 1 :: Keep the inner variable.
count let\s+inner <= 1 :: Move the println! into the block instead of creating inner a second time.
not println!\("inner: 2"\) :: Print the variable {inner}, not typed text.
@hints
- `inner` stops existing at the closing brace of its block.

## LESSON m04-l2 | Move, clone and copy
@ownvideo videos/move-clone-copy | Move, clone and copy | 91
@videos fcc:Ownership, v:lgrOwnership
@goals
- Predict when assigning or passing a value moves it.
- Use clone when you really need two copies.
- Know which types are Copy.
- Pass ownership into and out of functions.
@body
## Assignment moves

[[viz:ownership-move]]

`let s2 = s1;` looks like copying, but for a heap type such as `String` it is a hand-over. Rust copies the small stack handle (pointer, length, capacity) into `s2` and leaves the heap text exactly where it is. Now two handles point at one block of text. If both stayed valid, both would try to free that block at the end of the scope: a **double free**, one of the classic ways C programs corrupt memory.

Rust's answer is simple: ownership **moves** to `s2`, and from that line on the compiler treats `s1` as empty. Using it is a compile error, **E0382: borrow of moved value**. Nothing happens at run time; no text is copied and no flag is checked. The move is pure bookkeeping inside the compiler, which is why it costs nothing.

A useful way to say it out loud: "`s1` gave its text to `s2`". The text did not move; the responsibility for freeing it did.

## Clone when you mean it

[[viz:ownership-clone]]

When you truly need two independent copies, ask for one with `.clone()`. It allocates a fresh heap block and copies every byte across, so `s1` and `s2` each own their own text and each is freed separately.

That can be expensive: cloning a 2 GB batch of records copies 2 GB. So Rust never clones behind your back; it makes you write it. In code review, `.clone()` is a small flag that asks "does this really need its own copy, or could it borrow?" Sometimes the answer is yes (you keep an untouched original for an audit log), and that is fine. Clone on purpose, not to silence the compiler.

## Copy types

[[viz:ownership-copy]]

Some types are so small and simple that copying them is as cheap as moving them: `i32`, `u64`, `f64`, `bool`, `char`, and tuples or arrays made only of those. They live entirely on the stack, own nothing on the heap, and implement the **Copy** trait. For them, `let b = a;` duplicates the bits and **both** variables stay valid, because there is nothing to free twice.

A quick test: if a type owns heap memory (`String`, `Vec`, most structs containing them), it moves. If it is a plain number-like value, it copies.

## Functions take ownership too

```rust
fn shout(s: String) -> String {
    let mut s = s;
    s.push_str("!");
    s                      // give ownership back
}

fn main() {
    let word = String::from("hi");
    let word = shout(word); // moved in, moved back out
    println!("{word}");     // hi!
}
```

Passing a value into a function works exactly like assignment: a `String` argument moves into the parameter, and an `i32` argument is copied. Returning a value moves it out to the caller. If a function takes ownership and does not hand the value back, the value is dropped when the function ends.

Passing ownership in and back out works, but it gets tiring fast: imagine returning every input from every function just so the caller can keep using it. That is the motivation for the next module, **borrowing**, where a function can use a value without owning it.

### In real code

```rust,check
// Cleaning sensor metadata before it goes into a report.
// Vec is Rust's growable list (module 8); here we only move it around.

fn clean_name(raw: String) -> String {
    // trim and to_lowercase build a brand-new String;
    // raw is dropped when this function returns
    raw.trim().to_lowercase()
}

fn peak(readings: Vec<f64>) -> (Vec<f64>, f64) {
    let mut max = readings[0];
    for i in 1..readings.len() {
        let r = readings[i]; // f64 is Copy: this copies the number out
        if r > max {
            max = r;
        }
    }
    (readings, max) // hand the list back, together with the answer
}

fn main() {
    let raw = String::from("  Thermo-07 Lab B ");
    let name = clean_name(raw); // raw moves in, a clean String comes back
    // println!("{raw}");       // would be E0382: raw has been moved

    let readings = vec![21.5, 22.0, 23.25, 22.75];
    let (readings, max) = peak(readings); // moved in, moved back out
    let limit = max; // Copy: max is still usable afterwards
    println!("{name}: peak {max} (alert limit {limit})");

    let archive = readings.clone(); // a deliberate second copy for the audit trail
    let mut live = readings; // move: the live buffer takes over the original
    live.push(24.0);
    println!("live has {} readings, archive has {}", live.len(), archive.len());
}
```

`clean_name` consumes its input and returns a new `String`, a common shape for "transform this value" functions. `peak` shows the awkward pattern of moving a list in and back out; next module you will replace it with a borrow. The last three lines are the honest use of `clone`: the archive must stay as it was while the live list keeps changing, so two copies are genuinely needed. And `max` is an `f64`, so assigning it to `limit` copies it and both stay usable.

### Common mistakes

**Using a value after passing it to a function (E0382).**

```rust,check-fail
fn log_line(line: String) {
    println!("LOG {line}");
}

fn main() {
    let line = String::from("temp=21.5");
    log_line(line);
    println!("{line}"); // error[E0382]: borrow of moved value: `line`
}
```

Fix: if the function only reads the text, let it borrow (`fn log_line(line: &str)` and call `log_line(&line)`, next module). If it really must own a copy, call `log_line(line.clone())`.

**Moving inside a loop (E0382, "value moved here, in previous iteration of loop").** If a loop body moves a `String` into a function, the first pass uses it up and the second pass has nothing left. Clone it inside the loop, or better, change the function to borrow.

**Moving out of a list by index (E0507).**

```rust,check-fail
fn main() {
    let names = vec![String::from("lab-a"), String::from("lab-b")];
    let first = names[0]; // error[E0507]: cannot move out of index of `Vec<String>`
    println!("{first}");
}
```

Taking the `String` out would leave a hole in the list, so Rust refuses. Fix: borrow it with `let first = &names[0];`, or take a copy with `names[0].clone()`. With a `Vec<f64>` the same line is fine, because `f64` is Copy.

### Go deeper

- [The Rust Book 4.1: Variables and Data Interacting with Move](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html#variables-and-data-interacting-with-move)
- [The Rust Book 4.1: Stack-Only Data: Copy](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html#stack-only-data-copy)
- [std docs: the Copy trait, and how it differs from Clone](https://doc.rust-lang.org/std/marker/trait.Copy.html)
- [Rust by Example: Ownership and moves](https://doc.rust-lang.org/rust-by-example/scope/move.html)
@python
> 🐍 In Python, `b = a` makes two names for one object, and both can still be used. In Rust, `let b = a;` for a heap type moves it, and `a` can no longer be used. This is the single biggest mental shift coming from Python.
@quiz
? Does this compile?
```rust
let a = String::from("x");
let b = a;
println!("{a}");
```
- Yes, prints x
+ No: a was moved into b (E0382)
- Yes, prints nothing
= Assigning a String moves ownership.

? Does this compile?
```rust
let a = 5;
let b = a;
println!("{a} {b}");
```
+ Yes: i32 is Copy
- No: a was moved
= Copy types are duplicated, not moved.

? What happens to a String passed into a function that does not return it?
- It is copied back automatically
+ It is dropped when the function ends
- It leaks
= Ownership moved into the parameter, whose scope is the function body.
@cards
Q: What is E0382?
A: Use (or borrow) of a value after it was moved.
Q: Which common types are Copy?
A: Integers, floats, bool, char, and tuples/arrays of Copy types.
Q: Why can't both s1 and s2 stay valid after `let s2 = s1;` for a String?
A: Both would free the same heap memory: a double free.

### EXERCISE fix-move | Fix the use after move | stdout | 8
@prompt
This program fails with E0382. Fix it with `.clone()` so that it prints:

```text
original: data.csv
backup: data.csv
```
@starter
```rust
fn main() {
    let original = String::from("data.csv");
    let backup = original;
    println!("original: {original}");
    println!("backup: {backup}");
}
```
@solution
```rust
fn main() {
    let original = String::from("data.csv");
    let backup = original.clone();
    println!("original: {original}");
    println!("backup: {backup}");
}
```
@expected
```text
original: data.csv
backup: data.csv
```
@rules
has \.clone\(\) :: Make backup a deep copy with .clone().
count String::from <= 1 :: Copy the existing String with .clone() rather than building a second one.
@wrong
```rust
fn main() {
    let original = String::from("data.csv");
    let backup = String::from("data.csv");
    println!("original: {original}");
    println!("backup: {backup}");
}
```
@hints
- Make backup a deep copy instead of a move.

### EXERCISE give-back | Ownership in and out | tests | 8
@prompt
Write `with_extension(name: String) -> String` that takes ownership of a file name, adds `.csv` to the end, and gives it back. Use `push_str`, which needs a mutable String.
@starter
```rust
fn with_extension(name: String) -> String {
    name
}
```
@solution
```rust
fn with_extension(name: String) -> String {
    let mut name = name;
    name.push_str(".csv");
    name
}
```
@tests
adds extension :: assert_eq!(with_extension(String::from("sales")), "sales.csv");
empty name :: assert_eq!(with_extension(String::new()), ".csv");
@rules
has push_str :: Add .csv with push_str on a mutable String.
not format! :: format! makes a new String; this exercise practises changing the one you own with push_str.
@hints
- Shadow the parameter as mutable: let mut name = name;
- You can also write the parameter as `mut name: String`.

# MODULE m05 | Borrowing, references and slices | Use values without taking ownership, safely, with the borrow checker.
@icon 🔗
@skills
- State the borrowing rules and why they prevent data races at compile time.
- Write functions that take &T / &mut T / &str instead of owned values (idiomatic APIs).
- Use slices for zero-copy views into strings and arrays, a key performance tool.
@practice
- brownBook
- rustlings

## LESSON m05-l1 | References and the borrowing rules
@videos fcc:Borrowing
@goals
- Borrow with & and &mut.
- State the two borrowing rules.
- Fix common borrow checker errors.
@body
## Borrowing instead of owning

```rust
fn length(s: &String) -> usize {
    s.len()
}

fn main() {
    let name = String::from("Ferris");
    let n = length(&name);  // lend it
    println!("{name} has {n} letters"); // name still valid
}
```

`&name` creates a **reference**: a value that points at `name` and lets you use it without owning it. Making one is called **borrowing**, and the word fits well. You lend a colleague your book; they can read it, but it is still yours, and they must hand it back before you throw it away.

In memory, a reference is just an address on the stack pointing at the owner's handle. Nothing on the heap is copied. When `length` returns, its parameter `s` goes out of scope, but because `s` never owned the String, nothing is dropped. `name` is still the owner and is freed at the end of `main` as usual.

So the ownership picture from module 4 gains a second kind of arrow: an **owner** arrow (exactly one, responsible for freeing) and any number of **borrow** arrows (temporary, never free anything).

## Mutable references

```rust
fn add_world(s: &mut String) {
    s.push_str(", world");
}

fn main() {
    let mut greeting = String::from("hello");
    add_world(&mut greeting);
    println!("{greeting}"); // hello, world
}
```

A plain `&` reference is read-only. To let a function change the value, lend it with `&mut`. Three things must line up: the owner is declared `let mut`, the call site writes `&mut greeting`, and the parameter type is `&mut String`. That repetition is deliberate. Anyone reading the call can see, without opening the function, that `greeting` may come back changed.

## The two rules

[[viz:borrow]]

At any moment, for a given value you may have **either**:

1. any number of shared references `&T`, **or**
2. exactly one mutable reference `&mut T`,

and references must always point to valid data (no **dangling** references).

The short version to remember: **many readers or one writer, never both**. Think of a shared spreadsheet. Ten people can read it at once with no trouble. One person can edit it. But if someone edits while others are reading, the readers may see half-finished rows. Rust forbids that situation at compile time, inside one function and across threads, which is why a whole class of bugs (data races, iterator invalidation, "the list changed while I was looping over it") simply cannot happen in safe Rust.

```rust
let mut v = String::from("a");
let r1 = &v;
let r2 = &mut v;   // error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable
println!("{r1}");
```

A borrow lasts until its **last use**, not until the end of the block. Move `println!("{r1}")` above `let r2` and it compiles: the reader has finished before the writer starts. This is called **non-lexical lifetimes**, and it means the compiler is far less fussy than it looks at first. Most borrow errors are fixed by reordering lines so each reader is done before a writer begins.

## No dangling references

```rust
fn dangle() -> &String {     // error: missing lifetime specifier
    let s = String::from("x");
    &s                       // s is dropped here, so the reference would point at freed memory
}
```

`s` is owned by the function, so it is dropped when the function ends. A reference to it would point at freed memory: the famous **use-after-free** bug. Rust refuses to compile it. The fix is to return the `String` itself, moving ownership to the caller. Module 12 (lifetimes) explains the exact wording of the error.

### In real code

```rust,check
// Validating a batch of temperature readings, then fixing outliers in place.
// &[f64] is a borrowed view of a list (next lesson); &mut [f64] lets us change it.

fn mean(readings: &[f64]) -> f64 {
    // reads only: a shared borrow
    let mut total = 0.0;
    for r in readings {
        total += *r; // *r reads the number behind the reference
    }
    total / readings.len() as f64
}

fn clamp_outliers(readings: &mut [f64], low: f64, high: f64) -> usize {
    // may change: an exclusive borrow
    let mut fixed = 0;
    for r in readings.iter_mut() {
        if *r < low {
            *r = low;
            fixed += 1;
        } else if *r > high {
            *r = high;
            fixed += 1;
        }
    }
    fixed
}

fn report(label: &str, readings: &[f64]) {
    println!("{label:>5}: n={} mean={:.2}", readings.len(), mean(readings));
}

fn main() {
    let mut readings = vec![21.5, 22.0, -999.0, 23.5, 140.0, 22.5];

    report("raw", &readings); // many readers are fine...
    let before = mean(&readings);

    let fixed = clamp_outliers(&mut readings, 15.0, 35.0); // ...then one writer

    report("clean", &readings);
    println!("fixed {fixed} readings; mean was {before:.2}");
}
```

The function signatures tell the whole story: `mean` and `report` take `&[f64]`, so they promise to only read; `clamp_outliers` takes `&mut [f64]`, so it may change values in place without copying the list. In `main` the readers all finish before the writer starts, and the writer finishes before the final `report` reads again, so the borrow checker is happy. `readings` stays the single owner throughout. The `-999.0` and `140.0` are the kind of sentinel and glitch values real sensor feeds are full of.

### Common mistakes

**Holding a reference into a list while changing the list (E0502).**

```rust,check-fail
fn main() {
    let mut readings = vec![21.5, 22.0];
    let first = &readings[0];
    readings.push(23.0); // error[E0502]: cannot borrow `readings` as mutable because it is also borrowed as immutable
    println!("first = {first}");
}
```

This is not the compiler being pedantic: `push` may need a bigger heap block, move every number there and free the old one, leaving `first` pointing at freed memory. Fix: copy the value out (`let first = readings[0];`, fine because `f64` is Copy), or use `first` before the `push`.

**Two writers at once (E0499).** `let a = &mut s; let b = &mut s;` followed by using both gives "cannot borrow `s` as mutable more than once at a time". Finish with `a` before creating `b`, or do both changes through one reference.

**Borrowing mutably from a non-`mut` variable (E0596).** `let v = vec![1.0]; clamp_outliers(&mut v, ...)` fails with "cannot borrow `v` as mutable, as it is not declared as mutable". Fix: `let mut v = ...`.

### Go deeper

- [The Rust Book 4.2: References and Borrowing](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html), including mutable references, dangling references and the rules of references
- [Rust by Example: Borrowing](https://doc.rust-lang.org/rust-by-example/scope/borrow.html)
- [Rust by Example: Aliasing (shared and mutable borrows together)](https://doc.rust-lang.org/rust-by-example/scope/borrow/alias.html)
@python
> 🐍 Python passes references to objects everywhere, and any function may change a list you pass it. In Rust, a function signature tells you: `&T` means "I will only read it", `&mut T` means "I may change it", `T` means "give it to me".
@quiz
? How many `&mut` references to one value can be alive at once?
- Any number
+ One
- Two
= One writer at a time.

? Why does this fail?
```rust
let mut s = String::new();
let a = &s;
s.push('x');
println!("{a}");
```
+ s is changed while the shared borrow a is still used later
- push is not a method
- Strings cannot be empty
= The borrow a lives until its last use in println!, so the mutation conflicts (E0502).

? A function only needs to read a String. Best parameter type?
- String
+ &String (or better, &str)
- &mut String
= Borrow immutably; taking String would move the caller's value.
@cards
Q: The borrowing rules?
A: Many & OR one &mut at a time; references must always be valid.
Q: How long does a borrow last?
A: Until its last use (non-lexical lifetimes).
Q: What error is "cannot borrow as mutable because also borrowed as immutable"?
A: E0502

### EXERCISE borrow-fns | Borrow, don't take | tests | 10
@prompt
Write two functions that borrow instead of taking ownership:

- `word_count(text: &String) -> usize` counts words separated by whitespace. `text.split_whitespace().count()` does it.
- `make_title(text: &mut String)` changes the text in place by adding the prefix `"Title: "`. `text.insert_str(0, "Title: ")` inserts at the start.
@starter
```rust
fn word_count(text: &String) -> usize {
    0
}

fn make_title(text: &mut String) {
}
```
@solution
```rust
fn word_count(text: &String) -> usize {
    text.split_whitespace().count()
}

fn make_title(text: &mut String) {
    text.insert_str(0, "Title: ");
}
```
@tests
counts words :: assert_eq!(word_count(&String::from("the quick brown fox")), 4);
extra spaces :: assert_eq!(word_count(&String::from("  a   b ")), 2);
caller keeps ownership :: { let s = String::from("one two"); let n = word_count(&s); assert_eq!((n, s.len()), (2, 7)); }
edits in place :: { let mut s = String::from("Report"); make_title(&mut s); assert_eq!(s, "Title: Report"); }
@rules
has split_whitespace|split\( :: Count words by splitting the text.
has insert_str|insert\( :: Change the text in place with insert_str.
not \.clone\(\) :: No clone needed: borrowing is the whole point here.
@hints
- Methods are called on references just like on owned values.

### EXERCISE borrow-fix | Untangle the borrows | stdout | 8
@prompt
This program breaks the borrowing rules. Reorder the lines (do not delete or clone) so that it prints:

```text
before: 3
after: 4
```
@starter
```rust
fn main() {
    let mut scores = vec![10, 20, 30];
    let count = &scores;
    scores.push(40);
    println!("before: {}", count.len());
    println!("after: {}", scores.len());
}
```
@solution
```rust
fn main() {
    let mut scores = vec![10, 20, 30];
    let count = &scores;
    println!("before: {}", count.len());
    scores.push(40);
    println!("after: {}", scores.len());
}
```
@expected
```text
before: 3
after: 4
```
@rules
not \.clone\(\)|to_vec\(\) :: Reorder the lines instead of copying the vector.
has scores\.push\(40\) :: Keep the push; just move it after the last use of count.
has let\s+count\s*=\s*&scores :: Keep count as a borrow (&scores).
@hints
- The shared borrow `count` must finish being used before `push` changes the vector.

## LESSON m05-l2 | String vs &str, and slices
@videos fcc:String vs. &str, fcc:Slices
@goals
- Explain String vs &str.
- Take a slice of a string or array.
- Write functions that accept &str.
@body
## Two string types

Rust has two everyday string types, and the difference is ownership, nothing more mysterious:

- `String`: an **owned**, growable string. It owns a heap block, so you can push to it, and it frees that block when dropped. Use it when you build or keep text.
- `&str` ("string slice"): a **borrowed view** into UTF-8 text that lives somewhere else, inside a `String`, or baked into your compiled program as a literal. It is just a pointer plus a length. It can read, never grow, and frees nothing.

```rust
let literal: &str = "hello";              // lives in the binary
let owned: String = String::from("hello"); // lives on the heap
let view: &str = &owned[0..2];             // "he", borrowed from owned
let back: String = view.to_string();       // a new owned copy
```

A rule of thumb that covers most code: **store `String`, pass `&str`**. Struct fields and values you return usually own their text; function parameters that only read text borrow it.

## Slices

A **slice** is a reference to a run of consecutive elements inside a collection: a pointer to the first element plus a length. Making one copies nothing, however large the data is.

```rust
let data = [3, 1, 4, 1, 5, 9];
let first_three: &[i32] = &data[..3];  // [3, 1, 4]
let last_two = &data[4..];             // [5, 9]
```

Ranges are half-open: `a..b` starts at index `a` and stops before `b`; leave out either end to mean "from the start" or "to the end". Because a slice is a borrow, all the rules from the last lesson apply: while a slice of a list is alive, nobody can push to that list. If you work with NumPy, this is the same idea as a view rather than a copy, except that the compiler guarantees the original cannot change or vanish underneath the view.

## Accept &str in functions

```rust
fn first_word(s: &str) -> &str {
    match s.find(' ') {
        Some(i) => &s[..i],
        None => s,
    }
}
```

A function that takes `&str` works with literals **and** with Strings: pass `&my_string` and Rust converts `&String` to `&str` automatically (a **deref coercion**). That makes `&str` the idiomatic type for read-only text parameters. In the same way, prefer `&[T]` over `&Vec<T>`: it accepts vectors, arrays and slices of either.

Notice the return type: `first_word` gives back a `&str` that points into its input. No new text is created, which is why splitting and tokenising in Rust can be so fast. The compiler tracks that the result borrows from `s`, so the original text must outlive it.

> ⚠️ String indexes count **bytes**, not characters. Rust strings are UTF-8, where `"é"` is two bytes and many emoji are four. Slicing through the middle of a character panics at run time, and `s[0]` does not compile at all. When you need characters, use `.chars()`; for ASCII data such as CSV headers or IDs, byte ranges are fine.

### In real code

```rust,check
// Reading a small config file without copying any text:
// every key and value below is a &str view into `config`.

fn strip_comment(line: &str) -> &str {
    match line.find('#') {
        Some(i) => &line[..i],
        None => line,
    }
}

fn split_pair(line: &str) -> (&str, &str) {
    match line.find('=') {
        Some(i) => (line[..i].trim(), line[i + 1..].trim()),
        None => (line.trim(), ""),
    }
}

fn mean(values: &[f64]) -> f64 {
    let mut total = 0.0;
    for v in values {
        total += *v;
    }
    total / values.len() as f64
}

fn main() {
    // In a real program this String would come from std::fs::read_to_string.
    let config = String::from(
        "# pipeline settings\nsource = sensors.csv\nwindow = 3   # readings per average\nunits = °C\n",
    );

    let mut window = 1;
    for raw_line in config.lines() {
        let line = strip_comment(raw_line);
        if line.trim().is_empty() {
            continue;
        }
        let (key, value) = split_pair(line);
        println!("{key:>8} -> {value:?}");
        if key == "window" {
            window = value.parse::<usize>().unwrap_or(1); // fall back to 1 if unreadable
        }
    }

    let readings = [21.5, 22.0, 23.5, 24.0, 22.5];
    let latest = &readings[readings.len() - window..]; // the last `window` readings, no copy
    println!("rolling mean of {latest:?} = {:.2}", mean(latest));
}
```

The whole config is one `String`, and everything else is a view into it: `lines()` yields `&str` lines, `strip_comment` and `split_pair` return narrower `&str` slices, and not a single byte of text is copied. The `°` in `°C` is two bytes, but we only ever cut at `#` and `=`, which are single-byte ASCII characters, so the slicing is safe. Finally `&readings[len - window..]` takes the last three numbers as a `&[f64]`, the same zero-copy trick for numbers.

### Common mistakes

**Returning a slice of a value the function owns (E0515).**

```rust,check-fail
fn shout(s: &str) -> &str {
    let loud = s.to_uppercase();
    &loud // error[E0515]: cannot return reference to local variable `loud`
}

fn main() {
    println!("{}", shout("alert"));
}
```

`loud` is dropped when the function ends, so a view into it would dangle. Fix: return the owned text, `fn shout(s: &str) -> String`, and end with `loud`.

**Indexing a string with a number (E0277).** `let c = name[0];` fails with "the type `str` cannot be indexed by `{integer}`", because a byte position is not a character. Fix: `name.chars().next()` for the first character, or `&name[0..1]` if you know the text is ASCII.

**Passing a `String` where `&str` is expected (E0308).** Calling `first_word(sentence)` with `sentence: String` gives "mismatched types: expected `&str`, found `String`". Fix: lend it, `first_word(&sentence)`.

### Go deeper

- [The Rust Book 4.3: The Slice Type](https://doc.rust-lang.org/book/ch04-03-slices.html), including string slices as parameters
- [The Rust Book 8.2: Storing UTF-8 Encoded Text with Strings](https://doc.rust-lang.org/book/ch08-02-strings.html), on why strings cannot be indexed
- [std docs: the str type and its methods](https://doc.rust-lang.org/std/primitive.str.html)
@python
> 🐍 Python's str is always a full immutable object; slicing makes a new string. A Rust `&str` slice is a zero-copy view, like a NumPy view rather than a copy.
@quiz
? Which can you push text onto?
+ String
- &str
- Both
= &str is a borrowed, read-only view.

? `let a = [1, 2, 3, 4]; let s = &a[1..3];` What is s?
- [1, 2, 3]
+ [2, 3]
- [2, 3, 4]
= Start index included, end excluded.

? Best parameter type for a function that reads text?
- String
- &String
+ &str
= &str accepts both string literals and borrowed Strings.
@cards
Q: String vs &str?
A: String is owned and growable (heap); &str is a borrowed view of UTF-8 text.
Q: What is a slice made of?
A: A pointer and a length; it copies no data.
Q: Do string indexes count characters or bytes?
A: Bytes.

### EXERCISE first-word | First word and initials | tests | 10
@prompt
Write:

- `first_word(s: &str) -> &str`: the text up to the first space, or the whole text if there is none.
- `initials(full_name: &str) -> String`: the first letter of each word, joined, for example "Ada Lovelace" gives "AL". Use `split_whitespace()` and `.chars().next()`.
@starter
```rust
fn first_word(s: &str) -> &str {
    s
}

fn initials(full_name: &str) -> String {
    String::new()
}
```
@solution
```rust
fn first_word(s: &str) -> &str {
    match s.find(' ') {
        Some(i) => &s[..i],
        None => s,
    }
}

fn initials(full_name: &str) -> String {
    let mut out = String::new();
    for word in full_name.split_whitespace() {
        if let Some(c) = word.chars().next() {
            out.push(c);
        }
    }
    out
}
```
@tests
first of many :: assert_eq!(first_word("hello brave world"), "hello");
single word :: assert_eq!(first_word("rust"), "rust");
works with String :: { let s = String::from("data science"); assert_eq!(first_word(&s), "data"); }
two names :: assert_eq!(initials("Ada Lovelace"), "AL");
three names :: assert_eq!(initials("Grace Brewster Hopper"), "GBH");
@rules
has \[\s*\.\.|split|find :: first_word should return a slice of the input, for example &s[..i].
has chars\(\) :: Take the first character of each word with .chars().next().
not \.as_bytes\(\)\[0\] :: Use chars(), not bytes, so names like Émile work.
@hints
- s.find(' ') gives Some(index) or None. Module 7 covers match fully.
- if let Some(c) = word.chars().next() { out.push(c); }

### EXERCISE slice-stats | Top and tail of a slice | tests | 8
@prompt
Write `trimmed_mean(values: &[f64]) -> f64` that ignores the first and last value of an already sorted slice and returns the mean of the rest. Assume at least three values. Use a slice `&values[1..values.len() - 1]` and a `for` loop.
@starter
```rust
fn trimmed_mean(values: &[f64]) -> f64 {
    0.0
}
```
@solution
```rust
fn trimmed_mean(values: &[f64]) -> f64 {
    let middle = &values[1..values.len() - 1];
    let mut sum = 0.0;
    for v in middle {
        sum += v;
    }
    sum / middle.len() as f64
}
```
@tests
three values :: assert_eq!(trimmed_mean(&[1.0, 5.0, 100.0]), 5.0);
outliers ignored :: assert_eq!(trimmed_mean(&[-50.0, 2.0, 4.0, 6.0, 999.0]), 4.0);
works with Vec :: { let v = vec![0.0, 1.0, 2.0, 3.0]; assert_eq!(trimmed_mean(&v), 1.5); }
@rules
has \[\s*1\s*\.\. :: Take the middle with a slice like &values[1..values.len() - 1].
not to_vec\(\)|Vec::new|vec!\[ :: No copy needed: a slice is a view into the data.
@hints
- `for v in middle` gives you `&f64` values; `sum += v` works because Rust adds a &f64 to an f64.
- Convert the length with `as f64` before dividing.

# MODULE m06 | Structs and methods | Model your own data types and attach behaviour to them.
@icon 🧱
@skills
- Model a domain with structs (the Rust equivalent of a dataclass), derive Debug, Clone, PartialEq.
- Write impl blocks with constructors (new), getters and &mut self methods.
- Read and design APIs that hide fields behind methods (encapsulation).
@practice
- book
- exercism

## LESSON m06-l1 | Defining structs
@videos fcc:Structs, v:lgrStructs
@goals
- Define a struct and create instances.
- Use field init shorthand and struct update syntax.
- Print structs with #[derive(Debug)].
@body
## A struct groups named fields

```rust
#[derive(Debug, Clone, PartialEq)]
struct Patient {
    id: u32,
    name: String,
    age: u8,
    active: bool,
}

fn main() {
    let p = Patient { id: 1, name: String::from("Asha"), age: 34, active: true };
    println!("{}", p.name);
    println!("{:?}", p);   // Patient { id: 1, name: "Asha", age: 34, active: true }
    println!("{:#?}", p);  // the same, spread over lines
}
```

So far your data has been loose variables: a name here, an age there. A **struct** bundles values that belong together into one new type with a name, so a function can take "a patient" instead of four separate arguments that are easy to mix up.

- `struct Patient { ... }` declares a new **type**. Type names use `CamelCase`; field names use `snake_case`.
- Each field has a name and a type, and every field must be given a value when you create an instance. There is no half-built patient with missing fields.
- You read a field with a dot: `p.name`.
- `#[derive(Debug)]` asks the compiler to write the code that prints the struct with `{:?}` (or `{:#?}` for a multi-line view). `Clone` adds `.clone()`, and `PartialEq` adds `==`. Deriving is free code generation, so most data structs start with a line like this.

Ownership works field by field. The `Patient` owns its `name` String; when the patient is dropped, its name is dropped with it. Assigning `let q = p;` moves the whole struct, because one of its fields is a heap type.

## Handy syntax

```rust
fn new_patient(id: u32, name: String) -> Patient {
    Patient { id, name, age: 0, active: true } // shorthand: id: id becomes id
}

let p2 = Patient { id: 2, ..p.clone() };       // update syntax: copy the rest from p
```

**Field init shorthand**: when a variable has the same name as a field, write it once. **Struct update syntax** `..other` fills every field you did not list from another instance. Careful: it *moves* those fields, so if a `String` field comes across, the original can no longer use it. That is why the example clones `p` first.

Mutability belongs to the binding, not to individual fields. To change any field, the whole instance must be `mut`: `let mut p = ...; p.age += 1;`

## Tuple structs and unit structs

```rust
struct Celsius(f64);    // a tuple struct: a named wrapper
let t = Celsius(21.5);
println!("{}", t.0);
```

A **tuple struct** has fields without names, reached as `.0`, `.1` and so on. Its best use is the **newtype** pattern: wrapping a plain number in a named type so the compiler stops you passing a Fahrenheit value where Celsius is expected, or a user ID where an order ID belongs. Unit mix-ups have destroyed real spacecraft; in Rust that check is free and happens at compile time, with no run-time cost because the wrapper disappears once compiled.

A **unit struct** such as `struct Marker;` has no fields at all. It is handy later, with traits, when a type matters but holds no data.

### In real code

```rust,check
// Turning raw CSV lines from two weather stations into typed records.

#[derive(Debug, Clone, PartialEq)]
struct Reading {
    station: String,
    hour: u8,
    temp_c: f64,
    valid: bool,
}

struct Celsius(f64);
struct Fahrenheit(f64);

fn to_fahrenheit(c: Celsius) -> Fahrenheit {
    Fahrenheit(c.0 * 9.0 / 5.0 + 32.0)
}

fn parse_reading(line: &str) -> Reading {
    let parts: Vec<&str> = line.split(',').collect();
    let station = parts[0].trim().to_string();
    let hour: u8 = parts[1].trim().parse().unwrap_or(0);
    let temp_c: f64 = parts[2].trim().parse().unwrap_or(f64::NAN);
    let valid = temp_c.is_finite(); // NaN means "could not read"
    Reading { station, hour, temp_c, valid } // field init shorthand
}

fn main() {
    let raw = "LDN-01, 9, 18.5\nLDN-01, 10, err\nMAA-02, 9, 31.0";
    let mut readings = Vec::new();
    for line in raw.lines() {
        readings.push(parse_reading(line));
    }

    for r in &readings {
        println!("{:<6} {:>2}:00 {:>6.1} valid={}", r.station, r.hour, r.temp_c, r.valid);
    }

    // Patch the broken 10:00 reading with the 9:00 value, keeping its other fields.
    let patched = Reading { temp_c: readings[0].temp_c, valid: true, ..readings[1].clone() };
    println!("{patched:?}");
    println!("same as the 9:00 record? {}", patched == readings[0]);

    let hot = to_fahrenheit(Celsius(readings[2].temp_c));
    println!("MAA-02 at 9:00 is {:.1} °F", hot.0);
}
```

`parse_reading` is the shape of countless ingestion functions: split a line, convert each field, and return one well-typed record, marking it invalid instead of crashing on bad input. The patch line uses struct update syntax to build a corrected record from the broken one, with `.clone()` so the original stays intact for auditing. `PartialEq` lets us compare whole records with `==` (they differ in `hour`), and the `Celsius`/`Fahrenheit` newtypes make it impossible to feed a Fahrenheit value into `to_fahrenheit` by accident.

### Common mistakes

**Printing a struct that does not derive Debug (E0277).**

```rust,check-fail
struct Reading {
    station: String,
    temp_c: f64,
}

fn main() {
    let r = Reading { station: String::from("LDN-01"), temp_c: 18.5 };
    println!("{:?}", r); // error[E0277]: `Reading` doesn't implement `Debug`
}
```

Fix: add `#[derive(Debug)]` on the line above `struct Reading`.

**Changing a field of an immutable instance (E0594).** `let r = Reading { ... }; r.temp_c = 19.0;` fails with "cannot assign to `r.temp_c`, as `r` is not declared as mutable". Fix: `let mut r = ...`.

**Using a struct after update syntax moved its String out (E0382).**

```rust,check-fail
struct Patient {
    id: u32,
    name: String,
}

fn main() {
    let a = Patient { id: 1, name: String::from("Asha") };
    let b = Patient { id: 2, ..a }; // a.name moves into b
    println!("{} {}", b.id, a.name); // error[E0382]: borrow of moved value: `a.name`
}
```

Fix: `..a.clone()` if you need both, or set `name` explicitly in `b`. Copy fields like `a.id` are still usable; only the moved field is gone (a **partial move**).

### Go deeper

- [The Rust Book 5.1: Defining and Instantiating Structs](https://doc.rust-lang.org/book/ch05-01-defining-structs.html)
- [The Rust Book 5.1: Creating Instances with Struct Update Syntax](https://doc.rust-lang.org/book/ch05-01-defining-structs.html#creating-instances-with-struct-update-syntax)
- [The Rust Book 5.2: An Example Program Using Structs](https://doc.rust-lang.org/book/ch05-02-example-structs.html), with `#[derive(Debug)]` and `dbg!`
- [Rust by Example: Structures](https://doc.rust-lang.org/rust-by-example/custom_types/structs.html)
@python
> 🐍 A struct is close to a Python `@dataclass`. `#[derive(Debug, Clone, PartialEq)]` gives you what `@dataclass` gives you: a readable repr, copying and equality.
@quiz
? What does #[derive(Debug)] give you?
+ The ability to print the struct with {:?}
- Faster code
- A debugger
= derive asks the compiler to generate trait implementations.

? To change p.age, what must be true?
- age must be declared mut inside the struct
+ The variable p must be declared with let mut
- Nothing
= Mutability belongs to the binding, not to individual fields.

? Why wrap f64 in `struct Celsius(f64)`?
+ So the compiler stops you mixing up units
- To make it faster
- Because f64 cannot be printed
= This is the newtype pattern.
@cards
Q: Pretty-print a Debug value over several lines?
A: `{:#?}`
Q: Struct update syntax?
A: `Patient { id: 2, ..other }`
Q: What is the newtype pattern?
A: A one-field tuple struct like `struct Meters(f64)` that gives a plain value its own type.

### EXERCISE rect | Rectangle | tests | 8
@prompt
Define a struct `Rect` with `width: f64` and `height: f64` that derives `Debug` and `PartialEq`, and a function `area(r: &Rect) -> f64`.
@starter
```rust
// define struct Rect here

fn area(r: &Rect) -> f64 {
    0.0
}
```
@solution
```rust
#[derive(Debug, PartialEq)]
struct Rect {
    width: f64,
    height: f64,
}

fn area(r: &Rect) -> f64 {
    r.width * r.height
}
```
@tests
area :: assert_eq!(area(&Rect { width: 3.0, height: 4.0 }), 12.0);
equality :: assert_eq!(Rect { width: 1.0, height: 2.0 }, Rect { width: 1.0, height: 2.0 });
debug print :: assert_eq!(format!("{:?}", Rect { width: 1.0, height: 2.0 }), "Rect { width: 1.0, height: 2.0 }");
@rules
has #\[derive\( :: Derive Debug and PartialEq with #[derive(...)] instead of writing them by hand.
has struct\s+Rect :: Define struct Rect.
@hints
- #[derive(Debug, PartialEq)] goes on the line above struct.

## LESSON m06-l2 | Methods and associated functions
@videos fcc:Methods & Associated Functions
@goals
- Write methods with &self and &mut self in an impl block.
- Write a constructor called new.
- Know when a method should take self by value.
@body
## impl blocks

```rust
#[derive(Debug)]
struct Account {
    owner: String,
    balance: i64, // in pence, to avoid float rounding
}

impl Account {
    // associated function: no self. Called as Account::new(...)
    fn new(owner: &str) -> Self {
        Self { owner: owner.to_string(), balance: 0 }
    }

    // reads: &self
    fn balance(&self) -> i64 {
        self.balance
    }

    // changes: &mut self
    fn deposit(&mut self, amount: i64) {
        self.balance += amount;
    }

    // consumes: self (the account is used up)
    fn close(self) -> i64 {
        self.balance
    }
}

fn main() {
    let mut acc = Account::new("Ferris");
    acc.deposit(500);
    println!("{}", acc.balance()); // 500
    let final_balance = acc.close();
    // acc can no longer be used here: it was moved into close
}
```

A struct says what the data *is*; an `impl` block says what it can *do*. Functions written inside `impl Account { ... }` belong to the type, so all the behaviour for accounts lives in one place and shows up in editor autocompletion after `acc.`.

- `Self` inside an impl means "this type", so renaming the struct later touches fewer lines.
- A function with no `self` parameter is an **associated function**, called with the path syntax `Account::new(...)`. Constructors are the classic case. `new` is only a naming convention; you will also see `from_csv`, `with_capacity` and `default`.
- A function whose first parameter is some form of `self` is a **method**, called with a dot.

The interesting part is that the three kinds of `self` are exactly the three ways of handling a value from the last two modules:

- `&self` (short for `self: &Self`): a shared borrow. The method may read but not change. Most methods look like this.
- `&mut self`: an exclusive borrow. The method may change fields, so the caller needs a `let mut` binding.
- `self`: the method takes ownership. Use it for "finish and turn into something else" steps, like closing an account or turning a builder into the finished object. Afterwards the caller's variable is moved and cannot be used.

So a method's signature is a promise you can read at a glance: does this read, change, or consume my value?

The method call `acc.deposit(500)` is really `Account::deposit(&mut acc, 500)`. Rust adds the `&` or `&mut` for you (**auto-referencing**), so call sites stay clean while the borrow rules still apply in full.

> 💡 Keep fields private and expose methods. Then `balance` can only change through `deposit`, so it can never be set to nonsense from outside. Privacy rules arrive with modules in module 10.

### In real code

```rust,check
// A streaming statistics accumulator: feed it values one at a time,
// read the running mean whenever you like, then finish it into a summary.

#[derive(Debug)]
struct Summary {
    count: usize,
    mean: f64,
    min: f64,
    max: f64,
}

struct RunningStats {
    count: usize,
    sum: f64,
    min: f64,
    max: f64,
}

impl RunningStats {
    fn new() -> Self {
        Self { count: 0, sum: 0.0, min: f64::INFINITY, max: f64::NEG_INFINITY }
    }

    fn from_slice(values: &[f64]) -> Self {
        let mut stats = Self::new();
        for v in values {
            stats.push(*v);
        }
        stats
    }

    fn push(&mut self, x: f64) {
        self.count += 1;
        self.sum += x;
        if x < self.min {
            self.min = x;
        }
        if x > self.max {
            self.max = x;
        }
    }

    fn mean(&self) -> f64 {
        if self.count == 0 {
            return 0.0;
        }
        self.sum / self.count as f64
    }

    fn finish(self) -> Summary {
        Summary { count: self.count, mean: self.mean(), min: self.min, max: self.max }
    }
}

fn main() {
    let feed = "21.5\n22.0\noops\n23.5\n22.5";
    let mut stats = RunningStats::new();
    let mut skipped = 0;
    for line in feed.lines() {
        match line.parse::<f64>() {
            Ok(x) => stats.push(x),
            Err(_) => skipped += 1,
        }
    }
    println!("so far: {} values, mean {:.3}", stats.count, stats.mean());

    let summary = stats.finish(); // stats is consumed here
    println!("{summary:?}, skipped {skipped}");

    let yesterday = RunningStats::from_slice(&[19.0, 20.5, 21.0]).finish();
    println!("yesterday's mean was {:.2}", yesterday.mean);
}
```

This is the same design as the online statistics helpers in monitoring agents and data loaders: memory use stays constant however many values stream past. `new` and `from_slice` are associated functions (constructors), `push` takes `&mut self` because it changes the totals, `mean` takes `&self` because it only reads, and `finish` takes `self` because after producing a final `Summary` the accumulator has no further job. If you tried `stats.push(1.0)` after `finish`, the compiler would stop you.

### Common mistakes

**Calling a `&mut self` method on an immutable binding (E0596).**

```rust,check-fail
struct Counter {
    n: u32,
}

impl Counter {
    fn bump(&mut self) {
        self.n += 1;
    }
}

fn main() {
    let c = Counter { n: 0 };
    c.bump(); // error[E0596]: cannot borrow `c` as mutable, as it is not declared as mutable
}
```

Fix: `let mut c = Counter { n: 0 };`.

**Using a value after a `self` method consumed it (E0382).** After `let summary = stats.finish();`, any `stats.mean()` fails with "borrow of moved value: `stats`". Read what you need before calling the consuming method, or change it to take `&self` if consuming was not really the intent.

**Forgetting `self` in a method (E0424).** Writing `fn mean() -> f64 { self.sum / ... }` gives "expected value, found module `self`", with a note that `self` is only available in methods with a `self` parameter. Fix: add `&self` as the first parameter. The reverse slip, calling a constructor with a dot (`RunningStats.new()`), gives E0423; constructors use `RunningStats::new()`.

### Go deeper

- [The Rust Book 5.3: Methods](https://doc.rust-lang.org/book/ch05-03-method-syntax.html), including automatic referencing and associated functions
- [Rust by Example: Associated functions and Methods](https://doc.rust-lang.org/rust-by-example/fn/methods.html)
@python
> 🐍 `&self` is Python's `self`, plus a promise about mutation that the compiler enforces. `Account::new` plays the role of `__init__`, but it is just an ordinary function by convention.
@quiz
? Which signature lets a method change the struct?
- fn f(&self)
+ fn f(&mut self)
- fn f()
= &mut self borrows the instance mutably.

? How do you call an associated function with no self?
- acc.new()
+ Account::new()
- new Account()
= Associated functions are called with Type::name.

? After `let total = acc.close();` where close takes self, can you use acc?
- Yes
+ No, it was moved into close
= Taking self by value moves ownership into the method.
@cards
Q: Three kinds of method receivers?
A: &self (read), &mut self (change), self (consume).
Q: What does Self mean inside impl?
A: The type the impl block is for.
Q: Conventional constructor name?
A: `new`

### EXERCISE counter-struct | A click counter | tests | 10
@prompt
Implement `Counter` with:

- `Counter::new()` starting at 0,
- `increment(&mut self)` adding 1,
- `add(&mut self, n: u32)`,
- `value(&self) -> u32`,
- `reset(&mut self)` back to 0.
@starter
```rust
struct Counter {
    count: u32,
}

impl Counter {
    // your methods here
}
```
@solution
```rust
struct Counter {
    count: u32,
}

impl Counter {
    fn new() -> Self {
        Self { count: 0 }
    }
    fn increment(&mut self) {
        self.count += 1;
    }
    fn add(&mut self, n: u32) {
        self.count += n;
    }
    fn value(&self) -> u32 {
        self.count
    }
    fn reset(&mut self) {
        self.count = 0;
    }
}
```
@tests
starts at zero :: assert_eq!(Counter::new().value(), 0);
increments :: { let mut c = Counter::new(); c.increment(); c.increment(); assert_eq!(c.value(), 2); }
adds :: { let mut c = Counter::new(); c.add(10); c.increment(); assert_eq!(c.value(), 11); }
resets :: { let mut c = Counter::new(); c.add(5); c.reset(); assert_eq!(c.value(), 0); }
@rules
has impl\s+Counter :: Put the methods in an impl Counter block.
has &mut\s+self :: Methods that change the count take &mut self.
has fn\s+value\s*\(\s*&self :: value only reads, so it takes &self.
@hints
- fn new() -> Self { Self { count: 0 } }

### EXERCISE stats-struct | A running statistics tracker | tests | 12
@prompt
Data-science flavour. Implement `RunningStats` that tracks numbers as they arrive without storing them all:

- `RunningStats::new()`
- `push(&mut self, x: f64)`
- `count(&self) -> u64`
- `mean(&self) -> f64` (0.0 when empty)
- `max(&self) -> f64` (use `f64::NEG_INFINITY` as the starting value)

Keep `count`, `sum` and `max` as fields.
@starter
```rust
struct RunningStats {
}

impl RunningStats {
}
```
@solution
```rust
struct RunningStats {
    count: u64,
    sum: f64,
    max: f64,
}

impl RunningStats {
    fn new() -> Self {
        Self { count: 0, sum: 0.0, max: f64::NEG_INFINITY }
    }
    fn push(&mut self, x: f64) {
        self.count += 1;
        self.sum += x;
        if x > self.max {
            self.max = x;
        }
    }
    fn count(&self) -> u64 {
        self.count
    }
    fn mean(&self) -> f64 {
        if self.count == 0 { 0.0 } else { self.sum / self.count as f64 }
    }
    fn max(&self) -> f64 {
        self.max
    }
}
```
@tests
empty :: { let s = RunningStats::new(); assert_eq!((s.count(), s.mean()), (0, 0.0)); }
mean :: { let mut s = RunningStats::new(); for x in [2.0, 4.0, 9.0] { s.push(x); } assert_eq!(s.mean(), 5.0); }
max with negatives :: { let mut s = RunningStats::new(); s.push(-5.0); s.push(-2.0); assert_eq!(s.max(), -2.0); }
count :: { let mut s = RunningStats::new(); for _ in 0..7 { s.push(1.0); } assert_eq!(s.count(), 7); }
@rules
not Vec< :: Track count, sum and max as fields; do not store every value.
has NEG_INFINITY :: Start max at f64::NEG_INFINITY so negative values work.
@wrong
```rust
struct RunningStats { v: Vec<f64> }
impl RunningStats {
    fn new() -> Self { Self { v: Vec::new() } }
    fn push(&mut self, x: f64) { self.v.push(x); }
    fn count(&self) -> u64 { self.v.len() as u64 }
    fn mean(&self) -> f64 { if self.v.is_empty() { 0.0 } else { self.v.iter().sum::<f64>() / self.v.len() as f64 } }
    fn max(&self) -> f64 { self.v.iter().cloned().fold(f64::NEG_INFINITY, f64::max) }
}
```
@hints
- A method and a field may share a name: self.max is the field, s.max() is the method.

# MODULE m07 | Enums, Option and pattern matching | Model "one of several things", handle missing values without null, and match on shapes of data.
@icon 🧩
@skills
- Use enums with data to make invalid states unrepresentable (a favourite interview topic).
- Replace null with Option and handle it with match, if let, unwrap_or, map.
- Write exhaustive match expressions with guards and ranges.
@practice
- rustlings
- rbe

## LESSON m07-l1 | Enums and Option
@videos fcc:Enums, fcc:The "Option" Enum
@goals
- Define enums, including variants that carry data.
- Use Option instead of null.
@body
## An enum is one of several variants

```rust
enum Status {
    Active,
    Suspended { reason: String },
    Closed(u32), // year closed
}
```

A value of type `Status` is exactly one of these variants at any moment, never two, never none. You create one with the type name, two colons and the variant: `Status::Active`, `Status::Closed(2024)`, `Status::Suspended { reason: String::from("unpaid") }`.

Unlike enums in Python or Java, each variant can carry its own data, with named fields like a struct or positional fields like a tuple, and different variants can carry completely different things. In data terms, a struct is an **and** (this field *and* that field); an enum is an **or** (this variant *or* that one). With just those two building blocks you can describe almost any shape of data. Computer scientists call enums like this **sum types** or **tagged unions**; in memory, the value stores a small tag saying which variant it is, plus room for the largest variant's data.

## Making invalid states impossible

Suppose a lab result is either pending, or has a value with a unit, or failed with an error message. With a struct you would need `value: Option<f64>`, `unit: Option<String>`, `error: Option<String>` and hope nobody sets both value and error. With an enum it cannot happen:

```rust
enum LabResult {
    Pending,
    Value { amount: f64, unit: String },
    Failed(String),
}
```

Count the possible states. The struct version allows eight combinations of present and missing fields, most of them nonsense ("failed, but also has a value with no unit"). The enum allows exactly the three that make sense. Every piece of code that receives a `LabResult` can rely on that, without defensive checks. Experienced Rust engineers lean on this heavily, and "make invalid states unrepresentable" is a favourite interview topic.

## Option: Rust has no null

Tony Hoare, who invented null references, later called them his "billion-dollar mistake". Rust has no null. A value that might be missing has type `Option<T>`, defined in the standard library as:

```rust
enum Option<T> {
    Some(T),
    None,
}
```

```rust
let middle_name: Option<&str> = None;
let age: Option<u8> = Some(31);
```

`T` is a placeholder for any type (generics, module 11), so the same enum covers `Option<u8>`, `Option<String>` and `Option<Patient>`. `Option`, `Some` and `None` are so common that you can use them without any prefix.

The crucial point: an `Option<u8>` is **not** a `u8`. You cannot add one to a number or call `u8` methods on it; the compiler makes you deal with the `None` case first. The possibility of "missing" is written in the type, so it can never surprise you at 3 a.m. in production. Common ways to handle it:

```rust
let a = age.unwrap_or(0);              // a default
let b = age.map(|x| x + 1);            // change the inside if present: Some(32)
if let Some(x) = age { println!("{x}"); }
let c = age.unwrap();                  // panics if None: fine in quick experiments, risky in real code
```

Many standard library functions return `Option`: looking up a key that may be absent, finding the first match, getting the first element of a possibly empty list. You will meet it everywhere.

### In real code

```rust,check
// One row of a sensor export, where each field may be a value,
// a gap ("NA" or empty) or a device error code.

#[derive(Debug)]
enum Reading {
    Value { celsius: f64 },
    Missing,
    SensorError(String),
}

fn parse_field(field: &str) -> Reading {
    let field = field.trim();
    if field.is_empty() || field == "NA" {
        Reading::Missing
    } else if let Some(code) = field.strip_prefix("ERR:") {
        Reading::SensorError(code.to_string())
    } else if let Ok(c) = field.parse::<f64>() {
        Reading::Value { celsius: c }
    } else {
        Reading::SensorError(format!("unreadable '{field}'"))
    }
}

fn first_value(readings: &[Reading]) -> Option<f64> {
    for r in readings {
        if let Reading::Value { celsius } = r {
            return Some(*celsius);
        }
    }
    None
}

fn main() {
    let row = "NA, ERR:E42, 21.5, 22.0, x";
    let mut readings = Vec::new();
    for field in row.split(',') {
        readings.push(parse_field(field));
    }
    println!("{readings:?}");

    let first = first_value(&readings);
    println!("first good reading: {first:?}");

    let in_f = first.map(|c| c * 9.0 / 5.0 + 32.0); // still an Option
    println!("in Fahrenheit: {in_f:?}");

    let calibration: Option<f64> = None; // no offset configured for this site
    println!("offset applied: {}", calibration.unwrap_or(0.0));
}
```

Real exports mix values, gaps and device errors in one column. The `Reading` enum gives each case its own variant, so later code can never mistake a gap for a zero, which is a classic silent bug when such data is loaded into a table as `0.0`. `first_value` returns `Option<f64>` because a row might contain no good value at all, and the caller is forced to decide what that means. `map` converts the inside only when it is present, and `unwrap_or` supplies a safe default for an optional setting.

### Common mistakes

**Using an `Option` as if it were the value inside (E0369).**

```rust,check-fail
fn main() {
    let offset: Option<f64> = Some(0.5);
    let reading = 21.5;
    let corrected = offset + reading; // error[E0369]: cannot add `{float}` to `Option<f64>`
    println!("{corrected}");
}
```

The compiler will not guess what a missing offset means, so you must decide. Fix: `offset.unwrap_or(0.0) + reading`, or handle both cases with `if let` or `match`. (Put the `Option` on the right and you get E0277 instead, with the same meaning.)

**Forgetting the enum's name (E0425).** Writing `let r = Missing;` gives "cannot find value `Missing` in this scope". Variants live inside their enum: write `Reading::Missing`. (`Some` and `None` are the exception, because the standard library imports them for you.)

**Comparing enums with `==` without deriving PartialEq (E0369).** `if r == Reading::Missing` fails with "binary operation `==` cannot be applied to type `Reading`". Fix: add `PartialEq` to the derive list, or test the variant with `matches!(r, Reading::Missing)`.

### Go deeper

- [The Rust Book 6.1: Defining an Enum](https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html), including the Option enum and its advantages over null
- [std docs: the option module](https://doc.rust-lang.org/std/option/index.html), with every Option method
- [Rust by Example: Enums](https://doc.rust-lang.org/rust-by-example/custom_types/enum.html)
@python
> 🐍 Python's `None` can sneak into any variable and crash later with AttributeError. `Option<T>` is like the type hint `Optional[int]`, except the compiler refuses to compile code that forgets the None case.
@quiz
? Can an Option<i32> be added directly to an i32?
- Yes
+ No, you must handle the None case first
= The types differ; unwrap_or, match or if let gets the value out.

? What does `Some(4).map(|x| x * 2)` give?
+ Some(8)
- 8
- None
= map changes the value inside Some and leaves None alone.

? Struct vs enum, in data terms?
+ A struct is "all of these fields"; an enum is "one of these variants"
- They are the same
- Enums cannot hold data
= Product type vs sum type.
@cards
Q: The two variants of Option<T>?
A: Some(T) and None.
Q: What does `opt.unwrap_or(d)` do?
A: Returns the inner value, or d if None.
Q: Danger of `.unwrap()`?
A: It panics on None (or Err).

### EXERCISE shapes | Shapes with data | tests | 10
@prompt
Define `enum Shape { Circle(f64), Rect(f64, f64), Triangle { base: f64, height: f64 } }` and write `area(s: &Shape) -> f64` using `match`. Use `std::f64::consts::PI` for π.
@starter
```rust
use std::f64::consts::PI;

// enum Shape here

fn area(s: &Shape) -> f64 {
    0.0
}
```
@solution
```rust
use std::f64::consts::PI;

enum Shape {
    Circle(f64),
    Rect(f64, f64),
    Triangle { base: f64, height: f64 },
}

fn area(s: &Shape) -> f64 {
    match s {
        Shape::Circle(r) => PI * r * r,
        Shape::Rect(w, h) => w * h,
        Shape::Triangle { base, height } => 0.5 * base * height,
    }
}
```
@tests
circle :: assert!((area(&Shape::Circle(1.0)) - std::f64::consts::PI).abs() < 1e-9);
rect :: assert_eq!(area(&Shape::Rect(2.0, 5.0)), 10.0);
triangle :: assert_eq!(area(&Shape::Triangle { base: 4.0, height: 3.0 }), 6.0);
@rules
has \bmatch\b :: Use match to handle each variant.
has Triangle\s*\{ :: Triangle carries named fields: Triangle { base: f64, height: f64 }.
@hints
- In each arm, the pattern names the data: Shape::Rect(w, h) => w * h

### EXERCISE safe-div | Safe division with Option | tests | 8
@prompt
Write `safe_div(a: i32, b: i32) -> Option<i32>` that returns `None` when b is 0, and `percent(part: i32, whole: i32) -> Option<f64>` that returns part / whole × 100 rounded to one decimal place, or None when whole is 0.
@starter
```rust
fn safe_div(a: i32, b: i32) -> Option<i32> {
    Some(a / b)
}

fn percent(part: i32, whole: i32) -> Option<f64> {
    None
}
```
@solution
```rust
fn safe_div(a: i32, b: i32) -> Option<i32> {
    if b == 0 { None } else { Some(a / b) }
}

fn percent(part: i32, whole: i32) -> Option<f64> {
    if whole == 0 {
        return None;
    }
    let p = part as f64 / whole as f64 * 100.0;
    Some((p * 10.0).round() / 10.0)
}
```
@tests
divides :: assert_eq!(safe_div(10, 3), Some(3));
by zero :: assert_eq!(safe_div(1, 0), None);
percent :: assert_eq!(percent(1, 3), Some(33.3));
percent of zero :: assert_eq!(percent(5, 0), None);
@rules
has \bNone\b :: Return None when the divisor is zero.
not unwrap\(\) :: No unwrap: return the Option.
@hints
- return None; exits early.

## LESSON m07-l2 | match, if let and patterns
@videos fcc:Pattern Match
@goals
- Write exhaustive match expressions.
- Use ranges, multiple patterns, guards and _.
- Use if let and let else for single cases.
@body
## match must cover everything

```rust
fn describe(n: i32) -> &'static str {
    match n {
        0 => "zero",
        1 | 2 | 3 => "a few",
        4..=9 => "several",
        x if x < 0 => "negative",   // a guard
        _ => "lots",                // anything else
    }
}
```

`match` compares a value against a list of **patterns**, which describe the *shape* a value might have, and runs the code of the first one that fits. Think of a sorting machine in a post room: each slot accepts a certain shape of parcel, and every parcel must land in some slot.

Each **arm** is `pattern => expression`. Arms are tried from top to bottom, and the first match wins, so put specific patterns before general ones. The pieces above:

- `0` matches one literal value; `1 | 2 | 3` matches any of several.
- `4..=9` is an inclusive range (it works for integers and `char`s).
- `x if x < 0` binds the value to a new name `x`, then adds a **guard**: an extra condition that must also be true.
- `_` matches anything and binds nothing: the catch-all.

The compiler checks that every possible value matches some arm (**exhaustiveness**). With an enum this is a superpower: add a new variant next year, and the compiler lists every `match` in the codebase that needs updating, instead of leaving one forgotten branch to fail in production. That is a huge help when changing a large codebase.

`match` is also an **expression**: the whole thing produces a value, so every arm must produce the same type. Here each arm gives a `&str`, and that becomes the function's return value.

`&'static str` means "text that lives for the whole program", which is what string literals are. Module 12 explains `'static`.

## Destructuring

```rust
let point = (3, -2);
match point {
    (0, 0) => println!("origin"),
    (x, 0) => println!("on the x axis at {x}"),
    (_, y) if y < 0 => println!("below the axis"),
    _ => println!("somewhere else"),
}
```

Patterns can look *inside* a value and pull it apart in one step: tuples, structs and enum variants alike. `(x, 0)` means "a pair whose second part is 0; call the first part `x`". This is called **destructuring**. The same works for enum variants with data, such as `LabResult::Value { amount, unit } => ...`, which checks the variant and binds its fields at once. Combined with exhaustiveness, it replaces long chains of `if isinstance(...)` and dictionary lookups with one readable, checked block.

## if let and let else

When you only care about one case, `match` is wordy:

```rust
let maybe: Option<u32> = Some(3);
if let Some(n) = maybe {
    println!("got {n}");
}

fn parse_port(s: &str) -> u16 {
    let Ok(p) = s.parse::<u16>() else {
        return 8080;          // the else must leave the function (or loop)
    };
    p
}
```

`if let` runs its block only when the pattern fits, and you can add an `else` for everything else. Use it when one case matters and the rest can be ignored.

`let ... else` is the mirror image, for the **happy path**: "this pattern must fit; if it doesn't, bail out now". The bound name (`p` above) stays available for the rest of the function, so your main logic is not indented inside an `if`. The `else` block must leave: `return`, `continue`, `break` or a panic. It is the cleanest way to write parsing and validation code that skips bad input early.

### In real code

```rust,check
// Routing a stream of device log lines: readings, heartbeats and outages.

#[derive(Debug)]
enum Event {
    Reading { sensor: String, celsius: f64 },
    Heartbeat(u32),
    Offline { sensor: String, minutes: u32 },
}

fn parse_event(line: &str) -> Option<Event> {
    let parts: Vec<&str> = line.split_whitespace().collect();
    match parts.as_slice() {
        ["READ", sensor, value] => {
            let Ok(celsius) = value.parse::<f64>() else { return None };
            Some(Event::Reading { sensor: sensor.to_string(), celsius })
        }
        ["BEAT", seq] => {
            let Ok(n) = seq.parse::<u32>() else { return None };
            Some(Event::Heartbeat(n))
        }
        ["DOWN", sensor, mins] => {
            let Ok(minutes) = mins.parse::<u32>() else { return None };
            Some(Event::Offline { sensor: sensor.to_string(), minutes })
        }
        _ => None,
    }
}

fn band(celsius: f64) -> &'static str {
    match celsius {
        c if c < 0.0 => "freezing",
        c if c < 18.0 => "cold",
        c if c <= 26.0 => "comfortable",
        _ => "hot",
    }
}

fn main() {
    let log = "READ lab-a 21.5\nBEAT 40\nBEAT 41\nREAD lab-b 31.2\nDOWN lab-c 12\nREAD lab-a oops\nDOWN lab-d 95";
    for line in log.lines() {
        let Some(event) = parse_event(line) else {
            println!("skipped: {line:?}");
            continue;
        };
        match event {
            Event::Reading { sensor, celsius } => println!("{sensor}: {celsius} °C, {}", band(celsius)),
            Event::Heartbeat(n) if n % 10 == 0 => println!("heartbeat {n} (checkpoint)"),
            Event::Heartbeat(_) => {} // routine: nothing to do
            Event::Offline { sensor, minutes: 0..=30 } => println!("{sensor}: brief outage"),
            Event::Offline { sensor, minutes } => println!("{sensor}: ALERT, down {minutes} min"),
        }
    }
}
```

`parse_event` matches on the *shape* of a split line: a slice pattern like `["READ", sensor, value]` checks the first word and the number of words, and names the others, all at once. Inside each arm, `let ... else` rejects unreadable numbers early. In `main`, `let ... else` skips bad lines with `continue`, and the final `match` destructures each event, uses a guard to spot checkpoint heartbeats and a range inside a struct pattern to separate brief outages from alerts. Delete any arm and the compiler will tell you which events are no longer handled.

### Common mistakes

**Forgetting a case (E0004).**

```rust,check-fail
enum Level {
    Low,
    Normal,
    High,
}

fn label(l: Level) -> &'static str {
    match l {
        Level::Low => "low",
        Level::Normal => "ok",
    } // error[E0004]: non-exhaustive patterns: `Level::High` not covered
}

fn main() {
    println!("{}", label(Level::High));
}
```

Fix: add the missing arm. Reach for `_ =>` only when "everything else" genuinely shares one behaviour; listing variants explicitly keeps the compiler's help when new ones are added.

**A `let ... else` whose else block does not leave (E0308).**

```rust,check-fail
fn main() {
    let input = "42x";
    let Ok(n) = input.parse::<u32>() else {
        println!("bad number"); // error[E0308]: `else` clause of `let...else` does not diverge
    };
    println!("{n}");
}
```

After the `else`, there is no `n` to continue with, so the block must `return`, `continue`, `break` or panic. Fix: add `return;` after the message.

**Arms that produce different types (E0308).** `match n { 0 => "zero", _ => 1 }` fails with "`match` arms have incompatible types". Every arm of a match used as a value must give the same type: make both arms text, or both numbers.

### Go deeper

- [The Rust Book 6.2: The match Control Flow Construct](https://doc.rust-lang.org/book/ch06-02-match.html), including exhaustiveness and catch-all patterns
- [The Rust Book 6.3: if let and let...else](https://doc.rust-lang.org/book/ch06-03-if-let.html)
- [The Rust Book 19.3: Pattern Syntax](https://doc.rust-lang.org/book/ch19-03-pattern-syntax.html), with ranges, multiple patterns, guards and destructuring
- [Rust by Example: match guards](https://doc.rust-lang.org/rust-by-example/flow_control/match/guard.html)
@python
> 🐍 Python 3.10's `match` statement is inspired by the same idea, but Rust's match is an expression that returns a value, and it is checked for exhaustiveness at compile time.
@quiz
? What happens if a match on an enum forgets a variant?
- It silently does nothing
+ Compile error: non-exhaustive patterns
- It panics at runtime
= Exhaustiveness is checked by the compiler.

? What does `_` match?
+ Anything
- Only zero
- Only None
= _ is the catch-all pattern.

? In `x if x > 10 => ...`, what is `if x > 10`?
+ A match guard
- A separate if statement
- A loop
= Guards add an extra condition to an arm.
@cards
Q: Match several values in one arm?
A: Use |, as in `1 | 2 | 3 => ...`
Q: Inclusive range pattern?
A: `4..=9`
Q: When to prefer if let over match?
A: When only one pattern matters.

### EXERCISE triage | Triage a blood pressure reading | tests | 10
@prompt
Write `classify_bp(systolic: u32, diastolic: u32) -> &'static str` with `match` on the tuple `(systolic, diastolic)`, returning, in priority order:

- "crisis" if systolic > 180 or diastolic > 120
- "high" if systolic >= 140 or diastolic >= 90
- "elevated" if systolic is 120..=139 and diastolic < 80
- "normal" otherwise

(Simplified bands for practice, not medical advice.)
@starter
```rust
fn classify_bp(systolic: u32, diastolic: u32) -> &'static str {
    match (systolic, diastolic) {
        _ => "normal",
    }
}
```
@solution
```rust
fn classify_bp(systolic: u32, diastolic: u32) -> &'static str {
    match (systolic, diastolic) {
        (s, d) if s > 180 || d > 120 => "crisis",
        (s, d) if s >= 140 || d >= 90 => "high",
        (120..=139, d) if d < 80 => "elevated",
        _ => "normal",
    }
}
```
@tests
normal :: assert_eq!(classify_bp(115, 75), "normal");
elevated :: assert_eq!(classify_bp(125, 70), "elevated");
high by diastolic :: assert_eq!(classify_bp(125, 92), "high");
high by systolic :: assert_eq!(classify_bp(150, 70), "high");
crisis :: assert_eq!(classify_bp(185, 100), "crisis");
@rules
has \bmatch\b :: Use match on the (systolic, diastolic) tuple.
has 120\s*\.\.=\s*139 :: Use a range pattern 120..=139 for the elevated band.
@hints
- Put the most serious case first, because arms are tried top to bottom.
- (120..=139, d) if d < 80 => "elevated"
