# PROJECT p19 | Statistics toolkit: mean to bootstrap | after=m13 | hours=5 | level=2 | tier=stats-ml | optional
@summary
Build `statkit`, a small, well-tested Rust library and command-line tool for descriptive statistics, correlation and bootstrap confidence intervals, and use it to describe the Palmer Penguins data. It is the Rust version of the first ten minutes of every analysis you have ever done in pandas, written by hand so you understand every number it prints.
@usecase
Every analytics team, from an NHS trust's performance unit to a retailer's pricing team or an Indian IT services firm's data practice, starts a piece of work by summarising the data and saying how sure it is. A mean without an interval invites bad decisions: "average basket value went up 3%" means nothing if the 95% interval runs from −2% to +8%. Analysts, data scientists and insight managers report these numbers weekly, and a small, fast, dependable stats tool can be dropped into data pipelines, command-line jobs or services where Python is not available. At work you would use `statkit` as the summary step of a pipeline, or as a crate other Rust services call to attach confidence intervals to the metrics they log.
@why
It turns iterators, closures and generics (module 13) into something you will reuse in every later project here. It shows an employer you know the difference between population and sample standard deviation, why the median and the mean disagree, and how the bootstrap gives an interval without a formula. Property-based tests show you think about correctness beyond a handful of examples, which is rare in junior portfolios.
@data
**Palmer Penguins**, by Allison Horst, Alison Hill and Kristen Gorman, from data collected at Palmer Station, Antarctica LTER.

- Page: https://github.com/allisonhorst/palmerpenguins
- Licence: CC0 (public domain dedication), "in accordance with the Palmer Station LTER Data Policy", as the repository states. Cite Gorman, Williams and Fraser (2014), *PLoS ONE* 9(3): e90081, as the page asks.
- Size: 344 rows, 8 columns. Download the CSV directly (no account needed): https://raw.githubusercontent.com/allisonhorst/palmerpenguins/main/inst/extdata/penguins.csv
- Columns that matter: `species`, `island`, `bill_length_mm`, `bill_depth_mm`, `flipper_length_mm`, `body_mass_g`, `sex`, `year`. Missing values are written as `NA`: 2 rows have no measurements at all and 11 rows have no `sex`.
@layout
```text
statkit/
├── Cargo.toml
├── src/
│   ├── lib.rs        # mean, median, sd, quantile, pearson, bootstrap_ci
│   └── main.rs       # CLI: statkit data/penguins.csv body_mass_g --by species
├── data/penguins.csv
└── tests/
    └── against_python.rs   # numbers checked against pandas
```

```text
cargo new statkit
cargo add csv@1.4 anyhow@1 rand@0.10
cargo add --dev proptest@1.12
```

Starter: the whole statistical core with no crates, on the first 12 Gentoo penguins. Run it, then change `bootstrap_ci`'s seed and watch the interval move a little, but not much.

```rust,check
// A tiny, seeded random number generator (SplitMix64) so the bootstrap gives the same answer every run.
struct SplitMix64(u64);

impl SplitMix64 {
    fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
    // A whole number in 0..n (the tiny bias does not matter for teaching).
    fn below(&mut self, n: usize) -> usize {
        (self.next_u64() % n as u64) as usize
    }
}

fn mean(xs: &[f64]) -> f64 {
    xs.iter().sum::<f64>() / xs.len() as f64
}

// Sample standard deviation: divide by n - 1, like pandas .std() (numpy's np.std divides by n).
fn sd(xs: &[f64]) -> f64 {
    let m = mean(xs);
    let ss: f64 = xs.iter().map(|x| (x - m).powi(2)).sum();
    (ss / (xs.len() as f64 - 1.0)).sqrt()
}

fn median(xs: &[f64]) -> f64 {
    let mut v = xs.to_vec();
    v.sort_by(|a, b| a.total_cmp(b));
    let n = v.len();
    if n % 2 == 1 { v[n / 2] } else { (v[n / 2 - 1] + v[n / 2]) / 2.0 }
}

fn pearson(xs: &[f64], ys: &[f64]) -> f64 {
    let (mx, my) = (mean(xs), mean(ys));
    let mut sxy = 0.0;
    let mut sxx = 0.0;
    let mut syy = 0.0;
    for (x, y) in xs.iter().zip(ys) {
        sxy += (x - mx) * (y - my);
        sxx += (x - mx).powi(2);
        syy += (y - my).powi(2);
    }
    sxy / (sxx * syy).sqrt()
}

// Percentile bootstrap: resample with replacement, recompute the statistic, take the 2.5th and 97.5th percentiles.
fn bootstrap_ci(xs: &[f64], stat: fn(&[f64]) -> f64, reps: usize, seed: u64) -> (f64, f64) {
    let mut rng = SplitMix64(seed);
    let mut stats = Vec::with_capacity(reps);
    let mut sample = vec![0.0; xs.len()];
    for _ in 0..reps {
        for slot in sample.iter_mut() {
            *slot = xs[rng.below(xs.len())];
        }
        stats.push(stat(&sample));
    }
    stats.sort_by(|a, b| a.total_cmp(b));
    let lo = stats[(0.025 * reps as f64) as usize];
    let hi = stats[(0.975 * reps as f64) as usize - 1];
    (lo, hi)
}

fn main() {
    // The first 12 Gentoo penguins in the Palmer Penguins file: flipper length (mm) and body mass (g).
    let flipper = [211.0, 230.0, 210.0, 218.0, 215.0, 210.0, 211.0, 219.0, 209.0, 215.0, 214.0, 216.0];
    let mass = [4500.0, 5700.0, 4450.0, 5700.0, 5400.0, 4550.0, 4800.0, 5200.0, 4400.0, 5150.0, 4650.0, 5550.0];

    println!("mean mass   = {:.1} g", mean(&mass));
    println!("median mass = {:.1} g", median(&mass));
    println!("sd mass     = {:.1} g", sd(&mass));
    println!("r(flipper, mass) = {:.3}", pearson(&flipper, &mass));

    let (lo, hi) = bootstrap_ci(&mass, mean, 10_000, 42);
    println!("95% bootstrap CI for the mean: {:.0} to {:.0} g", lo, hi);
    let (lo, hi) = bootstrap_ci(&mass, median, 10_000, 42);
    println!("95% bootstrap CI for the median: {:.0} to {:.0} g", lo, hi);

    assert!((mean(&[1.0, 2.0, 3.0]) - 2.0).abs() < 1e-12);
    assert!((median(&[3.0, 1.0, 2.0, 10.0]) - 2.5).abs() < 1e-12);
    assert!((pearson(&[1.0, 2.0, 3.0], &[2.0, 4.0, 6.0]) - 1.0).abs() < 1e-12);
}
```

The same bootstrap with the `rand` crate (0.10) and two property tests with `proptest`. Properties are claims that must hold for *any* input, so proptest generates hundreds of random vectors and shrinks a failure down to the smallest example that breaks your code.

```rust
use rand::prelude::*;

pub fn mean(xs: &[f64]) -> Option<f64> {
    if xs.is_empty() { None } else { Some(xs.iter().sum::<f64>() / xs.len() as f64) }
}

pub fn sd(xs: &[f64]) -> Option<f64> {
    if xs.len() < 2 { return None; }
    let m = mean(xs)?;
    Some((xs.iter().map(|x| (x - m).powi(2)).sum::<f64>() / (xs.len() - 1) as f64).sqrt())
}

/// Percentile bootstrap CI for any statistic, reproducible thanks to the fixed seed.
pub fn bootstrap_ci<F>(xs: &[f64], stat: F, reps: usize, level: f64, seed: u64) -> (f64, f64)
where
    F: Fn(&[f64]) -> f64,
{
    let mut rng = StdRng::seed_from_u64(seed);
    let mut sample = vec![0.0; xs.len()];
    let mut stats: Vec<f64> = (0..reps)
        .map(|_| {
            for s in sample.iter_mut() {
                *s = xs[rng.random_range(0..xs.len())];
            }
            stat(&sample)
        })
        .collect();
    stats.sort_by(f64::total_cmp);
    let tail = (1.0 - level) / 2.0;
    let lo = stats[(tail * reps as f64) as usize];
    let hi = stats[((1.0 - tail) * reps as f64) as usize - 1];
    (lo, hi)
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    proptest! {
        // Properties that must hold for ANY input, not just the examples you thought of.
        #[test]
        fn mean_is_between_min_and_max(xs in prop::collection::vec(-1e6f64..1e6, 1..200)) {
            let m = mean(&xs).unwrap();
            let lo = xs.iter().cloned().fold(f64::INFINITY, f64::min);
            let hi = xs.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
            prop_assert!(m >= lo - 1e-6 && m <= hi + 1e-6);
        }

        #[test]
        fn sd_ignores_a_shift(xs in prop::collection::vec(-1e3f64..1e3, 2..100), shift in -1e3f64..1e3) {
            let moved: Vec<f64> = xs.iter().map(|x| x + shift).collect();
            prop_assert!((sd(&xs).unwrap() - sd(&moved).unwrap()).abs() < 1e-6);
        }
    }

    #[test]
    fn same_seed_same_interval() {
        let xs = [1.0, 4.0, 2.0, 8.0, 5.0, 7.0];
        let a = bootstrap_ci(&xs, |s| mean(s).unwrap(), 2_000, 0.95, 7);
        let b = bootstrap_ci(&xs, |s| mean(s).unwrap(), 2_000, 0.95, 7);
        assert_eq!(a, b);
    }
}
```
@steps
- **Milestone 1: load the CSV safely.** Read `data/penguins.csv` with the `csv` crate into a `Vec<Penguin>` where every measurement is an `Option<f64>`, turning `NA` into `None`. Print how many rows have each column missing. Key idea: missing data is a type, not a magic number. *Done when:* your program prints 344 rows, 2 rows missing `body_mass_g` and 11 missing `sex`.
- **Milestone 2: the basics, generically.** Write `mean`, `median`, `sd` (sample, divide by n − 1) and `quantile(xs, q)` taking `&[f64]` and returning `Option<f64>` (`None` for empty input). Build the input with an iterator chain: `.filter_map(|p| p.body_mass_g)`. Hint: sort a copy with `sort_by(f64::total_cmp)`; never sort the caller's data. *Done when:* across the 342 penguins with a mass you print mean 4201.8 g, median 4050 g and sd 802.0 g, which match `df.body_mass_g.describe()` in pandas.
- **Milestone 3: group by species.** Use a `BTreeMap<String, Vec<f64>>` (sorted output for free) to summarise mass per species. Write a `Summary` struct with `Display` so the table prints neatly. *Done when:* Adelie 3700.7 g (n = 151), Chinstrap 3733.1 g (n = 68), Gentoo 5076.0 g (n = 123).
- **Milestone 4: correlation.** Implement Pearson's r and Spearman's rank correlation (Pearson on the ranks, with tied values given their average rank). *Done when:* r(flipper length, body mass) prints 0.871 on all 342 complete rows, and a test shows Spearman is unchanged if you cube every value while Pearson changes.
- **Milestone 5: the bootstrap.** Make `bootstrap_ci` generic over the statistic with a closure parameter `F: Fn(&[f64]) -> f64`, and take a seed so runs are reproducible. Use 10,000 resamples. Explain in your README why the percentile interval for the median is wider and lumpier than for the mean. *Done when:* the 95% interval for Gentoo mean mass is roughly 4,990 to 5,165 g and the same seed gives identical output twice.
- **Milestone 6: check it against theory.** For the mean, compare your bootstrap interval with the classic t-interval (mean ± 1.98 × sd / √n for n around 120). Then run a small coverage experiment: simulate 1,000 samples of size 20 from a known distribution and count how often each method's 95% interval contains the true mean. *Done when:* your README shows both coverage numbers (expect a little under 95% for the bootstrap at n = 20, which is a real and interesting finding).
- **Milestone 7: property tests and a CLI.** Add the proptest properties from the layout, plus one of your own (for example "the median lies between the 25th and 75th percentiles"). Then wire up `main.rs`: `statkit <file> <column> [--by <column>] [--seed N]`. *Done when:* `cargo test` passes and the CLI prints the species table with a 95% interval column.
@checks
- `cargo test` passes, including at least three proptest properties and a test that compares every summary number with values you computed in pandas (to 3 decimal places).
- Output is identical across runs with the same `--seed`.
- Empty and all-missing columns return a clear message, never a panic or `NaN`.
- `cargo clippy -- -D warnings` is clean.
@stretch
- Add the BCa (bias-corrected and accelerated) bootstrap interval and compare it with the percentile interval for the skewed `body_mass_g` of one species.
- Parallelise the resampling with rayon, giving each thread its own seeded generator, and keep results reproducible.
- Add a permutation test for "Gentoo and Adelie have the same mean flipper length" and report its p-value.
- Publish the library to crates.io with documentation examples that run as doctests.
@skills
- Descriptive statistics and exploratory data analysis
- Statistical inference: confidence intervals, bootstrap and resampling methods
- Writing reusable Rust libraries with generics, closures and iterators
- Unit and property-based testing (proptest)
- Reproducible analysis with seeded random number generation
@interview
- What is the difference between dividing by n and by n − 1 in a standard deviation, and when does it matter?
- Explain the bootstrap to a product manager in two sentences. When does it fail?
- Why might the mean and median of a column disagree, and which would you report for house prices?
- What does a 95% confidence interval mean, and what does it not mean?
- What is property-based testing and what bug might it find that example tests miss?
@cv
Wrote `statkit`, a tested Rust statistics library (descriptive stats, correlation, bootstrap CIs) with [N] property-based tests; results match pandas to 3 decimal places and a 10,000-resample bootstrap runs in [X] ms.
@readme
A table of per-species summaries with 95% bootstrap intervals, the coverage experiment results, a short "how the bootstrap works" section with a diagram, the CLI usage with example output, and the dataset citation (Gorman, Williams and Fraser, 2014; Horst, Hill and Gorman, 2020).

# PROJECT p20 | Linear regression from scratch | after=m13 | hours=5 | level=3 | tier=stats-ml | optional
@summary
Predict a car's fuel economy (miles per gallon) from its weight, power and age, by writing ordinary least squares twice: once with the normal equation and once with gradient descent, using `ndarray`. You finish with honest test-set metrics against a baseline, and you will know exactly what `LinearRegression().fit()` does.
@usecase
Linear models are still the most used models in industry because they are fast, explainable and easy to audit. Insurers and car-leasing firms model running costs, retailers model price elasticity, energy suppliers forecast usage from temperature, and UK public bodies publish regression-based estimates every week. Pricing analysts and data scientists are expected to explain every coefficient to a manager or a regulator, so knowing the maths matters as much as running the code. At work this project's code would be the core of a small, dependency-light pricing or forecasting service where a Python runtime is not wanted.
@why
Writing least squares yourself is the classic test of whether someone understands machine learning or only calls libraries. You practise `ndarray` (matrices, broadcasting, `dot`), numerical care (pivoting, scaling), and evaluation discipline: a train/test split, a baseline to beat, and the right metrics. Two independent methods that agree to three decimal places are a convincing correctness check to show an interviewer.
@data
**Auto MPG**, from the UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/9/auto+mpg

- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), as the dataset page states. Credit the UCI repository in your README.
- Size: 398 cars, 7 features, target `mpg`. Download the 14.5 KB zip from the dataset page and unzip `auto-mpg.data` into `data/`.
- Format: whitespace-separated numbers followed by the car name in double quotes. Columns in order: `mpg`, `cylinders`, `displacement`, `horsepower`, `weight`, `acceleration`, `model_year`, `origin`, `car_name`.
- Gotchas: `horsepower` is the only column with missing values, written as `?`. `origin` is a code (1, 2, 3 for USA, Europe, Japan), so one-hot encode it rather than treating it as a number.
@layout
```text
mpg-regression/
├── Cargo.toml
├── src/
│   ├── main.rs        # load, split, fit both ways, report
│   ├── data.rs        # parse auto-mpg.data into features and target
│   ├── ols.rs         # normal equation + Gaussian elimination
│   ├── gd.rs          # gradient descent
│   └── metrics.rs     # rmse, mae, r2
├── data/auto-mpg.data
└── tests/agree.rs     # both methods give the same coefficients
```

```text
cargo new mpg-regression
cargo add ndarray@0.17 anyhow@1
```

Starter: both methods and both metrics with no crates, on made-up data where you know the true answer (y = 3 + 2·x1 − 1.5·x2). Run it; then break it on purpose by setting the learning rate to 2.0 and watch gradient descent blow up.

```rust,check
// Solve A x = b by Gaussian elimination with partial pivoting (A is small and square).
fn solve(mut a: Vec<Vec<f64>>, mut b: Vec<f64>) -> Vec<f64> {
    let n = b.len();
    for col in 0..n {
        // Swap in the row with the largest value in this column, for numerical stability.
        let pivot = (col..n).max_by(|&i, &j| a[i][col].abs().total_cmp(&a[j][col].abs())).unwrap();
        a.swap(col, pivot);
        b.swap(col, pivot);
        for row in col + 1..n {
            let f = a[row][col] / a[col][col];
            for k in col..n {
                a[row][k] -= f * a[col][k];
            }
            b[row] -= f * b[col];
        }
    }
    let mut x = vec![0.0; n];
    for i in (0..n).rev() {
        let s: f64 = (i + 1..n).map(|k| a[i][k] * x[k]).sum();
        x[i] = (b[i] - s) / a[i][i];
    }
    x
}

// Normal equation: (XᵀX) β = Xᵀy. Each row of x already starts with a 1.0 for the intercept.
fn fit_normal(x: &[Vec<f64>], y: &[f64]) -> Vec<f64> {
    let p = x[0].len();
    let mut xtx = vec![vec![0.0; p]; p];
    let mut xty = vec![0.0; p];
    for (row, &yi) in x.iter().zip(y) {
        for i in 0..p {
            xty[i] += row[i] * yi;
            for j in 0..p {
                xtx[i][j] += row[i] * row[j];
            }
        }
    }
    solve(xtx, xty)
}

fn predict(beta: &[f64], row: &[f64]) -> f64 {
    beta.iter().zip(row).map(|(b, x)| b * x).sum()
}

// Batch gradient descent on the mean squared error.
fn fit_gd(x: &[Vec<f64>], y: &[f64], lr: f64, epochs: usize) -> Vec<f64> {
    let (n, p) = (x.len() as f64, x[0].len());
    let mut beta = vec![0.0; p];
    for _ in 0..epochs {
        let mut grad = vec![0.0; p];
        for (row, &yi) in x.iter().zip(y) {
            let err = predict(&beta, row) - yi;
            for j in 0..p {
                grad[j] += 2.0 * err * row[j] / n;
            }
        }
        for j in 0..p {
            beta[j] -= lr * grad[j];
        }
    }
    beta
}

fn rmse(y: &[f64], yhat: &[f64]) -> f64 {
    let mse: f64 = y.iter().zip(yhat).map(|(a, b)| (a - b).powi(2)).sum::<f64>() / y.len() as f64;
    mse.sqrt()
}

fn r2(y: &[f64], yhat: &[f64]) -> f64 {
    let m = y.iter().sum::<f64>() / y.len() as f64;
    let ss_res: f64 = y.iter().zip(yhat).map(|(a, b)| (a - b).powi(2)).sum();
    let ss_tot: f64 = y.iter().map(|a| (a - m).powi(2)).sum();
    1.0 - ss_res / ss_tot
}

fn main() {
    // Made-up data with a known answer: y = 3 + 2·x1 − 1.5·x2 + small wiggle.
    let mut x = Vec::new();
    let mut y = Vec::new();
    for i in 0..40 {
        let x1 = (i % 10) as f64 / 10.0;
        let x2 = (i / 10) as f64 / 4.0;
        let wiggle = ((i * 7919) % 13) as f64 / 100.0 - 0.06;
        x.push(vec![1.0, x1, x2]);
        y.push(3.0 + 2.0 * x1 - 1.5 * x2 + wiggle);
    }
    // Hold out every fifth row as a test set.
    let (mut xtr, mut ytr, mut xte, mut yte) = (vec![], vec![], vec![], vec![]);
    for (i, (row, yi)) in x.into_iter().zip(y).enumerate() {
        if i % 5 == 0 { xte.push(row); yte.push(yi); } else { xtr.push(row); ytr.push(yi); }
    }

    let b_ne = fit_normal(&xtr, &ytr);
    let b_gd = fit_gd(&xtr, &ytr, 0.5, 5_000);
    println!("normal equation : {:.3?}", b_ne);
    println!("gradient descent: {:.3?}", b_gd);

    let pred: Vec<f64> = xte.iter().map(|r| predict(&b_ne, r)).collect();
    let mean_train = ytr.iter().sum::<f64>() / ytr.len() as f64;
    let baseline = vec![mean_train; yte.len()];
    println!("test RMSE {:.3} (baseline {:.3}), R² {:.3}", rmse(&yte, &pred), rmse(&yte, &baseline), r2(&yte, &pred));

    for (a, b) in b_ne.iter().zip(&b_gd) {
        assert!((a - b).abs() < 1e-3, "the two methods should agree");
    }
}
```

The vectorised version with `ndarray`: one line per maths step. Compare `x.t().dot(&residual)` with the double loop above.

```rust
use ndarray::{Array1, Array2, Axis};

/// Batch gradient descent on standardised features: β ← β − lr · (2/n) Xᵀ(Xβ − y).
fn gradient_descent(x: &Array2<f64>, y: &Array1<f64>, lr: f64, epochs: usize) -> Array1<f64> {
    let n = x.nrows() as f64;
    let mut beta = Array1::<f64>::zeros(x.ncols());
    for epoch in 0..epochs {
        let residual = x.dot(&beta) - y;
        let grad = x.t().dot(&residual) * (2.0 / n);
        beta = beta - grad * lr;
        if epoch % 500 == 0 {
            println!("epoch {epoch:>5}: MSE {:.4}", residual.mapv(|r| r * r).mean().unwrap());
        }
    }
    beta
}

/// Add a column of ones on the left so β₀ is the intercept.
fn with_intercept(x: &Array2<f64>) -> Array2<f64> {
    let ones = Array2::<f64>::ones((x.nrows(), 1));
    ndarray::concatenate![Axis(1), ones, *x]
}

fn main() {
    let x = Array2::from_shape_fn((50, 2), |(i, j)| ((i * (j + 3)) % 17) as f64);
    let y: Array1<f64> = x.rows().into_iter().map(|r| 4.0 + 1.5 * r[0] - 0.5 * r[1]).collect();
    // Standardise columns with the training mean and sd.
    let mean = x.mean_axis(Axis(0)).unwrap();
    let sd = x.std_axis(Axis(0), 1.0);
    let xs = with_intercept(&((&x - &mean) / &sd));
    let xtx = xs.t().dot(&xs); // the matrix the normal equation inverts
    println!("XᵀX is {:?}", xtx.dim());
    let beta = gradient_descent(&xs, &y, 0.1, 2_001);
    println!("β on the standardised scale: {beta:.3}");
}
```
@steps
- **Milestone 1: parse and clean.** Split each line on whitespace for the first 8 fields and keep the quoted name separately. Turn `?` into `None` and drop those rows, printing how many you dropped. One-hot encode `origin` into two columns (Europe, Japan) with USA as the reference. *Done when:* you have 392 complete rows in an `Array2<f64>` and an `Array1<f64>` of mpg.
- **Milestone 2: split before you look.** Shuffle row indices with a fixed seed (write a tiny SplitMix64 or use `rand` with `StdRng::seed_from_u64`) and keep 80% for training, 20% for testing. Compute standardisation means and sds on the training rows only and apply them to both. Hint: computing them on all rows leaks test information. *Done when:* a test checks that no row index appears in both sets.
- **Milestone 3: baseline first.** Predict the training mean mpg for every test car and compute RMSE, MAE and R². *Done when:* you have the baseline numbers written down (its R² should be near 0, by definition).
- **Milestone 4: normal equation.** Build XᵀX and Xᵀy with `ndarray` and solve (XᵀX)β = Xᵀy with your own Gaussian elimination with partial pivoting (do not invert the matrix: solving is cheaper and more stable). *Done when:* your coefficients match Python's `sklearn.linear_model.LinearRegression` on the same split to 4 decimal places.
- **Milestone 5: gradient descent.** Implement batch gradient descent on the standardised features, logging the training MSE every 500 epochs. Try learning rates 0.001, 0.01, 0.1 and 1.0 and plot (or tabulate) loss against epoch. *Done when:* a test in `tests/agree.rs` shows both methods' coefficients agree to 1e-3, and your README explains why unscaled features make gradient descent crawl.
- **Milestone 6: evaluate and explain.** Report test RMSE, MAE and R² next to the baseline. Convert standardised coefficients back to original units ("each extra 100 kg costs about X mpg") and list the features in order of importance. *Done when:* the README has a metrics table and one plain-English sentence per coefficient. A test R² somewhere around 0.8 is typical for this data; if you see 0.99, look for leakage.
- **Milestone 7: residuals.** Print the 10 worst-predicted test cars and plot residuals against predicted mpg (a CSV you chart anywhere is fine). You will see a curve: the relationship is not linear. Add `weight²` or predict `ln(mpg)` instead and re-run. *Done when:* you can show whether the change improved test RMSE, with numbers.
@checks
- Normal equation and gradient descent agree to 1e-3 on every coefficient (automated test).
- Coefficients match scikit-learn on the same split to 4 decimal places.
- Test-set RMSE, MAE and R² are reported next to the mean baseline.
- Standardisation statistics come from the training rows only (a test enforces it).
@stretch
- Add ridge regression (add λ to the diagonal of XᵀX, but not to the intercept) and choose λ with 5-fold cross-validation.
- Implement stochastic and mini-batch gradient descent and compare how many passes each needs.
- Compute standard errors and 95% confidence intervals for each coefficient (σ² (XᵀX)⁻¹) and compare with Python's statsmodels.
- Solve the least-squares problem with a QR decomposition and show it stays accurate when two features are nearly identical.
@skills
- Regression modelling and feature engineering for pricing and forecasting
- Linear algebra for machine learning (least squares, gradient descent)
- Numerical computing in Rust with ndarray
- Model evaluation: train/test splits, baselines, RMSE, MAE and R²
- Explaining model coefficients to non-technical stakeholders
@interview
- Derive the normal equation. Why do libraries avoid computing (XᵀX)⁻¹ directly?
- Why must you scale features for gradient descent but not for the normal equation?
- What does R² measure, and how can a model have a negative R² on a test set?
- How would you tell from residual plots that a linear model is the wrong shape?
- What is data leakage, and how can standardisation cause it?
@cv
Implemented linear regression from scratch in Rust (normal equation and gradient descent with ndarray), matching scikit-learn to 4 d.p. and cutting test RMSE from [X] mpg (mean baseline) to [Y] mpg on the UCI Auto MPG data.
@readme
The maths in a few lines (loss, gradient, normal equation), a metrics table against the baseline, the loss-against-epoch chart for several learning rates, the coefficient table in original units, the residual plot before and after your fix, and the UCI citation.

# PROJECT p21 | Logistic regression for diabetes risk | after=m13 | hours=6 | level=3 | tier=stats-ml | optional
@summary
Build a risk score that predicts which hospital patients with diabetes will be readmitted within 30 days, using logistic regression from `linfa-logistic`, an ROC curve you compute yourself, and a decision threshold chosen for the ward's capacity rather than left at 0.5. The result is an explainable model with honest metrics on an imbalanced outcome.
@usecase
Emergency readmission within 30 days is a headline quality measure for hospitals: NHS England publishes it, and US hospitals are financially penalised for high rates. Every unplanned readmission costs a bed, staff time and a worse experience for the patient, so hospital analytics teams, population health teams at integrated care boards, and health-tech start-ups in the UK and India build risk scores to decide who gets a follow-up call or a pharmacist review before discharge. Clinicians will only trust a score they can understand, which is why logistic regression is still the workhorse. At work your model would run nightly on discharge lists and flag the top few per cent of patients for a nurse to call.
@why
Classification with an imbalanced target is the most common supervised problem in industry, and most junior candidates still report accuracy. This project makes you clean messy real hospital data, prevent patient-level leakage, compute ROC and AUC yourself, choose a threshold from costs and capacity, and explain coefficients as odds ratios. That is exactly what health-data and risk-scoring roles test in interviews.
@data
**Diabetes 130-US Hospitals for Years 1999–2008**, from the UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/296

- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), as the dataset page states. Cite Strack et al. (2014), "Impact of HbA1c Measurement on Hospital Readmission Rates", *BioMed Research International*.
- Size: 101,766 hospital encounters, 47 features. Download the zip (about 3 MB) from the dataset page; it holds `diabetic_data.csv` (18.3 MB) and `IDS_mapping.csv`, which explains the numeric admission and discharge codes.
- Target: `readmitted`, which you turn into 1 for "readmitted in under 30 days" and 0 for everything else.
- Columns to start with: `patient_nbr` (for splitting, never as a feature), `age` (10-year bands), `time_in_hospital`, `num_lab_procedures`, `num_procedures`, `num_medications`, `number_outpatient`, `number_emergency`, `number_inpatient`, `number_diagnoses`, `A1Cresult`, `insulin`, `change`, `diabetesMed`, `discharge_disposition_id`.
- Why not the well-known Pima Indians data? It is small (768 rows) and has no official page with a clear licence to point you to. This dataset is bigger, openly licensed and much closer to what a hospital analytics team really works with.
@layout
```text
readmission-risk/
├── Cargo.toml
├── src/
│   ├── main.rs         # load, split by patient, train, evaluate, report
│   ├── clean.rs        # parse rows, missing values, encodings
│   ├── features.rs     # one-hot, age band midpoints, standardisation
│   └── metrics.rs      # ROC, AUC, PR, confusion matrix at a threshold
├── data/diabetic_data.csv
└── reports/roc.csv     # points to chart
```

```text
cargo new readmission-risk
cargo add linfa@0.9 linfa-logistic@0.9 ndarray@0.16 csv@1.4 anyhow@1
```

Use `ndarray` 0.16 here, not the newest 0.17: `linfa` 0.9 is built on 0.16, and arrays from two versions are different types that will not mix.

Starter: an ROC curve, its AUC and a confusion matrix, with no crates. Run it, then predict what happens to recall and precision if you move the threshold from 0.5 to 0.3.

```rust,check
// ROC curve points and AUC from scores and 0/1 labels, with no crates.
// Sort by score, highest first, and walk down: each positive moves the curve up, each negative moves it right.
fn roc_curve(scores: &[f64], labels: &[u8]) -> Vec<(f64, f64)> {
    let mut idx: Vec<usize> = (0..scores.len()).collect();
    idx.sort_by(|&a, &b| scores[b].total_cmp(&scores[a]));
    let pos = labels.iter().filter(|&&l| l == 1).count() as f64;
    let neg = labels.len() as f64 - pos;
    let (mut tp, mut fp) = (0.0, 0.0);
    let mut pts = vec![(0.0, 0.0)];
    let mut k = 0;
    while k < idx.len() {
        // Rows with the same score move together, so ties give a diagonal step.
        let s = scores[idx[k]];
        while k < idx.len() && scores[idx[k]] == s {
            if labels[idx[k]] == 1 { tp += 1.0 } else { fp += 1.0 }
            k += 1;
        }
        pts.push((fp / neg, tp / pos)); // (false positive rate, true positive rate)
    }
    pts
}

// Area under the curve with the trapezium rule.
fn auc(pts: &[(f64, f64)]) -> f64 {
    pts.windows(2).map(|w| (w[1].0 - w[0].0) * (w[1].1 + w[0].1) / 2.0).sum()
}

fn confusion(scores: &[f64], labels: &[u8], threshold: f64) -> [[u32; 2]; 2] {
    let mut m = [[0u32; 2]; 2]; // m[actual][predicted]
    for (&s, &l) in scores.iter().zip(labels) {
        let p = (s >= threshold) as usize;
        m[l as usize][p] += 1;
    }
    m
}

fn main() {
    // Predicted probabilities from some model, and what really happened (1 = readmitted).
    let scores = [0.91, 0.80, 0.74, 0.62, 0.55, 0.55, 0.41, 0.33, 0.30, 0.22, 0.15, 0.08];
    let labels = [1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0];

    let pts = roc_curve(&scores, &labels);
    for (fpr, tpr) in &pts {
        println!("FPR {:.2}  TPR {:.2}", fpr, tpr);
    }
    let a = auc(&pts);
    println!("AUC = {:.3}", a);

    let m = confusion(&scores, &labels, 0.5);
    let recall = m[1][1] as f64 / (m[1][0] + m[1][1]) as f64;
    let precision = m[1][1] as f64 / (m[0][1] + m[1][1]) as f64;
    println!("at 0.5: TN {} FP {} FN {} TP {}", m[0][0], m[0][1], m[1][0], m[1][1]);
    println!("recall {:.2}, precision {:.2}", recall, precision);

    // A perfect ranking scores 1.0; reversing it scores 0.0.
    assert!((auc(&roc_curve(&[0.9, 0.8, 0.2, 0.1], &[1, 1, 0, 0])) - 1.0).abs() < 1e-12);
    assert!(auc(&roc_curve(&[0.1, 0.2, 0.8, 0.9], &[1, 1, 0, 0])).abs() < 1e-12);
}
```

Training with `linfa-logistic` (checked against linfa 0.9). Note that the test set is standardised with the *training* mean and sd.

```rust
use linfa::prelude::*;
use linfa_logistic::LogisticRegression;
use ndarray::{Array1, Array2, Axis};

/// Fit on the training rows, return predicted probabilities of readmission for the test rows.
fn fit_and_score(
    x_train: Array2<f64>,
    y_train: Array1<bool>,
    x_test: &Array2<f64>,
) -> anyhow::Result<(Array1<f64>, f64, Array1<f64>)> {
    // Standardise with the TRAINING mean and sd only, then apply the same numbers to the test set.
    let mean = x_train.mean_axis(Axis(0)).unwrap();
    let sd = x_train.std_axis(Axis(0), 1.0).mapv(|s| if s > 0.0 { s } else { 1.0 });
    let xs_train = (&x_train - &mean) / &sd;
    let xs_test = (x_test - &mean) / &sd;

    let train = Dataset::new(xs_train, y_train);
    let model = LogisticRegression::default()
        .alpha(1.0) // L2 penalty strength
        .max_iterations(200)
        .fit(&train)?;

    // One weight per standardised feature: "log-odds change per 1 sd increase".
    let probs = model.predict_probabilities(&xs_test);
    Ok((probs, model.intercept(), model.params().clone()))
}

fn main() -> anyhow::Result<()> {
    // A toy stand-in for the real file: two features, a clear signal on the first.
    let x = Array2::from_shape_vec((8, 2), vec![
        0.0, 1.0, 1.0, 0.0, 2.0, 1.0, 3.0, 0.0, 6.0, 1.0, 7.0, 0.0, 8.0, 1.0, 9.0, 0.0,
    ])?;
    let y = Array1::from(vec![false, false, false, true, false, true, true, true]);
    let (probs, b0, w) = fit_and_score(x.clone(), y, &x)?;
    println!("intercept {:.3}, weights {:.3}, probs {:.2}", b0, w, probs);
    Ok(())
}
```
@steps
- **Milestone 1: read and profile.** Load `diabetic_data.csv` with `csv` and `serde` into a struct with `String` fields first. Missing values in this file appear as `?`; count them per column and print the target balance. *Done when:* you can say what share of encounters are readmitted in under 30 days (a small minority, so accuracy will mislead) and which columns are mostly missing (drop those, such as `weight`).
- **Milestone 2: clean with domain sense.** Use `IDS_mapping.csv` to find the discharge codes that mean the patient died or went to hospice, and drop those encounters: they cannot be readmitted, so keeping them teaches the model nonsense. Turn `age` bands like `[70-80)` into midpoints, and one-hot encode `A1Cresult`, `insulin`, `change` and `diabetesMed`, keeping "missing/none" as its own category. *Done when:* every remaining row becomes a fixed-length `Vec<f64>` and a unit test covers each encoder.
- **Milestone 3: split by patient, not by row.** Many patients appear several times. Put each `patient_nbr` wholly in train or test (hash the id, or shuffle unique ids with a fixed seed): 80/20. Key idea: a row-level split leaks a patient's history into the test set and inflates AUC. *Done when:* a test proves no `patient_nbr` is in both sets.
- **Milestone 4: baselines.** Score two baselines on the test set: "everyone gets the training readmission rate" (AUC 0.5 by definition) and a one-feature rule using `number_inpatient` (previous admissions) as the score. *Done when:* you have both AUCs; the one-feature rule is a surprisingly strong bar to beat.
- **Milestone 5: train and score.** Standardise using training statistics, fit `LogisticRegression` with an L2 penalty, and predict probabilities for the test set. Compute the ROC curve and AUC with your own code, and also the precision-recall curve. *Done when:* your AUC matches scikit-learn's `roc_auc_score` on the same probabilities to 3 decimal places. Expect a modest AUC (well under 0.8): readmission is hard to predict, and saying so honestly is part of the job.
- **Milestone 6: choose a threshold from capacity.** Suppose the discharge team can phone 10% of patients. Pick the threshold that flags the top 10% of test scores and report recall, precision and the lift over random calling at that point. Compare with the default 0.5 threshold, which may flag almost nobody. *Done when:* the README has a small table: threshold, patients flagged, readmissions caught, precision.
- **Milestone 7: explain it.** Coefficients are log-odds per one standard deviation; `exp(coef)` is an odds ratio. List the five strongest effects in plain English ("one sd more previous inpatient stays multiplies the odds of readmission by about X"). Check calibration: bin test patients into deciles of predicted risk and compare predicted with observed readmission rates. *Done when:* the README has the odds-ratio table and the calibration table.
@checks
- Patient-level split with a test proving no overlap.
- AUC computed by your code matches scikit-learn to 3 decimal places; ROC points written to `reports/roc.csv`.
- Results reported against both baselines, plus precision and recall at a capacity-based threshold.
- Calibration table by decile of predicted risk.
@stretch
- Handle imbalance by down-sampling the majority class in training only, then correct the predicted probabilities back to the true base rate. Compare calibration before and after.
- Add simple interactions (for example `number_inpatient × age`) and test whether AUC improves on a fixed validation set, not the test set.
- Bootstrap the test set to put a 95% interval on your AUC (reuse Project 19).
- Check fairness: compare recall at your threshold across `gender` and `race` groups and discuss what you find.
@skills
- Binary classification with logistic regression for healthcare risk scoring
- Handling class imbalance and choosing decision thresholds from business constraints
- Model evaluation with ROC/AUC, precision-recall and calibration
- Preventing data leakage with group-aware train/test splits
- Machine learning in Rust with linfa and ndarray
@interview
- Why is accuracy a poor metric when only a small share of cases are positive? What would you report instead?
- How do you interpret a logistic regression coefficient? What changes when features are standardised?
- Explain ROC AUC in plain English. When would you prefer the precision-recall curve?
- Your model scores AUC 0.9 on a random row split but 0.65 on a patient split. What happened?
- How would you choose a threshold for a team that can only follow up 50 patients a day?
@cv
Built a 30-day readmission risk model in Rust (linfa logistic regression) on 100k hospital encounters, with patient-level splitting and capacity-based thresholds; flagging the top 10% of patients caught [X]% of readmissions ([Y]x better than random).
@readme
The data cleaning decisions and why (especially dropped discharge codes), a diagram of the patient-level split, the ROC and precision-recall curves, the threshold table for several call capacities, the odds-ratio table, the calibration table, and the dataset citation. Add a short "limitations" section: this is US data from 1999–2008, not a clinical tool.

# PROJECT p22 | k-means customer segmentation | after=m13 | hours=5 | level=3 | tier=stats-ml | optional
@summary
Turn a million lines of real online-shop invoices into one row per customer (recency, frequency and monetary value), cluster customers with k-means from `linfa-clustering`, and describe each segment in words a marketing team can act on. You will meet messy retail data: cancellations, missing customer ids and extreme spenders.
@usecase
Retailers, e-commerce companies and subscription businesses do not market to everyone the same way: they split customers into segments such as "loyal big spenders", "new and promising" and "lapsed, worth a win-back email". CRM and marketing analytics teams at UK high-street and online retailers, Indian e-commerce platforms and the consultancies that serve them rebuild these segments every month, and a wasted campaign to the wrong segment costs real money in discounts and lost goodwill. RFM analysis plus clustering is the standard first approach. At work this project would be a monthly job that reads the order table and writes a customer-to-segment file for the CRM tool.
@why
Unsupervised learning is easy to run and hard to do well. This project shows you can engineer features from transaction data with `HashMap` and iterators, scale them sensibly, choose k with evidence, and translate clusters into business language. Retail and marketing analytics roles ask about RFM and segmentation constantly, and a clear segment table in your README is easy for a non-technical interviewer to appreciate.
@data
**Online Retail II**, from the UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/502/online+retail+ii

- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), as the dataset page states. Credit the UCI repository in your README.
- What it is: every invoice line of a UK-based online gift retailer from 01/12/2009 to 09/12/2011, 1,067,371 lines. Download the 43.5 MB zip from the dataset page; inside is one Excel workbook with one sheet per year.
- Columns (the UCI table calls them `InvoiceNo`, `StockCode`, `Description`, `Quantity`, `InvoiceDate`, `UnitPrice`, `CustomerID`, `Country`; print your file's header row, as the names in the workbook may differ slightly).
- Gotchas: invoice numbers starting with `C` are cancellations with negative quantities; some lines have no customer id; a few lines are postage, bank charges or manual adjustments rather than products.
@layout
```text
rfm-segments/
├── Cargo.toml
├── src/
│   ├── bin/xlsx_to_csv.rs  # one-off: workbook -> data/retail.csv
│   ├── main.rs             # RFM table, scaling, k-means, report
│   ├── rfm.rs
│   └── segments.rs         # describe and name the clusters
├── data/                   # raw and converted files (git-ignored)
└── reports/segments.csv
```

```text
cargo new rfm-segments
cargo add linfa@0.9 linfa-clustering@0.9 ndarray@0.16 rand_xoshiro@0.6 calamine@0.40 csv@1.4 anyhow@1
```

`rand_xoshiro` 0.6 matches the random-number traits that `linfa-clustering` 0.9 uses, so you can pass it a seeded generator and get the same clusters every run.

Starter: building an RFM table from invoice lines with a `HashMap`, with no crates. Run it and check by hand that customer 13085 has three invoices.

```rust,check
use std::collections::HashMap;

// One line of an invoice, already parsed. `day` counts days since the start of the data.
struct Line {
    invoice: &'static str,
    customer: Option<u32>,
    day: u32,
    qty: i32,
    price: f64,
}

#[derive(Debug, Default, Clone)]
struct Rfm {
    last_day: u32,
    invoices: Vec<&'static str>,
    spend: f64,
}

fn main() {
    let lines = [
        Line { invoice: "489434", customer: Some(13085), day: 0, qty: 12, price: 6.95 },
        Line { invoice: "489434", customer: Some(13085), day: 0, qty: 24, price: 1.25 },
        Line { invoice: "C489449", customer: Some(16321), day: 1, qty: -10, price: 2.95 }, // a cancellation
        Line { invoice: "489520", customer: Some(16321), day: 2, qty: 6, price: 3.75 },
        Line { invoice: "489521", customer: None, day: 2, qty: 3, price: 4.25 }, // no customer id
        Line { invoice: "490001", customer: Some(13085), day: 9, qty: 48, price: 0.85 },
        Line { invoice: "490310", customer: Some(12682), day: 10, qty: 100, price: 0.42 },
        Line { invoice: "491002", customer: Some(13085), day: 20, qty: 6, price: 12.75 },
    ];

    // Keep real sales only: a known customer, a positive quantity and price, not a cancellation ("C..." invoices).
    let mut by_customer: HashMap<u32, Rfm> = HashMap::new();
    for l in lines.iter().filter(|l| l.customer.is_some() && l.qty > 0 && l.price > 0.0 && !l.invoice.starts_with('C')) {
        let e = by_customer.entry(l.customer.unwrap()).or_default();
        e.last_day = e.last_day.max(l.day);
        if !e.invoices.contains(&l.invoice) {
            e.invoices.push(l.invoice);
        }
        e.spend += l.qty as f64 * l.price;
    }

    // The "snapshot" day is the day after the last sale in the data.
    let snapshot = lines.iter().map(|l| l.day).max().unwrap() + 1;
    let mut table: Vec<(u32, u32, usize, f64)> = by_customer
        .iter()
        .map(|(&c, r)| (c, snapshot - r.last_day, r.invoices.len(), r.spend))
        .collect();
    table.sort_by_key(|row| row.0);

    println!("{:>8} {:>8} {:>9} {:>9}", "customer", "recency", "frequency", "monetary");
    for (c, rec, freq, mon) in &table {
        println!("{:>8} {:>8} {:>9} {:>9.2}", c, rec, freq, mon);
    }

    // Spend is heavily skewed, so cluster on log(1 + spend), then z-score each column.
    let logs: Vec<f64> = table.iter().map(|r| (1.0 + r.3).ln()).collect();
    let m = logs.iter().sum::<f64>() / logs.len() as f64;
    let sd = (logs.iter().map(|x| (x - m).powi(2)).sum::<f64>() / logs.len() as f64).sqrt();
    let z: Vec<String> = logs.iter().map(|x| format!("{:+.2}", (x - m) / sd)).collect();
    println!("z-scored log spend: {}", z.join(" "));

    assert_eq!(table.len(), 3);
    assert_eq!(table.iter().find(|r| r.0 == 13085).unwrap().2, 3);
}
```

Converting the workbook once with `calamine` (checked against 0.40), so the rest of the project reads a fast CSV:

```rust
use calamine::{open_workbook, Data, Reader, Xlsx};
use std::io::Write;

/// Turn every sheet of the Online Retail II workbook into one CSV file (run once, then work from the CSV).
fn xlsx_to_csv(xlsx: &str, out: &str) -> anyhow::Result<usize> {
    let mut wb: Xlsx<_> = open_workbook(xlsx)?;
    let mut w = std::io::BufWriter::new(std::fs::File::create(out)?);
    let mut rows = 0;
    for (k, name) in wb.sheet_names().to_owned().into_iter().enumerate() {
        let range = wb.worksheet_range(&name)?;
        for (r, row) in range.rows().enumerate() {
            if r == 0 && k > 0 {
                continue; // keep only the first sheet's header row
            }
            let cells: Vec<String> = row
                .iter()
                .map(|c| match c {
                    Data::Empty => String::new(),
                    Data::String(s) => format!("\"{}\"", s.replace('"', "\"\"")),
                    Data::DateTime(d) => {
                        let (y, mo, day, h, mi, s, _ms) = d.to_ymd_hms_milli();
                        format!("{y:04}-{mo:02}-{day:02} {h:02}:{mi:02}:{s:02}")
                    }
                    other => other.to_string(),
                })
                .collect();
            writeln!(w, "{}", cells.join(","))?;
            rows += 1;
        }
    }
    Ok(rows)
}

fn main() -> anyhow::Result<()> {
    if let Some(p) = std::env::args().nth(1) {
        println!("{} rows", xlsx_to_csv(&p, "out.csv")?);
    }
    Ok(())
}
```

Seeded k-means and an elbow table with `linfa-clustering`:

```rust
use linfa::prelude::*;
use linfa_clustering::KMeans;
use ndarray::{Array2, Axis};
use rand_xoshiro::rand_core::SeedableRng;
use rand_xoshiro::Xoshiro256Plus;

/// Fit k-means for k = 2..=8 and print the inertia (within-cluster sum of squares) for an elbow plot.
fn elbow(x: &Array2<f64>) -> anyhow::Result<()> {
    let data = DatasetBase::from(x.clone());
    for k in 2..=8 {
        let rng = Xoshiro256Plus::seed_from_u64(42); // same seed every run, so the same clusters
        let model = KMeans::params_with_rng(k, rng)
            .n_runs(10) // 10 restarts, keep the best
            .max_n_iterations(300)
            .tolerance(1e-5)
            .fit(&data)?;
        println!("k = {k}: inertia {:.1}", model.inertia());
    }
    Ok(())
}

fn main() -> anyhow::Result<()> {
    // Toy scaled RFM rows (recency, frequency, monetary), already z-scored.
    let x = Array2::from_shape_vec((10, 3), vec![
        -1.2, 1.5, 1.4, -1.0, 1.2, 1.6, -1.1, 1.4, 1.2, 0.1, 0.0, 0.1, 0.2, -0.1, 0.0,
        0.0, 0.1, -0.2, 1.5, -1.0, -1.1, 1.4, -1.2, -1.0, 1.6, -1.1, -1.3, 1.3, -0.9, -1.2,
    ])?;
    elbow(&x)?;

    let rng = Xoshiro256Plus::seed_from_u64(42);
    let model = KMeans::params_with_rng(3, rng).n_runs(10).fit(&DatasetBase::from(x.clone()))?;
    let labels = model.predict(&x); // one cluster number per customer
    println!("labels {labels}");
    println!("centroids\n{:.2}", model.centroids());
    println!("rows per cluster: {:?}", (0..3).map(|c| labels.iter().filter(|&&l| l == c).count()).collect::<Vec<_>>());
    let _ = x.len_of(Axis(0));
    Ok(())
}
```
@steps
- **Milestone 1: convert and profile.** Run the converter, then load the CSV with the `csv` crate. Print the row count, the date range, the number of distinct customers, the share of lines with no customer id and the number of cancellation lines. *Done when:* your profile table is in the README and the row count matches the 1,067,371 on the UCI page.
- **Milestone 2: clean.** Keep lines with a customer id, positive quantity and price, and a stock code that is a real product (drop postage and manual adjustments; decide your rule and write it down). Optionally restrict to the United Kingdom so prices and behaviour are comparable. *Done when:* a unit test feeds in one line of each awkward kind and checks which survive.
- **Milestone 3: build the RFM table.** For each customer: recency = days from their last purchase to a snapshot date (the day after the last invoice), frequency = distinct invoices, monetary = total spend. Use a `HashMap<u32, Rfm>` and a `HashSet` of invoice numbers per customer. *Done when:* `reports/rfm.csv` has one row per customer and you can explain the top three spenders (some will be wholesalers).
- **Milestone 4: transform and scale.** Frequency and monetary are extremely skewed, so take `ln(1 + x)` of both, then z-score all three columns. Hint: without the log, k-means spends its clusters on a handful of giant customers. *Done when:* you print the mean (0) and sd (1) of each scaled column as a check.
- **Milestone 5: choose k.** Run k-means for k = 2 to 10 with a fixed seed and 10 restarts each, and record the inertia. Also compute the mean silhouette score on a random sample of 2,000 customers (write it yourself: for each point, compare mean distance to its own cluster with the nearest other cluster). *Done when:* the README has the elbow and silhouette tables and a one-paragraph justification of your k (usually 4 to 6 is useful for marketing, whatever the elbow says).
- **Milestone 6: describe the segments.** For each cluster, report size, median recency, median frequency, median spend and share of total revenue, all in original units. Give each a name and a suggested action ("Champions: early access to new ranges"). *Done when:* `reports/segments.csv` exists and every segment has a name and an action.
- **Milestone 7: check stability.** Re-run with five different seeds and with the data split into two halves; measure how many customers keep the same segment (match clusters by nearest centroid). *Done when:* you can report a stability percentage, and you know whether your segments are real structure or noise.
@checks
- Same seed gives identical segment assignments on two runs.
- Cleaning rules are covered by unit tests, and the README states how many lines each rule removed.
- Elbow (inertia) and silhouette tables for k = 2 to 10.
- A segment table in original units with names, sizes, revenue shares and actions.
@stretch
- Compare with classic RFM scoring (quintiles 1 to 5 per dimension, concatenated like "545") and show how the two segmentations overlap.
- Add a product-mix feature (share of spend per top-level category from `Description` keywords) and see whether the clusters become more useful.
- Track segment movement: build RFM at two snapshot dates six months apart and produce a "segment migration" matrix.
- Implement k-means++ initialisation yourself and compare inertia and speed with linfa's.
@skills
- Customer segmentation and RFM analysis for retail and e-commerce marketing
- Unsupervised learning (k-means) and choosing k with the elbow method and silhouette scores
- Feature engineering from transactional data
- Data cleaning of real-world sales data (returns, missing ids, outliers)
- Machine learning in Rust with linfa
@interview
- Why do you scale features before k-means? What happens to a spend column in pounds next to a frequency column?
- How do you choose k, and what do you do when the elbow is not obvious?
- What are the weaknesses of k-means? When would you use DBSCAN or a Gaussian mixture instead?
- How would you check that segments are stable enough to build a marketing programme on?
- A segment holds 2% of customers but 40% of revenue. What would you recommend?
@cv
Segmented [N] retail customers from 1M+ invoice lines using RFM features and k-means in Rust (linfa); defined [k] actionable segments, including a [X]% "champions" group driving [Y]% of revenue.
@readme
The cleaning rules with counts, the RFM definitions, the elbow and silhouette tables, the segment table with names and actions, a scatter chart of two RFM dimensions coloured by segment (made from `reports/segments.csv` in any tool), the stability results, and the UCI citation.

# PROJECT p23 | Decision tree and random forest on credit data | after=m14 | hours=7 | level=3 | tier=stats-ml | optional
@summary
Decide who gets a loan: train a decision tree with `linfa-trees` on the classic German Credit data, grow your own random forest in parallel with `rayon`, score it with the bank's real cost of mistakes, and check whether the model treats age and sex groups differently. You build the model and the audit that a regulator would ask for.
@usecase
Banks, building societies, buy-now-pay-later firms and Indian NBFCs and fintechs decide millions of credit applications a year with scorecards and tree models. Lending to someone who defaults costs far more than turning away someone who would have repaid, and in the UK the Financial Conduct Authority's Consumer Duty and the Equality Act mean a lender must show its decisions are fair and explainable. Credit risk analysts, model validators and fairness reviewers spend much of their time on exactly the questions this project asks. At work your code would be a challenger model and a bias report that sits next to the production scorecard.
@why
Tree ensembles are the most used models for tabular data, and credit risk is one of the biggest employers of data scientists in both the UK and India. You practise one-hot encoding, cost-sensitive evaluation, parallelism with rayon (module 14) and a fairness check. Being able to say "my forest beats the tree on expected cost, and here is its approval-rate gap by age group" marks you out from candidates who only quote accuracy.
@data
**Statlog (German Credit Data)**, from the UCI Machine Learning Repository: https://archive.ics.uci.edu/dataset/144

- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), as the dataset page states. Credit the UCI repository in your README.
- Size: 1,000 applicants, 20 attributes, no missing values; 700 are labelled good (1) and 300 bad (2). Download `german.data` (space-separated, categorical codes such as `A11`) from the dataset page.
- The page gives a **cost matrix**: classing a bad customer as good costs 5, classing a good customer as bad costs 1. You will optimise for this, not accuracy.
- Attributes that matter for the fairness check: attribute 9 (personal status and sex, codes A91 to A95), attribute 13 (age in years) and attribute 20 (foreign worker). Be careful and respectful: these are protected characteristics, used here only to audit the model.
@layout
```text
credit-forest/
├── Cargo.toml
├── src/
│   ├── main.rs        # load, encode, split, train, evaluate, audit
│   ├── encode.rs      # one-hot encoding with a saved vocabulary
│   ├── forest.rs      # bagging + random feature subsets with rayon
│   └── fairness.rs    # approval rates and error rates by group
├── data/german.data
└── reports/
```

```text
cargo new credit-forest
cargo add linfa@0.9 linfa-trees@0.9 ndarray@0.16 rayon@1.12 rand@0.10 anyhow@1
```

Starter: Gini impurity, the best split on one feature, the bank's cost of a rule, and a fairness ratio, with no crates. Run it and check the split by hand: is 33 months a sensible place to cut?

```rust,check
// Gini impurity of a set of 0/1 labels: 1 − p0² − p1². 0 means pure, 0.5 is a 50/50 mix.
fn gini(labels: &[u8]) -> f64 {
    if labels.is_empty() {
        return 0.0;
    }
    let p1 = labels.iter().filter(|&&l| l == 1).count() as f64 / labels.len() as f64;
    1.0 - p1 * p1 - (1.0 - p1) * (1.0 - p1)
}

// Try every threshold between sorted values and keep the one with the lowest weighted impurity.
fn best_split(x: &[f64], y: &[u8]) -> (f64, f64) {
    let mut idx: Vec<usize> = (0..x.len()).collect();
    idx.sort_by(|&a, &b| x[a].total_cmp(&x[b]));
    let n = x.len() as f64;
    let mut best = (f64::NAN, gini(y));
    for k in 1..idx.len() {
        let (lo, hi) = (x[idx[k - 1]], x[idx[k]]);
        if lo == hi {
            continue;
        }
        let left: Vec<u8> = idx[..k].iter().map(|&i| y[i]).collect();
        let right: Vec<u8> = idx[k..].iter().map(|&i| y[i]).collect();
        let w = left.len() as f64 / n * gini(&left) + right.len() as f64 / n * gini(&right);
        if w < best.1 {
            best = ((lo + hi) / 2.0, w);
        }
    }
    best
}

fn main() {
    // Loan duration in months, and whether the loan went bad (1) or was repaid (0).
    let months = [6.0, 12.0, 12.0, 18.0, 24.0, 24.0, 30.0, 36.0, 42.0, 48.0, 48.0, 60.0];
    let bad = [0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1];
    let (threshold, impurity) = best_split(&months, &bad);
    println!("root gini {:.3}; best split: duration <= {} months, weighted gini {:.3}", gini(&bad), threshold, impurity);

    // German Credit cost matrix: calling a bad customer good costs 5, refusing a good one costs 1.
    let predicted_bad = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1];
    let mut cost = 0;
    for (&p, &a) in predicted_bad.iter().zip(&bad) {
        cost += match (a, p) { (1, 0) => 5, (0, 1) => 1, _ => 0 };
    }
    println!("total cost of the split rule on these 12 loans: {}", cost);

    // Fairness check: approval rate per group and the ratio between them (the "four-fifths rule" looks for < 0.8).
    let group = ["a", "b", "a", "a", "b", "a", "b", "a", "b", "a", "b", "b"];
    let rate = |g: &str| {
        let members: Vec<usize> = (0..group.len()).filter(|&i| group[i] == g).collect();
        members.iter().filter(|&&i| predicted_bad[i] == 0).count() as f64 / members.len() as f64
    };
    let (ra, rb) = (rate("a"), rate("b"));
    println!("approval rate a {:.2}, b {:.2}, ratio {:.2}", ra, rb, rb.min(ra) / rb.max(ra));

    assert!((gini(&[0, 0, 1, 1]) - 0.5).abs() < 1e-12);
    assert_eq!(gini(&[1, 1, 1]), 0.0);
    assert_eq!(threshold, 33.0);
}
```

A random forest built from `linfa-trees` decision trees, trained in parallel with `rayon`. Each tree gets its own seeded generator, so the forest is identical on every run however many cores you have.

```rust
use linfa::prelude::*;
use linfa_trees::{DecisionTree, SplitQuality};
use ndarray::{Array1, Array2, Axis};
use rand::prelude::*;
use rayon::prelude::*;

/// Bagging with random feature subsets: each tree sees a bootstrap sample of rows and a random set of columns.
fn train_forest(x: &Array2<f64>, y: &Array1<usize>, n_trees: usize, n_cols: usize) -> Vec<(Vec<usize>, DecisionTree<f64, usize>)> {
    (0..n_trees)
        .into_par_iter() // rayon: trees train on all cores, each with its own seeded RNG
        .map(|t| {
            let mut rng = StdRng::seed_from_u64(1_000 + t as u64);
            let rows: Vec<usize> = (0..x.nrows()).map(|_| rng.random_range(0..x.nrows())).collect();
            let mut cols: Vec<usize> = (0..x.ncols()).collect();
            cols.shuffle(&mut rng);
            cols.truncate(n_cols);
            cols.sort();
            let xs = x.select(Axis(0), &rows).select(Axis(1), &cols);
            let ys = y.select(Axis(0), &rows);
            let tree = DecisionTree::params()
                .split_quality(SplitQuality::Gini)
                .max_depth(Some(6))
                .min_weight_leaf(5.0)
                .fit(&Dataset::new(xs, ys))
                .expect("tree should train");
            (cols, tree)
        })
        .collect()
}

/// Share of trees voting "bad" (class 1) for each row: a score you can threshold.
fn forest_score(forest: &[(Vec<usize>, DecisionTree<f64, usize>)], x: &Array2<f64>) -> Vec<f64> {
    let mut votes = vec![0.0; x.nrows()];
    for (cols, tree) in forest {
        let pred = tree.predict(&x.select(Axis(1), cols));
        for (v, p) in votes.iter_mut().zip(pred.iter()) {
            *v += *p as f64;
        }
    }
    votes.iter().map(|v| v / forest.len() as f64).collect()
}

fn main() -> anyhow::Result<()> {
    let x = Array2::from_shape_fn((200, 4), |(i, j)| ((i * 31 + j * 17) % 23) as f64);
    let y = Array1::from_shape_fn(200, |i| usize::from(x[[i, 0]] + x[[i, 2]] > 22.0));
    let ds = Dataset::new(x.clone(), y.clone());
    let tree = DecisionTree::params().max_depth(Some(4)).fit(&ds)?;
    let cm = tree.predict(&ds).confusion_matrix(&ds)?;
    println!("single tree training accuracy {:.3}", cm.accuracy());
    let forest = train_forest(&x, &y, 50, 3);
    let s = forest_score(&forest, &x);
    println!("first five forest scores {:.2?}", &s[..5]);
    Ok(())
}
```
@steps
- **Milestone 1: load and encode.** Parse `german.data`; keep the 7 numeric attributes as numbers and one-hot encode the 13 categorical ones. Store the vocabulary (column → list of codes) so you can encode new applicants the same way and name every column (`purpose=A43`). Map the target to `usize`: 1 for bad, 0 for good. *Done when:* you have a 1,000 × about 60 matrix and a test that encodes one known row correctly.
- **Milestone 2: split and baseline.** Stratified 70/30 split with a fixed seed (shuffle goods and bads separately so both sets keep the 70/30 balance). Score two baselines with the cost matrix: "approve everyone" and "refuse everyone". *Done when:* you know the cost per 100 applicants of each baseline (approve-everyone pays 5 for every bad customer).
- **Milestone 3: one decision tree.** Train `DecisionTree` with Gini, trying `max_depth` 2 to 10 and `min_weight_leaf` 1 to 20 on a validation slice of the training data. Print the confusion matrix and the expected cost on the test set. *Done when:* you can show which depth gives the lowest validation cost and that the deepest tree overfits (great on train, worse on test).
- **Milestone 4: grow a forest with rayon.** Build 200 trees, each on a bootstrap sample of rows and a random subset of about √p columns, trained with `into_par_iter`. The score for an applicant is the share of trees voting "bad". Time it with 1 thread and with all threads (`RAYON_NUM_THREADS=1`). *Done when:* the forest is reproducible across runs and you report the speed-up.
- **Milestone 5: decide with costs.** Because a missed bad customer costs 5 times a refused good one, the cost-minimising rule is to refuse when P(bad) > 1/6, not 1/2. Sweep thresholds from 0.05 to 0.95 on validation data, pick the cheapest, and apply it once to the test set. *Done when:* a table shows test cost for the tree, the forest and both baselines at their chosen thresholds.
- **Milestone 6: explain.** Compute permutation importance on the test set: shuffle one original attribute (all its one-hot columns together) and measure how much the cost or AUC worsens. *Done when:* the README lists the top five attributes with a sentence each (checking-account status usually leads).
- **Milestone 7: audit for bias.** For groups by age (under 25 versus 25 and over) and by attribute 9, report approval rate, the ratio between groups (the "four-fifths rule" flags ratios under 0.8), and the false-refusal rate among applicants who were really good. Then retrain without the protected attributes and see what changes, and what does not (proxies such as employment length remain). *Done when:* `reports/fairness.md` has the tables and a short, careful discussion.
@checks
- Reproducible forest: same seeds give identical scores on every run and thread count.
- Test-set expected cost reported for both baselines, the tree and the forest, with thresholds chosen on validation data only.
- Parallel speed-up measured and reported.
- A fairness report with approval-rate ratios and false-refusal rates by group.
@stretch
- Implement your own decision tree (recursive splits using the Gini code from the starter) and check it against `linfa-trees` on the same data.
- Add out-of-bag error: score each applicant only with trees that did not see them, and compare it with the test cost.
- Calibrate the forest's vote shares with isotonic regression and show the effect on expected cost.
- Try a fairness intervention (different thresholds per group, or reweighting) and report the trade-off between cost and the approval-rate ratio.
@skills
- Credit risk modelling with decision trees and random forests
- Cost-sensitive classification and threshold optimisation
- Model fairness and bias auditing (disparate impact, error-rate parity)
- Parallel data processing in Rust with rayon
- Model explainability with permutation importance
@interview
- Why does a single deep decision tree overfit, and how does a random forest fix it?
- With a 5:1 cost of false approvals to false refusals, what probability threshold minimises cost, and why?
- What is disparate impact? Does removing a protected attribute make a model fair?
- What is out-of-bag error and why is it useful?
- How would you explain a forest's decision to a customer who was refused credit?
@cv
Built a cost-sensitive credit-risk random forest in Rust (linfa-trees + rayon, [N]x parallel speed-up) that cut expected misclassification cost by [X]% versus a single tree, with a bias audit of approval rates by age and sex.
@readme
The encoding scheme, the cost matrix and why it changes the threshold, the results table (cost, recall, precision for each model and baseline), the permutation importance chart, the parallel timing, the fairness tables with your discussion, and the UCI citation.

# PROJECT p24 | Time-series forecasting of electricity demand | after=m16 | hours=7 | level=4 | tier=stats-ml | optional
@summary
Forecast Great Britain's daily peak electricity demand a week ahead using real half-hourly data from the National Energy System Operator. You resample with Polars, beat a seasonal-naive baseline with Holt-Winters exponential smoothing written by hand, and prove it with a rolling-origin backtest scored by MAPE.
@usecase
The electricity system has to balance supply and demand every second, so the system operator, energy suppliers, traders, battery operators and network companies all forecast demand from minutes to years ahead. A forecast that is 2% too low on a cold winter evening means buying expensive power at short notice; one that is too high wastes money on reserves. Energy analysts and forecasting data scientists at firms such as suppliers, trading desks, consultancies and Indian power-sector analytics teams build and monitor these models every day. At work this project would be a baseline forecaster and, more importantly, the backtesting harness every new model must beat.
@why
Time series break the usual rules of machine learning: you cannot shuffle, the future must never leak into the past, and seasonality is everywhere. This project makes you handle real calendar mess (clock changes give days of 46 or 50 half-hours), build a strong naive baseline, implement exponential smoothing from its equations, and evaluate the honest way. Polars on real data (module 16) plus forecasting fundamentals is a combination energy and retail employers look for.
@data
**Historic Demand Data**, published by the National Energy System Operator (NESO): https://neso.energy/data-portal/historic-demand-data

- Licence: the NESO Open Data Licence, as the data portal page states. Credit NESO in your README.
- What it is: one CSV per year from 2001 to the present (the current year is updated about 21 days in arrears). Each row is one half-hour settlement period. Download two to four recent years with the "Download (CSV)" link on each year's page; no account is needed.
- Columns that matter: `SETTLEMENT_DATE`, `SETTLEMENT_PERIOD` (1 is 00:00–00:30; there are 46 periods on the spring clock-change day and 50 in the autumn), `ND` (National Demand, MW) and `TSD` (Transmission System Demand, MW). `EMBEDDED_WIND_GENERATION` and `EMBEDDED_SOLAR_GENERATION` are useful later.
- Gotcha: check the date format in the first rows of every year's file before parsing. Parse with an explicit format and fail loudly if any row does not match, rather than guessing.
@layout
```text
demand-forecast/
├── Cargo.toml
├── src/
│   ├── main.rs        # load years, daily peaks, backtest, report
│   ├── load.rs        # Polars: half-hourly -> daily peak
│   ├── models.rs      # naive, seasonal naive, Holt-Winters
│   └── backtest.rs    # rolling origin, MAPE, MAE
├── data/raw/          # NESO CSVs (git-ignored)
└── reports/backtest.csv
```

```text
cargo new demand-forecast
cargo add polars@0.55 --features lazy,csv,temporal,dtype-date,strings
cargo add anyhow@1
```

Starter: seasonal naive versus additive Holt-Winters with a rolling-origin backtest, on made-up demand with a weekly shape. Run it, then set `gamma` to 0.0 (the seasonal pattern can never update) and see what happens to the error.

```rust,check
// Forecasting a daily series with weekly seasonality: seasonal naive vs Holt-Winters (additive), scored by MAPE.

fn mape(actual: &[f64], forecast: &[f64]) -> f64 {
    100.0 * actual.iter().zip(forecast).map(|(a, f)| ((a - f) / a).abs()).sum::<f64>() / actual.len() as f64
}

// Seasonal naive: tomorrow looks like the same day last week.
fn seasonal_naive(history: &[f64], season: usize, horizon: usize) -> Vec<f64> {
    (0..horizon).map(|h| history[history.len() - season + (h % season)]).collect()
}

// Additive Holt-Winters: level + trend + a seasonal offset per position in the week.
fn holt_winters(history: &[f64], season: usize, horizon: usize, alpha: f64, beta: f64, gamma: f64) -> Vec<f64> {
    // Start from the first two seasons: level = first-season mean, trend = change per step between the seasons.
    let m1 = history[..season].iter().sum::<f64>() / season as f64;
    let m2 = history[season..2 * season].iter().sum::<f64>() / season as f64;
    let mut level = m1;
    let mut trend = (m2 - m1) / season as f64;
    let mut seasonal: Vec<f64> = history[..season].iter().map(|x| x - m1).collect();
    for (t, &y) in history.iter().enumerate().skip(season) {
        let s = seasonal[t % season];
        let prev_level = level;
        level = alpha * (y - s) + (1.0 - alpha) * (level + trend);
        trend = beta * (level - prev_level) + (1.0 - beta) * trend;
        seasonal[t % season] = gamma * (y - level) + (1.0 - gamma) * s;
    }
    let n = history.len();
    (1..=horizon).map(|h| level + h as f64 * trend + seasonal[(n + h - 1) % season]).collect()
}

fn main() {
    // 26 weeks of made-up daily peak demand (GW): a weekly shape, a slow rise, and a little noise.
    let week = [30.0, 31.0, 31.5, 31.0, 30.0, 26.0, 25.0];
    let series: Vec<f64> = (0..182)
        .map(|t| week[t % 7] + 0.02 * t as f64 + (((t * 37) % 11) as f64 - 5.0) * 0.15)
        .collect();

    // Rolling-origin backtest: forecast the next 7 days from each of the last 8 weekly origins.
    let (mut naive_scores, mut hw_scores) = (vec![], vec![]);
    for origin in (126..182).step_by(7) {
        let (hist, actual) = (&series[..origin], &series[origin..origin + 7]);
        naive_scores.push(mape(actual, &seasonal_naive(hist, 7, 7)));
        hw_scores.push(mape(actual, &holt_winters(hist, 7, 7, 0.3, 0.05, 0.2)));
    }
    let avg = |v: &[f64]| v.iter().sum::<f64>() / v.len() as f64;
    println!("seasonal naive MAPE: {:.2}%", avg(&naive_scores));
    println!("Holt-Winters MAPE:   {:.2}%", avg(&hw_scores));

    assert_eq!(seasonal_naive(&[1.0, 2.0, 3.0, 4.0], 2, 3), vec![3.0, 4.0, 3.0]);
    assert!((mape(&[100.0, 200.0], &[110.0, 180.0]) - 10.0).abs() < 1e-9);
}
```

Half-hourly data to one row per day with Polars 0.55 (checked to compile and run). Run it as `cargo run --release -- data/raw/<file>.csv "%d/%m/%Y"`, changing the format to whatever the file really uses.

```rust
use polars::prelude::*;

/// Half-hourly demand file -> one row per day with the peak National Demand (MW).
fn daily_peaks(path: &str, date_format: &str) -> PolarsResult<DataFrame> {
    let parse = StrptimeOptions { format: Some(date_format.into()), ..Default::default() };
    LazyCsvReader::new(PlRefPath::new(path))
        .with_has_header(true)
        .finish()?
        .select([
            col("SETTLEMENT_DATE").cast(DataType::String).str().to_date(parse).alias("date"),
            col("SETTLEMENT_PERIOD"),
            col("ND"),
        ])
        .group_by([col("date")])
        .agg([
            col("ND").max().alias("peak_mw"),
            col("SETTLEMENT_PERIOD").max().alias("periods"), // 46 or 50 on clock-change days
        ])
        .sort(["date"], SortMultipleOptions::default())
        .collect()
}

/// Pull a numeric column out as a plain Vec<f64> for the forecasting code.
fn to_vec(df: &DataFrame, name: &str) -> PolarsResult<Vec<f64>> {
    Ok(df.column(name)?.cast(&DataType::Float64)?.f64()?.into_no_null_iter().collect())
}

fn main() -> PolarsResult<()> {
    // cargo run --release -- data/raw/demanddata_2025.csv "%d/%m/%Y"
    let args: Vec<String> = std::env::args().collect();
    let df = daily_peaks(&args[1], &args[2])?;
    println!("{}", df.head(Some(10)));
    let peaks = to_vec(&df, "peak_mw")?;
    println!("{} days, highest peak {} MW", peaks.len(), peaks.iter().cloned().fold(0.0, f64::max));
    Ok(())
}
```
@steps
- **Milestone 1: load and check.** Read two to four years with Polars and concatenate them. Count settlement periods per day and list every day that does not have 48: they should be exactly the clock-change days. Look for gaps and duplicate (date, period) pairs. *Done when:* your README lists the odd days and explains each one.
- **Milestone 2: resample.** Build the daily peak of `ND` with a lazy `group_by` on date, and also the daily mean. Export to plain `Vec<f64>` for the modelling code. *Done when:* `reports/daily.csv` has one row per day and the highest peak is on a cold winter weekday evening (check the date makes sense).
- **Milestone 3: baselines.** Implement naive (tomorrow = today) and seasonal naive (tomorrow = same weekday last week) forecasts for a 7-day horizon. Key idea: a forecasting model is only good if it beats these. *Done when:* both are unit-tested on tiny hand-made series.
- **Milestone 4: backtest harness.** Write a rolling-origin backtest: for every weekly origin across the last full year, fit on all data before the origin and forecast the next 7 days. Record MAPE and MAE per origin and per horizon day. Hint: write this before the clever model, and make the harness generic over a `Fn(&[f64], usize) -> Vec<f64>` closure so any model plugs in. *Done when:* the harness reports seasonal-naive MAPE for the full year.
- **Milestone 5: Holt-Winters.** Implement additive Holt-Winters (level, trend, weekly seasonal terms) from the starter. Choose α, β and γ by grid search on the year *before* the backtest year, never on the year you report. *Done when:* Holt-Winters beats seasonal naive on MAPE in the backtest year, or you can explain clearly why it does not.
- **Milestone 6: the yearly cycle.** Daily peaks also follow the year: high in winter, low in summer, and solar has changed the summer shape. Add a second seasonal component: subtract a smoothed same-day-last-year profile before Holt-Winters and add it back afterwards. *Done when:* you report whether MAPE improves, broken down by month.
- **Milestone 7: errors that matter.** List the 10 worst forecast days. Expect bank holidays, Christmas week and cold snaps. Add a simple holiday adjustment (scale forecasts for known bank holidays by the average ratio seen in training years) and re-run the backtest. *Done when:* the README has a before-and-after table for holiday days.
@checks
- The backtest never uses data from on or after the forecast origin (a test feeds a series with a spike after the origin and checks the forecast ignores it).
- MAPE and MAE reported per model, per month and per horizon day, against both baselines.
- Parameters tuned on a different year from the one reported.
- Clock-change days are detected and handled explicitly.
@stretch
- Forecast all 48 half-hours of the next day instead of the daily peak, with one Holt-Winters per period or a double-seasonal model.
- Add temperature: download daily temperatures for a UK location from an open source whose licence you check, and fit a linear model on the Holt-Winters residuals.
- Produce prediction intervals by bootstrapping past forecast errors, and check that 80% intervals contain the actual value about 80% of the time.
- Compare your Rust Holt-Winters with Python's `statsmodels` ExponentialSmoothing on the same split, for both accuracy and speed.
@skills
- Time-series forecasting (exponential smoothing, seasonality, baselines) for the energy sector
- Backtesting and forecast evaluation with MAPE and MAE
- Data processing with Polars in Rust
- Working with real operational data: time zones, clock changes and holidays
- Communicating forecast accuracy to operations teams
@interview
- Why can you not use a random train/test split for time series? Describe a rolling-origin backtest.
- What is a seasonal-naive forecast, and why is it often hard to beat?
- Explain what α, β and γ control in Holt-Winters.
- When is MAPE a bad metric? What would you use instead?
- How would you handle bank holidays and clock changes in a demand model?
@cv
Built a Rust forecasting and backtesting tool (Polars, hand-written Holt-Winters) on [N] years of NESO half-hourly GB demand, reducing week-ahead daily-peak MAPE from [X]% (seasonal naive) to [Y]% over a full-year rolling backtest.
@readme
A chart of daily peak demand over your years, the list of clock-change and holiday days, a diagram of the rolling-origin backtest, the results tables (by model, month and horizon), the worst-days table, how to download the data and run the tool, and credit to NESO under the NESO Open Data Licence.

# PROJECT p25 | Anomaly detection on card transactions | after=m14 | hours=6 | level=4 | tier=stats-ml | optional
@summary
Find fraudulent card payments when only about 1 in 600 transactions is fraud. You write an isolation forest from scratch in Rust, evaluate it with precision-recall rather than accuracy, compare it with a supervised `linfa` model, and set an alert threshold that a fraud team could actually work with.
@usecase
Card issuers, payment processors, UK challenger banks and Indian UPI and card platforms screen every transaction in milliseconds. Missing fraud costs the issuer the money and the customer's trust; flagging too much blocks good customers and floods the fraud operations team with alerts. Fraud analysts and data scientists in financial crime teams balance these two costs daily, and they lean on unsupervised methods because new fraud patterns arrive before anyone has labelled them. At work your isolation forest would be one score among several feeding a rules engine, with a threshold set by how many alerts the team can review per hour.
@why
Extreme class imbalance is where most models and most metrics break, so handling it well is a strong signal to employers. Writing an isolation forest from its paper's idea (random splits isolate outliers in fewer steps) uses enums, `Box` and recursion, and training trees across threads uses module 14's concurrency. Precision-recall curves, average precision and alert-budget thresholds are exactly the vocabulary fintech interviewers use.
@data
**Credit Card Fraud Detection**, by the Machine Learning Group of the Université Libre de Bruxelles (ULB) with Worldline, on Kaggle: https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud

- Licence: Open Database License family, specifically the Database Contents License (DbCL) v1.0, as the Kaggle page shows. Cite the ULB works the page lists (Dal Pozzolo et al.) in your README.
- Size: 284,807 transactions by European cardholders over two days in September 2013, of which 492 (0.172%) are fraud; one CSV of about 151 MB.
- **Downloading needs a free Kaggle account.** Do not commit the file to Git.
- Columns: `Time` (seconds since the first transaction), `V1` to `V28` (anonymised principal components, so you cannot interpret them), `Amount` and `Class` (1 = fraud). The page itself recommends judging models by area under the precision-recall curve.
- **No account?** Write a small simulator instead (a good exercise in its own right): customers with home locations, typical amounts and transaction rates, and terminals; then inject three fraud patterns, for example large amounts on one compromised terminal for a few weeks, many quick transactions from one stolen card, and spending far from home at night. Keep fraud below 1% and fix the seed. Everything below works on either dataset.
@layout
```text
fraud-iforest/
├── Cargo.toml
├── src/
│   ├── main.rs        # load, split by time, train, score, evaluate
│   ├── iforest.rs     # tree, forest, scoring
│   ├── metrics.rs     # PR curve, average precision, alerts per day
│   └── simulate.rs    # optional synthetic data generator
├── data/creditcard.csv
└── reports/
```

```text
cargo new fraud-iforest
cargo add csv@1.4 anyhow@1 rayon@1.12
cargo add linfa@0.9 linfa-logistic@0.9 ndarray@0.16   # for the supervised comparison
```

Starter: a complete isolation forest and average precision, std only, on synthetic transactions. Real data is much harder than this toy (the score of 1.000 here is not what you will see), but every piece is the same. Try `trees = 10` and `sample = 32` and see how stable the scores are.

```rust,check
// An isolation forest from scratch, scored with average precision. Std only, seeded, deterministic.
struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
    fn unit(&mut self) -> f64 {
        (self.next() >> 11) as f64 / (1u64 << 53) as f64 // uniform in [0, 1)
    }
    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
}

enum Node {
    Leaf { size: usize },
    Split { feature: usize, value: f64, left: Box<Node>, right: Box<Node> },
}

// Average path length of an unsuccessful search in a binary search tree of n points: the normaliser c(n).
fn c(n: usize) -> f64 {
    if n <= 1 { return 0.0; }
    let n = n as f64;
    2.0 * ((n - 1.0).ln() + 0.577_215_664_9) - 2.0 * (n - 1.0) / n
}

// Grow a tree by picking a random feature and a random cut between its min and max, until points are isolated.
fn grow(data: &[Vec<f64>], rows: Vec<usize>, depth: usize, max_depth: usize, rng: &mut Rng) -> Node {
    if rows.len() <= 1 || depth >= max_depth {
        return Node::Leaf { size: rows.len() };
    }
    let feature = rng.below(data[0].len());
    let (lo, hi) = rows.iter().fold((f64::MAX, f64::MIN), |(lo, hi), &r| (lo.min(data[r][feature]), hi.max(data[r][feature])));
    if lo == hi {
        return Node::Leaf { size: rows.len() };
    }
    let value = lo + rng.unit() * (hi - lo);
    let (l, r): (Vec<usize>, Vec<usize>) = rows.into_iter().partition(|&i| data[i][feature] < value);
    Node::Split {
        feature,
        value,
        left: Box::new(grow(data, l, depth + 1, max_depth, rng)),
        right: Box::new(grow(data, r, depth + 1, max_depth, rng)),
    }
}

fn path_length(node: &Node, x: &[f64], depth: usize) -> f64 {
    match node {
        Node::Leaf { size } => depth as f64 + c(*size),
        Node::Split { feature, value, left, right } => {
            if x[*feature] < *value { path_length(left, x, depth + 1) } else { path_length(right, x, depth + 1) }
        }
    }
}

// Average precision: the mean of the precision at each rank where a true anomaly is found.
fn average_precision(scores: &[f64], labels: &[u8]) -> f64 {
    let mut idx: Vec<usize> = (0..scores.len()).collect();
    idx.sort_by(|&a, &b| scores[b].total_cmp(&scores[a]));
    let (mut hits, mut sum) = (0.0, 0.0);
    for (rank, &i) in idx.iter().enumerate() {
        if labels[i] == 1 {
            hits += 1.0;
            sum += hits / (rank as f64 + 1.0);
        }
    }
    sum / hits
}

fn main() {
    let mut rng = Rng(7);
    // 990 normal transactions around (amount 40, hour 14) and 10 odd ones: large amounts at night.
    let (mut data, mut labels) = (vec![], vec![]);
    for _ in 0..990 {
        data.push(vec![40.0 + 25.0 * (rng.unit() - 0.5), 14.0 + 8.0 * (rng.unit() - 0.5)]);
        labels.push(0u8);
    }
    for _ in 0..10 {
        data.push(vec![180.0 + 60.0 * rng.unit(), 2.0 + 3.0 * rng.unit()]);
        labels.push(1u8);
    }

    // 100 trees, each grown on 256 random rows, depth capped at log2(256) = 8.
    let (trees, sample) = (100, 256);
    let max_depth = (sample as f64).log2().ceil() as usize;
    let forest: Vec<Node> = (0..trees)
        .map(|_| {
            let rows: Vec<usize> = (0..sample).map(|_| rng.below(data.len())).collect();
            grow(&data, rows, 0, max_depth, &mut rng)
        })
        .collect();

    // Anomaly score s = 2^(−E[h(x)] / c(sample)); close to 1 means "easy to isolate".
    let scores: Vec<f64> = data
        .iter()
        .map(|x| {
            let mean_h = forest.iter().map(|t| path_length(t, x, 0)).sum::<f64>() / trees as f64;
            2f64.powf(-mean_h / c(sample))
        })
        .collect();

    let avg = |want: u8| {
        let v: Vec<f64> = scores.iter().zip(&labels).filter(|(_, &l)| l == want).map(|(s, _)| *s).collect();
        v.iter().sum::<f64>() / v.len() as f64
    };
    println!("mean score: normal {:.3}, anomalies {:.3}", avg(0), avg(1));
    let ap = average_precision(&scores, &labels);
    println!("average precision {:.3} (a random ranking would score about {:.3})", ap, 10.0 / 1000.0);
    assert!(avg(1) > avg(0));
}
```
@steps
- **Milestone 1: feel the imbalance.** Load the CSV, count classes, and show why accuracy is useless: "always predict genuine" scores 99.83%. Compare amounts of fraud and genuine transactions (medians and 99th percentiles). *Done when:* the README opens with these numbers.
- **Milestone 2: split by time.** Train on the first 70% of the period (by `Time`) and test on the last 30%, as a real system only sees the past. The isolation forest ignores labels, but you still choose its settings on the training period only. *Done when:* both sets contain some fraud and you report how many.
- **Milestone 3: the isolation forest.** Port the starter into a module: `Node` enum, `grow`, `path_length` and the normaliser c(n). Train each tree on 256 rows sampled without replacement and cap the depth at 8. Use `Amount` (log-transformed) and `V1` to `V28`. *Done when:* scoring the training data takes under a few seconds in `--release` and fraud has a clearly higher mean score than genuine traffic.
- **Milestone 4: parallel training.** Build the 100 to 300 trees in parallel, with `std::thread::scope` first (module 14) and then rayon, giving each tree its own seed derived from the tree index. *Done when:* results are identical single- and multi-threaded, and you report the speed-up.
- **Milestone 5: precision-recall.** Compute the PR curve and average precision on the test period. The baseline average precision of a random ranking equals the fraud rate (about 0.0017), so report your number next to it. *Done when:* `reports/pr.csv` holds the curve and the README shows average precision against the baseline.
- **Milestone 6: an alert threshold.** Fraud teams think in alerts, not probabilities. Choose the threshold that produces, say, 100 alerts per day in the test period, and report how many frauds it catches, the precision of the alerts and the amount of fraud money caught. *Done when:* a table shows these for 50, 100 and 500 alerts a day.
- **Milestone 7: supervised comparison.** Train logistic regression with `linfa-logistic` on the training period (the labels do exist here) and compare average precision and alert-budget results with the isolation forest. Then combine them: average the two rank-normalised scores. *Done when:* the README discusses when an unsupervised score is worth having even if the supervised model wins on this data (new fraud patterns, no labels yet).
@checks
- Train/test split by time, with all settings chosen on the training period.
- Average precision reported against the fraud-rate baseline; accuracy reported only to show it misleads.
- Alert-budget table (alerts per day, frauds caught, precision, fraud value caught).
- Isolation forest output is reproducible from a seed and identical across thread counts.
@stretch
- Implement the extended isolation forest idea (random hyperplane cuts instead of single-feature cuts) and compare average precision.
- Score transactions as a stream: read the CSV line by line and print alerts as they arrive, measuring throughput in transactions per second.
- Add simple behavioural features on the simulated data (spend in the last hour per card, number of transactions per terminal in the last day) and measure the gain.
- Bootstrap the test period to put a confidence interval on average precision (reuse Project 19).
@skills
- Fraud detection and anomaly detection on imbalanced financial data
- Unsupervised learning (isolation forest) implemented from first principles
- Evaluation with precision-recall curves, average precision and alert budgets
- Concurrent and parallel processing in Rust (threads, rayon)
- Communicating model trade-offs to fraud operations teams
@interview
- Why is accuracy meaningless at 0.17% fraud? Which metrics would you use and why?
- How does an isolation forest decide that a point is an anomaly? Why sub-sample 256 rows per tree?
- When would you prefer an unsupervised anomaly score over a supervised classifier in fraud?
- The fraud team can review 200 alerts a day. How do you set the threshold?
- Why should fraud models be validated on a later time period rather than a random split?
@cv
Implemented an isolation forest from scratch in Rust ([N]x faster with rayon) to flag card fraud at 0.17% prevalence; at a budget of [X] alerts/day it caught [Y]% of fraud value with [Z]% alert precision.
@readme
The imbalance numbers up front, a diagram of how an isolation tree isolates a point, the PR curve against the baseline, the alert-budget table, the supervised comparison, timing results, how to get the data (Kaggle account or the simulator), and the dataset citation and licence.

# PROJECT p26 | Recommender system on MovieLens | after=m16 | hours=7 | level=4 | tier=stats-ml | optional
@summary
Recommend films to people from 100,000 real ratings: build a sparse user-item matrix, start with popularity and item-similarity baselines, then learn hidden "taste" factors with matrix factorisation, and judge everything with precision@k on held-out ratings. You will see why "best predicted rating" and "best recommendations" are not the same thing.
@usecase
Recommendations drive a large share of what people watch, buy and read: streaming services, e-commerce marketplaces, food-delivery apps, job boards and news sites all run recommender systems, and Indian platforms with hundreds of millions of users run them at huge scale. A better "you might also like" row means more sales and longer sessions; a bad one feels creepy or repetitive and drives people away. Recommender and personalisation teams employ data scientists and ML engineers who must know collaborative filtering, sparse data and ranking metrics. At work this project's code would be an offline experiment harness for comparing a new recommender against the current one before an A/B test.
@why
Recommenders are a favourite interview topic for product and e-commerce data roles, and this project covers the whole arc: sparse data structures, similarity, a latent-factor model trained by stochastic gradient descent, and ranking evaluation. Sparse matrices with `sprs` and dense maths with `ndarray` show you can pick data structures for performance, which is the reason companies use Rust for this kind of serving code.
@data
**MovieLens 100K**, from GroupLens Research at the University of Minnesota: https://grouplens.org/datasets/movielens/100k/

- Size: 100,000 ratings (1 to 5 stars) from 943 users on 1,682 films, released in April 1998; every user has rated at least 20 films. The download (`ml-100k.zip`, about 5 MB) is linked from that page; no account is needed.
- Licence: the dataset's README sets the terms. Research and learning use is allowed if you acknowledge the dataset, do not suggest that the University of Minnesota or GroupLens endorses your work, and do not redistribute the data or use it commercially without permission. So: **do not commit the data to your repository**, and cite Harper and Konstan (2015), "The MovieLens Datasets: History and Context", *ACM Transactions on Interactive Intelligent Systems* 5(4).
- Files that matter: `u.data` (tab-separated user id, item id, rating, timestamp), `u.item` (film titles and 19 genre flags) and the ready-made splits `u1.base`/`u1.test` to `u5.base`/`u5.test` (five disjoint 80/20 splits for cross-validation).
@layout
```text
movielens-recs/
├── Cargo.toml
├── src/
│   ├── main.rs        # load split, fit models, evaluate, show examples
│   ├── data.rs        # u.data / u.item parsing, id mapping
│   ├── baselines.rs   # popularity, item-kNN with cosine similarity
│   ├── mf.rs          # matrix factorisation (SGD), then ALS as a stretch
│   └── eval.rs        # RMSE, precision@k, recall@k, coverage
├── data/ml-100k/      # git-ignored: the licence forbids redistribution
└── reports/
```

```text
cargo new movielens-recs
cargo add sprs@0.11 ndarray@0.17 rand@0.10 anyhow@1
```

Starter: matrix factorisation trained by stochastic gradient descent, plus precision@k, std only, on a toy taste pattern (two "thriller" fans and two "comedy" fans). Remove the regularisation (`reg = 0.0`) and see the predicted scores escape the 1 to 5 range.

```rust,check
// Matrix factorisation by stochastic gradient descent, plus precision@k. Std only and seeded.
struct Rng(u64);
impl Rng {
    fn unit(&mut self) -> f64 {
        // xorshift64*: small, fast and good enough to initialise factors
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
    }
}

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

fn main() {
    // (user, item, rating 1-5). Users 0-1 like items 0-2 (say, thrillers); users 2-3 like items 3-5 (comedies).
    let ratings: Vec<(usize, usize, f64)> = vec![
        (0, 0, 5.0), (0, 1, 4.0), (0, 3, 1.0), (0, 4, 2.0),
        (1, 0, 4.0), (1, 2, 5.0), (1, 5, 1.0),
        (2, 1, 1.0), (2, 3, 5.0), (2, 4, 4.0),
        (3, 0, 2.0), (3, 2, 1.0), (3, 4, 5.0), (3, 5, 4.0),
    ];
    let (users, items, k) = (4, 6, 2);
    let mut rng = Rng(2024);
    let mut p: Vec<Vec<f64>> = (0..users).map(|_| (0..k).map(|_| 0.1 * rng.unit()).collect()).collect();
    let mut q: Vec<Vec<f64>> = (0..items).map(|_| (0..k).map(|_| 0.1 * rng.unit()).collect()).collect();
    let mu = ratings.iter().map(|r| r.2).sum::<f64>() / ratings.len() as f64; // global mean
    let (lr, reg) = (0.02, 0.1);

    for _epoch in 0..1_000 {
        for &(u, i, r) in &ratings {
            let err = r - (mu + dot(&p[u], &q[i]));
            for f in 0..k {
                let (pu, qi) = (p[u][f], q[i][f]);
                p[u][f] += lr * (err * qi - reg * pu);
                q[i][f] += lr * (err * pu - reg * qi);
            }
        }
    }
    let rmse = (ratings.iter().map(|&(u, i, r)| (r - mu - dot(&p[u], &q[i])).powi(2)).sum::<f64>() / ratings.len() as f64).sqrt();
    println!("training RMSE {:.3}", rmse);

    // Recommend for user 0: score items they have not rated, highest first.
    let seen: Vec<usize> = ratings.iter().filter(|r| r.0 == 0).map(|r| r.1).collect();
    let mut recs: Vec<(usize, f64)> = (0..items).filter(|i| !seen.contains(i)).map(|i| (i, (mu + dot(&p[0], &q[i])).clamp(1.0, 5.0))).collect();
    recs.sort_by(|a, b| b.1.total_cmp(&a.1));
    println!("user 0, unseen items ranked: {:?}", recs.iter().map(|(i, s)| format!("item {} ({:.1})", i, s)).collect::<Vec<_>>());

    // precision@k: of the top k recommendations, how many are in the user's held-out "liked" set?
    let precision_at_k = |ranked: &[usize], liked: &[usize], k: usize| {
        ranked.iter().take(k).filter(|i| liked.contains(i)).count() as f64 / k as f64
    };
    let ranked: Vec<usize> = recs.iter().map(|r| r.0).collect();
    println!("precision@1 against a held-out like of item 2: {:.2}", precision_at_k(&ranked, &[2], 1));
    assert_eq!(ranked[0], 2, "user 0 should be steered to the unseen thriller");
}
```

The user-item matrix as a sparse `sprs` matrix and item-item cosine similarity (checked against sprs 0.11). Ninety-four per cent of the real matrix is empty, so a dense 943 × 1,682 array would mostly store zeros.

```rust
use sprs::{CsMat, TriMat};

/// Build a users × items sparse matrix from (user, item, rating) triples.
fn ratings_matrix(triples: &[(usize, usize, f64)], users: usize, items: usize) -> CsMat<f64> {
    let mut tri = TriMat::new((users, items));
    for &(u, i, r) in triples {
        tri.add_triplet(u, i, r);
    }
    tri.to_csr()
}

/// Cosine similarity between two item columns, using only the users who rated both.
fn item_cosine(m_csc: &CsMat<f64>, a: usize, b: usize) -> f64 {
    let (ca, cb) = (m_csc.outer_view(a).unwrap(), m_csc.outer_view(b).unwrap());
    let dot = ca.dot(&cb);
    let na = ca.dot(&ca).sqrt();
    let nb = cb.dot(&cb).sqrt();
    if na == 0.0 || nb == 0.0 { 0.0 } else { dot / (na * nb) }
}

fn main() {
    let m = ratings_matrix(&[(0, 0, 5.0), (0, 1, 4.0), (1, 0, 4.0), (1, 1, 5.0), (2, 2, 5.0), (2, 0, 1.0)], 3, 3);
    println!("{} ratings stored, density {:.2}", m.nnz(), m.nnz() as f64 / (3 * 3) as f64);
    let csc = m.to_csc(); // column-major, so each item's ratings sit together
    println!("sim(0,1) {:.3}, sim(0,2) {:.3}", item_cosine(&csc, 0, 1), item_cosine(&csc, 0, 2));
    // User 0's row: which items have they rated?
    let row = m.outer_view(0).unwrap();
    println!("user 0 rated items {:?}", row.indices());
}
```
@steps
- **Milestone 1: load and map ids.** Parse `u.data`, `u.item` and the `u1.base`/`u1.test` split. Map raw ids to 0-based indices with `HashMap`s so they can index matrices. Print sparsity (share of the user-item matrix that is empty) and the ten most-rated films. *Done when:* you print 943 users, 1,682 films and a sparsity of about 94%.
- **Milestone 2: define success.** For each test user, the "relevant" films are those they rated 4 or 5 in `u1.test`. Implement precision@10 and recall@10 for a ranked list that excludes films the user already rated in training. Also track catalogue coverage (share of films recommended to anyone). *Done when:* unit tests check both metrics on hand-made lists.
- **Milestone 3: baselines.** Popularity: recommend the most-rated films the user has not seen. Also a rating baseline for RMSE: global mean plus user and item biases. *Done when:* you have precision@10 for popularity and RMSE for the bias model; write them down, because they are surprisingly hard to beat.
- **Milestone 4: item-based collaborative filtering.** Build the sparse matrix with `sprs`, compute cosine similarity between items from their rating columns, keep the top 50 neighbours per item, and score unseen films by summing similarities to films the user liked. *Done when:* precision@10 is reported against popularity, and the "similar to Star Wars" list looks sensible.
- **Milestone 5: matrix factorisation.** Learn user and item factor vectors (start with 20 factors) plus biases by SGD, shuffling rating order each epoch with a seeded generator. Track training and test RMSE per epoch and stop when test RMSE stops improving (use a validation slice of `u1.base` for this, not `u1.test`). *Done when:* test RMSE beats the bias baseline and you report precision@10 for the factor model.
- **Milestone 6: RMSE is not ranking.** Compare the models' RMSE ranking with their precision@10 ranking; they often disagree. Show three example users with their top 10 from each model, with titles. *Done when:* the README discusses the difference in a paragraph, with your numbers.
- **Milestone 7: cross-validate and speed up.** Run all models on the five splits `u1` to `u5` and report mean and spread of every metric. Parallelise the per-user evaluation with rayon. *Done when:* a results table shows mean ± sd across folds and the evaluation time before and after rayon.
@checks
- Metrics on all five official splits, reported as mean ± standard deviation.
- Factor model beats the bias baseline on RMSE and the popularity baseline on precision@10 (or the README explains why not).
- Films already rated in training are never recommended (a test checks this).
- No MovieLens files are committed; the README explains how to download them.
@stretch
- Implement alternating least squares (ALS): fix item factors and solve a small ridge regression per user, then swap. Compare convergence and results with SGD.
- Train for implicit feedback (treat any rating as a "view") with a ranking loss such as BPR, and compare precision@10.
- Add a cold-start fallback for new users that uses genre preferences from `u.item`.
- Serve recommendations from a small Axum endpoint (`GET /users/{id}/recs?k=10`) and measure latency.
@skills
- Recommender systems and collaborative filtering (item-kNN, matrix factorisation)
- Sparse data structures and linear algebra in Rust (sprs, ndarray)
- Ranking evaluation: precision@k, recall@k, coverage and cross-validation
- Stochastic gradient descent and regularisation
- Turning offline experiments into product recommendations
@interview
- Compare user-based, item-based and matrix-factorisation collaborative filtering.
- Why might a model with better RMSE give worse recommendations?
- How do you handle a brand-new user or a brand-new item (cold start)?
- What does the regularisation term do in matrix factorisation, and how do you choose its strength?
- How would you test a new recommender before releasing it to all users?
@cv
Built a film recommender in Rust (sparse item-kNN and SGD matrix factorisation) on MovieLens 100K, raising precision@10 from [X] (popularity baseline) to [Y] with 5-fold cross-validation.
@readme
The data licence terms and download steps (no data in the repo), the metric definitions, the results table across five folds, the RMSE-versus-ranking discussion with example users, a "similar films" example, timing numbers, and the Harper and Konstan (2015) citation.

# PROJECT p27 | A/B test analysis engine | after=m13 | hours=4 | level=3 | tier=stats-ml | optional
@summary
Build `abtest`, a command-line tool that reads experiment results and writes a clear report: conversion and revenue lifts with confidence intervals, frequentist tests, a Bayesian "probability B is better", a sample-size calculator, and warnings for the classic mistakes. You also simulate experiments to prove to yourself why peeking at results every day is dangerous.
@usecase
Product companies, e-commerce sites, banks' digital teams, gaming studios and Indian consumer apps ship changes behind A/B tests, and product analysts, data scientists and growth teams spend a large share of their week designing and reading them. A wrongly called test means shipping a change that does nothing or, worse, quietly loses revenue for months. The most common failures are too-small samples, stopping as soon as a result looks significant, and mismatched group sizes caused by bugs. At work this tool would turn a warehouse export into a consistent, reviewable test report, and its simulator would be how you explain to a product manager why the test must run for two full weeks.
@why
Experimentation is the most asked-about statistics topic in product data science interviews. This project shows you can implement and explain t-tests, chi-square tests, power analysis and a Bayesian alternative with `statrs`, and that you understand the practical traps. It is a small, complete tool with a clear purpose, which is ideal for a portfolio.
@data
**Simulated experiment data that you generate yourself**, so there is no licence to worry about and you always know the true effect.

- Write a `simulate` subcommand that creates one row per user: `user_id`, `arm` (A or B), `day` (1 to 14), `converted` (0 or 1) and `revenue` (0 unless converted; otherwise a skewed amount such as a log-normal draw). Choose a true conversion rate per arm (for example 5.0% and 5.5%) and a seed.
- Generate three files you will test against: an A/A test (no real difference), a real lift, and a broken test where arm B gets 52% of traffic instead of 50% (a sample ratio mismatch, which usually signals a bug in assignment).
- Because you set the truth, you can check that your tool finds the lift when it exists and stays quiet about 95% of the time when it does not.
@layout
```text
abtest/
├── Cargo.toml
├── src/
│   ├── main.rs        # subcommands: simulate, analyse, plan
│   ├── simulate.rs    # seeded data generator
│   ├── tests.rs       # z-test, chi-square, Welch t, Bayesian beta-binomial
│   ├── power.rs       # sample size and minimum detectable effect
│   └── report.rs      # Markdown report with warnings
├── data/              # generated CSVs
└── reports/
```

```text
cargo new abtest
cargo add statrs@0.19 csv@1.4 rand@0.10 anyhow@1
```

Starter: a two-proportion z-test, a sample-size formula and a peeking simulation, std only. Run it: the same A/A tests that give about 5% false alarms when you look once give several times more when you check every day.

```rust,check
// A/B testing basics with std only: a two-proportion z-test, a sample-size formula,
// and a simulation that shows why peeking at results every day breaks your 5% error rate.
struct Rng(u64);
impl Rng {
    fn unit(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
}

// Standard normal CDF via the Abramowitz and Stegun erf approximation (error below 1.5e-7).
fn normal_cdf(z: f64) -> f64 {
    let x = z.abs() / std::f64::consts::SQRT_2;
    let t = 1.0 / (1.0 + 0.327_591_1 * x);
    let poly = t * (0.254_829_592 + t * (-0.284_496_736 + t * (1.421_413_741 + t * (-1.453_152_027 + t * 1.061_405_429))));
    let erf = 1.0 - poly * (-x * x).exp();
    if z >= 0.0 { 0.5 * (1.0 + erf) } else { 0.5 * (1.0 - erf) }
}

// Two-sided z-test for a difference in conversion rates, using the pooled rate under H0.
fn two_prop_z(conv_a: u64, n_a: u64, conv_b: u64, n_b: u64) -> (f64, f64) {
    let (pa, pb) = (conv_a as f64 / n_a as f64, conv_b as f64 / n_b as f64);
    let pooled = (conv_a + conv_b) as f64 / (n_a + n_b) as f64;
    let se = (pooled * (1.0 - pooled) * (1.0 / n_a as f64 + 1.0 / n_b as f64)).sqrt();
    let z = (pb - pa) / se;
    (z, 2.0 * (1.0 - normal_cdf(z.abs())))
}

// Users needed per arm to detect p1 -> p2 with 5% two-sided alpha and 80% power.
fn sample_size(p1: f64, p2: f64) -> u64 {
    let (z_alpha, z_beta): (f64, f64) = (1.959_964, 0.841_621);
    let var = p1 * (1.0 - p1) + p2 * (1.0 - p2);
    ((z_alpha + z_beta).powi(2) * var / (p2 - p1).powi(2)).ceil() as u64
}

fn main() {
    let (z, p) = two_prop_z(500, 10_000, 560, 10_000);
    println!("5.0% vs 5.6%: z = {:.2}, p = {:.4}", z, p);
    println!("users per arm to detect 5.0% -> 5.5%: {}", sample_size(0.05, 0.055));

    // A/A tests: both arms truly convert at 5%. Look once at the end, or peek after each of 20 "days".
    let mut rng = Rng(99);
    let (runs, days, per_day) = (500, 20, 500);
    let (mut once, mut peeking) = (0, 0);
    for _ in 0..runs {
        let (mut ca, mut cb, mut n) = (0u64, 0u64, 0u64);
        let mut stopped_early = false;
        for _ in 0..days {
            for _ in 0..per_day {
                ca += (rng.unit() < 0.05) as u64;
                cb += (rng.unit() < 0.05) as u64;
            }
            n += per_day;
            if two_prop_z(ca, n, cb, n).1 < 0.05 {
                stopped_early = true; // a "winner" declared on a peek
            }
        }
        if stopped_early { peeking += 1; }
        if two_prop_z(ca, n, cb, n).1 < 0.05 { once += 1; }
    }
    println!("false positives, one look at the end: {:.1}%", 100.0 * once as f64 / runs as f64);
    println!("false positives, peeking daily:      {:.1}%", 100.0 * peeking as f64 / runs as f64);

    assert!((normal_cdf(1.959_964) - 0.975).abs() < 1e-6);
    assert!(peeking > once);
}
```

The same tests with `statrs` distributions (checked against statrs 0.19), plus Welch's t-test for revenue and a Bayesian probability computed by numerical integration, so no random sampling is needed. Notice that the chi-square p-value equals the z-test p-value: for a 2×2 table, χ² is exactly z².

```rust
use statrs::distribution::{Beta, ChiSquared, Continuous, ContinuousCDF, Normal, StudentsT};

/// Welch's t-test for a difference in means (e.g. revenue per user). Returns (t, df, two-sided p).
fn welch_t(a: &[f64], b: &[f64]) -> anyhow::Result<(f64, f64, f64)> {
    let stats = |x: &[f64]| {
        let n = x.len() as f64;
        let m = x.iter().sum::<f64>() / n;
        let v = x.iter().map(|v| (v - m).powi(2)).sum::<f64>() / (n - 1.0);
        (n, m, v)
    };
    let ((na, ma, va), (nb, mb, vb)) = (stats(a), stats(b));
    let se2 = va / na + vb / nb;
    let t = (mb - ma) / se2.sqrt();
    let df = se2.powi(2) / ((va / na).powi(2) / (na - 1.0) + (vb / nb).powi(2) / (nb - 1.0));
    let dist = StudentsT::new(0.0, 1.0, df)?;
    Ok((t, df, 2.0 * (1.0 - dist.cdf(t.abs()))))
}

/// Chi-square test on a 2×2 table of [converted, not converted] per arm.
fn chi_square_2x2(table: [[f64; 2]; 2]) -> anyhow::Result<(f64, f64)> {
    let total: f64 = table.iter().flatten().sum();
    let mut stat = 0.0;
    for r in 0..2 {
        for c in 0..2 {
            let expected = table[r].iter().sum::<f64>() * (table[0][c] + table[1][c]) / total;
            stat += (table[r][c] - expected).powi(2) / expected;
        }
    }
    Ok((stat, 1.0 - ChiSquared::new(1.0)?.cdf(stat)))
}

/// Bayesian view: with Beta(1,1) priors, P(rate_B > rate_A) by numerically integrating f_B(x)·F_A(x).
fn prob_b_beats_a(conv_a: f64, n_a: f64, conv_b: f64, n_b: f64) -> anyhow::Result<f64> {
    let a = Beta::new(1.0 + conv_a, 1.0 + n_a - conv_a)?;
    let b = Beta::new(1.0 + conv_b, 1.0 + n_b - conv_b)?;
    let steps = 20_000;
    let h = 1.0 / steps as f64;
    Ok((0..steps).map(|i| { let x = (i as f64 + 0.5) * h; b.pdf(x) * a.cdf(x) * h }).sum())
}

fn main() -> anyhow::Result<()> {
    let z = Normal::standard().inverse_cdf(0.975);
    println!("z for 95% two-sided: {z:.4}");
    let (t, df, p) = welch_t(&[12.0, 15.0, 11.0, 14.0, 13.0], &[14.0, 18.0, 16.0, 17.0, 15.0])?;
    println!("Welch t = {t:.3}, df = {df:.1}, p = {p:.4}");
    let (chi, p) = chi_square_2x2([[500.0, 9_500.0], [560.0, 9_440.0]])?;
    println!("chi-square = {chi:.3}, p = {p:.4}");
    println!("P(B beats A) = {:.3}", prob_b_beats_a(500.0, 10_000.0, 560.0, 10_000.0)?);
    Ok(())
}
```
@steps
- **Milestone 1: simulate.** Implement `abtest simulate --users 40000 --rate-a 0.05 --rate-b 0.055 --seed 1 --out data/lift.csv`, plus the A/A and mismatched-traffic files. Draw revenue from a skewed distribution (log-normal via the Box-Muller transform is a good exercise). *Done when:* the three CSVs exist and summary counts per arm look right.
- **Milestone 2: conversion tests.** Read a file and compute, per arm, users, conversions and rate; then the absolute and relative lift, the two-proportion z-test, the chi-square test on the 2×2 table, and a 95% confidence interval for the difference (unpooled standard error). *Done when:* your p-values match Python's `scipy.stats.chi2_contingency(correction=False)` to 4 decimal places on the lift file.
- **Milestone 3: revenue per user.** Use Welch's t-test (unequal variances) on revenue per user, including the zeros, and a bootstrap interval for the difference in means (reuse Project 19). Explain why the two can disagree when revenue is very skewed. *Done when:* the report shows both, side by side.
- **Milestone 4: guard rails.** Add a sample ratio mismatch check: a chi-square goodness-of-fit test of the arm counts against the planned 50/50 split, warning if p < 0.001. Also warn if the test ran for less than one full week (weekday and weekend users behave differently). *Done when:* the broken file triggers the warning and the other two do not.
- **Milestone 5: plan before you test.** Add `abtest plan --baseline 0.05 --mde 0.005 --power 0.8 --alpha 0.05`, which prints users needed per arm and, given daily traffic, the number of days. Use `Normal::inverse_cdf` for the z-values. *Done when:* it agrees with the starter's formula and with an online calculator of your choice.
- **Milestone 6: Bayesian view.** With Beta(1, 1) priors, report the posterior conversion rate per arm, P(B > A) by numerical integration, and the expected loss of choosing B (how much conversion you lose on average if B is actually worse). *Done when:* the report shows P(B > A) and you can explain in two sentences how it differs from a p-value.
- **Milestone 7: prove the traps.** Use the simulator to run 1,000 A/A experiments and measure the false-positive rate when analysing once at the end, and when stopping at the first daily p < 0.05. Then run 1,000 experiments with a true lift and measure power at your planned sample size. *Done when:* the README has a table with all three rates and they match theory (about 5%, well above 5%, and about 80%).
@checks
- p-values match SciPy to 4 decimal places on the same data.
- Sample ratio mismatch warning fires on the broken file only.
- Simulated false-positive rate with one look is close to 5%, and simulated power is close to the planned 80%.
- The report is a readable Markdown file with numbers, intervals, warnings and a plain-English conclusion.
@stretch
- Add CUPED variance reduction: use a pre-experiment metric per user to shrink the variance and show the smaller sample size needed.
- Implement a sequential test that is safe to peek at (for example an alpha-spending boundary) and show with simulation that it keeps the false-positive rate near 5%.
- Handle more than two arms with a correction for multiple comparisons (Holm-Bonferroni) and show its effect on false positives.
- Add segment breakdowns (new versus returning users) with a clear warning about fishing for significance.
@skills
- A/B testing and experiment design for product analytics
- Hypothesis testing (z-test, chi-square, Welch's t-test), confidence intervals and power analysis
- Bayesian A/B testing with beta-binomial models
- Simulation to validate statistical methods
- Writing reliable command-line data tools in Rust with statrs
@interview
- How do you decide how long an A/B test should run?
- Why is stopping a test as soon as p < 0.05 a problem, and what can you do instead?
- What is a sample ratio mismatch and what usually causes it?
- How would you test a revenue metric that is mostly zeros with a long tail?
- Explain "P(B beats A) = 97%" and "p = 0.058" to a product manager. Can both be true for the same data?
@cv
Built `abtest`, a Rust A/B test analysis CLI (statrs) with frequentist and Bayesian tests, power planning and sample-ratio-mismatch checks; validated with [N] simulated experiments (false-positive rate [X]%, power [Y]%).
@readme
An example report rendered in the README, the commands for all three subcommands, the simulation results table proving the traps, a short glossary (p-value, power, MDE, SRM, posterior), and notes on when each test is appropriate.
