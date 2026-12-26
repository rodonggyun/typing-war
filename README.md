# 타자전쟁

문장을 타자로 쳐서 유닛을 소환하고 상대 성을 무너뜨리는 실시간 대전 게임 (1:1 ~ 4:4, 컴퓨터 대전 포함).

## 내 컴퓨터에서 실행

Node.js 18 이상이 필요합니다.

    npm install
    npm start

브라우저에서 http://localhost:3000 을 엽니다. 같은 와이파이의 다른 기기는 `http://<이 컴퓨터의 IP>:3000` 으로 들어옵니다(방화벽 허용 필요).
컴퓨터 대전만 할 때는 `public/index.html` 을 두 번 눌러 열어도 됩니다.

## 인터넷에 올리기

가입부터 확인까지의 순서는 [배포안내.md](배포안내.md)에 있습니다. Render용 설정은 `render.yaml` 입니다.

WebSocket을 지원하는 Node.js 호스팅(Render, Railway, Fly.io, 개인 서버 등)이 필요합니다. 정적 파일만 올리는 곳(GitHub Pages 등)에서는 컴퓨터 대전만 됩니다.

- 설치 명령: `npm install`
- 시작 명령: `npm start`
- 포트: 호스팅이 주는 `PORT` 환경 변수를 자동으로 씁니다.
- 방 정보는 서버 메모리에 있으므로 서버는 한 대(인스턴스 1개)로 돌립니다.

## 고치기

- 유닛 문장, 체력, 공격력: `public/js/sim.js` 의 `UNITS`
- 컴퓨터 타자 속도: 같은 파일의 `DIFF` (cpm = 분당 타수)
- 유닛 그림: `public/js/draw.js` 의 `ART`
- 균형 확인: `npm run balance`, 온라인 기능 테스트: `npm test`
