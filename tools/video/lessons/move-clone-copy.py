# Original video lesson: "Move, clone and copy" (module 4, lesson 2). Script, code and drawings are our own.
# Each scene: dur (seconds), say (caption, also the transcript), draw(d, t, k) where t runs 0..1 over the scene.

def title(d, t, k):
    C, f, e = k["C"], k["font"], k["ease"]
    a = e(t * 2)
    d.text((k["W"] / 2, 250 - 20 * (1 - a)), "Move, clone and copy", font=f(k["BOLD"], 64), fill=C["ink"], anchor="mm")
    d.text((k["W"] / 2, 330), "Who owns a String, and what happens when you assign it", font=f(k["SANS"], 30), fill=C["muted"], anchor="mm")
    d.text((k["W"] / 2, 400), "Module 4 · Ownership", font=f(k["BOLD"], 24), fill=C["accent"], anchor="mm")

def panel(d, k, lines, shown=None):
    """Code card on the left; shown = number of characters typed so far (typing effect)."""
    C = k["C"]; k["box"](d, (60, 90, 640, 470), C["card"], (60, 58, 80))
    d.text((84, 104), "main.rs", font=k["font"](k["MONO"], 18), fill=C["muted"])
    left = shown
    for i, ln in enumerate(lines):
        if left is not None and left <= 0: break
        k["code_line"](d, 84, 150 + 46 * i, ln, 26, None if left is None else max(0, left))
        if left is not None: left -= len(ln) + 1

def memory(d, k, vars_, heaps, arrows, faded=()):
    """Stack frames on the right, heap blocks below; arrows from a stack slot to a heap block."""
    C, f = k["C"], k["font"]
    d.text((700, 96), "STACK", font=f(k["BOLD"], 18), fill=C["stack"])
    d.text((700, 300), "HEAP", font=f(k["BOLD"], 18), fill=C["heap"])
    slots = {}
    for i, (name, val) in enumerate(vars_):
        x0, y0 = 700 + 180 * i, 124
        dead = name in faded
        k["box"](d, (x0, y0, x0 + 160, y0 + 120), (24, 30, 44) if not dead else (34, 30, 34), C["bad"] if dead else C["stack"])
        d.text((x0 + 14, y0 + 10), name, font=f(k["BOLD"], 26), fill=C["muted"] if dead else C["ink"])
        d.text((x0 + 14, y0 + 52), val, font=f(k["MONO"], 18), fill=C["muted"])
        if dead: d.line([(x0 + 10, y0 + 110), (x0 + 150, y0 + 10)], fill=C["bad"], width=4); d.text((x0 + 80, y0 + 140), "moved", font=f(k["BOLD"], 20), fill=C["bad"], anchor="ma")
        slots[name] = (x0 + 80, y0 + 120)
    blocks = {}
    for i, (hid, text) in enumerate(heaps):
        x0, y0 = 700 + 230 * i, 330
        k["box"](d, (x0, y0, x0 + 200, y0 + 80), (44, 36, 20), C["heap"])
        d.text((x0 + 100, y0 + 40), text, font=f(k["MONO"], 28), fill=C["heap"], anchor="mm")
        blocks[hid] = (x0 + 100, y0)
    for s, h, col in arrows:
        if s in slots and h in blocks:
            k["arrow"](d, slots[s], blocks[h], C[col])

S1 = ['let a = String::from("hi");']
S2 = S1 + ['let b = a;']
S3 = S2 + ['println!("{a}");   // error']

def scene_owner(d, t, k):
    panel(d, k, S1, int(len(S1[0]) * k["ease"](t * 1.6)))
    if t > .55: memory(d, k, [("a", "ptr len=2")], [("h", '"hi"')], [("a", "h", "stack")])

def scene_move(d, t, k):
    n = len("\n".join(S2)); typed = len(S1[0]) + 1 + int(len(S2[1]) * k["ease"](t * 2))
    panel(d, k, S2, typed)
    if t < .45: memory(d, k, [("a", "ptr len=2")], [("h", '"hi"')], [("a", "h", "stack")])
    else: memory(d, k, [("a", "ptr len=2"), ("b", "ptr len=2")], [("h", '"hi"')], [("b", "h", "teal")], faded=("a",))

def scene_error(d, t, k):
    C, f = k["C"], k["font"]
    panel(d, k, S3)
    memory(d, k, [("a", "ptr len=2"), ("b", "ptr len=2")], [("h", '"hi"')], [("b", "h", "teal")], faded=("a",))
    if t > .2:
        k["box"](d, (60, 486, 1220, 560), (60, 20, 24), C["bad"])
        d.text((80, 498), "error[E0382]: borrow of moved value: `a`", font=f(k["MONO"], 24), fill=C["bad"])
        d.text((80, 528), "value moved here: let b = a;", font=f(k["MONO"], 20), fill=C["muted"])

C1 = ['let a = String::from("hi");', 'let b = a.clone();', 'println!("{a} {b}");']
def scene_clone(d, t, k):
    panel(d, k, C1, int(sum(len(x) + 1 for x in C1) * k["ease"](t * 1.8)))
    if t > .5: memory(d, k, [("a", "ptr len=2"), ("b", "ptr len=2")], [("h", '"hi"'), ("h2", '"hi"')], [("a", "h", "stack"), ("b", "h2", "teal")])

B1 = ['let a = String::from("hi");', 'let b = &a;', 'println!("{a} {b}");']
def scene_borrow(d, t, k):
    C = k["C"]
    panel(d, k, B1, int(sum(len(x) + 1 for x in B1) * k["ease"](t * 1.8)))
    if t > .5:
        memory(d, k, [("a", "ptr len=2"), ("b", "&a")], [("h", '"hi"')], [("a", "h", "stack")])
        k["arrow"](d, (880 + 0, 184), (860, 184), C["violet"])
        d.text((880, 260), "b points at a", font=k["font"](k["SANS"], 20), fill=C["violet"])

K1 = ['let x = 5;', 'let y = x;', 'println!("{x} {y}");   // fine']
def scene_copy(d, t, k):
    panel(d, k, K1, int(sum(len(x) + 1 for x in K1) * k["ease"](t * 1.8)))
    if t > .5: memory(d, k, [("x", "5"), ("y", "5")], [], [])

def scene_rules(d, t, k):
    C, f, e = k["C"], k["font"], k["ease"]
    d.text((k["W"] / 2, 110), "Three rules to remember", font=f(k["BOLD"], 48), fill=C["ink"], anchor="mm")
    rules = [("Assigning a String moves it.", "The old name can no longer be used.", C["bad"]),
             (".clone() makes a second copy.", "Two owners, two heap blocks. It costs time and memory.", C["teal"]),
             ("&a borrows without moving.", "Small Copy types like i32 and bool are copied for free.", C["violet"])]
    for i, (a, b, col) in enumerate(rules):
        if t * 3 < i * .7: continue
        y = 190 + 130 * i
        k["box"](d, (140, y, 1140, y + 104), C["card"], col)
        d.text((176, y + 18), a, font=f(k["BOLD"], 32), fill=col)
        d.text((176, y + 62), b, font=f(k["SANS"], 24), fill=C["muted"])

SCENES = [
    dict(dur=4, draw=title, say=""),
    dict(dur=9, draw=scene_owner, say="A String keeps its text on the heap. The variable a, on the stack, owns it: a pointer, a length and a capacity."),
    dict(dur=10, draw=scene_move, say="let b = a does not copy the text. Ownership moves to b, and a is no longer valid. Only one owner frees the memory."),
    dict(dur=9, draw=scene_error, say="Use a after the move and the compiler stops you with error E0382: borrow of moved value. This is a bug caught before the program runs."),
    dict(dur=9, draw=scene_clone, say="Fix one: clone. Now there are two Strings with two heap blocks, so both a and b are valid. Cloning costs time and memory, so use it on purpose."),
    dict(dur=9, draw=scene_borrow, say="Fix two, often the best: borrow. b is a reference to a. Nothing moves, nothing is copied, and a stays the owner."),
    dict(dur=8, draw=scene_copy, say="Small values like integers, floats and bools live entirely on the stack. They are Copy, so assigning them simply copies the value."),
    dict(dur=10, draw=scene_rules, say="So: assignment moves a String, clone makes a deliberate copy, and a reference borrows. Next, try the exercises below."),
]
