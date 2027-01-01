import { ArrowUpDown, Plus, X } from "lucide-react";
import type { Ingredient, IngredientGroup } from "./domain";

export type EditorGroup = IngredientGroup & { focus?: boolean };

const blank = (): Ingredient => ({ name: "", amountWithUnit: "" });
const isBlank = (i: Ingredient) => !i.name.trim() && !i.amountWithUnit.trim();

export function IngredientEditor({
  groups,
  onChange,
}: {
  groups: EditorGroup[];
  onChange: (groups: EditorGroup[]) => void;
}) {
  const multiple = groups.length > 1;
  const total = groups.reduce((n, g) => n + g.ingredients.length, 0);
  const label = (g: EditorGroup, n: number) =>
    g.title?.trim() || (n === 0 ? "Ohne Überschrift" : `Sektion ${n + 1}`);
  const patch = (n: number, change: Partial<EditorGroup>) =>
    onChange(groups.map((g, k) => (k === n ? { ...g, ...change } : g)));
  const patchIngredient = (n: number, row: number, change: Partial<Ingredient>) =>
    patch(n, {
      ingredients: groups[n].ingredients.map((i, k) =>
        k === row ? { ...i, ...change } : i,
      ),
    });
  // Keep an emptied section while it has a title, so the title is not lost.
  const withoutEmpty = (next: EditorGroup[]) =>
    next.filter((g) => g.ingredients.length || g.title?.trim());

  function addSection() {
    const only = groups[0];
    // Nothing entered yet: the first section takes over the blank row.
    if (!multiple && only.title === null && only.ingredients.every(isBlank))
      return patch(0, { title: "", focus: true });
    onChange([...groups, { title: "", ingredients: [blank()], focus: true }]);
  }
  // Removing a heading never deletes ingredients.
  function dissolve(n: number) {
    if (n === 0) return patch(0, { title: null });
    onChange(
      groups
        .map((g, k) =>
          k === n - 1
            ? {
                ...g,
                ingredients: [
                  ...g.ingredients,
                  ...groups[n].ingredients.filter((i) => !isBlank(i)),
                ],
              }
            : g,
        )
        .filter((_, k) => k !== n),
    );
  }
  function move(from: number, row: number, to: number) {
    const ingredient = groups[from].ingredients[row];
    onChange(
      withoutEmpty(
        groups.map((g, k) => {
          if (k === from)
            return { ...g, ingredients: g.ingredients.filter((_, i) => i !== row) };
          if (k === to)
            return {
              ...g,
              ingredients: [...g.ingredients.filter((i) => !isBlank(i)), ingredient],
            };
          return g;
        }),
      ),
    );
  }

  let number = 0;
  return (
    <>
      {groups.map((group, n) => {
        const headed = multiple || group.title !== null;
        return (
          <div
            key={n}
            className={headed ? "ingredient-section" : undefined}
            role={headed ? "group" : undefined}
            aria-label={headed ? label(group, n) : undefined}
          >
            {headed && (
              <div className="section-row">
                <input
                  aria-label={`Name Sektion ${n + 1}`}
                  autoFocus={group.focus}
                  required={n > 0}
                  maxLength={60}
                  placeholder={
                    n === 0 ? "Überschrift (optional)" : "z. B. Für die Soße"
                  }
                  value={group.title ?? ""}
                  onChange={(e) => patch(n, { title: e.target.value })}
                />
                {(n > 0 || !multiple) && (
                  <button
                    type="button"
                    className="icon-btn"
                    title="Überschrift entfernen, Zutaten behalten"
                    aria-label={`Überschrift ${label(group, n)} entfernen, Zutaten behalten`}
                    onClick={() => dissolve(n)}
                  >
                    <X size={17} />
                  </button>
                )}
              </div>
            )}
            {group.ingredients.map((ingredient, row) => {
              const no = ++number;
              return (
                <div
                  className={"ingredient-row" + (multiple ? " movable" : "")}
                  key={row}
                >
                  <input
                    aria-label={`Menge Zutat ${no}`}
                    placeholder="z. B. 200 g"
                    value={ingredient.amountWithUnit}
                    onChange={(e) =>
                      patchIngredient(n, row, { amountWithUnit: e.target.value })
                    }
                  />
                  <input
                    aria-label={`Name Zutat ${no}`}
                    required
                    placeholder="Zutat"
                    value={ingredient.name}
                    onChange={(e) =>
                      patchIngredient(n, row, { name: e.target.value })
                    }
                  />
                  {multiple && (
                    <span className="move-ingredient" title="In andere Sektion verschieben">
                      <ArrowUpDown size={16} aria-hidden="true" />
                      <select
                        aria-label={`Zutat ${no} verschieben`}
                        value={n}
                        onChange={(e) => move(n, row, Number(e.target.value))}
                      >
                        {groups.map((g, k) => (
                          <option key={k} value={k}>
                            {label(g, k)}
                          </option>
                        ))}
                      </select>
                    </span>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={total === 1}
                    aria-label={`Zutat ${no} entfernen`}
                    onClick={() =>
                      onChange(
                        withoutEmpty(
                          groups.map((g, k) =>
                            k === n
                              ? {
                                  ...g,
                                  ingredients: g.ingredients.filter((_, i) => i !== row),
                                }
                              : g,
                          ),
                        ),
                      )
                    }
                  >
                    <X size={17} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="text-btn"
              aria-label={headed ? `Zutat zu ${label(group, n)} hinzufügen` : undefined}
              onClick={() =>
                patch(n, { ingredients: [...group.ingredients, blank()] })
              }
            >
              <Plus size={16} /> Zutat hinzufügen
            </button>
          </div>
        );
      })}
      <button type="button" className="text-btn" onClick={addSection}>
        <Plus size={16} /> Sektion hinzufügen
      </button>
    </>
  );
}
