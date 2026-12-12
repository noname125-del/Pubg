import { grades, scopes, getRoster, groupTeams, validateMarks, renderPng } from './board.js';

const KEY = 'pubg-preferences-v1';
const $ = id => document.getElementById(id);
const board = $('board');
const dialog = $('export-dialog');
let teams, marks = {}, grade = null, scope = 'ALL', pngUrl, pngFile;
let exportGeneration = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(name, className) {
  const node = element('button',className,name);
  node.type = 'button';
  return node;
}
function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}
function setColors(node, value) {
  const color = grades[value];
  if (color) {
    node.style.setProperty('--grade-bg',color.bg);
    node.style.setProperty('--grade-dot',color.dot);
  } else {
    node.style.removeProperty('--grade-bg');
    node.style.removeProperty('--grade-dot');
  }
}
function saveMarks() {
  try {
    localStorage.setItem(KEY,JSON.stringify({version:1,marks}));
    return true;
  } catch {
    notice('이 브라우저에서 선택을 저장할 수 없습니다. 현재 화면에서는 계속 편집하고 PNG로 저장할 수 있어요.');
    return false;
  }
}
function loadMarks() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved?.version === 1) return validateMarks(saved.marks,teams);
    const previous = JSON.parse(localStorage.getItem('pubg-pref-v2') || 'null');
    if (!previous?.marks) return {};
    const migrated = {};
    for (const team of teams) {
      for (const name of [team.display_name,...(team.legacy_names || [])]) {
        const oldValue = previous.marks[JSON.stringify([name,''])];
        if (Number.isInteger(oldValue)) migrated[team.team_id] = oldValue;
        for (const player of team.players) {
          const aliases = [player.nickname,...(player.legacy_names || [])];
          const match = aliases.map(alias => previous.marks[JSON.stringify([name,alias])]).find(Number.isInteger);
          if (match !== undefined) migrated[player.player_id] = match;
        }
      }
    }
    return validateMarks(migrated,teams);
  } catch {
    notice('저장된 선택을 불러오지 못했습니다. 현재 화면에서 계속 편집할 수 있어요.');
    return {};
  }
}
function markButton(node,id,label) {
  const value = marks[id];
  if (value === undefined) delete node.dataset.grade;
  else node.dataset.grade = value;
  setColors(node,value);
  node.setAttribute('aria-label',`${label}, ${grades[value]?.name || '미선택'}`);
}
function bindMark(node,id,label) {
  node.dataset.markId = id;
  markButton(node,id,label);
  node.addEventListener('click',() => {
    if (grade === null) {
      notice('먼저 위에서 등급을 선택하세요.');
      $('palette').querySelector('button').focus({preventScroll:true});
      return;
    }
    if (marks[id] === grade) delete marks[id];
    else marks[id] = grade;
    markButton(node,id,label);
    $('reset').disabled = !Object.keys(marks).length;
    if (saveMarks()) notice('');
  });
}
function renderBoard() {
  const fragment = document.createDocumentFragment();
  for (const section of groupTeams(teams,scope)) {
    const part = element('section','section');
    const heading = element('div','section-head');
    heading.append(element('h2',null,section.name),element('span',null,`${section.teams.length}팀 · ${section.note}`));
    const grid = element('div','grid');
    for (const team of section.teams) {
      const card = element('article','team');
      const teamButton = button(null,'team-head');
      const logoBox = element('span','logo-box');
      if (team.logo_backdrop === 'dark') logoBox.classList.add('dark-logo');
      const logo = element('img');
      logo.src = team.local_asset_path;
      logo.alt = '';
      logo.width = 38;
      logo.height = 35;
      logo.decoding = 'async';
      logo.addEventListener('error',() => notice(`${team.display_name} 로고를 불러오지 못했습니다.`),{once:true});
      logoBox.append(logo);
      teamButton.append(logoBox,element('span','team-name',team.display_name));
      bindMark(teamButton,team.team_id,team.display_name);
      const row = element('ul','roster');
      for (const player of team.players) {
        const item = element('li');
        const playerButton = button(player.nickname,'player');
        bindMark(playerButton,player.player_id,player.nickname);
        item.append(playerButton); row.append(item);
      }
      card.append(teamButton,row); grid.append(card);
    }
    part.append(heading,grid); fragment.append(part);
  }
  board.replaceChildren(fragment);
}
function controls() {
  for (const [value,category] of grades.entries()) {
    const node = button(null,'grade');
    node.dataset.value = value;
    node.setAttribute('aria-pressed','false');
    node.append(element('span','swatch'),element('span',null,category.name));
    setColors(node,value);
    node.addEventListener('click',() => {
      grade = value;
      for (const chip of $('palette').children) chip.setAttribute('aria-pressed',String(chip === node));
      notice('');
    });
    $('palette').append(node);
  }
  for (const [value,label] of Object.entries(scopes)) {
    const node = button(label);
    node.setAttribute('aria-pressed',String(scope === value));
    node.addEventListener('click',() => {
      if (scope === value) return;
      scope = value;
      for (const option of $('filters').children) option.setAttribute('aria-pressed',String(option === node));
      renderBoard();
    });
    $('filters').append(node);
  }
}
function showDialog() {
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open','');
}
function closeDialog() {
  if (typeof dialog.close === 'function') dialog.close();
  else { dialog.removeAttribute('open'); releasePng(); }
}
function releasePng() {
  exportGeneration++;
  if (pngUrl) URL.revokeObjectURL(pngUrl);
  pngUrl = pngFile = undefined;
  $('png-image').removeAttribute('src');
  $('export').disabled = false;
}
function shareSupported(file) {
  try { return Boolean(navigator.share && navigator.canShare?.({files:[file]})); }
  catch { return false; }
}
$('reset').addEventListener('click',() => {
  if (!window.confirm('국내와 해외의 모든 선택을 지울까요?')) return;
  marks = {};
  if (saveMarks()) notice('선택을 모두 지웠습니다.');
  $('reset').disabled = true;
  renderBoard();
});
$('close').addEventListener('click',closeDialog);
dialog.addEventListener('close',releasePng);
$('export').addEventListener('click',() => {
  if (!teams) return;
  const selectedScope = scope;
  const selection = {...marks};
  const generation = ++exportGeneration;
  $('export').disabled = true;
  $('save-options').hidden = $('png-image').hidden = true;
  $('png-help').textContent = `${scopes[selectedScope]} 취향표를 만드는 중…`;
  showDialog();
  (async () => {
    const blob = await renderPng(teams,selectedScope,selection);
    if (generation !== exportGeneration || !dialog.open) return;
    const name = `PUBG-2026-${selectedScope.toLowerCase()}.png`;
    pngUrl = URL.createObjectURL(blob);
    pngFile = new File([blob],name,{type:'image/png'});
    $('png-image').src = pngUrl;
    $('download').href = pngUrl;
    $('download').download = name;
    const imageLink = new URL('./image.html',location.href);
    imageLink.hash = encodeURIComponent(JSON.stringify({scope:selectedScope,marks:selection}));
    $('open-image').href = imageLink.href;
    $('share').hidden = !shareSupported(pngFile);
    $('save-options').hidden = $('png-image').hidden = false;
    $('png-help').textContent = '아이폰에서는 공유 메뉴에서 사진을 저장하거나, 이미지를 열어 길게 눌러 저장할 수 있어요.';
  })().catch(error => {
    if (generation === exportGeneration) $('png-help').textContent = `${error.message} 미리보기를 닫고 다시 시도해 주세요.`;
  });
});
$('share').addEventListener('click',async () => {
  if (!pngFile) return;
  try { await navigator.share({files:[pngFile]}); }
  catch (error) {
    if (error.name !== 'AbortError') $('png-help').textContent = '공유 메뉴를 열지 못했습니다. PNG 다운로드 또는 이미지 열기를 이용해 주세요.';
  }
});

try {
  teams = await getRoster();
  marks = loadMarks();
  controls();
  renderBoard();
  $('export').disabled = false;
  $('reset').disabled = !Object.keys(marks).length;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch (error) {
  board.textContent = error.message;
} finally {
  board.setAttribute('aria-busy','false');
}
