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

A computer only understands very simple instructions written as numbers: "load this", "add that", "jump there". Writing those by hand is slow and error-prone, so we write **source code** in a language people can read, and a tool translates it.

There are two common ways to translate:

| | Interpreted (Python) | Compiled (Rust) |
|---|---|---|
| When it is translated | Line by line, while the program runs | All at once, before it runs |
| What you ship | Your source code plus the Python interpreter | One standalone **binary** file |
| When mistakes show up | Often only when that line runs | Many at compile time, before anyone runs it |
| Speed | Slower (the translator works while you wait) | Close to C and C++ |

The Rust **compiler** is called `rustc`. It reads your `.rs` files and, if everything checks out, produces a binary. If something is wrong it refuses and tells you why. That refusal is a feature: a bug caught by the compiler never reaches a user.

## Why Rust exists

Languages like C and C++ are fast because they let you manage memory by hand. That freedom causes most serious security bugs: Microsoft and Google have each reported that around 70% of their severe security bugs are memory-safety problems. Languages like Python and Java avoid those bugs with a **garbage collector** that cleans memory up for you, at a cost in speed and predictability.

Rust takes a third path. It tracks who **owns** each piece of memory at compile time, so it can free memory at exactly the right moment with no garbage collector and no hand-written cleanup. You get C-like speed and Python-like safety. The price is that you must learn the rules the compiler checks. This course is built around making those rules feel natural.

## Your first program

```rust
fn main() {
    println!("Hello, world!");
}
```

- `fn main()` defines a **function** named `main`. Every Rust program starts running at `main`.
- The curly braces `{ }` hold the function's body.
- `println!` prints a line of text. The `!` means it is a **macro**, a piece of code that writes more code for you. For now, treat it like a function.
- The line ends with a semicolon `;`. Most statements in Rust end with one.

> 🦀 Press **Run** in any code box in this app. Your code is sent to the official Rust Playground, compiled on its servers, and the output comes back in a second or two.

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

The official installer is **rustup**. On macOS or Linux, run the command shown at [rustup.rs](https://rustup.rs). On Windows, download `rustup-init.exe` from the same page. It installs three tools:

- `rustc`, the compiler.
- `cargo`, Rust's build tool and package manager. You will use this almost all the time.
- `rustup` itself, which keeps Rust up to date (`rustup update`).

Check it worked:

```text
rustc --version
cargo --version
```

## Cargo in five commands

```text
cargo new hello      # make a new project folder called hello
cd hello
cargo run            # compile and run it
cargo check          # check for errors fast, without building a binary
cargo build --release  # an optimised binary in target/release/
```

A new project looks like this:

```text
hello/
├── Cargo.toml   # the project's name, version and dependencies
└── src/
    └── main.rs  # your code
```

Two more you should run often: `cargo fmt` formats your code in the standard style, and `cargo clippy` suggests better ways to write it. Employers expect both to pass in a pull request.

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

1. The **code** (E0384) can be looked up with `rustc --explain E0384`.
2. The **location** is file:line:column.
3. The **help** line often tells you the exact fix.

> 💡 In this app, when your code fails, the checker translates common error codes into plain English under the compiler output.

> 🧠 Making mistakes and then seeing the answer helps you remember it better than being told up front (Kornell, Hays & Bjork, 2009). Expect to see red. It is part of learning.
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

`let` creates a **variable**: a name (`apples`) bound to a value (`5`). The `{}` inside the text is a **placeholder**; `println!` fills it with the value listed after the comma. You can also put the name inside the braces:

```rust
let apples = 5;
println!("I have {apples} apples");
```

## By default, values cannot change

```rust
let score = 10;
score = 11; // error[E0384]: cannot assign twice to immutable variable
```

Variables are **immutable** by default. To allow change, say so with `mut`:

```rust
let mut score = 10;
score = score + 1;
println!("{score}"); // 11
```

Why make you ask? When a value cannot change, you (and the compiler) can trust it everywhere it is used. In big programs and programs that do many things at once, most bugs come from something changing when you did not expect it. Rust makes change visible: whenever you see `mut`, something may change.

## Printing more than one value

```rust
let name = "Ferris";
let age = 7;
println!("{} is {} years old", name, age);
println!("{name} is {age} years old");
println!("{0} likes {1}. {0} is a crab.", name, "Rust");
```

Placeholders are filled in order, by position number, or by name.

[[viz:stack-heap]]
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
```

A **constant** never changes, must have its type written out (`u32` is a whole number type; module 2 explains types), and is named in `SCREAMING_SNAKE_CASE`. Constants can live outside functions and be used anywhere in the file.

## Shadowing: a new variable with the same name

```rust
let input = "42";            // text
let input: i32 = input.parse().unwrap(); // a number now
let input = input * 2;       // 84
println!("{input}");
```

Each `let` creates a **new** variable that hides (shadows) the old one. This differs from `mut`:

- With `mut` you change the value but the **type stays the same**.
- With shadowing you can change the **type** too, and the result is still immutable.

Shadowing is common when you clean data step by step: raw text, then parsed number, then a scaled number.

## Formatting cheatsheet

```rust
let pi = 3.14159;
println!("{:.2}", pi);      // 3.14   two decimal places
println!("[{:>6}]", 42);    // [    42] right-aligned in 6 spaces
println!("[{:<6}]", 42);    // [42    ] left-aligned
println!("[{:06.1}]", 2.5); // [0002.5] zero-padded
println!("{:?}", (1, "a")); // (1, "a")  debug view of a value
```

`{:?}` is **Debug** formatting: a developer view of any value that supports it. You will use it constantly to inspect data.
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

Rust must know the **type** of every value at compile time, because the type decides how much memory it takes and what you can do with it. Usually Rust works the type out for you (**type inference**). You can also write it after a colon:

```rust
let a = 10;          // Rust picks i32
let b: u8 = 255;     // you chose u8
let c = 2.5;         // f64
let d: f32 = 2.5;
```

## Integers

| Type | Range | Use it for |
|---|---|---|
| `i32` | about ±2.1 billion | the default whole number |
| `i64` | about ±9.2 × 10¹⁸ | big counts, timestamps |
| `u8` | 0 to 255 | bytes, pixel values |
| `u32`, `u64` | 0 up | counts that can never be negative |
| `usize` | depends on the machine | indexes and lengths of collections |

`i` means **signed** (can be negative); `u` means **unsigned** (0 or more). The number is how many **bits** (binary digits) it uses. 8 bits can hold 2⁸ = 256 different values.

## Arithmetic

```rust
let sum = 5 + 3;        // 8
let diff = 5 - 3;       // 2
let prod = 5 * 3;       // 15
let quot = 7 / 2;       // 3   integer division drops the remainder
let rem = 7 % 2;        // 1   remainder
let real = 7.0 / 2.0;   // 3.5
```

Rust never mixes types silently. `5 + 2.0` is an error; convert first:

```rust
let n = 5;
let avg = n as f64 / 2.0; // 2.5
```

## Overflow

A `u8` cannot hold 256. In a debug build, `255u8 + 1` makes the program **panic** (stop with an error). In a release build it wraps round to 0. When it matters, say what you want: `x.checked_add(1)` returns nothing on overflow, `x.saturating_add(1)` stops at the max, `x.wrapping_add(1)` wraps on purpose.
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
let grade: char = 'A';   // single quotes: one character
let crab = '🦀';         // a char is any Unicode character
```

Comparison operators give a `bool`: `==`, `!=`, `<`, `>`, `<=`, `>=`. Combine them with `&&` (and), `||` (or), `!` (not).

## The unit type `()`

`()` is "nothing". A function that returns no value actually returns `()`. You will see it in error messages, so recognise it.

## Tuples: a few values of different types

```rust
let person: (&str, i32, f64) = ("Asha", 31, 1.68);
let (name, age, height) = person;   // destructuring
println!("{name} is {age}");
println!("{}", person.2);             // 1.68  access by position
```

A tuple has a fixed length and each position has its own type. Functions often return a tuple when they have two results, such as `(min, max)`.

## Arrays: a fixed number of values of one type

```rust
let days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
let scores: [i32; 3] = [90, 75, 88];   // [type; length]
let zeros = [0; 10];                    // ten zeros
println!("{}", days[0]);                // Mon (indexes start at 0)
println!("{}", scores.len());           // 3
```

Reading `scores[10]` makes the program panic with "index out of bounds" instead of reading random memory, which is what C would do. That check is one of Rust's safety guarantees.

Arrays cannot grow. For a list that grows, use a `Vec` (module 8).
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

- `fn add` names the function. Names use `snake_case`.
- `(a: i32, b: i32)` are **parameters**. Each one must have a type: Rust never guesses types in a function signature, so the signature is a contract you can trust.
- `-> i32` is the **return type**.
- The last line `a + b` has **no semicolon**, so its value is returned.

## Statements vs expressions

An **expression** produces a value: `5`, `a + b`, `add(1, 2)`, even a block `{ ... }` or an `if`.
A **statement** does something and produces no value: `let x = 5;`. Adding a semicolon turns an expression into a statement.

```rust
let y = {
    let x = 3;
    x + 1      // no semicolon: the block's value is 4
};
```

This is the classic beginner bug:

```rust
fn double(n: i32) -> i32 {
    n * 2;   // error[E0308]: mismatched types, expected i32, found ()
}
```

The semicolon made the last line a statement, so the function returns `()` instead of an `i32`. Remove it.

You can also exit early with `return value;`. Idiomatic Rust uses `return` only for early exits.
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

The condition must be a `bool`. Rust does not treat 0 or an empty string as false. Because `if` is an expression, you can assign its result: `let label = if temp > 30 { "hot" } else { "ok" };` Both branches must have the same type.

## Three loops

```rust
// loop: forever, until you break. It can return a value.
let mut n = 0;
let found = loop {
    n += 1;
    if n * n > 50 { break n; }
};                       // found = 8

// while: repeat while a condition is true
let mut countdown = 3;
while countdown > 0 {
    println!("{countdown}");
    countdown -= 1;
}

// for: go through each item. The most common loop.
for i in 1..=3 {         // 1, 2, 3  (..= includes the end)
    println!("{i}");
}
for i in 0..3 { }        // 0, 1, 2  (.. excludes the end)
for day in ["Mon", "Tue"] { println!("{day}"); }
```

`continue` skips to the next round; `break` leaves the loop.

> 💡 Prefer `for` over indexes. `for x in items` cannot go out of bounds; `items[i]` in a `while` loop can.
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
