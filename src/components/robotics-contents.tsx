"use client";

import { useEffect, useRef, useState } from "react";

const sections = [
  ["introduction", "Introduction"],
  ["vla", "VLA policy"],
  ["coach", "Visual coach"],
  ["scripts", "Scripted control"],
  ["contact", "Contact control"],
  ["next-steps", "Next Steps"],
  ["references", "References"],
];

export default function RoboticsContents() {
  const [current, setCurrent] = useState(0);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const targets = sections.map(([id]) => document.getElementById(id));
    function update() {
      const line = (nav.current?.offsetHeight ?? 0) + 28;
      let active = 0;
      targets.forEach((target, index) => {
        if (target && target.getBoundingClientRect().top <= line) active = index;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2)
        active = targets.length - 1;
      setCurrent(active);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function goToSection(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    target.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }

  return <nav ref={nav} className="robot-contents" aria-label="Article contents">
    <div className="robot-contents-inner">
    <span>ECM 2027<br/>Contents</span>
    <div>{sections.map(([id, label], i) =>
      <a key={id} href={`#${id}`} onClick={event => goToSection(event,id)} aria-current={current === i ? "location" : undefined}>{label}</a>
    )}</div>
    </div>
  </nav>;
}
