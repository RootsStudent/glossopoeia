# Variables and functions

Two ways to avoid writing the same thing twice. They are different on purpose:

- A **variable** names a **value**: a sound, a sequence, a feature matrix, a list. Wherever its name appears, the value is used.
- A **function** names an **operation**: one or more rules, optionally with parameters, that run wherever the function is called.

## Variables

```
let VOICELESS = [-voice]
let LABIAL = [+labial]
let V = [+syllabic]
let CLUSTER = s t
let FRONT-HIGH = {i y}
```

Then use the name in any rule:

```
VOICELESS > [+voice] / V_V
CLUSTER > ʃ                         asta > aʃa
k > t͡ʃ / _FRONT-HIGH
```

- Names start with a **capital letter** and contain letters, digits, hyphens and underscores. The capital keeps them apart from IPA, which never uses capital Latin letters.
- A variable can be defined anywhere in the document, before or after it is used.
- A variable can refer to others (`let STOPS = [-continuant, -sonorant]`, `let VSTOPS = STOPS[+voice]`), but not to itself.
- Defining a name twice is a warning; the later definition counts. Defining a built-in class name (such as `V`) replaces it in your rules.
- A variable holding a matrix works as a change too: with `let VOICED = [+voice]`, the rule `[-voice] > VOICED / V_V` voices.

The **Outline** tab lists your variables and classes with their values; click one to jump to its definition, or **+** to insert its name.

## Functions

A function is a named rule template. Its rules are indented below the `func` line:

```
func intervocalic-voicing():
    [-voice] > [+voice] / V_V
```

A **call** runs the function’s rules at that point in the document, in order with the rules around it:

```
p > f / #_
intervocalic-voicing()
f > h / #_
```

Defining a function does nothing by itself; a function that is never called is noted in **Problems**, and you can still run it on its own from the Outline (▶).

### Parameters

Parameters, written with `%`, are placeholders filled in by each call:

```
func voicing-between(%x, %y):
    [-voice] > [+voice] / %x_%y

voicing-between(p, s)
```

applies voicing to a voiceless sound between p and s: *ptsa* becomes *pdsa*.

Arguments can be anything an element of a rule can be:

| Argument | Example call |
|---|---|
| an IPA sound or sequence | `voicing-between(p, s)`, `cluster(s t)` |
| a class or variable | `voicing-between(V, V)` |
| a feature matrix | `voicing-between([+nasal], V)` |
| a class restricted by features | `lengthen(V[-high])` |
| a list: the function runs once per item (see below) | `lenite({p, t, k})` |

A parameter can be used anywhere in the body: as the target, the change, or in an environment, and with features after it:

```
func shift(%from, %to):
    %from > %to

func lengthen(%vowels):
    %vowels > [+long] / _#

func lenite(%sounds):
    %sounds[-voice] > [+voice] / V_V

shift({p t k}, {f θ x})
lengthen(V[-high])
lenite(STOP)
```

`%sounds[-voice]` means “the argument, restricted to voiceless sounds”. Separate arguments with commas; a comma inside `{ }` or `[ ]` belongs to the argument.

### Calling with a list

An argument written as a list runs the function **once for each item**, in order:

```
func lenite(%x):
    %x > [+continuant] / V_V

lenite({p, t, k})
```

is the same as writing

```
lenite(p)
lenite(t)
lenite(k)
```

so *apataka* becomes *aɸaθaxa*. Because the calls run one after another, each sees the result of the one before: with `func shift(%a, %b):` containing `%a > %b`, the call `shift({a, e}, {e, i})` first turns a into e, then every e (old and new) into i.

When several arguments are lists, they are taken **item by item together**, and must have the same number of items: `shift({p t k}, {f θ x})` runs `shift(p, f)`, `shift(t, θ)`, `shift(k, x)`. An argument that isn’t a list is the same in every run: `shift({p, t}, b)` runs `shift(p, b)` and `shift(t, b)`.

To pass a whole list as one value instead (for example, a set of contexts), put it in a variable: with `let HIGH = {i u}`, the call `voicing-between(HIGH, V)` runs once, and `%x` stands for “i or u”.

In traces, each run is labelled with its item: `lenite(p) › %x > [+continuant] / V_V`.

### Scoping

Parameters exist only inside their own function:

- `%x` is replaced only where it appears as a whole parameter name. A sound, a class or another word that happens to contain the same letters is never touched.
- Using `%x` outside a function, or a parameter the function doesn’t have, is an error with a suggestion.
- Each call has its own arguments; nothing carries over between calls.

### Functions calling functions

A function can call others, passing its own parameters on:

```
func voice(%c):
    %c[-voice] > [+voice] / V_V

func spirantize(%c):
    %c[+voice] > [+continuant] / V_V

func lenite(%c):
    voice(%c)
    spirantize(%c)

lenite(STOP)
```

*apa* becomes *aβa*: lenite runs voice, then spirantize, on the plosives. Functions can be defined in any order. A function may not call itself, directly or through others; the error shows the chain (`f → g → f`).

### Errors in functions

The editor checks a function’s rules as written, and again for each call with its arguments, because an argument can make a rule invalid (a class defined by features used where a list is needed, for example). An error found through a call is shown at the rule inside the function and repeated at the call, naming the function and line. Calling with the wrong number of arguments is reported at the call:

```
voicing-between(p)       voicing-between takes 2 arguments (%x, %y), but 1 is given
```

### Naming and documentation

Function names use lowercase letters, digits and hyphens: `intervocalic-voicing`, `rule-12`. A comment on the line just above `func` becomes the function’s description in the Outline.

### Running a function

In the **Run** menu, or with ▶ in the Outline:

- a function **without parameters** runs its rules alone, even if it is never called;
- a function **with parameters** runs the rules of all its calls in the document, and nothing else.

In traces and derived etymologies, a rule that came from a function is labelled with the function: `lenite › voice › %c[-voice] > [+voice] / V_V`.

## More patterns

The [cookbook](sc-cookbook#functions-and-variables) has working recipes for each way of using functions: one rule on a list of sounds, two lists paired item by item, a place or a change passed as an argument, an argument narrowed with features, processes built from smaller functions, named stages without parameters, and a library of processes called in order.

## Choosing between them

| Use | For |
|---|---|
| `class` | a set of sounds to match: “the sounds that…” |
| `let` | a value to reuse, including sequences and feature changes |
| `func` | rules to reuse, especially the same process applied to different sounds or contexts |
| a section | a period of the language’s history, to run alone and keep as a stage |
