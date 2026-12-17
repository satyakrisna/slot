// One-way lifetime progression. Only the ordinary base score scales;
// the independently disclosed stake payout table and outcome odds stay unchanged.
export const REALMS=[
 {points:0,title:'Wanderer',multiplier:1},
 {points:1000,title:'Spark',multiplier:3},
 {points:10000,title:'Adept',multiplier:20},
 {points:100000,title:'Guardian',multiplier:150},
 {points:1000000,title:'Sultan',multiplier:1250},
 {points:10000000,title:'Mythic',multiplier:10000},
 {points:100000000,title:'Ascendant',multiplier:80000},
 {points:500000000,title:'Immortal',multiplier:250000},
 {points:1000000000,title:'Dewa Tongkrongan',multiplier:250000}
];
export function realmAt(points){
 const index=REALMS.findLastIndex(r=>points>=r.points);
 const realm=REALMS[Math.max(0,index)];
 const next=REALMS[Math.max(0,index)+1]||null;
 return {...realm,next:next?.points??null,spinCost:300*realm.multiplier,charmCost:500*realm.multiplier,dailyPoints:1000*realm.multiplier};
}
export const REALM_COSMETICS=[
 {id:'jade',label:'Jade Guardian',award:'points-2500',requirement:'2.5K points',emblem:'❖'},
 {id:'tide',label:'Tidewalker',award:'ten-thousand',requirement:'10K points',emblem:'≋'},
 {id:'emberlord',label:'Emberlord',award:'points-50000',requirement:'50K points',emblem:'♨'},
 {id:'sakura',label:'Blossom',award:'points-250000',requirement:'250K points',emblem:'✿'},
 {id:'lunar',label:'Moon Oracle',award:'million',requirement:'1M points',emblem:'☾'},
 {id:'nebula',label:'Starweaver',award:'points-5000000',requirement:'5M points',emblem:'✦'},
 {id:'solar',label:'Sun King',award:'points-25000000',requirement:'25M points',emblem:'☀'},
 {id:'crystal-knight',label:'Crystal Knight',award:'hundred-million',requirement:'100M points',emblem:'◆'},
 {id:'obsidian',label:'Obsidian Sovereign',award:'points-500000000',requirement:'500M points',emblem:'♛'}
];
