// First-person "street view" walking for any scene: keyboard (WASD or arrows, Shift to run),
// mouse or finger drag to look, and an on-screen stick on touch screens. The walker stays on the
// ground and slides along walls by casting rays against the scene's solid meshes.
import * as THREE from "three";

// Meshes the walker can stand on or bump into: visible, solid, not sky or glow effects.
export function solidMeshes(root) {
  const out = [];
  root.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.visible || o.userData.noCollide) return;
    let p = o, hidden = false; while (p) { if (p.visible === false || p.userData.noCollide) { hidden = true; break; } p = p.parent; }
    if (hidden) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o.userData.solid) { out.push(o); return; }
    if (!m || (m.transparent && m.opacity < 0.5) || m.depthWrite === false || m.visible === false) return;
    if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    out.push(o);
  });
  return out;
}

export function createWalker({ camera, dom, root, start, yaw = 0, eye = 1.6, speed = 3.5, minY = -60, onTick }) {
  let solids = solidMeshes(root);
  const pos = start.clone(), vel = new THREE.Vector3(); let pitch = -0.05, vy = 0, foot = pos.y;
  const keys = new Set(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), tmp = new THREE.Vector3();
  const radius = eye * 0.22, step = eye * 0.42;
  let safe = pos.clone(), stick = { x: 0, y: 0 }, lookDrag = null, alive = true;
  camera.near = Math.max(0.03, eye * 0.03); camera.updateProjectionMatrix();

  function groundAt(x, y, z) {
    ray.set(tmp.set(x, y + step + 0.05, z), down); ray.far = 400;
    const hits = ray.intersectObjects(solids, false);
    for (const h of hits) { if (h.face && h.object.matrixWorld) { const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (h.object.isInstancedMesh && h.instanceId !== undefined) { /* instance normals follow the instance */ } if (Math.abs(n.y) < 0.35) continue; } return h.point.y; }
    return null;
  }
  function blocked(x0, z0, dx, dz) {
    const len = Math.hypot(dx, dz); if (len < 1e-5) return false;
    const dir = tmp.set(dx / len, 0, dz / len);
    for (const hgt of [step + 0.1, eye * 0.6, eye * 0.95]) {
      ray.set(new THREE.Vector3(x0, foot + hgt, z0), dir); ray.far = len + radius;
      const h = ray.intersectObjects(solids, false)[0];
      if (h) return true;
    }
    return false;
  }

  // ---- input ----
  const kd = e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", "q", "e"].includes(k)) { keys.add(k); e.preventDefault(); } };
  const ku = e => keys.delete(e.key.toLowerCase());
  const blur = () => keys.clear();
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); window.addEventListener("blur", blur);
  const pd = e => { if (e.target !== dom) return; lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; dom.setPointerCapture?.(e.pointerId); };
  const pm = e => { if (!lookDrag || e.pointerId !== lookDrag.id) return; const k = e.pointerType === "touch" ? 0.006 : 0.0045; yaw -= (e.clientX - lookDrag.x) * k; pitch = Math.max(-1.35, Math.min(1.35, pitch - (e.clientY - lookDrag.y) * k)); lookDrag.x = e.clientX; lookDrag.y = e.clientY; };
  const pu = e => { if (lookDrag && e.pointerId === lookDrag.id) lookDrag = null; };
  dom.addEventListener("pointerdown", pd); window.addEventListener("pointermove", pm); window.addEventListener("pointerup", pu); window.addEventListener("pointercancel", pu);
  const wheel = e => { e.preventDefault(); camera.fov = Math.max(35, Math.min(90, camera.fov + Math.sign(e.deltaY) * 4)); camera.updateProjectionMatrix(); };
  dom.addEventListener("wheel", wheel, { passive: false });

  function update(dt) {
    if (!alive) return;
    dt = Math.min(dt, 0.05);
    let f = 0, s = 0;
    if (keys.has("w") || keys.has("arrowup")) f += 1; if (keys.has("s") || keys.has("arrowdown")) f -= 1;
    if (keys.has("d")) s += 1; if (keys.has("a")) s -= 1;
    if (keys.has("arrowleft") || keys.has("q")) yaw += dt * 1.8; if (keys.has("arrowright") || keys.has("e")) yaw -= dt * 1.8;
    f += -stick.y; s += stick.x;
    const mag = Math.min(1, Math.hypot(f, s)), run = keys.has("shift") || Math.hypot(stick.x, stick.y) > 0.92 ? 2.2 : 1;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = 0, dz = 0;
    if (mag > 0.01) { const n = Math.hypot(f, s); dx = (fx * f + rx * s) / n * mag * speed * run * dt; dz = (fz * f + rz * s) / n * mag * speed * run * dt; }
    // move with wall sliding
    if (dx || dz) {
      if (!blocked(pos.x, pos.z, dx, dz)) { pos.x += dx; pos.z += dz; }
      else if (!blocked(pos.x, pos.z, dx, 0)) pos.x += dx;
      else if (!blocked(pos.x, pos.z, 0, dz)) pos.z += dz;
    }
    // stay on the ground, step up small ledges, fall off edges
    const g = groundAt(pos.x, foot, pos.z);
    if (g !== null && g <= foot + step) { if (g >= foot - 0.05) { foot += (g - foot) * Math.min(1, dt * 14); vy = 0; } else { vy -= 22 * dt; foot = Math.max(g, foot + vy * dt); if (foot === g) vy = 0; } safe.set(pos.x, foot, pos.z); }
    else if (g === null) { vy -= 22 * dt; foot += vy * dt; if (foot < minY) { pos.set(safe.x, 0, safe.z); foot = safe.y; vy = 0; } }
    else { // the ground jumped up more than a step: undo the move
      pos.x -= dx; pos.z -= dz;
    }
    camera.position.set(pos.x, foot + eye + Math.sin(performance.now() / 160) * (mag > 0.01 ? eye * 0.012 : 0), pos.z);
    camera.rotation.set(0, 0, 0); camera.rotateY(yaw); camera.rotateX(pitch);
    onTick && onTick(pos, foot);
  }

  return {
    update, get position() { return pos; }, get foot() { return foot; }, get yaw() { return yaw; },
    setStick(x, y) { stick.x = x; stick.y = y; },
    refresh() { solids = solidMeshes(root); },
    teleport(p, y = yaw) { pos.copy(p); foot = p.y; yaw = y; vy = 0; safe.copy(p); },
    dispose() { alive = false; window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("blur", blur); dom.removeEventListener("pointerdown", pd); window.removeEventListener("pointermove", pm); window.removeEventListener("pointerup", pu); window.removeEventListener("pointercancel", pu); dom.removeEventListener("wheel", wheel); },
  };
}

// An on-screen stick for touch screens. Calls onMove(x, y) with values from -1 to 1.
export function makeStick(parent, onMove) {
  const el = document.createElement("div"); el.className = "walk-stick"; el.innerHTML = `<div class="walk-knob"></div>`; parent.appendChild(el);
  const knob = el.firstChild; let id = null, cx = 0, cy = 0;
  const R = 46;
  el.addEventListener("pointerdown", e => { id = e.pointerId; const b = el.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; el.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
  const move = e => { if (e.pointerId !== id) return; let x = e.clientX - cx, y = e.clientY - cy; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } knob.style.transform = `translate(${x}px, ${y}px)`; onMove(x / R, y / R); };
  el.addEventListener("pointermove", move);
  const end = e => { if (e.pointerId !== id) return; id = null; knob.style.transform = ""; onMove(0, 0); };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  return el;
}
