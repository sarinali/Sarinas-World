"use client";

import { useEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";

const size = 90;
const height = 53;
type Surface = { left: number; right: number; top: number; heading: boolean };

function measure(main: HTMLElement) {
  const surfaces: Surface[] = [];
  function add(rect: DOMRect, inset = 0, heading = false) {
    if (rect.width < 2 || !rect.height) return;
    surfaces.push({
      left: rect.left,
      right: rect.right,
      top: rect.top + window.scrollY + inset,
      heading,
    });
  }

  // Each wrapped line has its own edge. Keep the original text nodes intact.
  const range = document.createRange();
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (
      !node.textContent?.trim() ||
      node.parentElement?.closest("script,style,svg,[hidden]")
    )
      continue;
    range.selectNodeContents(node);
    const heading = !!node.parentElement?.closest("h1");
    for (const rect of range.getClientRects())
      add(rect, rect.height * 0.16, heading);
  }
  main
    .querySelectorAll(
      ".blog-card, .blog-cover, img, svg, button:not([data-credit]), hr",
    )
    .forEach((el) => {
      add(el.getBoundingClientRect());
    });
  return surfaces.sort((a, b) => a.top - b.top);
}

export default function Fresno() {
  const [open, setOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sprite = ref.current!;
    const tag = nameRef.current!;
    const canvas = sprite.querySelector("canvas")!;
    let model:
      ReturnType<typeof import("./felt/model").createChili> | undefined;
    const controller = new AbortController();
    const { signal } = controller;
    async function loadModel() {
      if (reduced.matches || model || signal.aborted) return;
      try {
        const [{ createChili }, data] = await Promise.all([
          import("./felt/model"),
          fetch("/fresno/chili.bin", { signal }).then((response) =>
            response.arrayBuffer(),
          ),
        ]);
        if (signal.aborted || model) return;
        model = createChili(canvas, data);
      } catch {
        // The pre-rendered walk cycle also works on devices without WebGL.
      }
    }
    let pointer: { x: number; y: number } | undefined;
    function track(e: PointerEvent) {
      if (e.pointerType !== "touch") pointer = { x: e.clientX, y: e.clientY };
    }
    window.addEventListener("pointermove", track, { signal });
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        pointer = undefined;
      },
      { signal },
    );
    let name = "";
    function rename() {
      setOpen(false);
      tag.hidden = false;
      tag.readOnly = false;
      tag.focus({ preventScroll: true });
      tag.select();
    }
    function finishName() {
      name = tag.value.trim();
      tag.value = name;
      tag.readOnly = true;
      tag.hidden = !name;
      sprite.setAttribute(
        "aria-label",
        "Pet " + (name || "Fresno") + " the chili",
      );
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") tag.value = name;
      if (e.key === "Enter" || e.key === "Escape") tag.blur();
    }
    sprite.addEventListener("dblclick", rename);
    tag.addEventListener("blur", finishName);
    tag.addEventListener("keydown", key);
    const main = sprite.closest("main")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const shadow = sprite.previousElementSibling as HTMLElement;
    const touchOnly = matchMedia("(hover: none) and (pointer: coarse)").matches;
    const heading = main.querySelector("h1")!;
    if (touchOnly) {
      // Let the browser move the chili with the page during a swipe.
      for (const element of [sprite, shadow, tag])
        element.style.position = "absolute";
      sprite.style.touchAction = "manipulation";
      sprite.style.cursor = "pointer";
    }
    let surfaces: Surface[] = [];
    let perch: Surface | undefined;
    let bounds = main.getBoundingClientRect();
    let dirty = true;
    let x = 0,
      y = 0,
      direction = 1,
      velocity = 0,
      grounded = false;
    let previous = 0,
      stride = 0,
      request = 0;
    let fallStart = -Infinity,
      petStart = 0;
    const walkDuration = () => 1.2 + Math.random() * 2.8;
    const restDuration = () => 1.5 + Math.random() * 3.5;
    let resting = false;
    let remaining = walkDuration();
    let compression = 0,
      spring = 0,
      released = -Infinity;
    let joy = 0,
      pet = 0,
      hurt = 0,
      pause = 0;
    let drag: {
      id: number;
      startX: number;
      startY: number;
      offsetX: number;
      offsetY: number;
      moving: boolean;
      rubbing: boolean;
      travel: number;
      lastX: number;
      lastY: number;
    } | null = null;
    let stroke: { x: number; y: number; time: number } | undefined;
    const invalidate = () => {
      dirty = true;
    };
    const clampX = (value: number) =>
      Math.max(
        size / 2 + 4,
        Math.min(document.documentElement.clientWidth - size / 2 - 4, value),
      );
    const sound = (name: "reaction" | "lift" | "thud", volume = 0.65) => {
      const clip = new Audio(`/fresno/${name}.wav`);
      clip.volume = volume;
      clip.playbackRate = 0.97 + Math.random() * 0.09;
      void clip.play().catch(() => {});
    };
    function down(e: PointerEvent) {
      if (touchOnly || drag || e.button !== 0 || !e.isPrimary) return;
      sprite.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: x - e.clientX,
        offsetY: y - scrollY - e.clientY,
        moving: false,
        rubbing: false,
        travel: 0,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      stroke = undefined;
    }
    function move(e: PointerEvent) {
      if (touchOnly) return;
      const now = performance.now();
      const { clientX: px, clientY: py } = e;
      if (!drag) {
        if (e.buttons) return;
        if (stroke && now - stroke.time < 300) {
          if (Math.hypot(px - stroke.x, py - stroke.y) < 12) return;
          if (now >= pet) petStart = now;
          pet = now + 720;
        }
        stroke = { x: px, y: py, time: now };
        return;
      }
      if (e.pointerId !== drag.id) return;
      drag.travel += Math.hypot(px - drag.lastX, py - drag.lastY);
      drag.lastX = px;
      drag.lastY = py;
      if (drag.moving || drag.travel < 5) return;
      const dy = Math.abs(py - drag.startY);
      const inside =
        Math.abs(px - x) < size / 2 &&
        py >= y - scrollY - height &&
        py <= y - scrollY;
      if (
        inside &&
        ((dy < 18 && Math.abs(px - drag.startX) >= dy) ||
          (drag.rubbing && dy < 24))
      ) {
        if (drag.travel >= 10) {
          drag.rubbing = true;
          if (now >= pet) petStart = now;
          pet = now + 720;
        }
        return;
      }
      setOpen(false);
      drag.moving = true;
      pet = joy = hurt = pause = 0;
      sound("lift");
    }
    function hold() {
      if (!drag?.moving) return;
      x = clampX(drag.lastX + drag.offsetX);
      y = Math.max(
        height,
        Math.min(
          document.documentElement.scrollHeight - 10,
          scrollY + drag.lastY + drag.offsetY,
        ),
      );
      grounded = false;
      velocity = 0;
    }
    function release(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.moving) {
        hold();
        fallStart = released = performance.now();
      } else if (e.type === "pointerup" && drag.travel < 5) {
        react();
      }
      drag = null;
    }
    function react() {
      setOpen((current) => !current);
      joy = performance.now() + 1350;
      hurt = 0;
      sound("reaction");
    }
    function leave() {
      stroke = undefined;
    }
    function tick(now: number) {
      request = requestAnimationFrame(tick);
      const dt = Math.min(0.04, (now - previous) / 1000);
      previous = now;
      if (dirty) {
        const old = bounds;
        bounds = main.getBoundingClientRect();
        surfaces = measure(touchOnly ? heading : main);
        // Keep the feet on the name when a font loads or the heading wraps.
        if (touchOnly || perch) {
          perch = surfaces.find((s) => s.heading);
          if (perch) {
            if (!y) x = perch.left + size / 2;
            y = perch.top;
            grounded = true;
          }
        }
        if (!y) {
          const start = surfaces.find(
            (s) => s.top >= scrollY + 30 && s.right - s.left > 48,
          );
          if (!start) return;
          x = start.left + size / 2;
          y = scrollY + 20;
        } else {
          x = bounds.left + ((x - old.left) * bounds.width) / old.width;
        }
        x = clampX(x);
        if (perch) x = Math.max(perch.left, Math.min(perch.right, x));
        dirty = false;
      }
      // Feet stay in document coordinates. Only the held character follows the viewport.
      hold();
      const held = !!drag?.moving;
      if (held) perch = undefined;
      const bottom = document.documentElement.scrollHeight - 10;
      y = Math.min(y, bottom);
      const offset = touchOnly ? 0 : scrollY;
      if (touchOnly && y < scrollY) {
        cancelAnimationFrame(request);
        return;
      }
      if (!drag && (y < scrollY || y > scrollY + innerHeight + height)) {
        sprite.style.visibility =
          shadow.style.visibility =
          tag.style.visibility =
            "hidden";
        return;
      }
      sprite.style.visibility = tag.style.visibility = "visible";
      if (!tag.hidden) {
        tag.style.left = Math.max(65, Math.min(innerWidth - 65, x)) + "px";
        tag.style.top =
          (y - offset < height + 30
            ? y - offset + 5
            : y - offset - height - 28) + "px";
      }
      const dx = pointer ? pointer.x - x : Infinity;
      const dy = pointer ? pointer.y - (y - scrollY - height / 2) : Infinity;
      const hovering =
        Math.abs(dx) < size / 2 + 5 && Math.abs(dy) < height / 2 + 5;
      const freeToRoam =
        sprite.getAttribute("aria-expanded") !== "true" &&
        !hovering &&
        grounded &&
        tag.readOnly &&
        !drag &&
        now > Math.max(pause, joy, pet, hurt);
      // Count only time spent roaming. A drag or fall suspends the current phase.
      if (freeToRoam) {
        remaining -= dt;
        if (remaining <= 0) {
          resting = !resting;
          remaining = resting ? restDuration() : walkDuration();
        }
      }
      const walking = freeToRoam && !resting;
      if (walking) {
        stride = (stride + dt * 20) % 12;
        if (perch) {
          const margin = Math.min(18, (perch.right - perch.left) / 4);
          if (x >= perch.right - margin) direction = -1;
          else if (x <= perch.left + margin) direction = 1;
        }
        x = clampX(x + direction * 44 * dt);
        if (
          !perch &&
          ((direction > 0 && x >= bounds.right - size / 2 - 4) ||
            (direction < 0 && x <= bounds.left + size / 2 + 4))
        ) {
          direction *= -1;
          if (y < bottom) y += 2;
        }
      } else if (!grounded && !held && released === -Infinity) {
        x = clampX(x + direction * 32 * dt);
      }
      // Use the same surface for the projected shadow and the swept foot contact.
      const floor = surfaces.find(
        (s) => s.top >= y - 0.5 && x >= s.left - 2 && x <= s.right + 2,
      );
      const target = Math.min(bottom, floor?.top ?? bottom);
      if (!held) {
        const next = y + velocity * dt + 1100 * dt * dt;
        velocity += 2200 * dt;
        if (next >= target) {
          if (!grounded) {
            spring += Math.min(4, velocity * 0.006);
            if (velocity > 140) {
              if (released !== -Infinity && velocity > 200) hurt = now + 720;
              sound("thud", Math.min(0.9, 0.35 + velocity * 0.00045));
            }
            pause = now + 180;
            released = -Infinity;
          }
          perch = floor?.heading ? floor : undefined;
          grounded = true;
          velocity = 0;
          y = target;
        } else {
          if (grounded) fallStart = now;
          if (grounded)
            direction = x > (bounds.left + bounds.right) / 2 ? -1 : 1;
          grounded = false;
          y = next;
        }
      }
      // Felt Studio's damped spring stretches on pickup and compresses on impact.
      for (let t = dt; t > 0; t -= 0.004) {
        const h = Math.min(0.004, t);
        spring += (((held ? -0.058 : 0) - compression) * 840 - 32 * spring) * h;
        compression += spring * h;
      }
      const sy = 1 - Math.max(-0.085, Math.min(0.15, compression));
      sprite.style.transform = `translate3d(${x - size / 2}px,${y - offset - height}px,0)`;
      if (model) {
        const nearby = Math.hypot(dx, dy) < 155;
        const look = held
          ? Math.sin(now * 0.003) * 0.95
          : nearby
            ? Math.atan2(dx, 32)
            : null;
        const tilt = nearby && !held ? Math.atan2(dy, 300) : 0;
        model.draw(
          now,
          direction,
          walking,
          held,
          grounded,
          joy,
          pet,
          hurt,
          look,
          tilt,
          sy,
        );
        sprite.style.backgroundImage = "none";
        canvas.style.display = "block";
      } else {
        const row = held
          ? 1
          : !grounded
            ? 2
            : now < hurt
              ? 5
              : now < pet
                ? 4
                : now < joy
                  ? 3
                  : 0;
        const frame = held
          ? Math.floor(now / 35) % 12
          : row === 2
            ? Math.min(11, Math.floor(Math.max(0, now - fallStart) / 35))
            : row === 4
              ? Math.min(11, Math.floor((now - petStart) / 35))
              : walking
                ? Math.floor(stride)
                : 0;
        sprite.style.backgroundPosition = `${-frame * size}px ${height - size - row * size}px`;
        sprite.style.transform += ` scale(${direction / Math.sqrt(sy)},${sy})`;
      }
      const gap = Math.max(0, target - y);
      shadow.style.visibility = gap > 250 ? "hidden" : "visible";
      shadow.style.opacity = String(0.27 / (1 + gap / 50));
      shadow.style.transform = `translate3d(${x - 32}px,${target - offset - 4}px,0) scale(${1 + gap / 350})`;
    }
    const resize = new ResizeObserver(invalidate);
    resize.observe(main);
    window.addEventListener("resize", invalidate);
    document.fonts.addEventListener("loadingdone", invalidate);
    sprite.addEventListener("pointerdown", down);
    sprite.addEventListener("pointermove", move);
    sprite.addEventListener("pointerleave", leave);
    sprite.addEventListener("pointerup", release);
    sprite.addEventListener("pointercancel", release);
    sprite.addEventListener("lostpointercapture", release);
    function motion() {
      cancelAnimationFrame(request);
      if (reduced.matches) setOpen(false);
      shadow.hidden = sprite.hidden = reduced.matches;
      tag.hidden = reduced.matches || (!name && tag.readOnly);
      if (!reduced.matches) {
        void loadModel();
        request = requestAnimationFrame(tick);
      }
    }
    function activate(e: MouseEvent) {
      if (touchOnly || e.detail === 0) react();
    }
    let scrollTimer = 0;
    if (touchOnly) {
      window.addEventListener(
        "scroll",
        () => {
          cancelAnimationFrame(request);
          clearTimeout(scrollTimer);
          scrollTimer = window.setTimeout(() => {
            if (!reduced.matches) request = requestAnimationFrame(tick);
          }, 150);
        },
        { passive: true, signal },
      );
    }
    sprite.addEventListener("click", activate);
    reduced.addEventListener("change", motion);
    motion();
    return () => {
      cancelAnimationFrame(request);
      clearTimeout(scrollTimer);
      controller.abort();
      model?.dispose();
      resize.disconnect();
      window.removeEventListener("resize", invalidate);
      document.fonts.removeEventListener("loadingdone", invalidate);
      reduced.removeEventListener("change", motion);
      sprite.removeEventListener("pointerdown", down);
      sprite.removeEventListener("pointermove", move);
      sprite.removeEventListener("pointerleave", leave);
      sprite.removeEventListener("pointerup", release);
      sprite.removeEventListener("pointercancel", release);
      sprite.removeEventListener("lostpointercapture", release);
      sprite.removeEventListener("click", activate);
      sprite.removeEventListener("dblclick", rename);
      tag.removeEventListener("blur", finishName);
      tag.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <>
      <span
        aria-hidden="true"
        className="fixed top-0 left-0 z-40 pointer-events-none"
        style={{
          width: 64,
          height: 9,
          visibility: "hidden",
          background: "radial-gradient(ellipse, #371c12, transparent 72%)",
        }}
      />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
          <button
            aria-expanded={open}
            aria-haspopup="dialog"
            type="button"
            ref={ref}
            aria-label="Pet Fresno the chili"
            data-credit="/fresno-credit.txt"
            className="fixed left-0 top-0 z-50 cursor-grab active:cursor-grabbing touch-none select-none"
            style={{
              width: size,
              height,
              visibility: "hidden",
              transformOrigin: "bottom center",
              background: `url(/fresno.webp) 0 0 / ${size * 12}px ${size * 6}px no-repeat`,
            }}
          >
            <canvas
              aria-hidden="true"
              style={{
                display: "none",
                pointerEvents: "none",
                position: "absolute",
                width: size * 1.4,
                height: size,
                left: -size * 0.2,
                bottom: -size * 0.06,
              }}
            />
          </button>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            aria-label="About Fresno"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 w-64 rounded-md border border-gray-200 bg-white/90 p-4 text-gray-600 shadow-md backdrop-blur-sm"
            onInteractOutside={(event) => {
              if (ref.current?.contains(event.target as Node))
                event.preventDefault();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (document.activeElement === document.body)
                ref.current?.focus({ preventScroll: true });
            }}
          >
            <p className="mb-1 text-sm font-medium text-gray-900">
              Fresno chili
            </p>
            <p className="text-sm leading-snug text-gray-500">
              Meet the rest of the fruit and vegetable crew in{" "}
              <a
                href="https://felt-friends-nu.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-gray-800 underline underline-offset-2 hover:text-gray-900"
              >
                Felt Friends
              </a>
              .
            </p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <input
        ref={nameRef}
        aria-label="Chili name"
        placeholder="Name me"
        maxLength={18}
        hidden
        readOnly
        className="fixed z-50 w-32 -translate-x-1/2 rounded-full bg-white px-2 py-1 text-center text-xs shadow-sm read-only:pointer-events-none"
        tabIndex={-1}
      />
    </>
  );
}
