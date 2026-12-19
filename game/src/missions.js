// The three sorties of Kala Skies — Scoop & Douse. Kala is the island
// chain's little water-bomber seaplane: skim the bay to fill her tank,
// climb to the burning hillside, and drop the water through the target
// ring over each fire. Fuel, airframe and the clock turn every sortie
// into decisions, and every sortie ends back on runway 36.

export const MISSIONS = [
  {
    id: 'bay-fires',
    name: 'Sortie 1 — Bay Fires',
    brief: 'Four hillside fires. Scoop the bay, douse each fire, then land.',
    sky: 'morning',
    fuel: 100,
    wind: 0.15,
    gust: 0.1,
    parSeconds: 210,
    rings: [
      { x: -1080, y: 250, z: 2280, r: 52, label: 'Rimba fire' },
      { x: 1480, y: 190, z: 1420, r: 50, label: 'Pantai fire' },
      { x: -620, y: 150, z: 180, r: 50, label: 'Home hill fire' },
      { x: -320, y: 230, z: 3980, r: 48, label: 'Sawah fire' },
    ],
  },
  {
    id: 'volcano-flank',
    name: 'Sortie 2 — Volcano Flank',
    brief: 'Six fires in a gusting crosswind at golden hour.',
    sky: 'golden',
    fuel: 90,
    wind: 0.55,
    gust: 0.7,
    parSeconds: 300,
    rings: [
      { x: 760, y: 330, z: 3050, r: 48, label: 'Volcano west fire' },
      { x: 1150, y: 380, z: 3450, r: 46, label: 'Volcano east fire' },
      { x: 1550, y: 210, z: 1500, r: 46, label: 'Pantai ridge fire' },
      { x: -1150, y: 300, z: 2350, r: 44, label: 'Rimba summit fire' },
      { x: -350, y: 250, z: 4050, r: 44, label: 'Sawah north fire' },
      { x: 1750, y: 260, z: 4200, r: 44, label: 'Far island fire' },
    ],
  },
  {
    id: 'dusk-embers',
    name: 'Sortie 3 — Dusk Embers',
    brief: 'Five ember fires into the sunset, then a crosswind landing.',
    sky: 'dusk',
    fuel: 80,
    wind: 0.8,
    gust: 0.45,
    parSeconds: 260,
    rings: [
      { x: -1750, y: 150, z: 900, r: 50, label: 'West cay fire' },
      { x: 420, y: 140, z: -1250, r: 48, label: 'South cay fire' },
      { x: 950, y: 470, z: 3300, r: 46, label: 'Crater rim fire' },
      { x: -1900, y: 230, z: 3800, r: 46, label: 'Northwest fire' },
      { x: 0, y: 150, z: 900, r: 48, label: 'Home north fire' },
    ],
  },
];

export function missionByIndex(index) {
  return MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, index))];
}

export function scoreSortie(mission, seconds, fuelLeft, damage, landingGrade, accuracy = 0) {
  const timeBonus = Math.max(0, Math.round((mission.parSeconds - seconds) * 4));
  const firePoints = mission.rings.length * 320;
  const carePoints = Math.round(fuelLeft * 3 + (100 - damage) * 4);
  const landingPoints = { greased: 600, firm: 350, hard: 120, none: 0 }[landingGrade] || 0;
  return firePoints + timeBonus + carePoints + landingPoints + Math.round(accuracy);
}
