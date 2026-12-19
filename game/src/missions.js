// The three sorties of Kala Skies. Each one is a different job for the same
// little mail plane: a gentle morning delivery, a gusty golden-hour slalom,
// and a dusk return where the landing itself is the prize. A sortie is won
// by flying every ring in order and then landing on the home runway; fuel,
// airframe damage and the clock turn each flight into decisions.

export const MISSIONS = [
  {
    id: 'morning-mail',
    name: 'Sortie 1 — Morning Mail',
    brief: 'Six rings over the home islands. Deliver the mail, then land.',
    sky: 'morning',
    fuel: 100,
    wind: 0.15,
    gust: 0.1,
    parSeconds: 150,
    rings: [
      { x: 0, y: 150, z: 900, r: 46 },
      { x: -420, y: 190, z: 1700, r: 44 },
      { x: -980, y: 240, z: 2300, r: 42 },
      { x: -620, y: 300, z: 3150, r: 42 },
      { x: 260, y: 260, z: 3500, r: 40 },
      { x: 720, y: 180, z: 2700, r: 40 },
    ],
  },
  {
    id: 'storm-rings',
    name: 'Sortie 2 — Storm Rings',
    brief: 'Eight tighter rings in a gusting crosswind at golden hour.',
    sky: 'golden',
    fuel: 88,
    wind: 0.55,
    gust: 0.7,
    parSeconds: 185,
    rings: [
      { x: 120, y: 170, z: 850, r: 40 },
      { x: 760, y: 230, z: 1550, r: 38 },
      { x: 1250, y: 330, z: 2250, r: 36 },
      { x: 820, y: 430, z: 3050, r: 36 },
      { x: 60, y: 380, z: 3600, r: 34 },
      { x: -760, y: 300, z: 3200, r: 34 },
      { x: -1150, y: 220, z: 2350, r: 34 },
      { x: -620, y: 165, z: 1500, r: 36 },
    ],
  },
  {
    id: 'dusk-landing',
    name: 'Sortie 3 — Dusk Landing',
    brief: 'Five rings into the sunset, then a crosswind landing that counts.',
    sky: 'dusk',
    fuel: 76,
    wind: 0.8,
    gust: 0.45,
    parSeconds: 160,
    rings: [
      { x: -160, y: 180, z: 900, r: 42 },
      { x: -880, y: 260, z: 1650, r: 40 },
      { x: -420, y: 360, z: 2600, r: 38 },
      { x: 520, y: 300, z: 3100, r: 38 },
      { x: 980, y: 190, z: 2150, r: 38 },
    ],
  },
];

export function missionByIndex(index) {
  return MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, index))];
}

export function scoreSortie(mission, seconds, fuelLeft, damage, landingGrade) {
  const timeBonus = Math.max(0, Math.round((mission.parSeconds - seconds) * 4));
  const ringPoints = mission.rings.length * 250;
  const carePoints = Math.round(fuelLeft * 3 + (100 - damage) * 4);
  const landingPoints = { greased: 600, firm: 350, hard: 120, none: 0 }[landingGrade] || 0;
  return ringPoints + timeBonus + carePoints + landingPoints;
}
