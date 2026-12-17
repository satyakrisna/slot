export const SYMBOLS = [
  {id:'moon',name:'Moonstone',score:100,icon:'🌙',description:'A fragment of the old moon.'},
  {id:'feather',name:'Raven Feather',score:150,icon:'🪶',description:'A messenger from the midnight woods.'},
  {id:'orb',name:'Arcane Orb',score:300,icon:'🔮',description:'A vessel of quiet starlight.'},
  {id:'relic',name:'Ancient Relic',score:500,icon:'📖',description:'A record of forgotten realms.'},
  {id:'crystal',name:'Star Crystal',score:750,icon:'💎',description:'A rare light from the astral sanctuary.'},
  {id:'seal',name:'Nyros Seal',score:1000,icon:'🐈‍⬛',description:'The guardian’s personal mark.'}
];
export const WAGER_OPTIONS = [0,100,1000,10000,100000,1000000,10000000];
export const FINISH_GOAL = 1000000000;
export const DAILY_POINTS = 1000;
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
  {id:'first-match',name:'First Blood',description:'Score points on a spin.',icon:'✦',key:'points',goal:25},
  {id:'triple',name:'BHAP!',description:'Match three symbols.',icon:'⚡',key:'triples',goal:1},
  {id:'ultra',name:'VHOM!',description:'Match a relic or crystal triple.',icon:'💥',key:'ultras',goal:1},
  {id:'rampage',name:'Rampage',description:'Match three Nyros seals.',icon:'👑',key:'jackpots',goal:1},
  {id:'round',name:'First Lap',description:'Complete a full round.',icon:'🏁',key:'rounds',goal:1},
  {id:'bonus',name:'Free Roll',description:'Earn a bonus spin.',icon:'🎟',key:'bonuses',goal:1},
  {id:'collection',name:'Relic Hunter',description:'Discover all six symbols.',icon:'🏆',key:'artifacts',goal:6},
  {id:'thousand',name:'Spark',description:'Earn 1,000 festival points.',icon:'⭐',key:'points',goal:1000},
  {id:'ten-thousand',name:'Adept',description:'Earn 10,000 lifetime points.',icon:'🏮',key:'points',goal:10000},
  {id:'hundred-thousand',name:'Guardian',description:'Earn 100,000 lifetime points.',icon:'💰',key:'points',goal:100000},
  {id:'million',name:'Sultan',description:'Earn 1 million lifetime points.',icon:'🤑',key:'points',goal:1000000},
  {id:'ten-million',name:'Mythic',description:'Earn 10 million lifetime points.',icon:'🎖',key:'points',goal:10000000},
  {id:'hundred-million',name:'Ascendant',description:'Earn 100 million lifetime points.',icon:'🏛',key:'points',goal:100000000},
  {id:'billion',name:'Dewa Tongkrongan',description:'Earn 1 billion lifetime points. Complete the festival journey!',icon:'🌟',key:'points',goal:1000000000},
  {id:'streak-3',name:'BHAP Streak',description:'Win three spins in a row.',icon:'🔥',key:'streak',goal:3},
  {id:'streak-5',name:'ZHANG Chain',description:'Win five spins in a row.',icon:'🎆',key:'streak',goal:5},
  {id:'streak-10',name:'Unstoppable',description:'Win ten spins in a row.',icon:'🌩',key:'streak',goal:10},
  {id:'rounds-50',name:'Veteran',description:'Complete fifty rounds.',icon:'🗓',key:'rounds',goal:50},
  {id:'points-250',name:'Tiny Titan',description:'Earn 250 lifetime points.',icon:'✦',key:'points',goal:250},
  {id:'points-2500',name:'Jade Walker',description:'Earn 2,500 lifetime points.',icon:'🌿',key:'points',goal:2500},
  {id:'points-5000',name:'Fast Lane',description:'Earn 5,000 lifetime points.',icon:'⚡',key:'points',goal:5000},
  {id:'points-25000',name:'Wave Rider',description:'Earn 25,000 lifetime points.',icon:'🌊',key:'points',goal:25000},
  {id:'points-50000',name:'Emberlord',description:'Earn 50,000 lifetime points.',icon:'🔥',key:'points',goal:50000},
  {id:'points-250000',name:'Blossom Blade',description:'Earn 250,000 lifetime points.',icon:'🌸',key:'points',goal:250000},
  {id:'points-500000',name:'Silver Fang',description:'Earn 500,000 lifetime points.',icon:'🐈\u200d⬛',key:'points',goal:500000},
  {id:'points-2500000',name:'Moonborn',description:'Earn 2,500,000 lifetime points.',icon:'🌙',key:'points',goal:2500000},
  {id:'points-5000000',name:'Starweaver',description:'Earn 5,000,000 lifetime points.',icon:'🌌',key:'points',goal:5000000},
  {id:'points-25000000',name:'Sun King',description:'Earn 25,000,000 lifetime points.',icon:'☀️',key:'points',goal:25000000},
  {id:'points-50000000',name:'Astral Knight',description:'Earn 50,000,000 lifetime points.',icon:'🗡️',key:'points',goal:50000000},
  {id:'points-250000000',name:'Crystal Emperor',description:'Earn 250,000,000 lifetime points.',icon:'💎',key:'points',goal:250000000},
  {id:'points-500000000',name:'Immortal',description:'Earn 500,000,000 lifetime points.',icon:'♛',key:'points',goal:500000000},
  {id:'points-750000000',name:'Final Form',description:'Earn 750,000,000 lifetime points.',icon:'🔱',key:'points',goal:750000000},
  {id:'triples-5',name:'ZHANG x5',description:'Earn 5 triple matches.',icon:'⚡',key:'triples',goal:5},
  {id:'triples-10',name:'Triple Threat',description:'Earn 10 triple matches.',icon:'⚔️',key:'triples',goal:10},
  {id:'triples-25',name:'Relic Raider',description:'Earn 25 triple matches.',icon:'🏺',key:'triples',goal:25},
  {id:'triples-50',name:'Triple Legend',description:'Earn 50 triple matches.',icon:'🏆',key:'triples',goal:50},
  {id:'ultras-3',name:'VHOM x3',description:'Earn 3 Ultra Kills.',icon:'💥',key:'ultras',goal:3},
  {id:'ultras-10',name:'Thunderlord',description:'Earn 10 Ultra Kills.',icon:'🌩️',key:'ultras',goal:10},
  {id:'jackpots-2',name:'Double Rampage',description:'Earn 2 Rampages.',icon:'👑',key:'jackpots',goal:2},
  {id:'jackpots-5',name:'Godlike',description:'Earn 5 Rampages.',icon:'⚡',key:'jackpots',goal:5},
  {id:'rounds-5',name:'Deca Squad',description:'Complete 5 rounds.',icon:'🏁',key:'rounds',goal:5},
  {id:'rounds-10',name:'Trailblazer',description:'Complete 10 rounds.',icon:'🗺️',key:'rounds',goal:10},
  {id:'rounds-25',name:'Realm Runner',description:'Complete 25 rounds.',icon:'🏅',key:'rounds',goal:25},
  {id:'streak-7',name:'Sevenfold',description:'Win 7 consecutive spins.',icon:'🔥',key:'streak',goal:7},
  {id:'artifacts-3',name:'Treasure Scout',description:'Discover 3 symbols.',icon:'💠',key:'artifacts',goal:3},
  {id:'bonuses-10',name:'Spin Collector',description:'Earn 10 bonus spins.',icon:'🎟',key:'bonuses',goal:10},
];
export function achievementProgress(stats) {
 return ACHIEVEMENTS.map(a=>({...a,progress:Math.min(a.goal,Math.max(0,Number(stats[a.key])||0)),unlocked:(Number(stats[a.key])||0)>=a.goal}));
}

// Stake settlement is purely virtual. Combo applies to the free base only; a pair
// returns the principal, a miss loses it, a triple awards the listed symbol multiple.
export function settleWager(wager,basePoints,comboMultiplier=1,realmMultiplier=1){
 if(!WAGER_OPTIONS.includes(wager)||![0,25,...SYMBOLS.map(s=>s.score)].includes(basePoints)||![1,2,3].includes(comboMultiplier)||![1,3,20,150,1250,10000,80000,250000].includes(realmMultiplier))throw new Error('Invalid wager settlement');
 const gross=wager*basePoints/25,profit=Math.max(0,gross-wager),lost=Math.max(0,wager-gross),free=basePoints*comboMultiplier*realmMultiplier;
 return {wager,wager_payout:gross,wager_profit:profit,wager_lost:lost,free_points:free,points:free+profit};
}
