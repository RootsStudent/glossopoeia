# 18. Rule ordering and interaction

Sound changes interact. One change can create the conditions for another, or destroy them, and the outcome depends on which applies first. The order of changes is therefore part of a language’s history, and the same set of changes in different orders yields different languages. This chapter defines the four classic ordering relations, explains opacity, and gives a method for deciding the order of interacting changes.

## Sequential application

Rules apply in the order in which they are written. Each rule operates on the output of the rule before it, and has no access to earlier forms. A single rule, by contrast, identifies all the places where it applies before making any change, so its own changes do not trigger it again (unless it is marked `@ltr`, `@rtl` or `@repeat`).

The following two changes illustrate the consequences of order. Rhotacism is the change of intervocalic *s* to *r*, which in Latin proceeded through an intermediate *z*.

```
s > z / V_V
z > r / V_V
```

| Input | Output | |
|---|---|---|
| *asa* | *ara* | s becomes z, which then becomes r |
| *aza* | *ara* | original z becomes r |

```
z > r / V_V
s > z / V_V
```

| Input | Output | |
|---|---|---|
| *asa* | *aza* | z > r has already applied when s becomes z |
| *aza* | *ara* | original z becomes r |

In the first order, original *s* and *z* **merge** as *r*. In the second, they remain distinct, each having moved one step: a **chain shift** ([chapter 22](cb-chains)). The rules are identical; only their order differs.

## The four ordering relations

For two rules A and B, where A applies first:

| Relation | A’s effect on B | Consequence |
|---|---|---|
| **feeding** | A creates contexts in which B applies | B applies more widely |
| **bleeding** | A destroys contexts in which B would apply | B applies less widely |
| **counterfeeding** | B would create contexts for A, but applies after it | A fails to apply where its context is now present |
| **counterbleeding** | B would destroy A’s context, but applies after it | A applies, although its context is no longer visible |

Feeding and bleeding describe what the earlier rule does to the later one. Counterfeeding and counterbleeding describe what the later rule would have done to the earlier one, had it applied first.

### Feeding

Raising of final *e* creates new instances of *i*; palatalization before *i* then applies to them.

```
e > i / _#
k > t͡ʃ / _i
```

| Input | Output | |
|---|---|---|
| *ke* | *t͡ʃi* | e > i; then k precedes i |
| *ki* | *t͡ʃi* | original i |

### Bleeding

Loss of final vowels removes the *i* that palatalization requires.

```
V > 0 / _#
k > t͡ʃ / _i
```

| Input | Output | |
|---|---|---|
| *aki* | *ak* | the i that would have caused palatalization is lost first |
| *akia* | *at͡ʃi* | apocope removes final a; the i survives, and palatalization applies |

Bleeding is a relation between rules in particular words: apocope bleeds palatalization only where the conditioning vowel is itself final.

### Counterfeeding

With palatalization first, the *i* produced by raising arrives too late:

```
k > t͡ʃ / _i
e > i / _#
```

| Input | Output | |
|---|---|---|
| *ke* | *ki* | palatalization has applied before e > i |
| *ki* | *t͡ʃi* | original i |

The result contains *ki*, a sequence that palatalization would have changed: the rule appears not to have applied.

### Counterbleeding

With palatalization first, apocope removes the vowel that caused it:

```
k > t͡ʃ / _i
V > 0 / _#
```

| Input | Output | |
|---|---|---|
| *aki* | *at͡ʃ* | palatalization applies; then i is lost |

The result contains *t͡ʃ* with no following *i*: the effect of palatalization remains, but its cause has disappeared.

## Opacity

A rule is **opaque** when its operation cannot be read off the surface forms alone:

- **Underapplication** results from counterfeeding: the context of a rule is present on the surface, but the rule did not apply (*ki*, above).
- **Overapplication** results from counterbleeding: the rule applied, but its context is absent from the surface (*at͡ʃ*, above).

Opacity is the principal evidence for the relative chronology of changes. If a language shows overapplied palatalization, palatalization must have preceded the change that removed its context.

### Canadian raising

Canadian raising is the standard example of counterbleeding. In Canadian and many American varieties of English, the diphthong /aɪ/ is raised to [ʌɪ] before voiceless consonants (*write* [ɹʌɪt], *ride* [ɹaɪd]). Intervocalic /t/ and /d/ are both realized as the voiced flap [ɾ]. In *writer*, the vowel is raised although the following flap is voiced:

```
a > ʌ / _ɪ [-voice]
[+alveolar, +plosive] > ɾ / V_V
```

| Input | Output | |
|---|---|---|
| *ɹaɪtəɹ* | *ɹʌɪɾəɹ* | raising applies before t is flapped |
| *ɹaɪdəɹ* | *ɹaɪɾəɹ* | d is voiced; no raising |

Raising precedes flapping, which would otherwise have removed its context. *writer* and *rider* now differ only in their vowels. In the opposite order, flapping bleeds raising and the two words merge, a pattern also attested in some dialects:

```
[+alveolar, +plosive] > ɾ / V_V
a > ʌ / _ɪ [-voice]
```

| Input | Output | |
|---|---|---|
| *ɹaɪtəɹ* | *ɹaɪɾəɹ* | t is already a voiced flap when raising applies |
| *ɹaɪdəɹ* | *ɹaɪɾəɹ* | identical |

The space in `_ɪ [-voice]` is significant: written `ɪ[-voice]`, the matrix would restrict the ɪ itself, describing a voiceless vowel.

## Simultaneous changes

A list rule makes several changes in a single step. Since none of them can feed or bleed another, a list expresses a set of changes that are not ordered with respect to one another:

```
{s z} > {z r} / V_V
```

| Input | Output | |
|---|---|---|
| *asa* | *aza* | s moves one step |
| *aza* | *ara* | z moves one step; neither change affects the other |

The result is the chain shift obtained above by the counterfeeding order.

## Determining the order

When modelling an attested history, the order of changes is the chronological order, and opaque outcomes are the evidence for it. When designing a constructed language, the order is a design decision. In both cases:

1. Identify pairs of changes that interact: those where one rule’s output can match the other rule’s target or environment.
2. Write test words that distinguish the possible orders, with their expected outputs.
3. Use **Trace** to inspect each word’s derivation, and the **Rules** tab to find rules that apply to fewer words than expected.
4. Place stress assignment before the changes that depend on it, and again after any change that should move it.
5. Divide long histories into sections, so that the order within each period is easy to read ([chapter 21](cb-stages)).

**See also.** A deliberate counterfeeding order in [Lenition](cb-consonants#lenition); the drag-chain order of a chain shift in [chapter 22](cb-chains#expressing-a-chain-shift); bleeding in morphophonology in [Allomorphy](cb-morphophonology#allomorphy).
