import { Database } from 'lucide-react';

export default function DataUpload() {
  return (
    <div className="gate"><span className="big"><Database /></span><div>
      <b>대입 데이터 업로드는 3단계에서 열려요</b>
      <p className="mute small" style={{ marginTop: 4 }}>엑셀·CSV를 올리면 열 이름을 표준 항목에 자동으로 짝짓고, 출처별 템플릿으로 저장해서 다음 해에는 그대로 재사용하는 화면이에요. 데이터베이스 표(datasets, import_templates, results)는 이미 만들어 두었어요.</p>
    </div></div>
  );
}
