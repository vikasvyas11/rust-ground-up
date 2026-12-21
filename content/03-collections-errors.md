# MODULE m08 | Collections: Vec, String and HashMap | The three containers you will use every day.
@icon 🗃️
@skills
- Choose the right collection (Vec, HashMap, HashSet, BTreeMap) and state their big-O costs.
- Handle Unicode text correctly with String and chars().
- Use the entry API for counting and grouping, the Rust version of a pandas groupby.
@practice
- rustlings
- exercism

## LESSON m08-l1 | Vectors
@videos fcc:Vectors
@goals
- Create, grow, read and loop over a Vec.
- Choose between v[i] and v.get(i).
- Pass vectors to functions as slices.
@body
## A growable list of one type

```rust
let mut temps: Vec<f64> = Vec::new();
temps.push(21.5);
temps.push(19.0);

let days = vec!["Mon", "Tue", "Wed"];   // the vec! macro
println!("{}", days.len());             // 3
```

A `Vec<T>` stores its items side by side on the heap, so reading item `i` is instant and looping over them is very fast for the CPU.

## Reading

```rust
let third = days[2];          // panics if out of range
let maybe = days.get(10);     // Option<&&str>: None, no panic
```

Use `get` when the index might be bad (user input); use `[]` when a bad index means a bug.

## Looping and changing

```rust
for d in &days { println!("{d}"); }       // borrow each item
for t in &mut temps { *t += 1.0; }        // change each item in place
for d in days { }                          // consumes the vector (moves it)
```

The `*` in `*t` **dereferences**: it means "the value this reference points to".

Useful methods: `pop()`, `insert(i, x)`, `remove(i)`, `contains(&x)`, `sort()`, `dedup()`, `iter().sum()`, `first()`, `last()`, `is_empty()`.

## Floats do not sort with sort()

`f64` can be `NaN`, which is not less than, equal to or greater than anything, so `Vec<f64>` has no `.sort()`. Use `v.sort_by(|a, b| a.total_cmp(b))`. This is a classic surprise for data people.

## Take slices, not &Vec

```rust
fn mean(values: &[f64]) -> f64 {
    values.iter().sum::<f64>() / values.len() as f64
}
```

`&[f64]` accepts a borrowed Vec, an array or part of either.
@python
> 🐍 A Vec is a Python list that can only hold one type, which is why it can be packed tightly like a NumPy array. `v.get(i)` is the safe version of indexing that Python does not have.
@quiz
? What does `v.get(99)` return on a 3-item Vec?
- It panics
+ None
- 0
= get returns an Option.

? Why can't you call .sort() on a Vec<f64>?
+ f64 has NaN, so it has no total order; use sort_by with total_cmp
- Floats cannot be stored in a Vec
- sort only works on strings
= Ord is not implemented for f64.

? Which loop lets you change each item?
- for x in v
- for x in &v
+ for x in &mut v
= &mut v yields mutable references.
@cards
Q: Make a Vec with three items in one line
A: `vec![1, 2, 3]`
Q: Sort a Vec<f64>
A: `v.sort_by(|a, b| a.total_cmp(b))`
Q: What does `*r` mean?
A: Dereference: the value the reference r points to.

### EXERCISE vec-basics | Clean a list of readings | tests | 10
@prompt
Write:

- `mean(values: &[f64]) -> Option<f64>`: None for an empty slice.
- `remove_negatives(values: &[f64]) -> Vec<f64>`: a new Vec without values below 0.
- `median(values: &[f64]) -> Option<f64>`: copy into a Vec with `.to_vec()`, sort with `total_cmp`, take the middle (mean of the two middles if the length is even).
@starter
```rust
fn mean(values: &[f64]) -> Option<f64> {
    None
}

fn remove_negatives(values: &[f64]) -> Vec<f64> {
    Vec::new()
}

fn median(values: &[f64]) -> Option<f64> {
    None
}
```
@solution
```rust
fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let mut sum = 0.0;
    for v in values {
        sum += v;
    }
    Some(sum / values.len() as f64)
}

fn remove_negatives(values: &[f64]) -> Vec<f64> {
    let mut out = Vec::new();
    for &v in values {
        if v >= 0.0 {
            out.push(v);
        }
    }
    out
}

fn median(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let mut v = values.to_vec();
    v.sort_by(|a, b| a.total_cmp(b));
    let n = v.len();
    if n % 2 == 1 {
        Some(v[n / 2])
    } else {
        Some((v[n / 2 - 1] + v[n / 2]) / 2.0)
    }
}
```
@tests
mean :: assert_eq!(mean(&[1.0, 2.0, 3.0, 4.0]), Some(2.5));
mean empty :: assert_eq!(mean(&[]), None);
remove negatives :: assert_eq!(remove_negatives(&[3.0, -1.0, 0.0, -0.5, 2.0]), vec![3.0, 0.0, 2.0]);
median odd :: assert_eq!(median(&[9.0, 1.0, 5.0]), Some(5.0));
median even :: assert_eq!(median(&[4.0, 1.0, 3.0, 2.0]), Some(2.5));
median empty :: assert_eq!(median(&[]), None);
@rules
has total_cmp|partial_cmp :: Sort floats with sort_by and total_cmp.
has is_empty\(\)|len\(\)\s*==\s*0 :: Handle the empty slice and return None.
@hints
- `for &v in values` copies each f64 out of the slice.
- After sorting, the middle index is n / 2.

## LESSON m08-l2 | Strings in depth
@videos fcc:String
@goals
- Build strings with push_str, + and format!.
- Loop over characters and words correctly.
- Understand why you cannot index s[0].
@body
## Building text

```rust
let mut s = String::from("data");
s.push(' ');                 // one char
s.push_str("science");       // a &str
let full = format!("{s} in {}", "Rust"); // the safest, clearest way
let joined = ["a", "b", "c"].join(",");  // "a,b,c"
```

## UTF-8 and why s[0] is not allowed

A Rust `String` is UTF-8 bytes. English letters take one byte, but "é" takes two and "🦀" takes four. So "the first character" is not "the first byte", and Rust refuses `s[0]` rather than give you half a character. Choose what you mean:

```rust
let word = "naïve";
word.len();                 // 6 bytes
word.chars().count();       // 5 characters
word.chars().next();        // Some('n')
for c in word.chars() { }   // characters
for b in word.bytes() { }   // raw bytes
```

## Everyday methods

```rust
"  hi  ".trim()                 // "hi"
"a,b,c".split(',')              // an iterator over "a", "b", "c"
"Hello".to_lowercase()          // "hello"
"Hello".contains("ell")         // true
"Hello".replace("l", "L")       // "HeLLo"
"42".parse::<i32>()             // Ok(42)
"abc".starts_with("a")          // true
```
@python
> 🐍 Python 3 hides UTF-8 from you and indexes by code point. Rust shows you the bytes and makes you say whether you want bytes, characters or words. `format!` is Rust's f-string; `.join` is on the list in Rust, not on the separator.
@quiz
? How many bytes is "é" in UTF-8?
- 1
+ 2
- 4
= Non-ASCII characters take 2 to 4 bytes.

? What does `"hello".chars().rev().collect::<String>()` give?
+ "olleh"
- "hello"
- An error
= chars, reverse, collect back into a String.

? Best way to build "Name: Ada, Age: 36" from variables?
- Many push_str calls
+ format!("Name: {name}, Age: {age}")
- name + age
= format! is clear and handles any Display type.
@cards
Q: Number of characters (not bytes) in a &str s?
A: `s.chars().count()`
Q: Why is `s[0]` not allowed on strings?
A: Strings are UTF-8 bytes; index 0 might be part of a multi-byte character.
Q: Turn "42" into an i32
A: `"42".parse::<i32>()` which returns a Result.

### EXERCISE text-utils | Text utilities | tests | 10
@prompt
Write:

- `reverse_words(s: &str) -> String`: "hello big world" becomes "world big hello". Split on whitespace, collect into a Vec, reverse it, `join(" ")`.
- `count_vowels(s: &str) -> usize`: count a, e, i, o, u in any case.
- `is_palindrome(s: &str) -> bool`: ignore case and anything that is not a letter (`c.is_alphabetic()`).
@starter
```rust
fn reverse_words(s: &str) -> String {
    String::new()
}

fn count_vowels(s: &str) -> usize {
    0
}

fn is_palindrome(s: &str) -> bool {
    false
}
```
@solution
```rust
fn reverse_words(s: &str) -> String {
    let mut words: Vec<&str> = s.split_whitespace().collect();
    words.reverse();
    words.join(" ")
}

fn count_vowels(s: &str) -> usize {
    let mut n = 0;
    for c in s.to_lowercase().chars() {
        if "aeiou".contains(c) {
            n += 1;
        }
    }
    n
}

fn is_palindrome(s: &str) -> bool {
    let letters: Vec<char> = s
        .chars()
        .filter(|c| c.is_alphabetic())
        .map(|c| c.to_ascii_lowercase())
        .collect();
    let mut reversed = letters.clone();
    reversed.reverse();
    letters == reversed
}
```
@tests
reverse :: assert_eq!(reverse_words("hello big world"), "world big hello");
reverse extra spaces :: assert_eq!(reverse_words("  a  b "), "b a");
vowels :: assert_eq!(count_vowels("Data Science"), 5);
palindrome :: assert!(is_palindrome("A man, a plan, a canal: Panama"));
not palindrome :: assert!(!is_palindrome("Rust"));
@rules
has split_whitespace :: Split words with split_whitespace.
has chars\(\) :: Work character by character with .chars().
has join\( :: Put the words back together with .join(" ").
@hints
- let mut words: Vec<&str> = s.split_whitespace().collect();
- "aeiou".contains(c) checks if c is a vowel.

## LESSON m08-l3 | HashMap: counting and grouping
@videos fcc:HashMaps
@goals
- Insert, read and update a HashMap.
- Use the entry API to count and group.
- Know when to use HashSet and BTreeMap.
@body
## Key → value

```rust
use std::collections::HashMap;

let mut ages: HashMap<String, u32> = HashMap::new();
ages.insert(String::from("Ada"), 36);
ages.insert(String::from("Alan"), 41);

if let Some(a) = ages.get("Ada") { println!("{a}"); }
println!("{}", ages.contains_key("Bob")); // false
for (name, age) in &ages { println!("{name}: {age}"); }
```

A HashMap finds a key in constant time on average, however big it gets. Its iteration order is **random**; if you need keys in sorted order, use `BTreeMap` (same methods).

## The entry API

Counting is the most common job of a map:

```rust
let text = "to be or not to be";
let mut counts: HashMap<&str, usize> = HashMap::new();
for w in text.split_whitespace() {
    *counts.entry(w).or_insert(0) += 1;
}
// {"to": 2, "be": 2, "or": 1, "not": 1}
```

`entry(w)` finds the slot for `w`; `or_insert(0)` puts 0 there if it was empty and gives back a `&mut usize`; `*... += 1` adds one through that reference.

Grouping works the same way:

```rust
let mut by_ward: HashMap<&str, Vec<u32>> = HashMap::new();
by_ward.entry("A").or_default().push(101);
```

## HashSet

`HashSet<T>` stores unique values. Handy for "have I seen this before?" and set maths: `a.intersection(&b)`, `a.union(&b)`, `a.difference(&b)`.
@python
> 🐍 HashMap is Python's dict; `*counts.entry(w).or_insert(0) += 1` is `counts[w] = counts.get(w, 0) + 1`, or `collections.Counter`. `entry(k).or_default().push(x)` is `defaultdict(list)`. Note that Rust's HashMap order is random, unlike Python's dict, which keeps insertion order.
@quiz
? Which keeps keys sorted?
- HashMap
+ BTreeMap
- HashSet
= BTreeMap is ordered by key.

? What does `*m.entry(k).or_insert(0) += 1` do?
+ Adds 1 to k's count, starting from 0 if k is new
- Inserts 1 as a new key
- Resets k to 0
= The classic counting idiom.

? Is the order of `for (k, v) in &map` on a HashMap predictable?
- Yes, insertion order
+ No
= HashMap order is not specified; sort the keys or use BTreeMap when order matters.
@cards
Q: Rust's Counter / defaultdict idiom?
A: `*map.entry(k).or_insert(0) += 1` and `map.entry(k).or_default().push(x)`
Q: HashMap lookup cost?
A: O(1) on average.
Q: Collection of unique values?
A: HashSet<T> (or BTreeSet<T> for sorted).

### EXERCISE word-freq | Word frequencies | tests | 12
@prompt
Write `word_freq(text: &str) -> HashMap<String, usize>` that counts words case-insensitively and ignores the punctuation `.,!?` around words. Then write `top_word(text: &str) -> Option<String>` that returns the most frequent word; on a tie, the word that comes first alphabetically.
@starter
```rust
use std::collections::HashMap;

fn word_freq(text: &str) -> HashMap<String, usize> {
    HashMap::new()
}

fn top_word(text: &str) -> Option<String> {
    None
}
```
@solution
```rust
use std::collections::HashMap;

fn word_freq(text: &str) -> HashMap<String, usize> {
    let mut counts = HashMap::new();
    for raw in text.split_whitespace() {
        let w = raw.trim_matches(|c: char| ".,!?".contains(c)).to_lowercase();
        if !w.is_empty() {
            *counts.entry(w).or_insert(0) += 1;
        }
    }
    counts
}

fn top_word(text: &str) -> Option<String> {
    let counts = word_freq(text);
    let mut best: Option<(String, usize)> = None;
    for (w, n) in counts {
        best = match best {
            None => Some((w, n)),
            Some((bw, bn)) => {
                if n > bn || (n == bn && w < bw) { Some((w, n)) } else { Some((bw, bn)) }
            }
        };
    }
    best.map(|(w, _)| w)
}
```
@tests
counts :: { let m = word_freq("the cat and the hat"); assert_eq!(m["the"], 2); assert_eq!(m["cat"], 1); }
case and punctuation :: { let m = word_freq("Rust! rust, RUST."); assert_eq!(m.len(), 1); assert_eq!(m["rust"], 3); }
top word :: assert_eq!(top_word("b a b c a b"), Some(String::from("b")));
tie goes alphabetical :: assert_eq!(top_word("zeta alpha zeta alpha"), Some(String::from("alpha")));
empty :: assert_eq!(top_word(""), None);
@rules
has \.entry\( :: Count with the entry API: *counts.entry(w).or_insert(0) += 1.
has to_lowercase :: Make counting case-insensitive with to_lowercase.
@hints
- raw.trim_matches(|c: char| ".,!?".contains(c)) removes punctuation at both ends.
- For top_word, keep the best (word, count) so far in an Option.

# MODULE m09 | Error handling | Recover from what can go wrong with Result and ?, and stop on what should never happen with panic!.
@icon 🛟
@skills
- Use Result, ? and custom error enums the way production code does.
- Know the anyhow (applications) vs thiserror (libraries) convention.
- Never unwrap() on user input or I/O in production; explain why in code review.
@practice
- book
- rustlings

## LESSON m09-l1 | panic! and Result
@videos fcc:panic!, fcc:Result, v:errorsTalk
@goals
- Tell recoverable from unrecoverable errors.
- Return and handle Result<T, E>.
@body
## Two kinds of failure

- **Unrecoverable**: a bug, a broken promise inside your own code. Use `panic!("message")`. The program (or thread) stops with the message. Indexing past the end of a Vec and `unwrap()` on `None` panic.
- **Recoverable**: something outside your control: a missing file, bad user input, a network timeout. Return a `Result`.

```rust
enum Result<T, E> {
    Ok(T),   // success, with the value
    Err(E),  // failure, with the error
}
```

## Producing a Result

```rust
fn parse_age(s: &str) -> Result<u8, String> {
    let n: i64 = match s.trim().parse() {
        Ok(n) => n,
        Err(_) => return Err(format!("'{s}' is not a number")),
    };
    if n < 0 || n > 130 {
        return Err(format!("{n} is not a realistic age"));
    }
    Ok(n as u8)
}
```

## Handling a Result

```rust
match parse_age("42") {
    Ok(a) => println!("age {a}"),
    Err(e) => eprintln!("error: {e}"),   // eprintln! writes to the error stream
}

let a = parse_age("x").unwrap_or(0);
let b = parse_age("7").expect("hard-coded value must parse"); // panics with your message if Err
```

Rule of thumb: `unwrap` and `expect` are fine in tests, examples and when you can prove it cannot fail (write the proof in the `expect` message). Everywhere else, handle the error or pass it up.
@python
> 🐍 Python raises exceptions that can come out of any line. In Rust, a function that can fail says so in its return type, `Result<T, E>`, and the caller cannot get the value without deciding what to do with the error.
@quiz
? A user typed letters into a number field. Which fits?
- panic!
+ Return an Err from a Result
= Bad input is expected and recoverable.

? What does `.expect("msg")` do on an Err?
+ Panics with "msg" and the error
- Returns a default
- Ignores the error
= expect is unwrap with a custom panic message.

? Which macro prints to standard error?
- println!
+ eprintln!
= Use eprintln! for diagnostics so they do not mix with normal output.
@cards
Q: The two variants of Result<T, E>?
A: Ok(T) and Err(E).
Q: panic! vs Result?
A: panic for bugs that should never happen; Result for failures the caller can handle.
Q: When is unwrap acceptable?
A: Tests, prototypes, or when failure is impossible (prefer expect with the reason).

### EXERCISE parse-age | Validate input | tests | 10
@prompt
Write `parse_age(s: &str) -> Result<u8, String>`:

- trim spaces, then parse as a whole number;
- if it is not a number, return `Err("not a number")`;
- if it is outside 0..=130, return `Err("out of range")`;
- otherwise `Ok(age)`.
@starter
```rust
fn parse_age(s: &str) -> Result<u8, String> {
    Ok(0)
}
```
@solution
```rust
fn parse_age(s: &str) -> Result<u8, String> {
    let n: i64 = match s.trim().parse() {
        Ok(n) => n,
        Err(_) => return Err(String::from("not a number")),
    };
    if !(0..=130).contains(&n) {
        return Err(String::from("out of range"));
    }
    Ok(n as u8)
}
```
@tests
valid :: assert_eq!(parse_age("42"), Ok(42));
spaces :: assert_eq!(parse_age("  7 "), Ok(7));
not a number :: assert_eq!(parse_age("forty"), Err(String::from("not a number")));
too old :: assert_eq!(parse_age("200"), Err(String::from("out of range")));
negative :: assert_eq!(parse_age("-1"), Err(String::from("out of range")));
@rules
has parse :: Parse the text with .parse().
not unwrap\(\)|expect\( :: Do not unwrap user input; return an Err instead.
@hints
- Parse into a wider type like i64 first so -1 and 200 parse, then check the range.
- (0..=130).contains(&n) checks a range.

## LESSON m09-l2 | The ? operator and custom errors
@videos fcc:Result
@goals
- Pass errors up with ?.
- Define an error enum and implement Display.
- Know when to reach for anyhow and thiserror.
@body
## ? : pass the error up

```rust
use std::num::ParseIntError;

fn add_strs(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let x: i32 = a.parse()?;   // on Err, return it from add_strs right now
    let y: i32 = b.parse()?;
    Ok(x + y)
}
```

`?` means: if this is `Ok(v)`, give me `v`; if it is `Err(e)`, return `Err(e)` from the current function. It works on `Option` too (returning `None` early). It can only be used inside a function that returns a `Result` (or `Option`).

## Your own error type

Real programs fail in several ways. An enum lists them, so callers can react to each:

```rust
use std::fmt;

#[derive(Debug, PartialEq)]
enum CsvError {
    MissingColumn(String),
    BadNumber { row: usize, value: String },
}

impl fmt::Display for CsvError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            CsvError::MissingColumn(c) => write!(f, "missing column {c}"),
            CsvError::BadNumber { row, value } => write!(f, "row {row}: '{value}' is not a number"),
        }
    }
}
```

`impl fmt::Display` is how a type decides what `{}` prints. You will learn traits properly in module 11; for now, copy the shape.

## In real projects

Two crates (libraries from crates.io) are near-universal:

- **thiserror** in libraries: `#[derive(thiserror::Error)]` writes the Display code above for you from attributes.
- **anyhow** in applications: `anyhow::Result<T>` accepts any error, and `.context("while reading config")` adds a human explanation. `fn main() -> anyhow::Result<()>` lets you use `?` all the way up.

`Box<dyn std::error::Error>` is the standard-library-only version of "any error".
@python
> 🐍 `?` is like letting an exception propagate, but visible: you can see every line that may fail. A custom error enum is like defining exception subclasses.
@quiz
? Where can you use `?`
- Anywhere
+ Inside a function that returns Result (or Option)
- Only in main
= ? returns early, so the function's return type must be able to carry the error.

? What does `let x = s.parse::<i32>()?;` do when parsing fails?
+ Returns the error from the current function
- Sets x to 0
- Panics
= ? propagates the Err.

? Which crate is the usual choice for errors in an application binary?
+ anyhow
- serde
- tokio
= anyhow for applications, thiserror for libraries.
@cards
Q: What does ? do on Err(e)?
A: Returns Err(e) from the current function (converting e with From if needed).
Q: Trait to implement so `{}` prints your type?
A: std::fmt::Display
Q: anyhow vs thiserror?
A: anyhow for applications (any error + context); thiserror to define error types in libraries.

### EXERCISE question-mark | Sum a CSV line | tests | 12
@prompt
Write `sum_line(line: &str) -> Result<i64, std::num::ParseIntError>` that splits a line like `"3,4,5"` on commas, trims each part, parses it as i64 with `?`, and returns the total. Then write `sum_or_report(line: &str) -> String` that returns `"total: 12"` on success or `"bad input"` on any error.
@starter
```rust
use std::num::ParseIntError;

fn sum_line(line: &str) -> Result<i64, ParseIntError> {
    Ok(0)
}

fn sum_or_report(line: &str) -> String {
    String::new()
}
```
@solution
```rust
use std::num::ParseIntError;

fn sum_line(line: &str) -> Result<i64, ParseIntError> {
    let mut total = 0;
    for part in line.split(',') {
        let n: i64 = part.trim().parse()?;
        total += n;
    }
    Ok(total)
}

fn sum_or_report(line: &str) -> String {
    match sum_line(line) {
        Ok(t) => format!("total: {t}"),
        Err(_) => String::from("bad input"),
    }
}
```
@tests
sums :: assert_eq!(sum_line("3,4,5"), Ok(12));
spaces :: assert_eq!(sum_line(" 10 , -2 "), Ok(8));
error propagates :: assert!(sum_line("1,x,3").is_err());
report ok :: assert_eq!(sum_or_report("3,4,5"), "total: 12");
report bad :: assert_eq!(sum_or_report("1,,2"), "bad input");
@rules
has \)\?; :: Use the ? operator after parse to pass errors up.
not unwrap\(\)|expect\( :: Handle errors with ? and match, not unwrap.
has \bmatch\b|if let|map_or|unwrap_or :: In sum_or_report, handle both Ok and Err.
@hints
- let n: i64 = part.trim().parse()?;
- An empty part like "" fails to parse, which is what makes "1,,2" bad.

### EXERCISE error-enum | A typed error | tests | 12
@prompt
Define `#[derive(Debug, PartialEq)] enum ReadingError { Empty, NotANumber(String), Negative(f64) }` and implement `fmt::Display` so they print `empty reading`, `not a number: <text>` and `negative value: <value>`. Then write `parse_reading(s: &str) -> Result<f64, ReadingError>`.
@starter
```rust
use std::fmt;

// enum ReadingError here

// impl fmt::Display for ReadingError here

fn parse_reading(s: &str) -> Result<f64, ReadingError> {
    todo!()
}
```
@solution
```rust
use std::fmt;

#[derive(Debug, PartialEq)]
enum ReadingError {
    Empty,
    NotANumber(String),
    Negative(f64),
}

impl fmt::Display for ReadingError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            ReadingError::Empty => write!(f, "empty reading"),
            ReadingError::NotANumber(s) => write!(f, "not a number: {s}"),
            ReadingError::Negative(v) => write!(f, "negative value: {v}"),
        }
    }
}

fn parse_reading(s: &str) -> Result<f64, ReadingError> {
    let t = s.trim();
    if t.is_empty() {
        return Err(ReadingError::Empty);
    }
    let v: f64 = t.parse().map_err(|_| ReadingError::NotANumber(t.to_string()))?;
    if v < 0.0 {
        return Err(ReadingError::Negative(v));
    }
    Ok(v)
}
```
@tests
ok :: assert_eq!(parse_reading(" 4.5 "), Ok(4.5));
empty :: assert_eq!(parse_reading("   "), Err(ReadingError::Empty));
nan text :: assert_eq!(parse_reading("abc"), Err(ReadingError::NotANumber(String::from("abc"))));
negative :: assert_eq!(parse_reading("-2"), Err(ReadingError::Negative(-2.0)));
display :: assert_eq!(ReadingError::NotANumber(String::from("x")).to_string(), "not a number: x");
@rules
has impl\s+(fmt::)?Display :: Implement fmt::Display for ReadingError.
has map_err|match :: Turn the parse error into your own error, for example with map_err.
not unwrap\(\)|expect\( :: Return errors; do not unwrap.
@hints
- .map_err(|_| ReadingError::NotANumber(t.to_string()))? converts the parse error into your error and propagates it.
- to_string() comes for free once Display is implemented.
