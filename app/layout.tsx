import type { Metadata, Viewport } from 'next';
import './globals.css';
import './premium.css';
export const metadata: Metadata = {title:'Nyros • Fortune Realm',description:'Nyros Festival — a free arcade for friends, with original Indonesian-inspired humor.',manifest:'/manifest.webmanifest',icons:{icon:'/icons/nyros-192.png',apple:'/icons/nyros-192.png'},appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'Nyros Festival'}};
export const viewport: Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#0d2528'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
