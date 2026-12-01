'use client';
/**
 * 3D 배치도 — 평면도 깔기 → 치수 하나로 축척 → 벽 따라 그리기 → 가구 상자 → 3D 보기 · 브라우저 저장.
 * 서버로 아무것도 보내지 않는다(평면도 이미지 포함). 저장은 이 브라우저의 IndexedDB, 옮길 때는 파일 내보내기.
 */
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { formatLength, mmPerPx, nextStep, normalizeDeg, parseLengthMm, wallLengthMm, type PlanStep } from '@/lib/naejip/floorplan/geometry';
import { exportFileName, parsePlan, serializePlan } from '@/lib/naejip/floorplan/format';
import {
  DEFAULT_WALL_THICKNESS_MM, emptyPlan, FURNITURE_PRESETS, LIMITS, newId, planFromImage,
  type FloorPlan, type Furniture, type FurniturePreset, type Pt,
} from '@/lib/naejip/floorplan/model';
import PlanEditor, { type Selection, type Tool } from './PlanEditor';
import { ACCEPT_IMAGE, clearPlan, loadPlan, readPlanImage, savePlan } from './storage';
import type { CameraPreset } from './Viewer3D';

const Viewer3D = dynamic(() => import('./Viewer3D'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-body-sm text-ink-3">3D 화면을 불러오고 있습니다</p>,
});

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';
const HISTORY_MAX = 60;

const STEPS: { key: PlanStep; label: string }[] = [
  { key: 'image', label: '평면도 올리기' },
  { key: 'calibrate', label: '축척 맞추기' },
  { key: 'walls', label: '벽 그리기' },
  { key: 'furniture', label: '가구 놓기' },
  { key: 'view', label: '3D 로 보기' },
];

function kstToday(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}

export default function FloorplanApp() {
  const [loaded, setLoaded] = useState(false);
  const [plan, setPlan] = useState<FloorPlan | null>(null);
  const [storageOk, setStorageOk] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [notice, setNotice] = useState<{ tone: 'warn' | 'danger' | 'info'; text: string } | null>(null);

  const [tool, setTool] = useState<Tool>('select');
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [selection, setSelection] = useState<Selection>(null);
  const [calDraft, setCalDraft] = useState<Pt[]>([]);
  const [calInput, setCalInput] = useState('');
  const [wallThickness, setWallThickness] = useState(DEFAULT_WALL_THICKNESS_MM);
  const [showImage, setShowImage] = useState(true);
  const [showDims, setShowDims] = useState(true);
  const [lowWalls, setLowWalls] = useState(false);
  const [chainResetKey, setChainResetKey] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [zoomCommand, setZoomCommand] = useState<{ kind: 'in' | 'out' | 'fit'; n: number } | null>(null);
  const [cameraCmd, setCameraCmd] = useState<{ preset: CameraPreset; n: number }>({ preset: 'angle', n: 0 });

  const undoStack = useRef<FloorPlan[]>([]);
  const redoStack = useRef<FloorPlan[]>([]);
  const [hist, setHist] = useState({ undo: 0, redo: 0 });
  const viewCenterRef = useRef<Pt | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** 저장소에서 막 읽은 값은 다시 쓰지 않는다 */
  const skipSave = useRef(false);

  const scale = plan ? mmPerPx(plan.calibration) : null;
  const step = nextStep(plan);

  // 처음 — 브라우저에 저장된 배치도 읽기
  useEffect(() => {
    let alive = true;
    loadPlan().then((r) => {
      if (!alive) return;
      if (r.kind === 'loaded') {
        skipSave.current = true;
        setPlan(r.plan);
        setTool(mmPerPx(r.plan.calibration) ? 'select' : 'calibrate');
        setSaveState('saved');
      } else if (r.kind === 'broken') {
        setNotice({ tone: 'danger', text: `저장된 배치도를 읽지 못했습니다(${r.error}). 새로 시작하거나 내보내 둔 파일을 불러와 주세요.` });
      } else if (r.kind === 'unavailable') {
        setStorageOk(false);
      }
      setLoaded(true);
    });
    return () => { alive = false; };
  }, []);

  // 바뀌면 0.6초 뒤 저장
  useEffect(() => {
    if (!plan) return;
    if (skipSave.current) { skipSave.current = false; return; }
    if (!storageOk) return;
    const t = setTimeout(() => {
      setSaveState('saving');
      savePlan(plan).then((ok) => {
        setSaveState(ok ? 'saved' : 'failed');
        if (!ok) setStorageOk(false);
      });
    }, 600);
    return () => clearTimeout(t);
  }, [plan, storageOk]);

  const planRef = useRef<FloorPlan | null>(null);
  useEffect(() => { planRef.current = plan; }, [plan]);
  const put = useCallback((p: FloorPlan | null) => { planRef.current = p; setPlan(p); }, []);
  const syncHist = useCallback(() => setHist({ undo: undoStack.current.length, redo: redoStack.current.length }), []);

  // 기록은 상태 갱신 함수 밖에서 남긴다(개발 모드의 갱신 함수 두 번 실행에 기록이 두 번 쌓이지 않게)
  const apply = useCallback((next: FloorPlan, record: boolean) => {
    const cur = planRef.current;
    if (record && cur) {
      undoStack.current = [...undoStack.current, cur].slice(-HISTORY_MAX);
      redoStack.current = [];
      syncHist();
    }
    put({ ...next, updatedAt: new Date().toISOString() });
  }, [put, syncHist]);

  const undo = useCallback(() => {
    const prev = undoStack.current.at(-1);
    if (!prev || !plan) return;
    undoStack.current = undoStack.current.slice(0, -1);
    redoStack.current = [...redoStack.current, plan];
    put(prev);
    setSelection(null);
    syncHist();
  }, [plan, put, syncHist]);

  const redo = useCallback(() => {
    const nxt = redoStack.current.at(-1);
    if (!nxt || !plan) return;
    redoStack.current = redoStack.current.slice(0, -1);
    undoStack.current = [...undoStack.current, plan];
    put(nxt);
    setSelection(null);
    syncHist();
  }, [plan, put, syncHist]);

  function startWith(next: FloorPlan) {
    undoStack.current = [];
    redoStack.current = [];
    syncHist();
    setSelection(null);
    setCalDraft([]);
    setCalInput('');
    setView('2d');
    put(next);
    setTool(mmPerPx(next.calibration) ? 'wall' : 'calibrate');
    setNotice(null);
  }

  async function onImagePicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const r = await readPlanImage(file);
    if (!r.ok) { setNotice({ tone: 'danger', text: r.error }); return; }
    startWith(planFromImage(r.image));
  }

  async function onPlanFilePicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > LIMITS.imageDataUrlChars * 1.2) { setNotice({ tone: 'danger', text: '파일이 너무 큽니다. 내집노트에서 내보낸 배치도 파일인지 확인해 주세요.' }); return; }
    if (plan && !window.confirm('지금 배치도를 불러온 파일로 바꿉니다. 지금 내용은 사라집니다. 계속할까요?')) return;
    try {
      const r = parsePlan(JSON.parse(await file.text()));
      if (!r.ok) { setNotice({ tone: 'danger', text: `파일을 불러오지 못했습니다(${r.error}).` }); return; }
      startWith(r.plan);
      setTool('select');
      setNotice({ tone: 'info', text: '배치도 파일을 불러왔습니다.' });
    } catch {
      setNotice({ tone: 'danger', text: '배치도 파일(JSON)이 아닙니다. 내집노트에서 내보낸 파일을 골라 주세요.' });
    }
  }

  function exportPlan() {
    if (!plan) return;
    const blob = new Blob([serializePlan(plan)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(plan, kstToday());
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function resetAll() {
    if (!window.confirm('배치도를 지우고 처음부터 시작합니다. 내보내 두지 않았다면 되돌릴 수 없습니다. 지울까요?')) return;
    await clearPlan();
    undoStack.current = [];
    redoStack.current = [];
    syncHist();
    put(null);
    setSelection(null);
    setCalDraft([]);
    setSaveState('idle');
  }

  function applyCalibration() {
    if (!plan || calDraft.length !== 2) return;
    const mm = parseLengthMm(calInput);
    if (!mm) { setNotice({ tone: 'warn', text: '실제 길이를 mm 숫자로 넣어 주세요. 예) 3600 또는 3.6m' }); return; }
    const cal = { a: calDraft[0], b: calDraft[1], lengthMm: mm };
    if (!mmPerPx(cal)) { setNotice({ tone: 'warn', text: '두 점이 너무 가깝습니다. 길이를 아는 벽의 양 끝을 멀리 찍어 주세요.' }); return; }
    apply({ ...plan, calibration: cal }, true);
    setCalDraft([]);
    setCalInput('');
    setNotice(null);
    setTool(plan.walls.length ? 'select' : 'wall');
  }

  function addFurniture(p: FurniturePreset) {
    if (!plan || !scale) return;
    if (plan.furniture.length >= LIMITS.furniture) { setNotice({ tone: 'warn', text: `가구는 ${LIMITS.furniture}개까지 놓을 수 있습니다.` }); return; }
    const c = viewCenterRef.current ?? { x: plan.canvas.width / 2, y: plan.canvas.height / 2 };
    const f: Furniture = { id: newId(), kind: p.kind, label: p.label, x: c.x, y: c.y, widthMm: p.widthMm, depthMm: p.depthMm, heightMm: p.heightMm, rotationDeg: 0 };
    apply({ ...plan, furniture: [...plan.furniture, f] }, true);
    setTool('select');
    setView('2d');
    setSelection({ type: 'furniture', id: f.id });
  }

  const selectedWall = plan && selection?.type === 'wall' ? plan.walls.find((w) => w.id === selection.id) ?? null : null;
  const selectedFurniture = plan && selection?.type === 'furniture' ? plan.furniture.find((f) => f.id === selection.id) ?? null : null;

  const updateFurniture = useCallback((id: string, patch: Partial<Furniture>) => {
    if (!plan) return;
    apply({ ...plan, furniture: plan.furniture.map((f) => (f.id === id ? { ...f, ...patch } : f)) }, true);
  }, [plan, apply]);

  const deleteSelection = useCallback(() => {
    if (!plan || !selection) return;
    if (selection.type === 'wall') apply({ ...plan, walls: plan.walls.filter((w) => w.id !== selection.id) }, true);
    else apply({ ...plan, furniture: plan.furniture.filter((f) => f.id !== selection.id) }, true);
    setSelection(null);
  }, [plan, selection, apply]);

  function duplicateFurniture(f: Furniture) {
    if (!plan || !scale) return;
    const copy = { ...f, id: newId(), x: Math.min(f.x + 300 / scale, plan.canvas.width), y: Math.min(f.y + 300 / scale, plan.canvas.height) };
    apply({ ...plan, furniture: [...plan.furniture, copy] }, true);
    setSelection({ type: 'furniture', id: copy.id });
  }

  // 단축키 — 입력칸에 쓰는 중이면 건너뛴다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { if (selection) { e.preventDefault(); deleteSelection(); } return; }
      if (e.key === 'Escape') { setSelection(null); return; }
      if (e.key.toLowerCase() === 'r' && selectedFurniture) {
        updateFurniture(selectedFurniture.id, { rotationDeg: normalizeDeg(selectedFurniture.rotationDeg + 90) });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, selection, deleteSelection, selectedFurniture, updateFurniture]);

  function goStep(s: PlanStep) {
    if (!plan) return;
    if (s === 'image') return;
    if (s === 'calibrate') { setView('2d'); setTool('calibrate'); return; }
    if (!scale) { setNotice({ tone: 'warn', text: '먼저 축척을 맞춰 주세요. 길이를 아는 벽 하나면 됩니다.' }); setTool('calibrate'); return; }
    if (s === 'walls') { setView('2d'); setTool('wall'); return; }
    if (s === 'furniture') { setView('2d'); setTool('select'); return; }
    setView('3d');
  }

  if (!loaded) return <p className="text-body-sm text-ink-3">저장된 배치도를 확인하고 있습니다</p>;

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div>
      <input ref={imageInput} type="file" accept={ACCEPT_IMAGE} className="hidden" onChange={onImagePicked} />
      <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onPlanFilePicked} />

      {!storageOk && (
        <div className="notice notice-warn mb-4">
          <p className="text-body-sm">이 브라우저에서는 배치도가 저장되지 않습니다(사생활 보호 창이거나 저장 공간이 막혀 있습니다). 마치기 전에 「파일로 내보내기」로 받아 두세요.</p>
        </div>
      )}
      {notice && (
        <div className={`notice mb-4 ${notice.tone === 'danger' ? 'notice-danger' : notice.tone === 'warn' ? 'notice-warn' : ''}`} role="status">
          <div className="flex items-start justify-between gap-4">
            <p className="text-body-sm">{notice.text}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNotice(null)}>닫기</button>
          </div>
        </div>
      )}

      {!plan ? (
        <StartPanel onImage={() => imageInput.current?.click()} onBlank={() => startWith(emptyPlan())} onFile={() => fileInput.current?.click()} />
      ) : (
        <>
          <ol className="mb-4 flex flex-wrap gap-2" aria-label="진행 단계">
            {STEPS.map((s, i) => {
              const done = i < stepIndex;
              const current = i === stepIndex;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => goStep(s.key)}
                    disabled={s.key === 'image'}
                    aria-current={current ? 'step' : undefined}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-md border px-3 py-2 text-body-sm transition-colors ${
                      current ? 'border-ink-3 bg-surface font-semibold text-ink' : 'border-line bg-paper text-ink-2 hover:border-ink-3'
                    }`}
                  >
                    <span className="tabular-nums text-primary-deep">{i + 1}</span>
                    {s.label}
                    {done && <span className="badge badge-success">완료</span>}
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section className="panel overflow-hidden p-0" aria-label="배치도">
              <Toolbar
                view={view} setView={setView} tool={tool} setTool={(t) => { setTool(t); setView('2d'); }}
                hasScale={!!scale} canUndo={hist.undo > 0} canRedo={hist.redo > 0}
                undo={undo} redo={redo}
                zoom={(kind) => setZoomCommand((z) => ({ kind, n: (z?.n ?? 0) + 1 }))}
                camera={(preset) => setCameraCmd((c) => ({ preset, n: c.n + 1 }))}
                hasImage={!!plan.image} showImage={showImage} setShowImage={setShowImage}
                showDims={showDims} setShowDims={setShowDims} lowWalls={lowWalls} setLowWalls={setLowWalls}
              />
              <div className="h-[min(70vh,44rem)] min-h-80 border-t border-line">
                {view === '2d' ? (
                  <PlanEditor
                    key={`${plan.canvas.width}x${plan.canvas.height}`}
                    plan={plan} scale={scale} tool={tool} selection={selection} onSelect={setSelection} onChange={apply}
                    calDraft={calDraft} onCalDraft={setCalDraft} newWallThicknessMm={wallThickness}
                    showImage={showImage} showDims={showDims} chainResetKey={chainResetKey} onDrawingChange={setDrawing}
                    viewCenterRef={viewCenterRef} zoomCommand={zoomCommand}
                  />
                ) : scale ? (
                  <Viewer3D plan={plan} scale={scale} showImage={showImage} lowWalls={lowWalls} camera={cameraCmd} />
                ) : (
                  <p className="flex h-full items-center justify-center text-body-sm text-ink-3">축척을 맞추면 3D 로 볼 수 있습니다.</p>
                )}
              </div>
            </section>

            <aside className="flex flex-col gap-4" aria-label="도구">
              {view === '3d' ? (
                <div className="panel">
                  <h2 className="text-title text-ink">3D 보기</h2>
                  <ul className="mt-2 flex flex-col gap-1 text-body-sm text-ink-2">
                    <li>끌면 돌아가고, 휠이나 두 손가락으로 확대합니다.</li>
                    <li>오른쪽 버튼(두 손가락)으로 끌면 옆으로 옮깁니다.</li>
                    <li>「벽 낮게」를 켜면 방 안이 잘 보입니다.</li>
                  </ul>
                  <p className="mt-3 text-caption text-ink-3">벽 {plan.walls.length}개 · 가구 {plan.furniture.length}개 · 천장 높이 {formatLength(plan.wallHeightMm)}</p>
                </div>
              ) : tool === 'calibrate' ? (
                <CalibratePanel plan={plan} scale={scale} calDraft={calDraft} calInput={calInput} setCalInput={setCalInput} onApply={applyCalibration} onClear={() => setCalDraft([])} />
              ) : tool === 'wall' ? (
                <WallPanel
                  plan={plan} drawing={drawing} wallThickness={wallThickness} setWallThickness={setWallThickness}
                  onEndChain={() => setChainResetKey((k) => k + 1)}
                  onWallHeight={(mm) => apply({ ...plan, wallHeightMm: mm }, true)}
                />
              ) : selectedWall && scale ? (
                <div className="panel">
                  <h2 className="text-title text-ink">벽</h2>
                  <p className="mt-1 text-body-sm text-ink-2 tabular-nums">길이 {formatLength(wallLengthMm(selectedWall, scale))}</p>
                  <div className="mt-4">
                    <MmField
                      label="두께" value={selectedWall.thicknessMm}
                      min={LIMITS.wallThicknessMm.min} max={LIMITS.wallThicknessMm.max}
                      onCommit={(mm) => apply({ ...plan, walls: plan.walls.map((w) => (w.id === selectedWall.id ? { ...w, thicknessMm: mm } : w)) }, true)}
                    />
                  </div>
                  <p className="text-caption text-ink-3">끝점(동그라미)을 끌면 길이·방향이 바뀌고, 이어진 벽도 함께 움직입니다.</p>
                  <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={deleteSelection}>이 벽 지우기</button>
                </div>
              ) : selectedFurniture ? (
                <FurniturePanel
                  key={selectedFurniture.id}
                  f={selectedFurniture}
                  onChange={(patch) => updateFurniture(selectedFurniture.id, patch)}
                  onDuplicate={() => duplicateFurniture(selectedFurniture)}
                  onDelete={deleteSelection}
                />
              ) : (
                <div className="panel">
                  <h2 className="text-title text-ink">선택·이동</h2>
                  <ul className="mt-2 flex flex-col gap-1 text-body-sm text-ink-2">
                    <li>가구를 눌러 끌면 옮겨집니다. R 키로 90° 돌립니다.</li>
                    <li>벽을 누르면 두께를 바꾸거나 지울 수 있습니다.</li>
                    <li>빈 곳을 끌면 화면이 움직이고, 휠로 확대합니다.</li>
                    <li>Ctrl+Z 로 되돌립니다.</li>
                  </ul>
                </div>
              )}

              {scale && view === '2d' && (
                <div className="panel">
                  <h2 className="text-title text-ink">가구 놓기</h2>
                  <p className="mt-1 text-caption text-ink-3">기본 크기로 화면 가운데에 놓입니다. 놓은 뒤 실제 가구 치수로 바꿔 주세요.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {FURNITURE_PRESETS.map((p) => (
                      <button key={p.kind} type="button" className="btn btn-secondary btn-sm" onClick={() => addFurniture(p)}>{p.label}</button>
                    ))}
                  </div>
                </div>
              )}

              <div className="panel">
                <label className="field">
                  <span className="field-label">배치도 이름</span>
                  <input
                    className="input" value={plan.name} maxLength={LIMITS.nameLength}
                    onChange={(e) => put({ ...plan, name: e.target.value, updatedAt: new Date().toISOString() })}
                  />
                  <span className="field-help">내보낼 파일 이름에 쓰입니다.</span>
                </label>
                <p className="text-caption text-ink-3" role="status">
                  {saveState === 'saving' ? '저장하고 있습니다' : saveState === 'saved' ? `이 브라우저에 저장했습니다 · ${timeLabel(plan.updatedAt)}` : saveState === 'failed' ? '저장하지 못했습니다 — 파일로 내보내 주세요' : '바꾸면 이 브라우저에 저장합니다'}
                </p>
                <p className="mt-1 text-caption text-ink-3">평면도와 배치도는 서버로 보내지 않습니다. 브라우저 데이터를 지우면 함께 지워지니, 다른 기기에서 보려면 파일로 옮겨 주세요.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={exportPlan}>파일로 내보내기</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInput.current?.click()}>파일 불러오기</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetAll}>처음부터 다시</button>
                </div>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function StartPanel({ onImage, onBlank, onFile }: { onImage: () => void; onBlank: () => void; onFile: () => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="panel">
        <h2 className="font-display text-h3 text-ink">평면도 이미지로 시작</h2>
        <p className="mt-2 max-w-prose text-body-sm text-ink-2">
          분양 안내문·입주 안내 책자·관리사무소에서 받은 평면도를 사진으로 찍거나 캡처해 올려 주세요.
          치수가 적힌 벽 하나로 축척을 맞추면, 그 위에 벽을 따라 그리고 가구를 놓아 3D 로 볼 수 있습니다.
        </p>
        <ol className="mt-4 flex flex-col gap-2 text-body-sm text-ink-2">
          <li><span className="mr-2 tabular-nums text-primary-deep">1</span>평면도 올리기 — PNG·JPEG·WebP</li>
          <li><span className="mr-2 tabular-nums text-primary-deep">2</span>길이를 아는 벽 양 끝을 찍고 실제 길이 넣기</li>
          <li><span className="mr-2 tabular-nums text-primary-deep">3</span>벽을 따라 누르며 그리기</li>
          <li><span className="mr-2 tabular-nums text-primary-deep">4</span>침대·소파 같은 가구 상자 놓기</li>
          <li><span className="mr-2 tabular-nums text-primary-deep">5</span>3D 로 돌려 보기</li>
        </ol>
        <button type="button" className="btn btn-primary mt-6" onClick={onImage}>평면도 이미지 올리기</button>
        <p className="mt-3 text-caption text-ink-3">올린 이미지는 이 브라우저 안에만 저장되고 서버로 보내지 않습니다.</p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="panel">
          <h2 className="text-title text-ink">평면도 없이 시작</h2>
          <p className="mt-2 text-body-sm text-ink-2">1m 칸이 그려진 빈 도면(12m × 9m)에 줄자로 잰 치수대로 그립니다.</p>
          <button type="button" className="btn btn-secondary mt-4" onClick={onBlank}>빈 도면으로 시작</button>
        </div>
        <div className="panel">
          <h2 className="text-title text-ink">내보낸 파일 불러오기</h2>
          <p className="mt-2 text-body-sm text-ink-2">다른 기기에서 「파일로 내보내기」로 받은 배치도 파일을 엽니다.</p>
          <button type="button" className="btn btn-secondary mt-4" onClick={onFile}>배치도 파일 불러오기</button>
        </div>
      </div>
    </div>
  );
}

interface ToolbarProps {
  view: '2d' | '3d'; setView: (v: '2d' | '3d') => void;
  tool: Tool; setTool: (t: Tool) => void; hasScale: boolean;
  canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void;
  zoom: (k: 'in' | 'out' | 'fit') => void; camera: (p: CameraPreset) => void;
  hasImage: boolean; showImage: boolean; setShowImage: (v: boolean) => void;
  showDims: boolean; setShowDims: (v: boolean) => void; lowWalls: boolean; setLowWalls: (v: boolean) => void;
}

function Seg({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} aria-pressed={active}
      className={`whitespace-nowrap rounded-md px-3 py-2 text-body-sm transition-colors disabled:cursor-not-allowed disabled:text-ink-3 ${
        active ? 'bg-paper-2 font-semibold text-ink' : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function Toolbar(p: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
      <div className="flex gap-1" role="group" aria-label="보기">
        <Seg active={p.view === '2d'} onClick={() => p.setView('2d')}>도면</Seg>
        <Seg active={p.view === '3d'} onClick={() => p.setView('3d')} disabled={!p.hasScale}>3D</Seg>
      </div>
      {p.view === '2d' ? (
        <>
          <div className="flex gap-1" role="group" aria-label="도구">
            <Seg active={p.tool === 'calibrate'} onClick={() => p.setTool('calibrate')}>축척</Seg>
            <Seg active={p.tool === 'wall'} onClick={() => p.setTool('wall')} disabled={!p.hasScale}>벽 그리기</Seg>
            <Seg active={p.tool === 'select'} onClick={() => p.setTool('select')}>선택·이동</Seg>
          </div>
          <div className="flex gap-1" role="group" aria-label="되돌리기">
            <Seg active={false} onClick={p.undo} disabled={!p.canUndo}>되돌리기</Seg>
            <Seg active={false} onClick={p.redo} disabled={!p.canRedo}>다시 하기</Seg>
          </div>
          <div className="flex gap-1" role="group" aria-label="확대">
            <Seg active={false} onClick={() => p.zoom('in')}>확대</Seg>
            <Seg active={false} onClick={() => p.zoom('out')}>축소</Seg>
            <Seg active={false} onClick={() => p.zoom('fit')}>맞춤</Seg>
          </div>
          <div className="flex gap-1" role="group" aria-label="표시">
            {p.hasImage && <Seg active={p.showImage} onClick={() => p.setShowImage(!p.showImage)}>평면도</Seg>}
            <Seg active={p.showDims} onClick={() => p.setShowDims(!p.showDims)}>치수</Seg>
          </div>
        </>
      ) : (
        <>
          <div className="flex gap-1" role="group" aria-label="시점">
            <Seg active={false} onClick={() => p.camera('angle')}>비스듬히</Seg>
            <Seg active={false} onClick={() => p.camera('top')}>위에서</Seg>
          </div>
          <div className="flex gap-1" role="group" aria-label="표시">
            <Seg active={p.lowWalls} onClick={() => p.setLowWalls(!p.lowWalls)}>벽 낮게</Seg>
            {p.hasImage && <Seg active={p.showImage} onClick={() => p.setShowImage(!p.showImage)}>바닥에 평면도</Seg>}
          </div>
        </>
      )}
    </div>
  );
}

function CalibratePanel({ plan, scale, calDraft, calInput, setCalInput, onApply, onClear }: {
  plan: FloorPlan; scale: number | null; calDraft: Pt[]; calInput: string; setCalInput: (v: string) => void; onApply: () => void; onClear: () => void;
}) {
  return (
    <div className="panel">
      <h2 className="text-title text-ink">축척 맞추기</h2>
      <p className="mt-2 text-body-sm text-ink-2">
        평면도에서 치수가 적힌 벽(예: 3,600)의 양 끝을 차례로 누르고, 그 실제 길이를 넣습니다. 길수록 정확합니다.
      </p>
      {scale && (
        <p className="mt-2 text-caption text-ink-3 tabular-nums">
          지금 축척: 도면 1칸(px) = {scale.toFixed(2)} mm{plan.image ? '' : ' · 빈 도면은 1m 칸이 기준입니다'}
        </p>
      )}
      {calDraft.length < 2 ? (
        <p className="mt-4 text-body-sm text-ink">{calDraft.length === 0 ? '시작점을 눌러 주세요.' : '끝점을 눌러 주세요.'}</p>
      ) : (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); onApply(); }}>
          <label className="field">
            <span className="field-label">두 점 사이 실제 길이</span>
            <input className="input" inputMode="decimal" autoFocus placeholder="3600" value={calInput} onChange={(e) => setCalInput(e.target.value)} />
            <span className="field-help">mm 숫자로 넣습니다. 3.6m · 360cm 도 됩니다.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm">이 길이로 축척 맞추기</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClear}>점 다시 찍기</button>
          </div>
        </form>
      )}
    </div>
  );
}

function WallPanel({ plan, drawing, wallThickness, setWallThickness, onEndChain, onWallHeight }: {
  plan: FloorPlan; drawing: boolean; wallThickness: number; setWallThickness: (mm: number) => void; onEndChain: () => void; onWallHeight: (mm: number) => void;
}) {
  return (
    <div className="panel">
      <h2 className="text-title text-ink">벽 그리기</h2>
      <ul className="mt-2 flex flex-col gap-1 text-body-sm text-ink-2">
        <li>벽 모서리를 차례로 누르면 벽이 이어집니다.</li>
        <li>같은 점을 한 번 더 누르거나 Esc 로 끊습니다.</li>
        <li>수평·수직에 가까우면 곧게 맞춥니다. Shift 를 누르면 비스듬히 그립니다.</li>
        <li>다른 벽 끝 가까이 가면 그 점에 붙습니다.</li>
      </ul>
      {drawing && <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={onEndChain}>이어 그리기 끝내기</button>}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <MmField label="새 벽 두께" value={wallThickness} min={LIMITS.wallThicknessMm.min} max={LIMITS.wallThicknessMm.max} onCommit={setWallThickness} />
        <MmField label="천장 높이" value={plan.wallHeightMm} min={LIMITS.wallHeightMm.min} max={LIMITS.wallHeightMm.max} onCommit={onWallHeight} />
      </div>
      <p className="text-caption text-ink-3">천장 높이는 직접 넣은 값입니다. 모르면 아파트 관리사무소·분양 안내문에서 확인해 주세요.</p>
    </div>
  );
}

function FurniturePanel({ f, onChange, onDuplicate, onDelete }: {
  f: Furniture; onChange: (patch: Partial<Furniture>) => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const [label, setLabel] = useState(f.label);
  return (
    <div className="panel">
      <h2 className="text-title text-ink">가구</h2>
      <label className="field mt-3">
        <span className="field-label">이름</span>
        <input
          className="input" value={label} maxLength={LIMITS.labelLength}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => { if (label.trim() !== f.label) onChange({ label: label.trim() }); }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        />
        <span className="field-help" />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <MmField label="폭" value={f.widthMm} min={10} max={LIMITS.furnitureMm} onCommit={(mm) => onChange({ widthMm: mm })} />
        <MmField label="깊이" value={f.depthMm} min={10} max={LIMITS.furnitureMm} onCommit={(mm) => onChange({ depthMm: mm })} />
        <MmField label="높이" value={f.heightMm} min={10} max={LIMITS.furnitureMm} onCommit={(mm) => onChange({ heightMm: mm })} />
      </div>
      <p className="text-caption text-ink-3 tabular-nums">각도 {Math.round(f.rotationDeg)}° · 굵은 변이 앞쪽입니다</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange({ rotationDeg: normalizeDeg(f.rotationDeg - 15) })}>15° 왼쪽</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange({ rotationDeg: normalizeDeg(f.rotationDeg + 15) })}>15° 오른쪽</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange({ rotationDeg: normalizeDeg(f.rotationDeg + 90) })}>90° 돌리기</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onDuplicate}>복제</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onDelete}>지우기</button>
      </div>
    </div>
  );
}

/** mm 입력 — 입력 중에는 글자만 바꾸고, 칸을 벗어나거나 Enter 일 때 한 번 반영(되돌리기 기록 1건) */
function MmField({ label, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (mm: number) => void }) {
  // 고치는 중일 때만 입력 글자를 따로 들고, 아니면 바깥 값을 그대로 보여 준다(되돌리기로 값이 바뀌어도 따라온다)
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const text = editing ?? String(value);

  function commit() {
    if (editing === null) return;
    const mm = parseLengthMm(editing);
    if (mm === null || mm < min || mm > max) {
      setError(`${min.toLocaleString('ko-KR')}~${max.toLocaleString('ko-KR')} mm`);
      return;
    }
    setError('');
    setEditing(null);
    if (mm !== value) onCommit(mm);
  }

  return (
    <label className="field">
      <span className="field-label whitespace-nowrap">{label} <span className="text-caption font-normal text-ink-3">mm</span></span>
      <input
        className="input tabular-nums" inputMode="decimal" value={text}
        onChange={(e) => setEditing(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
        aria-invalid={error ? true : undefined}
      />
      <span className={error ? 'field-error' : 'field-help'}>{error}</span>
    </label>
  );
}
