import { Resvg } from '@resvg/resvg-js';
import { digest } from './catalog.mjs';
// usvg skips marker-only paths with no paint. Expand simple, unrotated markers
// in memory; preserve original files/checksums and never approximate curved paths.
export function normalizeMarkers(svg) {
  return svg.replace(/<path\b([^>]*marker-mid="url\(#([^)]*)\)"[^>]*)\/>/g,(original,attributes,id)=>{
    const marker=svg.match(new RegExp(`<marker\\b([^>]*\\bid="${id}"[^>]*)>([\\s\\S]*?)<\\/marker>`));
    const data=attributes.match(/\bd="([^"]*)"/)?.[1];
    if(!marker||!data||/viewBox|orient|refX|refY|markerUnits/.test(marker[1]))throw Error('Unsupported marker transform; review SVG before measuring');
    const tokens=data.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/g)||[];
    let x=0,y=0,sx=0,sy=0,command;const points=[];
    for(let i=0;i<tokens.length;){
      if(/^[a-zA-Z]$/.test(tokens[i]))command=tokens[i++];
      const relative=command===command.toLowerCase(),upper=command.toUpperCase();
      if(upper==='Z'){points.push([sx,sy]);command=null;continue;}
      if(!['M','L','H','V'].includes(upper))throw Error('Unsupported curved marker path');
      if(upper==='H'){x=(relative?x:0)+Number(tokens[i++]);}
      else if(upper==='V'){y=(relative?y:0)+Number(tokens[i++]);}
      else{x=(relative?x:0)+Number(tokens[i++]);y=(relative?y:0)+Number(tokens[i++]);}
      if(upper==='M'){sx=x;sy=y;command=relative?'l':'L';}
      points.push([x,y]);
    }
    return original+points.slice(1,-1).map(([px,py])=>`<g transform="translate(${px} ${py})">${marker[2]}</g>`).join('');
  });
}
export function colorClass(r,g,b) {
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
  if(max<48)return 'black';
  if(min>225&&delta<30)return 'white';
  if(max===0||delta/max<0.25)return 'neutral';
  let h=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
  h=(h*60+360)%360;
  if(h<18||h>=335)return 'red';
  if(h>=43&&h<75)return 'yellow';
  if(h>=75&&h<175)return 'green';
  if(h>=175&&h<265)return 'blue';
  return 'other';
}
export function flagMeasurements(svg,mask) {
  // No system fonts, external fetches, scripts or remote images are needed.
  if(/<(?:script|image|foreignObject)\b|(?:href|xlink:href)=["'](?:https?:|file:)/i.test(svg))throw Error('Flag SVG contains external/active content');
  const rendered=new Resvg(normalizeMarkers(svg),{fitTo:{mode:'width',value:640},font:{loadSystemFonts:false}}).render();
  const {pixels,width,height}=rendered;
  const counts={red:0,white:0,blue:0,green:0,yellow:0,black:0};let opaque=0,symbolPixels=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const at=(y*width+x)*4;if(pixels[at+3]<128)continue;opaque++;
    const color=colorClass(pixels[at],pixels[at+1],pixels[at+2]);
    if(color in counts)counts[color]++;
    if(mask&&color===mask.color&&mask.boxes.some(([bx,by,bw,bh])=>x>=bx/640*width&&x<(bx+bw)/640*width&&y>=by/480*height&&y<(by+bh)/480*height))symbolPixels++;
  }
  if(!opaque)throw Error('Empty rendered flag');
  const colors=Object.fromEntries(Object.entries(counts).map(([color,n])=>[color,n/opaque]));
  return {svg_sha256:digest(svg),width,height,opaque_pixels:opaque,colors,star_fraction:mask?symbolPixels/opaque:null,mask:mask||null};
}
export const areaAssociation=fraction=>Math.sqrt(Math.max(0,Math.min(1,fraction)));
