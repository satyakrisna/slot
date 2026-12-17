import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest {
 return {name:'Nyros Fortune Realm',short_name:'Nyros Festival',description:'Spin, collect relics and rise through the festival ranks.',start_url:'/',scope:'/',display:'standalone',background_color:'#0d2528',theme_color:'#0d2528',orientation:'portrait-primary',icons:[{src:'/icons/nyros-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/icons/nyros-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/icons/nyros-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
}
