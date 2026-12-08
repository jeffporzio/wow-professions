import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { items as allItems, recipes as allRecipes } from '../data/recipes';
import { recipeSource, recipeSources } from '../data/sources';
import type { ItemInfo, Recipe } from '../data/types';
import type { RecipeSource } from '../data/wikiSource';
import { defaultKnown, isKnown, withKnown } from '../settings/known';
import { ItemIcon } from '../ui/ItemIcon';
import { useMarket } from '../ui/market';
import { Page } from '../ui/Page';
import { SkillInput } from '../ui/SkillInput';
import { SourceTag } from './RecipeList';

type Show = 'all' | 'known' | 'unknown';

/** Your character: profession skills and the recipes you know. Every tab reads these. */
export function SettingsPage({ recipes = allRecipes, items = allItems, sources = recipeSources }: {
  recipes?: Recipe[]; items?: Record<number, ItemInfo>; sources?: Record<number, RecipeSource>;
}) {
  const { settings, setSettings } = useMarket();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('all');

  const sorted = useMemo(
    () => [...recipes].sort((a, b) => (a.skill ?? a.yellow ?? 0) - (b.skill ?? b.yellow ?? 0) || a.name.localeCompare(b.name)),
    [recipes],
  );
  const knownCount = recipes.filter((r) => isKnown(r, settings)).length;
  const q = query.trim().toLowerCase();
  const visible = sorted.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q)) return false;
    if (show === 'known' && !isKnown(r, settings)) return false;
    if (show === 'unknown' && isKnown(r, settings)) return false;
    return true;
  });
  const setAll = (known: boolean) =>
    setSettings({ ...settings, knownRecipes: Object.fromEntries(recipes.map((r) => [r.id, known])) });

  return (
    <Page>
      <section className="settings-section">
        <h2>Character</h2>
        <div className="settings-grid">
          <label>Alchemy skill</label>
          <SkillInput label="Alchemy skill" value={settings.alchemySkill}
            title="Colours recipes by skill-up chance and decides which trainer recipes you know"
            onChange={(v) => setSettings({ ...settings, alchemySkill: v })} />
          <label>Herbalism skill</label>
          <SkillInput label="Herbalism skill" value={settings.herbalismSkill}
            title="Hides herbs you can't pick yet on the Gathering tab"
            onChange={(v) => setSettings({ ...settings, herbalismSkill: v })} />
        </div>
      </section>

      <section className="settings-section">
        <h2>Known recipes <span className="muted">{knownCount} of {recipes.length}</span></h2>
        <p className="muted">
          Trainer recipes up to your alchemy skill count as known; recipes taught by an item don't until you tick them.
          Ticks you change are marked <span className="you-set">set</span>.
        </p>
        <div className="filters">
          <input type="search" placeholder="Search recipes…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Show recipes" value={show} onChange={(e) => setShow(e.target.value as Show)}>
            <option value="all">All</option>
            <option value="known">Known</option>
            <option value="unknown">Not known</option>
          </select>
          <button type="button" onClick={() => setSettings({ ...settings, knownRecipes: {} })}>Reset to defaults</button>
          <button type="button" onClick={() => setAll(true)}>Mark all known</button>
          <button type="button" onClick={() => setAll(false)}>Mark none known</button>
        </div>
        <table className="recipes known-list">
          <thead>
            <tr><th>Known</th><th>Recipe</th><th>Level</th><th>Source</th><th></th></tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const known = isKnown(r, settings);
              const overridden = settings.knownRecipes[r.id] !== undefined && settings.knownRecipes[r.id] !== defaultKnown(r, settings.alchemySkill);
              return (
                <tr key={r.id} data-testid="known-row">
                  <td>
                    <input type="checkbox" aria-label={`Know ${r.name}`} checked={known}
                      onChange={(e) => setSettings(withKnown(settings, r, e.target.checked))} />
                  </td>
                  <td className="name"><ItemIcon itemId={r.product} /><Link to={`/recipe/${r.id}`}>{r.name}</Link></td>
                  <td>{r.skill ?? <span className="muted">{r.yellow ?? '—'}</span>}</td>
                  <td><SourceTag learned={recipeSource(r, sources, items)} onAh={null} /></td>
                  <td>{overridden && <span className="you-set">set</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
