import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const W = 800;
const H = 500;
const COLORS = [
  ['#1e2321', 'Графит'],
  ['#1f6f5c', 'Виридиан'],
  ['#f2c230', 'Кадмий жёлтый'],
  ['#b3362e', 'Краплак'],
];

/** Начальный набросок: показывает, что холст живой, а не картинка. */
function drawStarter(g) {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = '#f2c230';
  g.beginPath();
  g.arc(590, 150, 62, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f6f5c';
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(40, 360);
  g.bezierCurveTo(170, 250, 260, 300, 340, 330);
  g.bezierCurveTo(430, 362, 520, 250, 620, 300);
  g.bezierCurveTo(690, 336, 730, 330, 760, 318);
  g.stroke();
  g.strokeStyle = '#1e2321';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(40, 420);
  g.lineTo(760, 420);
  g.stroke();
}

/** Мини-холст на главной: можно порисовать и продолжить в полном редакторе. */
export default function HeroSketch() {
  const canvasRef = useRef(null);
  const last = useRef(null);
  const [color, setColor] = useState(COLORS[1][0]);
  const navigate = useNavigate();

  useEffect(() => {
    drawStarter(canvasRef.current.getContext('2d'));
  }, []);

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };

  const stroke = (a, b) => {
    const g = canvasRef.current.getContext('2d');
    g.strokeStyle = color;
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x + 0.01, b.y);
    g.stroke();
  };

  const down = (e) => {
    canvasRef.current.setPointerCapture(e.pointerId);
    last.current = point(e);
    stroke(last.current, last.current);
  };
  const move = (e) => {
    if (!last.current) return;
    const p = point(e);
    stroke(last.current, p);
    last.current = p;
  };
  const up = () => { last.current = null; };

  const clear = () => {
    const g = canvasRef.current.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
  };

  // Рисунок передаётся в редактор через черновик (его же восстанавливает редактор)
  const openInEditor = () => {
    localStorage.setItem('rasterlab.draft', JSON.stringify({ dataUrl: canvasRef.current.toDataURL('image/png'), at: Date.now() }));
    navigate('/editor');
  };

  return (
    <div className="sketch">
      <div className="sketch-bar">
        <span className="sketch-title">Попробуйте прямо здесь</span>
        {COLORS.map(([c, name]) => (
          <button key={c} type="button" className="sketch-swatch" style={{ background: c }} aria-label={name}
            aria-pressed={color === c} onClick={() => setColor(c)} />
        ))}
      </div>
      <canvas ref={canvasRef} width={W} height={H} aria-label="Холст для рисования"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="sketch-foot">
        <button type="button" className="btn btn-sm btn-ghost" onClick={clear}>Очистить</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={openInEditor}>Продолжить в редакторе</button>
      </div>
    </div>
  );
}
