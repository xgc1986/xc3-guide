'use strict';

const icons = {
  cards: '<path d="m3 16-1-11 13-1M6 8h15v12H6z"/><path d="m10 14 2 2 4-5"/>',
  gem: '<path d="m3 8 4-4h10l4 4-9 13zM3 8h18M10 4 8 8l4 13 4-13-2-4"/>',
  book: '<path d="M12 6C8 3 4 4 2 5v14c3-1 6-1 10 1 4-2 7-2 10-1V5c-3-1-6-2-10 1zm0 0v14"/>',
  flag: '<path d="M5 21V3c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  filter: '<path d="M3 6h7m4 0h7M3 17h11m4 0h3"/><circle cx="12" cy="6" r="2"/><circle cx="16" cy="17" r="2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
  fort: '<path d="M3 21h18M5 20V8l3 2 4-7 4 7 3-2v12M8 16v-3m8 3v-3m-6 7v-3l2-2 2 2v3"/>',
  atlas: '<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zm6-2v15m8-12v15"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  box: '<rect x="3" y="3" width="18" height="18" rx="4"/>',
  done: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',
  leaf: '<path d="M19 3C6 3 2 9 5 16c6 4 15-1 14-13zM4 21l11-13"/>',
  fish: '<path d="M3 12s4-6 9-5c3 0 5 2 5 3l5-3v10l-5-3c-3 5-10 5-14-2z"/><circle cx="8" cy="11" r=".7"/>',
  gear: '<path d="m12 2 2 3 3-1 1 3 3 1-1 3 2 2-3 2 1 3-4 1-1 3-3-2-3 1-1-3-3-1 1-3-3-2 3-2-1-3 4-1z"/><circle cx="12" cy="12" r="3"/>',
  fruit: '<path d="M12 8c-5-4-11 1-7 9 3 6 5 4 7 4s5 2 7-4c4-8-2-13-7-9zm0 0c0-3 1-5 4-6m-4 5c-3 0-5-1-5-4 3 0 5 1 5 4z"/>'
};
const $ = id => document.getElementById(id);
function icon(name) {
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' + icons[name] + '</svg>';
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function normalized(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
}
function itemGlyph(item) {
  return '<span class="itemGlyph">' + icon(item.icon || 'gem') + '</span>';
}
document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML = icon(el.dataset.icon);});

const {cards, items} = window.ATLAS;
const forge = window.FORJA;
const routeItems = {...items, ...Object.fromEntries(Object.entries(forge.materials).map(([id, material]) =>
  [id, {...items[id], ...material, routes: material.routes || items[id]?.routes}]))};
const mapLayers = {...window.ATLAS.maps, ...forge.maps};
const colonyNames = [...new Set(cards.map(card => card.colony))];
const byItem = new Map(Object.keys(items).map(id => [+id, []]));
const byPerson = new Map();
for (const card of cards) {
  for (const [id] of card.needs) byItem.get(id).push(card);
  const person = card.colony + '|' + card.npc;
  if (!byPerson.has(person)) byPerson.set(person, []);
  byPerson.get(person).push(card.id);
}
const itemTerms = new Map(Object.entries(items).map(([id, item]) =>
  [+id, normalized([item.name, item.en, item.region, item.location, ...item.routes.map(r => [r.anchor, r.area, r.region, r.text].join(' '))].join(' '))]));
const cardTerms = new Map(cards.map(card => [card.id, normalized([card.npc, card.colony,
  ...card.needs.map(([id]) => itemTerms.get(id))].join(' '))]));
const key = 'atlas-aionios:tarjetas:v1';
let completed = new Set();
try {
  const values = JSON.parse(localStorage.getItem(key) || '[]');
  completed = new Set(cards.map(card => card.id).filter(id => values.includes(id)));
} catch { $('storageNote').textContent = 'Progreso de esta sesión'; }
let colony = '', state = 'all', mode = 'misiones';
let openCards = new Set([cards[0].id]);
const openItems = new Set();

function updateProgress() {
  const pct = Math.round(completed.size * 100 / cards.length);
  $('percent').innerHTML = pct + '<span>%</span>';
  $('fraction').textContent = completed.size + ' de ' + cards.length;
  $('progress').value = pct;
}
function updateColonies() {
  const choices = ['', ...colonyNames];
  $('colonyChoices').innerHTML = choices.map((name, index) => {
    const count = name ? cards.filter(card => card.colony === name).length : cards.length;
    return '<button class="choice' + (name === colony ? ' active' : '') + '" data-index="' + index +
      '" aria-pressed="' + (name === colony) + '">' + icon(name ? 'flag' : 'atlas') +
      esc(name || 'Todas las colonias') + '<small>' + count + '</small></button>';
  }).join('');
  $('colonySelect').innerHTML = choices.map(name => '<option value="' + esc(name) + '">' +
    esc(name || 'Todas las colonias') + '</option>').join('');
  $('colonySelect').value = colony;
}
function cardSummary(title, subtitle, glyph, done = false) {
  return '<summary>' + glyph + '<div class="cardTitle"><h3>' + esc(title) + '</h3><div>' +
    subtitle + '</div></div>' + (done ? '<span class="checked">' + icon('check') +
    '<span>Completada</span></span>' : '') + '<span class="chevron">' + icon('down') + '</span></summary>';
}
function locationCell(id, choice = 0) {
  const route = routeItems[id].routes[choice];
  const condition = route.condition ? ' <em class="routeCondition">' + esc(route.condition) + '</em>' : '';
  return '<span class="loc">' + icon('pin') + '<span><strong class="regionName">' +
    esc([route.region, route.area].filter(Boolean).join(' · ')) + '</strong>' + esc(route.text) + condition +
    '<button type="button" class="mapButton" data-route="' + id + '" data-choice="' + choice + '">' + icon('atlas') +
    (route.kind === 'quest' ? 'Ver encargo' : 'Ver en el mapa') + '</button></span></span>';
}
function showCard(card) {
  const variants = byPerson.get(card.colony + '|' + card.npc);
  const variant = variants.length > 1 ? ' · ' + (variants.indexOf(card.id)+1) + '/' + variants.length : '';
  const done = completed.has(card.id);
  const objectCount = card.needs.length;
  const subtitle = esc(card.colony) + '<span class="dot"></span>' + objectCount + (objectCount === 1 ? ' objeto' : ' objetos');
  const summary = cardSummary(card.npc, subtitle + (variant ? '<span class="dot"></span>Encargo '+variant.slice(3) : ''),
    '<span class="shield">' + icon('fort') + '</span>', done);
  const rows = card.needs.map(([id, qty]) => {
    const item = items[id];
    return '<tr><td><span class="itemName">' + itemGlyph(item) + esc(item.name) +
      '</span></td><td><span class="qty">×' + qty + '</span></td><td>' + locationCell(id) + '</td></tr>';
  }).join('');
  return '<details class="card" data-id="' + card.id + '"' + (openCards.has(card.id) ? ' open' : '') + '>' +
    summary + '<div class="inside">' + (card.note ? '<p class="variantNote">' + esc(card.note) + '</p>' : '') + '<table class="objects"><thead><tr><th>Objeto</th><th>Cant.</th><th>Dónde conseguirlo</th></tr></thead><tbody>' + rows +
    '</tbody></table><button class="completeBtn" data-complete="' + card.id + '" aria-pressed="' + done + '">' +
    icon(done ? 'done' : 'box') + (done ? 'Marcar como pendiente' : 'Marcar como completada') + '</button></div></details>';
}
function showItem(id) {
  const item = items[id], requests = byItem.get(id);
  const subtitle = requests.length + (requests.length === 1 ? ' misión' : ' misiones');
  const summary = cardSummary(item.name, subtitle, itemGlyph(item));
  const links = requests.map(card => '<button class="requestLink" data-card="' + card.id + '">' +
    esc(card.npc) + ' · ' + esc(card.colony) + ' ×' + card.needs.find(([itemId]) => itemId === id)[1] + '</button>').join('');
  return '<details class="card" data-item="' + id + '"' + (openItems.has(id) ? ' open' : '') + '>' + summary +
    '<div class="inside itemDetail"><div class="itemLocation">' + locationCell(id) + '</div><strong>Quién lo pide</strong><div class="requestLinks">' + links + '</div></div></details>';
}
function render() {
  const query = normalized($('query').value.trim());
  const tokens = query.split(/\s+/).filter(Boolean);
  const match = text => tokens.every(t => text.includes(t));
  let found, html;
  if (mode === 'misiones') {
    found = cards.filter(card => (!colony || card.colony === colony) &&
      (state === 'all' || (state === 'done') === completed.has(card.id)) && match(cardTerms.get(card.id)));
    html = found.map(showCard).join('');
  } else {
    found = [...byItem.keys()].filter(id => {
      const requests = byItem.get(id).filter(card => !colony || card.colony === colony);
      return requests.length && match(itemTerms.get(id) + ' ' + normalized(requests.map(c => c.npc + ' ' + c.colony).join(' ')));
    }).sort((a,b) => items[a].name.localeCompare(items[b].name, 'es'));
    html = found.map(showItem).join('');
  }
  $('matches').textContent = found.length + (mode === 'objetos' ? (found.length === 1 ? ' objeto' : ' objetos') : (found.length === 1 ? ' misión' : ' misiones'));
  $('results').innerHTML = html || '<div class="empty">Ningún resultado con estos filtros.<button id="clearFilters">Quitar filtros</button></div>';
  $('states').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.state === state));
}
const descriptionTag = document.querySelector('meta[name="description"]');
const sectionMetadata = {
  misiones: {title: document.title, description: descriptionTag.content},
  objetos: {
    title: 'Dónde encontrar objetos en Xenoblade Chronicles 3 | Atlas de Aionios',
    description: 'Busca los 388 objetos de la Colecciopedia de Xenoblade Chronicles 3 y consulta sus ubicaciones en el mapa, cómo conseguirlos y quién los pide.'
  },
  gemas: {
    title: 'Forja de gemas de Xenoblade Chronicles 3 | Materiales y mapas',
    description: 'Consulta las 200 recetas de gemas de Xenoblade Chronicles 3. Localiza en el mapa los materiales de cada rango y comprueba su rareza y cantidad.'
  }
};

function setMode() {
  mode = {'#objetos':'objetos', '#gemas':'gemas'}[location.hash] || 'misiones';
  const forging = mode === 'gemas';
  for (const id of ['catalogSidebar','catalog','catalogFacts']) $(id).hidden = forging;
  for (const id of ['forgeSidebar','forge','gemFacts']) $(id).hidden = !forging;
  $('pageTitle').textContent = forging ? 'Forja de gemas' : 'Colecciopedia';
  $('pageIntro').textContent = forging ? 'Elige una gema y su rango para localizar los materiales.' : 'Los encargos de Aionios, objeto por objeto.';
  document.title = sectionMetadata[mode].title;
  descriptionTag.content = sectionMetadata[mode].description;
  for (const [section, navId] of [['misiones','navM'], ['objetos','navO'], ['gemas','navG']]) {
    if (mode === section) $(navId).setAttribute('aria-current','page');
    else $(navId).removeAttribute('aria-current');
  }
  if (forging) {renderForge(); return;}
  const missions = mode === 'misiones';
  $('states').hidden = !missions;
  $('heading').textContent = missions ? 'Misiones de entrega' : 'Índice de objetos';
  render();
}
function resetFilters() {
  state = 'all'; colony = ''; $('query').value = '';
  updateColonies(); render();
}
function setColony(name) {
  colony = name; updateColonies(); render();
}
$('colonyChoices').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) setColony(['', ...colonyNames][Number(button.dataset.index)]);
});
$('colonySelect').addEventListener('change', event => setColony(event.target.value));
$('states').addEventListener('click', event => {
  if (event.target.dataset.state) {state = event.target.dataset.state; render();}
});
$('query').addEventListener('input', render);
$('results').addEventListener('toggle', event => {
  const entry = event.target;
  if (!entry.matches('details') || !entry.isConnected) return;
  const isCard = entry.hasAttribute('data-id'), id = Number(isCard ? entry.dataset.id : entry.dataset.item);
  const open = isCard ? openCards : openItems;
  if (entry.open) open.add(id); else open.delete(id);
}, true);
$('results').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.route) return openRoute(Number(button.dataset.route));
  if (button.id === 'clearFilters') return resetFilters();
  if (button.dataset.card) {
    const id = Number(button.dataset.card);
    openCards = new Set([id]); state = 'all'; colony = cards.find(c => c.id === id).colony;
    $('query').value = ''; history.replaceState(null,'','#misiones');
    updateColonies(); setMode();
    const card = document.querySelector('details[data-id="' + id + '"]');
    card.querySelector('summary').focus({preventScroll:true}); card.scrollIntoView({block:'start'}); return;
  }
  if (button.dataset.complete) {
    const id = Number(button.dataset.complete);
    if (completed.has(id)) completed.delete(id); else completed.add(id);
    try {localStorage.setItem(key, JSON.stringify([...completed]));} catch {$('storageNote').textContent = 'Progreso de esta sesión';}
    openCards.add(id); updateProgress(); render();
    const next = document.querySelector('[data-complete="' + id + '"]') || $('states').querySelector('[aria-pressed=true]');
    next.focus({preventScroll:true});
  }
});
$('about').addEventListener('click', () => $('credits').showModal());
$('credits').addEventListener('click', e => {if (e.target === $('credits')) $('credits').close();});
document.addEventListener('keydown', e => {
  if (e.key === '/' && !$('credits').open && !$('routeDialog').open && !['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault(); $(mode === 'gemas' ? 'gemQuery' : 'query').focus();
  }
});
const methodNames = {ground: 'Recolección', fab: 'Fabricador', enemy: 'Enemigo', quest: 'Misión', chest: 'Contenedor', event: 'Evento de criatura', ether: 'Canal de éter', supply: 'Suministros', shop: 'Mercader'};
let routeItemId, mapView = 'detail';

function mapGeometry(route) {
  const [x0,,z0] = route.start, [x1,,z1] = route.point;
  const terrain = mapLayers[route.terrain];
  let scale = Math.min(terrain ? 3.5 : 7, 404 / Math.max(1, Math.abs(x1-x0)), 190 / Math.max(1, Math.abs(z1-z0)));
  let cx = (x0+x1)/2, cz = (z0+z1)/2;
  if (terrain && mapView === 'area') scale = Math.min(scale / 3, 0.6);
  if (terrain && mapView === 'region') {
    scale = Math.min(536 / terrain.width, 286 / terrain.height);
    cx = terrain.west + terrain.width/2; cz = terrain.north + terrain.height/2;
  }
  const project = (x,z) => [270 + (x-cx)*scale, 145 + (z-cz)*scale];
  return {start:project(x0,z0), end:project(x1,z1), scale, project};
}
function bearingChart(route) {
  const {start:[x0,z0], end:[x1,z1], scale, project} = mapGeometry(route);
  const target = route.kind === 'ground' ? 'Centro de la zona de recogida' :
    (route.kind === 'chest' ? 'Contenedor' : route.kind === 'quest' ? 'Objetivo de la misión' : route.kind === 'ether' ? 'Canal de éter' : route.kind === 'shop' ? 'Mercader' : 'Punto de aparición');
  const terrain = mapLayers[route.terrain];
  let backdrop = '<rect width="540" height="290" fill="#ecf1e7"/><rect width="540" height="290" fill="url(#grid)" />';
  if (terrain) {
    const [x,z] = project(terrain.west,terrain.north);
    backdrop = '<rect width="540" height="290" fill="#83ac6a"/><image href="' + esc(terrain.image) +
      '" x="'+x+'" y="'+z+'" width="'+terrain.width*scale+'" height="'+terrain.height*scale+'" preserveAspectRatio="none"/>';
  }
  const barUnits = [1,2,5,10,20,50,100,200,500].filter(n => n*scale <= 100).pop() || 1;
  return '<figure class="mapFigure"><svg viewBox="0 0 540 290" role="img" aria-label="'+
    esc((terrain ? 'Mapa' : 'Esquema a escala') + ' desde ' + route.anchor + ' hasta el destino. ' + route.text) +
    '"><defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#cfddce"/></pattern></defs>'+
    backdrop + '<g stroke-linecap="round"><path d="M'+x0+' '+z0+'L'+x1+' '+z1+'" stroke="#fff" stroke-width="4"/><path d="M'+x0+' '+z0+'L'+x1+' '+z1+'" stroke="#273d37" stroke-width="2" stroke-dasharray="4 5"/></g>'+
    '<circle cx="'+x0+'" cy="'+z0+'" r="7" stroke="#fff" stroke-width="3" fill="#26797e"/>'+
    '<circle cx="'+x1+'" cy="'+z1+'" r="11" fill="none" stroke="#fff" stroke-width="4"/><circle cx="'+x1+'" cy="'+z1+'" r="10" fill="none" stroke="#a73023" stroke-width="2"/><circle cx="'+x1+'" cy="'+z1+'" r="5" fill="#a73023" stroke="#fff" stroke-width="2"/>'+
    '<g transform="translate(508 30)"><circle r="19" fill="#fff" fill-opacity=".92"/><text y="-2" text-anchor="middle" fill="#24423e" font-size="12" font-weight="700">N</text><path d="m0 1-4 9 4-2 4 2z" fill="#24423e"/></g>'+
    '<g transform="translate(14 261)"><rect x="-4" y="-13" width="'+(barUnits*scale+64)+'" height="30" rx="4" fill="white" fill-opacity=".92"/><text y="0" fill="#25423c" font-size="11">'+barUnits+' unidades</text><path d="M0 5v5h'+barUnits*scale+'V5" fill="none" stroke="#24423e" stroke-width="2"/></g></svg>'+
    '<figcaption><div class="mapLegend"><span><i class="legendStart"></i>'+(route.referenceOnly ? 'Referencia' : 'Viaje rápido')+'</span><span><i class="legendTarget"></i>'+target+'</span></div><div class="mapCaption">'+
    (terrain ? 'Mapa de la zona' : 'Esquema de orientación')+' · Distancia en línea recta. '+(route.kind === 'ground' ? 'Busca los brillos alrededor del punto rojo.' : '')+'</div></figcaption></figure>';
}
function showRoute() {
  const item = routeItems[routeItemId], route = item.routes[Number($('routeSelect').value)];
  $('routeRegion').textContent = [route.region,route.area].filter(Boolean).join(' · ');
  const links = [[route.coordSource,'Coordenadas'],[route.source,route.kind === 'ground' ? 'Coordenadas del punto' : 'Fuente de obtención'],
    [route.pool,'Objetos de esta zona'],[route.dropSource,'Tabla de botín'],[route.anchorSource,'Punto de viaje'],[route.credit || mapLayers[route.terrain]?.credit,'Fuente del mapa']];
  const refs = links.filter(([url]) => url).map(([url,label]) => '<a href="'+esc(url)+'" target="_blank" rel="noreferrer">'+label+'</a>').join('');
  let figure = '';
  if (route.image) figure = '<figure class="mapFigure"><img alt="Ubicación de '+esc(route.anchor)+' en el mapa del juego" src="'+esc(route.image)+'"></figure>';
  else if (route.start && route.point) figure = bearingChart(route);
  if (route.anchorImage) figure += '<details class="anchorPhoto"><summary>Ver «'+esc(route.anchor)+'» en el mapa del juego</summary><img loading="lazy" src="'+esc(route.anchorImage)+'" alt="Marcador de partida: '+esc(route.anchor)+'"></details>';
  const conditions = route.condition ? '<p class="routeCondition">'+esc(route.condition)+'</p>' : '';
  const views = route.terrain ? '<div class="mapViews" role="group" aria-label="Escala del mapa">' +
    [['detail','Detalle'],['area','Entorno'],['region','Mapa completo']].map(([value,label]) =>
      '<button data-scale="' + value + '" aria-pressed="' + (mapView === value) + '">' + label + '</button>').join('') + '</div>' : '';
  $('routeBody').innerHTML = '<p class="routeSummary">'+esc(route.text)+'</p>'+conditions+views+figure+
    (route.detail ? '<p>'+esc(route.detail)+'</p>' : '')+
    (route.kind === 'ground' ? '<p class="routeMeta">'+(route.weight === route.totalWeight ?
      'Este grupo de recolección solo contiene el objeto buscado.' :
      'En este punto también pueden aparecer otros materiales. Puedes elegir otra ubicación en el selector.')+'</p>' : '')+
    '<div class="routeSources">'+refs+'</div>';
}
function openRoute(id, choice = 0) {
  routeItemId = id; mapView = 'detail';
  const item = routeItems[id];
  const rarity = mode === 'gemas' ? rarityNames[item.rarity] : '';
  $('routeTitle').textContent = item.name + (rarity ? ' · ' + rarity : '');
  $('routeSelect').innerHTML = item.routes.map((route,i) => '<option value="'+i+'">'+esc(methodNames[route.kind]+' · '+(route.anchor || route.region))+'</option>').join('');
  $('routeSelect').parentElement.hidden = item.routes.length < 2;
  $('routeSelect').value = String(choice);
  showRoute(); $('routeDialog').showModal();
}
$('routeSelect').addEventListener('change',() => { mapView = 'detail'; showRoute(); });
$('routeBody').addEventListener('click',event => {
  const button = event.target.closest('[data-scale]');
  if (!button) return;
  mapView = button.dataset.scale; showRoute();
  $('routeBody').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
});
$('routeDialog').addEventListener('click',e => { if (e.target === $('routeDialog')) $('routeDialog').close(); });

const rankLabels = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
const rarityNames = ['Común','Raro','Legendario'];
let chosenGem = 0, chosenRank = 0;

function needsFor(recipe) {
  return recipe.ether ? [...recipe.needs, ['ether', recipe.ether]] : recipe.needs;
}
const forgeIndex = forge.gems.map(gem => gem.ranks.map(recipe => normalized([
  gem.name, gem.en, gem.category, recipe.effect, ...needsFor(recipe).map(([id]) => {
    const material = routeItems[id];
    return material.name + ' ' + (material.en || '') + ' ' + (rarityNames[material.rarity] || '');
  })
].join(' '))));

function renderForge() {
  const tokens = normalized($('gemQuery').value.trim()).split(/\s+/).filter(Boolean);
  const hits = forgeIndex.map(ranks => ranks.map(text => tokens.every(t => text.includes(t))));
  const visible = forge.gems.map((_,i) => i).filter(i => hits[i].some(Boolean));
  if (visible.length && !visible.includes(chosenGem)) chosenGem = visible[0];
  $('gemChoices').innerHTML = visible.map(i => '<button class="choice' + (i===chosenGem ? ' active' : '') +
    '" data-gem="'+i+'" aria-pressed="'+(i===chosenGem)+'">'+icon('gem')+esc(forge.gems[i].name)+'</button>').join('');
  $('gemSelect').innerHTML = visible.map(i => '<option value="'+i+'">'+esc(forge.gems[i].name)+'</option>').join('');
  $('gemSelect').disabled = !visible.length;
  if (!visible.length) {
    $('gemRecipe').innerHTML = '<div class="empty" role="status">No se han encontrado gemas ni materiales con ese nombre.<button data-clear-gems>Borrar búsqueda</button></div>';
    return;
  }
  $('gemSelect').value = String(chosenGem);
  if (!hits[chosenGem][chosenRank]) chosenRank = hits[chosenGem].indexOf(true);
  const gem = forge.gems[chosenGem], recipe = gem.ranks[chosenRank];
  const rankButtons = rankLabels.map((label,i) => '<button data-rank="'+i+'" aria-label="Rango '+label+
    '" aria-pressed="'+(i===chosenRank)+'"'+(hits[chosenGem][i] ? '' : ' disabled')+'>'+label+'</button>').join('');
  const rows = needsFor(recipe).map(([id,qty]) => {
    const m = routeItems[id], rarity = rarityNames[m.rarity];
    const choice = gem.en === 'Ironclad' && chosenRank === 0 && id === 3245 ? m.routes.findIndex(r=>r.kind==='quest') : 0;
    const label = rarity ? '<small class="materialRarity rarity'+m.rarity+'">'+rarity+'</small>' : '';
    return '<tr><td><span class="itemName">'+itemGlyph(m)+'<span>'+esc(m.name)+label+'</span></span></td>'+
      '<td><span class="qty">×'+qty+'</span></td><td>'+locationCell(id, choice)+'</td></tr>';
  }).join('');
  $('gemRecipe').innerHTML = '<div class="directory"><span class="rule"></span>'+esc(gem.category)+'</div>'+
    '<div class="sectionTop"><h2>'+esc(gem.name)+'</h2></div>'+
    '<div class="rankPicker"><span class="sideLabel">Rango</span><div class="rankButtons" role="group" aria-label="Rango de la gema">'+rankButtons+'</div></div>'+
    '<section class="gemCard"><div class="gemEffect"><span class="gemMark">'+icon('gem')+'</span><div><h3>Materiales del rango '+rankLabels[chosenRank]+'</h3>'+
    '<p>'+esc(recipe.effect)+'</p></div></div><div class="inside"><table class="objects"><thead><tr><th>Material</th><th>Cant.</th><th>Dónde conseguirlo</th></tr></thead>'+
    '<tbody>'+rows+'</tbody></table><div class="coinCost">También puedes forjarla con <strong>'+recipe.coins+' '+(recipe.coins===1?'moneda nopon de oro':'monedas nopon de oro')+'</strong>. <button class="coinLink" data-route="gold">Dónde conseguirlas</button></div></div></section>';
}
$('gemQuery').addEventListener('input',renderForge);
$('gemChoices').addEventListener('click',e => {
  const btn = e.target.closest('[data-gem]');
  if (!btn) return;
  chosenGem = Number(btn.dataset.gem); renderForge();
  $('gemChoices').querySelector('[aria-pressed=true]').focus({preventScroll:true});
});
$('gemSelect').addEventListener('change',e => {chosenGem = Number(e.target.value); renderForge();});
$('gemRecipe').addEventListener('click',e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.route) return openRoute(btn.dataset.route, Number(btn.dataset.choice || 0));
  if (btn.hasAttribute('data-clear-gems')) {$('gemQuery').value = ''; renderForge(); $('gemQuery').focus();return;}
  if (btn.hasAttribute('data-rank')) {
    chosenRank = Number(btn.dataset.rank); renderForge();
    $('gemRecipe').querySelector('[data-rank][aria-pressed=true]').focus({preventScroll:true});
  }
});
$('numG').textContent = forge.gems.length;
$('numR').textContent = forge.gems.reduce((sum,g) => sum + g.ranks.length,0);

window.addEventListener('hashchange', setMode);
$('numC').textContent = cards.length; $('numI').textContent = byItem.size;
updateProgress(); updateColonies(); setMode();
