# Work Efficiency Workspace

Windows에서 개발하고 macOS에서도 동일하게 빌드·사용할 수 있도록 설계된 **Tauri v2 + Rust + React** 기반 업무 효율화 플러그인 워크스페이스입니다.

## 주요 특징

- **크로스 플랫폼 설계 (Windows & macOS)**
  - OS 종속 경로나 스크립트 없이 `std::path::PathBuf`와 Tauri 표준 경로 API(`app_local_data_dir`, `app_log_dir`)만 사용합니다.
  - 단축키는 OS에 맞춰 자동 분기됩니다 (`macOS: ⌘`, `Windows: Ctrl`).
- **플러그인형 워크스페이스 대시보드**
  - 좌측 카테고리 사이드바(`전체 보기` + 카테고리별 필터), 실시간 플러그인 검색(`⌘K` / `Ctrl+K`), 라이트/다크 모드 전환, `Edit Workspace` 모드(드래그 앤 드롭 정렬, 카테고리/플러그인 편집)를 제공합니다.
- **전역 에러 바운더리 (`GlobalErrorBoundary`)**
  - 렌더링 크래시 시 `@tauri-apps/plugin-log`로 OS 표준 로그 폴더에 자동 기록하고, AI(Antigravity)에게 전달할 수 있는 트러블슈팅 리포트 원클릭 복사 UI를 제공합니다.
- **첫 번째 플러그인: Markdown Editor**
  - 폴더 관리, 문서 제목·내용 통합 검색, 편집/분할/미리보기(GFM) 모드, `⌘S` / `Ctrl+S` 저장을 지원합니다.

## 실행, 빌드 및 앱 등록 스크립트

### Windows (PowerShell)

```powershell
# 개발 모드 기동 (HMR)
.\scripts\windows\dev.ps1

# 릴리스 빌드 + 바로 기동 (인스톨러 패키징 생략으로 빠름)
.\scripts\windows\build-and-run.ps1

# 릴리스 빌드 + Windows 인스톨러(NSIS/MSI) 생성 및 실행
.\scripts\windows\build-and-install.ps1

# 릴리스 빌드 + 관리자 권한 없이 시작 메뉴 앱 빠른 등록 (+ 바탕화면 바로가기 선택)
.\scripts\windows\build-and-install.ps1 -QuickRegister
.\scripts\windows\build-and-install.ps1 -QuickRegister -DesktopShortcut
```

### macOS (Terminal / bash)

최초 체크아웃 시 실행 권한 부여가 필요하면 `chmod +x scripts/macos/*.sh`를 한 번 실행하세요.

```bash
# 개발 모드 기동 (HMR)
./scripts/macos/dev.sh

# 릴리스 .app 번들 빌드 + 바로 기동
./scripts/macos/build-and-run.sh

# 릴리스 .app 번들 빌드 + Applications 앱 등록 및 실행
# (/Applications 쓰기 권한이 없으면 자동으로 ~/Applications에 설치)
./scripts/macos/build-and-install.sh

# 옵션 예시
./scripts/macos/build-and-install.sh --user        # ~/Applications 강제 설치 (관리자 권한 불필요)
./scripts/macos/build-and-install.sh --system      # /Applications 강제 설치
./scripts/macos/build-and-install.sh --dmg         # 배포용 .dmg까지 함께 생성
./scripts/macos/build-and-install.sh --no-launch   # 설치만 하고 자동 실행 생략
```

## 새 플러그인 추가 방법

1. `src/pages/<PluginName>/index.tsx` 컴포넌트를 작성합니다.
2. 데이터 저장이 필요하면 `src/lib/store.ts`의 `getPluginStoreData` / `savePluginStoreData`를 사용합니다.
3. `src/lib/pluginRegistry.tsx`의 `PLUGIN_REGISTRY`에 플러그인을 등록합니다.
   - `App.tsx`의 라우트와 대시보드의 플러그인 카탈로그에 자동으로 반영됩니다.
