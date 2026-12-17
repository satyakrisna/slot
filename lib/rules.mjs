export const SYMBOLS = [
  {id:'moon',name:'Moonstone',score:100,icon:'🌙',description:'A fragment of the old moon.'},
  {id:'feather',name:'Raven Feather',score:150,icon:'🪶',description:'A messenger from the midnight woods.'},
  {id:'orb',name:'Arcane Orb',score:300,icon:'🔮',description:'A vessel of quiet starlight.'},
  {id:'relic',name:'Ancient Relic',score:500,icon:'📖',description:'A record of forgotten realms.'},
  {id:'crystal',name:'Star Crystal',score:750,icon:'💎',description:'A rare light from the astral sanctuary.'},
  {id:'seal',name:'Nyros Seal',score:1000,icon:'🐈‍⬛',description:'The guardian’s personal mark.'}
];
export const TURNS = 10;
export function scoreGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 9 || grid.some(s=>!SYMBOLS.some(x=>x.id===s))) throw new Error('Invalid grid');
  const [a,b,c]=grid.slice(3,6);
  if(a===b&&b===c) return {points:SYMBOLS.find(s=>s.id===a).score,match:'triple',artifact:a};
  if(a===b||b===c||a===c) return {points:25,match:'pair',artifact:null};
  return {points:0,match:'none',artifact:null};
}
