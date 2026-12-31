# 햇반장

월급에서 나갈 돈을 빼고, 얼마나 저축할지 달마다 정리하는 개인 장부 웹앱입니다.

- **월별**: 고정비, 저축, 주고받을 돈. 완료한 줄은 진하게 칠해집니다.
- **자산 / 저축계획**: 통장별 증감과 적금 일정
- **백업**: 엑셀 내려받기와 되돌리기, 백업 주기 알림

빌드 과정이 없는 정적 페이지입니다. `main`에 푸시하면 GitHub Pages에 배포됩니다.
로그인과 저장은 Firebase를 쓰고, 기록은 로그인한 본인만 읽고 쓸 수 있습니다.

> 이 레포는 공개 상태입니다. 엑셀 백업 파일이나 실제 가계부 내용은 커밋하지 마세요.

## 처음 한 번 하는 설정

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만듭니다. (무료 Spark 요금제, 애널리틱스는 꺼도 됨)
2. **Authentication > 로그인 방법**에서 **Google**을 사용 설정합니다.
3. **Authentication > 설정 > 승인된 도메인**에 `hatbann.github.io`를 추가합니다.
4. **Firestore Database**를 만듭니다. 위치는 `asia-northeast3`(서울), **프로덕션 모드**로 시작합니다.
5. Firestore의 **규칙** 탭에 [`firestore.rules`](firestore.rules) 내용을 붙여 넣고 **게시**합니다.
6. **프로젝트 설정 > 내 앱**에서 웹 앱(`</>`)을 추가하고, 나온 값을 [`config.js`](config.js)에 넣어 푸시합니다.
7. 사이트에서 구글로 로그인한 다음, **Authentication > 설정 > 사용자 작업**에서 **만들기(가입) 사용 설정**을 끕니다. 이후에는 다른 사람이 가입할 수 없습니다.

`config.js`의 값은 공개돼도 되는 식별자입니다. 데이터는 로그인과 `firestore.rules`가 지킵니다.
서비스 계정 키(`.json`)는 진짜 비밀이므로 절대 커밋하지 마세요.

## 로컬에서 테스트

```bash
npx firebase-tools emulators:start --project demo-hatbanjang
```

```bash
python3 -m http.server 5000
```

`http://localhost:5000/?emulator`를 열면 실제 데이터 대신 에뮬레이터에 연결됩니다.
