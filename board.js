export const grades = [
  { name: '최애', dot: '#c72569', bg: '#f9c5db' },
  { name: '좋아함', dot: '#d55615', bg: '#ffdabf' },
  { name: '호감', dot: '#997000', bg: '#ffe69e' },
  { name: '생각없음', dot: '#727983', bg: '#e2e6ee' },
  { name: '스루 가능', dot: '#16754b', bg: '#ccebd9' },
  { name: '지뢰', dot: '#bc3028', bg: '#ffc9c5' },
];
export const scopes = { ALL: '전체', KR: '국내', INT: '해외' };
export const groups = [
  { id: 'KR', name: '국내', note: 'PWS 프로팀 · PGC 한국 진출팀 포함' },
  { id: 'INT', name: '해외', note: 'PGC 출전팀' },
];
export const getRoster = async () => {
  const response = await fetch(new URL('./roster.json', import.meta.url));
  if (!response.ok) throw new Error('로스터를 불러올 수 없습니다.');
  return (await response.json()).teams;
};
export function groupTeams(teams, scope) {
  return groups.filter(group => scope === 'ALL' || scope === group.id)
    .map(group => ({...group, teams: teams.filter(team => team.region === group.id)}));
}
export function validateMarks(input, teams) {
  const ids = new Set(teams.flatMap(team => [team.team_id, ...team.players.map(player => player.player_id)]));
  return Object.fromEntries(Object.entries(input || {}).filter(([id, value]) =>
    ids.has(id) && Number.isInteger(value) && value >= 0 && value < grades.length));
}

function logoImage(path) {
  const image = new Image();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('로고를 불러오는 시간이 초과됐습니다.')), 12000);
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = () => { clearTimeout(timer); reject(new Error('팀 로고를 불러오지 못했습니다.')); };
    image.src = new URL(path, import.meta.url).href;
  });
}

export async function renderPng(teams, scope, marks) {
  const sections = groupTeams(teams, scope);
  const selected = sections.flatMap(section => section.teams);
  const logos = await Promise.all(selected.map(team => logoImage(team.local_asset_path)));
  const images = new Map(selected.map((team, index) => [team.team_id, logos[index]]));
  if (document.fonts) await document.fonts.ready;

  const canvas = document.createElement('canvas');
  const width = 1280, outer = 32, columns = 5, gutter = 12, head = 95, row = 33;
  const cardW = (width - outer * 2 - gutter * (columns - 1)) / columns;
  const cardH = head + row * Math.max(...selected.map(team => team.players.length)) + 8;
  const titleSpace = 150, sectionSpace = 42;
  const height = titleSpace + sections.reduce((sum, section) => sum + sectionSpace +
    Math.ceil(section.teams.length / columns) * (cardH + gutter), 0) + 38;

  const scale = Math.min(2, Math.sqrt(7_500_000 / (width * height)));
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이미지를 그릴 수 없습니다.');
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.textBaseline = 'middle';
  const font = '"Apple SD Gothic Neo","Noto Sans CJK KR",system-ui,sans-serif';
  const rounded = (x,y,w,h,r,fill,stroke) => {
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  };
  const write = (text,x,y,size,weight,color,maxWidth,align='left') => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text,x,y,maxWidth);
  };
  const ink = '#221f1b', soft = '#625a50', line = '#e8e1d5';
  ctx.fillStyle = '#fffdf8'; ctx.fillRect(0,0,width,height);
  write('PUBG BATTLEGROUNDS  /  2026',outer,30,15,800,'#9c3e0b',500);
  write('PUBG 선수 취향표',outer,70,41,900,ink,630);
  write(`${scopes[scope]} · ${selected.length}팀 · 대회 등록 명단`,outer,109,17,600,soft,430);
  const legendWidth = 107;
  grades.forEach((grade,index) => {
    const x = width - outer - legendWidth * grades.length + legendWidth * index;
    rounded(x,88,legendWidth-7,34,8,grade.bg);
    rounded(x+9,101,9,9,4.5,grade.dot);
    write(grade.name,x+24,105,15,750,ink,legendWidth-34);
  });

  let top = titleSpace;
  for (const section of sections) {
    write(`${section.name}  ${section.teams.length}팀`,outer,top+11,22,850,ink,145);
    write(section.note,outer+152,top+11,15,600,soft,660);
    top += sectionSpace;
    section.teams.forEach((team,index) => {
      const x = outer + (index % columns) * (cardW+gutter);
      const y = top + Math.floor(index/columns) * (cardH+gutter);
      const teamGrade = grades[marks[team.team_id]];
      rounded(x,y,cardW,cardH,12,'#ffffff',line);
      rounded(x+1,y+1,cardW-2,head-1,10,teamGrade?.bg || '#f8f5ef');
      if (teamGrade) rounded(x+6,y+12,4,head-26,2,teamGrade.dot);
      const logo = images.get(team.team_id);
      if (team.logo_backdrop === 'dark') rounded(x+cardW/2-37,y+7,74,51,8,'#2c2c33');
      const maxHeight = team.logo_backdrop === 'dark' ? 40 : 47;
      const ratio = Math.min(64/logo.width,maxHeight/logo.height);
      const w = logo.width*ratio, h = logo.height*ratio;
      ctx.drawImage(logo,x+(cardW-w)/2,y+9+(47-h)/2,w,h);
      write(team.display_name,x+cardW/2,y+73,17,850,ink,cardW-20,'center');
      team.players.forEach((player,p) => {
        const grade = grades[marks[player.player_id]];
        const py = y+head+4+row*p;
        if (grade) {
          rounded(x+5,py,cardW-10,row-3,5,grade.bg);
          rounded(x+8,py+4,3,row-11,1.5,grade.dot);
        }
        write(player.nickname,x+cardW/2,py+(row-3)/2,17,650,ink,cardW-20,'center');
      });
    });
    top += Math.ceil(section.teams.length/columns)*(cardH+gutter);
  }
  write('PWS Phase 2 · PGC 2026   |   2026.12.05 확인',outer,height-24,13,600,soft,width-outer*2);
  return new Promise((resolve,reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('PNG 인코딩에 실패했습니다.'));
  },'image/png'));
}

export async function publishLocalPng(file) {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return null;
  try {
    if (!navigator.serviceWorker.controller) return null;
    const token = crypto.randomUUID();
    const url = new URL(`./exports/${token}.png`,location.href);
    const cache = await caches.open('pubg-png-v1');
    const old = await cache.keys();
    await Promise.all(old.slice(0,Math.max(0,old.length - 9)).map(request => cache.delete(request)));
    await cache.put(url,new Response(file,{headers:{'Content-Type':'image/png'}}));
    return url.href;
  } catch { return null; }
}

