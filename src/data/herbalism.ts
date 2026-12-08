// Herbalism skill needed to pick each herb (Classic values, which Forever keeps for the
// original herbs). Herbs new in Forever are left out until their levels are known.
export const HERBALISM_SKILL: Record<number, number> = {
  2447: 1, // Peacebloom
  765: 1, // Silverleaf
  2449: 15, // Earthroot
  785: 50, // Mageroyal
  2450: 70, // Briarthorn
  3820: 85, // Stranglekelp
  2453: 100, // Bruiseweed
  3355: 115, // Wild Steelbloom
  3369: 120, // Grave Moss
  3356: 125, // Kingsblood
  3357: 150, // Liferoot
  3818: 160, // Fadeleaf
  3821: 170, // Goldthorn
  3358: 185, // Khadgar's Whisker
  3819: 195, // Wintersbite
  4625: 205, // Firebloom
  8831: 210, // Purple Lotus
  8836: 220, // Arthas' Tears
  8838: 230, // Sungrass
  8839: 235, // Blindweed
  8845: 245, // Ghost Mushroom
  8846: 250, // Gromsblood
  13464: 260, // Golden Sansam
  13463: 270, // Dreamfoil
  13465: 280, // Mountain Silversage
  13466: 285, // Plaguebloom
  13467: 290, // Icecap
  13468: 300, // Black Lotus
};

/** Herbs with no node of their own: found while picking another herb. */
export const HERB_FOUND_WITH: Record<number, string> = {
  2452: 'Found while picking Mageroyal, Briarthorn and others', // Swiftthistle
  8153: 'Found while picking Purple Lotus and others', // Wildvine
};
