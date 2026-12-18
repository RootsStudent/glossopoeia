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

## Patterns: ways to use functions

### Name a group of sounds

`class` and `let` give a name to sounds or features. Names start with a capital letter:

```
class SIBILANT = {s z ʃ ʒ}
let FRONT = [+syllabic, +front]
SIBILANT > ʃ / _FRONT
```

| Input | Output |
|---|---|
| si | ʃi |
| za | za |

### Write a rule once and use it several times

A function’s rules are indented under `func`; `%x` is filled in by each call:

```
func voice-between(%x):
    %x > [+voice] / V_V

voice-between(p)
voice-between(s)
```

| Input | Output |
|---|---|
| apasa | abaza |
| ata | ata |

### Run one rule on a list of sounds

A list as an argument runs the function once for each item, in order:

```
func lenite(%x):
    %x > [+continuant] / V_V

lenite({b, d, g})
```

| Input | Output |
|---|---|
| abadaga | aβaðaɣa |

### Pair two lists item by item

Several list arguments are taken together: the first items, then the second items, and so on:

```
func shift(%from, %to):
    %from > %to / _#

shift({a, e, o}, {ə, i, u})
```

| Input | Output |
|---|---|
| kata | katə |
| kote | koti |
| pato | patu |

### Pass a place as an argument

Arguments can go in the environment too:

```
func lose-before(%c):
    V > 0 / C_%c

lose-before(r)
```

| Input | Output |
|---|---|
| kapera | kapra |

### Restrict an argument with features

`%x[-voice]` is the argument, limited to its voiceless sounds:

```
func voice-in(%x):
    %x[-voice] > [+voice] / V_V

voice-in(STOP)
```

| Input | Output |
|---|---|
| apaba | ababa |

### Pass a change as an argument

```
func between-vowels(%target, %change):
    %target > %change / V_V

between-vowels(s, h)
between-vowels([+plosive, -voice], [+voice])
```

| Input | Output |
|---|---|
| asata | ahada |

### Build a process from smaller ones

Functions can call other functions, passing their parameters on:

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

| Input | Output |
|---|---|
| apa | aβa |

### Name a stage without parameters

A function with no parameters is a named block of rules. Call it where it belongs in the history:

```
func lose-finals():
    V > 0 / _#
    C > 0 / _C#

p > f / #_
lose-finals()
```

| Input | Output |
|---|---|
| pasta | fat |

You can also run any function on its own from the **Outline** (▶), to test it without the rest of the rules.

### Keep a library of processes

Define your processes once at the top, then write the history as a list of calls. Functions can be defined anywhere, before or after their calls:

```
func voice(%x):
    %x[-voice] > [+voice] / V_V

func drop-final(%x):
    %x > 0 / _#

== Old period ==
voice(STOP)
drop-final(V)

== Middle period ==
voice(F)
drop-final(C)
```

| Input | Output |
|---|---|
| apasate | abaza |

### Variable, class or function?

| Use | When | Example |
|---|---|---|
| `class` or `let` | the same set of sounds or features appears in several rules | `class FRONT = {i e y}` |
| `func` with parameters | the same kind of rule applies to different sounds or places | `lenite({b, d, g})` |
| `func` without parameters | a group of rules belongs together and you want to name it or run it alone | `lose-finals()` |
| a section `== Name ==` | a period of the history whose result you want to see | `== Old Keshi ==` |

## Choosing between them

| Use | For |
|---|---|
| `class` | a set of sounds to match: “the sounds that…” |
| `let` | a value to reuse, including sequences and feature changes |
| `func` | rules to reuse, especially the same process applied to different sounds or contexts |
| a section | a period of the language’s history, to run alone and keep as a stage |
