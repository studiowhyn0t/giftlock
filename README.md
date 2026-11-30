# Gift Locker · 그냥은 못 줘

기프티콘 이미지를 미션 뒤에 잠가서 링크로 보내는 사이트.

미션: 얼리버드(받는 사람 지역 기준 아침 4~9시), n번 탭, 특정 장소(반경 안), 깜지(문장 직접 타이핑).

- `index.html` — 화면 전체 (정적)
- `api/create.js` — 선물 저장 (Vercel Blob)
- `api/gift.js` — 선물 정보 (이미지 주소·목표 좌표 제외)
- `api/open.js` — 서버에서 미션 확인 후 이미지 주소 전달

환경 변수: `BLOB_READ_WRITE_TOKEN` (Vercel Blob 스토어를 프로젝트에 연결하면 자동으로 생김)
