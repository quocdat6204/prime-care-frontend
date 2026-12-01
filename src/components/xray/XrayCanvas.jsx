import { useRef, useState } from 'react';
import { CLASSES, COLORS } from './xrayAnnotations';

// Thẻ màu đếm tổn thương theo loại, chỉ hiện loại có phát hiện
export function CountChips({counts, empty = 'Không có vùng tổn thương'}) {
  const items = counts.map((n, i) => ({n, i})).filter(x => x.n > 0);
  if (!items.length) return <span className="xf-muted">{empty}</span>;
  return <div className="xf-chips">{items.map(({n, i}) =>
    <span key={i} className="xf-chip" style={{borderColor: COLORS[i], background: COLORS[i] + '14'}}>
      <span className="xf-dot" style={{background: COLORS[i]}} />{CLASSES[i]} <b>{n}</b>
    </span>)}</div>;
}

// Ảnh phim + khung SVG. Khung bọc co theo đúng kích thước ảnh hiển thị (giới hạn bởi maxHeight),
// viewBox = kích thước ảnh gốc nên toạ độ bbox dùng trực tiếp.
export default function XrayCanvas({src, width, height, boxes = [], focus = null, onFocus, drawing = false, onAdd, showLabels = true, maxHeight = '68vh'}) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const point = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [Math.max(0, Math.min(width, (e.clientX-r.left)*width/r.width)), Math.max(0, Math.min(height, (e.clientY-r.top)*height/r.height))];
  };
  const down = (e) => {
    if (!drawing || e.button !== 0) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e); setDrag({start:p, end:p});
  };
  const finish = (e) => {
    if (!drag) return;
    const p = point(e), [a,b] = drag.start;
    const box = [Math.min(a,p[0]),Math.min(b,p[1]),Math.max(a,p[0]),Math.max(b,p[1])];
    setDrag(null);
    if (box[2]-box[0] >= 3 && box[3]-box[1] >= 3) onAdd?.(box);
  };
  return <div className="xf-canvas"><div style={{position:'relative', display:'inline-block', maxWidth:'100%', lineHeight:0}}>
    <img src={src} alt="Phim X-quang" draggable={false} style={{display:'block', maxWidth:'100%', maxHeight, width:'auto', height:'auto'}} />
    {width > 0 && height > 0 && <svg ref={svgRef} viewBox={'0 0 '+width+' '+height} preserveAspectRatio="none"
      style={{position:'absolute',inset:0,width:'100%',height:'100%',touchAction:drawing?'none':'auto',cursor:drawing?'crosshair':'default'}}
      onPointerDown={down} onPointerMove={e => drag && setDrag({...drag,end:point(e)})} onPointerUp={finish} onPointerCancel={() => setDrag(null)}>
      {boxes.map(b => {const [x1,y1,x2,y2]=b.bbox_xyxy; const fs=Math.max(16,width/90); return <g key={b.id} opacity={b.excluded?0.15:focus && focus!==b.id?0.2:1}
        onClick={() => !drawing && onFocus?.(focus===b.id?null:b.id)} style={{cursor:drawing?'crosshair':'pointer'}}>
        <rect x={x1} y={y1} width={x2-x1} height={y2-y1} fill={focus===b.id?COLORS[b.class_id]+'22':'transparent'} stroke={COLORS[b.class_id]} strokeWidth={focus===b.id?4:2} vectorEffect="non-scaling-stroke" strokeDasharray={b.excluded?'5 5':undefined}/>
        {(showLabels || focus===b.id) && <>
          <rect x={x1} y={Math.max(0,y1-fs*1.3)} width={CLASSES[b.class_id].length*fs*0.56+fs*0.6} height={fs*1.3} fill={COLORS[b.class_id]} rx={3}/>
          <text x={x1+fs*0.3} y={Math.max(0,y1-fs*1.3)+fs} fill="#fff" fontSize={fs} fontWeight={700} fontFamily="sans-serif">{CLASSES[b.class_id]}</text>
        </>}
        <title>{CLASSES[b.class_id]+(b.excluded?' — Đã loại':'')}</title>
      </g>;})}
      {drag && <rect x={Math.min(drag.start[0],drag.end[0])} y={Math.min(drag.start[1],drag.end[1])} width={Math.abs(drag.end[0]-drag.start[0])} height={Math.abs(drag.end[1]-drag.start[1])} fill="#38bdf822" stroke="#38bdf8" strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
    </svg>}
  </div></div>;
}
