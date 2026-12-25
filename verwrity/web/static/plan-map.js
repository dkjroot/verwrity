import { el, button, rename, remove, linked, ask, colors, colorButton, newItem, trackItem } from "./plan-controls.js";

const spacing = [390, 228];
const round = point => point.map(v => Math.min(10000000, Math.max(-10000000, Math.round(v))));

// Search outwards from the insertion point, keeping space for the relationship.
export function placeConcept(plan, item, origin = [0, 0]) {
  const occupied = plan.items.filter(other => other.position);
  for (let r = 0; r <= occupied.length; r++) {
    for (let i = 0; i < Math.max(1, r * 8); i++) {
      const angle = i * Math.PI / (4 * r || 1);
      const [x, y] = round([origin[0] + spacing[0] * r * Math.cos(angle), origin[1] + spacing[1] * r * Math.sin(angle)]);
      if (!occupied.some(({ position: p }) => Math.abs(p[0] - x) < 240 && Math.abs(p[1] - y) < 150)) {
        item.position = [x, y];
        return;
      }
    }
  }
}

function locate(node, [x, y]) {
  node.style.left = x + "px";
  node.style.top = y + "px";
}

// Intersect the line with the actual note edges, including multi-line titles.
function edge(node, towards, gap) {
  const [x, y] = node.point;
  const dx = towards[0] - x, dy = towards[1] - y;
  const scale = Math.min((node.offsetWidth / 2 + gap) / (Math.abs(dx) || .001),
    (node.offsetHeight / 2 + gap) / (Math.abs(dy) || .001));
  return [x + dx * scale, y + dy * scale];
}

function relationship(ui, layer, svg, nodes, link) {
  const { plan, change } = ui;
  const a = nodes.get(link.source), b = nodes.get(link.target);
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("marker-end", "url(#plan-arrow)");
  svg.append(path);
  const badge = el("div", "plan-relation");
  const edit = async () => {
    const label = await ask("Relationship", link.label);
    if (label !== undefined) change(() => { link.label = label; });
  };
  if (link.label) badge.append(linked(link.label));
  badge.append(button(link.label ? "✎" : "+ Label", edit, "Edit relationship"),
    remove("Remove relationship", "Remove this arrow and its label?", () =>
      change(() => plan.links.splice(plan.links.indexOf(link), 1))));
  layer.append(badge);
  const reverse = plan.links.some(other => other.source === link.target && other.target === link.source);
  return () => {
    const [x, y] = a.point, dx = b.point[0] - x, dy = b.point[1] - y;
    const bend = (reverse ? 100 : 24) / (Math.hypot(dx, dy) || 1);
    const control = [x + dx / 2 - dy * bend, y + dy / 2 + dx * bend];
    const start = edge(a, control, 3), end = edge(b, control, 9);
    path.setAttribute("d", `M${start} Q${control} ${end}`);
    locate(badge, control.map((value, i) => (start[i] + 2 * value + end[i]) / 4));
  };
}

function concept(ui, item, add) {
  const { plan, display, change, show, render } = ui;
  const node = el("div", "plan-concept");
  node.style.setProperty("--paper", colors[item.color]);
  node.point = item.position;
  locate(node, item.position);
  const origin = display.connecting;
  const title = linked(item.title);
  const bar = el("div", "plan-actions");
  const clear = () => { display.connecting = null; render(); };
  const connect = async () => {
    if (!origin) { display.connecting = item.id; render(); return; }
    if (origin === item.id) return clear();
    const label = await ask("Relationship (optional)");
    if (label === undefined) return;
    display.connecting = null;
    change(() => plan.links.push({ source: origin, target: item.id, label }));
  };
  const track = () => {
    if (!item.track) change(() => trackItem(plan, item), false);
    show("grid", item);
  };
  const warning = "Remove this concept and its arrows?" + (item.track ? " Its grid row will stay." : "");
  const del = remove("Remove concept", warning, () => change(() => {
    plan.links = plan.links.filter(link => link.source !== item.id && link.target !== item.id);
    if (item.track) item.position = null;
    else plan.items.splice(plan.items.indexOf(item), 1);
  }));
  if (origin) {
    const exists = plan.links.some(link => link.source === origin && link.target === item.id);
    const action = button(origin === item.id ? "Cancel" : exists ? "Connected" : "Connect here", connect);
    action.disabled = exists;
    node.classList.toggle("source", origin === item.id);
    bar.append(action);
  } else {
    bar.append(colorButton(item, change), button("Connect", connect), button("+ Branch", () => add(item)),
      rename(item, "Rename concept", change), del);
  }
  node.append(title, bar);
  if(window.verwrityRecallOverlay)node.prepend(el("strong","plan-recall",window.verwrityRecallOverlay(item.id)));
  if (!origin) {
    const stage = plan.stages.find(s => s.id === item.track?.stage);
    const text = !stage ? "+ Track on grid" : item.track.done ? "✓ Finished" : "Grid · " + stage.title;
    node.append(button(text, track, "", "plan-cross"));
  }
  node.tabIndex = 0;
  node.onkeydown = event => {
    if (event.target !== node) return;
    const step = { ArrowRight: [20, 0], ArrowLeft: [-20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key];
    if (!step) return;
    event.preventDefault();
    change(() => { item.position = round(item.position.map((v, i) => v + step[i])); }, false);
    node.point = item.position;
    locate(node, item.position);
    ui.drawLinks();
  };
  return node;
}

function allowDrag(node, move, commit) {
  node.onpointerdown = event => {
    if (event.button || !event.isPrimary || event.target.closest("button, a, .plan-relation")) return;
    event.stopPropagation();
    node.setPointerCapture(event.pointerId);
    const { clientX, clientY } = event;
    let moved = false;
    node.onpointermove = e => {
      const dx = e.clientX - clientX, dy = e.clientY - clientY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      move(dx, dy);
    };
    node.onlostpointercapture = () => {
      node.onpointermove = null;
      if (moved) commit();
    };
  };
}

export function renderMap(ui) {
  const { content, tools, tip, display, plan, change, render, focus } = ui;
  const surface = el("div", "plan-map");
  const layer = el("div", "plan-layer");
  surface.append(layer);
  content.append(surface);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.innerHTML = '<defs><marker id="plan-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="currentColor"/></marker></defs>';
  layer.append(svg);
  const nodes = new Map();
  const initial = !display.camera;
  const camera = display.camera ||= { x: 0, y: 0, scale: 1 };
  function paint() {
    layer.style.transform = `scale(${camera.scale}) translate(${-camera.x}px, ${-camera.y}px)`;
  }
  function fit() {
    const bounds = [...nodes.values()].map(node => {
      const [x, y] = node.point;
      return [x - node.offsetWidth / 2, y - node.offsetHeight / 2, x + node.offsetWidth / 2, y + node.offsetHeight / 2];
    });
    if (!bounds.length) return;
    const [x, y, right, bottom] = bounds.reduce((a, b) => a.map((n, i) => i < 2 ? Math.min(n, b[i]) : Math.max(n, b[i])));
    camera.x = (x + right) / 2;
    camera.y = (y + bottom) / 2;
    camera.scale = Math.min(1, surface.clientWidth / (right - x + 74), surface.clientHeight / (bottom - y + 74));
    paint();
  }
  const zoom = factor => {
    camera.scale = Math.min(2, Math.max(.05, camera.scale * factor));
    paint();
  };
  async function add(parent, point) {
    const title = await ask("New concept");
    if (!title) return;
    const item = newItem(plan, title);
    change(() => {
      placeConcept(plan, item, point || parent?.position || [camera.x, camera.y]);
      plan.items.push(item);
      if (parent) plan.links.push({ source: parent.id, target: item.id, label: "" });
      display.connecting = null;
      display.camera = null;
    });
  }
  tip.textContent = display.connecting ? "Choose Connect here on the other concept, or press Escape to cancel." :
    "Drag concepts or the background. Double-click empty space to add a concept. Use [[Page title]] for a wiki link.";
  if (display.connecting) tools.append(button("Cancel connection", () => ui.show("map")));
  tools.append(button("−", () => zoom(.8), "Zoom out"), button("Fit", fit),
    button("+", () => zoom(1.25), "Zoom in"), button("+ Concept", () => add(), "", "primary"));
  for (const item of plan.items.filter(item => item.position)) {
    const node = concept(ui, item, add);
    nodes.set(item.id, node);
    layer.append(node);
    allowDrag(node, (dx, dy) => {
      node.point = round([item.position[0] + dx / camera.scale, item.position[1] + dy / camera.scale]);
      locate(node, node.point);
      ui.drawLinks();
    }, () => change(() => { item.position = node.point; }, false));
  }
  const draws = plan.links.map(link => relationship(ui, layer, svg, nodes, link));
  ui.drawLinks = () => draws.forEach(draw => draw());
  ui.drawLinks();
  if (!nodes.size) surface.append(button("+ Add your first concept", () => add(), "", "plan-first"));
  if (focus) {
    camera.x = focus.position[0];
    camera.y = focus.position[1];
    camera.scale = 1;
  } else if (initial) fit();
  paint();
  let start;
  allowDrag(surface, (dx, dy) => {
    start ||= { ...camera };
    camera.x = start.x - dx / camera.scale;
    camera.y = start.y - dy / camera.scale;
    paint();
  }, () => { start = null; });
  surface.ondblclick = event => {
    if (event.target !== surface) return;
    add(null, [camera.x + (event.offsetX - surface.clientWidth / 2) / camera.scale,
      camera.y + (event.offsetY - surface.clientHeight / 2) / camera.scale]);
  };
}
