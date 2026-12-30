import { useId, useRef, useState, createContext, useContext } from "react";
import styles from "./robotics-loop.module.css";

const captions = {
  geometry: "Proposed controller. Geometry sets the next target, grasp feedback determines when to advance, and the reach limit stays active during wiping.",
  learn: "In this example, the robot executes five of the 50 predicted actions. At 50 Hz, it receives a new observation after 100 milliseconds.",
  planning: "Molmo3 runs at stage checks. Between checks, π0.5 keeps the current instruction and replans from live observations.",
  motion: "Compare the initial reach with a later wipe. Both scripts send hand targets to the same simulator controller, which solves for arm motion using the current joint angles.",
  pressure: "Steps 7–9 add grip monitoring and reach limits to the scripted wipe. Compare the near wall with the two outcomes of the wrist-camera check.",
  recovery: "Experimental floor recovery. A warning can interrupt the stroke while the sponge is supported. This branch was evaluated against the reach-limited controller (Cap18)."
};

type Name=keyof typeof captions;
const pigments={sensor:"#cedfe9",model:"#dfd2ee",control:"#fae5be",sim:"#cce4da"};
type Tone=keyof typeof pigments;

const Walk=createContext<{steps:Step[],active:number}>({steps:[],active:-1});
function Block({x,y,title,sub,tone="sensor",w=158}:{x:number,y:number,title:string,sub:string,tone?:Tone,w?:number}){
  const {steps,active}=useContext(Walk);
  const n=steps.findIndex(step=>step[0]===title);
  const selected=n>=0&&n===active;
  return <g opacity={n<0?0.38:1} transform={`translate(${x} ${y})`}>
    <rect x={-w/2} y="-30" width={w} height="60" fill={pigments[tone]} className={styles.wash}/>
    <rect x={-w/2} y="-30" width={w} height="60" stroke={selected?"#076455":"#52616a"} strokeWidth={selected?2.7:.95} fill="none"/>
    {n>=0&&<g transform={`translate(${-w/2+8} -26)`}>
      <circle r="10" fill={selected?"#076455":"#344756"}/>
      <text y="4.5" fontSize="13" fill="white">{n+1}</text>
    </g>}
    <text y="-4" fontSize="16" fontWeight="600">{title}</text>
    <text y="17" fontSize="14" fontStyle="italic">{sub}</text>
  </g>
}

function Note({x,y,children}:{x:number,y:number,children:string}){
  return <text x={x} y={y} className={styles.note}>{children}</text>
}

type Step = [string,string,Tone,string];

const options:Record<Name,string[]>={
  geometry:[],
  learn:[],
  planning:["Stage check","Between checks"],
  motion:["Sponge pickup","Wipe"],
  pressure:["Near wall","Far wall · gated","Far wall · default"],
  recovery:["Slip warning","No warning"]
};

function sequence(name:Name,mode:number):Step[]{
  const observe:Step=["Observe","3 views + joints","sensor","Read the head and wrist cameras together with the robot’s current joint positions."];
  if(name==="geometry")return [
    observe,
    ["Scene geometry","Object + wall poses","sensor","Project the sponge outline onto the table and locate the chamber walls in the same coordinate frame."],
    ["Task state","Reach, lift or wipe","control","Use the last grasp check to choose a skill. If the sponge is still on the table, update the reach before trying to lift."],
    ["Geometric goal","Pose + clearance","control","Place the fingertips on either side of the estimated sponge center, leaving room to approach from above."],
    ["Motion planner","Direct path","control","Plan a short path from the current wrist pose to the goal while clearing the tray and chamber rim."],
    ["Visual servoing","Correct alignment","sensor","Use the wrist view to refine the hand target as the fingers approach. Close once the sponge is aligned."],
    ["Reach limit","During wiping","control","During a wipe, limit inward travel using the measured wrist position. Pass pickup targets through unchanged."],
    ["Execute","Arm + gripper","sim","Send the adjusted hand pose and gripper command to the simulator’s joint controller."],
    ["Verify grasp","Advance or retry","sensor","Update the task state from the wrist image and finger separation. A confirmed lift lets the next cycle begin wiping."]
  ];
  const policy:Step=["π0.5","Predict 50 actions","model","Combine the observation and instruction to predict the next second of arm, base and gripper commands."];
  const execute:Step=["Execute","First k actions","sim","With k = 5, the simulator advances 100 ms before the next prediction. The remaining 45 actions are discarded in this example."];
  if(name==="learn")return [observe,["Task instruction","Language input","sensor","The same maintenance instruction accompanies each new observation."],policy,["Action buffer","Select actions 1…k","control","Take the first k actions from the prediction. Changing k changes the feedback interval without changing the trained model."],execute];
  if(name==="planning")return [
    observe,
    ...(mode===0?[
      ["Camera frames","Stage views","sensor","For the lid, pair the initial and current head views. For pickup, use the current head and right wrist views."],
      ["Molmo3","Stage complete?","model","The visual judge compares those images to decide whether the current stage looks complete."],
      ["Stage index s","Keep s or advance","control","Apply the stage rule before advancing. Sponge pickup requires both a positive answer and a gripper reading consistent with a grasp."]
    ] as Step[]:[["Stage index s","Keep s or advance","control","Between checks the coach reuses the existing instruction, bypassing the visual judge."] as Step]),
    policy,execute
  ];
  const pickup=name==="motion" && mode===0;
  const contact=name!=="motion";
  const floor=name==="recovery";
  const steps:Step[]=[
    ["Observe","RGB · joints · jaws","sensor","Read fresh images, joint angles, wrist poses and jaw positions. The controller also retains the active skill and its position in the recording."],
    ["Visual check","Live vs. reference","model","At scheduled checks, compare the camera view with expert examples. On an ordinary control tick, reuse the latest decision."],
    ["Select skill",pickup?"Sponge pickup":floor?"Floor wipe":name==="motion"?"Wall wipe":mode?"Far wall":"Near wall","control","The supervisor keeps track of opening, extraction, packing, cleaning, replacement and closing. It selects a script and can route a failed attempt to a retry."],
    pickup?["Camera pose","Joints → camera pose","sensor","Before pickup, forward kinematics gives the head camera pose. The wiping controller carries the resulting grasp forward rather than locating the sponge on the table again."]:["Grasp state","From pickup","sensor","The earlier pickup used camera geometry and a fitted sponge rectangle. Once the sponge is held, the table estimate no longer tells us where its edge is."],
    pickup?["Locate sponge","Mask → center + yaw","control","OpenCV isolates the sponge outline. Project its pixels onto the working plane, fit a rectangle and check that successive estimates agree. This estimate is made during pickup."]:["Motion index","Time → path sample","control","Map elapsed service time to the current index in the recorded motion. A retry can interrupt this sequence, so the index is local to the active skill."],
    ["Reference path",pickup?"Align reach to pose":"Sample wipe path","control",pickup?"Shift the recorded approach toward the estimated sponge position and align the fingers with its orientation. Keep the recorded timing of closure.":"Retrieve both wrist positions and orientations from the reference path. These are the nominal hand targets before any correction."]
  ];
  if(contact){
    steps.push(["Grip monitor","Jaw state + phase","sensor","During monitored portions of the wipe, 12 consecutive lost-grip samples can interrupt the motion and hand control to recovery. This example follows a retained grip."]);
    if(floor)steps.push(
      ["Slip detector","Jaw history","model","Check recent jaw readings during the floor stroke. An early warning can arrive before the normal lost-grip check would fire."],
      [mode?"Continue":"Regrasp",mode?"Keep original grip":"Support · open · close","control",mode?"Without a warning, keep the planned floor stroke and the existing grip.":"With a warning, use the floor to support the sponge, loosen the fingers and close them again before resuming. This intervention spans multiple control ticks."]);
    else if(mode===0)steps.push(
      ["Near-wall entry","Wrist Y + jaw","sensor","During the near-wall interval, save the measured wrist Y position at entry with a valid grip. The nominal allowance is 8 mm."],
      ["Limit reach","5 mm or 8 mm","control","At motion index 972 a valid jaw reading of at least 1.20 selects the tighter 5 mm allowance. Otherwise keep 8 mm. Gradually subtract excess inward travel from the target."]);
    else steps.push(
      ["Transfer check",mode===1?"5 matching frames":"Gate inactive","sensor","During indices 1000–1040, check the upper center of the right wrist image. The gate requires five consecutive frames with mint pixels covering over 80% of every sampled row."],
      [mode===1?"Smooth + limit":"Pass through",mode===1?"Wrist Y + 18 mm":"Keep planned reach","control",mode===1?"Try smoothing the transfer over 13 neighboring reference samples, rejecting shifts over 20 mm. At index 1304, anchor the far-wall limit 18 mm beyond measured wrist Y and ramp in relief.":"Without five consecutive matches, the script uses its original transfer and far-wall reach. No camera-triggered limit is added."]);
  }
  steps.push(
    ["Policy output","Pose · grip · base","control","Send target hand positions and orientations, gripper commands and base commands through the same simulator interface used by the learned policy."],
    ["Simulator IK","Damped least squares","sim","The Galbot arm controller uses measured joint angles and the Jacobian to turn the hand pose error into a joint update. Gripper and base commands follow their own controls."],
    ["Physics step","Advance 20 ms","sim","Apply the commands and read the resulting robot state and images. On the next tick, the supervisor continues from the current skill and motion index."]);
  return steps;
}

function ScriptCircuit({steps,active}:{steps:Step[],active:number}){
  const rows=steps.length/3;
  const bottom=rows*105+9;
  const xy=(i:number)=>[100+200*(Math.floor(i/3)%2?2-i%3:i%3),48+105*Math.floor(i/3)];
  return <>
    {steps.map(([title,sub,tone],i)=>{
      const [x,y]=xy(i);
      const [nx,ny]=xy(i+1);
      const sign=Math.sign(nx-x);
      return <g key={title}>
        <Block x={x} y={y} title={title} sub={sub} tone={tone}/>
        {i<steps.length-1&&<path d={x===nx?`M${x} ${y+30}V${ny-31}`:`M${x+79*sign} ${y}H${nx-80*sign}`} stroke={i===active?"#117565":"#47535a"} strokeWidth={i===active?2.2:1.35} markerEnd="var(--tip)"/>}
      </g>
    })}
    <path d={`M${rows%2?500:100} ${bottom-36}V${bottom-12}H6V48H20`} fill="none" stroke="#137567" strokeWidth="1.5" strokeDasharray="5 3" markerEnd="var(--back)"/>
    <Note x={rows%2?300:285} y={bottom+7}>{rows%2?"Next tick · camera images and measured state":"Next tick · camera images and measured state"}</Note>
    <Note x={500} y={101}>Active skill</Note>
    <Note x={100} y={206}>{rows===3?"Hand target":"Planned pose"}</Note>
    {rows===4&&<Note x={500} y={311}>Adjusted target</Note>}
  </>
}

function Circuit({name,steps,active}:{name:Name,steps:Step[],active:number}){
  const id=useId().replace(/[^a-zA-Z0-9]/g,"");
  function wire(d:string,feedback=false){
    return <path d={d} stroke={feedback?"#137567":"#3d4754"} strokeWidth="1.45" strokeDasharray={feedback?"5 3":undefined} fill="none" markerEnd={`url(#${id}${feedback?"back":"tip"})`}/>
  }
  return <Walk.Provider value={{steps,active}}><svg viewBox={steps.length>=9?`0 0 600 ${steps.length*35+34}`:"0 0 600 305"} role="img" aria-label={captions[name]} style={{"--tip":`url(#${id}tip)`,"--back":`url(#${id}back)`,"--pigment":`url(#${id}paint)`} as React.CSSProperties}>
    <defs>
      {["tip","back"].map((key,i)=><marker key={key} id={id+key} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8L2 4Z" fill={i?"#137567":"#3d4754"}/></marker>)}
      <filter id={id+"paint"} x="-10%" y="-20%" width="120%" height="140%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="4" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="10" xChannelSelector="R" yChannelSelector="G" result="paint"/>
        <feColorMatrix in="noise" type="saturate" values="0"/>
        <feComposite in2="paint" operator="in"/>
        <feBlend in2="paint" mode="soft-light"/>
      </filter>
    </defs>
    {name==="learn"&&<>
      <Block x={100} y={62} title="Observe" sub="3 views + joints"/>
      <Block x={300} y={62} title="π0.5" sub="Predict 50 actions" tone="model"/>
      <Block x={500} y={62} title="Action buffer" sub="Keep actions 1…k" tone="control"/>
      <Block x={300} y={196} title="Task instruction" sub="Language input"/>
      <Block x={500} y={196} title="Execute" sub="First k actions" tone="sim"/>
      {wire("M179 62H220")}{wire("M379 62H420")}{wire("M300 166V93")}{wire("M500 92V165")}
      <Note x={500} y={133}>20 ms per step</Note>
      {wire("M500 226V270H6V62H20",true)}
      <Note x={300} y={275}>Updated images and joint readings</Note>
      <g transform="translate(25 175)">
        {Array.from({length:50},(_,i)=><rect key={i} x={i%25*6} y={Math.floor(i/25)*17} width="4" height="14" fill={i<5?"#167567":"#d5dbde"}/>)}
        <Note x={74} y={53}>Example · k = 5</Note>
      </g>
    </>}
    {name==="planning"&&<>
      <Block x={100} y={55} title="Camera frames" sub="Stage views"/>
      <Block x={300} y={55} title="Molmo3" sub="Stage complete?" tone="model"/>
      <Block x={500} y={55} title="Stage index s" sub={steps.length===4?"Reuse instruction":"Keep s or advance"} tone="control"/>
      <Block x={100} y={199} title="Observe" sub="Live views + joints"/>
      <Block x={300} y={199} title="π0.5" sub="Predict motion" tone="model"/>
      <Block x={500} y={199} title="Execute" sub="First k actions" tone="sim"/>
      {steps.length===6&&<>{wire("M179 55H220")}{wire("M379 55H420")}{wire("M100 169V86")}</>}
      {wire("M500 85V129H300V168")}{wire("M179 199H220")}{wire("M379 199H420")}
      <Note x={100} y={132}>{steps.length===6?"At checkpoints":"Check skipped"}</Note><Note x={400} y={134}>instruction[s]</Note>
      {wire("M500 229V271H100V230",true)}<Note x={300} y={276}>After each action chunk</Note>
    </>}
    {steps.length>=9&&<ScriptCircuit steps={steps} active={active}/>}
  </svg></Walk.Provider>
}

export default function RoboticsLoop({name}:{name:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [mode,setMode]=useState(0);
  const [index,setIndex]=useState(-1);
  if(!(name in captions))return null;
  const key=name as Name;
  const steps=sequence(key,mode);
  const controls=<>
    {options[key].length>0&&<div className={styles.scenarios}>{options[key].map((label,i)=>
      <button type="button" key={label} aria-pressed={i===mode} onClick={()=>{setMode(i);setIndex(-1)}}>{label}</button>)}</div>}
  </>;
  const nav=<div className={styles.nav}>
    <button type="button" disabled={index<0} onClick={()=>setIndex(index-1)}>{index===0?"Overview":"← Back"}</button>
    <span>{index<0?`${steps.length} steps`:`${index+1} / ${steps.length}`}</span>
    <button type="button" onClick={()=>setIndex(index===steps.length-1?-1:index+1)}>{index<0?"Step through →":index===steps.length-1?"Overview ↺":"Next →"}</button>
  </div>
  const explanation=<div className={styles.explain} aria-live="polite">{index<0?captions[key]:<><strong>{steps[index][0]}</strong><br/>{steps[index][3]}</>}</div>;
  const diagram=<Circuit name={key} steps={steps} active={index}/>;
  return <figure className={styles.loop}>
    {controls}
    <button type="button" className={styles.enlarge} aria-label="Enlarge control diagram" onClick={()=>dialog.current?.showModal()}>{diagram}</button>
    {nav}{explanation}
    <dialog ref={dialog} aria-label="Control diagram" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <form method="dialog"><button>Close ×</button></form>
      {controls}
      <div className={styles.viewport}>{diagram}</div>
      {nav}{explanation}
    </dialog>
  </figure>
}
