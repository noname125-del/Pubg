# PUBG 선수 취향표 · Vercel 배포

압축을 푼 폴더에서 `index.html`, `vercel.json`, `roster.json` 및 `logo-*.png`를 포함한 파일을 한 위치에 둡니다.

## GitHub 연결

1. GitHub 저장소를 만든 뒤 압축을 푼 폴더 **안의 파일들**을 저장소 최상단에 업로드합니다.
2. Vercel에서 **Add New → Project**를 선택하고 저장소를 **Import**합니다.
3. **Root Directory**를 저장소 최상단(`./`)으로 두고 **Deploy**를 누릅니다. 빌드와 결과 디렉터리는 `vercel.json`에서 설정합니다.

## CLI

Node.js가 설치된 컴퓨터에서는 `vercel.json`이 있는 폴더에서 아래 명령으로 배포할 수 있습니다.

```sh
npx vercel deploy --prod
```

팀과 선수의 등급은 열린 주소의 브라우저에 저장됩니다. Vercel 주소에서 처음 열면 이전 Work 주소와 별개의 선택 상태로 시작합니다.
