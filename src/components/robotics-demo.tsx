"use client";

import { useEffect, useId, useRef, useState } from "react";
import SpongeContact from "./sponge-contact";
import RoboticsLoop from "./robotics-loop";

import styles from "./robotics-demo.module.css";

function Choices({items,value,choose}:{items:string[],value:number,choose:(n:number)=>void}){
  return <div className={styles.choices}>{items.map((item,i)=><button key={item} type="button" aria-pressed={value===i} onClick={()=>choose(i)}>{item}</button>)}</div>
}

// Interpolate the physical state so a second choice can interrupt a motion.
function useMotion(target:number, duration:number){
  const [value,set]=useState(target);
  const current=useRef(target);
  useEffect(()=>{
    const start=current.current;
    if(start===target)return;
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){
      current.current=target;set(target);return;
    }
    const time=performance.now();
    let id:number;
    function frame(now:number){
      const u=Math.min(1,Math.max(0,(now-time)/duration));
      current.current=start+(target-start)*u*u*(3-2*u);
      set(current.current);
      if(u<1)id=requestAnimationFrame(frame);
    }
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[target,duration]);
  return value;
}

function Pigments({id}:{id:string}){
  return <defs>
    <filter id={id} x="-10%" y="-15%" width="120%" height="130%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".047 .055" numOctaves="4" seed="19" result="wash"/>
      <feDisplacementMap in="SourceGraphic" in2="wash" scale="3.5" xChannelSelector="R" yChannelSelector="B" result="ink"/>
      <feTurbulence type="fractalNoise" baseFrequency=".53" numOctaves="3" result="grain"/>
      <feBlend in="wash" in2="grain" mode="multiply" result="raw"/>
      <feColorMatrix in="raw" type="matrix" values="0.42 0.36 0.18 0 0.23  0.42 0.36 0.18 0 0.22  0.42 0.36 0.18 0 0.21  0 0 0 0 0.65" result="texture"/>
      <feComposite in="texture" in2="ink" operator="in" result="masked"/>
      <feBlend in="ink" in2="masked" mode="soft-light"/>
    </filter>
    <linearGradient id={id+"steel"} x2="0.35" y2="1">
      <stop stopColor="#8499ae"/><stop offset=".27" stopColor="#d9dfe3"/><stop offset=".45" stopColor="#fff9ef"/><stop offset=".7" stopColor="#e2e4ea"/><stop offset="1" stopColor="#a1acbf"/>
    </linearGradient>
    <radialGradient id={id+"shadow"}><stop stopColor="#716490" stopOpacity=".42"/><stop offset="1" stopColor="#9387ac" stopOpacity="0"/></radialGradient>
  </defs>
}

function Coach(){
  const [stage,set]=useState(0);
  const id=useId();
  const steel=`url(#${id}steel)`;
  const t=useMotion(stage,850);
  const turn=Math.min(t,1)*1.72;
  const dx=70*Math.cos(turn), dy=62*Math.cos(turn)-97*Math.sin(turn);
  const lift=Math.max(0,t-1);
  return <>
    <Choices items={["Lid shut","Lid open","Disk packed"]} value={stage} choose={set}/>
    <svg viewBox="0 -22 560 280" className={styles.plot} role="img" aria-label="The chamber opens and its disk moves into a packing tray as the instruction changes.">
      <Pigments id={id}/>
      <g filter={`url(#${id})`} stroke="#494744" strokeWidth="1.35" strokeLinejoin="round">
        <ellipse cx="168" cy="192" rx="161" ry="49" stroke="none" fill={`url(#${id}shadow)`}/>
        <ellipse cx="409" cy="188" rx="115" ry="34" stroke="none" fill={`url(#${id}shadow)`}/>
        <path fill="#a1aec1" d="M37 128l70 62v39l-70-63z"/>
        <path fill={steel} d="M107 190l181-24v38l-181 25z"/>
        <path fill={steel} d="M37 128l181-24 70 62-181 24z"/>
        <ellipse cx="163" cy="147" rx="83" ry="31" fill="#52657a" transform="rotate(-5 163 147)"/>
        <ellipse cx="163" cy="151" rx="75" ry="24" fill="#9caaba" transform="rotate(-5 163 151)"/>
        <path d="M120 197l156-20m-129 20v18m4-18v18m4-19v18m4-18v18" fill="none" strokeWidth=".8"/>
        <path d="M320 156l121-16 51 40v12l-123 17-49-41z" fill="#b7c1c2"/>
        <path d="M320 156l121-16 51 40-123 17z" fill="#f9f4e8"/>
        <path d="M336 160l102-14 39 31-105 13z" fill="#c1c5cb"/>
        <g transform={`translate(${163+242*lift} ${147+21*lift-87*Math.sin(lift*Math.PI)}) rotate(-6)`}>
          <ellipse cy="6" rx="50" ry="19" fill="#927348"/>
          <ellipse rx="50" ry="19" fill="#efd19a"/>
          <ellipse rx="41" ry="15" fill="none"/><ellipse rx="13" ry="5" fill="#64656b"/>
        </g>
        <g transform="translate(37 128)">
          <path fill={steel} d={`M0 0l181-24 ${dx} ${dy} -181 24z`}/>
          <path fill="#839aaa" d={`M${dx} ${dy}l181-24v-6l-181 24z`}/>
          <path strokeWidth="5" stroke="#526978" d={`M${dx+63} ${dy-10}l49-7`}/>
          {[14,141].map(x=><path key={x} d={`M${x} ${-x*.132}l24-3`} stroke="#425460" strokeWidth="7"/>)}
        </g>
        <path d="M397 74l66-9 29 19-68 10z" fill="#d3efea"/>
        <path d="M397 74l27 20v12l-27-19z" fill="#66a294"/>
        <path d="M424 94l68-10v12l-68 10z" fill="#8fc9b9"/>
        {Array.from({length:21},(_,i)=><circle key={i} cx={410+i%7*8+Math.floor(i/7)*7} cy={76+Math.floor(i/7)*6-i%7} r={.6+i%3*.38} fill="#477f71" stroke="none"/>)}
      </g>
      <g fill="none" stroke="#674d36" strokeDasharray="3 4"><path d="M443 68q-6-19-34-24M450 193q0 25-32 29"/></g>
      <text x="357" y="40">Sponge</text><text x="348" y="239">Packing tray</text>
    </svg>
    <div className={styles.prompt} aria-live="polite">Coach to π0.5 <i key={stage}>“{["Open the lid","Remove the disk","Pick up the sponge"][stage]}”</i></div>
    <figcaption>Choose a scene. The coach updates the instruction while π0.5 controls the arms.</figcaption>
  </>
}

function Reach(){
  const [offset,set]=useState(54);
  const [adjust,toggle]=useState(1);
  const shift=useMotion(adjust*offset,450);
  const id=useId();
  const steel=`url(#${id}steel)`;
  const path=(x:number)=>`M94 193 C138 13 298 29 ${380+x} 154`;
  return <>
    <Choices items={["Replay the recording","Correct with vision"]} value={adjust} choose={toggle}/>
    <svg viewBox="0 0 540 246" className={styles.plot} role="img" aria-label="Overhead view of the recorded approach and adjusted grip.">
      <Pigments id={id}/>
      <g filter={`url(#${id})`} stroke="#504b44" strokeWidth="1.2">
        <ellipse cx="99" cy="209" rx="87" ry="26" fill={`url(#${id}shadow)`} stroke="none"/>
        <g transform="translate(94 193) rotate(30)">
          <path d="M-24 50v-65l13-13h22l13 13v65" fill={steel}/>
          <path d="M-22 26h44v12h-44z" fill="#396375"/>
          <circle r="25" fill={steel}/><circle r="17" fill="#5e8190"/><circle r="10" fill={steel}/>
          <path d="M-9-28v-9h18v9m-19-9h20" fill="#567282"/>
        </g>
        <ellipse cx={380+offset} cy="172" rx="48" ry="19" fill={`url(#${id}shadow)`} stroke="none"/>
        <g transform={`translate(${380+offset} 154)`}>
          <path d="M-29-15h58v37h-58z" fill="#66a294"/>
          <path d="M-29-20h58v37h-58z" fill="#afe2d4"/>
          {Array.from({length:49},(_,i)=><circle key={i} cx={(i*29%51)-25} cy={(i*13%31)-17} r={.55+i%4*.42} fill="#589988" stroke="#e9faf5" strokeWidth=".5"/>)}
        </g>
      </g>
      <path d={path(0)} fill="none" stroke="#907461" strokeWidth="1.8" strokeDasharray="5 5"/>
      <path d={path(shift)} fill="none" stroke="#15776c" strokeWidth="2.4" className={styles.travel}/>
      <path d="M346 170v-48h68v48" fill="none" stroke="#907461" strokeDasharray="4 4"/>
      <g transform={`translate(${380+shift} 154)`} filter={`url(#${id})`} stroke="#333f47" strokeWidth="1.3">
        <path d="M-40 17v-56h80v56h-9v-43h-62v43z" fill={steel}/>
        <path d="M-19-39v-26h38v26M-39 0h8v17h-8zm70 0h8v17h-8z" fill="#477687"/>
        <path d="M-21-55h42v-26l-9-8h-24l-9 8z" fill={steel}/>
        {[-34,34].map(x=><circle key={x} cx={x} cy="-33" r="3" fill="#435660"/>)}
      </g>
      <text x="150" y="39">Recorded path</text>
      <text x={380+offset} y="214" textAnchor="middle">Sponge</text>
    </svg>
    <label>Sponge offset <strong>{offset} mm</strong><input type="range" min="-68" max="68" value={offset} onChange={e=>set(+e.target.value)}/></label>
    <figcaption>{adjust?"The gripper shifts toward the sponge. The dashed outline marks the original grasp.":`The original target is ${Math.abs(offset)} mm from the sponge center.`} Illustrative path.</figcaption>
  </>
}
function Results({general}:{general:boolean}){
  const [test,set]=useState(0);
  const rows:[string,number,number][]=general?(test?[["Reach limit (Cap18)",97,102],["Added recovery",91,102]]:[["Reach limit (Cap18)",28,32],["Added recovery",31,32]]):
    [["Coached policy (P4)",3,10],["Mixed control (C7)",2,6],["Scripts (S8)",9,10],["Scripts with visual checks (S9)",10,10]];
  return <>
    {general && <Choices items={["Mixed layouts","Matched trials"]} value={test} choose={set}/>}
    <div aria-live="polite">
      {general ? test ?
        "Communication errors cut the larger evaluation short. We counted the 102 trials with results for both controllers." :
        "We tested 24 fresh layouts and eight previous failures. Recovery finished 23 of 24 fresh runs and all eight difficult runs. The baseline finished all 24 fresh runs and four difficult runs." :
        "We compared learned motion, a mix of learned and scripted skills, and two fully scripted controllers. Only six hybrid evaluations finished. The other systems ran on the same ten layouts."}
      {rows.map(([label,n,total])=><div className={styles.bar} key={label}><span>{label}</span><div><i style={{width:n/total*100+"%"}}/></div><strong>{n}/{total}</strong></div>)}
    </div>
    <figcaption>Each bar shows the share of runs that earned all 13 points.</figcaption>
  </>
}

export default function RoboticsDemo({name}:{name:string}){
  if(["learn","planning","motion","pressure","recovery","geometry"].includes(name))return <RoboticsLoop name={name}/>;
  if(name==="wipe")return <Wipe/>;
  return <figure className={styles.demo}>
    {name==="coach"?<Coach/>:name==="script"?<Reach/>:name==="contact"?<SpongeContact/>:<>
      <div className={styles.title}>{name==="scores"?"Who controls the arms?":"How often did each controller finish the task?"}</div>
      <Results general={name==="general"}/>
    </>}
  </figure>
}
// Jaw readings at 10-step intervals, steps 2500–3150. Video starts at 50 s and runs at half speed.
const jaws = [[1.187, 1.185, 1.188, 1.186, 1.189, 1.189, 1.19, 1.189, 1.188, 1.188, 1.19, 1.189, 1.188, 1.188, 1.193, 1.196, 1.195, 1.197, 1.194, 1.195, 1.196, 1.196, 1.196, 1.211, 1.2, 1.197, 1.195, 1.192, 1.221, 1.2, 1.193, 1.216, 1.204, 1.192, 1.21, 1.185, 1.195, 1.198, 1.197, 1.199, 1.195, 0.952, 0.001, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.731, 1.609, 1.609, 1.609, 1.607, 1.607, 1.607, 1.609, 1.609, 1.609, 1.609, 1.609, 1.61, 1.61, 1.61, 1.61], [1.202, 1.21, 1.209, 1.207, 1.206, 1.206, 1.206, 1.206, 1.204, 1.206, 1.208, 1.218, 1.21, 1.213, 1.207, 1.204, 1.206, 1.205, 1.205, 1.205, 1.205, 1.205, 1.205, 1.479, 1.703, 0.972, 0.001, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.0, -0.0, -0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.731, 1.608, 1.605, 1.606, 1.608, 1.608, 1.606, 1.606, 1.606, 1.606, 1.606, 1.606, 1.609, 1.61, 1.609, 1.61]];

function Wipe(){
  const [seconds,setSeconds]=useState(0);
  const index=Math.min(65,Math.round(seconds/0.4));
  return <figure className={styles.demo}>

    <div className={styles.title}>Both wipes earned the point</div>
    <video controls playsInline preload="metadata" poster="/blog-media/robotics/wipe-comparison.jpg"
      src="/blog-media/robotics/wipe-comparison.mp4" onTimeUpdate={e=>setSeconds(e.currentTarget.currentTime)}/>
    <div className={styles.traces}>{jaws.map((values,i)=>
      <div key={i}>
        <strong>{i?"Early drop":"Retained"} · {values[index].toFixed(2)}</strong>
        <svg viewBox="-4 -4 268 80" aria-label="Gripper joint reading over time">
          <path d="M0 0V68H260" fill="none" stroke="#b5c6c7"/>
          <polyline points={values.map((v,j)=>[j*4,68-v*40].join(",")).join(" ")} fill="none" stroke={i?"#bb6026":"#11796f"} strokeWidth="3"/>
          <path d={`M${seconds*10} 0v68`} stroke="#233d57" strokeWidth="2"/>
          <circle cx={index*4} cy={68-values[index]*40} r="4" fill="#233d57"/>
        </svg>
      </div>)}</div>
    <figcaption>Two runs of the reach-limited controller (Cap18) at half speed. Scrub to 54.6 simulated seconds. On the right, the jaw reading spikes as the sponge slips. On the left, it stays steady until the planned release. We sampled jaw position every 0.2 simulated seconds.</figcaption>
  </figure>
}
