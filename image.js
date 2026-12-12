import { scopes, getRoster, validateMarks, renderPng, publishLocalPng } from './board.js';
const status = document.getElementById('image-status');
try {
  const data = JSON.parse(decodeURIComponent(location.hash.slice(1)));
  if (!Object.hasOwn(scopes,data.scope)) throw new Error('이미지 링크를 확인해 주세요.');
  const teams = await getRoster();
  const marks = validateMarks(data.marks,teams);
  const blob = await renderPng(teams,data.scope,marks);
  const url = URL.createObjectURL(blob);
  const image = document.getElementById('output');
  image.src = url;
  image.hidden = false;
  const save = document.getElementById('save-image');
  save.href = url;
  save.download = `PUBG-2026-${data.scope.toLowerCase()}.png`;
  save.hidden = false;
  status.textContent = '이미지를 길게 눌러 사진을 저장할 수 있어요.';
  const original = await publishLocalPng(blob);
  if (original) {
    const link = document.getElementById('original-image');
    link.href = original;
    link.hidden = false;
  }
} catch (error) {
  status.textContent = error instanceof SyntaxError ? '취향표에서 PNG를 만든 뒤 이미지 열기를 눌러 주세요.' : error.message;
}
