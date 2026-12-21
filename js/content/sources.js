// Videos are embedded with YouTube's own player and always credit and link the creator.
// Nothing is downloaded or re-hosted. Clips use the player's start/end parameters.

const FCC_ID = 'BpPEoZW5IiY';
const FCC_CREATOR = 'Arfan Zubi for freeCodeCamp.org';
// Chapter list as published in the video description of "Learn Rust Programming - Complete Course".
export const FCC_CHAPTERS = [
  ['Introduction & Learning Resources', '0:00:00'],
  ['Variables', '0:06:19'],
  ['Numbers & Binary System', '0:27:07'],
  ['Chars, Bools & Unit Types', '1:09:51'],
  ['Statements & Expressions', '1:17:55'],
  ['Functions', '1:24:50'],
  ['Ownership', '1:32:53'],
  ['Borrowing', '2:24:06'],
  ['String vs. &str', '2:47:45'],
  ['Slices', '3:17:59'],
  ['Tuples', '3:31:35'],
  ['Structs', '3:40:04'],
  ['Enums', '4:02:52'],
  ['The "Option" Enum', '4:13:46'],
  ['Flow Control', '4:21:32'],
  ['Pattern Match', '4:44:43'],
  ['Methods & Associated Functions', '5:16:42'],
  ['Generics', '5:31:50'],
  ['Traits', '6:06:32'],
  ['Trait Objects', '6:47:15'],
  ['Associated Types', '7:09:51'],
  ['String', '7:39:31'],
  ['Vectors', '7:59:52'],
  ['HashMaps', '8:29:00'],
  ['Type Coercion', '8:52:45'],
  ['From & Into', '9:04:54'],
  ['panic!', '9:36:03'],
  ['Result', '9:44:56'],
  ['Cargo, Crates & Modules', '10:28:23'],
  ['Debug & Display', '11:08:28'],
  ['Lifetimes', '11:30:13'],
  ['Lifetime Elision', '12:14:46'],
  ['Closures', '12:38:53'],
  ['Iterators', '13:30:08'],
];

/** A clip of one chapter of the freeCodeCamp course, start to the next chapter's start. */
export function fcc(chapter, opts = {}) {
  const i = FCC_CHAPTERS.findIndex(([t]) => t === chapter);
  if (i < 0) throw new Error(`Unknown freeCodeCamp chapter: ${chapter}`);
  const start = FCC_CHAPTERS[i][1];
  const end = FCC_CHAPTERS[i + 1]?.[1] || opts.end || '14:05:00';
  return {
    yt: FCC_ID, start, end, core: opts.core ?? true,
    title: `“${chapter}” chapter`, creator: FCC_CREATOR,
    series: 'Learn Rust Programming – Complete Course',
    why: opts.why || 'A clear, code-along walkthrough of exactly this topic.',
  };
}

const V = (yt, title, creator, why, extra = {}) => ({ yt, title, creator, why, core: false, ...extra });

export const VIDEOS = {
  impatient: V('br3GIIQeefY', 'Rust for the impatient', 'No Boilerplate (Tris Oaten)', 'A fast, fun tour of the whole language. Watch for the big picture, not to memorise.'),
  lgrStart: V('OX9HJsJUDxA', 'ULTIMATE Rust Lang Tutorial! – Getting Started', "Let's Get Rusty (Bogdan)", 'Follows chapter 1 of the official Rust Book: install, Hello world, Cargo.'),
  lgrGuess: V('H0xBSbnQYds', 'Programming a Guessing Game in Rust!', "Let's Get Rusty", 'Book chapter 2: a first small real program.'),
  lgrConcepts: V('2V0JaMVjzws', 'Common Programming Concepts in Rust', "Let's Get Rusty", 'Book chapter 3: variables, types, functions, control flow.'),
  lgrOwnership: V('WiL6TCfzxXY', 'Understanding Ownership in Rust', "Let's Get Rusty", 'Book chapter 4, with diagrams of the stack and heap.'),
  lgrStructs: V('n3bPhdiJm9I', 'Structs in Rust', "Let's Get Rusty", 'Book chapter 5.'),
  lgrLifetimes: V('juIINGuZyBc', 'Rust Lifetimes Finally Explained!', "Let's Get Rusty", 'Book chapter 10.3, step by step.'),
  lgrBox: V('m76sRj2VgGo', 'The Box Smart Pointer in Rust', "Let's Get Rusty", 'Book chapter 15.1.'),
  crustLifetimes: V('rAl-9HwD858', 'Crust of Rust: Lifetime Annotations', 'Jon Gjengset', 'Advanced: a long live-coding stream. Watch after the basics click.', { sections: [['Lifetimes in StrSplit, from the first error to \'static', '0:10:58', '0:41:27'], ['Multiple lifetimes', '0:57:49', '1:15:24']] }),
  crustIterators: V('yozQ9C69pNs', 'Crust of Rust: Iterators', 'Jon Gjengset', 'Advanced: builds iterator adapters from scratch.', { sections: [['The Iterator and IntoIterator traits', '0:01:45', '0:13:37'], ['Building flatten yourself', '0:14:42', '0:44:15'], ['Extension traits: adding .our_flatten() to every iterator', '1:17:00', '1:21:19']] }),
  crustSmart: V('8O0Nt9qY_vo', 'Crust of Rust: Smart Pointers and Interior Mutability', 'Jon Gjengset', 'Advanced: implements Cell, RefCell and Rc yourself.', { sections: [['What interior mutability means', '0:03:50', '0:07:47'], ['RefCell: borrow rules checked at run time', '0:41:21', '1:06:27'], ['Rc: a reference-counted pointer', '1:06:27', '1:23:49']] }),
  crustChannels: V('b4mS5UPHh20', 'Crust of Rust: Channels', 'Jon Gjengset', 'Advanced: builds a channel with Mutex and Condvar.', { sections: [['Building send and recv with Mutex and Condvar', '0:08:20', '0:34:36'], ['When the last sender is dropped', '0:40:28', '0:46:27'], ['Kinds of channel', '1:13:23', '1:22:32']] }),
  tokio: V('o2ob8zkeq2s', 'Decrusting the tokio crate', 'Jon Gjengset', 'How the most used async runtime works.', { sections: [['What the tokio runtime does', '0:05:19', '0:29:08'], ['tokio Mutex or std Mutex?', '0:51:04', '0:56:53'], ['Common mistakes: spawn, concurrency vs parallelism, fan-in', '3:03:35', '3:12:08']] }),
  axumDecrust: V('Wnb_n5YktO8', 'Decrusting the axum crate', 'Jon Gjengset', 'How the axum web framework is put together.'),
  axumCourse: V('XZtlD_m59sM', 'Rust Axum Full Course – Web Development', 'Jeremy Chone', 'A full web-API build with routing, middleware and auth.'),
  errorsTalk: V('jpVzSse7oJ4', 'Error Handling in Rust – A Pragmatic Approach', 'Luca Palmieri (Rust Linz)', 'By the author of Zero To Production in Rust: thiserror vs anyhow in real services.'),
  pyo3: V('FWkCPYl_58M', 'PyO3 101 – Writing Python modules in Rust', 'Cheuk Ting Ho (PyCon DE & PyData Berlin 2024)', 'Hands-on PyO3 + maturin tutorial aimed at Python developers.'),
  polars: V('iwGIuGk5nCE', 'Polars, the Fastest DataFrame Library You Never Heard of', 'Ritchie Vink (creator of Polars)', 'Why Polars is fast: Arrow, lazy queries, Rust under the hood.'),
};

export const READING = {
  book: { title: 'The Rust Programming Language (the Book)', url: 'https://doc.rust-lang.org/book/', who: 'Rust Project, free' },
  brownBook: { title: 'Interactive Rust Book with quizzes (Brown University)', url: 'https://rust-book.cs.brown.edu/', who: 'Crichton, Gray & Krishnamurthi' },
  rbe: { title: 'Rust by Example', url: 'https://doc.rust-lang.org/rust-by-example/', who: 'Rust Project, free' },
  rustlings: { title: 'Rustlings exercises', url: 'https://github.com/rust-lang/rustlings', who: 'Rust Project, MIT licence' },
  exercism: { title: 'Exercism Rust track', url: 'https://exercism.org/tracks/rust', who: 'free, with mentors' },
  comprehensive: { title: 'Comprehensive Rust', url: 'https://google.github.io/comprehensive-rust/', who: 'Google, Apache-2.0' },
  hundred: { title: '100 Exercises to Learn Rust', url: 'https://rust-exercises.com/', who: 'Mainmatter, free' },
  std: { title: 'Standard library docs', url: 'https://doc.rust-lang.org/std/', who: 'Rust Project' },
  pyo3: { title: 'PyO3 user guide', url: 'https://pyo3.rs/', who: 'PyO3 project' },
  maturin: { title: 'maturin tutorial', url: 'https://www.maturin.rs/tutorial', who: 'PyO3 project' },
  polars: { title: 'Polars user guide', url: 'https://docs.pola.rs/', who: 'Polars' },
  tokio: { title: 'Tokio tutorial', url: 'https://tokio.rs/tokio/tutorial', who: 'Tokio project' },
  zero2prod: { title: 'Zero To Production in Rust (book, paid; free sample chapters)', url: 'https://www.zero2prod.com/', who: 'Luca Palmieri' },
  cli: { title: 'Command Line Applications in Rust', url: 'https://rust-cli.github.io/book/', who: 'Rust CLI working group, free' },
};

export const RESEARCH = [
  { id: 'dunlosky', cite: 'Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students’ learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4–58.', doi: 'https://doi.org/10.1177/1529100612453266',
    finding: 'Of ten common study techniques, practice testing and distributed (spaced) practice had the strongest evidence; rereading and highlighting had low utility.', used: 'Every lesson ends with retrieval quizzes and the Review deck is spaced.' },
  { id: 'roediger', cite: 'Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249–255.', doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    finding: 'Students who were tested on a passage remembered far more a week later than students who restudied it, even though restudying felt more effective.', used: 'Quizzes come before you can mark a lesson done; flashcards ask you to recall, not reread.' },
  { id: 'cepeda', cite: 'Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3), 354–380.', doi: 'https://doi.org/10.1037/0033-2909.132.3.354',
    finding: 'Spreading practice over time beats massing it, and the best gap grows with how long you need to remember.', used: 'Review cards come back after 1, 3, 7, 16, 35 and 80 days; your planner keeps short daily sessions instead of weekend cramming.' },
  { id: 'rohrer', cite: 'Rohrer, D., & Taylor, K. (2007). The shuffling of mathematics problems improves learning. Instructional Science, 35, 481–498.', doi: 'https://doi.org/10.1007/s11251-007-9015-8',
    finding: 'Mixing problem types (interleaving) felt harder but roughly doubled test performance compared with blocked practice.', used: 'Review sessions shuffle cards from all modules you have done.' },
  { id: 'kornell', cite: 'Kornell, N., Hays, M. J., & Bjork, R. A. (2009). Unsuccessful retrieval attempts enhance subsequent learning. Journal of Experimental Psychology: Learning, Memory, and Cognition, 35(4), 989–998.', doi: 'https://doi.org/10.1037/a0015729',
    finding: 'Trying to answer before you know (and getting it wrong) improves learning of the answer you are then shown.', used: '“Predict first” questions open lessons; you guess what code prints before you run it.' },
  { id: 'bjork', cite: 'Bjork, E. L., & Bjork, R. A. (2011). Making things hard on yourself, but in a good way: Creating desirable difficulties to enhance learning. In Psychology and the Real World (pp. 56–64). Worth.', doi: '',
    finding: 'Spacing, interleaving, testing and generation slow down practice but improve long-term retention and transfer.', used: 'Exercises make you write code from a blank or broken start, with hints released one at a time.' },
  { id: 'sweller', cite: 'Sweller, J., & Cooper, G. A. (1985). The use of worked examples as a substitute for problem solving in learning algebra. Cognition and Instruction, 2(1), 59–89.', doi: 'https://doi.org/10.1207/s1532690xci0201_3',
    finding: 'For beginners, studying worked examples beats solving problems unaided, because it reduces cognitive load.', used: 'Each lesson shows a full worked example before the exercise; projects fade the guidance step by step.' },
  { id: 'hattie', cite: 'Hattie, J., & Timperley, H. (2007). The power of feedback. Review of Educational Research, 77(1), 81–112.', doi: 'https://doi.org/10.3102/003465430298487',
    finding: 'Feedback is among the strongest influences on learning when it is specific about the task and how to close the gap.', used: 'The checker names which check failed, shows expected vs actual values, and translates compiler error codes into plain words.' },
  { id: 'mayer', cite: 'Mayer, R. E. (2009). Multimedia Learning (2nd ed.). Cambridge University Press.', doi: 'https://doi.org/10.1017/CBO9780511811678',
    finding: 'People learn better from words plus pictures than from words alone, and from short learner-paced segments.', used: 'Memory diagrams you can step through; videos are cut to the one chapter you need.' },
  { id: 'guo', cite: 'Guo, P. J., Kim, J., & Rubin, R. (2014). How video production affects student engagement: An empirical study of MOOC videos. Proc. ACM Learning@Scale, 41–50.', doi: 'https://doi.org/10.1145/2556325.2566239',
    finding: 'Across 6.9 million viewing sessions, median watching time topped out at about 6 minutes, however long the video was; shorter videos held attention better.', used: 'Your planner cuts long chapters into day-sized clips with exact start and end times.' },
  { id: 'crichton', cite: 'Crichton, W., Gray, G., & Krishnamurthi, S. (2023). A grounded conceptual model for ownership types in Rust. Proc. ACM on Programming Languages, 7(OOPSLA2).', doi: 'https://doi.org/10.1145/3622841',
    finding: 'Learners struggle with ownership because they lack a model of what the compiler tracks; teaching it with diagrams of permissions and memory improved understanding.', used: 'The ownership and borrowing lessons use step-through stack and heap diagrams.' },
  { id: 'gollwitzer', cite: 'Gollwitzer, P. M., & Sheeran, P. (2006). Implementation intentions and goal achievement: A meta-analysis of effects and processes. Advances in Experimental Social Psychology, 38, 69–119.', doi: 'https://doi.org/10.1016/S0065-2601(06)38002-1',
    finding: 'Planning exactly when and where you will act (“if it is 8am Monday, I will…”) had a medium-to-large effect on reaching goals.', used: 'The weekly planner pins each session to a day and a time budget.' },
];

// Snapshot of job-market evidence gathered on 21 December 2026. Figures move; re-check before relying on them.
export const JOBS = {
  asOf: '21 December 2026',
  uk: {
    source: { title: 'IT Jobs Watch: Rust, UK (6 months to 20 Dec 2026)', url: 'https://www.itjobswatch.co.uk/jobs/uk/rust.do' },
    ads: 401, adsYearBefore: 126, median: '£75,000', p10: '£59,500', p90: '£120,000',
    coSkills: [['Software engineering', 79.6], ['Python', 47.9], ['C++', 46.6], ['AI', 29.4], ['Java', 27.2], ['TypeScript', 26.2], ['Go', 24.4], ['Security clearance', 23.2], ['Linux', 22.2], ['Test automation', 21.9]],
  },
  india: {
    source: { title: 'Indeed India search “rust developer” (snapshot)', url: 'https://in.indeed.com/q-rust-developer,rust-developer-jobs.html' },
    notes: 'One search page showed about 16 listings from 15 companies (Bengaluru, Gurugram, Chennai, Pune, remote). Common asks: Actix or Rocket APIs, C/C++, Go, Python, Linux, Docker, Kubernetes, CI/CD, microservices, low-latency systems; several blockchain roles (Solana, Ethereum).',
    example: { title: 'Fortanix, Software Engineer III – Rust (Bengaluru, hybrid)', url: 'https://apply.workable.com/fortanix/jobs/view/17B5F6A254.md', asks: 'About 4 years as a software engineer; backend and distributed systems; AWS/Azure/GCP; databases; CI/CD; Docker and Kubernetes; observability.' },
  },
  data: [
    { title: 'Polars – Platform Engineer (Rust), Amsterdam', url: 'https://hiring.pola.rs/o/platform-engineer-rust/c/new', asks: 'Low-level language (Rust preferred), systems fundamentals, 3+ years backend/platform, auth, telemetry, databases.' },
    { title: 'Pydantic – Rust roles (remote, UTC-8 to UTC+1)', url: 'https://pydantic.dev/jobs/rust', asks: 'Deep Rust, Apache Arrow and DataFusion, observability (OpenTelemetry), performance.' },
  ],
  survey: { title: 'Stack Overflow Developer Survey 2025', url: 'https://survey.stackoverflow.co/2025/technology/', text: 'Rust is the most admired language (72.4%) and is used by 14.8% of respondents.' },
  view: { title: 'SeattleDataGuy: Behind the Rust hype – what every data engineer needs to know', url: 'https://seattledataguy.substack.com/p/behind-the-rust-hype-what-every-data', text: 'Few data-engineering roles ask for Rust; it mostly powers tools (Polars, DataFusion, Ruff, delta-rs) that Python users call.' },
};

export const PRIOR_ART = [
  { name: 'Rustlings', url: 'https://github.com/rust-lang/rustlings', licence: 'MIT', took: 'Small, failing-by-default exercises with hints and a progress counter.' },
  { name: 'Comprehensive Rust (Google)', url: 'https://github.com/google/comprehensive-rust', licence: 'Apache-2.0', took: 'Time budgets per segment and a day-by-day course structure.' },
  { name: '100 Exercises to Learn Rust (Mainmatter)', url: 'https://github.com/mainmatter/100-exercises-to-learn-rust', licence: 'see repo', took: 'Read a short section, then immediately solve a test-checked exercise.' },
  { name: 'Interactive Rust Book (Brown University)', url: 'https://github.com/cognitive-engineering-lab/rust-book', licence: 'MIT/Apache-2.0', took: 'In-chapter quizzes and memory diagrams for ownership.' },
  { name: 'Exercism Rust track', url: 'https://github.com/exercism/rust', licence: 'MIT', took: 'Test-based grading with readable failure messages.' },
];
