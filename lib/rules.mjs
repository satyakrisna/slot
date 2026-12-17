export const SYMBOLS = [
  {id:'moon',name:'Moonstone',score:100,icon:'🌙',description:'A fragment of the old moon.'},
  {id:'feather',name:'Raven Feather',score:150,icon:'🪶',description:'A messenger from the midnight woods.'},
  {id:'orb',name:'Arcane Orb',score:300,icon:'🔮',description:'A vessel of quiet starlight.'},
  {id:'relic',name:'Ancient Relic',score:500,icon:'📖',description:'A record of forgotten realms.'},
  {id:'crystal',name:'Star Crystal',score:750,icon:'💎',description:'A rare light from the astral sanctuary.'},
  {id:'seal',name:'Nyros Seal',score:1000,icon:'🐈‍⬛',description:'The guardian’s personal mark.'}
];
export const TURNS = 10;
export const MAX_BONUS = 2;
export const COOLDOWN_MS = 5000;
export function winTier(match, points) {
  if (match === 'pair') return 'double';
  if (match === 'triple') return points >= 1000 ? 'rampage' : points >= 500 ? 'ultra' : 'triple';
  return null;
}
export function scoreGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 9 || grid.some(s=>!SYMBOLS.some(x=>x.id===s))) throw new Error('Invalid grid');
  const [a,b,c]=grid.slice(3,6);
  if(a===b&&b===c) return {points:SYMBOLS.find(s=>s.id===a).score,match:'triple',artifact:a};
  if(a===b||b===c||a===c) return {points:25,match:'pair',artifact:null};
  return {points:0,match:'none',artifact:null};
}

export const ACHIEVEMENTS = [
  {id:'first-match',name:'Absen Dulu, Ketua',description:'Score points on a spin.',icon:'✦',key:'points',goal:25},
  {id:'triple',name:'Bhap Tiga Kompak',description:'Match three symbols.',icon:'⚡',key:'triples',goal:1},
  {id:'ultra',name:'Staf Ahli Gaduh',description:'Score 500 or 750 on a spin.',icon:'💥',key:'ultras',goal:1},
  {id:'rampage',name:'Rampage · Duta Petir',description:'Match three Nyros seals.',icon:'👑',key:'jackpots',goal:1},
  {id:'round',name:'Rapat Selesai',description:'Complete a full round.',icon:'🏁',key:'rounds',goal:1},
  {id:'bonus',name:'Dana Langit Cair',description:'Earn a bonus turn.',icon:'🎟',key:'bonuses',goal:1},
  {id:'collection',name:'PNS · Pawang Nyros Senior',description:'Discover all six symbols.',icon:'🏆',key:'artifacts',goal:6},
  {id:'thousand',name:'Ketua Komisi Petir',description:'Earn 1,000 festival points.',icon:'⭐',key:'points',goal:1000},
];
export function achievementProgress(stats) {
 return ACHIEVEMENTS.map(a=>({...a,progress:Math.min(a.goal,Math.max(0,Number(stats[a.key])||0)),unlocked:(Number(stats[a.key])||0)>=a.goal}));
}
