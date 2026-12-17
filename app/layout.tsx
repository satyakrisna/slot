import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'Nyros • Fortune Realm',description:'Discover the treasures of a moonlit world. A free fantasy arcade game for friends.'};
export const viewport: Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#091127'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
