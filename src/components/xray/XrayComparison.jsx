import { useState } from 'react';
import XrayCanvas from './XrayCanvas';
import { CLASSES, COLORS, counts, fmtDate } from './xrayAnnotations';

export default function XrayComparison({images, onBack}) {
  // Phim cũ bên trái, phim mới bên phải
  const sorted = [...images].sort((a, b) => String(a.capturedDate).localeCompare(String(b.capturedDate))
    || String(a.createdAt).localeCompare(String(b.createdAt)));
  const [focus, setFocus] = useState([null, null]);
  const [labels, setLabels] = useState(true);
  const totals = sorted.map(i => counts(i.annotations));
  const rows = CLASSES.map((name, i) => ({name, i, a: totals[0][i], b: totals[1][i]})).filter(r => r.a || r.b);

  return <div className="xf-compare-wrap">
    <div className="xf-compare-head">
      <button className="xf-btn" onClick={onBack}>← Quay lại phim</button>
      <h3>So sánh hai phim</h3>
      <button className={'xf-btn xf-btn-sm'+(labels ? ' is-on' : '')} onClick={() => setLabels(v => !v)}>Nhãn</button>
    </div>

    <div className="xf-compare">{sorted.map((im, n) =>
      <section key={im.id} className="xf-card xf-compare-col">
        <div className="xf-card-head">
          <strong>{n === 0 ? 'Trước' : 'Sau'} · {fmtDate(im.capturedDate)}</strong>
          <span className="xf-muted">{im.doctorName || 'Bác sĩ #' + im.doctorId}</span>
        </div>
        <div className="xf-stage xf-stage-flat">
          <XrayCanvas src={im.imageUrl} width={im.imageWidth} height={im.imageHeight} boxes={im.annotations} showLabels={labels}
            focus={focus[n]} onFocus={id => setFocus(f => f.map((v, j) => j === n ? id : v))} maxHeight="46vh"/>
        </div>
      </section>)}</div>

    <div className="xf-compare-bottom">
      <div className="xf-card">
        <h4>Số lượng tổn thương</h4>
        {rows.length ? <table className="xf-table">
          <thead><tr><th>Loại</th><th>Trước</th><th>Sau</th><th>Thay đổi</th></tr></thead>
          <tbody>{rows.map(r => {
            const d = r.b - r.a;
            return <tr key={r.name}>
              <td><span className="xf-dot" style={{background: COLORS[r.i]}}/> {r.name}</td>
              <td>{r.a}</td><td>{r.b}</td>
              <td className={d > 0 ? 'xf-up' : d < 0 ? 'xf-down' : 'xf-same'}>{d > 0 ? '↑ ' + d : d < 0 ? '↓ ' + (-d) : '='}</td>
            </tr>;})}</tbody>
        </table> : <p className="xf-muted">Cả hai phim đều không có vùng tổn thương.</p>}
        <p className="xf-hint">Đếm theo kết quả bác sĩ đã chốt; chỉ để tham khảo, không tự kết luận tiến triển bệnh.</p>
      </div>
      <div className="xf-card">
        <h4>Nhận xét của bác sĩ</h4>
        {sorted.map((im, n) => <div key={im.id} className="xf-note-block">
          <div className="xf-muted">{n === 0 ? 'Trước' : 'Sau'} · {fmtDate(im.capturedDate)}</div>
          <p>{im.doctorNote || 'Chưa có nhận xét'}</p>
        </div>)}
      </div>
    </div>
  </div>;
}
