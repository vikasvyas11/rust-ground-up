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

A Python list is a row of pointers, each pointing at an object that can be anything: an int, a string, another list. A Rust `Vec<T>` is different. It holds the values themselves, packed side by side in one block of heap memory, and every item has the same type `T`. That is why `Vec<f64>` behaves much more like a NumPy array than a Python list: reading item `i` is one jump, and looping over the items is exactly what the CPU's cache is best at.

Under the hood a Vec is three numbers on the stack: a pointer to the heap block, the **length** (how many items are in use) and the **capacity** (how many fit before it must grow). When you `push` past the capacity, the Vec moves to a block about twice as big, so pushing is cheap on average. If you know the size in advance, `Vec::with_capacity(n)` skips the regrowing.

## Reading

```rust
let third = days[2];          // panics if out of range
let maybe = days.get(10);     // Option<&&str>: None, no panic
```

`days[2]` is like Python's `days[2]`, except that a bad index does not raise an exception you can catch: the program **panics** and stops. `get` returns an `Option` instead, so a missing item is an ordinary value you deal with. Use `get` when the index might be bad (it came from a user or a file); use `[]` when a bad index would mean a bug in your own code.

There are no negative indexes: `days[-1]` will not compile, because indexes are `usize` and cannot be negative. Write `days.last()` (and `days.first()`), which return an `Option` too.

## Looping and changing

```rust
for d in &days { println!("{d}"); }       // borrow each item
for t in &mut temps { *t += 1.0; }        // change each item in place
for d in days { }                          // consumes the vector (moves it)
```

The three loops differ only in what they ask for. `&days` borrows the Vec and hands you a reference to each item, so the Vec is still yours afterwards. `&mut temps` borrows it mutably, which lets you change items where they sit. Plain `days` moves the Vec into the loop, so you cannot use it again after the loop ends.

The `*` in `*t` **dereferences**: it means "the value this reference points to". In Python, `for t in temps: t += 1` silently changes nothing in the list; in Rust the `&mut` and the `*` make the change real and visible.

Useful methods: `pop()`, `insert(i, x)`, `remove(i)`, `contains(&x)`, `sort()`, `dedup()`, `iter().sum()`, `first()`, `last()`, `is_empty()`, `extend(other)`, `retain(|x| ...)`.

## Floats do not sort with sort()

`f64` can be `NaN`, which is not less than, equal to or greater than anything, so `Vec<f64>` has no `.sort()`. Use `v.sort_by(|a, b| a.total_cmp(b))`. This is a classic surprise for data people.

`total_cmp` gives every float, `NaN` included, a fixed place in the order, so the sort can never get confused. Swap `a` and `b` (`b.total_cmp(a)`) to sort largest first. Python quietly lets `sorted()` run on a list containing `nan` and can hand you a muddled result; Rust makes you choose a rule up front.

## Take slices, not &Vec

```rust
fn mean(values: &[f64]) -> f64 {
    values.iter().sum::<f64>() / values.len() as f64
}
```

`&[f64]` accepts a borrowed Vec, an array or part of either.

A slice is a view: a pointer plus a length. `&temps[1..3]` borrows two items without copying anything, which is the opposite of Python, where `temps[1:3]` builds a brand-new list. So a function that takes `&[f64]` works on a whole Vec (`mean(&temps)`), a fixed array, or just a window of either, and it never pays for a copy.

### In real code

A field sensor sends text readings, some of them junk. This program keeps the plausible ones, then reports the mean, the median and the warmest three.

```rust,check
// Clean a batch of raw temperature readings from a field sensor.
fn clean(raw: &[&str]) -> (Vec<f64>, usize) {
    let mut good = Vec::with_capacity(raw.len());
    let mut rejected = 0;
    for text in raw {
        match text.trim().parse::<f64>() {
            // "NaN" parses as a valid f64, so check it is a real, plausible number
            Ok(v) if v.is_finite() && v > -40.0 && v < 60.0 => good.push(v),
            _ => rejected += 1,
        }
    }
    (good, rejected)
}

fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    Some(values.iter().sum::<f64>() / values.len() as f64)
}

fn median(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let mut sorted = values.to_vec(); // our own copy, so the caller's order is kept
    sorted.sort_by(|a, b| a.total_cmp(b));
    let mid = sorted.len() / 2;
    if sorted.len() % 2 == 0 {
        Some((sorted[mid - 1] + sorted[mid]) / 2.0)
    } else {
        Some(sorted[mid])
    }
}

fn main() {
    let raw = ["21.4", " 22.0", "err", "NaN", "19.8", "999", "", "20.6", "23.1"];
    let (temps, rejected) = clean(&raw);
    println!("kept {} readings, rejected {}", temps.len(), rejected);

    if let (Some(m), Some(med)) = (mean(&temps), median(&temps)) {
        println!("mean {m:.2} °C, median {med:.2} °C");
    }

    // The three warmest readings: sort a copy, largest first, then take a slice
    let mut warmest = temps.clone();
    warmest.sort_by(|a, b| b.total_cmp(a));
    let top = &warmest[..warmest.len().min(3)];
    println!("warmest: {top:?}");

    // The first three readings only: a slice borrows part of the Vec, nothing is copied
    println!("mean of the first three: {:.2}", mean(&temps[..3]).unwrap_or(0.0));
    println!("latest reading: {:?}", temps.last());
}
```

`clean` builds its output with `Vec::with_capacity`, because it knows the most items it could ever keep. Notice that `"NaN"` parses happily as an `f64`, so the `is_finite()` check is doing real work. `mean` and `median` take slices and return `Option`, so an empty batch is a value the caller handles rather than a division by zero. Finally, `warmest.len().min(3)` keeps the slice in range even if fewer than three readings survive.

### Common mistakes

**Changing a Vec while you hold a reference into it (E0502).** `push` may move the whole Vec to a bigger block, which would leave your reference pointing at freed memory, so the borrow checker refuses:

```rust,check-fail
fn main() {
    let mut readings = vec![21.4, 22.0, 19.8];
    let first = &readings[0];   // an immutable borrow of the Vec
    readings.push(20.6);        // needs a mutable borrow while `first` is alive
    println!("first reading: {first}");
}
```

Fix: finish using `first` before the `push`, or copy the value out with `let first = readings[0];` (an `f64` is `Copy`).

**Calling `.sort()` on floats (E0277: the trait bound `f64: Ord` is not satisfied).**

```rust,check-fail
fn main() {
    let mut readings: Vec<f64> = vec![21.4, 22.0, 19.8];
    readings.sort();
    println!("{readings:?}");
}
```

Fix: `readings.sort_by(|a, b| a.total_cmp(b));`.

**Indexing with an `i32` (E0277: the type `[&str]` cannot be indexed by `i32`).** Indexes must be `usize`. Declare the counter as `usize`, or convert with `days[i as usize]` once you are sure `i` is not negative.

### Go deeper

- [The Rust Programming Language, 8.1: Storing Lists of Values with Vectors](https://doc.rust-lang.org/book/ch08-01-vectors.html)
- [std::collections: when to use which collection, with a big-O table](https://doc.rust-lang.org/std/collections/index.html)
- [f64::total_cmp in the standard library docs](https://doc.rust-lang.org/std/primitive.f64.html#method.total_cmp)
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

A Python `str` can never change: every `+` or `.replace` builds a new string. A Rust `String` is an owned, growable buffer, much like a `Vec<u8>` that is guaranteed to hold valid UTF-8, so `push` and `push_str` append in place without copying what is already there. Its borrowed partner `&str` is a read-only view into some text: a string literal, or part of a `String`.

You can also join with `+`, but it has a catch: `a + &b` **takes ownership** of `a`, reuses its buffer and hands back the result, so `a` is gone afterwards. `format!` only borrows its arguments, which is why it is the easiest choice when you are gluing several pieces together.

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

Python 3 does the counting for you and hides the bytes. Rust shows the real cost: `len()` is instant because it is a byte count, while `chars().count()` has to walk the whole string. You can still slice with a byte range, `&word[0..2]`, but if the range cuts a character in half the program panics. When you need positions, `char_indices()` gives each character with its byte offset, so your slice boundaries are always safe.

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

Two details matter in real work. First, look at what each method returns: `trim` and `split` hand back `&str` views of the original text (no copying), while `to_lowercase` and `replace` must build a new `String`. Second, `parse` returns a `Result`, not a number, because text from a file may not be a number at all. Module 9 is all about handling that properly.

### In real code

A CSV export from a sign-up form has messy names, inconsistent city spelling and the odd broken row. This cleaner fixes what it can and reports the rest.

```rust,check
// Tidy a small CSV export: fix name casing, normalise city names, check scores.
fn title_case(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        // to_uppercase() can give more than one char (German ß becomes SS), so collect it
        Some(first) => first.to_uppercase().collect::<String>() + &chars.as_str().to_lowercase(),
        None => String::new(),
    }
}

fn main() {
    let raw = "id,name,city,score\n\
               1, aMIRA ,LONDON,82.5\n\
               2,zoë,Leeds,n/a\n\
               3,ravi,  Chennai ,91\n\
               4,broken line\n\
               5,ÉLODIE,Paris,77.25";

    let mut cleaned = String::from("id,name,city,score\n");
    let mut problems: Vec<String> = Vec::new();

    for (i, line) in raw.lines().enumerate() {
        if i == 0 {
            continue; // skip the header
        }
        // trim every field and gather them in a Vec (module 13 explains map and collect)
        let fields: Vec<&str> = line.split(',').map(|f| f.trim()).collect();
        if fields.len() != 4 {
            problems.push(format!("line {}: expected 4 fields, found {}", i + 1, fields.len()));
            continue;
        }
        let score: f64 = match fields[3].parse() {
            Ok(s) => s,
            Err(_) => {
                problems.push(format!("line {}: score '{}' is not a number", i + 1, fields[3]));
                continue;
            }
        };
        let name = title_case(fields[1]);
        let city = fields[2].to_lowercase();
        cleaned.push_str(&format!("{},{},{},{:.2}\n", fields[0], name, city, score));
    }

    print!("{cleaned}");
    for p in &problems {
        println!("skipped {p}");
    }
    let tricky = title_case("ÉLODIE");
    println!("{tricky}: {} characters, {} bytes", tricky.chars().count(), tricky.len());
}
```

`title_case` never indexes the string: it takes the first `char` from `chars()` and lowercases the rest through `as_str()`, so "ÉLODIE" becomes "Élodie" without splitting the two-byte "É". Each row is split into `&str` views, and only the values that change (the name, the city) are turned into new `String`s. The cleaned file grows in one `String` with `push_str`, and the last line shows why `len()` (bytes) and `chars().count()` (characters) disagree.

### Common mistakes

**Indexing a string (E0277: the type `str` cannot be indexed by `{integer}`).**

```rust,check-fail
fn main() {
    let city = String::from("Leeds");
    let first = city[0];
    println!("{first}");
}
```

Fix: `city.chars().next()` gives `Some('L')`, or use `city.as_bytes()[0]` if you really want the raw byte.

**Adding two `String`s (E0308: mismatched types).** The right-hand side of `+` must be a `&str`:

```rust,check-fail
fn main() {
    let first = String::from("data");
    let second = String::from(" science");
    let both = first + second;
    println!("{both}");
}
```

Fix: borrow the second one, `first + &second`, or write `format!("{first}{second}")`.

**Using the left-hand `String` after `+` (E0382: borrow of moved value).** `let both = first + " science";` moves `first` into the result, so printing `first` afterwards fails. Fix: use `format!`, which only borrows, or `first.clone() + " science"` if you truly need both.

### Go deeper

- [The Rust Programming Language, 8.2: Storing UTF-8 Encoded Text with Strings](https://doc.rust-lang.org/book/ch08-02-strings.html)
- [Rust by Example: Strings (String and &str, literals and escapes)](https://doc.rust-lang.org/rust-by-example/std/str.html)
- [std::string::String, including its UTF-8 and Deref sections](https://doc.rust-lang.org/std/string/struct.String.html)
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

A `HashMap<K, V>` is Rust's `dict`, with two differences you feel straight away. Every key has the same type `K` and every value the same type `V`, written in the angle brackets. And looking up a key that is missing is not an error: `get` returns `Option<&V>`, so instead of catching `KeyError` you handle `None`. (`ages["Bob"]` also exists, and panics if the key is missing, like `[]` on a Vec.)

Ownership applies too. `insert` **moves** a `String` key and value into the map, so the map owns them from then on. Lookups only need a borrowed `&str`, which is why `ages.get("Ada")` works even though the keys are `String`s.

A HashMap finds a key in constant time on average, however big it gets. Its iteration order is **random**; if you need keys in sorted order, use `BTreeMap` (same methods).

That randomness is deliberate. Rust seeds its hash function differently on each run so that an attacker cannot craft keys that all land in the same bucket and slow a server to a crawl. Python's `dict` remembers insertion order; a Rust HashMap promises no order at all, so sort before you print or compare.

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

The point of `entry` is that the key is hashed and looked up once. The Python habit of "check if the key is there, then insert, then update" would mean two or three lookups, and in Rust it would also fight the borrow checker. `entry` does the whole job in one step. When you want different code for new and existing keys, chain `and_modify(|c| *c += 1).or_insert(1)`.

Grouping works the same way:

```rust
let mut by_ward: HashMap<&str, Vec<u32>> = HashMap::new();
by_ward.entry("A").or_default().push(101);
```

`or_default()` inserts the type's default value (0 for numbers, an empty `Vec`, an empty `String`) when the key is new. That one line is the Rust version of a `defaultdict(list)` append, and it is the heart of every group-by you will write.

## HashSet

`HashSet<T>` stores unique values. Handy for "have I seen this before?" and set maths: `a.intersection(&b)`, `a.union(&b)`, `a.difference(&b)`.

`insert` returns `true` if the value was new, which makes de-duplicating a stream a one-liner: keep the item only `if seen.insert(id)`. Like HashMap, a HashSet has no order; `BTreeSet` is the sorted version.

### In real code

A day of online orders, summarised by category: how many, how much revenue, which order ids, and how many distinct customers. It is a pandas `groupby` written by hand.

```rust,check
use std::collections::{BTreeMap, HashMap, HashSet};

// Summarise a day of online orders by category, like a pandas groupby.
fn main() {
    let orders = "\
A101,books,12.99,c7
A102,garden,45.00,c2
A103,books,8.50,c7
A104,toys,19.99,c3
A105,garden,5.25,c9
A106,books,30.00,c2
A107,toys,4.75,c3";

    let mut count: HashMap<&str, usize> = HashMap::new();
    let mut revenue: HashMap<&str, f64> = HashMap::new();
    let mut ids: HashMap<&str, Vec<&str>> = HashMap::new();
    let mut customers: HashSet<&str> = HashSet::new();

    for line in orders.lines() {
        let parts: Vec<&str> = line.split(',').collect();
        let (id, category, customer) = (parts[0], parts[1], parts[3]);
        let amount: f64 = parts[2].parse().unwrap_or(0.0);

        *count.entry(category).or_insert(0) += 1;           // value_counts()
        *revenue.entry(category).or_insert(0.0) += amount;  // groupby().sum()
        ids.entry(category).or_default().push(id);          // defaultdict(list)
        customers.insert(customer);                         // set().add()
    }

    // HashMap order changes from run to run, so sort before printing:
    // biggest category first, then by name to break ties.
    let mut rows: Vec<(&str, usize)> = count.into_iter().collect();
    rows.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    for (category, n) in &rows {
        println!("{category:<7} {n} orders  £{:>6.2}  {:?}", revenue[category], ids[category]);
    }

    // A BTreeMap keeps its keys sorted, so it prints in a stable order by itself.
    let sorted: BTreeMap<&str, f64> = revenue.into_iter().collect();
    println!("revenue by name: {sorted:?}");
    println!("unique customers: {}", customers.len());
}
```

The loop fills four collections in one pass, and every update is a single `entry` call. The keys are `&str` views into the `orders` text, so not one category name is copied. Because HashMap order is random, the report is built from a sorted `Vec` of `(category, count)` pairs, with a tie-break on the name so the output is the same on every run. The `BTreeMap` at the end shows the other route to a stable order.

### Common mistakes

**Using a `String` after inserting it (E0382: borrow of moved value).** `insert` took ownership:

```rust,check-fail
use std::collections::HashMap;
fn main() {
    let mut stock: HashMap<String, u32> = HashMap::new();
    let item = String::from("tea");
    stock.insert(item, 40);
    println!("added {item}");
}
```

Fix: print before inserting, insert `item.clone()`, or read it back from the map.

**Forgetting the `*` when counting (E0368: binary assignment operation `+=` cannot be applied to type `&mut u32`).**

```rust,check-fail
use std::collections::HashMap;
fn main() {
    let mut counts: HashMap<&str, u32> = HashMap::new();
    for w in "to be or not to be".split_whitespace() {
        counts.entry(w).or_insert(0) += 1;
    }
    println!("{counts:?}");
}
```

Fix: `*counts.entry(w).or_insert(0) += 1;`. `or_insert` hands back a reference, and `*` reaches the number behind it.

**Trying to sort a map (E0599: no method named `sort` found for struct `HashMap`).** A HashMap has no order to sort. Copy its pairs into a `Vec` and sort that, as the program above does, or collect into a `BTreeMap`.

### Go deeper

- [The Rust Programming Language, 8.3: Storing Keys with Associated Values in Hash Maps](https://doc.rust-lang.org/book/ch08-03-hash-maps.html)
- [std::collections::hash_map::Entry: or_insert, or_default, and_modify](https://doc.rust-lang.org/std/collections/hash_map/enum.Entry.html)
- [Rust by Example: HashMap](https://doc.rust-lang.org/rust-by-example/std/hash.html)
- [std::collections: choosing between HashMap, BTreeMap and the sets](https://doc.rust-lang.org/std/collections/index.html)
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

Python uses one tool for both: exceptions. A `KeyError` from a typo in your code and a `FileNotFoundError` from a user's mistake look the same, and either can fly out of almost any line. Rust splits them. A panic says "this program is broken, stop before it does damage"; it is not meant to be caught. A `Result` says "this can fail in normal use", and the possibility is written in the function's signature where every caller can see it.

`Result` is just an enum, like the `Option` you met in module 7. `Option<T>` means "a value or nothing"; `Result<T, E>` means "a value, or an explanation of what went wrong". Because it is an ordinary value, you can store it, return it, put it in a Vec or match on it.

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

Read the signature first: on success you get a `u8`, on failure a `String` describing the problem. Inside, every way out is explicit. `parse` itself returns a `Result`, which we `match`: the good branch hands the number on, the bad branch returns early with our own message. The range check adds a second, business-level failure. Only at the very end does `Ok(...)` wrap the answer. A `String` is the simplest error type to start with; the next lesson shows a richer one.

## Handling a Result

```rust
match parse_age("42") {
    Ok(a) => println!("age {a}"),
    Err(e) => eprintln!("error: {e}"),   // eprintln! writes to the error stream
}

let a = parse_age("x").unwrap_or(0);
let b = parse_age("7").expect("hard-coded value must parse"); // panics with your message if Err
```

The caller cannot get at the `u8` without saying what happens on failure, and that is the whole point. The tools, from most to least careful:

- `match` or `if let Ok(a) = ...` handles both cases in full.
- `unwrap_or(default)` swaps an error for a fallback value; `unwrap_or_else(|e| ...)` runs code to work one out.
- `expect("why this cannot fail")` and `unwrap()` turn an `Err` into a panic.

Rule of thumb: `unwrap` and `expect` are fine in tests, examples and when you can prove it cannot fail (write the proof in the `expect` message). Everywhere else, handle the error or pass it up.

### In real code

Before loading a sign-up export into a database, check every row and report the bad ones without stopping the whole batch.

```rust,check
// Check a sign-up export before loading it into a database.
#[derive(Debug)]
struct Person {
    name: String,
    age: u8,
    email: String,
}

fn parse_age(s: &str) -> Result<u8, String> {
    let n: i64 = match s.trim().parse() {
        Ok(n) => n,
        Err(_) => return Err(format!("'{}' is not a number", s.trim())),
    };
    if n < 0 || n > 130 {
        return Err(format!("{n} is not a realistic age"));
    }
    Ok(n as u8)
}

fn parse_person(line: &str) -> Result<Person, String> {
    let parts: Vec<&str> = line.split(',').collect();
    if parts.len() != 3 {
        return Err(format!("expected 3 fields, found {}", parts.len()));
    }
    let name = parts[0].trim();
    if name.is_empty() {
        return Err(String::from("name is empty"));
    }
    let age = match parse_age(parts[1]) {
        Ok(a) => a,
        Err(e) => return Err(format!("age: {e}")),
    };
    let email = parts[2].trim().to_lowercase();
    if !email.contains('@') {
        return Err(format!("'{email}' does not look like an email"));
    }
    Ok(Person { name: name.to_string(), age, email })
}

fn main() {
    let export = ["Priya,34,Priya@Example.com", "Tom,abc,tom@example.com",
                  ",29,anon@example.com", "Mei,212,mei@example.com", "Sam,41,sam.example.com",
                  "Owen,27,owen@example.co.uk"];
    let mut loaded = Vec::new();
    for (i, line) in export.iter().enumerate() {
        match parse_person(line) {
            Ok(p) => loaded.push(p),
            Err(e) => eprintln!("row {}: {e}", i + 1), // report and carry on
        }
    }
    println!("loaded {} of {} rows", loaded.len(), export.len());
    for p in &loaded {
        println!("{} ({}) <{}>", p.name, p.age, p.email);
    }
    // A hard-coded value cannot fail, so expect is fine here: the message says why.
    let adult = parse_age("18").expect("18 is always a valid age");
    let mut adults = 0;
    for p in &loaded {
        if p.age >= adult {
            adults += 1;
        }
    }
    println!("{adults} adults");
}
```

`parse_person` returns `Result<Person, String>`, and each check returns early with an `Err` that says exactly what is wrong. It reuses `parse_age` and adds context to its message (`age: ...`), so the report tells you which field failed. `main` decides the policy: good rows are kept, bad rows are reported on the error stream with their row number, and the batch carries on, which is what you want for a nightly import. The one `expect` is on a hard-coded literal, so it can never fire, and its message records why.

### Common mistakes

**Treating a Result as the value (E0308: mismatched types).** `parse` returns a `Result`, not an `i32`:

```rust,check-fail
fn main() {
    let rows: i32 = "42".parse();
    println!("{rows}");
}
```

Fix: decide what happens on failure, for example `let rows: i32 = "42".parse().unwrap_or(0);`, or `match` on it.

**Forgetting the `Err` arm (E0004: non-exhaustive patterns: `Err(_)` not covered).**

```rust,check-fail
fn main() {
    let input = "42";
    match input.parse::<i32>() {
        Ok(n) => println!("got {n}"),
    }
}
```

Fix: add `Err(e) => eprintln!("bad input: {e}"),`. The compiler will not let you forget the failure case.

**Not saying what to parse into (E0284: type annotations needed).** `let n = "5".parse().unwrap();` gives the compiler no clue whether you want an `i32`, an `f64` or something else. Fix: `let n: i32 = ...` or `"5".parse::<i32>()`.

### Go deeper

- [The Rust Programming Language, 9.1: Unrecoverable Errors with panic!](https://doc.rust-lang.org/book/ch09-01-unrecoverable-errors-with-panic.html)
- [The Rust Programming Language, 9.2: Recoverable Errors with Result](https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html)
- [The Rust Programming Language, 9.3: To panic! or Not to panic!](https://doc.rust-lang.org/book/ch09-03-to-panic-or-not-to-panic.html)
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

Without `?`, each of those lines would be a five-line `match` whose `Err` arm just returns the error. `?` is that `match`, written as one character. It is the closest thing Rust has to Python letting an exception bubble up, with one big difference: you can see every line that may fail, because each one carries a `?`.

There is one more trick hidden in it. Before returning the error, `?` passes it through `From::from`, so a `ParseIntError` can be turned into your own error type automatically if you tell Rust how (an `impl From<ParseIntError> for MyError`). And `main` itself may return `Result<(), E>`, so `?` works all the way up to the top of the program.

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

Compare this with a `String` error. A string is fine for a human to read, but a program cannot sensibly react to it without fragile text matching. An enum gives each failure a name and its own data (the row number, the bad value), so a caller can `match` on `CsvError::BadNumber` and, say, skip the row, while treating `MissingColumn` as fatal. It is the Rust version of defining your own exception classes, but the compiler checks that every case is handled. Add an empty `impl std::error::Error for CsvError {}` and your type also works anywhere a general error is expected.

## In real projects

Two crates (libraries from crates.io) are near-universal:

- **thiserror** in libraries: `#[derive(thiserror::Error)]` writes the Display code above for you from attributes.
- **anyhow** in applications: `anyhow::Result<T>` accepts any error, and `.context("while reading config")` adds a human explanation. `fn main() -> anyhow::Result<()>` lets you use `?` all the way up.

`Box<dyn std::error::Error>` is the standard-library-only version of "any error".

The split is about who reads the error. A library's callers need to match on specific cases, so it exposes a precise enum. An application mostly needs to report the problem clearly and stop, so one catch-all type with good context is enough. Everything in this lesson works with the standard library alone; the two crates simply save typing.

### In real code

A wearable-device export of heart rate and blood oxygen readings, validated with a custom error enum. The lenient pass reports bad lines and carries on; the strict loader uses `?` and stops at the first problem.

```rust,check
use std::error::Error;
use std::fmt;

// One row of a wearable-device export: patient id, heart rate, SpO2 percentage.
#[derive(Debug)]
struct Reading { patient: String, bpm: u32, spo2: f64 }

#[derive(Debug, PartialEq)]
enum RecordError {
    FieldCount { line: usize, found: usize },
    BadNumber { line: usize, field: String, value: String },
    OutOfRange { line: usize, field: String, value: f64 },
}

impl fmt::Display for RecordError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            RecordError::FieldCount { line, found } => write!(f, "line {line}: expected 3 fields, found {found}"),
            RecordError::BadNumber { line, field, value } => write!(f, "line {line}: {field} '{value}' is not a number"),
            RecordError::OutOfRange { line, field, value } => write!(f, "line {line}: {field} {value} is out of range"),
        }
    }
}

impl Error for RecordError {} // Debug + Display are enough; now it fits Box<dyn Error>

fn parse_reading(line: usize, text: &str) -> Result<Reading, RecordError> {
    let parts: Vec<&str> = text.split(',').map(|p| p.trim()).collect();
    if parts.len() != 3 {
        return Err(RecordError::FieldCount { line, found: parts.len() });
    }
    let bpm: u32 = parts[1].parse()
        .map_err(|_| RecordError::BadNumber { line, field: "bpm".to_string(), value: parts[1].to_string() })?;
    let spo2: f64 = parts[2].parse()
        .map_err(|_| RecordError::BadNumber { line, field: "spo2".to_string(), value: parts[2].to_string() })?;
    if !(70.0..=100.0).contains(&spo2) {
        return Err(RecordError::OutOfRange { line, field: "spo2".to_string(), value: spo2 });
    }
    Ok(Reading { patient: parts[0].to_string(), bpm, spo2 })
}

// Strict loader: the first bad line stops everything, thanks to ?.
fn load_all(text: &str) -> Result<Vec<Reading>, RecordError> {
    let mut out = Vec::new();
    for (i, line) in text.lines().enumerate() {
        out.push(parse_reading(i + 1, line)?);
    }
    Ok(out)
}

fn main() -> Result<(), Box<dyn Error>> {
    let messy = "p01, 72, 98.5\np02, fast, 97\np03, 64\np04, 80, 150";
    for (i, line) in messy.lines().enumerate() {
        match parse_reading(i + 1, line) {
            Ok(r) => println!("ok   {} {} bpm {:.1}%", r.patient, r.bpm, r.spo2),
            Err(e) => println!("skip {e}"),
        }
    }
    let clean = "p05, 70, 99.0\np06, 88, 95.5";
    let readings = load_all(clean)?; // a bad line here would end main with the error
    let mut total = 0;
    for r in &readings {
        total += r.bpm;
    }
    println!("strict load: {} readings, mean heart rate {:.1}", readings.len(), total as f64 / readings.len() as f64);
    if let Err(e) = load_all(messy) {
        println!("strict load of the messy file stops at {e}");
    }
    Ok(())
}
```

Each failure has its own variant carrying the line number and the offending value, and `Display` turns it into a readable message. `map_err` converts the standard `ParseIntError` and `ParseFloatError` into our type, after which `?` either unwraps the number or returns the error. `load_all` shows `?` in a loop: the first bad line ends the function with that line's error. Because `RecordError` implements `Error`, `main` can return `Box<dyn Error>` and use `?` too, so a broken file would end the program with a clear message instead of a panic.

### Common mistakes

**Using `?` in a function that returns nothing (E0277: the `?` operator can only be used in a function that returns `Result` or `Option`).**

```rust,check-fail
fn main() {
    let rows: u32 = "120".parse()?;
    println!("{rows}");
}
```

Fix: give the function a `Result` return type, for example `fn main() -> Result<(), Box<dyn std::error::Error>>`, and end it with `Ok(())`.

**Mixing error types (E0277: `?` couldn't convert the error to `String`).**

```rust,check-fail
fn parse_count(s: &str) -> Result<u32, String> {
    let n: u32 = s.trim().parse()?;
    Ok(n)
}
fn main() {
    println!("{:?}", parse_count("7"));
}
```

`parse` fails with a `ParseIntError`, and there is no `From` conversion from that to `String`. Fix: convert it yourself with `.map_err(|e| e.to_string())?`, or return your own enum that has a `From<ParseIntError>` impl.

**Printing an error that only derives Debug (E0277: `LoadError` doesn't implement `std::fmt::Display`).** `#[derive(Debug)]` gives you `{:?}`, not `{}`. Fix: implement `fmt::Display` as above, or print with `{:?}` while you are still sketching.

### Go deeper

- [The Rust Programming Language, 9.2: The ? Operator Shortcut](https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html#the--operator-shortcut)
- [Rust by Example: Defining an error type](https://doc.rust-lang.org/rust-by-example/error/multiple_error_types/define_error_type.html)
- [Rust by Example: Wrapping errors (From, so ? converts for you)](https://doc.rust-lang.org/rust-by-example/error/multiple_error_types/wrap_error.html)
- [std::error::Error: the trait every error type implements](https://doc.rust-lang.org/std/error/trait.Error.html)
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
