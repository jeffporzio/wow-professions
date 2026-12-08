import { isKnown, withKnown } from '../settings/known';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { breakdown } from '../calc/breakdown';
import { calculate } from '../calc/calculate';
import type { LineOverride, OutputLine, ReagentLine, RecipeOverrides } from '../calc/types';
import { items as allItems, recipes as allRecipes } from '../data/recipes';
import { recipeSource, recipeSources } from '../data/sources';
import type { ItemInfo, Recipe } from '../data/types';
import type { RecipeSource } from '../data/wikiSource';
import { formatCopper, parseCopper } from '../money/format';
import { loadOverrides, saveOverrides } from '../overrides/overrides';
import { HowToLearn } from '../ui/HowToLearn';
import { IngredientTree } from '../ui/IngredientTree';
import { ItemIcon, ThinIcon } from '../ui/ItemIcon';
import { useMarket } from '../ui/market';
import { Money } from '../ui/Money';
import { Page } from '../ui/Page';
import { ShareBar } from '../ui/ShareBar';
import { SkillLevels } from '../ui/SkillLevels';
import { StepInput } from '../ui/StepInput';

interface Props {
  recipes?: Recipe[];
  items?: Record<number, ItemInfo>;
  sources?: Record<number, RecipeSource>;
}

export function RecipeDetail({ recipes = allRecipes, items = allItems, sources = recipeSources }: Props) {
  const { spellId } = useParams();
  const recipe = recipes.find((r) => String(r.id) === spellId);
  if (!recipe) {
    return (
      <Page>
        <p>Recipe not found.</p>
        <Link to="/">All recipes</Link>
      </Page>
    );
  }
  return <Detail recipe={recipe} items={items} sources={sources} />;
}

function Detail({ recipe, items, sources }: { recipe: Recipe; items: Record<number, ItemInfo>; sources: Record<number, RecipeSource> }) {
  const { ctx, house, settings, setSettings } = useMarket();
  const houseId = house ? `${house.region}:${house.id}` : '';
  const [o, setO] = useState<RecipeOverrides>(() => loadOverrides(houseId, recipe.id));
  const [craftsText, setCraftsText] = useState(() => (o.crafts ? String(o.crafts) : '1'));
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    const loaded = loadOverrides(houseId, recipe.id);
    setO(loaded);
    setCraftsText(loaded.crafts ? String(loaded.crafts) : '1');
    setResetKey((k) => k + 1);
  }, [houseId, recipe.id]);

  const update = (next: RecipeOverrides) => {
    setO(next);
    saveOverrides(houseId, recipe.id, next);
  };
  const setLine = (itemId: number, patch: Partial<LineOverride>) => {
    const line = { ...(o.reagents?.[itemId] ?? {}), ...patch };
    for (const k of Object.keys(line) as (keyof LineOverride)[]) if (line[k] === undefined) delete line[k];
    update({ ...o, reagents: { ...o.reagents, [itemId]: line } });
  };
  const setOutput = (patch: Partial<NonNullable<RecipeOverrides['output']>>) =>
    update({ ...o, output: { ...o.output, ...patch } });

  const result = useMemo(() => (ctx ? calculate(recipe, o, ctx) : null), [recipe, o, ctx]);
  const name = (id: number) => items[id]?.name ?? `Item ${id}`;
  const b = useMemo(() => (result && ctx ? breakdown(result, ctx, items) : null), [result, ctx, items]);

  return (
    <Page>
      <div className="detail-head">
        <ItemIcon itemId={recipe.product} />
        <h1>{recipe.name}</h1>
        <label>
          Crafts{' '}
          <StepInput
            label="Crafts" kind="number" inputMode="numeric" step={1} bigStep={10} min={1} base={1} value={craftsText}
            onChange={(text) => {
              setCraftsText(text);
              const n = Number(text);
              update({ ...o, crafts: text.trim() === '' || !Number.isFinite(n) ? undefined : n });
            }}
          />
        </label>
        <button type="button" onClick={() => { update({}); setCraftsText('1'); setResetKey((k) => k + 1); }}>
          Reset
        </button>
      </div>
      <SkillLevels recipe={recipe} skill={settings.alchemySkill} />
      <label className="know-toggle">
        <input type="checkbox" checked={isKnown(recipe, settings)}
          onChange={(e) => setSettings(withKnown(settings, recipe, e.target.checked))} />{' '}
        I know this recipe
      </label>
      <HowToLearn learned={recipeSource(recipe, sources, items)} items={items} />
      {!result ? (
        <p className="muted">Waiting for prices…</p>
      ) : (
        <div key={resetKey}>
          {b && (b.ok ? (
            <ShareBar b={b} ahCut={ctx!.ahCut} />
          ) : (
            <p className="muted">Breakdown needs prices for: {b.missing.map(name).join(', ')}</p>
          ))}
          <div className="detail-grid">
          <div>
          <table className="lines">
            <thead>
              <tr>
                <th className="left">Reagent</th><th>Need</th><th>Have</th><th>Price</th><th>Tax</th><th>Craft</th><th>Total</th>
              </tr>
            </thead>
            <tbody>
              {result.reagents.map((l) => (
                <ReagentRows key={l.itemId} line={l} depth={0} name={name} overrides={o} setLine={setLine} />
              ))}
            </tbody>
          </table>
          <table className="lines">
            <thead>
              <tr>
                <th className="left">Output</th><th>Qty</th><th>Price</th><th>Vendor</th><th>Keep</th>
                <th title="Where it's worth more: the AH after the cut and expected deposit, or a vendor">Sell to</th>
                <th title="Expected deposit lost to listings that expire before one sells">Deposit</th><th>Return</th>
              </tr>
            </thead>
            <tbody>
              {result.outputs.map((l) => (
                <OutputRow key={`${l.kind}-${l.itemId}`} line={l} name={name(l.itemId)}
                  custom={o.output?.customPrice} setOutput={setOutput} />
              ))}
            </tbody>
          </table>
          <div className="totals">
            <span>Crafting cost <b data-testid="total-cost"><Money c={result.cost} /></b></span>
            <span>Return <b data-testid="total-return"><Money c={result.ret} /></b></span>
            <span>Profit <b data-testid="total-profit"><Money c={result.profit} signed /></b></span>
            <span>Per craft <b data-testid="total-per-craft"><Money c={result.profitPerCraft} signed /></b></span>
          </div>
          </div>
          {b?.ok && <IngredientTree root={b.root} net={b.net} name={name} />}
          </div>
        </div>
      )}
    </Page>
  );
}

function ReagentRows({ line, depth, name, overrides, setLine }: {
  line: ReagentLine;
  depth: number;
  name: (id: number) => string;
  overrides: RecipeOverrides;
  setLine: (itemId: number, patch: Partial<LineOverride>) => void;
}) {
  const n = name(line.itemId);
  const ov = overrides.reagents?.[line.itemId] ?? {};
  return (
    <>
      <tr data-testid={`reagent-${n}`} className={depth > 0 ? 'nested' : undefined}>
        <td className="left" style={{ paddingLeft: 10 + depth * 24 }}>
          <ItemIcon itemId={line.itemId} /> {n} {line.thin && <ThinIcon />}
        </td>
        <td data-testid="need">{line.needed}</td>
        <td>
          <input aria-label={`Have ${n}`} type="number" min={0} value={line.owned}
            onChange={(e) => setLine(line.itemId, { have: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </td>
        <td>
          <PriceInput label={`Price ${n}`} custom={ov.customPrice} base={line.source === 'custom' ? null : line.unitPrice} placeholder={line.source === 'custom' ? '' : formatCopper(line.unitPrice)}
            onChange={(c) => setLine(line.itemId, { customPrice: c })} />
          {line.source === 'vendor' && <span className="muted"> vendor</span>}
        </td>
        <td>
          {line.taxApplicable && (
            <input aria-label={`Tax ${n}`} type="checkbox" checked={line.tax}
              onChange={(e) => setLine(line.itemId, { tax: e.target.checked })} />
          )}
        </td>
        <td>
          {line.craftable && line.bought > 0 && (
            <input aria-label={`Craft ${n}`} type="checkbox" checked={line.crafting}
              onChange={(e) => setLine(line.itemId, { craft: e.target.checked })} />
          )}
        </td>
        <td data-testid="line-total"><Money c={line.total} /></td>
      </tr>
      {line.sub?.lines.map((s) => (
        <ReagentRows key={s.itemId} line={s} depth={depth + 1} name={name} overrides={overrides} setLine={setLine} />
      ))}
    </>
  );
}

function OutputRow({ line, name, custom, setOutput }: {
  line: OutputLine;
  name: string;
  custom: number | undefined;
  setOutput: (p: { customPrice?: number; keep?: boolean }) => void;
}) {
  const product = line.kind === 'product';
  return (
    <tr data-testid={`output-${name}`}>
      <td className="left">
        <ItemIcon itemId={line.itemId} /> {name} {!product && <span className="muted">(leftover)</span>}
        {line.thin && <ThinIcon />}
      </td>
      <td>{line.produced}</td>
      <td>
        {product ? (
          <PriceInput label={`Price ${name}`} custom={custom} base={custom === undefined ? line.unitPrice : null} placeholder={formatCopper(custom === undefined ? line.unitPrice : null)}
            onChange={(c) => setOutput({ customPrice: c })} />
        ) : (
          <Money c={line.unitPrice} />
        )}
      </td>
      <td data-testid="vendor-price"><Money c={line.vendorPrice} /></td>
      <td>
        {product && (
          <input aria-label={`Keep ${name}`} type="checkbox" checked={line.keep}
            onChange={(e) => setOutput({ keep: e.target.checked })} />
        )}
      </td>
      <td data-testid="sold-to" className={line.soldTo === 'vendor' ? 'best' : undefined}>
        {line.soldTo === 'ah' ? 'AH' : line.soldTo === 'vendor' ? 'Vendor' : line.soldTo === 'keep' ? 'Keep' : '—'}
      </td>
      <td data-testid="deposit">{line.deposit > 0 ? <span className="money neg">−{formatCopper(line.deposit)}</span> : <span className="muted">—</span>}</td>
      <td><Money c={line.total} /></td>
    </tr>
  );
}

function PriceInput({ label, custom, placeholder, base, onChange }: {
  label: string;
  custom: number | undefined;
  placeholder: string;
  /** Market price, where the arrows start from when no custom price is set. */
  base: number | null;
  onChange: (c: number | undefined) => void;
}) {
  const [text, setText] = useState(custom === undefined ? '' : formatCopper(custom));
  return (
    <StepInput
      label={label} kind="money" step={1000} bigStep={10000} min={0} base={base ?? 0}
      className="price" value={text} placeholder={placeholder}
      title="Custom price, e.g. 1g 20s or 45s. Leave blank to use the market price."
      onChange={(t) => {
        setText(t);
        if (t.trim() === '') onChange(undefined);
        else {
          const c = parseCopper(t);
          if (c !== null) onChange(c);
        }
      }}
    />
  );
}
