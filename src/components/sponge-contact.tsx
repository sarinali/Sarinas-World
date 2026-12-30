"use client";

import { memo, useEffect, useId, useState } from "react";
import styles from "./sponge-contact.module.css";

const wall = 457;
const ink = "#304959";
const teal = "#136e68";
const sienna = "#a34426";

// Fixed scattering keeps the pores attached to the sponge as it turns.
const Sponge = memo(function Sponge({id}:{id:string}) {
  return <g>
    <rect x="-100" y="-53" width="200" height="106" fill={`url(#${id}-mint)`} stroke="#426f68" strokeWidth="1.6"/>
    <path d="M-98 -51Q-69 -40 -43 -47T20 -43T98 -49L99 -52H-98Z M-100 20 Q-60 45 -15 35T78 33L99 10V52H-100Z" fill="#579687" opacity=".2"/>
    <path d="M-100 49L-99 -52L30 -51M-93 -46Q-55 -51 -31 -47" stroke="#eefaf6" strokeWidth="2.6" fill="none" opacity=".8"/>
    {Array.from({length:142},(_,i)=>{
      const x = -94 + ((i*73+i*i*7)%189);
      const y = -47 + ((i*89+i*i*3)%95);
      const r = i%7===0?3.4:i%3===0?1.9:.95;
      return <g key={i} transform={`translate(${x} ${y}) rotate(${i*29}) scale(${r})`}>
        <path d="M-1 0Q-1 -1.2 .3 -.97Q1.6 -.62 .93 .49Q-.18 1.7 -1 0" fill="#488579" opacity={.23+(i%4)*.1}/>
        <path d="M-.89 .6Q.12 1.56 .94 .44" fill="none" stroke="#ecfaf6" strokeWidth=".49"/>
      </g>;
    })}
    <rect x="-100" y="-53" width="200" height="106" filter={`url(#${id}-grain)`} opacity=".36" style={{mixBlendMode:"multiply"}}/>
    <path d="M-99 -53L-1 -54L99 -52L101 15L100 52L32 54L-98 53Z" fill="none" stroke="#915317" strokeWidth=".9"/>
  </g>;
});

function Screw({x,y}:{x:number;y:number}){
  return <g transform={`translate(${x} ${y})`}>
    <circle r="5" fill="#dae3e2" strokeWidth="1.2"/>
    <path d="M-2 2L2 -2" strokeWidth="1.5"/>
  </g>
}

export default function SpongeContact(){
  const id=useId().replace(/:/g,"");
  const [depth,setDepth]=useState(14);
  const [angle,setAngle]=useState(12);
  const [[d,a],draw]=useState([depth,angle]);
  useEffect(()=>{
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      draw([depth,angle]);
      return;
    }
    let frame=0;
    let start=0;
    const tick=(now:number)=>{
      if(!start) start=now;
      const p=Math.min(1,(now-start)/220);
      draw(([x,y])=>p===1?[depth,angle]:[x+(depth-x)*p,y+(angle-y)*p]);
      if(p<1) frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[angle,depth]);
  // Top view, 4 SVG units per mm. Only the projection of the uncompressed block is drawn.
  const center=381-d*4;
  const radians=a*Math.PI/180;
  const edge=center+100*Math.cos(radians)+53*Math.abs(Math.sin(radians));
  const gap=(wall-edge)/4;
  const touch=Math.abs(gap)<.05;
  const color=gap<0&&!touch?sienna:teal;
  const reading=touch?"Just touching":Math.abs(gap).toFixed(1)+(gap>0?" mm gap":" mm overlap");
  const pose=`translate(${center} 148) rotate(${a})`;
  return <div className={styles.study}>
    <svg viewBox="0 0 570 284" role="img" aria-label={`Fixed gripper holding a sponge beside a chamber wall. ${reading}.`}>
      <defs>
        <linearGradient id={id+"-mint"} x1="0" x2=".3" y2="1">
          <stop stopColor="#d3efea"/><stop offset=".46" stopColor="#87c9b8"/><stop offset=".81" stopColor="#ace2d3"/><stop offset="1" stopColor="#66a294"/>
        </linearGradient>
        <linearGradient id={id+"-steel"} x2=".08" y2="1">
          <stop stopColor="#e5eeeb"/><stop offset=".32" stopColor="#aec5ca"/><stop offset=".78" stopColor="#6d8b9b"/><stop offset="1" stopColor="#496879"/>
        </linearGradient>
        <filter id={id+"-grain"} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".15" numOctaves="4" seed="17"/>
          <feColorMatrix type="saturate" values="0"/>
        </filter>
        <pattern id={id+"-hatch"} width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 9L9 0" stroke={ink} strokeWidth=".7" opacity=".55"/>
        </pattern>
        <clipPath id={id+"-wall"}><rect x={wall} y="40" width="50" height="215"/></clipPath>
      </defs>
      <path d="M457 39L501 34L503 210L499 254L457 257Z" fill="#aebfbd" opacity=".4"/>
      <path d="M457 35H500V255H457Z" fill={`url(#${id}-hatch)`}/>
      <path d="M455 35L458 112L456 251" stroke="#6e8283" opacity=".5" strokeWidth="2" fill="none"/>
      <path d="M134 148L224 118L332 118L344 128V168L331 176H234L134 157Z" stroke={ink} strokeWidth="1.8" fill="#708990"/>
      <g transform={pose}><Sponge id={id}/></g>
      <g clipPath={`url(#${id}-wall)`}>
        <rect transform={pose} x="-100" y="-53" width="200" height="106" fill="#b33e1e" opacity=".69"/>
      </g>
      <path d="M457 34V255" stroke={ink} strokeWidth="2.2" fill="none"/>
      <g stroke={ink} strokeWidth="1.7" strokeLinejoin="round" fill={`url(#${id}-steel)`}>
        <path d="M9 109L56 107L85 114V183L55 189L9 187"/>
        <path d="M57 106L63 99L80 100L84 106V190L79 197H61L57 188Z"/>
        <path d="M83 101L133 100L159 118V177L134 195L83 194Z"/>
        <path d="M86 116L122 115L144 129V167L123 182H86Z" fill="#385669"/>
        <path d="M114 127L159 117L242 124L258 141V166L150 177L112 166Z"/>
        <path d="M145 176L211 162L253 162V168Z" fill="#486173"/>
        <path d="M236 124L248 119L349 118L358 125L359 170L351 177L246 176L235 166Z"/>
        <path d="M243 157L357 155V169L350 175L248 175Z" fill="#577384"/>
        <path d="M251 125L341 125L348 132V147H247V130Z" fill="#d7e1de"/>
        <path d="M11 115L54 113M67 105L68 186M95 107L127 106M145 132L217 135M257 123L341 122" stroke="#fff" opacity=".8" fill="none" strokeWidth="3"/>
        <path d="M152 146L223 144M151 151L223 149M151 156L212 154" fill="none" strokeWidth="1" opacity=".6"/>
        <Screw x={128} y={147}/><Screw x={266} y={136}/><Screw x={330} y={136}/>
        <path d="M290 131H309M290 137H309M290 143H309" strokeWidth="1.1"/>
      </g>
      <g stroke={color} strokeWidth="1.7" fill="none">
        <path d={`M${edge} 42V${a<0?184:120}M457 40V55`} strokeDasharray="4 4"/>
        <path d={`M${edge} 49H457M${edge-4} 54l8-10M453 54l8-10`}/>
      </g>
      <g fontSize="20" fontFamily="Georgia,serif" fontStyle="italic" fill={ink}>
        <text x="447" y="27" fill={color} textAnchor="middle">{reading}</text>
        <text x="20" y="54">Fixed wrist</text>
        <path d="M91 62L105 92M242 233L276 185" fill="none" stroke={ink} strokeWidth="1.25"/>
        <text x="200" y="255" textAnchor="middle">Gripper</text>
        <text x="516" y="151">Wall</text>
      </g>
    </svg>
    <div className={styles.controls}>
      <label>Grip depth <output>{depth} mm</output>
        <input type="range" min="0" max="20" step=".5" value={depth} aria-label="Grip depth" aria-valuetext={depth+" millimetres"} onChange={e=>setDepth(+e.target.value)}/>
      </label>
      <label>Rotation <output>{angle}°</output>
        <input type="range" min="-25" max="25" value={angle} aria-label="Rotation" aria-valuetext={angle+" degrees"} onChange={e=>setAngle(+e.target.value)}/>
      </label>
    </div>
    <div className={styles.note}>Keep the wrist still and turn the sponge. <span aria-live="polite" style={{color}}>{reading}.</span> Rust marks the part that would have to compress or shift.</div>
  </div>;
}
