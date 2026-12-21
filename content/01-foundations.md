# MODULE m00 | Start here: what a program is | What code is, how a computer runs it, why Rust exists, and how you will learn it.
@icon 🧭
@skills
- Explain compiled vs interpreted languages and where Rust fits (asked in almost every Rust interview).
- Use Cargo: cargo new, run, check, build --release, fmt, clippy.
- Read a compiler error top to bottom and act on it.
@practice
- book
- rustlings

## LESSON m00-l1 | What a program is, and why Rust
@videos fcc:Introduction & Learning Resources, v:impatient, v:lgrStart
@goals
- Say in one sentence what source code, a compiler and a binary are.
- Name the three things Rust promises: speed, memory safety, fearless concurrency.
- Run your first Rust program in the browser.
@body
## Code is a recipe

Deep down, a processor only follows tiny numbered instructions: "copy this number here", "add these two", "if that was zero, jump over there". Nobody writes software that way any more. We write **source code** in a language that people can read, and a program translates it into those instructions for us.

There are two broad ways to do that translation:

| | Interpreted (Python) | Compiled (Rust) |
|---|---|---|
| When it is translated | Bit by bit, while the program runs | All at once, before it ever runs |
| What you hand to someone | Your `.py` files, plus a Python install of the right version | One standalone **binary** (an executable file) |
| When mistakes show up | Often only when that exact line runs, maybe in production | Many of them at compile time, on your own laptop |
| Speed | The translator is busy while you wait | In the same league as C and C++ |

Rust's **compiler** is called `rustc`. It reads your `.rs` files, checks them very carefully, and writes out a binary. If something does not add up, it refuses and explains what is wrong. That refusal is the whole point: a bug the compiler catches is a bug no user ever meets.

A handy way to picture it: Python is a chef reading the recipe aloud while cooking, step by step. Rust is a chef who reads the whole recipe first, spots that you forgot to buy eggs, and only starts cooking once everything is in place. The second chef is slower to start and much faster once going.

## Why Rust exists

C and C++ are fast because they let you manage memory by hand: you ask for a chunk, use it, and give it back. Forget to give it back and you leak; give it back twice, or keep using it afterwards, and you get crashes and security holes. Microsoft and Google have each reported that around 70% of their serious security bugs are memory-safety mistakes of this kind.

Python, Java and Go avoid those mistakes with a **garbage collector**, a helper that runs alongside your program and tidies up memory nobody is using. That is safe and convenient, but it costs speed and makes timing less predictable, which matters for things like trading systems, game engines and data tools processing billions of rows.

Rust takes a third route. The compiler tracks which variable **owns** each piece of memory, and frees it at exactly the moment its owner goes away. No garbage collector, no hand-written clean-up, and no use-after-free bugs, because code that could cause one does not compile. You get speed close to C with safety close to Python. The price is learning the rules the compiler checks, and this course is built to make those rules feel natural.

This is not a niche bet any more. Rust code now runs inside the Linux kernel, Windows, Android and the big cloud platforms. In the Python data world you have probably already used it without noticing: Polars, Hugging Face's `tokenizers`, `pydantic-core`, and the `ruff` and `uv` tools all have Rust at their core. That is exactly the kind of job this course points you towards: writing the fast, reliable engine that Python people call.

## Your first program

```rust
fn main() {
    println!("Hello, world!");
}
```

Four small ideas are packed in here:

- `fn main()` defines a **function** called `main`. Every Rust program starts running at the top of `main`, and ends when `main` finishes.
- The curly braces `{ }` mark the function's **body**: the instructions that belong to it.
- `println!` prints a line of text and then moves to a new line. The `!` tells you it is a **macro**: code that writes more code for you at compile time. Treat it like a function for now; module 1 shows what it can do.
- The line ends with a semicolon `;`. Most instructions in Rust end with one, a bit like a full stop.

> 🦀 Press **Run** in any code box in this app. Your code is sent to the official Rust Playground, compiled on its servers, and the output comes back in a second or two.

### In real code

Here is the kind of tiny program an engineer might write on day one of a sensor project: summarise a batch of temperature readings and print a short report. You have not met loops or arrays yet, so do not worry about every symbol. Read it for the shape: values go in, the program works something out, and lines are printed.

```rust,check
fn main() {
    // Readings from one sensor, in degrees Celsius, taken once an hour.
    let readings = [18.4, 19.1, 21.7, 23.0, 22.6, 20.2];
    let sensor = "greenhouse-03";

    let mut lowest = readings[0];
    let mut highest = readings[0];
    let mut total = 0.0;

    for r in readings {
        if r < lowest {
            lowest = r;
        }
        if r > highest {
            highest = r;
        }
        total += r;
    }

    let mean = total / readings.len() as f64;

    println!("Report for {sensor}");
    println!("  readings : {}", readings.len());
    println!("  lowest   : {lowest:.1} C");
    println!("  highest  : {highest:.1} C");
    println!("  mean     : {mean:.2} C");

    if highest > 22.5 {
        println!("  note     : open the vents in the afternoon");
    }
}
```

Everything happens inside `main`. The `let` lines give names to values, the `for` loop visits each reading once and keeps track of the lowest, highest and running total, and the `println!` lines fill the `{...}` holes with those values (`:.1` means "one decimal place"). In Python this would be a short script; in Rust it compiles to a standalone binary you could copy onto the greenhouse's Raspberry Pi and run with no Python installed.

### Common mistakes

**1. Forgetting the `!` on `println!` (E0423).** Without the `!`, Rust looks for a normal function called `println`, which does not exist. The fix is to add the `!`.

```rust,check-fail
fn main() {
    println("Hello, world!"); // error[E0423]: expected function, found macro `println`
}
```

**2. Misspelling `main` (E0601).** `fn Main()` or `fn mian()` is a perfectly good function, but it is not the entry point, so the compiler reports E0601: main function not found. Rust is case-sensitive, so the fix is to name it exactly `fn main()`.

### Go deeper

- [The Rust Programming Language, 1.2 Hello, World!](https://doc.rust-lang.org/stable/book/ch01-02-hello-world.html): the anatomy of a Rust program and how compiling and running are separate steps.
- [Rust by Example: Hello World](https://doc.rust-lang.org/rust-by-example/hello.html): compile the same program by hand with `rustc`.
- [Standard library: the println! macro](https://doc.rust-lang.org/std/macro.println.html): exactly what `println!` does, straight from the official docs.
@python
> 🐍 In Python you would write `print("Hello, world!")` at the top level of a file. Rust needs every instruction inside a function, and the program's entry point is always `fn main`. Rust uses `{ }` for blocks where Python uses indentation, so indentation in Rust is only for readability.
@quiz
? What does the Rust compiler produce when your code is correct?
- A Python file
+ A standalone binary that the computer can run directly
- A web page
= Compiling translates all of your source code ahead of time into machine code packed in a binary.

? Why does `println!` have an exclamation mark?
- It prints in bold
+ It is a macro, not a regular function
- It means the line is important
= Names ending in ! are macros. They expand into more code at compile time.

? How does Rust free memory without a garbage collector?
- It never frees memory
- You call free() by hand
+ The compiler tracks which variable owns each value and frees it when the owner goes away
= This is the ownership system, which you will meet in module 4.
@cards
Q: What is the entry point of every Rust program?
A: The function `fn main()`.
Q: Compiled vs interpreted: which one is Rust?
A: Compiled, ahead of time, into a standalone binary.
Q: What does the ! in println! tell you?
A: It is a macro.

### EXERCISE hello | Say hello | stdout | 5
@prompt
Write a program that prints exactly two lines:

```text
Hello, Rust!
I am learning from the ground up.
```

Use `println!` twice inside `fn main`.
@starter
```rust
fn main() {
    // print the two lines here
}
```
@solution
```rust
fn main() {
    println!("Hello, Rust!");
    println!("I am learning from the ground up.");
}
```
@expected
```text
Hello, Rust!
I am learning from the ground up.
```
@rules
count println! >= 2 :: Print each line with its own println!. One println! per line is the method this exercise practises.
not "[^"]*\\n :: You put a line break (\n) inside one string. It prints the right text, but here each line should get its own println!.
@wrong
```rust
fn main() {
    println!("Hello, Rust!\nI am learning from the ground up.");
}
```
@hints
- Each line needs its own println!("...");
- Text goes inside double quotes. Check the full stop at the end of the second line.

## LESSON m00-l2 | Your toolkit: Cargo, the compiler and its errors
@videos v:lgrStart
@goals
- Install Rust with rustup on your own computer.
- Create, run and check a project with Cargo.
- Read a compiler error and fix it.
@body
## Install once

Rust is installed and kept up to date by one small program, **rustup**. On macOS or Linux, run the one-line command shown at [rustup.rs](https://rustup.rs). On Windows, download `rustup-init.exe` from the same page and accept the defaults (it may ask to install the Visual Studio C++ build tools, which Rust uses to link programs). You end up with three tools:

- `rustc`, the compiler itself. You will rarely call it directly.
- `cargo`, Rust's build tool and package manager. This is the one you will type all day.
- `rustup`, which updates everything with `rustup update` (a new stable Rust comes out every six weeks) and opens the offline docs with `rustup doc`.

Check it worked by opening a new terminal:

```text
rustc --version
cargo --version
```

For an editor, VS Code (or any editor that speaks the Language Server Protocol) with the **rust-analyzer** extension gives you inline errors, types shown as you type, and go-to-definition. Install it on day one; it is like having the compiler looking over your shoulder.

## Cargo in five commands

```text
cargo new hello        # make a new project folder called hello
cd hello
cargo run              # compile, then run it
cargo check            # check for errors fast, without building a binary
cargo build --release  # an optimised binary in target/release/
```

`cargo check` is the one to lean on while you work: it runs every check the compiler does but skips the slow final step of producing machine code, so feedback comes back in a moment. `cargo run` builds a **debug** binary, quick to compile and full of safety checks. `--release` takes longer to compile but turns on the optimiser, and the result is often many times faster, so always measure and ship release builds.

A new project looks like this:

```text
hello/
├── Cargo.toml   # the project's name, version, edition and dependencies
└── src/
    └── main.rs  # your code; cargo new already put Hello, world! in it
```

`Cargo.toml` is short and readable:

```text
[package]
name = "hello"
version = "0.1.0"
edition = "2021"

[dependencies]
```

Libraries in Rust are called **crates** and live on crates.io. `cargo add serde` adds one to `[dependencies]` for you; the next `cargo build` downloads and compiles it. A `Cargo.lock` file records the exact versions used, so your colleague's build matches yours.

Three more commands you should run often:

- `cargo fmt` rewrites your code in the standard community style. No more arguments about spacing in code review.
- `cargo clippy` is a linter with hundreds of checks that suggest clearer or faster ways to write things.
- `cargo test` compiles and runs your tests (you will write them from module 3 on).

In most Rust teams a pull request does not get merged until `fmt`, `clippy` and `test` all pass in CI, so make them a habit now.

## Errors are help, not punishment

Rust's compiler messages are famously good. Read them top to bottom:

```text
error[E0384]: cannot assign twice to immutable variable `x`
 --> src/main.rs:3:5
  |
2 |     let x = 5;
  |         - first assignment to `x`
3 |     x = 6;
  |     ^^^^^ cannot assign twice to immutable variable
help: consider making this binding mutable: `mut x`
```

1. The **code** (E0384) can be looked up with `rustc --explain E0384`, which prints a short explanation with examples.
2. The **location** is file:line:column, and the snippet underneath shows exactly where.
3. The **help** line often tells you the exact fix.

Two habits save a lot of time. First, fix the **first** error before worrying about the rest: one mistake near the top often causes several follow-on errors further down, and they vanish together. Second, read the labels under the code (`- first assignment to x`): the compiler is telling you a little story about what happened.

> 💡 In this app, when your code fails, the checker translates common error codes into plain English under the compiler output.

> 🧠 Making mistakes and then seeing the answer helps you remember it better than being told up front (Kornell, Hays & Bjork, 2009). Expect to see red. It is part of learning.

### In real code

After a week, a real `src/main.rs` rarely stays at Hello, world. Here is a small but realistic one: it checks a batch of CSV lines from a data export, prints a summary, and keeps a unit test at the bottom of the same file. `cargo run` runs `main`; `cargo test` runs the test.

```rust,check
// src/main.rs of a project created with `cargo new export-check`
const EXPORT: &str = "order_id,amount_gbp
1001,24.50
1002,not-a-number
1003,18.00
1004,
1005,99.99";

/// Parses one CSV line into (order id, amount). Returns None for a bad line.
fn parse_line(line: &str) -> Option<(u32, f64)> {
    let mut parts = line.split(',');
    let id = parts.next()?.trim().parse().ok()?;
    let amount = parts.next()?.trim().parse().ok()?;
    Some((id, amount))
}

fn main() {
    let mut good = 0;
    let mut bad = 0;
    let mut revenue = 0.0;

    for line in EXPORT.lines().skip(1) {
        match parse_line(line) {
            Some((_, amount)) => {
                good += 1;
                revenue += amount;
            }
            None => {
                bad += 1;
                eprintln!("warning: skipped bad line: {line}");
            }
        }
    }

    println!("rows ok: {good}, rows skipped: {bad}");
    println!("revenue: £{revenue:.2}");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_a_good_line() {
        assert_eq!(parse_line("7,1.5"), Some((7, 1.5)));
    }
}
```

Most of the syntax here (`Option`, `match`, `?`) arrives in later modules; what matters now is the workflow around it. Warnings go to `eprintln!` (standard error) so they do not pollute the real output if you pipe it into another tool. The `#[cfg(test)]` block is only compiled by `cargo test`, so tests can live right next to the code they check. In a team you would run `cargo fmt`, `cargo clippy` and `cargo test` before pushing, and CI would run them again.

### Common mistakes

**1. Using a crate you have not added (E0432).** Copying `use rand::Rng;` from a blog post without adding the crate gives an unresolved import error. The fix is `cargo add rand` in the project folder, which puts it in `Cargo.toml`. (The Rust Playground in this app has the most popular crates preinstalled, but your own projects need them listed.)

```rust,check-fail
use rand::Rng; // error[E0432]: unresolved import `rand`

fn main() {
    println!("rolling dice...");
}
```

**2. A typo in a name (E0425).** Write `totl` instead of `total` and you get "cannot find value `totl` in this scope". Read the help line: rustc usually says "a local variable with a similar name exists: `total`". Fix the spelling, or let rust-analyzer's autocomplete type names for you.

**3. Changing a value you never marked as changeable (E0384).** This is the error shown above. The fix is to add `mut` where the help line points (`let mut x = 5;`). Module 1 explains why Rust makes you ask.

### Go deeper

- [The Rust Programming Language, 1.1 Installation](https://doc.rust-lang.org/stable/book/ch01-01-installation.html): rustup on each platform, updating, and the offline docs.
- [The Rust Programming Language, 1.3 Hello, Cargo!](https://doc.rust-lang.org/stable/book/ch01-03-hello-cargo.html): creating, building, checking and releasing a Cargo project.
- [The Rust Programming Language, Appendix D: Useful Development Tools](https://doc.rust-lang.org/stable/book/appendix-04-useful-development-tools.html): rustfmt, rustfix, Clippy and rust-analyzer.
- [Rust by Example: Cargo](https://doc.rust-lang.org/rust-by-example/cargo.html): a quick tour of dependencies and tests with Cargo.
@python
> 🐍 Cargo is like pip, venv, a build tool and pytest rolled into one. Cargo.toml plays the role of pyproject.toml.
@quiz
? Which command checks your code for errors fastest, without producing a program?
- cargo run
+ cargo check
- cargo build --release
= cargo check skips the slowest step (generating machine code), so it is the quickest feedback loop.

? Where does your code live in a new Cargo project?
- Cargo.toml
+ src/main.rs
- target/main.rs
= Cargo.toml describes the project; src/main.rs holds the code; target/ holds build output.

? An error says `help: consider making this binding mutable`. What should you try first?
+ Follow the help: add `mut` where it points
- Delete the line
- Restart the computer
= The help line is usually the exact fix.
@cards
Q: Which tool installs and updates Rust?
A: rustup
Q: Which Cargo command formats your code?
A: cargo fmt
Q: Which Cargo command gives lint suggestions?
A: cargo clippy
Q: Where does `cargo build --release` put the binary?
A: target/release/

### EXERCISE fix-typos | Fix the broken program | stdout | 6
@prompt
This program has three mistakes, so it will not compile. Run it, read each error, and fix them until it prints:

```text
Rust is fast.
Rust is safe.
```
@starter
```rust
fn main() {
    println!("Rust is fast.")
    println("Rust is safe.");
}
```
@solution
```rust
fn main() {
    println!("Rust is fast.");
    println!("Rust is safe.");
}
```
@expected
```text
Rust is fast.
Rust is safe.
```
@rules
count println!\( >= 2 :: Both lines should use println! with the exclamation mark.
not "[^"]*\\n :: Fix the two broken lines rather than merging them into one string with \n.
@hints
- The first line is missing something at the very end.
- The second line calls println without the character that makes it a macro.

# MODULE m01 | Variables, mutability and printing | Store values in names, decide what may change, and print values in useful formats.
@icon 📦
@skills
- Explain immutability by default and why it prevents bugs in concurrent code.
- Use formatting: {}, {:?}, {:.2}, named arguments, inline {var}.
- Know the difference between shadowing and mutation.
@practice
- rustlings
- rbe

## LESSON m01-l1 | Variables and mutability
@videos fcc:Variables, v:lgrConcepts
@goals
- Create variables with let.
- Make a variable changeable with mut, and say why Rust does not do this by default.
- Print values with println! placeholders.
@body
## A variable is a name for a value

```rust
fn main() {
    let apples = 5;
    println!("I have {} apples", apples);
}
```

`let` creates a **variable**: it **binds** a name (`apples`) to a value (`5`). Think of a label stuck on a box, rather than a box you keep refilling. You did not write a type here; Rust worked out that `5` is a whole number and chose the default whole-number type, `i32`. That is **type inference**, and you will lean on it constantly.

The `{}` inside the text is a **placeholder**. `println!` fills each one with the next value listed after the comma. Since Rust 1.58 (early 2022) you can also write the variable's name straight inside the braces, which reads like a Python f-string:

```rust
let apples = 5;
println!("I have {apples} apples");
```

Names use `snake_case` (`total_sales`, not `totalSales`), and the compiler will nudge you with a warning if you do otherwise. A variable you create but never use also gets a friendly warning; start its name with an underscore (`_draft`) if that is deliberate.

## By default, values cannot change

```rust
let score = 10;
score = 11; // error[E0384]: cannot assign twice to immutable variable
```

Variables are **immutable** by default: once bound, the value stays put. When you do want change, you say so up front with `mut`:

```rust
let mut score = 10;
score = score + 1;
score += 1;          // shorthand for score = score + 1
println!("{score}"); // 12
```

Why make you ask? Picture a 300-line function where `threshold` is set at the top. If it is immutable, you know its value everywhere below without reading a single line in between. If anything could change it, you have to check every line. Rust flips the usual default so that the common case (values that never change) is free, and the risky case (values that do) is visible: whenever you see `mut`, something may change. When several threads share data, this matters even more, because most concurrency bugs come from something changing underneath you. The compiler also warns if you write `mut` and never change the value, so the marker stays honest.

Immutable does not mean "constant forever in the program". Each time the function runs, `let score = 10;` creates a fresh variable. It just will not change during that run.

## Printing more than one value

```rust
let name = "Ferris";
let age = 7;
println!("{} is {} years old", name, age);      // by order
println!("{name} is {age} years old");          // by name
println!("{0} likes {1}. {0} is a crab.", name, "Rust"); // by position number
```

Placeholders are filled in order, by position number, or by name. Inline names only work for plain variables: `{age}` is fine, but `{age + 1}` is not. For a calculation, pass it as an argument: `println!("{}", age + 1)`.

[[viz:stack-heap]]

### In real code

A shop's till runs this sort of logic all day: some values are fixed for the whole calculation (the VAT rate, the shop name) and some build up as items are scanned. Notice which variables are `mut` and which are not.

```rust,check
fn main() {
    let shop = "Corner Deli";
    let vat_rate = 0.20; // UK standard rate; never changes during a sale

    // (item, price in pounds before VAT)
    let basket = [("flat white", 2.75), ("croissant", 1.90), ("orange juice", 2.10)];

    let mut subtotal = 0.0;
    let mut items = 0;

    for (name, price) in basket {
        subtotal += price;
        items += 1;
        println!("{name:<14}{price:>7.2}");
    }

    let vat = subtotal * vat_rate;
    let total = subtotal + vat;

    println!("{}", "-".repeat(21));
    println!("{items} items at {shop}");
    println!("{:<14}{subtotal:>7.2}", "subtotal");
    println!("{:<14}{vat:>7.2}", "VAT");
    println!("{:<14}{total:>7.2}", "total (GBP)");
}
```

Only `subtotal` and `items` are `mut`, because they are the only things the loop changes; everything else is computed once and left alone. A reviewer can see at a glance which values move. The `{name:<14}` and `{price:>7.2}` placeholders line the receipt up in columns, which the next lesson covers in detail.

### Common mistakes

**1. Changing a variable you did not mark `mut` (E0384).** Python habits make this the first error almost everyone meets. Add `mut` to the `let`, exactly where the help line points.

```rust,check-fail
fn main() {
    let count = 0;
    count = count + 1; // error[E0384]: cannot assign twice to immutable variable `count`
    println!("{count}");
}
```

**2. Declaring a variable but never giving it a value (E0381).** `let total: i32;` followed by `println!("{total}")` fails with "used binding `total` isn't initialized". Rust never lets you read memory that was not set. Give it a starting value: `let total: i32 = 0;`.

**3. Using a name before its `let` (E0425).** Code runs top to bottom, so `println!("{total}");` on the line before `let total = 3;` gives "cannot find value `total` in this scope". Move the `let` above the line that uses it.

### Go deeper

- [The Rust Programming Language, 3.1 Variables and Mutability](https://doc.rust-lang.org/stable/book/ch03-01-variables-and-mutability.html): the official walk-through of `let`, `mut` and the E0384 error.
- [Rust by Example: Mutability](https://doc.rust-lang.org/rust-by-example/variable_bindings/mut.html): a runnable example of mutable and immutable bindings.
- [Standard library: std::fmt, positional and named parameters](https://doc.rust-lang.org/std/fmt/index.html#positional-parameters): every way to fill a `{}` placeholder.
@python
> 🐍 In Python every variable can be reassigned. In Rust you opt in with `mut`. `println!("{name}")` works like a Python f-string `print(f"{name}")`.
@quiz
? What happens when you compile this?
```rust
let x = 3;
x = 4;
```
- x becomes 4
+ Compile error: cannot assign twice to an immutable variable
- x becomes 7
= Variables are immutable unless declared with `let mut`.

? Which line prints `Total: 12`?
- println!("Total: total");
+ println!("Total: {total}");
- println!(Total: {}, total);
= The text needs quotes, and the value goes into a {} placeholder.

? Why is immutability the default?
+ So that values only change where you can see `mut`, which prevents surprise changes
- Because Rust cannot change memory
- To make programs slower
= Visible mutation is easier to reason about, especially when code runs in parallel.
@cards
Q: Keyword to make a variable changeable?
A: `mut`, as in `let mut x = 0;`
Q: Two ways to print variable `n` with println!
A: `println!("{}", n)` and `println!("{n}")`
Q: Error code for assigning twice to an immutable variable?
A: E0384

### EXERCISE counter-mut | Make it count | stdout | 6
@prompt
This program should count from 0 up to 3 and print each step, but it does not compile. Make the smallest change that fixes it. Expected output:

```text
count = 0
count = 1
count = 2
count = 3
```
@starter
```rust
fn main() {
    let count = 0;
    println!("count = {count}");
    count = count + 1;
    println!("count = {count}");
    count = count + 1;
    println!("count = {count}");
    count += 1;
    println!("count = {count}");
}
```
@solution
```rust
fn main() {
    let mut count = 0;
    println!("count = {count}");
    count = count + 1;
    println!("count = {count}");
    count = count + 1;
    println!("count = {count}");
    count += 1;
    println!("count = {count}");
}
```
@expected
```text
count = 0
count = 1
count = 2
count = 3
```
@rules
has let\s+mut\s+count :: The fix is to declare count as mutable: let mut count = 0;
not println!\("count = \d :: Print the variable with {count}, not a typed number.
count count\s*(\+=|=\s*count\s*\+) >= 3 :: Keep the three lines that add 1 to count; the point is to change the variable.
@hints
- Read the help line in the error.
- Only the first line needs to change.

### EXERCISE receipt | Print a receipt | stdout | 8
@prompt
Using the variables given, print exactly:

```text
Item: Coffee
Qty: 2
Name: Coffee, Qty: 2
```

Use placeholders. Do not type the words Coffee or 2 directly in the text.
@starter
```rust
fn main() {
    let item = "Coffee";
    let qty = 2;
    // your three println! lines
}
```
@solution
```rust
fn main() {
    let item = "Coffee";
    let qty = 2;
    println!("Item: {item}");
    println!("Qty: {}", qty);
    println!("Name: {item}, Qty: {qty}");
}
```
@expected
```text
Item: Coffee
Qty: 2
Name: Coffee, Qty: 2
```
@rules
count println! >= 3 :: Print the three lines with three println! calls.
not println!\("[^"]*(Coffee|\b2\b) :: Use placeholders like {item} and {qty} instead of typing Coffee or 2 into the text.
@wrong
```rust
fn main() {
    let item = "Coffee";
    let qty = 2;
    println!("Item: Coffee");
    println!("Qty: 2");
    println!("Name: Coffee, Qty: 2");
}
```
@hints
- println!("Item: {item}"); is one way to write the first line.

## LESSON m01-l2 | Constants, shadowing and formatting
@videos v:lgrConcepts
@goals
- Declare constants with a type.
- Use shadowing to transform a value under the same name.
- Format numbers: decimal places, padding, debug output.
@body
## Constants

```rust
const SECONDS_PER_HOUR: u32 = 60 * 60;
const VAT_RATE: f64 = 0.20;
```

A **constant** is a value baked into the program when it is compiled. Three rules set it apart from `let`:

- Its **type must be written out** (`u32` is a whole-number type, `f64` a decimal one; module 2 explains them). Rust will not infer it.
- Its value must be something the compiler can work out on its own, like `60 * 60`. It cannot depend on anything that only exists when the program runs, such as user input or a file.
- It is named in `SCREAMING_SNAKE_CASE`, so a reader can tell at a glance that it never changes.

Constants can live outside any function, at the top of the file, and every function can use them. That makes them the right home for the "magic numbers" in data code: thresholds, unit conversions, column widths, retry limits. Writing `if latency_ms > SLOW_REQUEST_MS` tells the next reader far more than `if latency_ms > 750`.

## Shadowing: a new variable with the same name

```rust
let input = "42";                         // text, as it arrived
let input: i32 = input.parse().unwrap();  // now a number
let input = input * 2;                    // 84
println!("{input}");
```

Each `let` creates a **brand-new** variable that happens to reuse the name, and the old one is hidden (**shadowed**) from that point on. It is like writing a fresh label and sticking it over the old one. This differs from `mut` in two ways:

- With `mut` you change the value, but the **type stays the same**. A `mut` number can never become text.
- With shadowing you can change the **type** too, and each new variable is still immutable.

Shadowing shines when you clean data step by step: raw text, then trimmed text, then a parsed number, then a scaled number. You keep one sensible name (`input`, `price`) instead of inventing `input_str`, `input_trimmed`, `input_num`, and nothing can accidentally use a half-cleaned version later.

Shadowing also respects **scope**: a `let` inside a pair of braces `{ }` only hides the outer name until the closing brace.

```rust
let unit = "C";
{
    let unit = "F";       // shadows only inside this block
    println!("{unit}");   // F
}
println!("{unit}");       // C again
```

## Formatting cheatsheet

The text inside `{}` after a colon is a tiny formatting language. The pattern is `{name:fill align width .precision}`, with every part optional:

```rust
let pi = 3.14159;
println!("{:.2}", pi);        // 3.14     two decimal places
println!("[{:>6}]", 42);      // [    42] right-aligned in 6 spaces
println!("[{:<6}]", 42);      // [42    ] left-aligned
println!("[{:^6}]", 42);      // [  42  ] centred
println!("[{:*>6}]", 42);     // [****42] fill with * instead of spaces
println!("[{:06.1}]", 2.5);   // [0002.5] zero-padded, one decimal
println!("{:+.1}", 1.26);     // +1.3     always show the sign
println!("{:?}", (1, "a"));   // (1, "a") debug view of a value
println!("{{literal braces}}"); // {literal braces}
```

`{:?}` is **Debug** formatting: a developer's view of a value, quotes and all. Plain `{}` (**Display**) is for output meant for people, and many types, such as tuples, only offer the Debug view. `{:#?}` pretty-prints a bigger value over several lines, which you will use constantly to inspect data while you work.

Two cousins of `println!` use exactly the same formatting: `format!` builds a `String` instead of printing it, and `eprintln!` prints to standard error, which is where warnings and logs should go.

### In real code

A nightly job that turns raw price data into a neat, aligned report uses all three ideas: constants for the settings, shadowing to clean each value, and format specifiers to line up the columns.

```rust,check
const COL_WIDTH: usize = 12;
const PRICE_DECIMALS: usize = 2;
const ALERT_CHANGE_PCT: f64 = 5.0;

fn main() {
    // Raw values as they came out of a spreadsheet export: text with stray spaces.
    let ticker = " BARC ";
    let open = "  186.40";
    let close = "197.12 ";

    // Shadowing: same name, new type, one cleaning step per line.
    let ticker = ticker.trim();
    let open: f64 = open.trim().parse().unwrap();
    let close: f64 = close.trim().parse().unwrap();

    let change_pct = (close - open) / open * 100.0;
    let flag = if change_pct.abs() >= ALERT_CHANGE_PCT { "ALERT" } else { "" };

    println!("{:<COL_WIDTH$}{:>COL_WIDTH$}{:>COL_WIDTH$}{:>COL_WIDTH$}", "ticker", "open", "close", "change");
    println!(
        "{ticker:<COL_WIDTH$}{open:>COL_WIDTH$.PRICE_DECIMALS$}{close:>COL_WIDTH$.PRICE_DECIMALS$}{change_pct:>+11.1}% {flag}"
    );

    let summary = format!("{ticker} moved {change_pct:+.1}% today");
    eprintln!("log: {summary}");
}
```

The `$` syntax (`{:>COL_WIDTH$}`) reads the width from a constant or variable, so changing one line resizes every column. Shadowing turns each raw text value into a clean number without leaving the messy versions lying around, and `format!` builds the log line as a `String` that could be sent anywhere, not just printed.

### Common mistakes

**1. Trying to change a variable's type with `mut` (E0308).** `let mut spaces = "   "; spaces = spaces.len();` fails with mismatched types, because a `mut` variable keeps its type for life. Use shadowing instead: `let spaces = spaces.len();`.

```rust,check-fail
fn main() {
    let mut reading = " 21.5 ";
    reading = reading.trim().parse::<f64>().unwrap(); // error[E0308]: mismatched types
    println!("{reading}");
}
```

**2. Printing a tuple or similar value with `{}` (E0277).** `println!("{}", (1, "a"))` gives "doesn't implement std::fmt::Display". Tuples have no single human-friendly format, so Rust only offers the developer view. Use `{:?}` (or `{:#?}`).

**3. Computing a constant with something that runs at run time (E0015).** `const NAME: String = String::from("deli");` fails with "cannot call non-const associated function". A constant must be computable by the compiler. For fixed text, use a string slice: `const NAME: &str = "deli";`.

### Go deeper

- [The Rust Programming Language, 3.1 Declaring Constants](https://doc.rust-lang.org/stable/book/ch03-01-variables-and-mutability.html#declaring-constants) and [Shadowing](https://doc.rust-lang.org/stable/book/ch03-01-variables-and-mutability.html#shadowing): the official explanation of both, with the E0308 example.
- [Rust by Example: Scope and Shadowing](https://doc.rust-lang.org/rust-by-example/variable_bindings/scope.html): shadowing inside and outside blocks.
- [Standard library: std::fmt, Formatting Parameters](https://doc.rust-lang.org/std/fmt/index.html#formatting-parameters): width, fill, alignment, sign, zero-padding and precision in full.
- [Rust by Example: Formatted print](https://doc.rust-lang.org/rust-by-example/hello/print.html): positional, named and padded arguments with runnable examples.
@python
> 🐍 `{:.2}` is the same idea as Python's `f"{pi:.2f}"`. `{:?}` is close to Python's `repr()`.
@quiz
? What prints?
```rust
let x = 5;
let x = x * 10;
println!("{x}");
```
- 5
+ 50
- Compile error
= The second `let` shadows the first x with a new variable equal to 50.

? Which can change the type of a value under the same name?
- mut
+ Shadowing with a new let
- const
= mut keeps the type; a new let can bind a value of a different type.

? What does `println!("{:.1}", 2.75)` print?
- 2.75
+ 2.8
- 3
= .1 means one digit after the decimal point, rounded.
@cards
Q: How do you name constants in Rust?
A: SCREAMING_SNAKE_CASE, with the type written: `const MAX: u32 = 10;`
Q: mut vs shadowing?
A: mut changes the value, same type; shadowing makes a new variable, and the type may change.
Q: Format a float with 2 decimals
A: `{:.2}`

### EXERCISE shadow-clean | Clean a value with shadowing | stdout | 8
@prompt
Use shadowing (several `let temp = ...` lines) to turn the text `" 21.5 "` into a number, convert it from Celsius to Fahrenheit (F = C × 9 / 5 + 32), and print it with one decimal place:

```text
70.7
```

`.trim()` removes spaces from text and `.parse::<f64>().unwrap()` turns text into a decimal number.
@starter
```rust
fn main() {
    let temp = " 21.5 ";
    // let temp = ...  (trim)
    // let temp = ...  (parse)
    // let temp = ...  (convert)
    println!("{:.1}", temp);
}
```
@solution
```rust
fn main() {
    let temp = " 21.5 ";
    let temp = temp.trim();
    let temp = temp.parse::<f64>().unwrap();
    let temp = temp * 9.0 / 5.0 + 32.0;
    println!("{:.1}", temp);
}
```
@expected
```text
70.7
```
@rules
count let\s+temp\b >= 4 :: Use shadowing: several let temp = ... lines, one per step (trim, parse, convert).
has \.trim\(\) :: Remove the spaces with .trim().
has parse :: Turn the text into a number with .parse::<f64>().
not 70\.7 :: Compute the answer; do not type 70.7 yourself.
@hints
- Floats must be written with a decimal point: 9.0, not 9.
- 21.5 × 9 / 5 + 32 = 70.7

# MODULE m02 | Data types | Numbers, true/false, characters, tuples and arrays: the building blocks of all data.
@icon 🔢
@skills
- Choose integer and float types deliberately (i32, u64, f64) and explain overflow.
- Convert between numeric types safely with as, From and try_from.
- Use tuples and fixed-size arrays.
@practice
- rustlings
- rbe

## LESSON m02-l1 | Numbers: integers and floats
@videos fcc:Numbers & Binary System
@goals
- Pick between signed and unsigned integers and between i32, i64 and u8.
- Do arithmetic and know why 7 / 2 is 3.
- Convert types with as.
@body
## Every value has a type

Rust must know the **type** of every value at compile time. The type decides how many bytes the value takes in memory and which operations make sense on it: you can divide two numbers, but not a number by a piece of text. Most of the time Rust works the type out for you (**type inference**), and you can always write it yourself after a colon:

```rust
let a = 10;          // Rust picks i32, the default whole number
let b: u8 = 255;     // you chose u8
let c = 2.5;         // f64, the default decimal
let d: f32 = 2.5;    // you chose f32
let e = 7_u64;       // a suffix sets the type of a literal
let big = 1_000_000; // underscores are just for readability
```

If you know NumPy, this will feel familiar: `int32`, `uint8` and `float64` dtypes are exactly the same idea. The difference is that in Rust every single variable has a dtype, checked before the program runs.

## Integers

| Type | Range | Use it for |
|---|---|---|
| `i32` | about ±2.1 billion | the default whole number |
| `i64` | about ±9.2 × 10¹⁸ | big counts, Unix timestamps in milliseconds, money in pence |
| `u8` | 0 to 255 | bytes, pixel values, small codes |
| `u32`, `u64` | 0 upwards | counts and IDs that can never be negative |
| `usize` | 64 bits on most modern machines | indexes and lengths of collections |

`i` means **signed** (can be negative) and `u` means **unsigned** (zero or more). The number is how many **bits** (binary digits) the value uses; 8 bits can hold 2⁸ = 256 different values, so a `u8` covers 0 to 255 and an `i8` covers −128 to 127. Pick the type that describes your data: an age fits a `u8`, a row count wants a `u64` or `usize`, a temperature difference can be negative so it wants a signed type.

## Floats

Decimal numbers are **floating-point**: `f64` (the default, about 15 to 16 significant digits) and `f32` (about 7, half the memory, common in ML models and GPU work). Floats are approximations, just like in Python: `0.1 + 0.2` is `0.30000000000000004`. So never compare floats with `==` after arithmetic; check that the difference is tiny, as in `(x - y).abs() < 1e-9`. Floats bring their maths with them as methods: `x.sqrt()`, `x.powi(2)`, `x.round()`, `x.abs()`. And for money, store whole pence in an integer rather than pounds in a float.

## Arithmetic

```rust
let sum = 5 + 3;        // 8
let diff = 5 - 3;       // 2
let prod = 5 * 3;       // 15
let quot = 7 / 2;       // 3   integer division drops the remainder
let neg = -7 / 2;       // -3  it rounds towards zero, unlike Python's //
let rem = 7 % 2;        // 1   remainder
let real = 7.0 / 2.0;   // 3.5
```

Rust never mixes types behind your back. `5 + 2.0` is a compile error, and so is adding an `i32` to an `i64`. You convert first, and the conversion is visible in the code:

```rust
let n = 5;
let avg = n as f64 / 2.0;            // 2.5   as: quick numeric conversion
let wide: i64 = i64::from(n);        // From: only exists when it can never lose data
let small = u8::try_from(300_i32);   // TryFrom: Err(...) because 300 does not fit in a u8
```

`as` always succeeds, but it can quietly lose information: `300 as u8` is 44 (the extra bits are chopped off) and `2.9 as i32` is 2. Use it when you know the value fits, such as `count as f64` for an average. When it might not fit, `try_from` makes you deal with the failure, which is what you want when the number came from a file or a user.

## Overflow

A `u8` cannot hold 256. In a debug build, `255_u8 + 1` makes the program **panic** (stop with an error message) instead of silently giving a wrong answer. In a release build, for speed, it wraps round to 0. When overflow is possible, say exactly what you want:

- `x.checked_add(1)` gives back "nothing" (`None`) on overflow, so you can handle it.
- `x.saturating_add(1)` stops at the maximum, handy for counters and pixel brightness.
- `x.wrapping_add(1)` wraps on purpose, used in hashing and checksums.

### In real code

A monitoring service collects request latencies as whole milliseconds and needs a few statistics. Getting the types right is most of the job: small values in `u32`, a big running total in `u64`, the mean in `f64`, and a safe conversion where data might not fit.

```rust,check
fn main() {
    // Response times in milliseconds from one minute of traffic.
    let latencies_ms: [u32; 8] = [120, 95, 3_400, 210, 88, 101, 760, 133];
    let slo_ms: u32 = 750; // service-level objective

    let mut total_ms: u64 = 0; // u64: sums of many u32 values can outgrow u32
    let mut slow: u32 = 0;
    let mut worst: u32 = 0;

    for ms in latencies_ms {
        total_ms += u64::from(ms); // widening, can never fail
        if ms > slo_ms {
            slow += 1;
        }
        if ms > worst {
            worst = ms;
        }
    }

    let count = latencies_ms.len(); // usize
    let mean_ms = total_ms as f64 / count as f64;
    let slow_pct = slow as f64 / count as f64 * 100.0;

    println!("requests : {count}");
    println!("mean     : {mean_ms:.1} ms");
    println!("worst    : {worst} ms");
    println!("over SLO : {slow} ({slow_pct:.1}%)");

    // A dashboard widget stores the worst latency in seconds as a u8.
    let worst_s = worst / 1000;
    match u8::try_from(worst_s) {
        Ok(s) => println!("widget   : {s} s"),
        Err(_) => println!("widget   : off the scale"),
    }

    // An error budget that must never go below zero.
    let budget: u32 = 2;
    println!("budget   : {} left", budget.saturating_sub(slow));
}
```

`u64::from` widens safely, `as f64` is fine for an average because nothing is lost that matters, and `try_from` handles the case where a value is too big for a small type. `saturating_sub` keeps the error budget at 0 instead of crashing or wrapping round to four billion when there are more slow requests than allowed. These are the same decisions you make with dtypes in pandas, only checked by the compiler.

### Common mistakes

**1. Mixing integers and floats (E0277).** `let mean = total / 2.0;` where `total` is an integer fails with "cannot add/divide a float to an integer". Convert one side explicitly: `total as f64 / 2.0`.

```rust,check-fail
fn main() {
    let total = 17;
    let mean = total / 2.0; // error[E0277]: cannot divide `{integer}` by `{float}`
    println!("{mean}");
}
```

**2. Treating `.len()` as an `i32` (E0308).** `let n: i32 = readings.len();` fails with mismatched types, because lengths are `usize`. Either keep it as `usize`, or convert where you need to: `readings.len() as f64` for maths.

**3. Calling a float method on an integer (E0599 or E0689).** `16.sqrt()` gives E0689 (Rust cannot tell which number type you mean) and `n.sqrt()` on an `i32` gives E0599 (no such method). Square roots are float maths: write `16.0_f64.sqrt()` or `(n as f64).sqrt()`.

### Go deeper

- [The Rust Programming Language, 3.2 Integer Types](https://doc.rust-lang.org/stable/book/ch03-02-data-types.html#integer-types) and [Integer Overflow](https://doc.rust-lang.org/stable/book/ch03-02-data-types.html#integer-overflow): every integer type and what happens in debug and release builds.
- [Rust by Example: Casting](https://doc.rust-lang.org/rust-by-example/types/cast.html): exactly what `as` does when a value does not fit.
- [Standard library: i32::checked_add](https://doc.rust-lang.org/std/primitive.i32.html#method.checked_add): the checked, saturating and wrapping families on one page.
@python
> 🐍 Python's int grows forever and Python converts int to float for you. Rust has fixed-size numbers and wants every conversion written down. NumPy users will recognise dtypes like int32, uint8 and float64: Rust's types are the same idea.
@quiz
? What is `7 / 2` when both are integers?
- 3.5
+ 3
- 4
= Integer division drops the remainder.

? Which type fits a pixel's brightness from 0 to 255?
+ u8
- i8
- f32
= u8 holds exactly 0 to 255.

? What does `let x = 3 + 1.5;` do?
- x = 4.5
+ Compile error: cannot add an integer and a float
- x = 4
= Convert explicitly, for example 3.0 + 1.5 or 3 as f64 + 1.5.
@cards
Q: Default integer type?
A: i32
Q: Default float type?
A: f64
Q: Type used for indexes and lengths?
A: usize
Q: How to convert an i32 `n` to f64?
A: `n as f64`
Q: What is `17 % 5`?
A: 2

### EXERCISE c-to-f | Temperature converter | tests | 8
@prompt
Write a function `celsius_to_fahrenheit` that takes an `f64` and returns an `f64`, using F = C × 9 / 5 + 32. Do not write `main`; the checker supplies it.

Functions are covered properly in module 3. For now: the value after the last line (with no semicolon) is what the function returns.
@starter
```rust
fn celsius_to_fahrenheit(c: f64) -> f64 {
    // replace 0.0 with the formula
    0.0
}
```
@solution
```rust
fn celsius_to_fahrenheit(c: f64) -> f64 {
    c * 9.0 / 5.0 + 32.0
}
```
@tests
freezing point :: assert_eq!(celsius_to_fahrenheit(0.0), 32.0);
boiling point :: assert_eq!(celsius_to_fahrenheit(100.0), 212.0);
body temperature :: assert!((celsius_to_fahrenheit(37.0) - 98.6).abs() < 1e-9);
minus forty :: assert_eq!(celsius_to_fahrenheit(-40.0), -40.0);
@rules
has \* *9\.0|9\.0 *\*|1\.8 :: Use the formula C × 9 / 5 + 32.
not \bif\b|\bmatch\b :: One formula works for every temperature; no if or match needed.
@wrong
```rust
fn celsius_to_fahrenheit(c: f64) -> f64 {
    if c == 0.0 { 32.0 } else if c == 100.0 { 212.0 } else if c == -40.0 { -40.0 } else { c * 1.8 + 32.0 }
}
```
@hints
- Use 9.0 and 5.0, not 9 and 5.
- No semicolon after the last expression.

### EXERCISE avg-int | Average of whole numbers | tests | 8
@prompt
Write `average(a: i32, b: i32, c: i32) -> f64` that returns the mean of three whole numbers as a decimal. `average(1, 2, 2)` should be `1.666...`, not `1`.
@starter
```rust
fn average(a: i32, b: i32, c: i32) -> f64 {
    0.0
}
```
@solution
```rust
fn average(a: i32, b: i32, c: i32) -> f64 {
    (a + b + c) as f64 / 3.0
}
```
@tests
whole result :: assert_eq!(average(3, 3, 3), 3.0);
fraction kept :: assert!((average(1, 2, 2) - 5.0 / 3.0).abs() < 1e-9);
negatives :: assert_eq!(average(-3, 0, 3), 0.0);
@rules
has as f64 :: Convert the integer total to a float with as f64 before dividing.
not \bif\b|\bmatch\b :: One expression is enough; no special cases.
@hints
- Add the integers first, then convert with `as f64` before dividing.

## LESSON m02-l2 | Booleans, characters, tuples and arrays
@videos fcc:Chars, Bools & Unit Types, fcc:Tuples
@goals
- Use bool and char.
- Group values in a tuple and pull them apart.
- Store a fixed list in an array and index it.
@body
## bool and char

```rust
let is_ready: bool = true;
let grade: char = 'A';   // single quotes: exactly one character
let crab = '🦀';         // a char can be any Unicode character
let digit = '7';
```

A `bool` is `true` or `false`, and it is what every condition in Rust must be. Comparisons produce one: `==`, `!=`, `<`, `>`, `<=`, `>=`. Combine them with `&&` (and), `||` (or) and `!` (not). `&&` and `||` **short-circuit**: in `count > 0 && total / count > 10`, the division is never attempted when `count` is 0.

A `char` is one Unicode character, stored in 4 bytes so it can hold anything from `'a'` to `'京'` to an emoji. Text in double quotes (`"a"`) is a string, a different type, even when it is one letter long. Chars come with handy methods for cleaning data: `c.is_ascii_digit()`, `c.is_alphabetic()`, `c.to_ascii_uppercase()`, and `c.to_digit(10)`, which turns `'7'` into the number 7.

## The unit type `()`

`()` (say "unit") is Rust's "no meaningful value". A function that returns nothing actually returns `()`, and a block that ends in a semicolon evaluates to `()`. You will rarely write it, but you will see it in error messages such as "expected `i32`, found `()`", so learn to recognise it: it usually means a stray semicolon.

## Tuples: a few values of different types

```rust
let person: (&str, i32, f64) = ("Asha", 31, 1.68);
let (name, age, height) = person;   // destructuring: unpack into three variables
println!("{name} is {age}");
println!("{}", person.2);           // 1.68  access by position with .0, .1, .2
let (_, just_age, _) = person;      // _ ignores the parts you do not need
```

A tuple groups a fixed number of values, and each position can have its own type. The type is written as the types in brackets: `(&str, i32, f64)`. Tuples are perfect for small, temporary groupings, such as a function that returns two results like `(min, max)`, or a `(timestamp, value)` reading. When a grouping has a meaning of its own and gets passed around a lot, give it named fields with a `struct` instead (module 6), because `reading.1` tells a reader much less than `reading.value`.

## Arrays: a fixed number of values of one type

```rust
let days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
let scores: [i32; 3] = [90, 75, 88];   // [type; length]
let zeros = [0.0; 10];                  // ten zeros
let grid = [[0_u8; 3]; 2];              // 2 rows of 3: a tiny 2D array
println!("{}", days[0]);                // Mon (indexes start at 0)
println!("{}", scores.len());           // 3
println!("{:?}", scores);               // [90, 75, 88]
println!("{}", scores.contains(&75));   // true
```

An array's length is part of its type: `[i32; 3]` and `[i32; 4]` are different types. Arrays live directly on the stack, which makes them very fast, and they suit data whose size is fixed by nature: the seven days of a week, the RGB channels of a pixel, the 12 months of a year.

Reading `scores[10]` makes the program **panic** with "index out of bounds" instead of quietly reading whatever memory sits next to the array, which is what C would do. That check is one of Rust's safety guarantees. If an index might be out of range, ask politely with `scores.get(10)`, which hands back "nothing" instead of panicking; you will handle that answer properly in module 9.

You can also borrow a section of an array as a **slice**: `&scores[0..2]` is the first two scores. Slices come back in module 5.

Arrays cannot grow or shrink. For a list whose size you only know at run time, use a `Vec` (module 8).

### In real code

An air-quality dashboard keeps one reading per day for a week. Each day is a tuple of the day's name and its PM2.5 level, and the week is an array of seven of them. The program finds the worst day, counts unhealthy days, and gives each day a one-letter band.

```rust,check
const UNHEALTHY_PM25: f64 = 35.0; // micrograms per cubic metre

fn main() {
    let week: [(&str, f64); 7] = [
        ("Mon", 12.4),
        ("Tue", 18.9),
        ("Wed", 41.2),
        ("Thu", 36.7),
        ("Fri", 22.0),
        ("Sat", 9.8),
        ("Sun", 15.3),
    ];

    let mut worst = week[0];
    let mut unhealthy_days = 0;

    for (day, pm25) in week {
        let unhealthy: bool = pm25 >= UNHEALTHY_PM25;
        let band: char = if pm25 < 15.0 {
            'G' // good
        } else if pm25 < UNHEALTHY_PM25 {
            'M' // moderate
        } else {
            'U' // unhealthy
        };

        if unhealthy {
            unhealthy_days += 1;
        }
        if pm25 > worst.1 {
            worst = (day, pm25);
        }
        println!("{day}  {pm25:>5.1}  {band}");
    }

    let (worst_day, worst_level) = worst;
    println!("worst day: {worst_day} at {worst_level:.1}");
    println!("unhealthy days: {unhealthy_days} of {}", week.len());
}
```

The type `[(&str, f64); 7]` says it all: exactly seven items, each a pair of a name and a number. The `for` loop destructures each tuple into `day` and `pm25`, `worst` is a tuple that gets replaced as a bigger reading turns up, and the final `let (worst_day, worst_level) = worst;` unpacks it for printing. The `bool` and the `char` make each decision explicit and easy to test.

### Common mistakes

**1. Double quotes where a char is expected (E0308).** `let grade: char = "A";` fails with mismatched types, expected `char`, found `&str`. Use single quotes for one character: `'A'`.

```rust,check-fail
fn main() {
    let grade: char = "A"; // error[E0308]: mismatched types
    println!("{grade}");
}
```

**2. Indexing a tuple with square brackets (E0608).** `t[1]` gives "cannot index into a value of type". Square brackets are for arrays and lists; tuples use a dot and a number: `t.1`.

**3. An array of the wrong length (E0308).** `let rgb: [u8; 3] = [255, 128];` fails with mismatched types, "expected an array with a size of 3, found one with a size of 2". The length is part of the type, so the number of values must match exactly.

### Go deeper

- [The Rust Programming Language, 3.2 Compound Types](https://doc.rust-lang.org/stable/book/ch03-02-data-types.html#compound-types): tuples, arrays and invalid array access.
- [Rust by Example: Tuples](https://doc.rust-lang.org/rust-by-example/primitives/tuples.html): destructuring and returning several values from a function.
- [Rust by Example: Arrays and Slices](https://doc.rust-lang.org/rust-by-example/primitives/array.html): array types, slices and the safe `.get()`.
- [Standard library: char](https://doc.rust-lang.org/std/primitive.char.html): every method a character has, from `is_alphabetic` to `to_digit`.
@python
> 🐍 Tuples work like Python tuples, but `t.0` replaces `t[0]`. A Rust array is like a fixed-length NumPy array of a single dtype, not like a Python list.
@quiz
? Which is a valid char?
- "a"
+ 'a'
- 'ab'
= A char uses single quotes and holds exactly one character.

? `let t = (1, 2.5, 'x');` How do you get 2.5?
- t[1]
+ t.1
- t.get(1)
= Tuples use .0, .1, .2 by position.

? What happens when you read index 5 of a 3-element array at runtime?
- You get 0
- You get random memory
+ The program panics with "index out of bounds"
= Rust checks bounds, so it stops instead of reading memory it should not.
@cards
Q: Type of an array of five i32 values?
A: `[i32; 5]`
Q: What is `()`?
A: The unit type: "no value". Functions with no return value return it.
Q: Destructure a pair `p` into a and b
A: `let (a, b) = p;`

### EXERCISE min-max | Min and max of a pair | tests | 8
@prompt
Write `min_max(a: i32, b: i32) -> (i32, i32)` that returns a tuple with the smaller number first. Use `if a < b { ... } else { ... }`: an `if` can produce a value in Rust.
@starter
```rust
fn min_max(a: i32, b: i32) -> (i32, i32) {
    (a, b)
}
```
@solution
```rust
fn min_max(a: i32, b: i32) -> (i32, i32) {
    if a < b { (a, b) } else { (b, a) }
}
```
@tests
already ordered :: assert_eq!(min_max(1, 2), (1, 2));
reversed :: assert_eq!(min_max(9, -3), (-3, 9));
equal :: assert_eq!(min_max(4, 4), (4, 4));
@rules
has \bif\b :: Use an if / else expression that returns a tuple.
not \.min\(|\.max\(|cmp:: :: Practise the if expression rather than min() and max().
@hints
- Each branch of the if returns a tuple, with no semicolon.

### EXERCISE array-sum | Weekly step count | tests | 8
@prompt
Write `total(steps: [u32; 7]) -> u32` that adds up a week of step counts. Use a `for` loop: `for s in steps { ... }` visits each value. You will need a `let mut sum = 0;`.
@starter
```rust
fn total(steps: [u32; 7]) -> u32 {
    0
}
```
@solution
```rust
fn total(steps: [u32; 7]) -> u32 {
    let mut sum = 0;
    for s in steps {
        sum += s;
    }
    sum
}
```
@tests
all zero :: assert_eq!(total([0; 7]), 0);
a week :: assert_eq!(total([1000, 2000, 3000, 4000, 5000, 6000, 7000]), 28000);
@rules
has \bfor\b :: Add the values with a for loop.
has let\s+mut :: Keep a running total in a let mut variable.
not \.sum\( :: .sum() would work, but this exercise practises the for loop. You will use .sum() in module 13.
@wrong
```rust
fn total(steps: [u32; 7]) -> u32 {
    steps.iter().sum()
}
```
@hints
- Start with let mut sum = 0; and add each value with sum += s;
- Return sum on the last line, with no semicolon.

# MODULE m03 | Functions and control flow | Package code into functions and make decisions and loops.
@icon 🔀
@skills
- Write small, pure functions with clear signatures; this is how Rust code is reviewed.
- Use expressions (if, match, blocks) as values.
- Choose between loop, while and for over ranges.
@practice
- rustlings
- exercism

## LESSON m03-l1 | Functions, statements and expressions
@videos fcc:Statements & Expressions, fcc:Functions
@goals
- Define functions with parameters and a return type.
- Explain the difference between a statement and an expression.
- Return a value with or without the return keyword.
@body
## Defining a function

```rust
fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn main() {
    let total = add(2, 3);
    println!("{total}"); // 5
}
```

A function is a named, reusable piece of work: values go in, a value comes out. Reading the first line from left to right:

- `fn add` names the function. Names use `snake_case`, and it does not matter whether a function is written above or below the code that calls it.
- `(a: i32, b: i32)` are the **parameters**. Each one must have a type. Rust infers types inside a function body, but never in a signature, so the first line is a contract that callers and reviewers can trust without reading the body.
- `-> i32` is the **return type**: what the caller gets back. Leave it out and the function returns `()`, "nothing".
- The last line `a + b` has **no semicolon**, so its value is what the function returns.

Small functions with clear signatures are how Rust code is organised and reviewed. A function like `fn fahrenheit(c: f64) -> f64` that only uses its inputs (a **pure** function) is easy to name, easy to test, and easy to reuse. In data code, think of each cleaning or scoring step as its own small function, then chain them in `main`.

## Statements vs expressions

This is the idea that makes Rust's syntax click.

- An **expression** produces a value: `5`, `a + b`, `add(1, 2)`, and also a whole block `{ ... }` or an `if`.
- A **statement** does something and produces no value: `let x = 5;` is a statement.
- Putting a semicolon after an expression turns it into a statement and throws its value away.

A block in braces is an expression whose value is its last line, as long as that line has no semicolon:

```rust
let y = {
    let x = 3;
    x + 1      // no semicolon: the block's value is 4
};
```

A function body is just such a block, which is why the last line becomes the return value. This is the classic beginner bug:

```rust
fn double(n: i32) -> i32 {
    n * 2;   // error[E0308]: mismatched types, expected i32, found ()
}
```

The semicolon made the last line a statement, so the body's value is `()`, not an `i32`, and the compiler points straight at it (it even suggests removing the semicolon). Remove it and the function works.

You can also leave a function early with `return value;`. Idiomatic Rust keeps `return` for **early exits**, such as guard checks at the top of a function, and lets the last expression carry the normal result:

```rust
fn safe_ratio(part: f64, whole: f64) -> f64 {
    if whole == 0.0 {
        return 0.0;        // early exit for the awkward case
    }
    part / whole           // the normal result
}
```

A function can hand back several values at once by returning a tuple, such as `-> (f64, f64)` for a minimum and maximum.

### In real code

Feature engineering for an ML model is a chain of small, pure functions: each takes numbers in and gives a number out. Here three helpers standardise a value (a z-score), clip outliers, and label the result, and `main` wires them together.

```rust,check
/// How many standard deviations `x` is from the mean.
fn z_score(x: f64, mean: f64, std_dev: f64) -> f64 {
    if std_dev == 0.0 {
        return 0.0; // every value is identical, so nothing stands out
    }
    (x - mean) / std_dev
}

/// Keeps a value inside [low, high], a common way to tame outliers.
fn clip(x: f64, low: f64, high: f64) -> f64 {
    if x < low {
        low
    } else if x > high {
        high
    } else {
        x
    }
}

fn label(z: f64) -> &'static str {
    if z.abs() >= 2.0 { "outlier" } else { "normal" }
}

/// Mean and standard deviation of eight values, returned together as a tuple.
fn stats(values: [f64; 8]) -> (f64, f64) {
    let mean = values.iter().sum::<f64>() / 8.0;
    let variance = values.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / 8.0;
    (mean, variance.sqrt())
}

fn main() {
    let basket_values = [23.0, 31.5, 27.0, 29.5, 140.0, 25.0, 30.5, 28.0]; // one big spender
    let (mean, sd) = stats(basket_values);
    println!("mean {mean:.2}, sd {sd:.2}");

    for v in basket_values {
        let z = z_score(v, mean, sd);
        let feature = clip(z, -2.5, 2.5);
        println!("{v:>6.1} -> z {z:>5.2} -> feature {feature:>5.2} ({})", label(z));
    }
}
```

Each helper does one job, has a signature that explains itself, and could be unit-tested on its own. `z_score` uses `return` only for the awkward zero case, `clip` and `label` return whole `if` expressions (`&'static str` just means fixed text built into the program), and `stats` returns a tuple that `main` destructures. The `.iter().sum()` and `.map(...)` calls are iterators, a preview of module 13.

### Common mistakes

**1. A semicolon on the last line (E0308).** The body then evaluates to `()` instead of the promised type. Delete the semicolon so the value is returned.

```rust,check-fail
fn percent(part: f64, whole: f64) -> f64 {
    part / whole * 100.0; // error[E0308]: mismatched types, expected `f64`, found `()`
}

fn main() {
    println!("{}", percent(1.0, 4.0));
}
```

**2. The wrong number of arguments (E0061).** Calling `add(1)` when `add` takes two gives "this function takes 2 arguments but 1 argument was supplied". Rust has no default arguments; pass every value, or write a second function with a clearer name.

**3. Using another function's variable (E0425).** A variable made with `let` inside `main` does not exist inside `helper`, so using it there gives "cannot find value in this scope". Pass it in as a parameter: `fn helper(total: i32)`, called as `helper(total)`.

### Go deeper

- [The Rust Programming Language, 3.3 Functions](https://doc.rust-lang.org/stable/book/ch03-03-how-functions-work.html): parameters and functions with return values.
- [The Rust Programming Language, Statements and Expressions](https://doc.rust-lang.org/stable/book/ch03-03-how-functions-work.html#statements-and-expressions): the section that explains why the semicolon matters.
- [Rust by Example: Functions](https://doc.rust-lang.org/rust-by-example/fn.html): return types, early returns and unit.
- [Rust by Example: Expressions](https://doc.rust-lang.org/rust-by-example/expression.html): blocks as values, and how a semicolon turns one into `()`.
@python
> 🐍 Python functions return None unless you write return. Rust functions return the value of their last expression. Type hints in Python are optional; in Rust the parameter and return types are required and enforced.
@quiz
? What does this function return?
```rust
fn f() -> i32 { 10 }
```
+ 10
- Nothing
- A compile error because return is missing
= The last expression, without a semicolon, is the return value.

? Why does `fn f() -> i32 { 5; }` fail?
- 5 is not an i32
+ The semicolon turns 5 into a statement, so the function returns ()
- Functions cannot return numbers
= This is error E0308, mismatched types.

? Which is an expression?
- let x = 1;
+ if a > b { a } else { b }
- fn main() {}
= if produces a value in Rust.
@cards
Q: What does a function without `-> Type` return?
A: The unit type `()`.
Q: How do you return a value without `return`?
A: Make it the last expression in the body, with no semicolon.
Q: Naming style for functions and variables?
A: snake_case

### EXERCISE square-even | Square and is_even | tests | 8
@prompt
Write two functions:

- `square(n: i64) -> i64` returns n × n.
- `is_even(n: i64) -> bool` returns true when n is even. Hint: `n % 2 == 0`.
@starter
```rust
fn square(n: i64) -> i64 {
    todo!()
}

fn is_even(n: i64) -> bool {
    todo!()
}
```
@solution
```rust
fn square(n: i64) -> i64 {
    n * n
}

fn is_even(n: i64) -> bool {
    n % 2 == 0
}
```
@tests
square 4 :: assert_eq!(square(4), 16);
square negative :: assert_eq!(square(-3), 9);
4 is even :: assert!(is_even(4));
7 is odd :: assert!(!is_even(7));
0 is even :: assert!(is_even(0));
@rules
has n\s*\*\s*n|pow\( :: square should multiply n by itself.
has %\s*2 :: is_even should use the remainder operator: n % 2 == 0.
not todo!\( :: Replace every todo!() with real code.
@hints
- todo!() is a placeholder macro that panics. Replace it.

### EXERCISE bmi | Body mass index | tests | 8
@prompt
Write `bmi(weight_kg: f64, height_m: f64) -> f64` returning weight divided by height squared, rounded to one decimal place. Round with `(x * 10.0).round() / 10.0`.
@starter
```rust
fn bmi(weight_kg: f64, height_m: f64) -> f64 {
    0.0
}
```
@solution
```rust
fn bmi(weight_kg: f64, height_m: f64) -> f64 {
    let raw = weight_kg / (height_m * height_m);
    (raw * 10.0).round() / 10.0
}
```
@tests
typical :: assert_eq!(bmi(70.0, 1.75), 22.9);
another :: assert_eq!(bmi(90.0, 1.80), 27.8);
@rules
has \.round\(\) :: Round with (x * 10.0).round() / 10.0.
has height_m\s*\*\s*height_m|height_m\.powi\(2\)|powf\(2 :: Divide by height squared: height_m * height_m.
@hints
- Compute the raw value into a variable first, then round it on the last line.

## LESSON m03-l2 | if, loop, while and for
@videos fcc:Flow Control
@goals
- Branch with if, else if and else.
- Repeat with loop, while and for.
- Iterate over ranges such as 1..=10.
@body
## if

```rust
let temp = 31;
if temp > 30 {
    println!("hot");
} else if temp > 15 {
    println!("mild");
} else {
    println!("cold");
}
```

Rust checks the conditions from the top and runs the first branch whose condition is true, then skips the rest. So order matters: put the most specific test first. No brackets are needed round the condition, but the braces round each branch are compulsory, even for one line.

The condition must be a `bool`. Rust has no "truthiness": `0`, an empty string and an empty list are not false, they are simply not booleans. Say what you mean, as in `if count != 0` or `if name.is_empty()`. It is a little more typing, and a whole family of bugs disappears.

Because `if` is an expression, it can produce a value, which replaces Python's `x if cond else y`:

```rust
let label = if temp > 30 { "hot" } else { "ok" };
```

Both branches must produce the **same type**, and there must be an `else`: otherwise, what would `label` be when the condition is false?

## Three loops

```rust
// loop: repeats forever until you break. It can return a value.
let mut n = 0;
let found = loop {
    n += 1;
    if n * n > 50 { break n; }
};                       // found = 8

// while: repeats while a condition is true
let mut countdown = 3;
while countdown > 0 {
    println!("{countdown}");
    countdown -= 1;
}

// for: goes through each item. The most common loop by far.
for i in 1..=3 {         // 1, 2, 3  (..= includes the end)
    println!("{i}");
}
for i in 0..3 { }        // 0, 1, 2  (.. excludes the end)
for i in (1..=3).rev() { }        // 3, 2, 1
for i in (0..10).step_by(5) { }   // 0, 5
for day in ["Mon", "Tue"] { println!("{day}"); }
for (i, day) in ["Mon", "Tue"].iter().enumerate() { } // (0, Mon), (1, Tue)
```

How to choose:

- `for` when you are going through items or a known range. This is the default.
- `while` when you repeat until some condition changes and you cannot say in advance how many rounds it takes.
- `loop` for "keep trying until it works", such as retries or reading until the input runs out, especially when the loop should hand back a value with `break value`.

`continue` skips the rest of this round and moves to the next one; `break` leaves the loop entirely. With nested loops, a **label** says which loop you mean: name the outer loop `'rows: for ...` and write `break 'rows;` from inside the inner one.

> 💡 Prefer `for` over indexes. `for x in items` cannot go out of bounds; `items[i]` in a `while` loop can. When you need the position as well, use `.iter().enumerate()` rather than counting by hand.

### In real code

A log processor scans response times from a web server. It skips corrupt entries, stops at an end-of-batch marker, retries a flaky upload with a growing wait, and uses a labelled loop to find the first busy hour in a grid of hourly counts.

```rust,check
fn main() {
    // -1 marks a corrupt entry, 0 marks the end of this batch.
    let response_ms = [120, -1, 340, 95, -1, 1_250, 0, 999];

    let mut kept = 0;
    let mut slow = 0;
    for (i, &ms) in response_ms.iter().enumerate() {
        if ms < 0 {
            println!("entry {i}: corrupt, skipped");
            continue;
        }
        if ms == 0 {
            println!("entry {i}: end of batch");
            break;
        }
        kept += 1;
        if ms > 1_000 {
            slow += 1;
        }
    }
    println!("kept {kept} entries, {slow} slow");

    // Retry an upload with exponential backoff (the third try succeeds here).
    let mut attempt = 0;
    let mut wait_ms = 100;
    let result = loop {
        attempt += 1;
        let succeeded = attempt == 3;
        if succeeded {
            break format!("uploaded on attempt {attempt}");
        }
        if attempt == 5 {
            break String::from("gave up after 5 attempts");
        }
        println!("attempt {attempt} failed, waiting {wait_ms} ms");
        wait_ms *= 2;
    };
    println!("{result}");

    // Requests per hour for two servers; find the first hour over 500.
    let hourly = [[120, 340, 220], [410, 610, 90]];
    'servers: for (server, hours) in hourly.iter().enumerate() {
        for (hour, &count) in hours.iter().enumerate() {
            if count > 500 {
                println!("server {server} first busy at hour {hour}");
                break 'servers;
            }
        }
    }
}
```

The first loop shows `continue` for bad data and `break` for a sentinel, with `enumerate` supplying the position for the log message. The retry block is a `loop` whose `break` hands a `String` straight out into `result`; in real code you would also sleep for `wait_ms`. The last part uses a label so one `break` leaves both loops as soon as the answer is found.

### Common mistakes

**1. Using a number as a condition (E0308).** `if count { ... }` with an integer `count` fails with mismatched types, expected `bool`. Rust has no truthiness; write the comparison you mean: `if count != 0`.

```rust,check-fail
fn main() {
    let errors = 3;
    if errors { // error[E0308]: mismatched types, expected `bool`, found integer
        println!("check the logs");
    }
}
```

**2. Branches of different types (E0308).** `let x = if ok { 5 } else { "five" };` fails with "`if` and `else` have incompatible types". A variable has one type, so both branches must agree. Make them both numbers or both text.

**3. A value-producing `if` with no `else` (E0317).** `let limit: i32 = if premium { 100 };` fails with "`if` may be missing an `else` clause", because `limit` would have no value when `premium` is false. Add the `else` branch: `if premium { 100 } else { 10 }`.

### Go deeper

- [The Rust Programming Language, 3.5 Control Flow](https://doc.rust-lang.org/stable/book/ch03-05-control-flow.html): `if` expressions, `if` in a `let`, and all three loops.
- [The Rust Programming Language, Disambiguating with Loop Labels](https://doc.rust-lang.org/stable/book/ch03-05-control-flow.html#disambiguating-with-loop-labels): breaking out of nested loops.
- [Rust by Example: for and range](https://doc.rust-lang.org/rust-by-example/flow_control/for.html): ranges with `..` and `..=`, and looping over collections.
- [Rust by Example: Returning from loops](https://doc.rust-lang.org/rust-by-example/flow_control/loop/return.html): handing a value out of a `loop` with `break`.
@python
> 🐍 `for i in 1..=3` is `for i in range(1, 4)`. `0..3` is `range(3)`. There is no truthiness: write `if list.is_empty()`, not `if not list`.
@quiz
? How many times does `for i in 0..5` run?
- 4
+ 5
- 6
= 0, 1, 2, 3, 4: the end is excluded.

? What is wrong with `if count { ... }` when count is an i32?
+ Conditions must be bool; write `if count != 0`
- Nothing
- if needs parentheses
= Rust has no truthiness.

? What does `let x = loop { break 7; };` give x?
+ 7
- ()
- An infinite loop
= break can carry a value out of a loop.
@cards
Q: Range 1 to 10 including 10?
A: `1..=10`
Q: Which loop can return a value with break?
A: `loop`
Q: Must both branches of an if-expression have the same type?
A: Yes.

### EXERCISE fizzbuzz | FizzBuzz | stdout | 10
@prompt
The classic interview warm-up. For numbers 1 to 15, print `FizzBuzz` if divisible by both 3 and 5, `Fizz` if by 3, `Buzz` if by 5, otherwise the number. One per line.
@starter
```rust
fn main() {
    for n in 1..=15 {
        // your if / else if / else here
    }
}
```
@solution
```rust
fn main() {
    for n in 1..=15 {
        if n % 15 == 0 {
            println!("FizzBuzz");
        } else if n % 3 == 0 {
            println!("Fizz");
        } else if n % 5 == 0 {
            println!("Buzz");
        } else {
            println!("{n}");
        }
    }
}
```
@expected
```text
1
2
Fizz
4
Buzz
Fizz
7
8
Fizz
Buzz
11
Fizz
13
14
FizzBuzz
```
@rules
has \bfor\b :: Loop over 1..=15 with for.
has % :: Decide with the remainder operator %.
count println! <= 5 :: Use a loop with if / else if / else, not a separate println! for every line.
@wrong
```rust
fn main() {
    println!("1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz");
}
```
@hints
- Check the "both" case first, otherwise 15 prints Fizz.
- Divisible by both 3 and 5 means divisible by 15.

### EXERCISE factorial | Factorial and Collatz | tests | 10
@prompt
Write:

- `factorial(n: u64) -> u64`: 1 × 2 × ... × n, with factorial(0) = 1. Use a `for` loop.
- `collatz_steps(n: u64) -> u32`: how many steps it takes to reach 1 if you repeat "if even, halve it; if odd, times 3 plus 1". Use a `while` loop. collatz_steps(1) = 0.
@starter
```rust
fn factorial(n: u64) -> u64 {
    todo!()
}

fn collatz_steps(n: u64) -> u32 {
    todo!()
}
```
@solution
```rust
fn factorial(n: u64) -> u64 {
    let mut acc = 1;
    for i in 1..=n {
        acc *= i;
    }
    acc
}

fn collatz_steps(n: u64) -> u32 {
    let mut n = n;
    let mut steps = 0;
    while n != 1 {
        n = if n % 2 == 0 { n / 2 } else { 3 * n + 1 };
        steps += 1;
    }
    steps
}
```
@tests
0! :: assert_eq!(factorial(0), 1);
5! :: assert_eq!(factorial(5), 120);
20! :: assert_eq!(factorial(20), 2432902008176640000);
collatz 1 :: assert_eq!(collatz_steps(1), 0);
collatz 6 :: assert_eq!(collatz_steps(6), 8);
collatz 27 :: assert_eq!(collatz_steps(27), 111);
@rules
has \bfor\b :: factorial should use a for loop over 1..=n.
has \bwhile\b :: collatz_steps should use a while loop that runs until n is 1.
not todo!\( :: Replace every todo!() with real code.
@hints
- Parameters are immutable. Shadow it: let mut n = n;
- for i in 1..=n runs zero times when n is 0, which leaves acc at 1.
