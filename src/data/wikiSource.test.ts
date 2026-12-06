import { parseSellPrice, parseWikiSource } from './wikiSource';

const titans = `{{#data:itemtip
|name=Recipe: Flask of the Titans
|itemid=31354
}}{{#data:#Classic
|name=Recipe: Flask of the Titans
|itemid=13519
}}

'''Recipe: Flask of the Titans''' is a reputation reward; you must be {{rep|Exalted}} with [[The Sha'tar]] to purchase it from {{NPC|Neutral|Almaador|Sha'tari Quartermaster}} in [[Shattrath City]] for {{cost|4}}.

In {{expac|Classic}} and {{expac|Forever}} it drops from [[General Drakkisath]] in {{C|Upper Blackrock Spire}}.

==Patch changes==
* {{Patch 6.0.2|note=No longer drops from [[General Drakkisath]].}}`;

const majorMana = `{{#data:itemtip
|name=Recipe: Major Mana Potion
|itemid=13501
}}

The '''Recipe: Major Mana Potion''' is sold for {{cost|3}} by [[Magnus Frostwake]], who is found on the island of [[Caer Darrow]] in the [[Western Plaguelands]]. It also drops from [[Darkmaster Gandling]] in [[Scholomance]].

In some cases, it may be favorable to create [[Unstable Mana Potion]] instead.

==External links==
{{Elinks-item|13501}}`;

const giants = `{{#data:itemtip
|itemid=9298
}}

==Source==
{{world drop|rarity=uncommon|expac=WoW|level1=40|level2=55|lockbox=Reinforced Steel Lockbox}}

==External links==`;

const arcanite = `{{#data:itemtip
|itemid=12958
}}

'''Recipe: Transmute Arcanite''' can be purchased for {{cost|5||}} from {{NPC||Alchemist Pestlezugg|Alchemy Supplies}} in [[Tanaris]].`;

const retailOnly = `{{#data:itemtip
|itemid=99999
}}{{#data:#Classic
|itemid=5555
}}

'''Recipe: Something''' is sold by {{NPC|Horde|Retail Guy|Supplies}} in [[Orgrimmar]].`;

test('Forever sentence wins over the Retail one', () => {
  const s = parseWikiSource(titans, 13519, 'Recipe: Flask of the Titans');
  expect(s).toMatchObject({ kind: 'drop', forever: true });
  expect(s.text).toBe('In Classic and Forever it drops from General Drakkisath in Upper Blackrock Spire.');
  expect(s.url).toBe('https://warcraft.wiki.gg/wiki/Recipe:_Flask_of_the_Titans');
});

test('Classic-only page: first paragraph, vendor before drop', () => {
  const s = parseWikiSource(majorMana, 13501, 'Recipe: Major Mana Potion');
  expect(s.kind).toBe('vendor');
  expect(s.forever).toBe(false);
  expect(s.text).toBe(
    'The Recipe: Major Mana Potion is sold for 3g by Magnus Frostwake, who is found on the island of Caer Darrow in the Western Plaguelands. It also drops from Darkmaster Gandling in Scholomance.',
  );
});

test('world drop template', () => {
  expect(parseWikiSource(giants, 9298, 'Recipe: Elixir of Giants')).toMatchObject({ kind: 'drop', text: 'World drop (levels 40–55).' });
});

test('NPC and cost templates with empty params', () => {
  const s = parseWikiSource(arcanite, 12958, 'Recipe: Transmute Arcanite');
  expect(s.kind).toBe('vendor');
  expect(s.text).toBe('Recipe: Transmute Arcanite can be purchased for 5g from Alchemist Pestlezugg in Tanaris.');
});

test('Retail-only text for a Classic item is not used', () => {
  expect(parseWikiSource(retailOnly, 5555, 'Recipe: Something')).toMatchObject({ kind: 'unknown', text: '' });
});

test('cost with silver and copper', () => {
  const w = `{{#data:itemtip\n|itemid=1\n}}\n\nSold by {{NPC||Bob|x}} for {{cost||1|50}}.`;
  expect(parseWikiSource(w, 1, 'Recipe: X').text).toBe('Sold by Bob for 1s 50c.');
});

test('data block closed on the same line, bullet list of vendors', () => {
  const w = `{{#data:Itemtip
|name=Recipe: Great Rage Potion
|itemid=5643
|mats=[[:Large Fang]], [[:Kingsblood]], [[:Crystal Vial]]}}

==Source==
This item can be purchased for {{cost||20}} from:
* {{NPC||Hagrus|Reagents}} in [[Durotar]]
* {{NPC||Ulthir|Alchemy Supplies}} in [[Teldrassil]]

{{Classic only-section|patch=5.0.4}}
*[[Vendor-Tron 1000]]

==External links==`;
  const s = parseWikiSource(w, 5643, 'Recipe: Great Rage Potion');
  expect(s.kind).toBe('vendor');
  expect(s.text).toBe('This item can be purchased for 20s from: Hagrus in Durotar; Ulthir in Teldrassil');
});

test('leading banner template and quest reward', () => {
  const w = `{{Classic only|patch=4.0.3a}}
{{#data:Itemtip
|itemid=4624
|mats=[[:Mithril Ore]]
}}

The '''Recipe: Lesser Stoneshield Potion''' was a quest reward from [[Liquid Stone]].`;
  expect(parseWikiSource(w, 4624, 'Recipe: Lesser Stoneshield Potion')).toMatchObject({
    kind: 'quest',
    text: 'The Recipe: Lesser Stoneshield Potion was a quest reward from Liquid Stone.',
  });
});

test('skips the "teaches you" intro for the Source section', () => {
  const w = `{{#data:itemtip
|itemid=2553
}}

'''Recipe: Elixir of Minor Agility''' teaches you how to craft [[Elixir of Minor Agility]].

==Source==
This item is a [[world drop]]. The recipe does not bind and can be sold.`;
  expect(parseWikiSource(w, 2553, 'Recipe: Elixir of Minor Agility')).toMatchObject({
    kind: 'drop', text: 'This item is a world drop. The recipe does not bind and can be sold.',
  });
});

test('vendor list after a blank line', () => {
  const w = `{{#data:Itemtip
|itemid=5642
}}

'''Recipe: Free Action Potion''' can be purchased for {{cost||18}} in [[Limited quantity recipes|limited quantity]] from the following:

*{{NPC|Alliance|Ulthir|icon=NightElf Male}} in [[Darnassus]]
*{{NPC|Horde|Kor'geld|icon=Orc Male}} in [[Orgrimmar]]

{{Classic only-section|patch=5.0.4}}
*{{NPC|Neutral|Vendor-Tron 1000}} in [[Desolace]]`;
  expect(parseWikiSource(w, 5642, 'Recipe: Free Action Potion').text).toBe(
    "Recipe: Free Action Potion can be purchased for 18s in limited quantity from the following: Ulthir in Darnassus; Kor'geld in Orgrimmar",
  );
});

test('vendor sell price from the data block for this item id', () => {
  const w = `{{#data:Itemtip
|itemid=99
|sellprice=1
}}
{{#data:#Classic
|itemid=13510
|sellprice=1000
|mats=x}}`;
  expect(parseSellPrice(w, 13510)).toBe(1000);
  expect(parseSellPrice(w, 99)).toBe(1);
  expect(parseSellPrice(w, 5)).toBeNull();
});

test('sell price prefers the Forever block, then Classic', () => {
  const w = `{{#data:Itemtip
|itemid=7
|sellprice=900
}}{{#data:#Classic
|itemid=7
|sellprice=50
}}{{#data:#Forever
|itemid=7
|sellprice=60
}}`;
  expect(parseSellPrice(w, 7)).toBe(60);
  expect(parseSellPrice(w.replace(/\{\{#data:#Forever[\s\S]*$/, ''), 7)).toBe(50);
});
