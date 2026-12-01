import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Modal } from '../components/ui.jsx';
import ImageMetaForm, { metaToPayload, useImageMeta } from '../components/ImageMetaForm.jsx';
import { History } from '../editor/history.js';
import { FILTERS } from '../editor/filters.js';
import { floodFill } from '../editor/floodFill.js';
import { rotate90, flipHorizontal, flipVertical, normalizeRect, resizeNearest } from '../editor/transform.js';
import { hexToRgba, rgbToHex, PALETTE } from '../editor/color.js';
import { TOOLS, TOOL_HINTS } from '../editor/tools.js';
import {
  MAX_SIDE, blobToBitmap, dataUrlToBitmap, downloadCanvas, drawShape, makeThumbnail, snapAngle, snapSquare, toImageData,
} from '../editor/canvasUtils.js';

const DRAFT_KEY = 'rasterlab.draft';
const HISTORY_BUDGET = 400 * 1024 * 1024; // ~400 МБ на снимки истории

function Icon({ d }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  );
}

// ---------- Диалоги ----------

function NewCanvasModal({ onClose, onCreate }) {
  const [w, setW] = useState(800);
  const [h, setH] = useState(600);
  const [bg, setBg] = useState('white');
  const presets = [[800, 600], [1280, 720], [1920, 1080], [1024, 1024], [512, 512], [64, 64]];
  const valid = w >= 1 && h >= 1 && w <= MAX_SIDE && h <= MAX_SIDE;
  return (
    <Modal title="Новый холст" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onCreate(w, h, bg)}>Создать</button>
      </>}>
      <div className="chips">
        {presets.map(([pw, ph]) => (
          <button key={`${pw}x${ph}`} className={`chip ${pw === w && ph === h ? 'chip-active' : ''}`} onClick={() => { setW(pw); setH(ph); }}>
            {pw}×{ph}
          </button>
        ))}
      </div>
      <div className="form-row">
        <label className="field"><span>Ширина, px</span>
          <input type="number" min="1" max={MAX_SIDE} value={w} onChange={(e) => setW(Number(e.target.value))} /></label>
        <label className="field"><span>Высота, px</span>
          <input type="number" min="1" max={MAX_SIDE} value={h} onChange={(e) => setH(Number(e.target.value))} /></label>
      </div>
      <div className="form-row">
        <label className="check"><input type="radio" name="bg" checked={bg === 'white'} onChange={() => setBg('white')} /> Белый фон</label>
        <label className="check"><input type="radio" name="bg" checked={bg === 'transparent'} onChange={() => setBg('transparent')} /> Прозрачный фон</label>
      </div>
      {!valid && <p className="field-error">Размер: от 1 до {MAX_SIDE} px</p>}
    </Modal>
  );
}

function ResizeModal({ width, height, onClose, onResize }) {
  const [w, setW] = useState(width);
  const [h, setH] = useState(height);
  const [keep, setKeep] = useState(true);
  const [method, setMethod] = useState('smooth');
  const ratio = width / height;
  const valid = w >= 1 && h >= 1 && w <= MAX_SIDE && h <= MAX_SIDE;
  return (
    <Modal title="Размер изображения" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
        <button className="btn btn-primary" disabled={!valid} onClick={() => onResize(w, h, method)}>Применить</button>
      </>}>
      <div className="form-row">
        <label className="field"><span>Ширина, px</span>
          <input type="number" min="1" max={MAX_SIDE} value={w} onChange={(e) => {
            const v = Number(e.target.value); setW(v); if (keep) setH(Math.max(1, Math.round(v / ratio)));
          }} /></label>
        <label className="field"><span>Высота, px</span>
          <input type="number" min="1" max={MAX_SIDE} value={h} onChange={(e) => {
            const v = Number(e.target.value); setH(v); if (keep) setW(Math.max(1, Math.round(v * ratio)));
          }} /></label>
      </div>
      <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Сохранять пропорции</label>
      <label className="field"><span>Метод</span>
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="smooth">Сглаживание (фото)</option>
          <option value="nearest">Ближайший сосед (пиксель-арт)</option>
        </select>
      </label>
    </Modal>
  );
}

function SaveModal({ initial, isUpdate, onClose, onSave }) {
  const [meta, setMeta] = useImageMeta(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await onSave(metaToPayload(meta));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal title={isUpdate ? 'Сохранить изменения' : 'Сохранить в облако'} onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
        <button className="btn btn-primary" disabled={busy || !meta.title.trim()} onClick={submit}>
          {busy ? 'Сохранение…' : 'Сохранить'}
        </button>
      </>}>
      <ImageMetaForm meta={meta} setMeta={setMeta} error={error} />
    </Modal>
  );
}

// ---------- Редактор ----------

export default function EditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromId = searchParams.get('from');
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const stageRef = useRef(null);
  const fileInputRef = useRef(null);
  const historyRef = useRef(new History(40));
  const drawRef = useRef(null);       // состояние текущего штриха
  const previewRef = useRef(null);    // состояние предпросмотра фильтра
  const draftTimer = useRef(null);

  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [zoom, setZoom] = useState(1);
  const [tool, setTool] = useState('brush');
  const [color, setColor] = useState('#1e2321');
  const [color2, setColor2] = useState('#f2c230');
  const [size, setSize] = useState(8);
  const [opacity, setOpacity] = useState(100);
  const [shapeMode, setShapeMode] = useState('stroke');
  const [tolerance, setTolerance] = useState(24);
  const [fontSize, setFontSize] = useState(32);
  const [selection, setSelection] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [histState, setHistState] = useState({ canUndo: false, canRedo: false });
  const [dirty, setDirty] = useState(false);
  const [doc, setDoc] = useState({ id: null, userId: null, meta: null });
  const [modal, setModal] = useState(null);
  const [textBox, setTextBox] = useState(null);
  const [filterPanel, setFilterPanel] = useState(null); // { id, value }
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const ctx = () => canvasRef.current.getContext('2d', { willReadFrequently: true });
  const octx = () => overlayRef.current.getContext('2d');

  // ----- снимки и история -----
  const snapshot = () => {
    const c = canvasRef.current;
    return ctx().getImageData(0, 0, c.width, c.height);
  };

  const applySnapshot = useCallback((img) => {
    const c = canvasRef.current;
    const o = overlayRef.current;
    if (c.width !== img.width || c.height !== img.height) {
      c.width = o.width = img.width;
      c.height = o.height = img.height;
      setDims({ w: img.width, h: img.height });
    }
    ctx().putImageData(toImageData(img), 0, 0);
  }, []);

  const refreshHist = () => {
    const h = historyRef.current;
    setHistState({ canUndo: h.canUndo, canRedo: h.canRedo });
  };

  const saveDraft = useCallback(() => {
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      if (id) return; // черновик — только для новой несохранённой работы
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ dataUrl: canvasRef.current.toDataURL('image/png'), at: Date.now() }));
      } catch {
        /* квота localStorage превышена — черновик не сохраняем */
      }
    }, 800);
  }, [id]);

  /** Запоминает текущее состояние в истории перед изменением. */
  const pushHistory = (before = snapshot()) => {
    const h = historyRef.current;
    h.limit = Math.max(5, Math.min(40, Math.floor(HISTORY_BUDGET / before.data.length)));
    h.push(before);
    refreshHist();
  };

  const afterChange = () => {
    setDirty(true);
    saveDraft();
  };

  /** Обёртка для любого изменения холста: история + флаг изменений. */
  const commit = (fn) => {
    pushHistory();
    fn(ctx());
    afterChange();
  };

  const undo = () => {
    cancelFilterPreview();
    const prev = historyRef.current.undo(snapshot());
    if (prev) { applySnapshot(prev); setSelection(null); afterChange(); }
    refreshHist();
  };
  const redo = () => {
    cancelFilterPreview();
    const next = historyRef.current.redo(snapshot());
    if (next) { applySnapshot(next); setSelection(null); afterChange(); }
    refreshHist();
  };

  // ----- масштаб -----
  const fitZoom = useCallback((w = canvasRef.current.width, h = canvasRef.current.height) => {
    const stage = stageRef.current;
    if (!stage) return;
    const z = Math.min((stage.clientWidth - 48) / w, (stage.clientHeight - 48) / h, 4);
    setZoom(Math.max(0.05, Math.round(z * 100) / 100));
  }, []);

  const zoomBy = (f) => setZoom((z) => Math.min(16, Math.max(0.05, Math.round(z * f * 100) / 100)));

  // ----- загрузка содержимого -----
  const resetCanvas = useCallback((w, h, bg = 'white') => {
    const c = canvasRef.current;
    const o = overlayRef.current;
    c.width = o.width = w;
    c.height = o.height = h;
    const g = c.getContext('2d');
    if (bg === 'white') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }
    setDims({ w, h });
    setSelection(null);
    fitZoom(w, h);
  }, [fitZoom]);

  const loadBitmap = useCallback((bmp) => {
    resetCanvas(bmp.width, bmp.height, 'transparent');
    canvasRef.current.getContext('2d').drawImage(bmp, 0, 0);
  }, [resetCanvas]);

  useEffect(() => {
    let cancelled = false;
    historyRef.current.clear();
    refreshHist();
    setDirty(false);
    setLoading(true);

    (async () => {
      try {
        if (id || fromId) {
          const image = await api.image(id || fromId);
          const bmp = await blobToBitmap(await api.fetchBlob(image.fileUrl));
          if (cancelled) return;
          loadBitmap(bmp);
          if (id) {
            setDoc({ id: image.id, userId: image.userId, meta: image });
          } else {
            setDoc({ id: null, userId: null, meta: { ...image, title: `Копия: ${image.title}`.slice(0, 100), isPublic: true } });
          }
        } else {
          setDoc({ id: null, userId: null, meta: null });
          const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
          if (draft?.dataUrl) {
            const bmp = await dataUrlToBitmap(draft.dataUrl);
            if (cancelled) return;
            loadBitmap(bmp);
            toast('Восстановлен несохранённый черновик', 'info');
          } else {
            resetCanvas(800, 600, 'white');
          }
        }
      } catch (e) {
        if (!cancelled) {
          toast(e.message || 'Не удалось открыть изображение', 'error');
          resetCanvas(800, 600, 'white');
          setDoc({ id: null, userId: null, meta: null });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, fromId]);

  // Предупреждение о несохранённых изменениях при закрытии вкладки
  useEffect(() => {
    const handler = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  // ----- оверлей: предпросмотр и рамка выделения -----
  const drawOverlay = useCallback(() => {
    const o = overlayRef.current;
    if (!o) return;
    const g = o.getContext('2d');
    g.clearRect(0, 0, o.width, o.height);
    if (selection) {
      const lw = Math.max(1, 1 / zoom);
      g.save();
      g.lineWidth = lw;
      g.setLineDash([6 * lw, 4 * lw]);
      g.strokeStyle = '#000';
      g.strokeRect(selection.x + lw / 2, selection.y + lw / 2, selection.w - lw, selection.h - lw);
      g.lineDashOffset = 6 * lw;
      g.strokeStyle = '#fff';
      g.strokeRect(selection.x + lw / 2, selection.y + lw / 2, selection.w - lw, selection.h - lw);
      g.restore();
    }
  }, [selection, zoom]);

  useEffect(drawOverlay, [drawOverlay, dims]);

  // ----- указатель -----
  const toCanvasPoint = (e) => {
    const r = overlayRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * overlayRef.current.width) / r.width,
      y: ((e.clientY - r.top) * overlayRef.current.height) / r.height,
    };
  };

  const strokeSegment = (g, a, b, style) => {
    g.save();
    g.strokeStyle = style;
    g.lineWidth = size;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x + 0.01, b.y);
    g.stroke();
    g.restore();
  };

  const onPointerDown = (e) => {
    if (e.button !== 0 || loading) return;
    // Снимаем фокус с полей панели (цвет, ползунки), чтобы работали горячие клавиши
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (filterPanel) applyFilterPreview();
    const p = toCanvasPoint(e);
    const o = overlayRef.current;

    if (tool === 'fill') {
      const img = snapshot();
      const before = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
      const n = floodFill(img, p.x, p.y, hexToRgba(color, 255), tolerance);
      if (n > 0) {
        pushHistory(before);
        ctx().putImageData(img, 0, 0);
        afterChange();
      }
      return;
    }
    if (tool === 'picker') {
      const [r, g, b, a] = ctx().getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
      if (a === 0) return toast('Под курсором прозрачный пиксель, цвет не изменён', 'info');
      (e.altKey ? setColor2 : setColor)(rgbToHex(r, g, b));
      return;
    }
    if (tool === 'text') {
      // preventDefault: иначе браузер после mousedown переведёт фокус на body и поле ввода сразу закроется
      e.preventDefault();
      if (textBox) commitText();
      setTextBox({ x: p.x, y: p.y, value: '' });
      return;
    }

    o.setPointerCapture(e.pointerId);
    drawRef.current = { start: p, last: p };
    if (tool === 'select') {
      setSelection(null);
      return;
    }
    if (tool === 'brush' || tool === 'eraser') {
      // Штрих рисуется на оверлее непрозрачно, а прозрачность применяется один раз при фиксации —
      // так перекрывающиеся участки штриха не темнеют.
      o.style.opacity = tool === 'eraser' ? 0.6 : opacity / 100;
      octx().clearRect(0, 0, o.width, o.height);
      strokeSegment(octx(), p, p, tool === 'eraser' ? '#ffffff' : color);
    } else {
      o.style.opacity = opacity / 100;
    }
  };

  const onPointerMove = (e) => {
    const p = toCanvasPoint(e);
    setCursor({ x: Math.floor(p.x), y: Math.floor(p.y) });
    const st = drawRef.current;
    if (!st) return;
    const o = overlayRef.current;
    const g = octx();

    if (tool === 'brush' || tool === 'eraser') {
      strokeSegment(g, st.last, p, tool === 'eraser' ? '#ffffff' : color);
      st.last = p;
    } else if (tool === 'select') {
      st.last = p;
      g.clearRect(0, 0, o.width, o.height);
      const r = normalizeRect({ x: st.start.x, y: st.start.y, w: p.x - st.start.x, h: p.y - st.start.y }, o.width, o.height);
      if (r) {
        g.save();
        g.setLineDash([6 / zoom, 4 / zoom]);
        g.lineWidth = 1 / zoom;
        g.strokeStyle = '#000';
        g.strokeRect(r.x, r.y, r.w, r.h);
        g.restore();
      }
    } else {
      let end = p;
      if (e.shiftKey) end = tool === 'line' ? snapAngle(st.start, p) : snapSquare(st.start, p);
      st.last = end;
      g.clearRect(0, 0, o.width, o.height);
      drawShape(g, tool, st.start, end, { stroke: color, fill: color2, lineWidth: size, mode: shapeMode });
    }
  };

  const onPointerUp = () => {
    const st = drawRef.current;
    if (!st) return;
    drawRef.current = null;
    const o = overlayRef.current;

    if (tool === 'select') {
      const r = normalizeRect({ x: st.start.x, y: st.start.y, w: st.last.x - st.start.x, h: st.last.y - st.start.y }, o.width, o.height);
      setSelection(r && r.w > 1 && r.h > 1 ? r : null);
      drawOverlay();
      return;
    }

    commit((g) => {
      g.save();
      g.globalAlpha = opacity / 100;
      if (tool === 'eraser') g.globalCompositeOperation = 'destination-out';
      g.drawImage(o, 0, 0);
      g.restore();
    });
    o.style.opacity = 1;
    drawOverlay();
  };

  // ----- текст -----
  const commitText = () => {
    if (textBox?.value.trim()) {
      commit((g) => {
        g.save();
        g.globalAlpha = opacity / 100;
        g.fillStyle = color;
        g.font = `${fontSize}px "Segoe UI", Roboto, Arial, sans-serif`;
        g.textBaseline = 'top';
        textBox.value.split('\n').forEach((line, i) => g.fillText(line, textBox.x, textBox.y + i * fontSize * 1.2));
        g.restore();
      });
    }
    setTextBox(null);
  };

  // ----- операции с изображением -----
  const region = () => selection || { x: 0, y: 0, w: dims.w, h: dims.h };

  const transformAll = (fn) => {
    cancelFilterPreview();
    pushHistory();
    applySnapshot(fn(snapshot()));
    setSelection(null);
    afterChange();
    fitZoom();
  };

  const cropToSelection = () => {
    if (!selection) return;
    const { x, y, w, h } = selection;
    transformAll(() => ctx().getImageData(x, y, w, h));
  };

  const clearSelection = () => {
    if (!selection) return;
    commit((g) => g.clearRect(selection.x, selection.y, selection.w, selection.h));
  };

  const resizeImage = (w, h, method) => {
    setModal(null);
    if (method === 'nearest') return transformAll((img) => resizeNearest(img, w, h));
    // Сглаженное масштабирование средствами браузера
    transformAll(() => {
      const tmp = document.createElement('canvas');
      tmp.width = w;
      tmp.height = h;
      const g = tmp.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvasRef.current, 0, 0, w, h);
      return g.getImageData(0, 0, w, h);
    });
  };

  // ----- фильтры -----
  function cancelFilterPreview() {
    const pv = previewRef.current;
    if (pv) {
      ctx().putImageData(pv.base, pv.region.x, pv.region.y);
      previewRef.current = null;
    }
    setFilterPanel(null);
  }

  function applyFilterPreview() {
    const pv = previewRef.current;
    if (pv) {
      pushHistory(pv.before);
      afterChange();
      previewRef.current = null;
    }
    setFilterPanel(null);
  }

  const renderPreview = (filter, value) => {
    const pv = previewRef.current;
    if (!pv) return;
    cancelAnimationFrame(pv.raf);
    pv.raf = requestAnimationFrame(() => {
      const out = filter.fn(pv.base, value);
      ctx().putImageData(toImageData(out), pv.region.x, pv.region.y);
    });
  };

  const openFilter = (filter) => {
    cancelFilterPreview();
    const r = region();
    if (!filter.param) {
      commit((g) => {
        const out = filter.fn(g.getImageData(r.x, r.y, r.w, r.h));
        g.putImageData(toImageData(out), r.x, r.y);
      });
      return;
    }
    previewRef.current = { before: snapshot(), base: ctx().getImageData(r.x, r.y, r.w, r.h), region: r, raf: 0 };
    setFilterPanel({ id: filter.id, value: filter.param.default });
    renderPreview(filter, filter.param.default);
  };

  // ----- файлы -----
  const openFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Выберите файл изображения', 'error');
    try {
      cancelFilterPreview();
      pushHistory();
      loadBitmap(await blobToBitmap(file));
      afterChange();
      toast(`Открыт файл ${file.name}`, 'success');
    } catch {
      toast('Не удалось прочитать изображение', 'error');
    }
  };

  const newCanvas = (w, h, bg) => {
    cancelFilterPreview();
    pushHistory();
    resetCanvas(w, h, bg);
    afterChange();
    setModal(null);
    if (doc.id) {
      setDoc({ id: null, userId: null, meta: null });
      navigate('/editor', { replace: true });
    }
  };

  const canUpdate = doc.id && user && (user.id === doc.userId || isAdmin);

  const requestSave = () => {
    cancelFilterPreview();
    if (!user) {
      saveDraft();
      toast('Войдите, чтобы сохранять работы. Черновик сохранится в браузере.', 'info');
      navigate('/login', { state: { from: '/editor' } });
      return;
    }
    setModal('save');
  };

  const save = async (meta) => {
    const c = canvasRef.current;
    const payload = { ...meta, imageData: c.toDataURL('image/png'), thumbData: makeThumbnail(c) };
    if (canUpdate) {
      const updated = await api.updateImage(doc.id, payload);
      setDoc({ id: updated.id, userId: updated.userId, meta: updated });
      toast('Изменения сохранены', 'success');
    } else {
      const created = await api.createImage(payload);
      localStorage.removeItem(DRAFT_KEY);
      toast('Работа сохранена в облаке', 'success');
      setDirty(false);
      setModal(null);
      navigate(`/editor/${created.id}`, { replace: true });
      return;
    }
    setDirty(false);
    setModal(null);
  };

  const exportAs = (format, ext) => {
    cancelFilterPreview();
    const name = (doc.meta?.title || 'rasterlab').replace(/[\\/:*?"<>|]+/g, '_');
    downloadCanvas(canvasRef.current, format, `${name}.${ext}`);
  };

  // ----- горячие клавиши -----
  const keyHandler = useRef(null);
  keyHandler.current = (e) => {
    const t0 = e.target;
    const typing = t0.tagName === 'TEXTAREA' || t0.tagName === 'SELECT'
      || (t0.tagName === 'INPUT' && !['range', 'color', 'checkbox', 'radio', 'button'].includes(t0.type));
    if (modal || textBox || typing) return;
    const k = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (mod && k === 's') { e.preventDefault(); requestSave(); return; }
    if (mod && k === 'a') { e.preventDefault(); setTool('select'); setSelection({ x: 0, y: 0, w: dims.w, h: dims.h }); return; }
    if (mod) return;
    if (k === 'escape') { if (filterPanel) cancelFilterPreview(); else setSelection(null); return; }
    if (k === 'delete' || k === 'backspace') { clearSelection(); return; }
    if (k === '[') { setSize((s) => Math.max(1, s - (s > 10 ? 5 : 1))); return; }
    if (k === ']') { setSize((s) => Math.min(200, s + (s >= 10 ? 5 : 1))); return; }
    if (k === '+' || k === '=') { zoomBy(1.25); return; }
    if (k === '-') { zoomBy(0.8); return; }
    if (k === '0') { fitZoom(); return; }
    if (k === 'x') { setColor(color2); setColor2(color); return; }
    const t = TOOLS.find((tl) => tl.key.toLowerCase() === k);
    if (t) setTool(t.id);
  };

  useEffect(() => {
    const onKey = (e) => keyHandler.current(e);
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) openFile(item.getAsFile());
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Масштаб колесом мыши с Ctrl
  useEffect(() => {
    const stage = stageRef.current;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.1 : 0.9);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const activeFilter = filterPanel && FILTERS.find((f) => f.id === filterPanel.id);
  const showSize = ['brush', 'eraser', 'line', 'rect', 'ellipse'].includes(tool);
  const title = doc.meta?.title && doc.id ? doc.meta.title : 'Без названия';

  return (
    <div className="editor">
      {/* Верхняя панель */}
      <div className="editor-bar">
        <div className="bar-group">
          <button className="btn btn-sm btn-dark" onClick={() => setModal('new')} title="Новый холст">Новый</button>
          <button className="btn btn-sm btn-dark" onClick={() => fileInputRef.current.click()} title="Открыть файл с компьютера">Открыть</button>
          <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files[0]); e.target.value = ''; }} />
          <div className="dropdown">
            <button className="btn btn-sm btn-dark">Экспорт ▾</button>
            <div className="dropdown-menu">
              <button onClick={() => exportAs('image/png', 'png')}>PNG (без потерь)</button>
              <button onClick={() => exportAs('image/jpeg', 'jpg')}>JPEG</button>
              <button onClick={() => exportAs('image/webp', 'webp')}>WebP</button>
            </div>
          </div>
          <button className="btn btn-sm btn-primary" onClick={requestSave} title="Ctrl+S">
            {canUpdate ? 'Сохранить' : 'Сохранить в облако'}
          </button>
        </div>
        <div className="bar-group">
          <button className="icon-btn dark" onClick={undo} disabled={!histState.canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить">↶</button>
          <button className="icon-btn dark" onClick={redo} disabled={!histState.canRedo} title="Повторить (Ctrl+Y)" aria-label="Повторить">↷</button>
        </div>
        <div className="bar-group">
          <button className="icon-btn dark" onClick={() => zoomBy(0.8)} aria-label="Уменьшить">−</button>
          <button className="btn btn-sm btn-dark zoom-label" onClick={() => setZoom(1)} title="100%">{Math.round(zoom * 100)}%</button>
          <button className="icon-btn dark" onClick={() => zoomBy(1.25)} aria-label="Увеличить">+</button>
          <button className="btn btn-sm btn-dark" onClick={() => fitZoom()} title="Вписать (0)">Вписать</button>
        </div>
        <div className="bar-title" title={title}>
          {title}{dirty && <span className="dirty-dot" title="Есть несохранённые изменения">●</span>}
        </div>
      </div>

      <div className="editor-body">
        {/* Инструменты */}
        <div className="toolbox" role="toolbar" aria-label="Инструменты">
          {TOOLS.map((t) => (
            <button key={t.id} className={`tool ${tool === t.id ? 'tool-active' : ''}`} onClick={() => setTool(t.id)}
              title={`${t.name} (${t.key})`} aria-label={t.name} aria-pressed={tool === t.id}>
              <Icon d={t.icon} />
            </button>
          ))}
          <div className="swatches" title="Основной и дополнительный цвет. Поменять местами: X">
            <label className="swatch swatch-main" style={{ background: color }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Основной цвет" />
            </label>
            <label className="swatch swatch-second" style={{ background: color2 }}>
              <input type="color" value={color2} onChange={(e) => setColor2(e.target.value)} aria-label="Дополнительный цвет" />
            </label>
          </div>
        </div>

        {/* Холст */}
        <div ref={stageRef} className={`stage ${dragOver ? 'stage-drop' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); openFile(e.dataTransfer.files[0]); }}>
          <div className="canvas-holder checkerboard" style={{ width: dims.w * zoom, height: dims.h * zoom }}>
            <canvas ref={canvasRef} className={zoom >= 2 ? 'pixelated' : ''} style={{ width: dims.w * zoom, height: dims.h * zoom }} />
            <canvas ref={overlayRef} className={`overlay tool-cursor-${tool} ${zoom >= 2 ? 'pixelated' : ''}`}
              style={{ width: dims.w * zoom, height: dims.h * zoom }}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp} onPointerLeave={() => setCursor(null)} />
            {textBox && (
              <textarea className="text-input" value={textBox.value}
                ref={(el) => el && document.activeElement !== el && requestAnimationFrame(() => el.focus())}
                style={{ left: textBox.x * zoom, top: textBox.y * zoom, fontSize: fontSize * zoom, color, lineHeight: 1.2 }}
                onChange={(e) => setTextBox({ ...textBox, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); }
                  if (e.key === 'Escape') setTextBox(null);
                }}
                onBlur={commitText} placeholder="Текст…" />
            )}
          </div>
          {loading && <div className="stage-loading">Загрузка…</div>}
          {dragOver && <div className="drop-hint">Отпустите файл, чтобы открыть</div>}
        </div>

        {/* Правая панель */}
        <aside className="panel">
          <section>
            <h3>Палитра</h3>
            <div className="palette">
              {PALETTE.map((c) => (
                <button key={c} style={{ background: c }} className={c === color ? 'active' : ''} aria-label={c}
                  onClick={(e) => (e.altKey ? setColor2(c) : setColor(c))}
                  onContextMenu={(e) => { e.preventDefault(); setColor2(c); }} />
              ))}
            </div>
            <p className="hint">Левая кнопка мыши выбирает основной цвет, правая — дополнительный.</p>
          </section>

          <section>
            <h3>{TOOLS.find((t) => t.id === tool).name}</h3>
            {showSize && (
              <label className="range"><span>Толщина <b>{size}px</b></span>
                <input type="range" min="1" max="200" value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
            )}
            {tool !== 'picker' && tool !== 'select' && tool !== 'fill' && (
              <label className="range"><span>Непрозрачность <b>{opacity}%</b></span>
                <input type="range" min="1" max="100" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></label>
            )}
            {(tool === 'rect' || tool === 'ellipse') && (
              <div className="seg">
                {[['stroke', 'Контур'], ['fill', 'Заливка'], ['both', 'Оба']].map(([v, l]) => (
                  <button key={v} className={shapeMode === v ? 'on' : ''} onClick={() => setShapeMode(v)}>{l}</button>
                ))}
              </div>
            )}
            {tool === 'fill' && (
              <label className="range"><span>Допуск <b>{tolerance}</b></span>
                <input type="range" min="0" max="255" value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} /></label>
            )}
            {tool === 'text' && (
              <label className="range"><span>Размер шрифта <b>{fontSize}px</b></span>
                <input type="range" min="8" max="200" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} /></label>
            )}
            <p className="hint">{TOOL_HINTS[tool]}</p>
          </section>

          <section>
            <h3>Изображение</h3>
            <div className="btn-grid">
              <button className="btn btn-sm btn-dark" onClick={() => transformAll((img) => rotate90(img, false))}>⟲ 90°</button>
              <button className="btn btn-sm btn-dark" onClick={() => transformAll((img) => rotate90(img, true))}>⟳ 90°</button>
              <button className="btn btn-sm btn-dark" onClick={() => transformAll(flipHorizontal)}>⇋ Отразить</button>
              <button className="btn btn-sm btn-dark" onClick={() => transformAll(flipVertical)}>⇵ Отразить</button>
              <button className="btn btn-sm btn-dark" onClick={() => setModal('resize')}>Размер…</button>
              <button className="btn btn-sm btn-dark" onClick={cropToSelection} disabled={!selection}>Кадрировать</button>
            </div>
            {selection && (
              <div className="selection-info">
                Выделение: {selection.w}×{selection.h}
                <button className="link-btn" onClick={clearSelection}>очистить</button>
                <button className="link-btn" onClick={() => setSelection(null)}>снять</button>
              </div>
            )}
          </section>

          <section>
            <h3>Фильтры{selection ? ' (к выделению)' : ''}</h3>
            {activeFilter ? (
              <div className="filter-box">
                <label className="range"><span>{activeFilter.name} <b>{filterPanel.value}{activeFilter.param.unit}</b></span>
                  <input type="range" min={activeFilter.param.min} max={activeFilter.param.max} value={filterPanel.value}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setFilterPanel({ ...filterPanel, value: v });
                      renderPreview(activeFilter, v);
                    }} autoFocus /></label>
                <div className="row-btns">
                  <button className="btn btn-sm btn-ghost-dark" onClick={cancelFilterPreview}>Отмена</button>
                  <button className="btn btn-sm btn-primary" onClick={applyFilterPreview}>Применить</button>
                </div>
              </div>
            ) : (
              <div className="btn-grid">
                {FILTERS.map((f) => (
                  <button key={f.id} className="btn btn-sm btn-dark" onClick={() => openFilter(f)}>{f.name}{f.param ? '…' : ''}</button>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      <div className="statusbar">
        <span>Холст: {dims.w}×{dims.h} px</span>
        <span>{cursor ? `X: ${cursor.x}, Y: ${cursor.y}` : '—'}</span>
        <span>Масштаб: {Math.round(zoom * 100)}%</span>
        <span className="status-hint">Масштаб: Ctrl и колесо мыши. Файл можно перетащить на холст или вставить через Ctrl+V</span>
      </div>

      {modal === 'new' && <NewCanvasModal onClose={() => setModal(null)} onCreate={newCanvas} />}
      {modal === 'resize' && <ResizeModal width={dims.w} height={dims.h} onClose={() => setModal(null)} onResize={resizeImage} />}
      {modal === 'save' && (
        <SaveModal initial={doc.meta || {}} isUpdate={Boolean(canUpdate)} onClose={() => setModal(null)} onSave={save} />
      )}
    </div>
  );
}
