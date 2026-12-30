import markup from './screen.html?raw';

export function GET(){
 return new Response(markup, {headers:{
  'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'no-cache',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff'
 }})
}
