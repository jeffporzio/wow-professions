import { greenAt, skillColor, skillUpChance } from '../calc/skillup';
import type { Recipe } from '../data/types';

/** Learn / yellow / green / grey levels, and your chance of a skill-up when your skill is set. */
export function SkillLevels({ recipe, skill }: { recipe: Recipe; skill: number | null }) {
  const color = skill === null ? null : skillColor(recipe, skill);
  return (
    <span className="skill-levels" data-testid="skill-levels">
      <span className="skill-badge skill-orange">{recipe.skill === null ? 'Trainer' : `Learn ${recipe.skill}`}</span>
      <span className="skill-badge skill-yellow">Yellow {recipe.yellow ?? '?'}</span>
      <span className="skill-badge skill-green">Green {greenAt(recipe) ?? '?'}</span>
      <span className="skill-badge skill-grey">Grey {recipe.grey ?? '?'}</span>
      {skill !== null && color && (
        <span className={`skill-${color}`}>
          {color === 'red' ? `can't learn yet at ${skill}` : `${Math.round(skillUpChance(recipe, skill) * 100)}% skill-up chance at ${skill}`}
        </span>
      )}
    </span>
  );
}
