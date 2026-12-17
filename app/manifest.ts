import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest {
 return {name:'Nyros Fortune Realm',short_name:'Nyros Festival',description:'Free festival arcade for friends. No real-money wagering.',start_url:'/',scope:'/',display:'standalone',background_color:'#29143d',theme_color:'#29143d',orientation:'portrait-primary',icons:[{src:'/icons/nyros-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/icons/nyros-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/icons/nyros-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
}
