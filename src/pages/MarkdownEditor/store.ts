import { getPluginStoreData, savePluginStoreData } from "../../lib/store";

export interface MarkdownFile {
  id: string;
  folderId: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface MarkdownFolder {
  id: string;
  name: string;
}

export interface MarkdownData {
  folders: MarkdownFolder[];
  files: MarkdownFile[];
}

const DEFAULT_DATA: MarkdownData = {
  folders: [
    { id: "work_notes", name: "업무 노트" },
    { id: "meeting_notes", name: "회의록" },
    { id: "research", name: "자료 조사" },
  ],
  files: [
    {
      id: "welcome",
      folderId: "work_notes",
      title: "Work Efficiency 시작하기",
      content: `# Work Efficiency 마크다운 에디터

업무 중 필요한 회의록, 기술 조사 메모, 체크리스트를 마크다운으로 정리해보세요.

## 주요 기능
- **폴더별 정리**: 좌측 사이드바에서 업무 주제별 폴더를 생성하고 문서를 분류할 수 있습니다.
- **통합 검색**: 폴더 이름뿐 아니라 문서 제목과 본문까지 빠르게 검색합니다.
- **편집 / 분할 / 미리보기**: GFM(표, 체크박스, 코드 블록)을 지원합니다.
- **크로스 플랫폼 저장**: Windows와 macOS 모두 동일한 로컬 데이터 경로에 안전하게 저장됩니다.

### 체크리스트 예시
- [x] 워크스페이스 기반 앱 세팅
- [ ] 슬랙 링크 보관함 플러그인 기획
- [ ] 자료 검색 / 리서치 플러그인 추가
`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ],
};

export async function getMarkdownData(): Promise<MarkdownData> {
  return getPluginStoreData<MarkdownData>("markdown_editor", DEFAULT_DATA);
}

export async function saveMarkdownData(data: MarkdownData): Promise<void> {
  await savePluginStoreData("markdown_editor", data);
}
