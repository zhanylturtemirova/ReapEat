# TheMealDB mapping

Evidence: `ReapEat/docs/feasibility/themealdb-result.md` (two live requests, spinach, id 52849).

## Endpoints

- Search: `https://www.themealdb.com/api/json/v1/1/filter.php?i=<ingredient>` gives `strMeal`, `strMealThumb`, `idMeal`. `meals` is `null` when nothing matches.
- Detail: `.../lookup.php?i=<idMeal>`.

## Field mapping

| App field | TheMealDB field | Note |
| --- | --- | --- |
| `id` | `idMeal` | |
| `title` | `strMeal` | |
| `imageURL` | `strMealThumb` | |
| `steps` | `strInstructions` | One text block with `\r\n\r\n` between paragraphs. Splitting into steps is a heuristic |
| `ingredients` | `strIngredient1..20` with `strMeasure1..20` | Skip slots where the ingredient is `""` or `null` |
| `sourceURL` | `strSource` | May be null or empty. Fall back to the TheMealDB page and say so |
| `sourceName` | derived from the `strSource` host | |
| `servings` | none | Unknown |
| `cookingTimeMinutes` | none | Unknown (the type uses 0 today, which is easy to confuse with a real value) |
| `allergenStatus` | none | Always `unknown` |
| `nutrition` | none | `null` |

## Real measure strings (Spinach & Ricotta Cannelloni), use as parser tests

`3 tbsp`, `8 cloves chopped`, `3 tbsp`, `2 tblsp ` (typo and trailing space), `3 400g Cans`, `Bunch`, `2 tubs`, `3 tbsp`, `85g`, `2 sliced`, `1kg`, `100g `, `3 tubs`, `pinch`, `400g`.

Expected handling: `85g`, `1kg`, `100g`, `400g` parse to a mass. `3 tbsp`, `2 tblsp` are volumes in spoons (not comparable to grams). `8 cloves chopped`, `2 tubs`, `3 tubs`, `2 sliced` are counts with a free-text unit. `3 400g Cans` is a count of 3 cans of 400 g each. `Bunch` and `pinch` have no quantity. Repeated ingredients can occur (Parmesan appears twice in this recipe): merge or keep both lines, decide and test it.

## Matching across recipes

A search takes one ingredient. For several ingredients, query each, intersect by `idMeal`, then fetch details and compare against the whole inventory.
