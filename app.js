/* =========================================================================
   하워드 막스 기준 버블 진단 — 데이터 & 로직
   출처: Oaktree Capital 메모 (bubble.com 2000 / On Bubble Watch 2025 /
         Is It a Bubble? 2025) — 엘리트클럽
   ========================================================================= */

/* =========================================================================
   ⚙️ 설정 — 구글 시트(Apps Script) 웹앱 주소를 아래 따옴표 안에 붙여넣으세요.
   설정 방법은 SETUP.md 참고. 비워두면 제출/종합결과만 비활성화되고
   나머지 진단 기능은 정상 작동합니다.
   예) const SHEET_API_URL = 'https://script.google.com/macros/s/AKfy.../exec';
   ========================================================================= */
const SHEET_API_URL = '';

/* ---------- 1. 10개 진단 항목 ---------- */
const CRITERIA = [
  {
    no: 1,
    title: '"이번엔 다르다" 는 말이 들린다',
    criterion: '역사적 선례 부재를 이유로 전통 밸류에이션 기준이 무시되기 시작할 때',
    example: "'AI는 닷컴과 다르다', 'PER은 의미없다'",
  },
  {
    no: 2,
    title: '"어떤 가격도 너무 높지 않다" 는 믿음',
    criterion: '특정 자산의 가격 상단을 상상할 수 없게 되는 순간 (No price too high)',
    example: "'$8,400억도 싸다', '목표가 없음'",
  },
  {
    no: 3,
    title: 'FOMO가 투자 결정을 지배한다',
    criterion: "수익률 분석보다 '뒤처질 공포'가 매수 이유가 되는 상태",
    example: "'남들 다 사는데 나만 없으면 어떡해'",
  },
  {
    no: 4,
    title: '비전문가가 대거 시장에 유입된다',
    criterion: '평소 투기와 거리가 먼 사람들(구두닦이, 택시기사)이 종목 추천을 시작할 때',
    example: '직장 동료, 부모님이 특정 종목 문의',
  },
  {
    no: 5,
    title: '전설적 투자자들이 무시된다',
    criterion: "워런 버핏·레이 달리오 등이 '시대에 뒤처진 사람'으로 조롱받는 분위기",
    example: "'버핏은 AI를 모른다', '막스는 겁쟁이'",
  },
  {
    no: 6,
    title: '적자 기업이 천문학적 밸류를 인정받는다',
    criterion: 'FCF가 마이너스인 기업에 역대급 밸류에이션이 적용되고 이것이 당연시됨',
    example: '오픈AI $8,400억 (2030년까지 적자)',
  },
  {
    no: 7,
    title: '새로운 밸류에이션 지표가 발명된다',
    criterion: "기존 PER·PBR이 '의미없다'며 검증 안 된 새 지표가 정당화 도구로 남발됨",
    example: 'ARR 성장률, Forward P/S, GMV 성장률',
  },
  {
    no: 8,
    title: 'IPO 러시가 일어나고 있다',
    criterion: '적자 기업들이 줄줄이 공모시장에 나오며 증권사가 매우 바빠지는 시기',
    example: '스페이스X·오픈AI·앤스로픽 동시 상장 준비',
  },
  {
    no: 9,
    title: '언론이 투자 성공담을 매일 쏟아낸다',
    criterion: '재테크 성공담이 뉴스 1면을 장식하고 AI·코인 투자자가 영웅이 되는 분위기',
    example: 'GTC·오픈AI 자금조달이 매주 역대급 뉴스',
  },
  {
    no: 10,
    title: '회의론자가 완전히 침묵한다',
    criterion: '버블을 경고하는 전문가가 압박을 받아 발언을 중단하거나 입장을 바꿈 → 최후 단계 신호',
    example: '그린스펀 1996 경고 후 2년 침묵, 비판하면 조롱',
  },
];

/* ---------- 2. 판정 옵션 (점수 가중치) ---------- */
// 부분 해당 = 0.5점 (사용자 확정). 미해당·미확인 = 0점.
const VERDICTS = [
  { key: 'yes', label: '해당', weight: 1 },
  { key: 'partial', label: '부분 해당', weight: 0.5 },
  { key: 'no', label: '미해당', weight: 0 },
  { key: 'unknown', label: '미확인', weight: 0 },
];

// 제출 시 판정을 짧은 문자로 압축 (서버 전송용)
const VERDICT_TO_CHAR = { yes: 'y', partial: 'p', no: 'n', unknown: 'u' };
const CHAR_TO_VERDICT = { y: 'yes', p: 'partial', n: 'no', u: 'unknown' };

/* ---------- 3. 점수 구간별 진단 단계 & 전략 ---------- */
// 경계: <3 안전 / 3~<5 주의 / 5~<8 경고 / >=8 위험
const STAGES = [
  {
    id: 'safe',
    min: 0, max: 3,
    badge: '✅ 안전 구간',
    range: '0 ~ 2점대',
    principle: '정상적 분석으로 접근 가능. 전통적 밸류에이션 유효.',
    strategy: '가치투자 원칙 적용. PER·PBR·DCF 정상 사용. 저평가 자산 적극 발굴.',
    warning: '과도한 낙관 금물. 항상 하방 리스크 점검.',
  },
  {
    id: 'caution',
    min: 3, max: 5,
    badge: '⚠️ 주의 구간',
    range: '3 ~ 4점대',
    principle: '일부 과열 신호. 밸류에이션을 보수적으로 재점검하라.',
    strategy: '고밸류에이션 자산 비중 축소. 안전마진 확대. 현금 비중 점진 확대.',
    warning: 'FOMO 신호 시작. 주변 대화에서 투자 성공담 증가 여부 체크.',
  },
  {
    id: 'warning',
    min: 5, max: 8,
    badge: '🔶 경고 구간',
    range: '5 ~ 7점대',
    principle: '심리 과열 진행 중. 포지션 규모를 신중하게 조정하라.',
    strategy: '신규 진입 최소화. 기존 포지션 분할 매도. 1~3층(에너지·반도체·네트워크) 집중.',
    warning: 'IPO 러시, 언론 홍수, 새 지표 발명 여부 주시.',
  },
  {
    id: 'danger',
    min: 8, max: 10.0001,
    badge: '🚨 위험 구간',
    range: '8 ~ 10점',
    principle: '이성이 사라진 상태. 신규 진입보다 리스크 관리를 최우선.',
    strategy: '헥토콘·신규 IPO 진입 회피. 검증된 현금흐름 자산 집중. 지수 헤지 고려.',
    warning: '회의론자 침묵 여부가 핵심. 전설적 투자자 조롱 시작 = 최후 경보.',
  },
];

/* ---------- 4. AI 5-Layer Cake (층별 투자 확실성) ---------- */
const LAYERS = [
  { floor: '1층 | 에너지', sector: '전력·원전', stocks: 'CEG, VST, GEV, 한화에어로스페이스', certainty: '★★★★★ 최상', weight: '비중 확대 유지' },
  { floor: '2층 | 반도체', sector: 'AI칩·HBM', stocks: 'NVDA, AMD, AVGO, TSM, SK하이닉스', certainty: '★★★★☆ 높음', weight: '코어 비중 유지' },
  { floor: '3층 | 네트워킹', sector: '광통신·CPO', stocks: 'EQIX, COHR, 한미반도체', certainty: '★★★★☆ 높음', weight: '적정 비중 유지' },
  { floor: '4층 | 클라우드', sector: 'SaaS·클라우드', stocks: 'MSFT, AMZN, GOOGL, CRM, PLTR', certainty: '★★★☆☆ 중간', weight: '선별적 보유' },
  { floor: '5층 | AI앱', sector: '헥토콘·IPO', stocks: '오픈AI, 앤스로픽 (상장 후)', certainty: '★★☆☆☆ 낮음', weight: 'IPO 후 검증 후 진입' },
];

/* ---------- 5. 역사별 버블 비교 ---------- */
const HISTORY_COLS = ['남해버블 1720', '닷컴버블 2000', '서브프라임 2008', '코인버블 2021', 'AI시장 2026'];
const HISTORY_ROWS = [
  { label: '"이번엔 다르다"', cells: ['O', 'O', 'O', 'O', 'O'] },
  { label: '"어떤 가격도 너무 높지 않다"', cells: ['O', 'O', 'O', 'O', '△'] },
  { label: 'FOMO 지배', cells: ['O', 'O', 'O', 'O', 'O'] },
  { label: '비전문가 대거 유입', cells: ['O', 'O', '△', 'O', '△'] },
  { label: '전설적 투자자 무시', cells: ['O', 'O', 'X', 'O', 'X'] },
  { label: '적자 기업 천문학적 밸류', cells: ['△', 'O', 'O', 'O', 'O'] },
  { label: '새 밸류에이션 지표 발명', cells: ['O', 'O', 'O', 'O', 'O'] },
  { label: 'IPO 러시', cells: ['O', 'O', '△', 'X', 'O'] },
  { label: '언론 성공담 홍수', cells: ['O', 'O', 'O', 'O', 'O'] },
  { label: '회의론자 침묵', cells: ['O', 'O', 'O', 'O', 'X'] },
];
const HISTORY_SUM = ['9', '10', '7', '9', '6'];
const HISTORY_RESULT = ['붕괴', '붕괴', '붕괴', '붕괴', '경고 중'];

/* ---------- 6. 막스 명언 ---------- */
const QUOTES = [
  { head: '버블의 본질', text: '버블은 숫자가 아니라 심리다. 버블의 핵심 신호는 "어떤 가격도 너무 높지 않다(No price too high)"는 믿음이 생기는 순간이다.', src: 'On Bubble Watch, 2025.1' },
  { head: '이번엔 다르다', text: '역사를 무시하면 투자는 도박이 된다. Newness(새로움)가 상상력을 제어 불가능하게 만들고, 그 순간 버블이 시작된다.', src: 'Is It a Bubble?, 2025.12' },
  { head: '버블은 필요악', text: '만약 사람들이 인내심을 갖고 신중하고 분석적이면서 중립적인 태도를 유지했다면, 혁신적인 기술이 개발되는 데는 수십 년이 걸렸을 것이다.', src: 'Is It a Bubble?, 2025.12' },
  { head: '두 종류의 버블', text: '변곡점 버블(Inflection Bubble)은 투자자 손실을 수반하지만 세상을 바꾼다. 평균회귀 버블(Mean-reversion Bubble)은 그냥 사라진다. AI는 변곡점 버블이다.', src: 'Is It a Bubble?, 2025.12' },
  { head: '비이성적 시장', text: '비이성적 시장은 당신을 죽일 수 있다. 줄리안 로버트슨은 "이건 비이성적이다, 참여 안 하겠다"고 버텼다가 발이 먼저 나갔고, 드러켄밀러는 알면서 참여해도 발이 먼저 나갔다.', src: 'Irrational Exuberance, 2000.5' },
  { head: '3단계 강세장', text: '1단계: 소수만 개선 가능성을 본다. 2단계: 대부분이 개선을 인정한다. 3단계: 모든 사람이 영원히 좋아질 것이라고 확신한다 — 이것이 버블의 정점이다.', src: 'On Bubble Watch, 2025.1' },
  { head: '버핏의 가르침', text: '투자의 핵심은 어떤 산업이 얼마나 영향을 미치는가가 아니라, 특정 기업의 경쟁 우위와 그 지속성을 파악하는 것이다. 비행기는 세상을 바꿨다. 그러나 항공업 누적 이익은 1992년까지 제로였다. — Warren Buffett (막스 인용)', src: 'bubble.com, 2000.1' },
  { head: '회의론자의 딜레마', text: '그린스펀은 1996년 12월 "비이성적 과열"을 경고했다. 그러나 이후 2년간 침묵했다. 회의론자가 압박을 받아 침묵하는 순간이 버블의 가장 위험한 최후 단계다.', src: 'Irrational Exuberance, 2000.5' },
];

/* =========================================================================
   상태 (state)
   ========================================================================= */
const state = {
  target: '',                                  // 진단 대상
  verdicts: CRITERIA.map(() => 'unknown'),     // 항목별 판정 (기본 미확인)
  notes: CRITERIA.map(() => ''),               // 항목별 메모
  aggregate: null,                             // 서버에서 받은 전체 합산 집계
};

/* =========================================================================
   점수 계산
   ========================================================================= */
function computeScore() {
  let score = 0;
  let counts = { yes: 0, partial: 0, no: 0, unknown: 0 };
  state.verdicts.forEach((v) => {
    counts[v] = (counts[v] || 0) + 1;
    const def = VERDICTS.find((x) => x.key === v);
    score += def ? def.weight : 0;
  });
  return { score, counts };
}

function stageForScore(score) {
  return STAGES.find((s) => score >= s.min && score < s.max) || STAGES[0];
}

/* =========================================================================
   렌더링
   ========================================================================= */
function renderChecklist() {
  const wrap = document.getElementById('checklist');
  wrap.innerHTML = '';
  CRITERIA.forEach((item, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.verdict = state.verdicts[i];

    const options = VERDICTS.map((v) => {
      const active = state.verdicts[i] === v.key ? ' active' : '';
      return `<button type="button" class="verdict-btn v-${v.key}${active}"
                data-idx="${i}" data-key="${v.key}">${v.label}</button>`;
    }).join('');

    card.innerHTML = `
      <div class="card-head">
        <span class="card-no">${item.no}</span>
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
      </div>
      <p class="card-criterion"><b>버블 신호 기준</b> · ${escapeHtml(item.criterion)}</p>
      <p class="card-example">예) ${escapeHtml(item.example)}</p>
      <div class="verdict-group">${options}</div>
      <input type="text" class="note-input" data-idx="${i}"
             placeholder="메모 (판단 근거: 뉴스·데이터·개인 관찰)"
             value="${escapeHtml(state.notes[i])}" />
    `;
    wrap.appendChild(card);
  });

  // 이벤트 연결
  wrap.querySelectorAll('.verdict-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = +btn.dataset.idx;
      state.verdicts[idx] = btn.dataset.key;
      renderChecklist();
      renderResult();
    });
  });
  wrap.querySelectorAll('.note-input').forEach((inp) => {
    inp.addEventListener('input', () => {
      state.notes[+inp.dataset.idx] = inp.value;
    });
  });
}

function renderResult() {
  const { score, counts } = computeScore();
  const stage = stageForScore(score);

  // 점수 표기 (소수 첫째자리, .0 은 생략)
  const scoreText = Number.isInteger(score) ? String(score) : score.toFixed(1);

  document.getElementById('scoreNum').textContent = scoreText;
  const badge = document.getElementById('stageBadge');
  badge.textContent = stage.badge;
  document.getElementById('panel').dataset.stage = stage.id;

  // 게이지 (0~10 → 0~100%)
  document.getElementById('gaugeFill').style.width = (score / 10 * 100) + '%';

  // 카운트 요약
  document.getElementById('countSummary').textContent =
    `해당 ${counts.yes} · 부분 ${counts.partial} · 미해당 ${counts.no} · 미확인 ${counts.unknown}`;

  // 미확인 신뢰도 경고
  const conf = document.getElementById('confNote');
  conf.textContent = counts.unknown > 0
    ? `※ ${counts.unknown}개 항목이 '미확인' 입니다 — 점수의 신뢰도가 낮을 수 있습니다.`
    : '※ 모든 항목을 판정했습니다.';

  // 권장 전략 카드
  document.getElementById('strategyStage').textContent = stage.badge;
  document.getElementById('strategyStage').className = 'strategy-stage stage-' + stage.id;
  document.getElementById('strategyRange').textContent = '점수 구간 ' + stage.range;
  document.getElementById('strategyPrinciple').textContent = stage.principle;
  document.getElementById('strategyStrategy').textContent = stage.strategy;
  document.getElementById('strategyWarning').textContent = stage.warning;

  // 역사 비교표의 '내 판정' 셀
  document.getElementById('myHistoryScore').textContent = scoreText + '점 · ' + stage.badge;
}

function renderStrategyGuide() {
  const tbody = document.querySelector('#stageTable tbody');
  tbody.innerHTML = STAGES.map((s) => `
    <tr class="stage-row-${s.id}">
      <td>${s.range}</td>
      <td><b>${s.badge}</b></td>
      <td>${escapeHtml(s.principle)}</td>
      <td>${escapeHtml(s.strategy)}</td>
      <td>${escapeHtml(s.warning)}</td>
    </tr>`).join('');
}

function renderLayers() {
  const tbody = document.querySelector('#layerTable tbody');
  tbody.innerHTML = LAYERS.map((l) => `
    <tr>
      <td><b>${escapeHtml(l.floor)}</b></td>
      <td>${escapeHtml(l.sector)}</td>
      <td>${escapeHtml(l.stocks)}</td>
      <td>${escapeHtml(l.certainty)}</td>
      <td>${escapeHtml(l.weight)}</td>
    </tr>`).join('');
}

function renderHistory() {
  document.querySelector('#historyTable thead').innerHTML =
    '<tr><th>체크 항목</th>' +
    HISTORY_COLS.map((c) => `<th>${escapeHtml(c)}</th>`).join('') +
    '<th>내 판정</th></tr>';

  // rowspan 처리: '내 판정' 칸은 첫 행에서 전체를 합쳐 표시
  let html = '';
  HISTORY_ROWS.forEach((row, r) => {
    html += '<tr><td class="h-label">' + escapeHtml(row.label) + '</td>' +
      row.cells.map((c) => `<td class="mark mark-${markClass(c)}">${c}</td>`).join('');
    if (r === 0) {
      html += `<td class="my-cell" id="myHistoryScore" rowspan="${HISTORY_ROWS.length}"></td>`;
    }
    html += '</tr>';
  });
  // 합계 + 결과
  html += '<tr class="sum-row"><td class="h-label"><b>해당(O) 합계</b></td>' +
    HISTORY_SUM.map((s) => `<td><b>${s}</b></td>`).join('') + '<td></td></tr>';
  html += '<tr class="result-row"><td class="h-label"><b>결과</b></td>' +
    HISTORY_RESULT.map((s) => `<td>${escapeHtml(s)}</td>`).join('') + '<td></td></tr>';

  document.querySelector('#historyTable tbody').innerHTML = html;
}

function renderQuotes() {
  document.getElementById('quotes').innerHTML = QUOTES.map((q) => `
    <figure class="quote">
      <figcaption class="quote-head">❝ ${escapeHtml(q.head)}</figcaption>
      <blockquote>${escapeHtml(q.text)}</blockquote>
      <cite>— ${escapeHtml(q.src)}</cite>
    </figure>`).join('');
}

/* =========================================================================
   공유 (URL 인코딩) — 서버 없이 결과 공유
   ========================================================================= */
function encodeState() {
  const payload = { t: state.target, v: state.verdicts, n: state.notes };
  const json = JSON.stringify(payload);
  // UTF-8 안전 base64 → URL 안전(+ / = 제거)으로 변환
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeState(s) {
  try {
    // URL 안전 base64 복원
    let b = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    const json = decodeURIComponent(escape(atob(b)));
    const p = JSON.parse(json);
    if (p && Array.isArray(p.v)) {
      state.target = p.t || '';
      state.verdicts = CRITERIA.map((_, i) => p.v[i] || 'unknown');
      state.notes = CRITERIA.map((_, i) => (p.n && p.n[i]) || '');
      return true;
    }
  } catch (e) { /* 잘못된 링크는 무시 */ }
  return false;
}

function buildShareUrl() {
  const base = location.origin + location.pathname;
  return base + '?s=' + encodeState();
}

function copyShareLink() {
  const url = buildShareUrl();
  const done = () => {
    const btn = document.getElementById('shareBtn');
    const old = btn.textContent;
    btn.textContent = '✅ 링크 복사됨!';
    setTimeout(() => (btn.textContent = old), 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
  document.getElementById('shareUrl').value = url;
}

function fallbackCopy(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  cb();
}

/* =========================================================================
   엘리트클럽 종합 결과 — 구글 시트(Apps Script)와 JSONP 통신
   ========================================================================= */
let _jsonpSeq = 0;

// JSONP 호출: <script> 태그로 불러와 CORS 없이 데이터 수신
function jsonp(params, onOk, onErr) {
  if (!SHEET_API_URL) { if (onErr) onErr('noconfig'); return; }
  const name = '__bubbleCb' + (_jsonpSeq++);
  const script = document.createElement('script');
  let finished = false;

  const cleanup = () => {
    finished = true;
    delete window[name];
    if (script.parentNode) script.parentNode.removeChild(script);
    clearTimeout(timer);
  };
  const timer = setTimeout(() => {
    if (!finished) { cleanup(); if (onErr) onErr('timeout'); }
  }, 15000);

  window[name] = (data) => { cleanup(); if (onOk) onOk(data); };
  script.onerror = () => { if (!finished) { cleanup(); if (onErr) onErr('network'); } };

  const qs = Object.keys(params)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
    .join('&');
  const sep = SHEET_API_URL.indexOf('?') >= 0 ? '&' : '?';
  script.src = SHEET_API_URL + sep + qs + '&callback=' + name;
  document.body.appendChild(script);
}

function verdictsToChars() {
  return state.verdicts.map((v) => VERDICT_TO_CHAR[v] || 'u').join('');
}

// 평가 제출
function submitEvaluation() {
  const statusEl = document.getElementById('submitStatus');
  const target = state.target.trim();

  if (!SHEET_API_URL) {
    setNotice('아직 구글 시트에 연결되지 않았습니다. SETUP.md를 따라 한 번만 설정하면 켜집니다.');
    return;
  }
  if (!target) {
    statusEl.textContent = '⚠️ 먼저 맨 위 "진단 대상"을 입력해 주세요.';
    statusEl.className = 'submit-status warn';
    document.getElementById('targetInput').focus();
    return;
  }

  statusEl.textContent = '제출 중…';
  statusEl.className = 'submit-status';
  const btn = document.getElementById('submitBtn');
  btn.disabled = true;

  jsonp(
    { action: 'submit', target: target, v: verdictsToChars() },
    (data) => {
      btn.disabled = false;
      if (data && data.ok) {
        statusEl.textContent = '✅ 제출 완료! 종합 결과에 반영되었습니다.';
        statusEl.className = 'submit-status ok';
        state.aggregate = data.agg || null;
        renderAggregate();
      } else {
        statusEl.textContent = '❌ 제출 실패: ' + ((data && data.error) || '알 수 없는 오류');
        statusEl.className = 'submit-status warn';
      }
    },
    (err) => {
      btn.disabled = false;
      statusEl.textContent = '❌ 전송 오류(' + err + '). 주소 설정과 인터넷 연결을 확인해 주세요.';
      statusEl.className = 'submit-status warn';
    }
  );
}

// 종합 결과 불러오기
function loadAggregate() {
  if (!SHEET_API_URL) { renderAggregate(); return; }
  setNotice('종합 결과 불러오는 중…');
  jsonp(
    { action: 'aggregate' },
    (data) => {
      state.aggregate = (data && data.agg) || null;
      renderAggregate();
    },
    (err) => setNotice('종합 결과를 불러오지 못했습니다 (' + err + ').')
  );
}

function setNotice(msg) {
  const el = document.getElementById('aggNotice');
  if (!el) return;
  el.textContent = msg || '';
  el.style.display = msg ? 'block' : 'none';
}

function renderAggregate() {
  const body = document.getElementById('aggBody');
  if (!body) return;

  if (!SHEET_API_URL) {
    setNotice('아직 구글 시트에 연결되지 않았습니다. SETUP.md를 따라 한 번만 설정하면 종합 결과가 켜집니다.');
    body.innerHTML = '';
    return;
  }
  if (!state.aggregate || !state.aggregate.count) {
    setNotice('아직 제출된 평가가 없습니다. 첫 번째로 "내 평가 제출하기"를 눌러 보세요.');
    body.innerHTML = '';
    return;
  }
  setNotice('');

  const data = state.aggregate;
  const stage = stageForScore(data.avg);
  const avgText = Number.isInteger(data.avg) ? String(data.avg) : data.avg.toFixed(1);

  // 점수 분포 (단계 4구간)
  const distOrder = [
    { id: 'safe', label: '✅ 안전' },
    { id: 'caution', label: '⚠️ 주의' },
    { id: 'warning', label: '🔶 경고' },
    { id: 'danger', label: '🚨 위험' },
  ];
  const distMax = Math.max(1, ...distOrder.map((d) => data.dist[d.id] || 0));
  const distBars = distOrder.map((d) => {
    const n = data.dist[d.id] || 0;
    const pct = Math.round((n / data.count) * 100);
    return `
      <div class="dist-row">
        <span class="dist-label">${d.label}</span>
        <div class="dist-track">
          <div class="dist-fill stage-bg-${d.id}" style="width:${(n / distMax) * 100}%"></div>
        </div>
        <span class="dist-val">${n}명 · ${pct}%</span>
      </div>`;
  }).join('');

  // 항목별 판정 분포 (해당/부분/미해당/미확인 누적 막대)
  const itemRows = CRITERIA.map((c, i) => {
    const it = data.items[i] || { y: 0, p: 0, n: 0, u: 0 };
    const total = it.y + it.p + it.n + it.u || 1;
    const seg = (cls, val) => val > 0
      ? `<div class="seg seg-${cls}" style="width:${(val / total) * 100}%" title="${val}명"></div>` : '';
    return `
      <div class="item-row">
        <div class="item-name"><span class="item-no">${c.no}</span>${escapeHtml(shortTitle(c.title))}</div>
        <div class="item-bar">
          ${seg('y', it.y)}${seg('p', it.p)}${seg('n', it.n)}${seg('u', it.u)}
        </div>
        <div class="item-counts">해당 ${it.y} · 부분 ${it.p} · 미해당 ${it.n}${it.u ? ' · 미확인 ' + it.u : ''}</div>
      </div>`;
  }).join('');

  body.innerHTML = `
    <div class="agg-summary stage-border-${stage.id}">
      <div class="agg-stat">
        <span class="agg-stat-label">참여자</span>
        <span class="agg-stat-val">${data.count}<i>명</i></span>
      </div>
      <div class="agg-stat">
        <span class="agg-stat-label">평균 점수</span>
        <span class="agg-stat-val stage-fg-${stage.id}">${avgText}<i>/10</i></span>
      </div>
      <div class="agg-stat agg-stat-badge">
        <span class="agg-stat-label">종합 진단</span>
        <span class="stage-badge stage-fg-${stage.id}">${stage.badge}</span>
      </div>
    </div>

    <h3 class="sub-h">점수 분포</h3>
    <div class="dist-wrap">${distBars}</div>

    <h3 class="sub-h">항목별 판정 분포 <span class="legend">
      <i class="seg-y"></i>해당 <i class="seg-p"></i>부분 <i class="seg-n"></i>미해당 <i class="seg-u"></i>미확인</span>
    </h3>
    <div class="item-dist">${itemRows}</div>
  `;
}

// 긴 항목 제목을 짧게 (종합표용)
function shortTitle(t) {
  return t.replace(/^"/, '"').slice(0, 28) + (t.length > 28 ? '…' : '');
}

/* =========================================================================
   유틸
   ========================================================================= */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function markClass(c) {
  if (c === 'O') return 'o';
  if (c === '△') return 'p';
  return 'x';
}

function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* =========================================================================
   초기화
   ========================================================================= */
function init() {
  // 공유 링크로 들어온 경우 상태 복원
  const params = new URLSearchParams(location.search);
  if (params.has('s')) decodeState(params.get('s'));

  document.getElementById('today').textContent = todayStr();

  // 진단 대상 입력
  const targetInput = document.getElementById('targetInput');
  targetInput.value = state.target;
  targetInput.addEventListener('input', () => { state.target = targetInput.value; });

  // 공유 버튼
  document.getElementById('shareBtn').addEventListener('click', copyShareLink);

  // 종합 결과 — 제출/새로고침/대상선택
  const submitBtn = document.getElementById('submitBtn');
  if (submitBtn) submitBtn.addEventListener('click', submitEvaluation);
  const refreshBtn = document.getElementById('aggRefresh');
  if (refreshBtn) refreshBtn.addEventListener('click', loadAggregate);

  // 정적 표 렌더
  renderStrategyGuide();
  renderLayers();
  renderHistory();
  renderQuotes();

  // 동적 부분 렌더
  renderChecklist();
  renderResult();

  // 종합 결과 불러오기 (미설정이면 안내만 표시)
  loadAggregate();
}

document.addEventListener('DOMContentLoaded', init);
