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

While your program runs, values live in memory in one of two places.

**The stack** is like a stack of plates. Each function call puts a plate (a **frame**) on top with its local values; when the function ends, the plate is removed. It is very fast, but everything on it must have a size known at compile time: an `i32` is always 4 bytes, a `bool` 1 byte.

**The heap** is a large shared area for data whose size is only known while running, or that must outlive a function, like text a user types. Asking for heap space (**allocating**) is slower, and someone has to give it back (**free** it) when it is no longer needed.

[[viz:stack-heap]]

A `String` is split across both: a small fixed-size handle on the stack (pointer, length, capacity) and the actual text on the heap.

## Who frees heap memory?

- In C, you call `free` yourself. Forget, and memory leaks; do it twice, and the program can crash or be hacked.
- In Python or Java, a **garbage collector** pauses now and then to find memory nobody uses.
- In Rust, the compiler inserts the cleanup for you at the exact point a value's **owner** goes out of **scope**.

## Scope

A scope is the region between `{` and `}` where a name is valid.

[[viz:drop-scope]]

When a variable's scope ends, Rust calls `drop` on its value, which frees any heap memory it owns. This pattern (cleanup tied to scope) is also how Rust closes files and releases locks automatically.

## The three ownership rules

1. Each value has exactly one **owner** (a variable).
2. There can only be one owner at a time.
3. When the owner goes out of scope, the value is dropped.

Everything else in this module follows from these three lines.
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

`let s2 = s1;` does not copy the text. It copies the handle and **moves** ownership to `s2`. If both stayed valid, both would try to free the same memory at the end of scope (a **double free**). So Rust treats `s1` as gone. Using it is error **E0382: borrow of moved value**.

## Clone when you mean it

[[viz:ownership-clone]]

`.clone()` makes a full, independent copy on the heap. It can be expensive for big data, so Rust makes you write it out. When you see `.clone()` in code review, it is a hint to ask "is a borrow possible here instead?"

## Copy types

[[viz:ownership-copy]]

Simple values that live entirely on the stack (`i32`, `f64`, `bool`, `char`, and tuples or arrays of them) implement the **Copy** trait. Assigning them duplicates the bits and both variables stay valid. There is nothing on the heap to free twice.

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

Passing a `String` to a function moves it in. If the function does not give it back, it is dropped when the function ends. Passing things back and forth like this is tiring, which is why the next module introduces **borrowing**: letting a function use a value without owning it.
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

`&name` creates a **reference**: a pointer that lets you use the value without owning it. Creating a reference is called **borrowing**. When `length` finishes, nothing is dropped, because it never owned the String.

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

## The two rules

[[viz:borrow]]

At any moment, for a given value you may have **either**:

1. any number of shared references `&T`, **or**
2. exactly one mutable reference `&mut T`,

and references must always point to valid data (no **dangling** references).

Think of a shared document: many people may read it, or one person may edit it, but never someone editing while others read. This rule is what lets Rust promise, at compile time, that two threads can never race to change the same data.

```rust
let mut v = String::from("a");
let r1 = &v;
let r2 = &mut v;   // error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable
println!("{r1}");
```

A borrow lasts until its **last use**, not until the end of the block. Move `println!("{r1}")` above `let r2` and it compiles.

## No dangling references

```rust
fn dangle() -> &String {     // error: missing lifetime specifier
    let s = String::from("x");
    &s                       // s is dropped here, so the reference would point at freed memory
}
```

Return the `String` itself instead. Module 12 (lifetimes) explains the error message.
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

- `String`: an **owned**, growable string on the heap. You can push to it.
- `&str` ("string slice"): a **borrowed view** into some UTF-8 text that lives somewhere else, in a String, or baked into your binary as a literal.

```rust
let literal: &str = "hello";              // lives in the binary
let owned: String = String::from("hello"); // lives on the heap
let view: &str = &owned[0..2];             // "he", borrowed from owned
let back: String = view.to_string();       // a new owned copy
```

## Slices

A **slice** is a reference to a part of a collection: a pointer plus a length. Slicing copies nothing.

```rust
let data = [3, 1, 4, 1, 5, 9];
let first_three: &[i32] = &data[..3];  // [3, 1, 4]
let last_two = &data[4..];             // [5, 9]
```

## Accept &str in functions

```rust
fn first_word(s: &str) -> &str {
    match s.find(' ') {
        Some(i) => &s[..i],
        None => s,
    }
}
```

A function that takes `&str` works with literals **and** with Strings (`&my_string` converts automatically). This is the idiomatic choice for read-only text parameters. Likewise prefer `&[T]` over `&Vec<T>`.

> ⚠️ String indexes count **bytes**, not characters. `"é"` is two bytes. Slicing through the middle of a character panics. When you need characters, use `.chars()`.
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

- `struct Patient { ... }` declares a new **type**. Type names use `CamelCase`.
- Each field has a name and a type.
- `#[derive(Debug)]` asks the compiler to write the code that prints it with `{:?}`. `Clone` adds `.clone()`, `PartialEq` adds `==`.

## Handy syntax

```rust
fn new_patient(id: u32, name: String) -> Patient {
    Patient { id, name, age: 0, active: true } // shorthand: id: id becomes id
}

let p2 = Patient { id: 2, ..p.clone() };       // update syntax: copy the rest from p
```

To change a field, the whole instance must be `mut`: `let mut p = ...; p.age += 1;`

## Tuple structs and unit structs

```rust
struct Celsius(f64);    // a tuple struct: a named wrapper
let t = Celsius(21.5);
println!("{}", t.0);
```

Wrapping a plain number in a named type (the **newtype** pattern) stops you passing Fahrenheit where Celsius is expected. The compiler checks it for free.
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

- `Self` inside an impl means "this type".
- `&self` is short for `self: &Self`. It borrows the instance, which is what most methods do.
- `&mut self` borrows it mutably, so the caller needs a `let mut` binding.
- `self` takes ownership, used for "finish and turn into something else" methods.

The method call `acc.deposit(500)` is really `Account::deposit(&mut acc, 500)`. Rust adds the `&` or `&mut` for you (**auto-referencing**).

> 💡 Keep fields private and expose methods. Then `balance` can only change through `deposit`, so it can never be set to nonsense from outside. Privacy rules arrive with modules in module 10.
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

A value of type `Status` is exactly one of these. Variants can carry data of their own, with named fields or positional ones. In data terms, a struct is an **and** (this field and that field); an enum is an **or** (this variant or that one).

## Making invalid states impossible

Suppose a lab result is either pending, or has a value with a unit, or failed with an error message. With a struct you would need `value: Option<f64>`, `unit: Option<String>`, `error: Option<String>` and hope nobody sets both value and error. With an enum it cannot happen:

```rust
enum LabResult {
    Pending,
    Value { amount: f64, unit: String },
    Failed(String),
}
```

## Option: Rust has no null

Tony Hoare, who invented null references, called them his "billion-dollar mistake". Rust has no null. A value that might be missing has type `Option<T>`, defined in the standard library as:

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

You cannot use an `Option<u8>` as a `u8`; the compiler makes you handle the `None` case first. Common ways:

```rust
let a = age.unwrap_or(0);              // a default
let b = age.map(|x| x + 1);            // change the inside if present: Some(32)
if let Some(x) = age { println!("{x}"); }
let c = age.unwrap();                  // panics if None: fine in quick experiments, risky in real code
```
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

Each **arm** is `pattern => expression`. Arms are tried top to bottom. The compiler checks that every possible value matches some arm (**exhaustiveness**), so adding a new enum variant later makes the compiler list every `match` you need to update. That is a huge help when changing a large codebase.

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
