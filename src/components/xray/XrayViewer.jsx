import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { xrayService } from '../../services/xrayService';
import { uploadXrayImage } from '../../services/supabaseService';
import { getErrorMessage } from '../../utils/errorMessage';
import { generateUuid } from '../../utils/uuid';
import XrayCanvas, { CountChips } from './XrayCanvas';
import XrayComparison from './XrayComparison';
import { CLASSES, COLORS, counts, fmtDate } from './xrayAnnotations';

export default function XrayViewer({initial, patientId, appointmentId, examDate, history, onClose, onSaved, onDirtyChange}) {
  const [boxes,setBoxes]=useState(initial.annotations);
  const [note,setNote]=useState(initial.doctorNote || '');
  const [focus,setFocus]=useState(null), [drawing,setDrawing]=useState(false), [classId,setClassId]=useState(1), [labels,setLabels]=useState(true);
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [dirty,setDirty]=useState(!initial.id);
  const [comparison,setComparison]=useState(null), [compareId,setCompareId]=useState('');
  const pending=useRef(null), saving=useRef(false);
  const [pendingSave,setPendingSave]=useState(false);
  const canEdit=initial.canEdit && !pendingSave;
  const summary=counts(boxes);
  const total=summary.reduce((a,b)=>a+b,0);
  useEffect(()=>{onDirtyChange?.(dirty || busy); return ()=>onDirtyChange?.(false);},[dirty,busy,onDirtyChange]);
  useEffect(()=>{const handler=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty]);
  const close=()=>{if(busy)return; if(!dirty || window.confirm('Dữ liệu chưa lưu sẽ mất. Đóng màn hình?'))onClose();};
  useEffect(()=>{const key=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);});
  const changeBoxes=next=>{setBoxes(next);setDirty(true);};
  const add=box=>{changeBoxes([...boxes,{id:generateUuid(),class_id:classId,bbox_xyxy:box,source:'doctor',score:null,excluded:false}]);setDrawing(false);};
  const save=async()=>{
    if(saving.current)return; saving.current=true;setBusy(true);setError('');
    try{
      if(initial.id){await xrayService.updateImage(initial.id,{annotations:boxes,doctorNote:note,version:initial.version});}
      else {
        if(!pending.current){pending.current={file:initial.file,appointmentId,capturedDate:examDate,saveRequestId:generateUuid(),analysisReceipt:initial.analysisReceipt,annotations:boxes,doctorNote:note};setPendingSave(true);}
        // Frontend tự tải phim lên Supabase (một lần); bấm lưu lại sau lỗi thì dùng lại đúng link cũ
        if(!pending.current.imageUrl){pending.current={...pending.current,imageUrl:await uploadXrayImage(initial.file,appointmentId)};}
        await xrayService.saveImage(pending.current);
      }
      setDirty(false);onDirtyChange?.(false);onSaved();onClose();
    }catch(e){setError(getErrorMessage(e,'Chưa xác nhận được kết quả lưu. Hãy thử lại.'));}
    finally{saving.current=false;setBusy(false);}
  };
  const compare=async()=>{
    if(!compareId)return;setBusy(true);setError('');
    try{const res=await xrayService.getImageDetail(patientId,compareId);
      const current={...initial,annotations:boxes,doctorNote:note};
      setComparison([res.data.result,current]);
    }catch(e){setError(getErrorMessage(e,'Không mở được phim so sánh'));}finally{setBusy(false);}
  };
  const others=history.filter(i=>i.id!==initial.id);

  return createPortal(<div className="xf-overlay" role="dialog" aria-modal="true" aria-label="Kết quả phim X-quang" onClick={e=>e.stopPropagation()}>
    <header className="xf-header">
      <div className="xf-title">
        <strong>{initial.id?'Phim #'+initial.id.slice(0,8):'Kết quả phân tích'}</strong>
        {!initial.id && <span className="xf-badge xf-badge-warn">Chưa lưu</span>}
        {initial.id && !initial.canEdit && <span className="xf-badge">Chỉ xem</span>}
        <span className="xf-muted">Ngày chụp {fmtDate(initial.capturedDate || examDate)} · {initial.model}{initial.doctorName?' · '+initial.doctorName:''}</span>
      </div>
      <div className="xf-actions">
        {initial.canEdit && !comparison && <button className="xf-btn xf-btn-primary" disabled={busy || (!dirty && !!initial.id)} onClick={save}>
          {busy?'Đang lưu…':pendingSave?'Thử lưu lại':initial.id?'Lưu thay đổi':'Lưu phim'}</button>}
        <button className="xf-btn" onClick={close} disabled={busy}>Đóng ✕</button>
      </div>
    </header>
    {error && <div className="xf-alert xf-alert-error xf-alert-bar" role="alert">{error}</div>}
    <main className="xf-main">{comparison?<XrayComparison images={comparison} onBack={()=>setComparison(null)}/>:
      <div className="xf-workspace">
        <section className="xf-stage">
          <div className="xf-stage-bar">
            <button className="xf-btn xf-btn-sm xf-btn-dark" onClick={()=>setFocus(null)} disabled={!focus}>Hiện tất cả</button>
            <button className={'xf-btn xf-btn-sm xf-btn-dark'+(labels?' is-on':'')} onClick={()=>setLabels(v=>!v)}>Nhãn</button>
            {canEdit && <span className="xf-stage-draw">
              <select aria-label="Loại tổn thương bổ sung" value={classId} onChange={e=>setClassId(Number(e.target.value))}>{CLASSES.map((n,i)=><option key={n} value={i}>{n}</option>)}</select>
              <button className={'xf-btn xf-btn-sm xf-btn-dark'+(drawing?' is-on':'')} onClick={()=>setDrawing(v=>!v)} disabled={busy}>{drawing?'Hủy vẽ':'+ Vẽ vùng'}</button>
            </span>}
          </div>
          {drawing && <div className="xf-stage-hint">Kéo chuột trên ảnh để vẽ khung «{CLASSES[classId]}».</div>}
          <XrayCanvas src={initial.imageUrl} width={initial.imageWidth} height={initial.imageHeight} boxes={boxes} focus={focus} onFocus={setFocus} drawing={drawing && !busy} onAdd={add} showLabels={labels} maxHeight="calc(100vh - 190px)"/>
        </section>

        <aside className="xf-panel">
          <div className="xf-card">
            <div className="xf-card-head"><h4>Vùng phát hiện</h4><span className="xf-count">{total}</span></div>
            <CountChips counts={summary}/>
            <div className="xf-box-list">{boxes.map(b=>
              <div className={'xf-box'+(b.excluded?' is-excluded':'')+(focus===b.id?' is-focus':'')} key={b.id}>
                <span className="xf-dot" style={{background:COLORS[b.class_id]}}/>
                <button className="xf-box-name" onClick={()=>setFocus(f=>f===b.id?null:b.id)}>
                  {CLASSES[b.class_id]}
                  <small>{b.source==='doctor'?'Bác sĩ thêm':b.score!=null?Math.round(b.score*100)+'%':''}{b.excluded?' · đã loại':''}</small>
                </button>
                {canEdit && <button className="xf-btn xf-btn-xs" disabled={busy} onClick={()=>changeBoxes(boxes.map(a=>a.id===b.id?{...a,excluded:!a.excluded}:a))}>{b.excluded?'Khôi phục':'Loại'}</button>}
              </div>)}</div>
            {!boxes.length && <p className="xf-muted">Không có vùng nhận diện. Bạn có thể vẽ thêm vùng bị bỏ sót.</p>}
          </div>

          <div className="xf-card">
            <h4>Nhận xét của bác sĩ</h4>
            <textarea className="xf-textarea" rows={5} maxLength={10000} readOnly={!canEdit || busy} value={note}
              placeholder={canEdit?'Nhập nhận xét…':'Chưa có nhận xét'} onChange={e=>{setNote(e.target.value);setDirty(true);}}/>
            {!initial.canEdit && <p className="xf-hint">Chỉ bác sĩ phụ trách lần khám được sửa khung và nhận xét.</p>}
            {pendingSave && <p className="xf-hint">Nội dung đang được giữ nguyên để thử lưu lại an toàn.</p>}
          </div>

          {initial.id && <div className="xf-card">
            <h4>So sánh với phim khác</h4>
            {others.length?<>
              <select className="xf-select" aria-label="Phim để so sánh" value={compareId} onChange={e=>setCompareId(e.target.value)}>
                <option value="">Chọn phim…</option>
                {others.map(i=><option key={i.id} value={i.id}>{fmtDate(i.capturedDate)} · {i.doctorName || 'Bác sĩ #'+i.doctorId}</option>)}
              </select>
              <button className="xf-btn xf-btn-block" onClick={compare} disabled={!compareId || busy || dirty}>So sánh</button>
              {dirty && <p className="xf-hint">Lưu thay đổi trước khi so sánh.</p>}
            </>:<p className="xf-muted">Bệnh nhân chưa có phim khác.</p>}
          </div>}
        </aside>
      </div>}
    </main>
  </div>,document.body);
}
