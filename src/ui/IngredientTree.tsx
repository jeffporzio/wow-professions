import type { BreakdownNode } from '../calc/breakdown';
import { ItemIcon } from './ItemIcon';
import { Money } from './Money';

export function IngredientTree({ root, net, name }: { root: BreakdownNode; net: number; name: (id: number) => string }) {
  return (
    <section className="tree" aria-label="Ingredient tree">
      <h2>Ingredient tree</h2>
      <ul>
        <TreeNode node={root} net={net} name={name} />
      </ul>
    </section>
  );
}

function TreeNode({ node, net, name }: { node: BreakdownNode; net: number; name: (id: number) => string }) {
  const n = name(node.itemId);
  const share = net > 0 ? Math.round((leafShare(node) / net) * 100) : 0;
  return (
    <li data-testid={`tree-${n}`}>
      <div className="node">
        <ItemIcon itemId={node.itemId} />
        <span className="nname">{n}</span>
        <span className="muted">×{node.qty}</span>
        {node.added !== null ? (
          <span data-testid="added" className="added" title="Value this crafting step adds over its inputs">
            <Money c={Math.round(node.added)} signed /> {net > 0 && `${Math.round((node.added / net) * 100)}%`}
          </span>
        ) : (
          <span className="share">{share}%</span>
        )}
        <span data-testid="value" className="value"><Money c={Math.round(node.value)} /></span>
        {node.leafKind && <span className={`tag tag-${node.leafKind}`}>{node.leafKind}</span>}
        {node.gathered > 0 && <span className="tag tag-gathered">gathered {node.gathered}</span>}
        {node.noMarketPrice && <span className="tag">no market price</span>}
      </div>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((c) => <TreeNode key={c.itemId} node={c} net={net} name={name} />)}
        </ul>
      )}
    </li>
  );
}

/** A leaf's share of net is its own value. */
function leafShare(node: BreakdownNode): number {
  return node.kind === 'leaf' ? node.value : 0;
}
